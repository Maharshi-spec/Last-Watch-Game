import * as THREE from 'three';
import {
  hash2,
  createVillagePalette,
  createDetailBuilder,
  pushLocalCollider,
  addDetailedWall,
  addDetailedGableWall,
  addHandcraftedBrokenRoof,
  addPlankedDeck,
  addStockedShelfUnit,
  addDetailedCrate,
  addDetailedBarrel
} from './village_kit.js';

/**
 * Detailed Low-Poly Wrecked Sedan Car (4.4 x 1.9 m) — builds directly into a DetailBuilder.
 */
export function buildCarInto(b, x, y, z, ry, mats, variant = 0) {
  const bodyMat = variant === 0 ? mats.carRed : (variant === 1 ? mats.carBlue : mats.carTan);
  const c = Math.cos(ry), s = Math.sin(ry);
  const put = (m, lw, lh, ld, lx, ly, lz, rx = 0, bev = true) =>
    b.box(lw, lh, ld, x + lx * c + lz * s, y + ly, z - lx * s + lz * c, m, rx, ry, 0, bev);

  // Lower chassis + hood + trunk + upper cabin + angled windshield & rear window
  put(bodyMat, 1.88, 0.56, 4.35, 0, 0.54, 0);
  put(bodyMat, 1.62, 0.54, 1.75, 0, 1.06, -0.15);
  put(mats.glass, 1.56, 0.42, 1.65, 0, 1.08, -0.15, 0, false);
  // Sloped windshield & rear glass frames
  put(bodyMat, 1.60, 0.08, 0.65, 0, 1.04, 0.88, 0.72, false);
  put(bodyMat, 1.60, 0.08, 0.65, 0, 1.04, -1.16, -0.70, false);
  // Wheel arches, chrome grille & bumpers
  put(mats.metal, 1.96, 0.14, 0.22, 0, 0.34, 2.24);
  put(mats.metal, 1.96, 0.14, 0.22, 0, 0.34, -2.24);
  put(mats.metal, 1.24, 0.26, 0.08, 0, 0.56, 2.18, 0, false);
  // 4 Tires + hubcaps
  for (const wx of [-0.90, 0.90]) {
    for (const wz of [-1.32, 1.32]) {
      const cx = x + wx * c + wz * s;
      const cz = z - wx * s + wz * c;
      b.cyl(0.37, 0.37, 0.28, cx, y + 0.37, cz, mats.tire, 12, 0, ry, Math.PI * 0.5);
      b.cyl(0.18, 0.18, 0.31, cx, y + 0.37, cz, mats.metal, 8, 0, ry, Math.PI * 0.5, false);
    }
  }
}

export function buildPickupInto(b, x, y, z, ry, mats) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const put = (m, lw, lh, ld, lx, ly, lz, bev = true) =>
    b.box(lw, lh, ld, x + lx * c + lz * s, y + ly, z - lx * s + lz * c, m, 0, ry, 0, bev);

  put(mats.rust, 2.04, 0.62, 4.70, 0, 0.60, 0);
  put(mats.rust, 1.88, 0.78, 1.65, 0, 1.28, 0.55);
  put(mats.glass, 1.78, 0.52, 1.50, 0, 1.30, 0.58, false);
  // Open truck cargo bed walls + timber bed floor + crates
  put(mats.plankDark, 1.78, 0.10, 2.0, 0, 0.94, -1.25);
  put(mats.rust, 0.12, 0.50, 2.0, -0.92, 1.12, -1.25);
  put(mats.rust, 0.12, 0.50, 2.0, 0.92, 1.12, -1.25);
  put(mats.rust, 1.96, 0.50, 0.12, 0, 1.12, -2.22);
  put(mats.metal, 2.12, 0.14, 0.22, 0, 0.40, 2.38);
  put(mats.metal, 1.38, 0.28, 0.08, 0, 0.68, 2.34, false);
  for (const wx of [-1.00, 1.00]) {
    for (const wz of [-1.45, 1.45]) {
      const cx = x + wx * c + wz * s;
      const cz = z - wx * s + wz * c;
      b.cyl(0.42, 0.42, 0.30, cx, y + 0.42, cz, mats.tire, 12, 0, ry, Math.PI * 0.5);
      b.cyl(0.20, 0.20, 0.33, cx, y + 0.42, cz, mats.metal, 8, 0, ry, Math.PI * 0.5, false);
    }
  }
}

