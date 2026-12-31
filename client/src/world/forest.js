import * as THREE from 'three';
import {
  buildPineParts,
  buildAspenParts,
  buildDeadSnagGeo,
  buildStumpParts,
  buildLogGeo,
  buildPineLodGeo,
  buildAspenLodGeo,
  buildDeadLodGeo,
  createTreeMaterials
} from '../../assets/nature/trees/trees.model.js';
import { buildAngularRockGeo, createRockMaterial } from '../../assets/nature/rocks/rocks.model.js';
import { buildShrubGeo, buildGrassTuftGeo, createShrubMaterial } from '../../assets/nature/bushes/bushes.model.js';
import { hash2 } from './terrain.js';

const TREE_CATEGORIES = [
  'pine',
  'pineB',
  'aspen',
  'copper',
  'darkPine',
  'dead'
];

/**
 * Create regional 100 m chunked forest (35,200 target trees, <= 300 m detail / > 300 m simple LOD)
 * plus rocks, shrubs, fallen logs, cut stumps, and GPU swaying grass.
 */
export function createForestSystem(scene, terrain, skySystem, mapData, options = {}) {
  const {
    MAP_W,
    MAP_H,
    WATER_LEVEL,
    LAKE,
    LAKE_PLATEAU,
    WATERFALL,
    mapToWorld,
    getRiverInfo,
    getRoadInfo,
    getBiomeWeights,
    getTerrainHeightMap
  } = terrain;

  const CHUNK_SIZE = mapData.dimensions.chunkSize || 100;
  const chunkCols = Math.ceil(MAP_W / CHUNK_SIZE);
  const chunkRows = Math.ceil(MAP_H / CHUNK_SIZE);
  const playable = mapData.dimensions.playable || { minX: 100, maxX: 2400, minY: 100, maxY: 1900 };
  const detailTreeDist = options.detailTreeDist ?? 300;
  const isGpu = options.isGpu !== false;
  const decorate = skySystem.applyFirewatchAtmosphere;

  // Shared geometries & materials (built ONCE, instanced across all 500 chunks)
  const pineAGeo = buildPineParts(11, false);
  const pineBGeo = buildPineParts(47, true);
  const aspenGeo = buildAspenParts();
  const deadGeo = buildDeadSnagGeo();
  const stumpGeo = buildStumpParts();
  const logGeo = buildLogGeo();
  const shrubGeo = buildShrubGeo();
  const rockGeoA = buildAngularRockGeo(1);
  const rockGeoB = buildAngularRockGeo(2);

  const pineLodGeo = buildPineLodGeo(12.0);
  const darkPineLodGeo = buildPineLodGeo(15.5);
  const aspenLodGeo = buildAspenLodGeo(7.8);
  const deadLodGeo = buildDeadLodGeo(11.5);

  const treeMats = createTreeMaterials(decorate);
  const shrubMat = createShrubMaterial(decorate);
  const rockMat = createRockMaterial(decorate);

  const AIRFIELD = mapData.pois.find(p => p.id === 'airfield') || { X: 980, Y: 1080, width: 360, depth: 120 };
  const WATCHPOSTS = mapData.watchposts;
  const POIS = mapData.pois;

  function isClearanceExcluded(X, Y) {
    if (X < playable.minX - 25 || X > playable.maxX + 25 || Y < playable.minY - 25 || Y > playable.maxY + 25) {
      return true;
    }

    const h = getTerrainHeightMap(X, Y);
    if (h < WATER_LEVEL + 0.55 || h > 64) return true;

    // Slope check to keep cliff faces clear
    const hE = getTerrainHeightMap(Math.min(MAP_W, X + 5), Y);
    const hN = getTerrainHeightMap(X, Math.min(MAP_H, Y + 5));
    if (Math.hypot((hE - h) / 5, (hN - h) / 5) > 0.72) return true;

    // River, Silent Lake, Plunge Pool & Lake Backplateau
    if (Math.hypot(X - LAKE.X, Y - LAKE.Y) < LAKE.R + 4) return true;
    if (Math.hypot(X - WATERFALL.poolX, Y - WATERFALL.poolY) < WATERFALL.poolR + 4) return true;
    if (Math.abs(X - LAKE_PLATEAU.X) < LAKE_PLATEAU.halfX + 5 && Math.abs(Y - LAKE_PLATEAU.Y) < LAKE_PLATEAU.halfY + 5) {
      return true;
    }
    const riv = getRiverInfo(X, Y);
    if (riv.dist < riv.halfW + 6.5) return true;

    // Roads & Trails (no trees on main 7m roads, secondary roads, or 2m trails)
    const road = getRoadInfo(X, Y);
    if (road.dMain < 5.6 || road.dSec < 4.5 || road.dTrail < 2.6) return true;

    // Watchposts: 30 m radius clearing
    for (let i = 0; i < WATCHPOSTS.length; i++) {
      const wp = WATCHPOSTS[i];
      if (Math.hypot(X - wp.X, Y - wp.Y) < (wp.clearingRadius ?? 30)) return true;
    }

    // POIs: full cleared radius & Abandoned Airfield 360 x 120 m footprint
    const afW = AIRFIELD.footprint ? AIRFIELD.footprint[0] : 360;
    const afD = AIRFIELD.footprint ? AIRFIELD.footprint[1] : 120;
    if (Math.abs(X - AIRFIELD.X) < afW * 0.5 + 4
      && Math.abs(Y - AIRFIELD.Y) < afD * 0.5 + 4) {
      return true;
    }
    for (let i = 0; i < POIS.length; i++) {
      const poi = POIS[i];
      if (poi.id === 'airfield') continue;
      if (Math.hypot(X - poi.X, Y - poi.Y) < (poi.clearedRadius ?? 25)) return true;
    }

    return false;
  }

  // Prepare 25 x 20 = 500 chunk buckets
  const chunkBuckets = Array.from({ length: chunkCols * chunkRows }, (_, idx) => ({
    cc: idx % chunkCols,
    cr: Math.floor(idx / chunkCols),
    pine: [],
    pineB: [],
    aspen: [],
    copper: [],
    darkPine: [],
    dead: [],
    shrubs: [],
    stumps: [],
    logs: [],
    rocksA: [],
    rocksB: [],
    minY: Infinity,
    maxY: -Infinity
  }));

  const darkTreeColliders = [];
  const climbableRocks = [];
  const solidRockColliders = [];

  function addToChunk(X, Y, field, item, h) {
    const cc = Math.max(0, Math.min(chunkCols - 1, Math.floor(X / CHUNK_SIZE)));
    const cr = Math.max(0, Math.min(chunkRows - 1, Math.floor(Y / CHUNK_SIZE)));
    const ch = chunkBuckets[cr * chunkCols + cc];
    ch[field].push(item);
    if (h < ch.minY) ch.minY = h;
    if (h + 20 > ch.maxY) ch.maxY = h + 20;
  }

  function pushTree(X, Y, cat, scaleX, scaleY, rotY, shadeSeed) {
    const h = getTerrainHeightMap(X, Y);
    const { x, z } = mapToWorld(X, Y);
    const brightness = 0.84 + hash2(shadeSeed, 97) * 0.30;
    addToChunk(X, Y, cat, { x, y: h - 0.3, z, rotY, sx: scaleX, sy: scaleY, brightness }, h);
    if (cat === 'darkPine') {
      darkTreeColliders.push({ x, z, r: 1.95 * scaleX });
    }
  }

  // Deterministic Halton-jittered sampler per region to hit exact regional tree counts
  const regionStats = {};
  function populateRegion(key, targetCount, seedBase, samplerFn) {
    let placed = 0;
    const maxAttempts = targetCount * 6;
    for (let i = 0; i < maxAttempts && placed < targetCount; i++) {
      const sample = samplerFn(i, seedBase);
      if (!sample) continue;
      const { X, Y, cat, sx, sy, rot } = sample;
      if (isClearanceExcluded(X, Y)) continue;
      pushTree(X, Y, cat, sx, sy, rot, i + seedBase);
      placed++;
    }
    regionStats[key] = placed;
  }

  // 1. Dark Forest: 11,500 tall dark pines (12-18 m) around (1920, 1510)
  const DF = mapData.regions.darkForest || {};
  const dfCx = DF.X ?? 1920;
  const dfCy = DF.Y ?? 1510;
  const dfRx = DF.RX ?? 435;
  const dfRy = DF.RY ?? 380;
  populateRegion('darkForest', DF.targetTrees ?? 11500, 10000, (i, sb) => {
    const u = Math.sqrt(hash2(i, sb + 1));
    const a = hash2(i, sb + 2) * Math.PI * 2;
    const X = dfCx + Math.cos(a) * u * dfRx;
    const Y = dfCy + Math.sin(a) * u * dfRy;
    if (getBiomeWeights(X, Y).darkForest < 0.22) return null;
    // Height 12-18 m -> Pine parts base H=11.5 m -> sy 1.05..1.58
    const sy = 1.08 + hash2(i, sb + 3) * 0.50;
    const sx = 0.85 + hash2(i, sb + 4) * 0.42;
    return { X, Y, cat: 'darkPine', sx, sy, rot: hash2(i, sb + 5) * 6.283 };
  });

  // 2. North Highlands: 6,300 pines (8-14 m)
  const NH = mapData.regions.northHighlands || {};
  populateRegion('northHighlands', NH.targetTrees ?? 6300, 90000, (i, sb) => {
    const u = Math.sqrt(hash2(i, sb + 1));
    const a = hash2(i, sb + 2) * Math.PI * 2;
    const X = (NH.X ?? 1020) + Math.cos(a) * u * (NH.RX ?? 640);
    const Y = (NH.Y ?? 1580) + Math.sin(a) * u * (NH.RY ?? 315);
    if (getBiomeWeights(X, Y).highland < 0.22) return null;
    const sy = 0.72 + hash2(i, sb + 3) * 0.50;
    const sx = 0.78 + hash2(i, sb + 4) * 0.38;
    const cat = hash2(i, sb + 6) < 0.65 ? 'pine' : 'pineB';
    return { X, Y, cat, sx, sy, rot: hash2(i, sb + 5) * 6.283 };
  });

  // 3. Western Woods (X 100-700, Y 200-800): 4,300 pine + broadleaf
  const WW = mapData.regions.westernWoods || {};
  const wwMinX = WW.minX ?? 100, wwW = (WW.maxX ?? 700) - wwMinX;
  const wwMinY = WW.minY ?? 200, wwH = (WW.maxY ?? 800) - wwMinY;
  populateRegion('westernWoods', WW.targetTrees ?? 4300, 170000, (i, sb) => {
    const X = wwMinX + hash2(i, sb + 1) * wwW;
    const Y = wwMinY + hash2(i, sb + 2) * wwH;
    const sp = hash2(i, sb + 3);
    if (sp < 0.70) {
      return {
        X,
        Y,
        cat: sp < 0.45 ? 'pine' : 'pineB',
        sx: 0.75 + hash2(i, sb + 4) * 0.42,
        sy: 0.72 + hash2(i, sb + 5) * 0.48,
        rot: hash2(i, sb + 6) * 6.283
      };
    }
    return {
      X,
      Y,
      cat: 'aspen',
      sx: 0.8 + hash2(i, sb + 4) * 0.4,
      sy: 0.8 + hash2(i, sb + 5) * 0.38,
      rot: hash2(i, sb + 6) * 6.283
    };
  });

  // 4. Aspen and Birch Grove: 850 trees (6-9 m) around (880, 370)
  const AB = mapData.regions.aspenGrove || {};
  populateRegion('aspenGrove', AB.targetTrees ?? 850, 240000, (i, sb) => {
    const u = Math.sqrt(hash2(i, sb + 1));
    const a = hash2(i, sb + 2) * Math.PI * 2;
    const X = (AB.X ?? 880) + Math.cos(a) * u * (AB.RX ?? 150);
    const Y = (AB.Y ?? 370) + Math.sin(a) * u * (AB.RY ?? 150);
    if (getBiomeWeights(X, Y).aspen < 0.20) return null;
    const sy = 0.78 + hash2(i, sb + 3) * 0.38;
    const sx = 0.82 + hash2(i, sb + 4) * 0.36;
    return { X, Y, cat: 'aspen', sx, sy, rot: hash2(i, sb + 5) * 6.283 };
  });

  // 5. Lake Shore Ring: 1,000 mixed trees ringing Silent Lake (105 m radius)
  const LSR = mapData.regions.lakeShoreRing || {};
  const lsrIn = LSR.innerR ?? LAKE.R + 7;
  const lsrOut = LSR.outerR ?? LAKE.R + 80;
  populateRegion('lakeShoreRing', LSR.targetTrees ?? 1000, 270000, (i, sb) => {
    const ang = hash2(i, sb + 1) * Math.PI * 2;
    const rad = lsrIn + hash2(i, sb + 2) * (lsrOut - lsrIn);
    const X = (LSR.X ?? LAKE.X) + Math.cos(ang) * rad;
    const Y = (LSR.Y ?? LAKE.Y) + Math.sin(ang) * rad;
    const sp = hash2(i, sb + 3);
    const cat = sp < 0.55 ? 'pine' : (sp < 0.82 ? 'pineB' : 'aspen');
    return {
      X,
      Y,
      cat,
      sx: 0.78 + hash2(i, sb + 4) * 0.44,
      sy: 0.76 + hash2(i, sb + 5) * 0.48,
      rot: hash2(i, sb + 6) * 6.283
    };
  });

  // 6. Copper Ridge: 2,000 orange broadleaf trees around (2120, 420)
  const CR = mapData.regions.copperRidge || {};
  populateRegion('copperRidge', CR.targetTrees ?? 2000, 310000, (i, sb) => {
    const u = Math.sqrt(hash2(i, sb + 1));
    const a = hash2(i, sb + 2) * Math.PI * 2;
    const X = (CR.X ?? 2120) + Math.cos(a) * u * (CR.RX ?? 380);
    const Y = (CR.Y ?? 420) + Math.sin(a) * u * (CR.RY ?? 285);
    if (getBiomeWeights(X, Y).copper < 0.18) return null;
    return {
      X,
      Y,
      cat: hash2(i, sb + 3) < 0.86 ? 'copper' : 'pineB',
      sx: 0.82 + hash2(i, sb + 4) * 0.42,
      sy: 0.78 + hash2(i, sb + 5) * 0.36,
      rot: hash2(i, sb + 6) * 6.283
    };
  });

  // 7. Burned Snags (moved with Deep Drill Site to 350, 740): 250 dead trees
  const BS = mapData.regions.burnedSnags || {};
  const bsCx = BS.X ?? 350;
  const bsCy = BS.Y ?? 740;
  const bsR = BS.R ?? 126;
  populateRegion('burnedSnags', BS.targetTrees ?? 250, 350000, (i, sb) => {
    const u = Math.sqrt(hash2(i, sb + 1));
    const a = hash2(i, sb + 2) * Math.PI * 2;
    const X = bsCx + Math.cos(a) * (40 + u * bsR);
    const Y = bsCy + Math.sin(a) * (40 + u * bsR);
    return {
      X,
      Y,
      cat: 'dead',
      sx: 0.75 + hash2(i, sb + 3) * 0.55,
      sy: 0.72 + hash2(i, sb + 4) * 0.58,
      rot: hash2(i, sb + 5) * 6.283
    };
  });

  // 8. Everywhere else: 9,000 mixed trees with natural meadows
  const EE = mapData.regions.everywhereElse || {};
  populateRegion('everywhereElse', EE.targetTrees ?? 9000, 410000, (i, sb) => {
    const X = 110 + hash2(i, sb + 1) * 2280;
    const Y = 110 + hash2(i, sb + 2) * 1780;
    const bio = getBiomeWeights(X, Y);
    // Avoid overwriting dense specialty biomes
    if (bio.darkForest > 0.35 || bio.meadow > 0.72) return null;
    const sp = hash2(i, sb + 3);
    const cat = sp < 0.48 ? 'pine' : (sp < 0.74 ? 'pineB' : (sp < 0.90 ? 'aspen' : 'copper'));
    return {
      X,
      Y,
      cat,
      sx: 0.76 + hash2(i, sb + 4) * 0.42,
      sy: 0.74 + hash2(i, sb + 5) * 0.46,
      rot: hash2(i, sb + 6) * 6.283
    };
  });

  // Scatter Shrubs, Fallen Logs, Stumps & Angular Rocks into chunks
  const shrubTarget = isGpu ? 3400 : 1800;
  for (let i = 0; i < shrubTarget; i++) {
    const X = 110 + hash2(i, 601) * 2280;
    const Y = 110 + hash2(i, 702) * 1780;
    const h = getTerrainHeightMap(X, Y);
    if (h < WATER_LEVEL + 0.5 || h > 48) continue;
    const road = getRoadInfo(X, Y);
    if (road.dMain < 5.5 || road.dTrail < 2.8) continue;
    const { x, z } = mapToWorld(X, Y);
    const s = 0.75 + hash2(i, 803) * 1.15;
    addToChunk(X, Y, 'shrubs', { x, y: h - 0.12, z, rotY: hash2(i, 904) * 6.283, sx: s, sy: s * 0.9 }, h);
  }

  for (let i = 0; i < 1600; i++) {
    const X = 120 + hash2(i, 1501) * 2260;
    const Y = 120 + hash2(i, 1602) * 1760;
    if (isClearanceExcluded(X, Y)) continue;
    const h = getTerrainHeightMap(X, Y);
    const { x, z } = mapToWorld(X, Y);
    const rotY = hash2(i, 1705) * Math.PI * 2;
    if (i % 3 === 0) {
      const sy = 0.65 + hash2(i, 1805) * 0.85;
      const sx = 0.8 + hash2(i, 1806) * 0.5;
      addToChunk(X, Y, 'stumps', { x, y: h - 0.15, z, rotY, sx, sy }, h);
    } else {
      const s = 0.78 + hash2(i, 1704) * 0.75;
      addToChunk(X, Y, 'logs', { x, y: h + 0.18, z, rotY, sx: s, sy: s }, h);
    }
  }

  for (let i = 0; i < 2400; i++) {
    const X = 90 + hash2(i, 1101) * 2320;
    const Y = 90 + hash2(i, 1202) * 1820;
    const h = getTerrainHeightMap(X, Y);
    if (h < WATER_LEVEL - 0.5) continue;
    const road = getRoadInfo(X, Y);
    if (road.dMain < 6.0 || road.dSec < 4.5 || road.dTrail < 2.6) continue;
    const { x, z } = mapToWorld(X, Y);
    const s = 0.65 + Math.pow(hash2(i, 1303), 2.1) * 3.8;
    const field = i % 2 === 0 ? 'rocksA' : 'rocksB';
    addToChunk(X, Y, field, { x, y: h - s * 0.28, z, rotY: hash2(i, 1404) * 6.283, sx: s, sy: s * 0.78 }, h);
    if (s > 1.9) {
      solidRockColliders.push({ x, z, r: s * 1.05 });
      if (h >= WATER_LEVEL + 0.4) {
        climbableRocks.push({ x, z, topY: h + s * 0.52, r: Math.max(2.1, s * 1.1) });
      }
    }
  }

  // Build InstancedMesh layers per non-empty 100 m chunk
  const forestGroup = new THREE.Group();
  forestGroup.name = 'ForestChunks';
  scene.add(forestGroup);

  const chunks = [];
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  function makeInstancedPair(list, geo, mat, castShadow, tintMode = 'bright') {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    im.castShadow = castShadow;
    im.receiveShadow = true;
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(it.sx, it.sy, it.sx);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      if (tintMode === 'bright' && it.brightness !== undefined) {
        tmpColor.setScalar(it.brightness);
        im.setColorAt(i, tmpColor);
      }
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    return im;
  }

  for (let i = 0; i < chunkBuckets.length; i++) {
    const b = chunkBuckets[i];
    const hasTrees = b.pine.length + b.pineB.length + b.aspen.length + b.copper.length + b.darkPine.length + b.dead.length;
    const hasProps = b.shrubs.length + b.stumps.length + b.logs.length + b.rocksA.length + b.rocksB.length;
    if (hasTrees + hasProps === 0) continue;

    const detailGroup = new THREE.Group();
    const lodGroup = new THREE.Group();

    const addInst = (group, im) => { if (im) group.add(im); };

    // Detail meshes (< 300 m)
    addInst(detailGroup, makeInstancedPair(b.pine, pineAGeo.trunkGeo, treeMats.pineBark, true, 'none'));
    addInst(detailGroup, makeInstancedPair(b.pine, pineAGeo.leafGeo, treeMats.pineLeaf, isGpu, 'bright'));
    addInst(detailGroup, makeInstancedPair(b.pineB, pineBGeo.trunkGeo, treeMats.pineBark, true, 'none'));
    addInst(detailGroup, makeInstancedPair(b.pineB, pineBGeo.leafGeo, treeMats.pineLeaf, isGpu, 'bright'));
    addInst(detailGroup, makeInstancedPair(b.aspen, aspenGeo.trunkGeo, treeMats.aspenBark, true, 'none'));
    addInst(detailGroup, makeInstancedPair(b.aspen, aspenGeo.leafGeo, treeMats.aspenLeaf, isGpu, 'bright'));
    addInst(detailGroup, makeInstancedPair(b.copper, aspenGeo.trunkGeo, treeMats.aspenBark, true, 'none'));
    addInst(detailGroup, makeInstancedPair(b.copper, aspenGeo.leafGeo, treeMats.copperLeaf, isGpu, 'bright'));
    addInst(detailGroup, makeInstancedPair(b.darkPine, pineAGeo.trunkGeo, treeMats.darkPineBark, true, 'none'));
    addInst(detailGroup, makeInstancedPair(b.darkPine, pineAGeo.leafGeo, treeMats.darkPineLeaf, false, 'bright'));
    addInst(detailGroup, makeInstancedPair(b.dead, deadGeo, treeMats.deadSnag, true, 'none'));

    addInst(detailGroup, makeInstancedPair(b.shrubs, shrubGeo, shrubMat, false, 'none'));
    addInst(detailGroup, makeInstancedPair(b.stumps, stumpGeo.barkGeo, treeMats.stump, isGpu, 'none'));
    addInst(detailGroup, makeInstancedPair(b.stumps, stumpGeo.cutGeo, treeMats.stumpCut, false, 'none'));
    addInst(detailGroup, makeInstancedPair(b.logs, logGeo, treeMats.stump, isGpu, 'none'));
    addInst(detailGroup, makeInstancedPair(b.rocksA, rockGeoA, rockMat, isGpu, 'none'));
    addInst(detailGroup, makeInstancedPair(b.rocksB, rockGeoB, rockMat, isGpu, 'none'));

    // Simple LOD shapes (> 300 m) — zero shrubs/logs, low-poly tree cones + large rocks only
    addInst(lodGroup, makeInstancedPair(b.pine, pineLodGeo, treeMats.pineLod, false, 'bright'));
    addInst(lodGroup, makeInstancedPair(b.pineB, pineLodGeo, treeMats.pineLod, false, 'bright'));
    addInst(lodGroup, makeInstancedPair(b.aspen, aspenLodGeo, treeMats.aspenLod, false, 'bright'));
    addInst(lodGroup, makeInstancedPair(b.copper, aspenLodGeo, treeMats.copperLod, false, 'bright'));
    addInst(lodGroup, makeInstancedPair(b.darkPine, darkPineLodGeo, treeMats.darkPineLod, false, 'bright'));
    addInst(lodGroup, makeInstancedPair(b.dead, deadLodGeo, treeMats.deadLod, false, 'none'));

    const minX = b.cc * CHUNK_SIZE;
    const minY = b.cr * CHUNK_SIZE;
    const w0 = mapToWorld(minX, minY + CHUNK_SIZE);
    const w1 = mapToWorld(minX + CHUNK_SIZE, minY);
    const centerWorld = new THREE.Vector3((w0.x + w1.x) * 0.5, (b.minY + b.maxY) * 0.5, (w0.z + w1.z) * 0.5);
    const box = new THREE.Box3(
      new THREE.Vector3(w0.x - 10, b.minY - 5, w0.z - 10),
      new THREE.Vector3(w1.x + 10, b.maxY + 8, w1.z + 10)
    );

    forestGroup.add(detailGroup);
    forestGroup.add(lodGroup);
    chunks.push({ detailGroup, lodGroup, box, centerWorld, treeCount: hasTrees });
  }

  let totalTrees = 0;
  for (const v of Object.values(regionStats)) totalTrees += v;

  function updateVisibility(culler, maxDist = 1950) {
    const detailSq = detailTreeDist * detailTreeDist;
    const maxDistSq = maxDist * maxDist;
    let visibleTrees = 0;

    for (let i = 0; i < chunks.length; i++) {
      const ch = chunks[i];
      if (!culler.isBoxVisible(ch.box, maxDistSq)) {
        ch.detailGroup.visible = false;
        ch.lodGroup.visible = false;
        continue;
      }
      const dSq = culler.minDistanceSq(ch.centerWorld);
      const useDetail = dSq <= detailSq;
      ch.detailGroup.visible = useDetail;
      ch.lodGroup.visible = !useDetail;
      visibleTrees += ch.treeCount;
    }
    return visibleTrees;
  }

  return {
    forestGroup,
    chunks,
    regionStats,
    totalTrees,
    darkTreeColliders,
    climbableRocks,
    solidRockColliders,
    updateVisibility
  };
}

