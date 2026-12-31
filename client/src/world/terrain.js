import * as THREE from 'three';
import { getVillageRoadFactor } from '../../assets/buildings/village/ruined_village.model.js';

export function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function valueNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function fbm(x, y, octaves = 4) {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    v += amp * valueNoise(x * freq, y * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return v;
}

export function ridgeNoise(x, y, octaves = 3) {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(valueNoise(x * freq, y * freq) * 2 - 1);
    v += amp * n * n;
    freq *= 2.1;
    amp *= 0.5;
  }
  return v;
}

export function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

export function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function distToPolyline(px, py, pts) {
  let d = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const s = distToSegment(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (s < d) d = s;
  }
  return d;
}

/**
 * Create mathematical terrain + hydrology + chunked terrain mesh builder from shared/map.json.
 */
export function createTerrainSystem(scene, mapData, options = {}) {
  const MAP_W = mapData.dimensions.width;
  const MAP_H = mapData.dimensions.height;
  const CELL_SIZE = mapData.dimensions.gridCellSize || 5;
  const CHUNK_SIZE = mapData.dimensions.chunkSize || 100;
  const WATER_LEVEL = mapData.dimensions.waterLevel ?? 6.2;
  const GRID_COLS = Math.round(MAP_W / CELL_SIZE);
  const GRID_ROWS = Math.round(MAP_H / CELL_SIZE);

  const LAKE = mapData.hydrology.lake;
  const LAKE_PLATEAU = mapData.hydrology.lakePlateau;
  const WATERFALL = {
    ...mapData.hydrology.waterfall,
    crestH: WATER_LEVEL + (mapData.hydrology.waterfall.drop ?? 25)
  };
  const FORDS = mapData.hydrology.fords;
  const EXIT_BRIDGE = mapData.bridges.exit;
  const WATCHPOSTS = mapData.watchposts;
  const POIS = mapData.pois;
  const MAIN_ROAD = mapData.roads.main;
  const SECONDARY_ROADS = mapData.roads.secondary;
  const FOREST_TRAILS = mapData.roads.trails;
  const DF = mapData.regions.darkForest || {};
  const DARK_FOREST = {
    X: DF.X ?? 1920,
    Y: DF.Y ?? 1510,
    RX: DF.RX ?? 435,
    RY: DF.RY ?? 380
  };

  const mapToWorld = (X, Y) => ({ x: X - MAP_W * 0.5, z: MAP_H * 0.5 - Y });
  const worldToMap = (x, z) => ({ X: x + MAP_W * 0.5, Y: MAP_H * 0.5 - z });

  const riverCurve = new THREE.CatmullRomCurve3(
    mapData.hydrology.riverCtrl.map(([X, Y]) => new THREE.Vector3(X, 0, Y))
  );
  const RIVER_PTS = riverCurve.getPoints(180).map(p => [p.x, p.z]);

  function getRiverInfo(X, Y) {
    let minD = Infinity;
    let best = 0;
    for (let i = 0; i < RIVER_PTS.length; i++) {
      const d = Math.hypot(X - RIVER_PTS[i][0], Y - RIVER_PTS[i][1]);
      if (d < minD) {
        minD = d;
        best = i;
      }
    }
    const t = best / (RIVER_PTS.length - 1);
    // River 40-55 m wide (halfW 20.0 .. 27.5 m)
    const halfW = 20.0 + 7.5 * Math.sin(t * Math.PI);
    return { dist: minD, halfW, t };
  }

  function getRoadInfo(X, Y) {
    const dMain = distToPolyline(X, Y, MAIN_ROAD);
    let dSec = Infinity;
    for (const r of SECONDARY_ROADS) dSec = Math.min(dSec, distToPolyline(X, Y, r));
    let dTrail = Infinity;
    for (const t of FOREST_TRAILS) dTrail = Math.min(dTrail, distToPolyline(X, Y, t));
    return { dMain, dSec, dTrail };
  }

  function getBiomeWeights(X, Y) {
    // Aspen & Birch Grove around (880, 370)
    const dAspen = Math.hypot((X - 880) * 0.85, (Y - 370) * 1.05);
    const aspen = 1 - smoothstep(115, 220, dAspen);

    // Moved Burned Snags around Deep Drill Site (350, 740)
    const dBurn = Math.hypot((X - 350) * 0.9, (Y - 740) * 0.95);
    const burned = 1 - smoothstep(75, 165, dBurn);

    // Golden meadows
    const meadowN = fbm(X * 0.0075 + 4.1, Y * 0.0075 + 2.3, 3);
    const meadow = smoothstep(0.46, 0.64, meadowN);

    const densityNoise = fbm(X * 0.0044 + 9.3, Y * 0.0044 + 4.7, 2);
    const denseForest = smoothstep(0.21, 0.31, densityNoise);

    // North Highlands
    const highlandDist = Math.hypot((X - 1020) / 540, (Y - 1580) / 360);
    const highlandEdge = (fbm(X * 0.008 + 2.2, Y * 0.008 + 12.1, 2) - 0.5) * 0.13;
    const highland = 1 - smoothstep(0.82, 1.16, highlandDist + highlandEdge);

    // Copper Ridge
    const copperDist = Math.hypot((X - 2180) / 430, (Y - 430) / 330);
    const copperEdge = (fbm(X * 0.009 + 17.1, Y * 0.009 + 5.3, 2) - 0.5) * 0.12;
    const copper = 1 - smoothstep(0.8, 1.15, copperDist + copperEdge);

    // Dark Forest
    const darkDist = Math.hypot((X - DARK_FOREST.X) / DARK_FOREST.RX, (Y - DARK_FOREST.Y) / DARK_FOREST.RY);
    const darkEdge = (fbm(X * 0.012 + 15.4, Y * 0.012 + 2.8, 2) - 0.5) * 0.12;
    const darkForest = 1 - smoothstep(0.82, 1.08, darkDist + darkEdge);

    // Western Woods (X 100-700, Y 200-800)
    const westInX = smoothstep(80, 140, X) * (1 - smoothstep(660, 720, X));
    const westInY = smoothstep(170, 230, Y) * (1 - smoothstep(770, 830, Y));
    const westernWoods = westInX * westInY;

    // Lake Shore Ring (radial annulus around 105 m Silent Lake)
    const dLake = Math.hypot(X - LAKE.X, Y - LAKE.Y);
    const lakeRing = smoothstep(LAKE.R - 5, LAKE.R + 14, dLake) * (1 - smoothstep(LAKE.R + 55, LAKE.R + 95, dLake));

    return { aspen, burned, meadow, denseForest, highland, copper, darkForest, westernWoods, lakeRing };
  }

  function evalRawHeight(X, Y) {
    const n1 = fbm(X * 0.0021 + 2.4, Y * 0.0021 + 1.1, 4);
    const r1 = ridgeNoise(X * 0.0032 + 7.2, Y * 0.0032 + 3.8, 3);
    const detail = (fbm(X * 0.009 + 11.1, Y * 0.009 + 6.4, 3) - 0.5) * 5.5;
    let h = 9.5 + n1 * 22 + r1 * 12 + detail;

    const edgeWarp = (fbm(X * 0.0045, Y * 0.0045, 3) - 0.5) * 28;
    const minEdge = Math.min(X, MAP_W - X, Y, MAP_H - Y) + edgeWarp * 0.35;
    const rim = 1 - smoothstep(5, 145, minEdge);
    const peaks = 0.78 + 0.68 * ridgeNoise(X * 0.0075 + 1.5, Y * 0.0075 + 8.2, 3);
    h += rim * rim * 102 * peaks;
    return h;
  }

  const cabinPoi = POIS.find(p => p.id === 'cabin') || { X: 325, Y: 375 };
  const cabinTargetH = (
    evalRawHeight(cabinPoi.X - 24, cabinPoi.Y) +
    evalRawHeight(cabinPoi.X + 24, cabinPoi.Y) +
    evalRawHeight(cabinPoi.X, cabinPoi.Y - 24) +
    evalRawHeight(cabinPoi.X, cabinPoi.Y + 24)
  ) * 0.25;

  const rangerPoi = POIS.find(p => p.id === 'ranger') || { X: 1810, Y: 190 };
  const rangerTargetH = (
    evalRawHeight(rangerPoi.X - 40, rangerPoi.Y) +
    evalRawHeight(rangerPoi.X + 40, rangerPoi.Y) +
    evalRawHeight(rangerPoi.X, rangerPoi.Y - 40) +
    evalRawHeight(rangerPoi.X, rangerPoi.Y + 40)
  ) * 0.25;

  function getTerrainHeightMap(X, Y) {
    let h = evalRawHeight(X, Y);

    // Eagle Crag promontory near (535, 515)
    const dCrag = Math.hypot((X - 535) * 0.9, (Y - 515) * 1.3);
    if (dCrag < 75) {
      const cr = 1 - smoothstep(12, 75, dCrag);
      h += cr * cr * 34 * (0.7 + 0.5 * ridgeNoise(X * 0.02, Y * 0.02, 2));
    }

    // Watchpost ridges & leveled 30 m radius tower clearings
    for (const p of WATCHPOSTS) {
      const d = Math.hypot(X - p.X, Y - p.Y);
      if (d < 130) {
        const b = 1 - smoothstep(16, 130, d);
        h = h * (1 - b) + p.elev * b;
      }
    }

    // POI levelings
    for (const poi of POIS) {
      if (poi.id === 'airfield') {
        // 360 x 120 m airfield plateau at (980, 1080)
        const dx = Math.abs(X - poi.X);
        const dy = Math.abs(Y - poi.Y);
        if (dx < 195 && dy < 72) {
          const b = (1 - smoothstep(165, 195, dx)) * (1 - smoothstep(46, 72, dy));
          h = h * (1 - b) + 23 * b;
        }
        continue;
      }
      if (poi.id === 'village') {
        // Full 140 x 110 m level village compound at (450, 600)
        const dx = Math.abs(X - poi.X);
        const dy = Math.abs(Y - poi.Y);
        if (dx < 84 && dy < 68) {
          const b = (1 - smoothstep(66, 84, dx)) * (1 - smoothstep(50, 68, dy));
          h = h * (1 - b) + 16.5 * b;
        }
        continue;
      }
      const d = Math.hypot(X - poi.X, Y - poi.Y);
      if (poi.id === 'drill') {
        if (d < 62) {
          const pit = 1 - smoothstep(20, 62, d);
          h = h * (1 - pit) + 14.5 * pit;
        }
      } else if (poi.id === 'cabin') {
        // Wide flat level pad matching surrounding terrain with zero hollow crater
        if (d < 32) {
          const b = 1 - smoothstep(13, 32, d);
          h = h * (1 - b) + cabinTargetH * b;
        }
      } else if (poi.id === 'ranger') {
        // Wide flat level pad matching surrounding terrain with zero hollow crater
        // Fits the scaled 1.45x (34.8 x 23.2 m, corner radius ~20.9 m) South Reach Station
        if (d < 48) {
          const b = 1 - smoothstep(24, 48, d);
          h = h * (1 - b) + rangerTargetH * b;
        }
      } else {
        const padR = Math.max(26, Math.min(62, (poi.clearedRadius ?? 28) * 1.1));
        if (d < padR) {
          const b = 1 - smoothstep(padR * 0.35, padR, d);
          const targetH = poi.id === 'village' ? 16.5 : (poi.Y > 1300 ? 28.0 : 19.0);
          h = h * (1 - b) + targetH * b;
        }
      }
    }

    // Silent Lake basin (R = 105 m, deepened to 5.5 m for diving & underwater exploration)
    const dLake = Math.hypot(X - LAKE.X, Y - LAKE.Y);
    const basin = 1 - smoothstep(LAKE.R - 18, LAKE.R + 12, dLake);
    h = h * (1 - basin) + (WATER_LEVEL - 5.5) * basin;
    const shoreBlend = smoothstep(LAKE.R - 25, LAKE.R - 7, dLake)
      * (1 - smoothstep(LAKE.R + 30, LAKE.R + 62, dLake));
    h = h * (1 - shoreBlend) + (WATER_LEVEL + 0.32) * shoreBlend;

    // Lake Backplateau (180 x 85 m, 15 m high)
    const plateauDx = Math.abs(X - LAKE_PLATEAU.X);
    const plateauDy = Math.abs(Y - LAKE_PLATEAU.Y);
    const plateauBlend = (1 - smoothstep(LAKE_PLATEAU.halfX - 18, LAKE_PLATEAU.halfX + 26, plateauDx))
      * (1 - smoothstep(LAKE_PLATEAU.halfY - 12, LAKE_PLATEAU.halfY + 22, plateauDy));
    h = h * (1 - plateauBlend) + LAKE_PLATEAU.height * plateauBlend;

    // River carving & grassy flood banks + 1 m deep fords
    const riv = getRiverInfo(X, Y);
    const westGorge = 1 - smoothstep(0.035, 0.075, riv.t);
    const eastGorge = smoothstep(0.925, 0.965, riv.t);
    const gorge = Math.min(1, westGorge + eastGorge);
    const flushSection = 1 - gorge;
    if (flushSection > 0.01 && riv.dist < riv.halfW + 62) {
      let protect = smoothstep(26, 62, dCrag);
      for (const p of WATCHPOSTS) {
        protect *= smoothstep(18, 52, Math.hypot(X - p.X, Y - p.Y));
      }
      const bankBlend = (1 - smoothstep(riv.halfW + 2, riv.halfW + 62, riv.dist)) * flushSection * protect;
      const bankHeight = WATER_LEVEL + 0.38 + Math.max(0, riv.dist - riv.halfW) * 0.045
        + (fbm(X * 0.025, Y * 0.025, 2) - 0.5) * 0.5;
      h = h * (1 - bankBlend) + bankHeight * bankBlend;
    }

    if (riv.dist < riv.halfW + 9) {
      const carve = 1 - smoothstep(riv.halfW * 0.55, riv.halfW + 9, riv.dist);
      let bedY = flushSection > 0.5 ? WATER_LEVEL - 4.2 : WATER_LEVEL - 4.6;
      for (const f of FORDS) {
        const df = Math.hypot(X - f.X, Y - f.Y);
        if (df < f.R) {
          const fordBlend = 1 - smoothstep(8, f.R, df);
          // 1 m deep ford
          bedY = bedY * (1 - fordBlend) + (WATER_LEVEL - 1.0) * fordBlend;
        }
      }
      const belowFalls = 1 - smoothstep(WATERFALL.lipX - 16, WATERFALL.lipX + 6, X);
      h = h * (1 - carve * belowFalls) + bedY * (carve * belowFalls);
    }

    // Waterfall crest (25 m drop at 2398, 1095) & 30 m plunge pool
    const dPool = Math.hypot(X - WATERFALL.poolX, Y - WATERFALL.poolY);
    const dLip = Math.hypot((X - (WATERFALL.lipX + 24)) * 0.85, (Y - WATERFALL.lipY) * 0.72);
    if (X > WATERFALL.lipX - 12 && dLip < 92) {
      const cliffStep = smoothstep(WATERFALL.lipX - 8, WATERFALL.lipX + 10, X);
      const rimMask = 1 - smoothstep(32, 92, dLip);
      const shelfHeight = WATERFALL.crestH + ridgeNoise(X * 0.024, Y * 0.024, 2) * 8;
      const lipBlend = cliffStep * rimMask;
      h = h * (1 - lipBlend) + Math.max(h, shelfHeight) * lipBlend;
    }
    if (dPool < WATERFALL.poolR + 28) {
      const poolCarve = 1 - smoothstep(WATERFALL.poolR - 5, WATERFALL.poolR + 10, dPool);
      const rimFlat = (1 - smoothstep(WATERFALL.poolR, WATERFALL.poolR + 28, dPool))
        * smoothstep(WATERFALL.poolX - 28, WATERFALL.poolX + 28, X);
      h = h * (1 - rimFlat * 0.85) + (WATER_LEVEL + 0.55) * (rimFlat * 0.85);
      h = h * (1 - poolCarve) + (WATER_LEVEL - 5.0) * poolCarve;
    }

    if (gorge > 0.01 && riv.dist > riv.halfW + 4 && riv.dist < riv.halfW + 64) {
      const wall = Math.sin(smoothstep(riv.halfW + 4, riv.halfW + 64, riv.dist) * Math.PI);
      h += gorge * wall * 36;
    }

    // Southern gorge under Destroyed Exit Bridge (625, 40)
    const dEx = Math.abs(X - EXIT_BRIDGE.X);
    const dEy = Math.abs(Y - EXIT_BRIDGE.Y);
    if (dEx < 58 && dEy < 28) {
      const g = (1 - smoothstep(20, 58, dEx)) * (1 - smoothstep(10, 28, dEy));
      h = h * (1 - g) + (-8) * g;
    }

    return h;
  }

  function getTerrainHeightWorld(x, z) {
    const { X, Y } = worldToMap(x, z);
    return getTerrainHeightMap(
      Math.max(0, Math.min(MAP_W, X)),
      Math.max(0, Math.min(MAP_H, Y))
    );
  }

  // Evaluate 501 x 401 master height, color, normal & DataTexture buffers once
  const texW = GRID_COLS + 1;
  const texH = GRID_ROWS + 1;
  const terrainData = new Float32Array(texW * texH * 4);
  const heights = new Float32Array(texW * texH);
  const colors = new Float32Array(texW * texH * 3);
  const normals = new Float32Array(texW * texH * 3);

  const tmpCol = new THREE.Color();
  const groundPalette = {
    meadow: new THREE.Color(0xc4953b),       // Golden meadow grass
    aspen: new THREE.Color(0x769a3f),        // Bright lime-emerald aspen grass
    westernWoods: new THREE.Color(0x3a5d29), // Deep mossy forest grass
    lakeRing: new THREE.Color(0x528046),     // Lush lakeside grass
    burned: new THREE.Color(0x4c4130),       // Scorched ash-olive grass
    highland: new THREE.Color(0x477a64),     // Crisp alpine blue-green turf
    copper: new THREE.Color(0xb46334),       // Copper-russet autumn grass
    darkForest: new THREE.Color(0x223c3b)    // Deep shadowed teal-indigo grass
  };

  for (let r = 0; r < texH; r++) {
    const Y = r * CELL_SIZE;
    for (let c = 0; c < texW; c++) {
      const X = c * CELL_SIZE;
      const idx = r * texW + c;
      heights[idx] = getTerrainHeightMap(X, Y);
    }
  }

  const airfieldPoi = POIS.find(p => p.id === 'airfield') || { X: 980, Y: 1080 };

  for (let r = 0; r < texH; r++) {
    const Y = r * CELL_SIZE;
    for (let c = 0; c < texW; c++) {
      const X = c * CELL_SIZE;
      const idx = r * texW + c;
      const h = heights[idx];
      const hE = heights[r * texW + Math.min(GRID_COLS, c + 1)];
      const hW = heights[r * texW + Math.max(0, c - 1)];
      const hN = heights[Math.min(GRID_ROWS, r + 1) * texW + c];
      const hS = heights[Math.max(0, r - 1) * texW + c];

      const dx = (hE - hW) / (CELL_SIZE * (c === 0 || c === GRID_COLS ? 1 : 2));
      const dz = (hS - hN) / (CELL_SIZE * (r === 0 || r === GRID_ROWS ? 1 : 2));
      const invL = 1 / Math.hypot(-dx, 1, -dz);
      normals[idx * 3]     = -dx * invL;
      normals[idx * 3 + 1] = 1 * invL;
      normals[idx * 3 + 2] = -dz * invL;

      const slope = Math.hypot((hE - h) / CELL_SIZE, (hN - h) / CELL_SIZE);
      const riv = getRiverInfo(X, Y);
      const road = getRoadInfo(X, Y);
      const dLake = Math.hypot(X - LAKE.X, Y - LAKE.Y);
      const bio = getBiomeWeights(X, Y);
      const nVar = valueNoise(X * 0.03, Y * 0.03);

      let grassDensity = 0.0;
      let biomeMix = 0.45;
      let flowerMask = 0.0;

      const nearRiverBank = riv.dist >= riv.halfW * 0.85
        && riv.dist < riv.halfW + 20
        && h >= WATER_LEVEL - 0.12
        && h < WATER_LEVEL + 4.5;
      const dPool = Math.hypot(X - WATERFALL.poolX, Y - WATERFALL.poolY);
      const nearPoolBank = dPool >= WATERFALL.poolR - 4
        && dPool < WATERFALL.poolR + 22
        && h >= WATER_LEVEL - 0.12
        && h < WATER_LEVEL + 5.0;

      const onMainRoad = road.dMain < 3.8 && Math.hypot(X - EXIT_BRIDGE.X, Y - EXIT_BRIDGE.Y) > 15;
      const onPath = road.dSec < 2.8 || road.dTrail < 1.5;

      if (h < WATER_LEVEL - 0.12) {
        tmpCol.setHex(0x4c4838);
      } else if (onMainRoad) {
        tmpCol.setHex(0x8e6746);
      } else if (onPath) {
        tmpCol.setHex(0x946b47);
      } else if (slope > 0.56 || h > 50) {
        tmpCol.setHex(nVar > 0.5 ? 0x8b674f : 0x6e5b52);
      } else if (nearRiverBank || nearPoolBank) {
        tmpCol.setHex(nVar > 0.48 ? 0x5c7232 : 0x6e7b36);
        grassDensity = 1.0;
        biomeMix = 0.18 + nVar * 0.28;
        flowerMask = smoothstep(0.55, 0.85, valueNoise(X * 0.06, Y * 0.06));
      } else if (dLake < LAKE.R + 14 || riv.dist < riv.halfW + 10) {
        tmpCol.setHex(0x857848);
        grassDensity = 0.72;
        biomeMix = 0.65;
      } else if (h > 32) {
        // Continuous grassy highland turf (no 3D grass blades here)
        tmpCol.setHex(nVar > 0.5 ? 0x6b7c3c : 0x5b6c36);
        grassDensity = 0.0;
        biomeMix = 0.72;
      } else {
        // Continuous grass ground color across the valley (3D grass blades removed here)
        tmpCol.setHex(nVar > 0.5 ? 0x4f6d31 : 0x415b29);
        grassDensity = 0.0;
        biomeMix = 0.45;
      }

      if (h >= WATER_LEVEL - 0.12 && !(slope > 0.56 || h > 50)) {
        const roadMask = onMainRoad || onPath ? 0.18 : 1;
        const meadowMix = smoothstep(0.06, 0.88, bio.meadow) * 0.86 * roadMask;
        const westMix = smoothstep(0.06, 0.88, bio.westernWoods) * 0.84 * roadMask;
        const lakeMix = smoothstep(0.06, 0.88, bio.lakeRing) * 0.78 * roadMask;
        const aspenMix = smoothstep(0.06, 0.88, bio.aspen) * 0.92 * roadMask;
        const burnedMix = smoothstep(0.06, 0.88, bio.burned) * 0.90 * roadMask;
        const highlandMix = smoothstep(0.05, 0.88, bio.highland) * 0.90 * roadMask;
        const copperMix = smoothstep(0.05, 0.88, bio.copper) * 0.90 * roadMask;
        const darkMix = smoothstep(0.04, 0.86, bio.darkForest) * 0.95 * roadMask;

        tmpCol.lerp(groundPalette.meadow, meadowMix);
        tmpCol.lerp(groundPalette.westernWoods, westMix);
        tmpCol.lerp(groundPalette.lakeRing, lakeMix);
        tmpCol.lerp(groundPalette.aspen, aspenMix);
        tmpCol.lerp(groundPalette.burned, burnedMix);
        tmpCol.lerp(groundPalette.highland, highlandMix);
        tmpCol.lerp(groundPalette.copper, copperMix);
        tmpCol.lerp(groundPalette.darkForest, darkMix);

        // 3D grass tufts ONLY in Golden Meadows, Aspen Grove, Burned Fireweed & River/Lake banks
        grassDensity = Math.max(grassDensity, meadowMix * 1.15, aspenMix * 1.05, burnedMix * 0.75);
        grassDensity = Math.min(1.0, grassDensity);
        if (onMainRoad || onPath) grassDensity *= 0.15;

        biomeMix = THREE.MathUtils.lerp(biomeMix, 0.88, meadowMix);
        biomeMix = THREE.MathUtils.lerp(biomeMix, 0.16, aspenMix);
        biomeMix = THREE.MathUtils.lerp(biomeMix, 0.24, burnedMix);
        biomeMix = THREE.MathUtils.lerp(biomeMix, 0.12, highlandMix);
        biomeMix = THREE.MathUtils.lerp(biomeMix, 0.78, copperMix);
        biomeMix = THREE.MathUtils.lerp(biomeMix, 0.06, darkMix);
        flowerMask = Math.max(flowerMask, burnedMix * smoothstep(0.45, 0.8, valueNoise(X * 0.045, Y * 0.045)));
      }

      // Paint Ruined Village (450, 600) organic branching avenues & central plaza, suppress indoor grass
      const vDx = X - 450;
      const vDy = Y - 600;
      if (Math.abs(vDx) < 72 && Math.abs(vDy) < 57) {
        // Remember Three.js z = 1000 - Y -> localZ = -vDy
        const rf = getVillageRoadFactor(vDx, -vDy);
        if (rf.factor > 0.25) {
          tmpCol.lerp(groundPalette.meadow, 0.35);
          tmpCol.setRGB(
            THREE.MathUtils.lerp(tmpCol.r, rf.isPlaza ? 0.62 : 0.56, rf.factor),
            THREE.MathUtils.lerp(tmpCol.g, rf.isPlaza ? 0.49 : 0.41, rf.factor),
            THREE.MathUtils.lerp(tmpCol.b, rf.isPlaza ? 0.34 : 0.27, rf.factor)
          );
          grassDensity *= (1 - rf.factor);
        } else {
          grassDensity = Math.min(grassDensity, 0.28);
        }
      }

      // Suppress grass under scaled 14x8.4m Warden Cabin (325, 375)
      if (Math.abs(X - 325) < 8.5 && Math.abs(Y - 375) < 6.5) {
        tmpCol.setHex(0x6d5239);
        grassDensity = 0.0;
      }

      // Suppress grass under scaled 1.45x rotated 34.8x23.2m South Reach Station (1810, 190)
      if (Math.abs(X - 1810) < 12.5 && Math.abs(Y - 190) < 18.0) {
        tmpCol.setHex(0x9b7958);
        grassDensity = 0.0;
      }

      // Suppress grass on moved airfield runway (980, 1080) & Lake Backplateau & dock
      if (Math.abs(X - airfieldPoi.X) < 165 && Math.abs(Y - airfieldPoi.Y) < 15) {
        tmpCol.setHex(0x524f4c);
        grassDensity = 0.0;
      }
      if (Math.abs(X - LAKE_PLATEAU.X) < LAKE_PLATEAU.halfX + 6 && Math.abs(Y - LAKE_PLATEAU.Y) < LAKE_PLATEAU.halfY + 6) {
        tmpCol.setHex(0x9a927a);
        grassDensity = 0.0;
      }
      if (Math.abs(X - LAKE.X) < 8 && Math.abs(Y - (LAKE.Y + LAKE.R - 4)) < 22) {
        tmpCol.setHex(0x886345);
        grassDensity = 0.0;
      }

      colors[idx * 3]     = tmpCol.r;
      colors[idx * 3 + 1] = tmpCol.g;
      colors[idx * 3 + 2] = tmpCol.b;

      const tOff = idx * 4;
      terrainData[tOff]     = h;
      terrainData[tOff + 1] = grassDensity;
      terrainData[tOff + 2] = biomeMix;
      terrainData[tOff + 3] = flowerMask;
    }
  }

  const terrainDataTex = new THREE.DataTexture(terrainData, texW, texH, THREE.RGBAFormat, THREE.FloatType);
  terrainDataTex.needsUpdate = true;
  terrainDataTex.magFilter = THREE.NearestFilter;
  terrainDataTex.minFilter = THREE.NearestFilter;

  const decorate = options.decorate || (m => m);
  const terrainMat = decorate(new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.94,
    metalness: 0.02
  }));

  // Build 100 m x 100 m regional chunks (25 x 20 = 500 frustum-culled chunks)
  const chunkCols = Math.ceil(MAP_W / CHUNK_SIZE);
  const chunkRows = Math.ceil(MAP_H / CHUNK_SIZE);
  const cellsPerChunk = Math.round(CHUNK_SIZE / CELL_SIZE);
  const chunkGroup = new THREE.Group();
  chunkGroup.name = 'TerrainChunks';
  const chunks = [];

  for (let cr = 0; cr < chunkRows; cr++) {
    const r0 = cr * cellsPerChunk;
    const r1 = Math.min(GRID_ROWS, r0 + cellsPerChunk);
    const vRows = r1 - r0 + 1;

    for (let cc = 0; cc < chunkCols; cc++) {
      const c0 = cc * cellsPerChunk;
      const c1 = Math.min(GRID_COLS, c0 + cellsPerChunk);
      const vCols = c1 - c0 + 1;

      const vCount = vCols * vRows;
      const posArr = new Float32Array(vCount * 3);
      const colArr = new Float32Array(vCount * 3);
      const normArr = new Float32Array(vCount * 3);
      const indices = [];

      let minY = Infinity;
      let maxY = -Infinity;

      let k = 0;
      for (let rr = r0; rr <= r1; rr++) {
        const Y = rr * CELL_SIZE;
        for (let ccc = c0; ccc <= c1; ccc++) {
          const X = ccc * CELL_SIZE;
          const mIdx = rr * texW + ccc;
          const h = heights[mIdx];
          if (h < minY) minY = h;
          if (h > maxY) maxY = h;

          const { x, z } = mapToWorld(X, Y);
          posArr[k * 3]     = x;
          posArr[k * 3 + 1] = h;
          posArr[k * 3 + 2] = z;

          colArr[k * 3]     = colors[mIdx * 3];
          colArr[k * 3 + 1] = colors[mIdx * 3 + 1];
          colArr[k * 3 + 2] = colors[mIdx * 3 + 2];

          normArr[k * 3]     = normals[mIdx * 3];
          normArr[k * 3 + 1] = normals[mIdx * 3 + 1];
          normArr[k * 3 + 2] = normals[mIdx * 3 + 2];
          k++;
        }
      }

      for (let rr = 0; rr < vRows - 1; rr++) {
        for (let ccc = 0; ccc < vCols - 1; ccc++) {
          const a = rr * vCols + ccc;
          const b = a + 1;
          const c = (rr + 1) * vCols + ccc;
          const d = c + 1;
          indices.push(a, b, c, b, d, c);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
      geo.setIndex(indices);

      const pMin = mapToWorld(c0 * CELL_SIZE, r1 * CELL_SIZE);
      const pMax = mapToWorld(c1 * CELL_SIZE, r0 * CELL_SIZE);
      const box = new THREE.Box3(
        new THREE.Vector3(pMin.x, minY - 2, pMin.z),
        new THREE.Vector3(pMax.x, maxY + 2, pMax.z)
      );

      const mesh = new THREE.Mesh(geo, terrainMat);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      chunkGroup.add(mesh);
      chunks.push({ mesh, box, cc, cr });
    }
  }
  scene.add(chunkGroup);

  function updateVisibility(culler, maxDist = 2000) {
    const maxDistSq = maxDist * maxDist;
    let visibleChunks = 0;
    for (let i = 0; i < chunks.length; i++) {
      const ch = chunks[i];
      const vis = culler.isBoxVisible(ch.box, maxDistSq);
      ch.mesh.visible = vis;
      if (vis) visibleChunks++;
    }
    return visibleChunks;
  }

  return {
    MAP_W,
    MAP_H,
    CELL_SIZE,
    GRID_COLS,
    GRID_ROWS,
    WATER_LEVEL,
    RIVER_PTS,
    LAKE,
    LAKE_PLATEAU,
    WATERFALL,
    FORDS,
    EXIT_BRIDGE,
    mapToWorld,
    worldToMap,
    getRiverInfo,
    getRoadInfo,
    getBiomeWeights,
    getTerrainHeightMap,
    getTerrainHeightWorld,
    terrainDataTex,
    texW,
    texH,
    chunkGroup,
    chunks,
    updateVisibility
  };
}