export function buildCartInto(b, x, y, z, ry, mats) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const put = (m, lw, lh, ld, lx, ly, lz, rx = 0, bev = true) =>
    b.box(lw, lh, ld, x + lx * c + lz * s, y + ly, z - lx * s + lz * c, m, rx, ry, 0, bev);

  put(mats.plankWarm, 1.56, 0.14, 2.50, 0, 0.66, 0);
  // Slatted wooden side rails + corner stakes
  for (const sx of [-0.74, 0.74]) {
    put(mats.plankDark, 0.09, 0.12, 2.50, sx, 0.92, 0);
    put(mats.plankDark, 0.09, 0.12, 2.50, sx, 1.18, 0);
    for (const sz of [-1.18, 0, 1.18]) put(mats.plankDark, 0.11, 0.64, 0.11, sx, 0.96, sz);
  }
  put(mats.plankDark, 1.56, 0.54, 0.10, 0, 0.98, -1.20);
  // Tongue shafts
  put(mats.plankDark, 0.09, 0.09, 1.45, -0.45, 0.56, 1.92, 0.12);
  put(mats.plankDark, 0.09, 0.09, 1.45, 0.45, 0.56, 1.92, 0.12);
  // 4 Spoked Wooden Wheels!
  for (const wx of [-0.88, 0.88]) {
    for (const wz of [-0.85, 0.85]) {
      const cx = x + wx * c + wz * s;
      const cz = z - wx * s + wz * c;
      b.cyl(0.48, 0.48, 0.10, cx, y + 0.48, cz, mats.metal, 12, 0, ry, Math.PI * 0.5);
      b.cyl(0.42, 0.42, 0.11, cx, y + 0.48, cz, mats.plankDark, 12, 0, ry, Math.PI * 0.5);
      b.cyl(0.12, 0.12, 0.16, cx, y + 0.48, cz, mats.furniture, 8, 0, ry, Math.PI * 0.5);
    }
  }
}

export function createDetailedCar(mats, variant = 0) {
  const b = createDetailBuilder(mats, true);
  buildCarInto(b, 0, 0, 0, 0, mats, variant);
  return b.compile(`DetailedCar_${variant}`);
}

export function createPickupTruck(mats) {
  const b = createDetailBuilder(mats, true);
  buildPickupInto(b, 0, 0, 0, 0, mats);
  return b.compile('PickupTruck');
}

export function createWoodenCart(mats) {
  const b = createDetailBuilder(mats, true);
  buildCartInto(b, 0, 0, 0, 0, mats);
  return b.compile('WoodenCart');
}

/**
 * 3. Barn / Workshop Garage (12.6 m x 9.4 m | H: 5.9 m peak)
 * Sliding track barn doors, side lean-to annex, parked red sedan & workbench inside.
 */
