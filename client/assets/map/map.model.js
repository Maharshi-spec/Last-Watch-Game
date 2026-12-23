import * as THREE from 'three';
import { createSkySystem } from '../../src/world/sky.js';
import { createTerrainSystem } from '../../src/world/terrain.js';
import { createRiverSystem } from '../../src/world/river.js';
import { createForestSystem, createGrassSystem } from '../../src/world/forest.js';
import {
  createLookoutTower,
  createWardenCabin,
  createCampCabin
} from '../buildings/cabin/cabin.model.js';
import { createBunker } from '../buildings/bunker/bunker.model.js';
import {
  createFactory,
  createAirfieldHangar,
  createPumpStation
} from '../buildings/factory/factory.model.js';
import {
  createRuinedVillage,
  createHighlandObservatory,
  createEasternRuins,
  createFieldHospital,
  createHillSchool,
  createOldChurch,
  createGraveyard,
  createFireStation,
  createRadioTowerRuins
} from '../buildings/village/village.model.js';
import {
  createRoadBridge,
  createFootCrossing,
  createDestroyedExitBridge,
  createLakeDock
} from '../buildings/bridges/bridges.model.js';
import { createDrillDerrick, createPowerline } from '../objects/tools/tools.model.js';
import { createCrashedPlane } from '../vehicles/plane/plane.model.js';
import { createWreckedCar } from '../vehicles/cars/cars.model.js';

