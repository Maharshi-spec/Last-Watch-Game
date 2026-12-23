import * as THREE from 'three';
import {
  createVillagePalette,
  createDetailBuilder,
  addDetailedCrate,
  addDetailedBarrel
} from './village_kit.js';
import { createBrokenCottage, createGeneralStore } from './cottage_store.js';
import {
  createBarnWorkshop,
  createOuthouseShed,
  createMarketStall,
  createTownWell,
  createVillageChapelRuin,
  createVillageWaterTower,
  createDetailedCar,
  createPickupTruck,
  createWoodenCart,
  buildCarInto,
  buildPickupInto,
  buildCartInto,
  addBrokenStoneWall,
  addTimberFence,
  addStreetLamp
} from './barn_props.js';

export {
  createVillagePalette,
  createBrokenCottage,
  createGeneralStore,
  createBarnWorkshop,
  createOuthouseShed,
  createMarketStall,
  createTownWell,
  createVillageChapelRuin,
  createVillageWaterTower,
  createDetailedCar,
  createPickupTruck,
  createWoodenCart
};

function distSeg(px, pz, x1, z1, x2, z2) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const l2 = dx * dx + dz * dz;
  if (l2 === 0) return Math.hypot(px - x1, pz - z1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / l2));
  return Math.hypot(px - (x1 + t * dx), pz - (z1 + t * dz));
}