export function createBarnWorkshop(options = {}) {
  const mats = options.materials || createVillagePalette(options.decorate);
  const b = createDetailBuilder(mats, true);
  const colliders = [];

  const gx = options.x || 0;
  const gy = options.y || 0;
  const gz = options.z || 0;
  const ry = options.ry || 0;

  const W = 12.6;
  const D = 9.4;
  const H = 3.85;
  const hw = W * 0.5;
  const hd = D * 0.5;
  const baseY = 0.28;

  // Stone foundation & concrete workshop floor
  b.stoneCourse(-hw, -hd, hw, -hd, 0, baseY, 0.38, 201);
  b.stoneCourse(-hw, hd, hw, hd, 0, baseY, 0.38, 202);
  b.stoneCourse(-hw, -hd, -hw, hd, 0, baseY, 0.38, 203);
  b.stoneCourse(hw, -hd, hw, hd, 0, baseY, 0.38, 204);
  b.box(W - 0.1, baseY, D - 0.1, 0, baseY * 0.5, 0, mats.stoneDark);

  // Exterior Barn Walls (+z wide 4.4m drive-in bay!)
  addDetailedWall(b, colliders, gx, gz, ry, mats, -hw, hd, hw, hd, baseY, H, 0.26, mats.barnRed, 4.45, 0);
  addDetailedWall(b, colliders, gx, gz, ry, mats, -hw, -hd, hw, -hd, baseY, H, 0.26, mats.barnRed, 0, 2.2);
  addDetailedWall(b, colliders, gx, gz, ry, mats, -hw, -hd, -hw, hd, baseY, H, 0.26, mats.barnRed, 0, 2.1);
  addDetailedWall(b, colliders, gx, gz, ry, mats, hw, -hd, hw, hd, baseY, H, 0.26, mats.barnRed, 0, 2.1);

  // Vertical batten timber strips sticking out in 3D on side walls
  for (let lz = -hd + 0.8; lz < hd; lz += 0.9) {
    if (Math.abs(lz) < 1.2) continue;
    b.box(0.06, H - 0.2, 0.06, -hw - 0.14, baseY + H * 0.5, lz, mats.plankDark, 0, 0, 0, false, false);
    b.box(0.06, H - 0.2, 0.06, hw + 0.14, baseY + H * 0.5, lz, mats.plankDark, 0, 0, 0, false, false);
  }

  // Steel Overhead Door Track + X-Braced Sliding Barn Doors ajar!
  b.box(8.8, 0.12, 0.14, 0, baseY + 3.45, hd + 0.24, mats.metal, 0, 0, 0, true);
  for (const [dx, rotY] of [[-3.15, 0.35], [3.25, -0.28]]) {
    b.box(2.25, 3.25, 0.12, dx, baseY + 1.68, hd + 0.35, mats.barnRed, 0, rotY, 0, true);
    b.box(2.28, 0.14, 0.15, dx, baseY + 3.20, hd + 0.35, mats.plankDark, 0, rotY, 0);
    b.box(2.28, 0.14, 0.15, dx, baseY + 0.18, hd + 0.35, mats.plankDark, 0, rotY, 0);
    b.box(0.14, 3.3, 0.16, dx, baseY + 1.68, hd + 0.35, mats.plankDark, 0, rotY, 0.55);
    b.box(0.14, 3.3, 0.16, dx, baseY + 1.68, hd + 0.35, mats.plankDark, 0, rotY, -0.55);
  }

  // Attached West (-x) Stone & Timber Workshop Annex
  b.stoneCourse(-hw - 3.2, -2.6, -hw, -2.6, 0, 2.35, 0.34, 210);
  b.stoneCourse(-hw - 3.2, 2.6, -hw, 2.6, 0, 2.35, 0.34, 211);
  b.stoneCourse(-hw - 3.2, -2.6, -hw - 3.2, 2.6, 0, 2.35, 0.34, 212);
  b.corrugatedSheet(3.8, 5.6, -hw - 1.7, 2.55, 0, mats.roofTin, 0, 0, 0.24);
  pushLocalCollider(colliders, gx, gz, ry, -hw - 1.6, 0, 2.3);

  if (!options.cutaway) {
    for (const sx of [-hw, hw]) {
      for (const sz of [-hd, hd]) b.box(0.32, H + 0.2, 0.32, sx, baseY + H * 0.5, sz, mats.plankDark, 0, 0, 0, true);
    }
    addDetailedGableWall(b, W, 2.15, 0.22, 0, baseY + H, -hd, mats.barnRed, mats.plankDark);
    addDetailedGableWall(b, W, 2.15, 0.22, 0, baseY + H, hd, mats.barnRed, mats.plankDark);
    // Hay-loft gable door + pulley hoist beam
    b.box(1.5, 1.5, 0.14, 0, baseY + H + 0.85, hd + 0.16, mats.plankDark, 0, 0, 0, true);
    b.box(0.20, 0.20, 1.25, 0, baseY + H + 2.02, hd + 0.45, mats.plankDark, 0, 0, 0, true);
    addHandcraftedBrokenRoof(b, W, D, baseY + H, 2.15, mats.roofTin, mats.roofSlate, mats, 29);
  }

  // --- FULL MECHANIC WORKSHOP INTERIOR ---
  // Back wall Heavy Workbench + Pegboard Tool Rack + Red Toolbox
  b.box(5.2, 0.96, 1.0, -2.0, baseY + 0.48, -hd + 0.78, mats.furniture, 0, 0, 0, true);
  b.box(5.4, 0.11, 1.12, -2.0, baseY + 1.00, -hd + 0.78, mats.plankDark, 0, 0, 0, true);
  b.box(0.70, 0.36, 0.42, -3.5, baseY + 1.24, -hd + 0.75, mats.carRed, 0, 0, 0, true);
  addStockedShelfUnit(b, -2.0, baseY + 1.06, -hd + 0.48, 4.6, 1.65, 0, mats);
  pushLocalCollider(colliders, gx, gz, ry, -2.0, -hd + 0.8, 1.45);

  // Detailed Wrecked Red Sedan Car Parked Inside the Workshop Bay!
  buildCarInto(b, 1.45, baseY, 0.35, 0.10, mats, 0);
  pushLocalCollider(colliders, gx, gz, ry, 1.45, 0.35, 2.15);

  // Side Storage Shelves, Barrels, Oil Drums, Stacked Crates & Leaning Tires
  addStockedShelfUnit(b, hw - 0.55, baseY + 0.02, 0.5, 2.8, 2.1, -Math.PI * 0.5, mats);
  for (let i = 0; i < 2; i++) {
    addDetailedBarrel(b, hw - 0.95, baseY, -hd + 1.1 + i * 1.15, mats, 1.0);
    addDetailedCrate(b, -hw + 1.0, baseY, -0.5 + i * 1.25, 0.15 * i, mats, 0.95);
  }
  b.cyl(0.42, 0.42, 0.28, -hw + 0.42, baseY + 0.42, 2.3, mats.tire, 12, 0, 0.25, Math.PI * 0.5);

  const root = b.compile('BarnWorkshop');
  root.position.set(gx, gy, gz);
  root.rotation.y = ry;
  return { root, colliders, width: W, depth: D };
}