/**
 * Create camera-following GPU swaying grass + magenta fireweed system.
 */
export function createGrassSystem(scene, terrain, skySystem, mapData, options = {}) {
  const { MAP_W, MAP_H, CELL_SIZE, GRID_COLS, GRID_ROWS, terrainDataTex } = terrain;
  const { atmoUniforms, MOODS } = skySystem;
  const DF = mapData.regions.darkForest || {};
  const DARK_FOREST = {
    X: DF.X ?? 1920,
    Y: DF.Y ?? 1510,
    RX: DF.RX ?? 435,
    RY: DF.RY ?? 380
  };

  const grassSide = options.isGpu === false ? 68 : 124;
  const grassCount = grassSide * grassSide;
  const grassSpan = 124.0;
  const grassStep = grassSpan / grassSide;

  const baseGrassGeo = buildGrassTuftGeo();
  const grassInstGeo = new THREE.InstancedBufferGeometry();
  grassInstGeo.index = baseGrassGeo.index;
  grassInstGeo.attributes.position = baseGrassGeo.attributes.position;
  grassInstGeo.attributes.uv = baseGrassGeo.attributes.uv;
  grassInstGeo.instanceCount = grassCount;

  const aGridPos = new Float32Array(grassCount * 2);
  let gi = 0;
  for (let r = 0; r < grassSide; r++) {
    for (let c = 0; c < grassSide; c++) {
      aGridPos[gi++] = (c - grassSide * 0.5) * grassStep;
      aGridPos[gi++] = (r - grassSide * 0.5) * grassStep;
    }
  }
  grassInstGeo.setAttribute('aGridPos', new THREE.InstancedBufferAttribute(aGridPos, 2));

  const grassUniforms = {
    uTerrainTex:  { value: terrainDataTex },
    uCamXZ:       { value: new THREE.Vector2(0, 0) },
    uStep:        { value: grassStep },
    uTime:        atmoUniforms.uTime,
    uAtmoMid:     atmoUniforms.uAtmoMid,
    uAtmoHorizon: atmoUniforms.uAtmoHorizon,
    uAtmoSun:     atmoUniforms.uAtmoSun,
    uAtmoSunDir:  atmoUniforms.uAtmoSunDir,
    uFogDensity:  atmoUniforms.uFogDensity,
    uHeightFogY:  atmoUniforms.uHeightFogY,
    uHeightFogStr:atmoUniforms.uHeightFogStr,
    uSunColor:     { value: new THREE.Color(MOODS[0].dirColor) },
    uHemiGround:   { value: new THREE.Color(MOODS[0].hemiGround) },
    uMoodGrassTint:{ value: new THREE.Color(MOODS[0].grassTint) },
    uUnderwater:   atmoUniforms.uUnderwater
  };

  const grassMat = new THREE.ShaderMaterial({
    uniforms: grassUniforms,
    side: THREE.DoubleSide,
    vertexShader: `
      attribute vec2 aGridPos;
      uniform sampler2D uTerrainTex;
      uniform vec2 uCamXZ;
      uniform float uStep;
      uniform float uTime;

      varying float vTip;
      varying float vBiome;
      varying float vFlower;
      varying float vRand;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      vec4 sampleTerrain(float wx, float wz) {
        float u = clamp((wx + ${(MAP_W * 0.5).toFixed(1)}) / ${CELL_SIZE.toFixed(1)}, 0.0, ${(GRID_COLS - 0.01).toFixed(2)});
        float v = clamp((${(MAP_H * 0.5).toFixed(1)} - wz) / ${CELL_SIZE.toFixed(1)}, 0.0, ${(GRID_ROWS - 0.01).toFixed(2)});
        ivec2 p0 = ivec2(floor(u), floor(v));
        ivec2 p1 = min(p0 + ivec2(1, 1), ivec2(${GRID_COLS}, ${GRID_ROWS}));
        vec2 f = fract(vec2(u, v));
        vec4 t00 = texelFetch(uTerrainTex, p0, 0);
        vec4 t10 = texelFetch(uTerrainTex, ivec2(p1.x, p0.y), 0);
        vec4 t01 = texelFetch(uTerrainTex, ivec2(p0.x, p1.y), 0);
        vec4 t11 = texelFetch(uTerrainTex, p1, 0);
        return mix(mix(t00, t10, f.x), mix(t01, t11, f.x), f.y);
      }

      void main() {
        vec2 snapped = floor(uCamXZ / uStep) * uStep + aGridPos;
        float r1 = hash(snapped);
        float r2 = hash(snapped + vec2(37.2, 17.9));
        float r3 = hash(snapped + vec2(91.7, 53.1));

        vec2 worldXZ = snapped + (vec2(r1, r2) - 0.5) * uStep * 1.15;
        vec4 tData = sampleTerrain(worldXZ.x, worldXZ.y);
        float h = tData.r;
        float dens = tData.g;

        float dCam = length(worldXZ - uCamXZ);
        float distFade = 1.0 - smoothstep(46.0, 64.0, dCam);
        float keep = step(r3 * 0.92, dens) * distFade;
        if (keep < 0.05 || abs(worldXZ.x) > ${(MAP_W * 0.5 - 15).toFixed(1)} || abs(worldXZ.y) > ${(MAP_H * 0.5 - 15).toFixed(1)}) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }

        float scaleH = (0.72 + r1 * 0.95) * keep * (0.75 + dens * 0.45);
        float scaleW = (0.8 + r2 * 0.65) * keep;
        float rot = r3 * 6.28318;
        float cs = cos(rot), sn = sin(rot);

        vec3 lp = position;
        lp.xz *= scaleW;
        lp.y *= scaleH;
        lp.xz = mat2(cs, -sn, sn, cs) * lp.xz;

        float tip = uv.y;
        float gust = sin(uTime * 2.1 + worldXZ.x * 0.16 + worldXZ.y * 0.12)
                   + 0.45 * sin(uTime * 3.8 + worldXZ.x * 0.35 - worldXZ.y * 0.25);
        lp.x += gust * 0.22 * tip * tip * scaleH;
        lp.z += gust * 0.12 * tip * tip * scaleH;

        vec3 wp = vec3(worldXZ.x + lp.x, h + lp.y - 0.08, worldXZ.y + lp.z);
        vWorldPos = wp;
        vTip = tip;
        vBiome = tData.b;
        vFlower = (tData.a > 0.35 && r1 > 0.72) ? 1.0 : 0.0;
        vRand = r2;

        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uAtmoMid;
      uniform vec3 uAtmoHorizon;
      uniform vec3 uAtmoSun;
      uniform vec3 uAtmoSunDir;
      uniform float uFogDensity;
      uniform float uHeightFogY;
      uniform float uHeightFogStr;
      uniform vec3 uSunColor;
      uniform vec3 uHemiGround;
      uniform vec3 uMoodGrassTint;
      uniform float uUnderwater;

      varying float vTip;
      varying float vBiome;
      varying float vFlower;
      varying float vRand;
      varying vec3 vWorldPos;

      void main() {
        vec3 greenRoot = vec3(0.11, 0.16, 0.07);
        vec3 greenTip  = vec3(0.42, 0.56, 0.18);
        vec3 goldRoot  = vec3(0.24, 0.14, 0.06);
        vec3 goldTip   = vec3(0.88, 0.62, 0.18);

        vec3 rootCol = mix(greenRoot, goldRoot, vBiome);
        vec3 tipCol  = mix(greenTip, goldTip, vBiome);

        if (vFlower > 0.5 && vTip > 0.62) {
          tipCol = mix(vec3(0.86, 0.22, 0.50), vec3(1.0, 0.42, 0.64), vRand);
        }

        vec3 col = mix(rootCol, tipCol, smoothstep(0.0, 0.92, vTip));
        col *= (0.85 + vRand * 0.30);
        col *= mix(vec3(1.0), uMoodGrassTint, 0.48);

        vec3 toFrag = vWorldPos - cameraPosition;
        float dist = length(toFrag);
        vec3 vDir = toFrag / max(dist, 0.0001);
        float sunDot = max(dot(vDir, normalize(uAtmoSunDir)), 0.0);

        vec3 lit = col * (uHemiGround * 0.9 + uSunColor * (0.45 + 0.85 * vTip));
        lit += col * uSunColor * pow(sunDot, 3.0) * vTip * 0.65;

        float distFog = 1.0 - exp(-pow(dist * uFogDensity, 1.38));
        float hFactor = exp(-max(0.0, vWorldPos.y - uHeightFogY) * 0.045);
        float hFog = (1.0 - exp(-dist * uFogDensity * 2.4)) * hFactor * uHeightFogStr;
        float fogAmt = clamp(max(distFog, hFog), 0.0, 0.96);

        vec3 fogCol = mix(uAtmoMid, uAtmoHorizon, clamp(dist * 0.00135, 0.0, 1.0));
        fogCol = mix(fogCol, uAtmoSun, pow(sunDot, 3.5) * 0.62);
        if (uUnderwater > 0.01) {
          float uwFog = 1.0 - exp(-dist * 0.058);
          vec3 uwCol = vec3(0.05, 0.28, 0.34);
          fogCol = mix(fogCol, uwCol, uUnderwater);
          fogAmt = mix(fogAmt, clamp(uwFog, 0.0, 0.97), uUnderwater);
        }

        vec2 mapPos = vec2(vWorldPos.x + ${(MAP_W * 0.5).toFixed(1)}, ${(MAP_H * 0.5).toFixed(1)} - vWorldPos.z);
        float darkDist = length((mapPos - vec2(${DARK_FOREST.X.toFixed(1)}, ${DARK_FOREST.Y.toFixed(1)})) / vec2(${DARK_FOREST.RX.toFixed(1)}, ${DARK_FOREST.RY.toFixed(1)}));
        float canopyShade = 1.0 - smoothstep(0.78, 1.08, darkDist);
        lit *= mix(1.0, 0.32, canopyShade);

        gl_FragColor = vec4(mix(lit, fogCol, fogAmt), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });

  const grassMesh = new THREE.Mesh(grassInstGeo, grassMat);
  grassMesh.frustumCulled = false;
  scene.add(grassMesh);

  function update(camPos, playerY = 0) {
    grassUniforms.uCamXZ.value.set(camPos.x, camPos.z);
    // Hide close-range grass when flying very high above terrain
    grassMesh.visible = (camPos.y - playerY) < 95;
  }

  return { grassUniforms, grassMesh, update, tuftCount: grassCount };
}
