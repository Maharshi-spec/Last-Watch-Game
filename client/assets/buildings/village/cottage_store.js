import * as THREE from 'three';
import {
  createVillagePalette,
  createDetailBuilder,
  pushLocalCollider,
  addDetailedWall,
  addDetailedGableWall,
  addHandcraftedBrokenRoof,
  addPlankedDeck,
  addDetailedBed,
  addDetailedTableAndChairs,
  addStockedShelfUnit,
  addDetailedCrate,
  addDetailedBarrel
} from './village_kit.js';

/**
 * 1. Small Broken Cottage (7.6 m x 6.0 m | H: 4.5 m peak)
 * Matching both exterior & top-down cutaway views in the reference sheet.
 */
export function createBrokenCottage(variant = 0, options = {}) {
  const mats = options.materials || createVillagePalette(options.decorate);
  const b = createDetailBuilder(mats, true);
  const colliders = [];

  const gx = options.x || 0;
  const gy = options.y || 0;
  const gz = options.z || 0;
  const ry = options.ry || 0;

  const W = variant % 2 === 0 ? 7.6 : 6.8;
  const D = variant % 2 === 0 ? 6.0 : 5.4;
  const H = 3.0;
  const hw = W * 0.5;
  const hd = D * 0.5;
  const baseY = 0.36;
  const wallMat = variant % 2 === 0 ? mats.plank : mats.plaster;

  // 3D Stone masonry foundation courses wrapping base + front stone step
  b.stoneCourse(-hw, -hd, hw, -hd, 0, baseY, 0.36, 10 + variant);
  b.stoneCourse(-hw, hd, hw, hd, 0, baseY, 0.36, 20 + variant);
  b.stoneCourse(-hw, -hd, -hw, hd, 0, baseY, 0.36, 30 + variant);
  b.stoneCourse(hw, -hd, hw, hd, 0, baseY, 0.36, 40 + variant);
  b.box(W - 0.1, 0.10, D - 0.1, 0, 0.18, 0, mats.stoneDark);
  addPlankedDeck(b, W - 0.36, D - 0.36, 0, baseY, 0, mats.floorWood, true);

  // Exterior Walls with open doorway & shuttered 4-pane windows
  addDetailedWall(b, colliders, gx, gz, ry, mats, -hw, hd, hw, hd, baseY, H, 0.24, wallMat, 1.45, 0);
  addDetailedWall(b, colliders, gx, gz, ry, mats, -hw, -hd, hw, -hd, baseY, H, 0.24, wallMat, 0, 1.45);
  addDetailedWall(b, colliders, gx, gz, ry, mats, -hw, -hd, -hw, hd, baseY, H, 0.24, wallMat, 0, 1.35);
  addDetailedWall(b, colliders, gx, gz, ry, mats, hw, -hd, hw, hd, baseY, H, 0.24, wallMat, 0, 1.35);

  // Swung ajar plank door inside front frame
  b.box(1.18, 2.18, 0.08, -0.58, baseY + 1.12, hd - 0.56, mats.furniture, 0, 0.92, 0, true);
  b.box(1.06, 0.10, 0.10, -0.58, baseY + 0.55, hd - 0.56, mats.plankDark, 0, 0.92, 0);
  b.box(1.06, 0.10, 0.10, -0.58, baseY + 1.72, hd - 0.56, mats.plankDark, 0, 0.92, 0);

  // Corner timber posts
  for (const sx of [-hw, hw]) {
    for (const sz of [-hd, hd]) {
      b.box(0.28, H + 0.16, 0.28, sx, baseY + H * 0.5, sz, mats.plankDark, 0, 0, 0, true);
    }
  }

  // Interior timber partition walls creating bedroom alcove + pantry nook (exact cutaway layout!)
  b.box(0.16, H * 0.92, 2.35, -0.45, baseY + H * 0.46, -hd + 1.2, mats.plank, 0, 0, 0, true);
  b.box(1.65, H * 0.92, 0.16, -hw + 0.9, baseY + H * 0.46, -0.25, mats.plank, 0, 0, 0, true);

  // Stepped 3D Stone Chimney + Interior Fireplace Hearth (left wall)
  b.stoneCourse(-hw - 0.42, -0.7, -hw + 0.45, -0.7, 0, 1.55, 1.15, 99 + variant);
  b.box(0.75, 0.14, 1.65, -hw + 0.35, baseY + 1.48, -0.65, mats.plankDark, 0, 0, 0, true); // mantle
  b.box(0.92, H + 1.6, 0.96, -hw - 0.22, baseY + (H + 1.6) * 0.5, -0.65, mats.stone, 0, 0, 0, true);
  b.box(1.12, 0.20, 1.14, -hw - 0.22, baseY + H + 1.68, -0.65, mats.stoneDark, 0, 0, 0, true);
  // Burnt logs inside hearth
  b.cyl(0.08, 0.08, 0.58, -hw + 0.38, baseY + 0.14, -0.65, mats.deadBark, 6, Math.PI * 0.5, 0.2, 0);

  // Covered Plank Front Porch + Steps + Columns + Crooked Pickets + Draped Striped Awning
  addPlankedDeck(b, W * 0.84, 1.72, 0, baseY - 0.02, hd + 0.92, mats.floorWood, false);
  b.box(1.85, 0.16, 0.58, 0, 0.16, hd + 1.98, mats.stoneDark, 0, 0, 0, true);
  for (const px of [-W * 0.38, -1.25, 1.25, W * 0.38]) {
    b.box(0.16, 2.58, 0.16, px, baseY + 1.28, hd + 1.66, mats.plankDark, 0, 0, 0, true);
    // Diagonal eave knee braces
    b.box(0.10, 0.65, 0.10, px, baseY + 2.28, hd + 1.38, mats.plankDark, 0.72, 0, 0);
  }
  // Broken porch railing pickets on left & right wings
  for (const side of [-1, 1]) {
    const startX = side * 1.35;
    const endX = side * (W * 0.38);
    b.box(Math.abs(endX - startX), 0.09, 0.09, (startX + endX) * 0.5, baseY + 0.88, hd + 1.66, mats.plankDark, 0, 0, side * 0.04, true);
    for (let p = 0; p < 4; p++) {
      const px = startX + (endX - startX) * ((p + 0.5) / 4);
      if (variant === 1 && p === 2) continue; // Missing broken picket
      b.box(0.08, 0.85, 0.06, px, baseY + 0.45, hd + 1.66, mats.furniture, 0, 0, (p - 1.5) * 0.05);
    }
  }
  // Draped striped porch canopy
  b.drapedAwning(W * 0.82, 2.05, 0, baseY + 2.48, hd + 0.96, mats.awning, 0.25);

  if (!options.cutaway) {
    addDetailedGableWall(b, W, 1.58, 0.22, 0, baseY + H, -hd, wallMat, mats.plankDark);
    addDetailedGableWall(b, W, 1.58, 0.22, 0, baseY + H, hd, wallMat, mats.plankDark);
    addHandcraftedBrokenRoof(b, W, D, baseY + H, 1.58, mats.roofSlate, mats.roofTin, mats, variant * 7 + 5);
  }

  // --- FULL DETAILED INTERIOR ---
  // Back-left bedroom alcove: 2 rustic beds (or bed + wooden chest)
  addDetailedBed(b, -hw + 0.95, baseY + 0.05, -hd + 1.35, 0, mats);
  pushLocalCollider(colliders, gx, gz, ry, -hw + 0.95, -hd + 1.35, 0.95);
  if (W > 7.0) {
    addDetailedBed(b, -hw + 2.35, baseY + 0.05, -hd + 1.35, 0, mats);
    pushLocalCollider(colliders, gx, gz, ry, -hw + 2.35, -hd + 1.35, 0.95);
  } else {
    addDetailedCrate(b, -hw + 2.2, baseY + 0.05, -hd + 1.1, 0.1, mats, 0.82);
  }

  // Back-right pantry counter & stocked shelves
  addStockedShelfUnit(b, hw - 0.42, baseY + 0.05, -hd + 1.35, 1.7, 1.95, -Math.PI * 0.5, mats);
  addDetailedCrate(b, 0.55, baseY + 0.05, -hd + 0.72, 0.18, mats, 0.82);

  // Center living table + chairs + lit lantern
  addDetailedTableAndChairs(b, 1.15, baseY + 0.05, 0.55, 1.45, 0.88, 0.08, mats, true);
  pushLocalCollider(colliders, gx, gz, ry, 1.15, 0.55, 0.82);

  // Front-left chest & fallen broken ceiling planks / brick rubble under roof hole
  addDetailedCrate(b, -hw + 0.92, baseY + 0.05, hd - 0.88, -0.15, mats, 0.85);
  b.box(1.6, 0.07, 0.24, 0.2, baseY + 0.08, -0.1, mats.plankDark, 0.04, 0.65, 0.02);
  b.box(0.32, 0.16, 0.22, -0.4, baseY + 0.10, 0.35, mats.stone, 0.1, 0.4, 0);

  const root = b.compile(`BrokenCottage_${variant}`);
  root.position.set(gx, gy, gz);
  root.rotation.y = ry;
  return { root, colliders, width: W, depth: D };
}