/**
 * 4A. Outhouse / Tool Shed (variant 0: closed-roof plank shed, variant 1: collapsed half-shed from image)
 */
export function createOuthouseShed(options = {}) {
  const mats = options.materials || createVillagePalette(options.decorate);
  const b = createDetailBuilder(mats, true);
  const colliders = [];
  const gx = options.x || 0, gy = options.y || 0, gz = options.z || 0, ry = options.ry || 0;
  const half = options.variant === 1;

  const W = 4.0, D = 3.3, H = 2.55, baseY = 0.22;
  const hw = W * 0.5, hd = D * 0.5;

  b.stoneCourse(-hw, -hd, hw, -hd, 0, baseY, 0.28, 301);
  b.stoneCourse(-hw, hd, hw, hd, 0, baseY, 0.28, 302);
  addPlankedDeck(b, W - 0.2, D - 0.2, 0, baseY, 0, mats.floorWood, true);

  addDetailedWall(b, colliders, gx, gz, ry, mats, -hw, hd, hw, hd, baseY, H, 0.18, mats.plank, 1.25, 0);
  addDetailedWall(b, colliders, gx, gz, ry, mats, -hw, -hd, hw, -hd, baseY, H + 0.38, 0.18, mats.plank, 0, 0);
  addDetailedWall(b, colliders, gx, gz, ry, mats, -hw, -hd, -hw, hd, baseY, H + 0.18, 0.18, mats.plank, 0, 1.0);
  addDetailedWall(b, colliders, gx, gz, ry, mats, hw, -hd, hw, hd, baseY, H + 0.18, 0.18, mats.plank, 0, 0);

  // Hinged plank door swung open
  b.box(1.06, 2.05, 0.08, -0.82, baseY + 1.06, hd + 0.38, mats.furniture, 0, 0.92, 0, true);
  // Slanted roof rafters + broken tin/plank boards
  for (let rx = -hw + 0.25; rx <= hw - 0.25; rx += 0.85) {
    b.box(0.11, 0.12, D + 0.7, rx, baseY + H + 0.28, 0, mats.plankDark, 0.14, 0, 0);
  }
  if (!options.cutaway) {
    if (!half) {
      b.box(W + 0.65, 0.08, D + 0.75, 0, baseY + H + 0.38, 0, mats.roofSlate, 0.14, 0, 0);
    } else {
      b.box(W * 0.55, 0.08, D + 0.65, -W * 0.25, baseY + H + 0.38, 0, mats.roofTin, 0.14, 0, 0);
    }
  }
  addStockedShelfUnit(b, 0, baseY + 0.04, -hd + 0.42, 2.8, 1.75, 0, mats);
  addDetailedCrate(b, 1.05, baseY + 0.04, 0.35, 0.2, mats, 0.78);

  const root = b.compile('OuthouseShed');
  root.position.set(gx, gy, gz);
  root.rotation.y = ry;
  return { root, colliders, width: W, depth: D };
}