function distPoly(px, pz, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = distSeg(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Multi-branch organic dirt village road network matching the reference map & isometric layout.
 * Village-local coords: X in [-70..70], Z in [-55..55] (-Z is North).
 */
export const VILLAGE_ROADS = [
  { width: 4.1, pts: [[-66, 48], [-42, 34], [-18, 18], [0, 0], [18, -14], [46, -26], [68, -36]] },
  { width: 3.4, pts: [[-60, -24], [-34, -12], [-14, -4], [0, 0], [16, 14], [38, 28], [64, 42]] },
  { width: 3.2, pts: [[-8, 52], [-4, 24], [0, 0], [2, -22], [0, -52]] },
  { width: 2.7, pts: [[-24, -12], [-22, -26], [0, -23], [22, -19], [34, -14]] },
  { width: 2.5, pts: [[-34, 14], [-16, 20], [-2, 22], [20, 20], [42, 8]] }
];

export function getVillageRoadFactor(lx, lz) {
  let dMin = Infinity;
  let wBest = 3.5;
  for (let i = 0; i < VILLAGE_ROADS.length; i++) {
    const d = distPoly(lx, lz, VILLAGE_ROADS[i].pts) - VILLAGE_ROADS[i].width;
    if (d < dMin) {
      dMin = d;
      wBest = VILLAGE_ROADS[i].width;
    }
  }
  const dPlaza = Math.hypot(lx, lz) - 10.5;
  const edge = Math.min(dMin, dPlaza);
  const t = Math.max(0, Math.min(1, 1 - (edge + 0.5) / 2.6));
  return { factor: t * t * (3 - 2 * t), isPlaza: dPlaza < 0.8, rut: Math.abs(dMin + wBest * 0.42) };
}

/**
 * Complete 140 m x 110 m Ruined Village Compound matching the exact uploaded reference sheet.
 */
export function createRuinedVillage(options = {}) {
  const mats = options.villageMaterials || createVillagePalette(options.decorate);
  const getH = options.getLocalHeight || (() => 0);
  const root = new THREE.Group();
  root.name = 'RuinedVillage';

  const colliders = [];
  const walkableBoxes = [];
  const addChild = (built) => {
    root.add(built.root);
    if (built.colliders) for (const c of built.colliders) colliders.push(c);
    if (built.walkableBoxes) for (const w of built.walkableBoxes) walkableBoxes.push(w);
  };

  // 1. Central Town Well
  {
    const well = createTownWell({ materials: mats, x: 0, y: getH(0, 0), z: 0 });
    root.add(well.root);
    colliders.push({ ox: 0, oz: 0, r: well.radius });
  }

  // 2. Hero North 2-Story General Store / Manor (top center, facing SW into plaza)
  addChild(createGeneralStore(0, { materials: mats, x: 2, y: getH(2, -34), z: -34, ry: -0.22 }));

  // 3. NW Ruined Bell Church / Chapel Facade (top left)
  addChild(createVillageChapelRuin({ materials: mats, x: -30, y: getH(-30, -24), z: -24, ry: 0.48 }));

  // 4. Mid-Right Red Timber Barn / Workshop Garage (with side lean-to & parked sedan inside)
  addChild(createBarnWorkshop({ materials: mats, x: 32, y: getH(32, -8), z: -8, ry: -0.45 }));

  // 5. 5 Small Broken Cottages (each with porch, chimney, beds, tables, shelves & broken roofs)
  addChild(createBrokenCottage(0, { materials: mats, x: -16, y: getH(-16, -12), z: -12, ry: 0.45 }));
  addChild(createBrokenCottage(1, { materials: mats, x: -36, y: getH(-36, 12), z: 12, ry: 0.52 }));
  addChild(createBrokenCottage(2, { materials: mats, x: -42, y: getH(-42, -6), z: -6, ry: 0.50 }));
  addChild(createBrokenCottage(3, { materials: mats, x: -2, y: getH(-2, 32), z: 32, ry: -2.62 }));
  addChild(createBrokenCottage(4, { materials: mats, x: 24, y: getH(24, 24), z: 24, ry: -2.55 }));

  // 6. Covered Market Stalls & Outhouse Sheds (both whole & half-collapsed variants)
  addChild(createMarketStall(0, { materials: mats, x: -20, y: getH(-20, 8), z: 8, ry: 0.52 }));
  addChild(createMarketStall(1, { materials: mats, x: 14, y: getH(14, -14), z: -14, ry: -0.32 }));
  addChild(createOuthouseShed({ materials: mats, x: 14, y: getH(14, 10), z: 10, ry: -2.45, variant: 0 }));
  addChild(createOuthouseShed({ materials: mats, x: -26, y: getH(-26, 26), z: 26, ry: 0.52, variant: 1 }));
  addChild(createOuthouseShed({ materials: mats, x: 48, y: getH(48, 2), z: 2, ry: -0.45, variant: 0 }));

  // 7. NE Water Tower
  {
    const wt = createVillageWaterTower({ materials: mats, x: 48, y: getH(48, -32), z: -32 });
    root.add(wt.root);
    colliders.push({ ox: 48, oz: -32, r: wt.radius });
  }

  // 8. Batched Village Vehicles, Carts, Walls, Fences, Street Lamps, Props & Perimeter Trees
  const pb = createDetailBuilder(mats, true);

  buildCarInto(pb, -16, getH(-16, 20), 20, 0.72, mats, 0);
  colliders.push({ ox: -16, oz: 20, r: 2.1 });
  buildCarInto(pb, -26, getH(-26, 16), 16, 0.68, mats, 2);
  colliders.push({ ox: -26, oz: 16, r: 2.1 });
  buildPickupInto(pb, 26, getH(26, 8), 8, -1.15, mats);
  colliders.push({ ox: 26, oz: 8, r: 2.3 });
  buildCartInto(pb, -8, getH(-8, -2), -2, 0.45, mats);
  colliders.push({ ox: -8, oz: -2, r: 1.4 });
  buildCartInto(pb, 46, getH(46, 18), 18, -0.70, mats);
  colliders.push({ ox: 46, oz: 18, r: 1.4 });

  // Multi-stone ruined perimeter walls
  for (const [wx, wz, len, ry] of [[-26, 40, 14, -0.35], [32, 34, 22, 0.48], [-46, -24, 14, 0.55], [16, -26, 12, -0.25], [48, -16, 12, 1.1]]) {
    addBrokenStoneWall(pb, colliders, wx, getH(wx, wz), wz, len, ry, mats);
  }
  // Timber fences
  for (const [fx, fz, len, ry] of [[-14, 38, 16, -0.45], [44, 22, 16, 0.52], [52, 14, 12, -1.0], [-50, 18, 12, 0.6]]) {
    addTimberFence(pb, colliders, fx, getH(fx, fz), fz, len, ry, mats);
  }
  // Street lamps
  for (const [lx, lz, ry] of [[-46, 4, 0.5], [14, -22, -0.3], [-4, 14, 0.1], [20, 4, -2.5]]) {
    addStreetLamp(pb, lx, getH(lx, lz), lz, ry, mats);
  }
  // Scattered crates, barrels, concrete barriers & stacked firewood logs
  [[-6, -6], [6, 6], [-12, 2], [12, -8], [-32, 20], [18, -2], [38, 14], [3.5, -2.2], [-3.5, 2.5]].forEach(([cx, cz], i) => {
    const y = getH(cx, cz);
    addDetailedCrate(pb, cx, y, cz, i * 0.7, mats, 0.88 + (i % 2) * 0.22);
    addDetailedBarrel(pb, cx + 1.05, y, cz + 0.45, mats, 0.95);
    colliders.push({ ox: cx + 0.5, oz: cz + 0.2, r: 0.95 });
  });
  for (const [bx, bz, ry] of [[-4.5, 42, 0.2], [6.2, 44, -0.25], [-48, 32, 0.6]]) {
    const y = getH(bx, bz);
    pb.box(2.8, 0.92, 0.68, bx, y + 0.46, bz, mats.stoneDark, 0, ry, 0, true);
    colliders.push({ ox: bx, oz: bz, r: 1.4 });
  }

  // North layered pine silhouettes + gnarled perimeter dead trees
  const pines = [
    [-34, -44, 1.35], [-18, -46, 1.55], [-6, -48, 1.25], [16, -46, 1.45], [28, -44, 1.25], [40, -40, 1.35], [-52, -32, 1.2], [56, -24, 1.25]
  ];
  for (const [px, pz, sc] of pines) {
    const y = getH(px, pz);
    pb.cyl(0.24 * sc, 0.42 * sc, 4.0 * sc, px, y + 2.0 * sc, pz, mats.deadBark, 8);
    for (let t = 0; t < 3; t++) {
      const cone = new THREE.ConeGeometry((2.8 - t * 0.65) * sc, (3.6 - t * 0.5) * sc, 7);
      pb.addGeo(cone, t % 2 ? mats.foliageWarm : mats.foliage, px, y + (3.4 + t * 2.1) * sc, pz);
    }
    colliders.push({ ox: px, oz: pz, r: 0.8 * sc });
  }
  for (const [tx, tz] of [[-58, 2], [58, -10], [52, 28], [-52, 32]]) {
    const y = getH(tx, tz);
    pb.cyl(0.18, 0.34, 4.8, tx, y + 2.3, tz, mats.deadBark, 6);
    pb.box(0.15, 2.2, 0.15, tx + 0.8, y + 4.2, tz, mats.deadBark, 0, 0, -0.75);
    pb.box(0.14, 1.8, 0.14, tx - 0.7, y + 3.8, tz + 0.35, mats.deadBark, 0.45, 0, 0.68);
  }

  root.add(pb.compile('VillagePropsAndRoadsDetail'));
  return { root, colliders, walkableBoxes, width: 140, depth: 110 };
}

/**
 * Cutaway Architecture Gallery (mirrors the bottom two rows of the Ruined Village reference sheet).
 */
export function createCutawayShowcase(options = {}) {
  const mats = createVillagePalette(options.decorate);
  const root = new THREE.Group();
  root.name = 'RuinedVillageCutawayGallery';

  // Row 1: Exteriors (Left to Right: Cottage, General Store, Barn Workshop)
  root.add(createBrokenCottage(0, { materials: mats, x: -24, y: 0, z: -12, ry: 0 }).root);
  root.add(createGeneralStore(0, { materials: mats, x: -6, y: 0, z: -12, ry: 0 }).root);
  root.add(createBarnWorkshop({ materials: mats, x: 16, y: 0, z: -12, ry: 0 }).root);

  // Row 2: Cutaway Interiors (roofs removed so beds, shelves, cash register & parked car show clearly)
  root.add(createBrokenCottage(0, { materials: mats, x: -24, y: 0, z: 6, ry: 0, cutaway: true }).root);
  root.add(createGeneralStore(0, { materials: mats, x: -6, y: 0, z: 6, ry: 0, cutaway: true }).root);
  root.add(createBarnWorkshop({ materials: mats, x: 16, y: 0, z: 6, ry: 0, cutaway: true }).root);

  // Row 3: Sheds, Market Stall, Town Well, Cars, Truck & Farm Cart
  root.add(createOuthouseShed({ materials: mats, x: -28, y: 0, z: 22, variant: 0 }).root);
  root.add(createOuthouseShed({ materials: mats, x: -22, y: 0, z: 22, variant: 1 }).root);
  root.add(createMarketStall(0, { materials: mats, x: -13, y: 0, z: 22 }).root);
  root.add(createTownWell({ materials: mats, x: -3, y: 0, z: 22 }).root);
  const props = new THREE.Group();
  const c1 = createDetailedCar(mats, 0); c1.position.set(5, 0, 22);
  const tr = createPickupTruck(mats); tr.position.set(11, 0, 22);
  const ct = createWoodenCart(mats); ct.position.set(17, 0, 22);
  props.add(c1, tr, ct);
  root.add(props);

  return { root };
}
