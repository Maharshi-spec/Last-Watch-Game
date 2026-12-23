import * as THREE from 'three';

function createBridgeMats(decorate = m => m) {
  return {
    wood: decorate(new THREE.MeshStandardMaterial({ color: 0x7c5132, flatShading: true, roughness: 0.88 })),
    darkWood: decorate(new THREE.MeshStandardMaterial({ color: 0x4f321e, flatShading: true, roughness: 0.92 })),
    concrete: decorate(new THREE.MeshStandardMaterial({ color: 0x6f6860, flatShading: true, roughness: 0.95 }))
  };
}

function addBox(parent, w, h, d, x, y, z, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Road Bridge (70 m long x 8 m wide) for Central Valley Bridge (1370, 750).
 */
export function createRoadBridge(options = {}) {
  const mats = options.materials || createBridgeMats(options.decorate);
  const length = options.length ?? 70;
  const width = options.width ?? 8;
  const g = new THREE.Group();
  g.name = 'RoadBridge';

  addBox(g, width, 0.48, length, 0, 0, 0, mats.wood);
  const halfW = width * 0.5 - 0.2;
  const halfL = length * 0.5 - 4;
  for (const sx of [-halfW, halfW]) {
    addBox(g, 0.34, 1.35, length, sx, 0.85, 0, mats.darkWood);
    for (let pz = -halfL; pz <= halfL; pz += 11) {
      addBox(g, 0.72, 9.0, 0.72, sx, -4.4, pz, mats.concrete);
    }
  }
  return { root: g, halfW: width * 0.5 + 0.3, halfL: length * 0.5, deckOffset: 0.24 };
}

/**
 * Timber Foot Crossing (60 m long x 3 m wide) for Western (650, 845) & Eastern (2040, 920).
 */
export function createFootCrossing(options = {}) {
  const mats = options.materials || createBridgeMats(options.decorate);
  const length = options.length ?? 60;
  const width = options.width ?? 3;
  const g = new THREE.Group();
  g.name = 'FootCrossing';

  addBox(g, width, 0.36, length, 0, 0, 0, mats.wood);
  const halfW = width * 0.5 - 0.16;
  const halfL = length * 0.5 - 3;
  for (const sx of [-halfW, halfW]) {
    addBox(g, 0.22, 1.05, length, sx, 0.68, 0, mats.darkWood);
    for (let pz = -halfL; pz <= halfL; pz += 10) {
      addBox(g, 0.46, 7.2, 0.46, sx, -3.7, pz, mats.concrete);
    }
  }
  return { root: g, halfW: width * 0.5 + 0.2, halfL: length * 0.5, deckOffset: 0.18 };
}

/**
 * Destroyed Exit Bridge (40 x 8 m) at (625, 40).
 */
export function createDestroyedExitBridge(options = {}) {
  const mats = options.materials || createBridgeMats(options.decorate);
  const g = new THREE.Group();
  g.name = 'DestroyedExitBridge';

  const s1 = addBox(g, 8.0, 0.85, 19.0, 0, -1.6, -11.5, mats.concrete);
  s1.rotation.x = 0.24;
  const s2 = addBox(g, 8.0, 0.85, 19.0, 0, -2.8, 13.0, mats.concrete);
  s2.rotation.x = -0.34;
  return { root: g };
}

/**
 * Weathered Silent Lake Dock.
 */
export function createLakeDock(options = {}) {
  const mats = options.materials || createBridgeMats(options.decorate);
  const g = new THREE.Group();
  g.name = 'LakeDock';
  addBox(g, 3.2, 0.24, 15, 0, 0, 0, mats.wood);
  for (const sx of [-1.45, 1.45]) {
    for (let pz = -6.5; pz <= 6.5; pz += 3.25) {
      addBox(g, 0.24, 2.8, 0.24, sx, -0.5, pz, mats.wood);
    }
  }
  return { root: g, deckOffset: 0.14 };
}

export function createBridgesShowcase() {
  const root = new THREE.Group();
  const road = createRoadBridge().root;
  road.position.set(-14, 4, 0);
  const foot = createFootCrossing().root;
  foot.position.set(4, 2.5, 0);
  const broken = createDestroyedExitBridge().root;
  broken.position.set(18, 4, 0);
  const dock = createLakeDock().root;
  dock.position.set(30, 1.2, 0);
  root.add(road, foot, broken, dock);
  return { root };
}