/**
 * 4B. Covered Market Stall (with twin/draped striped canopies, counter, crates & burlap sacks).
 */
export function createMarketStall(variant = 0, options = {}) {
  const mats = options.materials || createVillagePalette(options.decorate);
  const b = createDetailBuilder(mats, true);
  const colliders = [];
  const gx = options.x || 0, gy = options.y || 0, gz = options.z || 0, ry = options.ry || 0;

  const W = 5.4, D = 3.5;
  addPlankedDeck(b, W, D, 0, 0.10, 0, mats.floorWood, false);
  for (const sx of [-W * 0.46, 0, W * 0.46]) {
    b.box(0.18, 2.85, 0.18, sx, 1.42, -D * 0.44, mats.plankDark, 0, 0, 0, true);
    if (sx !== 0) b.box(0.18, 2.45, 0.18, sx, 1.22, D * 0.44, mats.plankDark, 0, 0, 0, true);
  }
  b.box(W - 0.2, 1.15, 0.16, 0, 0.65, -D * 0.44, mats.plank, 0, 0, 0, true);
  // Draped striped canvas awnings
  b.drapedAwning(W * 0.54, D + 0.75, -W * 0.24, 2.66, 0.04, mats.awning, 0.18);
  b.drapedAwning(W * 0.54, D + 0.75, W * 0.24, 2.62, 0.04, mats.awning, 0.15);

  // Market display counter + crates + barrels
  b.box(W - 0.7, 0.92, 0.88, 0, 0.54, D * 0.22, mats.furniture, 0, 0, 0, true);
  b.box(W - 0.6, 0.09, 0.98, 0, 1.03, D * 0.22, mats.plankDark, 0, 0, 0, true);
  pushLocalCollider(colliders, gx, gz, ry, 0, D * 0.22, 1.45);
  addDetailedCrate(b, -1.45, 0.14, -0.55, 0.15, mats, 0.82);
  addDetailedCrate(b, 0.15, 1.08, D * 0.22, -0.1, mats, 0.55);
  addDetailedBarrel(b, 1.55, 0.14, -0.50, mats, 0.92);

  const root = b.compile(`MarketStall_${variant}`);
  root.position.set(gx, gy, gz);
  root.rotation.y = ry;
  return { root, colliders, width: W, depth: D };
}

/**
 * 5. Town Well / Central Plaza Centerpiece (2.6 m x 2.6 m | 42 real 3D stones + crank + roof).
 */