export async function loadMapConfig() {
  const url = new URL('../../../shared/map.json', import.meta.url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load map.json (${res.status})`);
  return res.json();
}

/**
 * Assemble the complete Firewatch valley world into a THREE.Scene using shared/map.json.
 */
export async function createValleyWorld(scene, options = {}) {
  const mapData = options.mapData || (await loadMapConfig());
  const profile = options.graphicsProfile || {
    isGpu: true,
    shadowMapSize: 2048,
    detailTreeDist: 300,
    maxRenderDist: 1950
  };

  const DF = mapData.regions.darkForest || {};
  const darkForest = {
    X: DF.X ?? 1920,
    Y: DF.Y ?? 1510,
    RX: DF.RX ?? 435,
    RY: DF.RY ?? 380
  };

  const skySystem = createSkySystem(scene, {
    mapW: mapData.dimensions.width,
    mapH: mapData.dimensions.height,
    darkForest,
    shadowMapSize: profile.shadowMapSize,
    isGpu: profile.isGpu
  });
  const decorate = skySystem.applyFirewatchAtmosphere;

  const terrain = createTerrainSystem(scene, mapData, { decorate });
  const { MAP_W, MAP_H, WATER_LEVEL, LAKE, LAKE_PLATEAU, mapToWorld, worldToMap, getTerrainHeightMap, getTerrainHeightWorld } = terrain;

  const river = createRiverSystem(scene, terrain, skySystem, { isGpu: profile.isGpu });
  const forest = createForestSystem(scene, terrain, skySystem, mapData, {
    detailTreeDist: profile.detailTreeDist,
    isGpu: profile.isGpu
  });
  const grass = createGrassSystem(scene, terrain, skySystem, mapData, { isGpu: profile.isGpu });

  skySystem.buildGodRays(LAKE, mapToWorld, getTerrainHeightMap);

  const walkableBoxes = [];
  const walkableRamps = [];
  const solidColliders = [...forest.solidRockColliders];
  const solidBoxes = [];
  let wardenCabin = null;

  // Shared architecture material palette (single material set across all landmarks)
  const sharedMats = {
    wood: decorate(new THREE.MeshStandardMaterial({ color: 0x7c5132, flatShading: true, roughness: 0.88 })),
    darkWood: decorate(new THREE.MeshStandardMaterial({ color: 0x4f321e, flatShading: true, roughness: 0.92 })),
    roof: decorate(new THREE.MeshStandardMaterial({ color: 0x8f3429, flatShading: true, roughness: 0.82 })),
    concrete: decorate(new THREE.MeshStandardMaterial({ color: 0x6f6860, flatShading: true, roughness: 0.95 })),
    metal: decorate(new THREE.MeshStandardMaterial({ color: 0x4a4c4e, flatShading: true, roughness: 0.65, metalness: 0.45 })),
    canvas: decorate(new THREE.MeshStandardMaterial({ color: 0xc4b99d, flatShading: true, roughness: 0.92 }))
  };

  // 1. 10 Watchpost Towers (12 m high on 30 m clearings)
  const TOWER_H = mapData.sizes?.watchpost?.towerHeight ?? 12.0;
  for (const wp of mapData.watchposts) {
    const { x, z } = mapToWorld(wp.X, wp.Y);
    const baseY = getTerrainHeightMap(wp.X, wp.Y);
    const tower = createLookoutTower({ towerHeight: TOWER_H, materials: sharedMats });
    tower.root.position.set(x, baseY, z);
    scene.add(tower.root);

    walkableBoxes.push({
      minX: x - 3.9,
      maxX: x + 3.9,
      minZ: z - 3.9,
      maxZ: z + 3.9,
      y: baseY + tower.deckY
    });
    walkableRamps.push({
      x1: x,
      z1: z + 14.7,
      y1: baseY,
      x2: x,
      z2: z + 3.7,
      y2: baseY + tower.deckY,
      halfW: 1.4
    });
  }

  // 2. Rerouted Telephone / Powerlines (including new Post 1 650,1200 & Airfield 980,1080)
  const powerGroup = new THREE.Group();
  powerGroup.name = 'Powerlines';
  const mainLine = createPowerline(
    [[620, 110], [610, 210], [645, 330], [740, 480], [875, 650], [1110, 725], [1370, 750]],
    getTerrainHeightMap,
    mapToWorld,
    { poleMat: sharedMats.darkWood }
  );
  const northRidgeLine = createPowerline(
    [[740, 480], [670, 680], [620, 880], [638, 1040], [650, 1200]],
    getTerrainHeightMap,
    mapToWorld,
    { poleMat: sharedMats.darkWood }
  );
  powerGroup.add(mainLine.root, northRidgeLine.root);
  scene.add(powerGroup);

  // 3. Central Valley Bridge (70 x 8 m), River Foot Crossings (60 x 3 m), Exit Bridge & Lake Dock
  {
    const cb = mapData.bridges.central;
    const { x, z } = mapToWorld(cb.X, cb.Y);
    const bY = WATER_LEVEL + 3.4;
    const br = createRoadBridge({ length: cb.length, width: cb.width, materials: sharedMats });
    br.root.position.set(x, bY, z);
    br.root.rotation.y = cb.yaw || 0;
    scene.add(br.root);
    walkableBoxes.push({
      minX: x - br.halfW,
      maxX: x + br.halfW,
      minZ: z - br.halfL,
      maxZ: z + br.halfL,
      y: bY + br.deckOffset
    });
  }

  for (const cr of mapData.bridges.crossings) {
    const { x, z } = mapToWorld(cr.X, cr.Y);
    const deckY = WATER_LEVEL + 1.15;
    const fc = createFootCrossing({ length: cr.length, width: cr.width, materials: sharedMats });
    fc.root.position.set(x, deckY, z);
    fc.root.rotation.y = cr.yaw || 0;
    scene.add(fc.root);
    walkableBoxes.push({
      minX: x - 20,
      maxX: x + 20,
      minZ: z - 32,
      maxZ: z + 32,
      y: deckY + fc.deckOffset
    });
  }

  {
    const eb = mapData.bridges.exit;
    const { x, z } = mapToWorld(eb.X, eb.Y);
    const y = getTerrainHeightMap(eb.X, 72);
    const ex = createDestroyedExitBridge({ materials: sharedMats });
    ex.root.position.set(x, y, z);
    scene.add(ex.root);
  }

  {
    const { x, z } = mapToWorld(LAKE.X, LAKE.Y + LAKE.R - 4);
    const dk = createLakeDock({ materials: sharedMats });
    dk.root.position.set(x, WATER_LEVEL + 0.48, z - 5);
    scene.add(dk.root);
    walkableBoxes.push({
      minX: x - 1.7,
      maxX: x + 1.7,
      minZ: z - 12.5,
      maxZ: z + 2.5,
      y: WATER_LEVEL + 0.62
    });
  }

  // 4. Lake Backplateau (180 x 85 m, 15 m high at 1710, 620)
  {
    const { x, z } = mapToWorld(LAKE_PLATEAU.X, LAKE_PLATEAU.Y);
    const hx = LAKE_PLATEAU.halfX;
    const hz = LAKE_PLATEAU.halfY;
    const shape = new THREE.Shape();
    shape.moveTo(-hx, -hz * 0.72);
    shape.lineTo(-hx * 0.84, -hz);
    shape.lineTo(hx * 0.76, -hz * 0.94);
    shape.lineTo(hx, -hz * 0.52);
    shape.lineTo(hx * 0.94, hz * 0.68);
    shape.lineTo(hx * 0.72, hz);
    shape.lineTo(-hx * 0.80, hz * 0.92);
    shape.lineTo(-hx, hz * 0.44);
    shape.closePath();

    const plateGeo = new THREE.ShapeGeometry(shape, 2);
    plateGeo.rotateX(-Math.PI / 2);
    const plateMat = decorate(new THREE.MeshStandardMaterial({
      color: 0xb0a788,
      emissive: 0x201c12,
      emissiveIntensity: 0.35,
      roughness: 0.96,
      flatShading: true,
      side: THREE.DoubleSide
    }));
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.set(x, LAKE_PLATEAU.height + 0.03, z);
    plate.receiveShadow = true;
    plate.castShadow = true;
    scene.add(plate);
    walkableBoxes.push({
      minX: x - hx * 0.95,
      maxX: x + hx * 0.95,
      minZ: z - hz * 0.92,
      maxZ: z + hz * 0.92,
      y: LAKE_PLATEAU.height + 0.03
    });
  }

  // 5. All 22 Valley POIs (Original 14 + 8 New Locations)
  const poiGroup = new THREE.Group();
  poiGroup.name = 'ValleyPOIs';

  for (const poi of mapData.pois) {
    const { x, z } = mapToWorld(poi.X, poi.Y);
    const y = getTerrainHeightMap(poi.X, poi.Y);
    let built = null;

    switch (poi.id) {
      case 'village':
        built = createRuinedVillage({
          decorate,
          getLocalHeight: (ox, oz) => getTerrainHeightWorld(x + ox, z + oz) - y
        });
        built.root.position.set(x, y, z);
        poiGroup.add(built.root);
        for (const c of built.colliders) solidColliders.push({ x: x + c.ox, z: z + c.oz, r: c.r });
        if (built.walkableBoxes) {
          for (const w of built.walkableBoxes) {
            walkableBoxes.push({
              minX: x + w.minX,
              maxX: x + w.maxX,
              minZ: z + w.minZ,
              maxZ: z + w.maxZ,
              y: y + w.y
            });
          }
        }
        continue;
      case 'cabin': {
        const S = 1.45;
        built = createWardenCabin({ decorate, enablePointLights: true });
        built.root.position.set(x, y, z);
        built.root.rotation.y = Math.PI; // Face North (-Z) toward the valley
        built.root.scale.setScalar(S);
        poiGroup.add(built.root);

        // Because rotation.y = Math.PI, local (lx, ly, lz) -> world (x - lx*S, y + ly*S, z - lz*S)
        const addCabinBox = (lx0, lx1, lz0, lz1, extra = {}) => {
          const wx0 = x - lx1 * S;
          const wx1 = x - lx0 * S;
          const wz0 = z - lz1 * S;
          const wz1 = z - lz0 * S;
          solidBoxes.push({
            minX: Math.min(wx0, wx1),
            maxX: Math.max(wx0, wx1),
            minZ: Math.min(wz0, wz1),
            maxZ: Math.max(wz0, wz1),
            ...extra
          });
        };

        // Walkable cabin floor & porch deck + North-facing front stair ramp
        walkableBoxes.push({
          minX: x - 5.0 * S,
          maxX: x + 5.0 * S,
          minZ: z - 3.0 * S,
          maxZ: z + 3.0 * S,
          y: y + built.floorY * S
        });
        walkableRamps.push({
          x1: x + 2.45 * S,
          z1: z - 3.92 * S,
          y1: y,
          x2: x + 2.45 * S,
          z2: z - 3.0 * S,
          y2: y + built.floorY * S,
          halfW: 0.78 * S
        });

        // Crisp AABB wall boxes (leaving doorway X -2.83..-1.87 & porch stairs X -3.18..-1.72 clear!)
        addCabinBox(-5.0, 5.0, -3.05, -2.82);   // Back wall
        addCabinBox(-5.05, -4.82, -3.0, 3.0);   // Left wall & porch rail
        addCabinBox(4.82, 5.05, -3.0, 3.0);     // Right wall
        addCabinBox(-1.25, 5.0, 2.82, 3.05);    // Front-right wall
        addCabinBox(-5.0, -3.22, 2.82, 3.02);   // Front-left porch balustrade
        addCabinBox(-5.0, -2.83, 1.00, 1.20);   // Porch back wall left of door
        addCabinBox(-1.87, -1.15, 1.00, 1.20);  // Porch back wall right of door
        addCabinBox(-1.28, -1.10, 1.10, 3.0);   // Porch return wall
        addCabinBox(-2.83, -1.87, 1.02, 1.18, { kind: 'cabinDoor' }); // Closed door blocker

        wardenCabin = { asset: built, pos: new THREE.Vector3(x, y, z), scale: S };
        continue;
      }
      case 'crash':
        built = createCrashedPlane({ metalMat: sharedMats.metal });
        built.root.position.set(x, y + 1.1, z);
        built.root.rotation.set(0.14, 0.65, -0.22);
        poiGroup.add(built.root);
        solidColliders.push({ x, z, r: built.radius || 5.5 });
        continue;
      case 'bunker':
        built = createBunker('main', { concreteMat: sharedMats.concrete });
        break;
      case 'alpha':
        built = createBunker('alpha', { concreteMat: sharedMats.concrete });
        break;
      case 'factory':
        built = createFactory({ concreteMat: sharedMats.concrete, metalMat: sharedMats.metal });
        break;
      case 'airfield':
        built = createAirfieldHangar({ metalMat: sharedMats.metal, concreteMat: sharedMats.concrete });
        // Runway strip markings (360 x 120 m)
        built.root.position.set(x, y, z);
        poiGroup.add(built.root);
        solidColliders.push({ x: x - 10, z: z - 21, r: 10.0 });
        continue;
      case 'drill':
        built = createDrillDerrick({ metalMat: sharedMats.metal });
        break;
      case 'car':
        built = createWreckedCar({ bodyMat: sharedMats.roof });
        built.root.position.set(x, y + 0.6, z);
        built.root.rotation.set(0.08, 0.72, -0.14);
        poiGroup.add(built.root);
        continue;
      case 'northcamp':
        built = createCampCabin({ name: 'NorthRidgeCamp', materials: sharedMats });
        break;
      case 'highland':
        built = createHighlandObservatory({ materials: sharedMats });
        break;
      case 'timber':
        built = createCampCabin({ name: 'TimberfallCamp', materials: sharedMats, withLogs: true });
        break;
      case 'eastruins':
        built = createEasternRuins({ materials: sharedMats });
        break;
      case 'ranger':
        built = createCampCabin({ name: 'SouthReachStation', concrete: true, materials: sharedMats });
        break;
      case 'hospital':
        built = createFieldHospital({ materials: sharedMats });
        break;
      case 'school':
        built = createHillSchool({ materials: sharedMats });
        break;
      case 'church':
        built = createOldChurch({ materials: sharedMats });
        break;
      case 'graveyard':
        built = createGraveyard({ materials: sharedMats });
        break;
      case 'pump':
        built = createPumpStation({ metalMat: sharedMats.metal, concreteMat: sharedMats.concrete });
        break;
      case 'firestation':
        built = createFireStation({ materials: sharedMats });
        break;
      case 'farmhouse':
        built = createCampCabin({ name: 'Farmhouse', width: 10.5, depth: 7.4, withLogs: true, materials: sharedMats });
        break;
      case 'radiotower':
        built = createRadioTowerRuins({ materials: sharedMats });
        break;
    }

    if (built) {
      built.root.position.set(x, y, z);
      poiGroup.add(built.root);
      solidColliders.push({ x, z, r: built.radius || 6.0 });
    }
  }
  scene.add(poiGroup);

  function getZoneName(X, Y) {
    const bio = terrain.getBiomeWeights(X, Y);
    if (bio.darkForest > 0.45) return 'Dark Forest';
    if (Math.hypot(X - LAKE.X, Y - LAKE.Y) < LAKE.R + 100) return 'Silent Lake';
    if (Math.abs(X - LAKE_PLATEAU.X) < LAKE_PLATEAU.halfX && Math.abs(Y - LAKE_PLATEAU.Y) < LAKE_PLATEAU.halfY) {
      return 'Lake Backplateau';
    }
    if (bio.burned > 0.45) return 'Burned Clearing & Deep Drill';
    if (bio.aspen > 0.42) return 'Aspen & Birch Grove';
    if (bio.copper > 0.42) return 'Copper Ridge';
    const riv = terrain.getRiverInfo(X, Y);
    if (riv.dist < riv.halfW + 30) {
      if (riv.t < 0.2) return 'West River Canyon Gorge';
      if (riv.t > 0.8) return 'Eastern Waterfall Gorge';
      return 'Valley River';
    }
    for (const p of mapData.watchposts) if (Math.hypot(X - p.X, Y - p.Y) < 35) return p.name;
    for (const p of mapData.pois) if (Math.hypot(X - p.X, Y - p.Y) < 48) return p.name;
    return 'Valley of the Forgotten';
  }

  return {
    mapData,
    skySystem,
    terrain,
    river,
    forest,
    grass,
    walkableBoxes,
    walkableRamps,
    solidColliders,
    solidBoxes,
    wardenCabin,
    darkTreeColliders: forest.darkTreeColliders,
    climbableRocks: forest.climbableRocks,
    mapToWorld,
    worldToMap,
    getTerrainHeightMap,
    getTerrainHeightWorld,
    isWaterAtWorld: river.isWaterAtWorld,
    getZoneName
  };
}