/**
 * 2. General Store / 2-Story Shop (12.4 m x 9.0 m | H: 7.5 m)
 * Wrap porch, striped awning, projecting store gable sign, 2nd-floor balcony & full shop interior.
 */
export function createGeneralStore(variant = 0, options = {}) {
  const mats = options.materials || createVillagePalette(options.decorate);
  const b = createDetailBuilder(mats, true);
  const colliders = [];
  const walkableBoxes = [];

  const gx = options.x || 0;
  const gy = options.y || 0;
  const gz = options.z || 0;
  const ry = options.ry || 0;

  const W = variant === 0 ? 12.6 : 10.8;
  const D = 9.0;
  const H1 = 3.35;
  const H2 = 2.95;
  const hw = W * 0.5;
  const hd = D * 0.5;
  const baseY = 0.40;
  const extMat = variant === 0 ? mats.plank : mats.plaster;

  // Stone foundation & ground wood floor
  b.stoneCourse(-hw, -hd, hw, -hd, 0, baseY, 0.38, 101 + variant);
  b.stoneCourse(-hw, hd, hw, hd, 0, baseY, 0.38, 102 + variant);
  b.stoneCourse(-hw, -hd, -hw, hd, 0, baseY, 0.38, 103 + variant);
  b.stoneCourse(hw, -hd, hw, hd, 0, baseY, 0.38, 104 + variant);
  b.box(W - 0.1, 0.12, D - 0.1, 0, 0.20, 0, mats.stoneDark);
  addPlankedDeck(b, W - 0.38, D - 0.38, 0, baseY, 0, mats.floorWood, true);

  // Ground Floor Walls (+z wide double store entrance)
  addDetailedWall(b, colliders, gx, gz, ry, mats, -hw, hd, hw, hd, baseY, H1, 0.26, extMat, 2.45, 0);
  addDetailedWall(b, colliders, gx, gz, ry, mats, -hw, -hd, hw, -hd, baseY, H1, 0.26, extMat, 0, 2.1);
  addDetailedWall(b, colliders, gx, gz, ry, mats, -hw, -hd, -hw, hd, baseY, H1, 0.26, extMat, 0, 1.9);
  addDetailedWall(b, colliders, gx, gz, ry, mats, hw, -hd, hw, hd, baseY, H1, 0.26, extMat, 0, 1.9);

  // Swung open double shop doors
  b.box(1.05, 2.25, 0.08, -1.12, baseY + 1.15, hd - 0.52, mats.furniture, 0, 1.05, 0, true);
  b.box(1.05, 2.25, 0.08, 1.12, baseY + 1.15, hd - 0.52, mats.furniture, 0, -0.95, 0, true);

  // Interior ground-floor partition dividing back-right stockroom / stairs nook
  b.box(0.18, H1 * 0.94, 3.8, 1.6, baseY + H1 * 0.47, -hd + 1.95, mats.plank, 0, 0, 0, true);

  // Wide Front Planked Veranda + 3 Stone/Timber Steps + 5 Columns + Knee Braces
  addPlankedDeck(b, W + 0.5, 2.35, 0, baseY - 0.02, hd + 1.22, mats.floorWood, false);
  b.box(3.4, 0.16, 0.55, 0, 0.24, hd + 2.58, mats.plankDark, 0, 0, 0, true);
  b.box(3.6, 0.14, 0.55, 0, 0.10, hd + 3.02, mats.stoneDark, 0, 0, 0, true);
  for (const px of [-hw + 0.28, -2.55, -1.25, 1.25, 2.55, hw - 0.28]) {
    b.box(0.20, H1, 0.20, px, baseY + H1 * 0.5, hd + 2.20, mats.plankDark, 0, 0, 0, true);
    b.box(0.10, 0.68, 0.10, px, baseY + H1 - 0.36, hd + 1.88, mats.plankDark, 0.72, 0, 0);
  }

  // Draped Left-Half Striped Awning + Projecting Porch Gable Pediment + Wooden Store Signboard!
  b.drapedAwning(W * 0.56, 2.5, -W * 0.20, baseY + H1 - 0.22, hd + 1.28, mats.awning, 0.22);
  // Front-center entrance porch gable hood & hanging wooden signboard
  b.box(3.8, 0.10, 1.6, 0, baseY + H1 + 0.55, hd + 1.55, mats.roofSlate, 0.35, 0, 0);
  b.box(3.6, 0.72, 0.14, 0, baseY + H1 + 0.22, hd + 2.25, mats.plankDark, 0, 0, 0, true);
  b.box(3.25, 0.50, 0.16, 0, baseY + H1 + 0.22, hd + 2.28, mats.cream, 0, 0, 0, true);
  // Side wooden display bench on porch
  b.box(1.75, 0.08, 0.48, -hw + 1.55, baseY + 0.46, hd + 1.2, mats.furniture, 0, 0, 0, true);
  b.box(1.75, 0.42, 0.08, -hw + 1.55, baseY + 0.74, hd + 0.96, mats.plankDark);

  if (!options.cutaway) {
    // 2nd Story Floor + Front Balcony Deck + Baluster Railings
    b.box(W + 0.2, 0.22, D + 2.3, 0, baseY + H1, 1.10, mats.floorWood, 0, 0, 0, true);
    b.box(W + 0.3, 0.12, 0.12, 0, baseY + H1 + 1.04, hd + 2.18, mats.plankDark, 0, 0, 0, true);
    for (let bx = -hw + 0.3; bx <= hw - 0.3; bx += 0.75) {
      b.box(0.08, 0.92, 0.08, bx, baseY + H1 + 0.56, hd + 2.18, mats.plankDark);
    }

    const uBase = baseY + H1 + 0.11;
    addDetailedWall(b, [], gx, gz, ry, mats, -hw, hd, hw, hd, uBase, H2, 0.22, mats.plank, 1.35, 0);
    addDetailedWall(b, [], gx, gz, ry, mats, -hw, -hd, hw, -hd, uBase, H2, 0.22, mats.plank, 0, 2.1);
    addDetailedWall(b, [], gx, gz, ry, mats, -hw, -hd, -hw, hd, uBase, H2, 0.22, mats.plank, 0, 1.8);
    addDetailedWall(b, [], gx, gz, ry, mats, hw, -hd, hw, hd, uBase, H2, 0.22, mats.plank, 0, 1.8);

    // Corner posts, Gable Peaks, Center Attic Dormer & Tall Chimney
    for (const sx of [-hw, hw]) {
      for (const sz of [-hd, hd]) b.box(0.32, H1 + H2 + 0.2, 0.32, sx, baseY + (H1 + H2) * 0.5, sz, mats.plankDark, 0, 0, 0, true);
    }
    addDetailedGableWall(b, W, 1.95, 0.22, 0, uBase + H2, -hd, mats.plank, mats.plankDark);
    addDetailedGableWall(b, W, 1.95, 0.22, 0, uBase + H2, hd, mats.plank, mats.plankDark);

    // Center Upper Attic Dormer Peak over balcony
    b.box(3.4, 1.8, 2.4, 0, uBase + H2 + 0.45, hd - 0.8, mats.plank);
    addDetailedGableWall(b, 3.6, 1.15, 0.20, 0, uBase + H2 + 1.35, hd + 0.4, mats.plank, mats.plankDark);
    b.box(2.2, 0.08, 2.8, -1.0, uBase + H2 + 1.85, hd - 0.6, mats.roofSlate, 0, 0, 0.52);
    b.box(2.2, 0.08, 2.8, 1.0, uBase + H2 + 1.85, hd - 0.6, mats.roofSlate, 0, 0, -0.52);

    // Stepped Stone Chimney
    b.box(1.18, H1 + H2 + 2.7, 1.18, hw - 0.35, (H1 + H2 + 2.7) * 0.5, -hd + 1.1, mats.stone, 0, 0, 0, true);
    b.box(1.38, 0.24, 1.38, hw - 0.35, H1 + H2 + 2.75, -hd + 1.1, mats.stoneDark, 0, 0, 0, true);

    addHandcraftedBrokenRoof(b, W, D, uBase + H2, 1.95, mats.roofSlate, mats.roofTin, mats, variant * 11 + 13);
  }

  // --- FULL SHOP INTERIOR ---
  // Front-center Paneled Checkout Counter + Brass Cash Register + Crates
  b.box(4.2, 0.96, 0.88, -1.6, baseY + 0.50, 1.25, mats.furniture, 0, 0, 0, true);
  b.box(4.4, 0.12, 1.02, -1.6, baseY + 1.04, 1.25, mats.plankDark, 0, 0, 0, true);
  for (let px = -3.1; px <= -0.1; px += 1.0) {
    b.box(0.75, 0.65, 0.08, px, baseY + 0.50, 1.72, mats.plankDark, 0, 0, 0, true);
  }
  b.box(0.54, 0.38, 0.44, -0.5, baseY + 1.28, 1.25, mats.metal, 0, 0, 0, true); // Cash register
  b.box(0.32, 0.12, 0.30, -2.5, baseY + 1.16, 1.25, mats.barnRed); // Shop ledger book
  pushLocalCollider(colliders, gx, gz, ry, -1.6, 1.25, 1.35);

  // Stocked Floor-to-Ceiling Shop Shelves along walls
  addStockedShelfUnit(b, -hw + 0.52, baseY + 0.05, -0.6, 4.0, 2.4, Math.PI * 0.5, mats);
  addStockedShelfUnit(b, -2.1, baseY + 0.05, -hd + 0.52, 4.4, 2.4, 0, mats);
  addStockedShelfUnit(b, 3.3, baseY + 0.05, -hd + 0.52, 3.2, 2.4, 0, mats);
  pushLocalCollider(colliders, gx, gz, ry, -hw + 0.65, -0.6, 0.9);

  // Shopkeeper Office Desk + Chair + Barrels & Crates
  addDetailedTableAndChairs(b, 2.9, baseY + 0.05, 0.4, 2.1, 1.05, 0, mats, true);
  pushLocalCollider(colliders, gx, gz, ry, 2.9, 0.4, 1.0);
  addDetailedBarrel(b, hw - 1.05, baseY + 0.05, hd - 1.2, mats, 1.0);
  addDetailedCrate(b, hw - 1.1, baseY + 0.05, -0.6, 0.25, mats, 0.95);
  addDetailedCrate(b, -hw + 1.0, baseY + 0.05, hd - 1.1, -0.2, mats, 0.88);

  // Internal Wooden Staircase leading to 2nd Floor loft
  for (let s = 0; s < 8; s++) {
    b.box(1.32, 0.16, 0.52, hw - 1.05, baseY + 0.22 + s * 0.40, hd - 1.9 - s * 0.54, mats.plank, 0, 0, 0, true);
  }
  addDetailedTableAndChairs(b, -2.4, baseY + H1 + 0.14, -1.3, 1.8, 0.95, 0.1, mats, true);
  addDetailedCrate(b, -4.1, baseY + H1 + 0.14, 1.2, 0, mats, 0.9);

  walkableBoxes.push(
    { minX: gx - hw, maxX: gx + hw, minZ: gz - hd, maxZ: gz + hd + 2.4, y: gy + baseY + 0.05 },
    { minX: gx - hw, maxX: gx + hw, minZ: gz - hd, maxZ: gz + hd + 2.2, y: gy + baseY + H1 + 0.14 }
  );

  const root = b.compile(`GeneralStore_${variant}`);
  root.position.set(gx, gy, gz);
  root.rotation.y = ry;
  return { root, colliders, walkableBoxes, width: W, depth: D };
}