export function createTownWell(options = {}) {
  const mats = options.materials || createVillagePalette(options.decorate);
  const b = createDetailBuilder(mats, true);

  // Cobblestone base ring (individual flat cobble stones!)
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    b.box(0.62, 0.10, 0.48, Math.cos(a) * 1.95, 0.05, Math.sin(a) * 1.95, i % 2 ? mats.stone : mats.stoneDark, 0, -a, 0, true);
  }
  b.cyl(1.6, 1.75, 0.12, 0, 0.06, 0, mats.stoneDark, 14);
  b.cyl(0.95, 0.95, 1.06, 0, 0.53, 0, mats.glass, 12);

  // 3 stacked courses of individual 3D stone masonry blocks forming the circular well wall
  for (let row = 0; row < 3; row++) {
    const count = 14;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (row % 2) * (Math.PI / count);
      const r = 1.12;
      b.box(0.46, 0.34, 0.38, Math.cos(a) * r, 0.24 + row * 0.34, Math.sin(a) * r, (row + i) % 3 ? mats.stone : mats.stoneDark, 0, -a, 0, true);
    }
  }

  // Timber posts, diagonal knee braces, crank roller + hanging bucket + shingled pitched roof
  b.box(0.20, 2.25, 0.20, -1.12, 1.95, 0, mats.plankDark, 0, 0, 0, true);
  b.box(0.20, 2.25, 0.20, 1.12, 1.95, 0, mats.plankDark, 0, 0, 0, true);
  b.box(0.12, 0.72, 0.12, -0.85, 2.68, 0, mats.plankDark, 0, 0, 0.72);
  b.box(0.12, 0.72, 0.12, 0.85, 2.68, 0, mats.plankDark, 0, 0, -0.72);
  b.cyl(0.12, 0.12, 2.45, 0, 1.95, 0, mats.furniture, 8, 0, 0, Math.PI * 0.5);
  b.box(0.10, 0.42, 0.10, 1.32, 1.80, 0, mats.metal); // Crank handle
  b.cyl(0.22, 0.18, 0.38, 0, 1.30, 0, mats.plank, 10); // Hanging bucket
  b.box(2.75, 0.10, 1.65, 0, 3.16, -0.60, mats.roofSlate, -0.52, 0, 0, true);
  b.box(2.75, 0.10, 1.65, 0, 3.16, 0.60, mats.roofSlate, 0.52, 0, 0, true);
  b.box(2.85, 0.16, 0.18, 0, 3.55, 0, mats.plankDark, 0, 0, 0, true);

  const root = b.compile('TownWell');
  root.position.set(options.x || 0, options.y || 0, options.z || 0);
  return { root, radius: 1.7 };
}

export function createVillageChapelRuin(options = {}) {
  const mats = options.materials || createVillagePalette(options.decorate);
  const b = createDetailBuilder(mats, true);
  const colliders = [];
  const gx = options.x || 0, gy = options.y || 0, gz = options.z || 0, ry = options.ry || 0;

  b.box(9.2, 0.28, 11.2, 0, 0.14, 0, mats.stoneDark);
  b.stoneCourse(-4.2, -5.0, -4.2, 4.8, 0.28, 3.1, 0.56, 401);
  b.stoneCourse(4.2, -3.5, 4.2, 4.8, 0.28, 2.2, 0.56, 402);
  b.stoneCourse(-4.2, -5.0, 4.2, -5.0, 0.28, 2.4, 0.56, 403);

  // Arched front stone facade + radial arch stones + stepped bell turret spire
  b.stoneCourse(-4.2, 5.0, -1.5, 5.0, 0.28, 4.5, 0.66, 404);
  b.stoneCourse(1.5, 5.0, 4.2, 5.0, 0.28, 4.2, 0.66, 405);
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * Math.PI;
    b.box(0.55, 0.68, 0.70, -Math.cos(a) * 1.45, 3.35 + Math.sin(a) * 1.45, 5.0, mats.stoneDark, 0, 0, -a, true);
  }
  b.stoneCourse(-1.2, 5.0, 1.2, 5.0, 4.8, 3.2, 0.62, 406);
  const spire = new THREE.ConeGeometry(1.65, 3.2, 4);
  b.addGeo(spire, mats.roofSlate, 0, 9.6, 5.0, 0, Math.PI / 4, 0);

  // Fallen rubble & interior pews
  b.box(1.5, 0.7, 1.3, -2.4, 0.55, -1.8, mats.stoneDark, 0.18, 0.4, 0.1, true);
  b.box(1.4, 0.6, 1.1, 2.1, 0.50, 0.4, mats.stone, -0.1, -0.5, 0.2, true);
  for (const pz of [-1.2, 1.4]) b.box(3.8, 0.85, 0.55, 0, 0.68, pz, mats.plankDark, 0, 0.05, 0, true);

  pushLocalCollider(colliders, gx, gz, ry, -2.8, 5.0, 1.6);
  pushLocalCollider(colliders, gx, gz, ry, 2.8, 5.0, 1.6);
  pushLocalCollider(colliders, gx, gz, ry, -4.2, 0, 1.2);
  pushLocalCollider(colliders, gx, gz, ry, 4.2, 1.1, 1.2);

  const root = b.compile('VillageChapelRuin');
  root.position.set(gx, gy, gz);
  root.rotation.y = ry;
  return { root, colliders };
}

