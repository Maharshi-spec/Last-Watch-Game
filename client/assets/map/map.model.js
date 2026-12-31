import * as THREE from 'three';
import { createSkySystem } from '../../src/world/sky.js';
import { createTerrainSystem } from '../../src/world/terrain.js';
import { createRiverSystem } from '../../src/world/river.js';
import { createForestSystem, createGrassSystem } from '../../src/world/forest.js';
import {
  createWardenCabin,
  createCampCabin
} from '../buildings/cabin/cabin.model.js';
import { createWatchpost } from '../buildings/watchpost/watchpost.model.js';
import { createSouthReachStation } from '../buildings/south_reach_station/south_reach_station.model.js';
import { createAirfield } from '../buildings/airfield/airfield.model.js';
import { createBunker } from '../buildings/bunker/bunker.model.js';
import {
  createFactory,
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
  const watchposts = [];
  let wardenCabin = null;
  let southReachStation = null;
  let airfield = null;

  // Shared architecture material palette (single material set across all landmarks)
  const sharedMats = {
    wood: decorate(new THREE.MeshStandardMaterial({ color: 0x7c5132, flatShading: true, roughness: 0.88 })),
    darkWood: decorate(new THREE.MeshStandardMaterial({ color: 0x4f321e, flatShading: true, roughness: 0.92 })),
    roof: decorate(new THREE.MeshStandardMaterial({ color: 0x8f3429, flatShading: true, roughness: 0.82 })),
    concrete: decorate(new THREE.MeshStandardMaterial({ color: 0x6f6860, flatShading: true, roughness: 0.95 })),
    metal: decorate(new THREE.MeshStandardMaterial({ color: 0x4a4c4e, flatShading: true, roughness: 0.65, metalness: 0.45 })),
    canvas: decorate(new THREE.MeshStandardMaterial({ color: 0xc4b99d, flatShading: true, roughness: 0.92 }))
  };

  // 1. 10 Detailed Watchpost Compounds (scaled 1.45x to match Warden Cabin: 26.1 x 26.1 m perimeter)
  const WP_SCALE = 1.45;
  for (const wp of mapData.watchposts) {
    const { x, z } = mapToWorld(wp.X, wp.Y);
    const baseY = getTerrainHeightMap(wp.X, wp.Y);
    const post = createWatchpost({ decorate, enablePointLights: false });
    post.root.position.set(x, baseY, z);
    post.root.scale.setScalar(WP_SCALE);
    scene.add(post.root);

    watchposts.push({
      info: wp,
      asset: post,
      pos: new THREE.Vector3(x, baseY, z),
      scale: WP_SCALE,
      rotationY: 0
    });

    const bHalf = post.constants.B_HALF;
    const gHalf = post.constants.GATE_HALF;
    const deckY = post.constants.DECK_Y;
    const addWpBox = (lx0, lx1, lz0, lz1, extra = {}) => {
      const box = {
        minX: x + Math.min(lx0, lx1) * WP_SCALE,
        maxX: x + Math.max(lx0, lx1) * WP_SCALE,
        minZ: z + Math.min(lz0, lz1) * WP_SCALE,
        maxZ: z + Math.max(lz0, lz1) * WP_SCALE,
        ...extra
      };
      if (extra.localMinY !== undefined) box.minY = baseY + extra.localMinY * WP_SCALE;
      if (extra.localMaxY !== undefined) box.maxY = baseY + extra.localMaxY * WP_SCALE;
      solidBoxes.push(box);
    };

    // Scrap perimeter walls + sliding front gate (+Z)
    addWpBox(-bHalf, bHalf, -bHalf - 0.25, -bHalf + 0.25);     // North wall
    addWpBox(-bHalf - 0.25, -bHalf + 0.25, -bHalf, bHalf);     // West wall
    addWpBox(bHalf - 0.25, bHalf + 0.25, -bHalf, bHalf);       // East wall
    addWpBox(-bHalf, -gHalf, bHalf - 0.25, bHalf + 0.25);      // South wall left of gate
    addWpBox(gHalf, bHalf, bHalf - 0.25, bHalf + 0.25);        // South wall right of gate
    addWpBox(-gHalf, gHalf, bHalf - 0.16, bHalf + 0.28, {
      kind: 'watchpostGate',
      watchpostId: wp.id
    });

    // Ground-level tower leg core (keeps winding exterior stairs at ±2.22..±3.28 clear!)
    addWpBox(-2.08, 2.08, -2.08, 2.08, { localMaxY: deckY - 0.5 });

    // Ground camp props
    addWpBox(-4.9, -3.5, 2.9, 4.3, { localMaxY: 2.0 });        // Campfire & tripod
    addWpBox(-6.1, -4.4, 1.6, 4.2, { localMaxY: 1.5 });        // Log bench & crates
    addWpBox(3.95, 4.85, 4.35, 5.25, { localMaxY: 2.0 });      // Watchscope tripod
    addWpBox(4.0, 6.4, 0.55, 3.05, { localMaxY: 2.0 });        // A-frame ground tent

    // Upper cabin walls (leaving North stair-entry doorway x ∈ [-0.45, 0.45] open!)
    addWpBox(-1.50, -1.30, -1.45, 1.45, { localMinY: deckY - 0.5 });   // West cabin wall
    addWpBox(1.30, 1.50, -1.45, 1.45, { localMinY: deckY - 0.5 });     // East cabin wall
    addWpBox(-1.45, 1.45, 1.30, 1.50, { localMinY: deckY - 0.5 });     // South cabin wall
    addWpBox(-1.45, -0.45, -1.50, -1.30, { localMinY: deckY - 0.5 });  // North wall left of door
    addWpBox(0.45, 1.45, -1.50, -1.30, { localMinY: deckY - 0.5 });    // North wall right of door

    // Upper cabin interior props
    addWpBox(-1.25, -0.42, -0.42, 0.82, { localMinY: deckY - 0.5 });   // Bearing table
    addWpBox(-1.18, -0.46, -1.22, -0.70, { localMinY: deckY - 0.5 });  // Storage box
    addWpBox(0.40, 1.28, -0.80, 1.00, { localMinY: deckY - 0.5 });     // Bed
    addWpBox(-0.55, 0.55, 0.80, 1.24, { localMinY: deckY - 0.5 });     // Firewood stack

    // Observation deck perimeter edge railings (prevents falling off top; keeps North stair entry [-2.26..-1.10] open)
    addWpBox(-2.32, -2.20, -2.26, 2.26, { localMinY: deckY - 0.4 });   // Deck West rail
    addWpBox(2.20, 2.32, -2.26, 2.26, { localMinY: deckY - 0.4 });     // Deck East rail
    addWpBox(-2.26, 2.26, 2.20, 2.32, { localMinY: deckY - 0.4 });     // Deck South rail
    addWpBox(-1.10, 2.26, -2.32, -2.20, { localMinY: deckY - 0.4 });   // Deck North rail (East of stair entry)

    // Landing 3 edge railings (top of Flight 3 -> Deck entry)
    addWpBox(-2.32, -1.08, -3.32, -3.22, { localMinY: deckY - 0.6 });  // Landing 3 North rail
    addWpBox(-2.34, -2.24, -3.25, -2.22, { localMinY: deckY - 0.6 });  // Landing 3 West rail

    // Stair Flight 3 handrails (z = -2.75, x: 2.15 -> -1.10, y: 5.10 -> 7.60)
    addWpBox(-1.10, 2.22, -3.34, -3.26, { localMinY: 4.8, localMaxY: deckY + 1.1 }); // Flight 3 outer North rail
    addWpBox(-1.10, 2.18, -2.24, -2.16, { localMinY: 4.8, localMaxY: deckY + 1.1 }); // Flight 3 inner South rail

    // Landing 2 edge railings (x: 2.10..3.30, z: -3.30..-2.10, y = 5.10)
    addWpBox(2.15, 3.34, -3.34, -3.26, { localMinY: 4.6, localMaxY: 6.3 });  // Landing 2 North rail
    addWpBox(3.26, 3.34, -3.30, -2.15, { localMinY: 4.6, localMaxY: 6.3 });  // Landing 2 East rail

    // Stair Flight 2 handrails (x = 2.75, z: 2.15 -> -2.15, y: 2.55 -> 5.10)
    addWpBox(3.26, 3.34, -2.20, 2.20, { localMinY: 2.2, localMaxY: 5.8 });   // Flight 2 outer East rail
    addWpBox(2.16, 2.24, -2.20, 2.20, { localMinY: 2.2, localMaxY: 5.8 });   // Flight 2 inner West rail

    // Landing 1 edge railings (x: 2.10..3.30, z: 2.10..3.30, y = 2.55)
    addWpBox(2.15, 3.34, 3.26, 3.34, { localMinY: 2.0, localMaxY: 3.8 });    // Landing 1 South rail
    addWpBox(3.26, 3.34, 2.15, 3.30, { localMinY: 2.0, localMaxY: 3.8 });    // Landing 1 East rail

    // Stair Flight 1 handrails (z = 2.75, x: -2.05 -> 2.15, y: 0 -> 2.55)
    addWpBox(-2.05, 2.20, 3.26, 3.34, { localMinY: 0.25, localMaxY: 3.2 });  // Flight 1 outer South rail (keeps entry at x=-2.05 open)
    addWpBox(-1.90, 2.18, 2.16, 2.24, { localMinY: 0.25, localMaxY: 3.2 });  // Flight 1 inner North rail

    // Observation deck walkable surface (stairs & landings resolved via resolveWatchpostSurfaceY)
    walkableBoxes.push({
      minX: x - 2.26 * WP_SCALE,
      maxX: x + 2.26 * WP_SCALE,
      minZ: z - 2.26 * WP_SCALE,
      maxZ: z + 2.26 * WP_SCALE,
      y: baseY + post.deckY * WP_SCALE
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
        built = createAirfield({ includeTerrain: false, includeAmbientDust: false, decorate });
        built.root.position.set(x, y, z);
        poiGroup.add(built.root);
        airfield = { asset: built, pos: new THREE.Vector3(x, y, z) };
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
      case 'ranger': {
        const SR_SCALE = 1.45; // Matches Warden Cabin scale (34.8 x 23.2 m compound)
        const rotY = -Math.PI / 2; // Gate (+Z local) faces West straight toward the arriving road
        built = createSouthReachStation({ decorate, enablePointLights: profile.isGpu !== false });
        built.root.position.set(x, y, z);
        built.root.rotation.y = rotY;
        built.root.scale.setScalar(SR_SCALE);
        built.root.updateMatrixWorld(true);
        poiGroup.add(built.root);

        const cA = new THREE.Vector3();
        const cB = new THREE.Vector3();
        const addSrBox = (lx0, lx1, lz0, lz1, extra = {}) => {
          cA.set(lx0, 0, lz0);
          cB.set(lx1, 0, lz1);
          built.root.localToWorld(cA);
          built.root.localToWorld(cB);
          solidBoxes.push({
            minX: Math.min(cA.x, cB.x),
            maxX: Math.max(cA.x, cB.x),
            minZ: Math.min(cA.z, cB.z),
            maxZ: Math.max(cA.z, cB.z),
            ...extra
          });
        };

        const { HALF_X, HALF_Z, GATE_MIN_X, GATE_MAX_X, GATE_Z } = built.constants;
        // 1. Perimeter fence, double gate, mailbox & flagpole
        addSrBox(-HALF_X, HALF_X, -HALF_Z - 0.18, -HALF_Z + 0.18);          // Back fence
        addSrBox(-HALF_X - 0.18, -HALF_X + 0.18, -HALF_Z, HALF_Z);          // Left fence
        addSrBox(HALF_X - 0.18, HALF_X + 0.18, -HALF_Z, HALF_Z);            // Right fence
        addSrBox(-HALF_X, GATE_MIN_X, GATE_Z - 0.18, GATE_Z + 0.18);        // Front fence left of gate
        addSrBox(GATE_MAX_X, HALF_X, GATE_Z - 0.18, GATE_Z + 0.18);         // Front fence right of gate
        addSrBox(GATE_MIN_X, GATE_MAX_X, GATE_Z - 0.18, GATE_Z + 0.18, {    // Double gate blocker
          kind: 'southReachGate'
        });
        addSrBox(0.58, 1.02, 7.78, 8.24);                                   // Mailbox post
        addSrBox(-5.72, -5.48, 1.28, 1.52);                                 // Flagpole base

        // 2. L-shaped Ranger Station walls & hinged doors
        addSrBox(-6.4, 3.6, -6.05, -5.81);                                  // North wall
        addSrBox(-6.45, -6.21, -6.0, -1.2);                                 // West wall
        addSrBox(3.41, 3.65, -6.0, 2.0);                                    // East wall
        addSrBox(-6.4, -2.51, -1.32, -1.08);                                // North wing south wall (left of door)
        addSrBox(-1.49, -0.4, -1.32, -1.08);                                // North wing south wall (right of door)
        addSrBox(-2.51, -1.49, -1.28, -1.12, { kind: 'srDoor', doorKey: 'stDoorOpen' });
        addSrBox(-0.52, -0.28, -1.2, -0.02);                                // L-wing west wall (north of door)
        addSrBox(-0.52, -0.28, 0.92, 2.0);                                  // L-wing west wall (south of door)
        addSrBox(-0.48, -0.32, -0.02, 0.92, { kind: 'srDoor', doorKey: 'sideDoorOpen' });
        addSrBox(-0.4, 3.6, 1.81, 2.05);                                    // L-wing south wall
        addSrBox(-5.22, -5.02, -1.2, 0.98);                                 // Porch west rail
        addSrBox(-5.20, -3.55, 0.84, 1.04);                                 // Porch south rail (left of stairs)
        addSrBox(-2.05, -0.40, 0.84, 1.04);                                 // Porch south rail (right of stairs)
        addSrBox(-5.85, -5.25, 0.55, 1.15);                                 // Porch rain barrel
        addSrBox(-7.00, -6.15, -4.08, -3.12);                               // Stone chimney

        // 3. Ranger Station interior props
        addSrBox(-6.0, -4.0, -5.6, -4.4);                                   // Bed
        addSrBox(-6.15, -5.25, -2.65, -1.75);                               // Wood stove
        addSrBox(-1.9, 0.2, -5.0, -4.05);                                   // Dispatch desk
        addSrBox(0.65, 1.20, -5.75, -4.80);                                 // Filing cabinet
        addSrBox(0.55, 2.05, -0.35, 0.75);                                  // Briefing table
        addSrBox(2.72, 3.46, -0.97, 1.77);                                  // Kitchenette counter
        addSrBox(-0.28, 0.35, 1.32, 1.82);                                  // Supply locker

        // 4. Storage Cabin (Shed) walls, barn doors, lean-to & interior workshop
        addSrBox(5.60, 10.20, 1.75, 1.99);                                  // Shed north wall
        addSrBox(10.01, 10.25, 1.80, 5.60);                                 // Shed east wall
        addSrBox(5.60, 10.20, 5.41, 5.65);                                  // Shed south wall
        addSrBox(5.55, 5.79, 1.80, 2.80);                                   // Shed west wall (north of barn doors)
        addSrBox(5.55, 5.79, 4.60, 5.60);                                   // Shed west wall (south of barn doors)
        addSrBox(5.59, 5.75, 2.80, 4.60, { kind: 'srDoor', doorKey: 'shedOpen' });
        addSrBox(5.20, 5.76, 1.20, 1.76);                                   // Shed NW rain barrel
        addSrBox(5.80, 9.55, 5.85, 6.75);                                   // South lean-to drums, firewood & tire
        addSrBox(6.0, 9.8, 2.02, 2.72);                                     // Interior workbench
        addSrBox(9.35, 10.02, 2.85, 5.25);                                  // Interior 4-tier shelving
        addSrBox(7.18, 8.02, 4.13, 4.77);                                   // Interior footlocker

        // 5. 4x4 Ranger SUV ("SR-04")
        addSrBox(-9.35, -5.05, 2.35, 5.25);

        // 6. Radio Tower security fence, gate, diesel generator & tower base
        addSrBox(5.4, 10.8, -6.70, -6.50);                                  // Security fence north
        addSrBox(5.4, 10.8, -1.50, -1.30);                                  // Security fence south
        addSrBox(10.70, 10.90, -6.6, -1.4);                                 // Security fence east
        addSrBox(5.30, 5.50, -6.6, -4.5);                                   // Security fence west (north of gate)
        addSrBox(5.30, 5.50, -3.1, -1.4);                                   // Security fence west (south of gate)
        addSrBox(5.32, 5.48, -4.5, -3.1, { kind: 'srDoor', doorKey: 'secGateOpen' });
        addSrBox(5.93, 7.17, -3.00, -2.10);                                 // Diesel generator
        addSrBox(6.55, 9.65, -5.55, -2.45);                                 // Radio tower footings & core

        southReachStation = {
          asset: built,
          pos: new THREE.Vector3(x, y, z),
          scale: SR_SCALE,
          rotationY: rotY
        };
        continue;
      }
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
    southReachStation,
    airfield,
    watchposts,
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
