import * as THREE from 'three';
export {
  VILLAGE_ROADS,
  getVillageRoadFactor,
  createVillagePalette,
  createBrokenCottage,
  createGeneralStore,
  createBarnWorkshop,
  createOuthouseShed,
  createMarketStall,
  createTownWell,
  createVillageWaterTower,
  createVillageChapelRuin,
  createDetailedCar,
  createPickupTruck,
  createWoodenCart,
  createRuinedVillage,
  createCutawayShowcase
} from './ruined_village.model.js';
import { createRuinedVillage } from './ruined_village.model.js';

function createBuildingMats(decorate = m => m) {
  return {
    wood: decorate(new THREE.MeshStandardMaterial({ color: 0x7c5132, flatShading: true, roughness: 0.88 })),
    darkWood: decorate(new THREE.MeshStandardMaterial({ color: 0x4f321e, flatShading: true, roughness: 0.92 })),
    roof: decorate(new THREE.MeshStandardMaterial({ color: 0x8f3429, flatShading: true, roughness: 0.82 })),
    concrete: decorate(new THREE.MeshStandardMaterial({ color: 0x6f6860, flatShading: true, roughness: 0.95 })),
    metal: decorate(new THREE.MeshStandardMaterial({ color: 0x4a4c4e, flatShading: true, roughness: 0.65, metalness: 0.45 })),
    canvas: decorate(new THREE.MeshStandardMaterial({ color: 0xc4b99d, flatShading: true, roughness: 0.92 }))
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
 * Highland Observatory (20 x 20 m).
 */
export function createHighlandObservatory(options = {}) {
  const mats = options.materials || createBuildingMats(options.decorate);
  const g = new THREE.Group();
  g.name = 'HighlandObservatory';
  const base = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 7.0, 5.2, 8), mats.concrete);
  base.position.y = 2.6;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(6.4, 3.6, 8), mats.roof);
  roof.position.y = 7.0;
  roof.castShadow = true;
  g.add(roof);

  addBox(g, 0.5, 8.5, 0.5, 0, 10.3, 0, mats.metal);
  return { root: g, radius: 6.5 };
}

/**
 * Eastern Ruins (50 x 40 m).
 */
export function createEasternRuins(options = {}) {
  const mats = options.materials || createBuildingMats(options.decorate);
  const g = new THREE.Group();
  g.name = 'EasternRuins';
  for (const [px, pz] of [[-7, -5], [7, -5], [-7, 5], [7, 5]]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.15, 5.6, 6), mats.concrete);
    pillar.position.set(px, 2.8, pz);
    pillar.rotation.z = (px + pz) * 0.006;
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    g.add(pillar);
  }
  addBox(g, 17, 0.8, 2.4, 0, 5.2, -5, mats.concrete);
  return { root: g, radius: 8.0 };
}

/**
 * Field Hospital (1250, 1150) - weathered medical compound & red-cross tent roof.
 */
export function createFieldHospital(options = {}) {
  const mats = options.materials || createBuildingMats(options.decorate);
  const g = new THREE.Group();
  g.name = 'FieldHospital';

  addBox(g, 14, 4.2, 8.5, 0, 2.1, 0, mats.canvas);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(9.6, 2.8, 4), mats.roof);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.25, 1, 0.82);
  roof.position.set(0, 5.5, 0);
  roof.castShadow = true;
  g.add(roof);

  addBox(g, 6.2, 3.6, 5.4, 11, 1.8, -1.5, mats.wood);
  const annexRoof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 2.0, 4), mats.darkWood);
  annexRoof.rotation.y = Math.PI / 4;
  annexRoof.position.set(11, 4.5, -1.5);
  annexRoof.castShadow = true;
  g.add(annexRoof);

  return { root: g, radius: 9.5 };
}

/**
 * Hill School (700, 1380) - old valley schoolhouse with bell tower.
 */