export function createVillageWaterTower(options = {}) {
  const mats = options.materials || createVillagePalette(options.decorate);
  const b = createDetailBuilder(mats, true);
  for (const [sx, sz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
    b.box(0.28, 6.8, 0.28, sx * 0.85, 3.3, sz * 0.85, mats.plankDark, sz * 0.055, 0, -sx * 0.055, true);
  }
  b.box(3.5, 0.24, 3.5, 0, 6.5, 0, mats.plank, 0, 0, 0, true);
  b.cyl(1.9, 2.0, 2.7, 0, 7.9, 0, mats.plank, 14);
  b.cyl(2.04, 2.04, 0.14, 0, 7.2, 0, mats.metal, 14);
  b.cyl(2.04, 2.04, 0.14, 0, 8.5, 0, mats.metal, 14);
  b.addGeo(new THREE.ConeGeometry(2.4, 1.5, 14), mats.roofSlate, 0, 9.9, 0);
  const root = b.compile('VillageWaterTower');
  root.position.set(options.x || 0, options.y || 0, options.z || 0);
  return { root, radius: 2.5 };
}

export function addBrokenStoneWall(b, colliders, x, y, z, len, ry, mats) {
  const cols = Math.max(3, Math.round(len / 2.2));
  const seg = len / cols;
  const c = Math.cos(ry), s = Math.sin(ry);
  for (let i = 0; i < cols; i++) {
    const h = 0.9 + hash2(x + i, z) * 1.1;
    const lx = -len * 0.5 + (i + 0.5) * seg;
    const px = x + lx * c;
    const pz = z - lx * s;
    b.stoneCourse(px - c * seg * 0.45, pz + s * seg * 0.45, px + c * seg * 0.45, pz - s * seg * 0.45, y, h, 0.56, i + x);
    colliders.push({ ox: px, oz: pz, r: 0.95 });
  }
}

export function addTimberFence(b, colliders, x, y, z, len, ry, mats) {
  const c = Math.cos(ry), s = Math.sin(ry);
  b.box(len, 0.12, 0.08, x, y + 0.56, z, mats.plankWarm, 0, ry, 0, true);
  b.box(len, 0.12, 0.08, x, y + 1.04, z, mats.plankWarm, 0, ry, 0, true);
  const posts = Math.max(2, Math.round(len / 1.7));
  for (let i = 0; i <= posts; i++) {
    const lx = -len * 0.5 + (i / posts) * len;
    b.box(0.16, 1.38, 0.16, x + lx * c, y + 0.69, z - lx * s, mats.plankDark, 0, ry, (hash2(i, x) - 0.5) * 0.08, true);
    if (i < posts) colliders.push({ ox: x + (lx + len / posts * 0.5) * c, oz: z - (lx + len / posts * 0.5) * s, r: 0.72 });
  }
}

export function addStreetLamp(b, x, y, z, ry, mats) {
  const c = Math.cos(ry), s = Math.sin(ry);
  b.box(0.22, 4.4, 0.22, x, y + 2.2, z, mats.plankDark, 0, ry, 0, true);
  b.box(0.95, 0.14, 0.14, x + 0.42 * c, y + 4.25, z - 0.42 * s, mats.metal, 0, ry, 0, true);
  b.box(0.28, 0.36, 0.28, x + 0.82 * c, y + 3.92, z - 0.82 * s, mats.amberGlow, 0, ry, 0);
}