export function createHillSchool(options = {}) {
  const mats = options.materials || createBuildingMats(options.decorate);
  const g = new THREE.Group();
  g.name = 'HillSchool';
  addBox(g, 12.0, 4.6, 8.0, 0, 2.3, 0, mats.wood);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(8.8, 3.0, 4), mats.roof);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.25, 1, 0.9);
  roof.position.y = 6.0;
  roof.castShadow = true;
  g.add(roof);

  addBox(g, 2.2, 2.8, 2.2, -3.5, 7.6, 0, mats.darkWood);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(2.0, 1.8, 4), mats.roof);
  cap.rotation.y = Math.PI / 4;
  cap.position.set(-3.5, 9.8, 0);
  cap.castShadow = true;
  g.add(cap);

  return { root: g, radius: 7.2 };
}

/**
 * Old Church (350, 1350) - timber mountain chapel with steeple.
 */
export function createOldChurch(options = {}) {
  const mats = options.materials || createBuildingMats(options.decorate);
  const g = new THREE.Group();
  g.name = 'OldChurch';
  addBox(g, 8.5, 5.2, 13.5, 0, 2.6, 0, mats.darkWood);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(8.6, 3.4, 4), mats.roof);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(0.85, 1, 1.35);
  roof.position.y = 6.8;
  roof.castShadow = true;
  g.add(roof);

  addBox(g, 2.6, 4.5, 2.6, 0, 8.4, -4.6, mats.wood);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.2, 5.4, 4), mats.roof);
  spire.rotation.y = Math.PI / 4;
  spire.position.set(0, 13.2, -4.6);
  spire.castShadow = true;
  g.add(spire);

  return { root: g, radius: 7.0 };
}

/**
 * Graveyard (950, 1350) - stone headstones & perimeter wall ruins.
 */
export function createGraveyard(options = {}) {
  const mats = options.materials || createBuildingMats(options.decorate);
  const g = new THREE.Group();
  g.name = 'Graveyard';
  for (let row = -2; row <= 2; row++) {
    for (let col = -3; col <= 3; col++) {
      if ((row + col) % 2 === 0 && Math.abs(col) < 3) {
        const stone = addBox(g, 0.85, 1.35, 0.28, col * 2.8, 0.65, row * 3.1, mats.concrete);
        stone.rotation.z = ((row * 7 + col * 11) % 5) * 0.03;
      }
    }
  }
  addBox(g, 20, 1.0, 0.6, 0, 0.5, -9, mats.concrete);
  addBox(g, 20, 1.0, 0.6, 0, 0.5, 9, mats.concrete);
  return { root: g, radius: 6.5 };
}

/**
 * Fire Station (1550, 250) - forestry engine bay & watch shack.
 */
export function createFireStation(options = {}) {
  const mats = options.materials || createBuildingMats(options.decorate);
  const g = new THREE.Group();
  g.name = 'FireStation';
  addBox(g, 13.0, 5.2, 10.0, 0, 2.6, 0, mats.roof);
  addBox(g, 4.2, 3.8, 0.35, -3.2, 1.9, 5.05, mats.metal);
  addBox(g, 4.2, 3.8, 0.35, 3.2, 1.9, 5.05, mats.metal);
  addBox(g, 3.2, 8.2, 3.2, -5.2, 4.1, -3.5, mats.concrete);
  return { root: g, radius: 7.5 };
}

/**
 * Radio Tower Ruins (2000, 1050) - broken lattice mast & relay shack.
 */
export function createRadioTowerRuins(options = {}) {
  const mats = options.materials || createBuildingMats(options.decorate);
  const g = new THREE.Group();
  g.name = 'RadioTowerRuins';
  addBox(g, 5.5, 3.2, 4.8, -4.5, 1.6, 2.5, mats.concrete);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.4, 22, 4), mats.metal);
  mast.position.set(2.5, 10.5, -1.5);
  mast.rotation.z = 0.12;
  mast.castShadow = true;
  g.add(mast);

  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.45, 9, 4), mats.metal);
  tip.position.set(6.5, 1.4, 3.5);
  tip.rotation.set(0.25, 0.4, 1.38);
  tip.castShadow = true;
  g.add(tip);

  return { root: g, radius: 6.0 };
}

export function createVillageShowcase() {
  const root = new THREE.Group();
  root.add(createRuinedVillage().root);
  return { root };
}
