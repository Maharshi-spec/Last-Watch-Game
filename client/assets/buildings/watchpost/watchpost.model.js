import * as THREE from 'three';

export const WATCHPOST_CONSTANTS = {
  B_HALF: 9.0,
  GATE_HALF: 2.10,
  DECK_Y: 7.60
};

/**
 * Clean height ramps matching Flight 1 -> Landing 1 -> Flight 2 -> Landing 2 -> Flight 3 -> Landing 3 -> Deck.
 */
export function resolveWatchpostSurfaceY(x, z, curY) {
  const { DECK_Y } = WATCHPOST_CONSTANTS;
  if (z >= 2.22 && z <= 3.28 && x >= -2.20 && x <= 2.20 && curY <= 3.1) {
    return THREE.MathUtils.clamp((x - (-2.05)) / 4.20, 0, 1) * 2.55;
  }
  if (x >= 2.10 && x <= 3.30 && z >= 2.10 && z <= 3.30 && curY >= 1.5 && curY <= 3.6) return 2.55;
  if (x >= 2.22 && x <= 3.28 && z >= -2.20 && z <= 2.20 && curY >= 1.8 && curY <= 5.8) {
    return 2.55 + THREE.MathUtils.clamp((2.15 - z) / 4.30, 0, 1) * 2.55;
  }
  if (x >= 2.10 && x <= 3.30 && z >= -3.30 && z <= -2.10 && curY >= 4.0 && curY <= 6.2) return 5.10;
  if (z >= -3.28 && z <= -2.22 && x >= -1.18 && x <= 2.20 && curY >= 4.4) {
    return 5.10 + THREE.MathUtils.clamp((2.15 - x) / 3.25, 0, 1) * 2.50;
  }
  if (x >= -2.30 && x <= -1.08 && z >= -3.25 && z <= -2.22 && curY >= 6.4) return DECK_Y;
  if (Math.abs(x) <= 2.26 && Math.abs(z) <= 2.26 && curY >= 6.4) return DECK_Y;
  if (curY < 0.9) return 0;
  return null;
}

const flat = (hex, opts = {}) => new THREE.MeshStandardMaterial({
  color: hex,
  flatShading: true,
  roughness: opts.roughness ?? 0.90,
  metalness: opts.metalness ?? 0.04,
  side: opts.double ? THREE.DoubleSide : THREE.FrontSide
});

export function createWatchpostMaterials(decorate = m => m) {
  const flatDec = (hex, opts = {}) => decorate(flat(hex, opts));
  return {
    timberDark: flatDec('#4E3629', { roughness: 0.92 }),
    timberMid: flatDec('#6B4C38', { roughness: 0.90 }),
    timberLight: flatDec('#7D5B43', { roughness: 0.88 }),
    roofWood: flatDec('#6B4A35', { roughness: 0.90 }),
    roofDark: flatDec('#5A3D2B', { roughness: 0.92 }),
    rafter: flatDec('#3B281E', { roughness: 0.92 }),
    roofLower: flatDec('#6b4e3b', { roughness: 0.90, double: true }),
    roofUpper: flatDec('#765843', { roughness: 0.90, double: true }),
    roofTrim: flatDec('#4a3525', { roughness: 0.92 }),
    flag: flatDec('#8B2E2A', { double: true, roughness: 0.86 }),
    iron: flatDec('#4A4745', { roughness: 0.72, metalness: 0.24 }),
    ironDark: flatDec('#33302E', { roughness: 0.68, metalness: 0.30 }),
    stone: flatDec('#7B7872', { roughness: 0.94 }),
    rubble: flatDec('#6D6A65', { roughness: 0.96 }),
    scrapSteel: flatDec('#555b61', { roughness: 0.72, metalness: 0.30, double: true }),
    scrapGunmetal: flatDec('#40454a', { roughness: 0.68, metalness: 0.35, double: true }),
    scrapRust: flatDec('#7a4431', { roughness: 0.84, metalness: 0.20, double: true }),
    scrapOliveGrey: flatDec('#5e6258', { roughness: 0.80, metalness: 0.18, double: true }),
    drumSteel: flatDec('#5f666d', { roughness: 0.68, metalness: 0.32 }),
    drumRust: flatDec('#7e3f30', { roughness: 0.80, metalness: 0.22 }),
    drumOlive: flatDec('#555e4d', { roughness: 0.78, metalness: 0.20 }),
    tire: flatDec('#2b2d30', { roughness: 0.94, metalness: 0.05 }),
    hazardYellow: flatDec('#E5A922', { roughness: 0.78 }),
    canvasLight: flatDec('#d8cbb4', { roughness: 0.92, double: true }),
    canvasMid: flatDec('#c4b49a', { roughness: 0.92, double: true }),
    tentTrim: flatDec('#4a3b30', { roughness: 0.92 }),
    oliveMattress: flatDec('#586646', { roughness: 0.90 }),
    blanketRed: flatDec('#8B2E2A', { roughness: 0.90 }),
    brass: flatDec('#c99a3b', { roughness: 0.45, metalness: 0.45 }),
    amberGlow: new THREE.MeshStandardMaterial({
      color: '#F2B632',
      emissive: '#FFAE2B',
      emissiveIntensity: 1.75,
      flatShading: true,
      roughness: 0.35
    }),
    fireCore: new THREE.MeshStandardMaterial({
      color: '#FFBF47',
      emissive: '#FFAE2B',
      emissiveIntensity: 2.2,
      flatShading: true,
      roughness: 0.3
    })
  };
}

function geoTris(geo) {
  return geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3;
}

/**
 * Builds and returns the 12.0 m Old Frontier Watchpost Tower, 18 x 18 m scrap perimeter,
 * sliding gate, camp, and cabin interior props.
 */
export function createWatchpost(options = {}) {
  const { B_HALF, GATE_HALF, DECK_Y } = WATCHPOST_CONSTANTS;
  const decorate = options.decorate || (m => m);
  const enablePointLights = options.enablePointLights ?? true;
  const MAT = createWatchpostMaterials(decorate);
  const outlineMat = new THREE.LineBasicMaterial({ color: '#1a1412' });

  let totalTris = 0;
  let instancedMeshCount = 0;
  let totalInstances = 0;
  const allOutlines = [];
  const interactables = [];

  const worldRoot = new THREE.Group();
  worldRoot.name = 'Watchpost';

  function addPart(geo, mat, parent, opts = {}) {
    const mesh = new THREE.Mesh(geo, mat);
    if (opts.pos) mesh.position.set(...opts.pos);
    if (opts.rot) mesh.rotation.set(...opts.rot);
    if (opts.scale) mesh.scale.set(...opts.scale);
    mesh.castShadow = opts.castShadow ?? true;
    mesh.receiveShadow = opts.receiveShadow ?? true;
    parent.add(mesh);

    if (!opts.noCount) totalTris += geoTris(geo);

    if (opts.outline !== false) {
      const edges = new THREE.EdgesGeometry(geo, opts.edgeAngle ?? 22);
      const line = new THREE.LineSegments(edges, outlineMat);
      mesh.add(line);
      allOutlines.push(line);
    }
    return mesh;
  }

  function addInstanced(geo, mat, matrices, parent, opts = {}) {
    if (!matrices.length) return null;
    const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
    inst.castShadow = opts.castShadow ?? true;
    inst.receiveShadow = opts.receiveShadow ?? true;
    matrices.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.instanceMatrix.needsUpdate = true;
    parent.add(inst);

    instancedMeshCount++;
    totalInstances += matrices.length;
    if (!opts.noCount) totalTris += geoTris(geo) * matrices.length;

    if (opts.outline) {
      const baseEdges = new THREE.EdgesGeometry(geo, opts.edgeAngle ?? 24);
      const src = baseEdges.attributes.position.array;
      const merged = new Float32Array(src.length * matrices.length);
      const v = new THREE.Vector3();
      let offset = 0;
      for (const m of matrices) {
        for (let i = 0; i < src.length; i += 3) {
          v.set(src[i], src[i + 1], src[i + 2]).applyMatrix4(m);
          merged[offset++] = v.x;
          merged[offset++] = v.y;
          merged[offset++] = v.z;
        }
      }
      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute('position', new THREE.BufferAttribute(merged, 3));
      const lines = new THREE.LineSegments(lineGeo, outlineMat);
      parent.add(lines);
      allOutlines.push(lines);
    }
    return inst;
  }

  function addBeam(a, b, w, d, mat, parent, opts = {}) {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const dir = new THREE.Vector3().subVectors(vb, va);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(va, vb).multiplyScalar(0.5);
    const geo = new THREE.BoxGeometry(w, len, d);
    const mesh = addPart(geo, mat, parent, opts);
    mesh.position.copy(mid);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return mesh;
  }

  const dummy = new THREE.Object3D();
  function makeMat(pos, rot = [0, 0, 0], scale = [1, 1, 1]) {
    dummy.position.set(...pos);
    dummy.rotation.set(...rot);
    dummy.scale.set(...scale);
    dummy.updateMatrix();
    return dummy.matrix.clone();
  }

  let seed = 4096;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  function registerInteractable({ id, label, getLabel, group, anchor, radius = 2.8 }) {
    const highlightLines = [];
    const mats = new Set();

    group.traverse(obj => {
      if (obj.isMesh && obj.material) {
        if (!obj.userData.uniqueMat) {
          obj.material = obj.material.clone();
          obj.userData.uniqueMat = true;
        }
        mats.add(obj.material);
        const hlMat = new THREE.LineBasicMaterial({ color: '#F2B632', transparent: true, opacity: 0 });
        const edges = new THREE.EdgesGeometry(obj.geometry, 22);
        const line = new THREE.LineSegments(edges, hlMat);
        line.scale.setScalar(1.016);
        obj.add(line);
        highlightLines.push(hlMat);
        obj.userData.interactId = id;
      }
    });

    const item = {
      id,
      label,
      getLabel: getLabel || (() => label),
      group,
      anchor: new THREE.Vector3(...anchor),
      radius,
      mats: [...mats],
      highlightLines,
      glow: 0
    };
    interactables.push(item);
    return item;
  }

  // ============================================================================
  // 1. 18.0 m x 18.0 m SCRAP-METAL DEFENSIVE PERIMETER & SLIDING GATE
  // ============================================================================
  const barrierGroup = new THREE.Group();
  worldRoot.add(barrierGroup);

  function createCorrugatedSheetGeo() {
    const cols = 10, w = 1.56, h = 2.05, depth = 0.085;
    const positions = [];
    for (let i = 0; i < cols; i++) {
      const x0 = -w / 2 + (i / cols) * w;
      const x1 = -w / 2 + ((i + 1) / cols) * w;
      const z0 = (i % 2 === 0 ? -depth / 2 : depth / 2);
      const z1 = ((i + 1) % 2 === 0 ? -depth / 2 : depth / 2);
      const yTop0 = h / 2 - (i === 0 || i === cols - 1 ? 0.08 : 0);
      const yTop1 = h / 2 - (i + 1 === cols ? 0.08 : 0);
      positions.push(
        x0, -h / 2, z0, x1, -h / 2, z1, x1, yTop1, z1,
        x0, -h / 2, z0, x1, yTop1, z1, x0, yTop0, z0
      );
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.computeVertexNormals();
    return g;
  }

  function createPerforatedPlateGeo() {
    const shape = new THREE.Shape();
    shape.moveTo(-0.76, -0.95);
    shape.lineTo(0.76, -0.95);
    shape.lineTo(0.76, 0.96);
    shape.lineTo(0.36, 1.05);
    shape.lineTo(-0.14, 0.60);
    shape.lineTo(-0.50, 0.46);
    shape.lineTo(-0.76, 0.12);
    shape.closePath();

    const holes = [
      [-0.44, -0.50], [-0.04, -0.50], [0.38, -0.50],
      [-0.44, -0.06], [-0.04, -0.06], [0.38, -0.06],
      [0.02, 0.38], [0.40, 0.38], [0.40, 0.72]
    ];
    for (const [hx, hy] of holes) {
      const hole = new THREE.Path();
      const r = 0.12;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const px = hx + Math.cos(a) * r;
        const py = hy + Math.sin(a) * r;
        if (k === 0) hole.moveTo(px, py);
        else hole.lineTo(px, py);
      }
      hole.closePath();
      shape.holes.push(hole);
    }
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false, curveSegments: 4 });
    g.translate(0, 0, -0.025);
    return g;
  }

  function createOilDrumGeo() {
    const pts = [
      new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.28, 0.0), new THREE.Vector2(0.295, 0.03),
      new THREE.Vector2(0.285, 0.27), new THREE.Vector2(0.305, 0.30), new THREE.Vector2(0.285, 0.33),
      new THREE.Vector2(0.285, 0.57), new THREE.Vector2(0.305, 0.60), new THREE.Vector2(0.285, 0.63),
      new THREE.Vector2(0.295, 0.87), new THREE.Vector2(0.28, 0.90), new THREE.Vector2(0.0, 0.90)
    ];
    return new THREE.LatheGeometry(pts, 10);
  }

  const corrugatedGeo = createCorrugatedSheetGeo();
  const perfPlateGeo = createPerforatedPlateGeo();
  const oilDrumGeo = createOilDrumGeo();
  const tireGeo = new THREE.TorusGeometry(0.28, 0.125, 6, 10);
  const postGeo = new THREE.BoxGeometry(0.15, 2.50, 0.15);
  const rubbleGeo = new THREE.DodecahedronGeometry(0.46, 0);

  const postM = [], corrSteelM = [], corrGunM = [], corrRustM = [], corrOliveM = [];
  const perfSteelM = [], perfRustM = [];
  const tireM = [], drumSteelM = [], drumRustM = [], drumOliveM = [], rubbleM = [];

  function addDrumCluster(cx, cz, yaw) {
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const toW = (lx, lz) => [cx + lx * cos - lz * sin, cz + lx * sin + lz * cos];
    const [x1, z1] = toW(-0.62, 0.04), [x2, z2] = toW(0, 0), [x3, z3] = toW(0.62, 0.04), [x4, z4] = toW(1.28, 0.16);
    drumSteelM.push(makeMat([x1, 0, z1], [0, rand() * 3, 0]));
    drumRustM.push(makeMat([x2, 0, z2], [0, rand() * 3, 0]));
    drumOliveM.push(makeMat([x3, 0, z3], [0, rand() * 3, 0]));
    dummy.position.set(x4, 0.28, z4);
    dummy.rotation.set(0, yaw + 0.35, Math.PI / 2);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    drumSteelM.push(dummy.matrix.clone());
  }

  function buildScrapRun(x0, z0, x1, z1, outX, outZ) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const segs = Math.max(2, Math.round(len / 1.56));
    const yaw = Math.atan2(outX, outZ);

    const rCount = Math.round(len / 0.85);
    for (let r = 0; r <= rCount; r++) {
      const t = r / rCount;
      rubbleM.push(makeMat([
        THREE.MathUtils.lerp(x0, x1, t) + outX * (rand() - 0.3) * 0.25,
        0.12,
        THREE.MathUtils.lerp(z0, z1, t) + outZ * (rand() - 0.3) * 0.25
      ], [rand(), rand(), rand()], [1.1 + rand() * 0.5, 0.42 + rand() * 0.2, 0.9 + rand() * 0.4]));
    }

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const px = THREE.MathUtils.lerp(x0, x1, t);
      const pz = THREE.MathUtils.lerp(z0, z1, t);
      const pScaleY = 0.88 + rand() * 0.24;
      postM.push(makeMat([px, 1.20 * pScaleY, pz], [(rand() - 0.5) * 0.06, yaw, (rand() - 0.5) * 0.06], [1, pScaleY, 1]));

      if (i % 2 === 1 && i < segs) {
        addBeam([px, 1.55, pz], [px - outX * 0.90, 0.0, pz - outZ * 0.90], 0.09, 0.09, MAT.timberDark, barrierGroup, { outline: false });
      }

      if (i < segs) {
        const tm = (i + 0.5) / segs;
        const mx = THREE.MathUtils.lerp(x0, x1, tm);
        const mz = THREE.MathUtils.lerp(z0, z1, tm);
        const hScale = 0.84 + rand() * 0.38;
        const tilt = (rand() - 0.5) * 0.10;
        const lean = (rand() - 0.5) * 0.06;

        if (i % 4 === 2) {
          const pm = makeMat([mx, 1.04 * hScale, mz], [lean, yaw, tilt], [1.02, hScale, 1]);
          if (i % 8 === 2) perfSteelM.push(pm);
          else perfRustM.push(pm);
        } else if (i % 5 === 3 && segs >= 4) {
          for (let k = 0; k < 3; k++) {
            tireM.push(makeMat([mx + (rand() - 0.5) * 0.05, 0.18 + k * 0.34, mz + (rand() - 0.5) * 0.05], [Math.PI / 2 + (rand() - 0.5) * 0.06, 0, rand() * 3]));
          }
          addBeam([mx - outZ * 0.72, 1.18, mz + outX * 0.72], [mx + outZ * 0.72, 1.30, mz - outX * 0.72], 0.12, 0.10, MAT.iron, barrierGroup);
        } else {
          const cm = makeMat([mx, 1.02 * hScale, mz], [lean, yaw, tilt], [1.02, hScale, 1]);
          const bucket = (i + Math.abs(Math.round(x0 + z0))) % 4;
          if (bucket === 0) corrSteelM.push(cm);
          else if (bucket === 1) corrGunM.push(cm);
          else if (bucket === 2) corrRustM.push(cm);
          else corrOliveM.push(cm);
        }

        if (i % 2 === 0) {
          tireM.push(makeMat([mx + outX * 0.34, 0.10, mz + outZ * 0.34], [0.18, yaw, (rand() - 0.5) * 0.25], [1.05, 1.05, 1.05]));
        }
      }
    }
  }

  buildScrapRun(-B_HALF, -B_HALF, B_HALF, -B_HALF, 0, -1);
  buildScrapRun(-B_HALF, B_HALF, -B_HALF, -B_HALF, -1, 0);
  buildScrapRun(B_HALF, -B_HALF, B_HALF, B_HALF, 1, 0);
  buildScrapRun(-B_HALF, B_HALF, -GATE_HALF, B_HALF, 0, 1);
  buildScrapRun(GATE_HALF, B_HALF, B_HALF, B_HALF, 0, 1);

  addDrumCluster(-6.4, 9.42, 0.12);
  addDrumCluster(6.1, 9.42, -0.14);
  addDrumCluster(-9.42, -4.5, Math.PI / 2 + 0.08);
  addDrumCluster(9.42, -3.6, -Math.PI / 2 - 0.08);
  addDrumCluster(0.0, -9.42, Math.PI);

  addInstanced(postGeo, MAT.ironDark, postM, barrierGroup, { outline: true });
  addInstanced(corrugatedGeo, MAT.scrapSteel, corrSteelM, barrierGroup, { outline: true });
  addInstanced(corrugatedGeo, MAT.scrapGunmetal, corrGunM, barrierGroup, { outline: true });
  addInstanced(corrugatedGeo, MAT.scrapRust, corrRustM, barrierGroup, { outline: true });
  addInstanced(corrugatedGeo, MAT.scrapOliveGrey, corrOliveM, barrierGroup, { outline: true });
  addInstanced(perfPlateGeo, MAT.scrapSteel, perfSteelM, barrierGroup, { outline: true });
  addInstanced(perfPlateGeo, MAT.scrapRust, perfRustM, barrierGroup, { outline: true });
  addInstanced(tireGeo, MAT.tire, tireM, barrierGroup, { outline: true });
  addInstanced(oilDrumGeo, MAT.drumSteel, drumSteelM, barrierGroup, { outline: true });
  addInstanced(oilDrumGeo, MAT.drumRust, drumRustM, barrierGroup, { outline: true });
  addInstanced(oilDrumGeo, MAT.drumOlive, drumOliveM, barrierGroup, { outline: true });
  addInstanced(rubbleGeo, MAT.rubble, rubbleM, barrierGroup, { castShadow: false });

  // Double-Sided Sliding Metal Gate
  const gateSystem = new THREE.Group();
  gateSystem.position.set(0, 0, B_HALF);
  barrierGroup.add(gateSystem);

  addPart(new THREE.BoxGeometry(9.0, 0.22, 0.24), MAT.ironDark, gateSystem, { pos: [0, 2.75, 0] });
  addPart(new THREE.BoxGeometry(9.0, 0.08, 0.30), MAT.scrapSteel, gateSystem, { pos: [0, 2.88, 0] });
  addPart(new THREE.BoxGeometry(8.8, 0.06, 0.22), MAT.ironDark, gateSystem, { pos: [0, 0.03, 0], castShadow: false });

  for (const gx of [-2.22, 2.22, -4.40, 4.40]) {
    const isInner = Math.abs(gx) < 3.0;
    addPart(new THREE.BoxGeometry(isInner ? 0.24 : 0.18, 2.86, isInner ? 0.26 : 0.20), MAT.ironDark, gateSystem, { pos: [gx, 1.43, 0] });
    addPart(new THREE.BoxGeometry(0.34, 0.12, 0.34), MAT.iron, gateSystem, { pos: [gx, 0.06, 0], outline: false });
  }

  function createSlidingDoorLeaf(side) {
    const leaf = new THREE.Group();
    const w = 2.12, h = 2.55, d = 0.16;
    addPart(new THREE.BoxGeometry(w, 0.14, d), MAT.ironDark, leaf, { pos: [0, h - 0.07, 0] });
    addPart(new THREE.BoxGeometry(w, 0.14, d), MAT.ironDark, leaf, { pos: [0, 0.14, 0] });
    addPart(new THREE.BoxGeometry(0.14, h - 0.14, d), MAT.ironDark, leaf, { pos: [-w / 2 + 0.07, h / 2 + 0.03, 0] });
    addPart(new THREE.BoxGeometry(0.14, h - 0.14, d), MAT.ironDark, leaf, { pos: [w / 2 - 0.07, h / 2 + 0.03, 0] });
    addPart(new THREE.BoxGeometry(w - 0.20, 0.12, d * 0.9), MAT.ironDark, leaf, { pos: [0, h * 0.52, 0] });
    addPart(new THREE.BoxGeometry(w - 0.24, h - 0.32, 0.08), MAT.scrapSteel, leaf, { pos: [0, h / 2 + 0.03, 0] });
    addPart(new THREE.BoxGeometry(0.74, 0.62, 0.12), MAT.scrapRust, leaf, { pos: [side * -0.36, 1.85, 0] });
    addPart(new THREE.BoxGeometry(0.82, 0.56, 0.12), MAT.scrapGunmetal, leaf, { pos: [side * 0.32, 0.72, 0] });
    addBeam([-w / 2 + 0.14, 0.22, 0], [w / 2 - 0.14, h - 0.14, 0], 0.08, 0.13, MAT.iron, leaf, { outline: false });
    addBeam([w / 2 - 0.14, 0.22, 0], [-w / 2 + 0.14, h - 0.14, 0], 0.08, 0.13, MAT.iron, leaf, { outline: false });

    const seamX = -side * (w / 2 - 0.10);
    for (let i = 0; i < 8; i++) {
      addPart(new THREE.BoxGeometry(0.16, 0.24, d + 0.02), i % 2 === 0 ? MAT.hazardYellow : MAT.ironDark, leaf, {
        pos: [seamX, 0.34 + i * 0.28, 0],
        outline: false
      });
    }

    const handleX = -side * (w / 2 - 0.34);
    for (const hz of [-0.12, 0.12]) {
      addPart(new THREE.BoxGeometry(0.05, 0.44, 0.05), MAT.brass, leaf, { pos: [handleX, 1.28, hz] });
    }

    for (const rx of [-0.72, 0.72]) {
      addPart(new THREE.BoxGeometry(0.12, 0.26, 0.20), MAT.ironDark, leaf, { pos: [rx, h + 0.10, 0] });
      addPart(new THREE.CylinderGeometry(0.09, 0.09, 0.24, 8), MAT.scrapSteel, leaf, { pos: [rx, h + 0.20, 0], rot: [Math.PI / 2, 0, 0] });
    }

    leaf.position.set(side * (w / 2), 0.04, 0.12);
    gateSystem.add(leaf);
    return leaf;
  }

  const leftGateLeaf = createSlidingDoorLeaf(-1);
  const rightGateLeaf = createSlidingDoorLeaf(1);
  registerInteractable({
    id: 'gate',
    label: 'Open Sliding Metal Gate',
    group: gateSystem,
    anchor: [0, 1.35, B_HALF],
    radius: 3.4
  });

  // ============================================================================
  // 2. OLD FRONTIER WATCHPOST TOWER (12.0 m TALL)
  // ============================================================================
  const towerRoot = new THREE.Group();
  worldRoot.add(towerRoot);
  const cutawayGroup = new THREE.Group();
  towerRoot.add(cutawayGroup);

  const footingGeo = new THREE.CylinderGeometry(0.32, 0.46, 0.56, 4);
  footingGeo.rotateY(Math.PI / 4);
  const footingM = [[-2.0, 0.28, -2.0], [2.0, 0.28, -2.0], [-2.0, 0.28, 2.0], [2.0, 0.28, 2.0]].map(p => makeMat(p));
  addInstanced(footingGeo, MAT.stone, footingM, towerRoot, { outline: true });

  const legBot = [[-2.0, 0.50, -2.0], [2.0, 0.50, -2.0], [-2.0, 0.50, 2.0], [2.0, 0.50, 2.0]];
  const legTop = [[-1.65, 7.60, -1.65], [1.65, 7.60, -1.65], [-1.65, 7.60, 1.65], [1.65, 7.60, 1.65]];
  for (let i = 0; i < 4; i++) addBeam(legBot[i], legTop[i], 0.30, 0.30, MAT.timberDark, towerRoot);

  function legAt(idx, y) {
    const t = (y - 0.50) / (7.60 - 0.50);
    return [
      THREE.MathUtils.lerp(legBot[idx][0], legTop[idx][0], t),
      y,
      THREE.MathUtils.lerp(legBot[idx][2], legTop[idx][2], t)
    ];
  }

  const sidePairs = [[0, 1], [1, 3], [3, 2], [2, 0]];
  const tierY = [0.65, 2.95, 5.25, 7.45];
  const boltM = [];

  for (const y of tierY) {
    for (const [a, b] of sidePairs) {
      const pa = legAt(a, y);
      const pb = legAt(b, y);
      addBeam(pa, pb, 0.20, 0.20, MAT.timberDark, towerRoot);
      const dir = new THREE.Vector3(pb[0] - pa[0], 0, pb[2] - pa[2]).normalize();
      const nrm = new THREE.Vector3(-dir.z, 0, dir.x);
      boltM.push(
        makeMat([pa[0] + nrm.x * 0.16, y, pa[2] + nrm.z * 0.16]),
        makeMat([pb[0] + nrm.x * 0.16, y, pb[2] + nrm.z * 0.16])
      );
    }
  }

  for (let bay = 0; bay < 3; bay++) {
    const y0 = tierY[bay] + 0.12;
    const y1 = tierY[bay + 1] - 0.12;
    for (const [a, b] of sidePairs) {
      addBeam(legAt(a, y0), legAt(b, y1), 0.15, 0.13, MAT.timberMid, towerRoot);
      addBeam(legAt(b, y0), legAt(a, y1), 0.15, 0.13, MAT.timberMid, towerRoot);
    }
  }
  addInstanced(new THREE.BoxGeometry(0.08, 0.08, 0.08), MAT.iron, boltM, towerRoot, { castShadow: false });

  // Unobstructed Winding Exterior Stairs
  const treadM = [];
  const balusterM = [];

  function buildStairFlight(p0, p1, steps, outNormal) {
    const [x0, y0, z0] = p0, [x1, y1, z1] = p1;
    const isX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const halfW = 0.475;

    for (const s of [-halfW, halfW]) {
      const a = isX ? [x0, y0 - 0.08, z0 + s] : [x0 + s, y0 - 0.08, z0];
      const b = isX ? [x1, y1 - 0.08, z1 + s] : [x1 + s, y1 - 0.08, z1];
      addBeam(a, b, 0.09, 0.18, MAT.timberDark, towerRoot);
    }

    const rOff = halfW + 0.02;
    addBeam(
      [x0 + outNormal[0] * rOff, y0 + 0.96, z0 + outNormal[1] * rOff],
      [x1 + outNormal[0] * rOff, y1 + 0.96, z1 + outNormal[1] * rOff],
      0.08, 0.08, MAT.timberDark, towerRoot
    );
    addBeam(
      [x0 + outNormal[0] * rOff, y0 + 0.50, z0 + outNormal[1] * rOff],
      [x1 + outNormal[0] * rOff, y1 + 0.50, z1 + outNormal[1] * rOff],
      0.06, 0.06, MAT.timberMid, towerRoot
    );

    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const px = THREE.MathUtils.lerp(x0, x1, t);
      const py = THREE.MathUtils.lerp(y0, y1, t);
      const pz = THREE.MathUtils.lerp(z0, z1, t);
      treadM.push(makeMat([px, py, pz], [0, isX ? Math.PI / 2 : 0, 0]));
      if (i % 2 === 0 || i === steps - 1) {
        balusterM.push(makeMat([px + outNormal[0] * rOff, py + 0.48, pz + outNormal[1] * rOff]));
      }
    }
  }

  buildStairFlight([-2.05, 0.0, 2.75], [2.15, 2.55, 2.75], 12, [0, 1]);

  addPart(new THREE.BoxGeometry(1.15, 0.16, 1.15), MAT.timberMid, towerRoot, { pos: [2.725, 2.47, 2.725] });
  addBeam([3.22, 0.0, 3.22], [3.22, 2.45, 3.22], 0.14, 0.14, MAT.timberDark, towerRoot);
  addBeam([2.22, 0.0, 3.22], [2.22, 2.45, 3.22], 0.12, 0.12, MAT.timberDark, towerRoot);
  addBeam([3.22, 0.0, 2.22], [3.22, 2.45, 2.22], 0.12, 0.12, MAT.timberDark, towerRoot);
  for (const dy of [0.96, 0.50]) {
    addPart(new THREE.BoxGeometry(1.15, 0.08, 0.08), MAT.timberDark, towerRoot, { pos: [2.725, 2.55 + dy, 3.26] });
    addPart(new THREE.BoxGeometry(0.08, 0.08, 1.15), MAT.timberDark, towerRoot, { pos: [3.26, 2.55 + dy, 2.725] });
  }
  balusterM.push(makeMat([3.26, 2.55 + 0.48, 3.26]), makeMat([2.72, 2.55 + 0.48, 3.26]), makeMat([3.26, 2.55 + 0.48, 2.72]));

  buildStairFlight([2.75, 2.55, 2.15], [2.75, 5.10, -2.15], 12, [1, 0]);

  addPart(new THREE.BoxGeometry(1.15, 0.16, 1.15), MAT.timberMid, towerRoot, { pos: [2.725, 5.02, -2.725] });
  addBeam(legAt(1, 3.60), [3.22, 4.98, -3.22], 0.14, 0.14, MAT.timberDark, towerRoot);
  addBeam([3.22, 0.0, -3.22], [3.22, 5.00, -3.22], 0.14, 0.14, MAT.timberDark, towerRoot);
  for (const dy of [0.96, 0.50]) {
    addPart(new THREE.BoxGeometry(1.15, 0.08, 0.08), MAT.timberDark, towerRoot, { pos: [2.725, 5.10 + dy, -3.26] });
    addPart(new THREE.BoxGeometry(0.08, 0.08, 1.15), MAT.timberDark, towerRoot, { pos: [3.26, 5.10 + dy, -2.725] });
  }
  balusterM.push(makeMat([3.26, 5.10 + 0.48, -3.26]), makeMat([2.72, 5.10 + 0.48, -3.26]), makeMat([3.26, 5.10 + 0.48, -2.72]));

  buildStairFlight([2.15, 5.10, -2.75], [-1.10, 7.60, -2.75], 12, [0, -1]);

  addPart(new THREE.BoxGeometry(1.20, 0.22, 0.95), MAT.timberMid, towerRoot, { pos: [-1.70, DECK_Y - 0.11, -2.775] });
  addBeam(legAt(0, 6.20), [-2.22, DECK_Y - 0.20, -3.20], 0.13, 0.13, MAT.timberDark, towerRoot);
  for (const dy of [0.96, 0.50]) {
    addPart(new THREE.BoxGeometry(1.20, 0.08, 0.08), MAT.timberDark, towerRoot, { pos: [-1.70, DECK_Y + dy, -3.21] });
    addPart(new THREE.BoxGeometry(0.08, 0.08, 0.95), MAT.timberDark, towerRoot, { pos: [-2.26, DECK_Y + dy, -2.735] });
  }
  balusterM.push(
    makeMat([-2.26, DECK_Y + 0.48, -3.21]),
    makeMat([-1.68, DECK_Y + 0.48, -3.21]),
    makeMat([-1.10, DECK_Y + 0.48, -3.21])
  );

  addInstanced(new THREE.BoxGeometry(0.95, 0.06, 0.28), MAT.timberLight, treadM, towerRoot, { outline: true });

  // Observation Deck & Railings
  addPart(new THREE.BoxGeometry(4.66, 0.22, 0.14), MAT.timberDark, towerRoot, { pos: [0, DECK_Y - 0.11, 2.26] });
  addPart(new THREE.BoxGeometry(4.66, 0.22, 0.14), MAT.timberDark, towerRoot, { pos: [0, DECK_Y - 0.11, -2.26] });
  addPart(new THREE.BoxGeometry(0.14, 0.22, 4.46), MAT.timberDark, towerRoot, { pos: [-2.26, DECK_Y - 0.11, 0] });
  addPart(new THREE.BoxGeometry(0.14, 0.22, 4.46), MAT.timberDark, towerRoot, { pos: [2.26, DECK_Y - 0.11, 0] });

  const plankM = [];
  for (let i = 0; i < 14; i++) plankM.push(makeMat([0, DECK_Y - 0.04, -2.08 + i * 0.32]));
  addInstanced(new THREE.BoxGeometry(4.46, 0.08, 0.29), MAT.timberMid, plankM, towerRoot);

  for (let i = 0; i < 4; i++) {
    const pLow = legAt(i, 6.25);
    const sx = Math.sign(pLow[0]);
    const sz = Math.sign(pLow[2]);
    addBeam(pLow, [sx * 2.20, DECK_Y - 0.16, pLow[2]], 0.14, 0.14, MAT.timberDark, towerRoot);
    addBeam(pLow, [pLow[0], DECK_Y - 0.16, sz * 2.20], 0.14, 0.14, MAT.timberDark, towerRoot);
  }

  for (const dy of [0.96, 0.50]) {
    addPart(new THREE.BoxGeometry(4.60, 0.08, 0.09), MAT.timberDark, towerRoot, { pos: [0, DECK_Y + dy, 2.26] });
    addPart(new THREE.BoxGeometry(0.09, 0.08, 4.60), MAT.timberDark, towerRoot, { pos: [2.26, DECK_Y + dy, 0] });
    addPart(new THREE.BoxGeometry(0.09, 0.08, 4.60), MAT.timberDark, towerRoot, { pos: [-2.26, DECK_Y + dy, 0] });
    addPart(new THREE.BoxGeometry(3.36, 0.08, 0.09), MAT.timberDark, towerRoot, { pos: [0.58, DECK_Y + dy, -2.26] });
  }

  const deckPosts = [
    [-2.26, 2.26], [2.26, 2.26], [2.26, -2.26], [-2.26, -2.26],
    [-1.10, -2.26], [0.02, -2.26], [1.14, -2.26],
    [-1.13, 2.26], [0.00, 2.26], [1.13, 2.26],
    [-2.26, -1.13], [-2.26, 0.00], [-2.26, 1.13],
    [2.26, -1.13], [2.26, 0.00], [2.26, 1.13]
  ];
  for (const [px, pz] of deckPosts) balusterM.push(makeMat([px, DECK_Y + 0.48, pz]));
  addInstanced(new THREE.BoxGeometry(0.09, 0.96, 0.09), MAT.timberDark, balusterM, towerRoot, { outline: true });

  // Square Cabin (2.80 x 2.80 m)
  addPart(new THREE.BoxGeometry(0.16, 1.00, 2.80), MAT.timberMid, towerRoot, { pos: [-1.40, DECK_Y + 0.50, 0] });
  addPart(new THREE.BoxGeometry(0.16, 0.35, 2.80), MAT.timberMid, towerRoot, { pos: [-1.40, DECK_Y + 2.075, 0] });
  addPart(new THREE.BoxGeometry(0.18, 0.90, 0.28), MAT.timberDark, towerRoot, { pos: [-1.40, DECK_Y + 1.45, -1.26] });
  addPart(new THREE.BoxGeometry(0.18, 0.90, 0.20), MAT.timberDark, towerRoot, { pos: [-1.40, DECK_Y + 1.45, 0.00] });
  addPart(new THREE.BoxGeometry(0.18, 0.90, 0.28), MAT.timberDark, towerRoot, { pos: [-1.40, DECK_Y + 1.45, 1.26] });

  addPart(new THREE.BoxGeometry(0.95, 1.00, 0.16), MAT.timberMid, towerRoot, { pos: [-0.925, DECK_Y + 0.50, -1.40] });
  addPart(new THREE.BoxGeometry(0.95, 1.00, 0.16), MAT.timberMid, towerRoot, { pos: [0.925, DECK_Y + 0.50, -1.40] });
  addPart(new THREE.BoxGeometry(2.80, 0.35, 0.16), MAT.timberMid, towerRoot, { pos: [0, DECK_Y + 2.075, -1.40] });
  addPart(new THREE.BoxGeometry(0.18, 0.90, 0.18), MAT.timberDark, towerRoot, { pos: [-0.54, DECK_Y + 1.45, -1.40] });
  addPart(new THREE.BoxGeometry(0.18, 0.90, 0.18), MAT.timberDark, towerRoot, { pos: [0.54, DECK_Y + 1.45, -1.40] });
  addPart(new THREE.BoxGeometry(0.24, 0.90, 0.18), MAT.timberDark, towerRoot, { pos: [-1.28, DECK_Y + 1.45, -1.40] });
  addPart(new THREE.BoxGeometry(0.24, 0.90, 0.18), MAT.timberDark, towerRoot, { pos: [1.28, DECK_Y + 1.45, -1.40] });

  addPart(new THREE.BoxGeometry(0.16, 1.00, 2.80), MAT.timberMid, cutawayGroup, { pos: [1.40, DECK_Y + 0.50, 0] });
  addPart(new THREE.BoxGeometry(0.16, 0.35, 2.80), MAT.timberMid, cutawayGroup, { pos: [1.40, DECK_Y + 2.075, 0] });
  addPart(new THREE.BoxGeometry(0.18, 0.90, 0.44), MAT.timberDark, cutawayGroup, { pos: [1.40, DECK_Y + 1.45, -1.18] });
  addPart(new THREE.BoxGeometry(0.18, 0.90, 0.44), MAT.timberDark, cutawayGroup, { pos: [1.40, DECK_Y + 1.45, 1.18] });

  addPart(new THREE.BoxGeometry(2.80, 1.00, 0.16), MAT.timberMid, cutawayGroup, { pos: [0, DECK_Y + 0.50, 1.40] });
  addPart(new THREE.BoxGeometry(2.80, 0.35, 0.16), MAT.timberMid, cutawayGroup, { pos: [0, DECK_Y + 2.075, 1.40] });
  addPart(new THREE.BoxGeometry(0.28, 0.90, 0.18), MAT.timberDark, cutawayGroup, { pos: [-1.26, DECK_Y + 1.45, 1.40] });
  addPart(new THREE.BoxGeometry(0.20, 0.90, 0.18), MAT.timberDark, cutawayGroup, { pos: [0.00, DECK_Y + 1.45, 1.40] });
  addPart(new THREE.BoxGeometry(0.28, 0.90, 0.18), MAT.timberDark, cutawayGroup, { pos: [1.26, DECK_Y + 1.45, 1.40] });

  // Two-Tiered Pyramidal Roof & Flag
  const lowerFrustumGeo = new THREE.CylinderGeometry(3.42 / Math.SQRT2, 4.80 / Math.SQRT2, 0.29, 4, 1, true);
  lowerFrustumGeo.rotateY(Math.PI / 4);
  addPart(lowerFrustumGeo, MAT.roofLower, cutawayGroup, { pos: [0, 9.995, 0] });

  addPart(new THREE.BoxGeometry(4.86, 0.11, 0.10), MAT.roofTrim, cutawayGroup, { pos: [0, 9.85, 2.40] });
  addPart(new THREE.BoxGeometry(4.86, 0.11, 0.10), MAT.roofTrim, cutawayGroup, { pos: [0, 9.85, -2.40] });
  addPart(new THREE.BoxGeometry(0.10, 0.11, 4.70), MAT.roofTrim, cutawayGroup, { pos: [-2.40, 9.85, 0] });
  addPart(new THREE.BoxGeometry(0.10, 0.11, 4.70), MAT.roofTrim, cutawayGroup, { pos: [2.40, 9.85, 0] });

  const upperCapGeo = new THREE.ConeGeometry(3.35 / Math.SQRT2, 0.97, 4);
  upperCapGeo.rotateY(Math.PI / 4);
  addPart(upperCapGeo, MAT.roofUpper, cutawayGroup, { pos: [0, 10.765, 0] });

  const roofApex = [0, 11.27, 0];
  for (const [cx, cz] of [[-2.42, -2.42], [2.42, -2.42], [2.42, 2.42], [-2.42, 2.42]]) {
    addBeam(roofApex, [cx, 9.85, cz], 0.11, 0.11, MAT.roofTrim, cutawayGroup);
  }

  addPart(new THREE.CylinderGeometry(0.035, 0.045, 0.76, 6), MAT.roofTrim, cutawayGroup, { pos: [0, 11.62, 0] });
  addPart(new THREE.OctahedronGeometry(0.055, 0), MAT.iron, cutawayGroup, { pos: [0, 11.98, 0] });

  const flagGeo = new THREE.PlaneGeometry(1.18, 0.50, 5, 2);
  flagGeo.translate(0.59, 0, 0);
  const fPos = flagGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    if (fPos.getX(i) > 1.00 && Math.abs(fPos.getY(i)) < 0.1) fPos.setX(i, fPos.getX(i) - 0.18);
  }
  const flagBasePos = new Float32Array(flagGeo.attributes.position.array);
  const flagMesh = addPart(flagGeo, MAT.flag, cutawayGroup, { pos: [0.03, 11.68, 0], outline: false });
  const flagOutline = new THREE.LineSegments(new THREE.EdgesGeometry(flagGeo, 10), outlineMat);
  flagMesh.add(flagOutline);
  allOutlines.push(flagOutline);

  const lanternLights = [];
  const lanternCores = [];
  function buildLantern(parent, pos, withLight = true) {
    const g = new THREE.Group();
    g.position.set(...pos);
    parent.add(g);
    addPart(new THREE.CylinderGeometry(0.015, 0.015, 0.18, 5), MAT.iron, g, { pos: [0, 0.19, 0], outline: false });
    addPart(new THREE.ConeGeometry(0.13, 0.10, 6), MAT.ironDark, g, { pos: [0, 0.08, 0] });
    addPart(new THREE.CylinderGeometry(0.10, 0.11, 0.05, 6), MAT.ironDark, g, { pos: [0, -0.14, 0] });
    const core = addPart(new THREE.CylinderGeometry(0.075, 0.07, 0.17, 6), MAT.amberGlow.clone(), g, { pos: [0, -0.03, 0], castShadow: false });
    lanternCores.push(core);
    if (withLight && enablePointLights) {
      const l = new THREE.PointLight('#FFAE2B', 3.4, 9.0, 1.6);
      l.position.set(0, -0.05, 0);
      g.add(l);
      lanternLights.push(l);
    }
    return g;
  }
  for (const [lx, lz] of [[-2.32, -2.32], [2.32, -2.32], [-2.32, 2.32], [2.32, 2.32]]) {
    buildLantern(cutawayGroup, [lx, 9.54, lz], lx > 0 && lz > 0);
  }

  // ============================================================================
  // 3. GROUND CAMP LAYOUT
  // ============================================================================
  const campGroup = new THREE.Group();
  worldRoot.add(campGroup);

  const fireGroup = new THREE.Group();
  fireGroup.position.set(-4.2, 0, 3.6);
  campGroup.add(fireGroup);

  const fireRockM = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    fireRockM.push(makeMat([-4.2 + Math.cos(a) * 0.50, 0.10, 3.6 + Math.sin(a) * 0.50], [rand(), rand(), rand()], [0.24, 0.18, 0.22]));
  }
  addInstanced(rubbleGeo, MAT.stone, fireRockM, campGroup, { outline: true });

  addPart(new THREE.CylinderGeometry(0.055, 0.065, 0.72, 5), MAT.timberDark, fireGroup, { pos: [0, 0.07, 0], rot: [0, 0.3, Math.PI / 2] });
  addPart(new THREE.CylinderGeometry(0.055, 0.065, 0.72, 5), MAT.timberDark, fireGroup, { pos: [0, 0.11, 0], rot: [0, -0.8, Math.PI / 2] });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    addBeam([Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62], [0, 1.24, 0], 0.04, 0.04, MAT.ironDark, fireGroup);
  }
  addPart(new THREE.SphereGeometry(0.19, 6, 5), MAT.ironDark, fireGroup, { pos: [0, 0.56, 0] });
  addPart(new THREE.CylinderGeometry(0.014, 0.014, 0.48, 4), MAT.iron, fireGroup, { pos: [0, 0.94, 0], outline: false });

  addPart(new THREE.CylinderGeometry(0.20, 0.22, 1.55, 7), MAT.timberMid, campGroup, { pos: [-5.35, 0.20, 3.4], rot: [Math.PI / 2, 0, 0.25] });
  addPart(new THREE.BoxGeometry(0.72, 0.50, 0.54), MAT.timberLight, campGroup, { pos: [-4.8, 0.25, 2.0], rot: [0, 0.3, 0] });
  addPart(new THREE.BoxGeometry(0.48, 0.40, 0.44), MAT.timberMid, campGroup, { pos: [-4.75, 0.70, 2.02], rot: [0, -0.2, 0] });

  const flames = [];
  for (let i = 0; i < 3; i++) {
    flames.push(addPart(new THREE.ConeGeometry(0.14 - i * 0.03, 0.40 - i * 0.06, 5), MAT.fireCore.clone(), fireGroup, {
      pos: [(i - 1) * 0.07, 0.22, (i % 2 - 0.5) * 0.06],
      castShadow: false,
      outline: false
    }));
  }
  let fireLight = null;
  if (enablePointLights) {
    fireLight = new THREE.PointLight('#FFAE2B', 4.0, 9.0, 1.6);
    fireLight.position.set(0, 0.48, 0);
    fireGroup.add(fireLight);
  }

  registerInteractable({
    id: 'campfire',
    label: 'Toggle Campfire',
    group: fireGroup,
    anchor: [-4.2, 0.5, 3.6],
    radius: 2.5
  });

  // Brass-and-Iron Tripod Watchscope
  const scopeGroup = new THREE.Group();
  scopeGroup.position.set(4.4, 0, 4.8);
  scopeGroup.rotation.y = 0.22;
  campGroup.add(scopeGroup);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.25;
    addBeam([Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36], [0, 1.24, 0], 0.04, 0.04, MAT.timberDark, scopeGroup);
  }
  addPart(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 6), MAT.ironDark, scopeGroup, { pos: [0, 1.26, 0] });
  addPart(new THREE.CylinderGeometry(0.07, 0.045, 0.72, 8), MAT.ironDark, scopeGroup, { pos: [0, 1.34, 0.06], rot: [Math.PI / 2 - 0.05, 0, 0] });
  addPart(new THREE.CylinderGeometry(0.076, 0.076, 0.12, 8), MAT.brass, scopeGroup, { pos: [0, 1.36, 0.38], rot: [Math.PI / 2 - 0.05, 0, 0] });
  addPart(new THREE.CylinderGeometry(0.042, 0.042, 0.10, 8), MAT.brass, scopeGroup, { pos: [0, 1.32, -0.32], rot: [Math.PI / 2 - 0.05, 0, 0] });

  registerInteractable({
    id: 'scope',
    label: 'Look Through Watchscope',
    group: scopeGroup,
    anchor: [4.4, 1.28, 4.8],
    radius: 2.3
  });

  // A-Frame Canvas Ground Tent
  const tentGroup = new THREE.Group();
  tentGroup.position.set(5.2, 0, 1.8);
  tentGroup.rotation.y = -0.26;
  campGroup.add(tentGroup);

  const tW = 0.82, tL = 1.12, tH = 1.38;
  addPart(new THREE.BoxGeometry(tW * 2.02, 0.04, tL * 2.02), MAT.tentTrim, tentGroup, { pos: [0, 0.02, 0] });
  const slopeLen = Math.hypot(tW, tH);
  const slopeAng = Math.atan2(tW, tH);
  addPart(new THREE.BoxGeometry(0.04, slopeLen, tL * 2.04), MAT.canvasLight, tentGroup, { pos: [-tW / 2, tH / 2, 0], rot: [0, 0, -slopeAng] });
  addPart(new THREE.BoxGeometry(0.04, slopeLen, tL * 2.04), MAT.canvasLight, tentGroup, { pos: [tW / 2, tH / 2, 0], rot: [0, 0, slopeAng] });

  const backTri = new THREE.BufferGeometry();
  backTri.setAttribute('position', new THREE.Float32BufferAttribute([-tW, 0.04, -tL, tW, 0.04, -tL, 0, tH, -tL], 3));
  backTri.computeVertexNormals();
  addPart(backTri, MAT.canvasMid, tentGroup, { outline: true });

  const leftFlap = new THREE.BufferGeometry();
  leftFlap.setAttribute('position', new THREE.Float32BufferAttribute([-tW, 0.04, tL, -0.46, 0.04, tL + 0.06, 0, tH, tL], 3));
  leftFlap.computeVertexNormals();
  addPart(leftFlap, MAT.canvasMid, tentGroup, { outline: true });

  const rightFlap = new THREE.BufferGeometry();
  rightFlap.setAttribute('position', new THREE.Float32BufferAttribute([tW, 0.04, tL, 0.46, 0.04, tL + 0.06, 0, tH, tL], 3));
  rightFlap.computeVertexNormals();
  addPart(rightFlap, MAT.canvasMid, tentGroup, { outline: true });

  addPart(new THREE.CylinderGeometry(0.03, 0.03, tL * 2.18, 6), MAT.timberDark, tentGroup, { pos: [0, tH + 0.01, 0], rot: [Math.PI / 2, 0, 0] });
  addPart(new THREE.CylinderGeometry(0.025, 0.03, tH + 0.08, 6), MAT.timberDark, tentGroup, { pos: [0, tH / 2 + 0.02, -tL - 0.03] });
  addPart(new THREE.CylinderGeometry(0.025, 0.03, tH + 0.08, 6), MAT.timberDark, tentGroup, { pos: [0, tH / 2 + 0.02, tL + 0.03] });

  addPart(new THREE.BoxGeometry(0.70, 0.07, 1.55), MAT.oliveMattress, tentGroup, { pos: [-0.20, 0.075, -0.10] });
  addPart(new THREE.CylinderGeometry(0.09, 0.09, 0.64, 7), MAT.blanketRed, tentGroup, { pos: [-0.20, 0.16, -0.70], rot: [0, 0, Math.PI / 2] });
  addPart(new THREE.BoxGeometry(0.38, 0.24, 0.44), MAT.timberMid, tentGroup, { pos: [0.32, 0.16, -0.35], rot: [0, -0.2, 0] });

  const stakeM = [];
  const guyPts = [];
  const stakeLocal = [[-1.25, -0.95], [-1.25, 0], [-1.25, 0.95], [1.25, -0.95], [1.25, 0], [1.25, 0.95]];
  for (const [sx, sz] of stakeLocal) {
    stakeM.push(makeMat([sx, 0.08, sz], [0, 0, sx < 0 ? 0.3 : -0.3]));
    guyPts.push(Math.sign(sx) * (tW * 0.85), 0.22, sz, sx, 0.14, sz);
  }
  addInstanced(new THREE.ConeGeometry(0.028, 0.18, 5), MAT.ironDark, stakeM, tentGroup, { castShadow: false });
  const guyGeo = new THREE.BufferGeometry();
  guyGeo.setAttribute('position', new THREE.Float32BufferAttribute(guyPts, 3));
  tentGroup.add(new THREE.LineSegments(guyGeo, new THREE.LineBasicMaterial({ color: '#4a3b30' })));

  registerInteractable({
    id: 'tent',
    label: 'Inspect Ground Tent',
    group: tentGroup,
    anchor: [5.0, 0.65, 2.5],
    radius: 2.3
  });

  // ============================================================================
  // 4. CABIN INTERIOR PROPS
  // ============================================================================
  const tableGroup = new THREE.Group();
  tableGroup.position.set(-0.84, DECK_Y, 0.20);
  towerRoot.add(tableGroup);
  addPart(new THREE.BoxGeometry(0.76, 0.07, 1.18), MAT.timberLight, tableGroup, { pos: [0, 0.78, 0] });
  for (const [lx, lz] of [[-0.31, -0.50], [0.31, -0.50], [-0.31, 0.50], [0.31, 0.50]]) {
    addPart(new THREE.BoxGeometry(0.08, 0.76, 0.08), MAT.timberDark, tableGroup, { pos: [lx, 0.38, lz] });
  }
  addPart(new THREE.BoxGeometry(0.50, 0.015, 0.62), MAT.canvasLight, tableGroup, { pos: [0.04, 0.825, 0.14], rot: [0, 0.08, 0] });
  addPart(new THREE.CylinderGeometry(0.065, 0.07, 0.025, 8), MAT.brass, tableGroup, { pos: [0.14, 0.84, 0.32] });
  addPart(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 7), MAT.timberLight, tableGroup, { pos: [0.58, 0.46, 0.14] });
  addPart(new THREE.CylinderGeometry(0.04, 0.05, 0.45, 5), MAT.timberDark, tableGroup, { pos: [0.58, 0.225, 0.14] });

  registerInteractable({
    id: 'table',
    label: 'Check Bearing Table',
    group: tableGroup,
    anchor: [-0.84, DECK_Y + 0.85, 0.20],
    radius: 1.9
  });

  const radioGroup = new THREE.Group();
  radioGroup.position.set(-0.92, DECK_Y + 0.82, -0.22);
  radioGroup.rotation.y = 0.26;
  towerRoot.add(radioGroup);
  addPart(new THREE.BoxGeometry(0.32, 0.22, 0.16), MAT.ironDark, radioGroup, { pos: [0, 0.11, 0] });
  addPart(new THREE.BoxGeometry(0.13, 0.11, 0.02), MAT.scrapSteel, radioGroup, { pos: [-0.06, 0.11, 0.085] });
  const radioDial = addPart(new THREE.BoxGeometry(0.08, 0.05, 0.02), MAT.amberGlow.clone(), radioGroup, { pos: [0.08, 0.14, 0.085], outline: false });
  addPart(new THREE.CylinderGeometry(0.008, 0.012, 0.48, 5), MAT.scrapSteel, radioGroup, { pos: [0.11, 0.44, -0.02], outline: false });

  registerInteractable({
    id: 'radio',
    label: 'Use Field Radio',
    group: radioGroup,
    anchor: [-0.92, DECK_Y + 0.95, -0.22],
    radius: 1.9
  });

  const boxGroup = new THREE.Group();
  boxGroup.position.set(-0.82, DECK_Y, -0.96);
  towerRoot.add(boxGroup);
  addPart(new THREE.BoxGeometry(0.66, 0.38, 0.44), MAT.timberDark, boxGroup, { pos: [0, 0.19, 0] });
  addPart(new THREE.BoxGeometry(0.08, 0.40, 0.46), MAT.iron, boxGroup, { pos: [-0.22, 0.19, 0], outline: false });
  addPart(new THREE.BoxGeometry(0.08, 0.40, 0.46), MAT.iron, boxGroup, { pos: [0.22, 0.19, 0], outline: false });
  addPart(new THREE.BoxGeometry(0.16, 0.11, 0.13), MAT.blanketRed, boxGroup, { pos: [-0.14, 0.27, 0], outline: false });
  addPart(new THREE.CylinderGeometry(0.032, 0.032, 0.18, 6), MAT.amberGlow, boxGroup, { pos: [0.09, 0.27, -0.04], rot: [0, 0, Math.PI / 2], outline: false });

  const boxLidPivot = new THREE.Group();
  boxLidPivot.position.set(0, 0.38, -0.22);
  boxGroup.add(boxLidPivot);
  addPart(new THREE.BoxGeometry(0.68, 0.09, 0.46), MAT.timberMid, boxLidPivot, { pos: [0, 0.045, 0.22] });
  addPart(new THREE.BoxGeometry(0.09, 0.10, 0.48), MAT.iron, boxLidPivot, { pos: [-0.22, 0.045, 0.22], outline: false });
  addPart(new THREE.BoxGeometry(0.09, 0.10, 0.48), MAT.iron, boxLidPivot, { pos: [0.22, 0.045, 0.22], outline: false });

  registerInteractable({
    id: 'storage',
    label: 'Open Storage Box',
    group: boxGroup,
    anchor: [-0.82, DECK_Y + 0.35, -0.96],
    radius: 1.9
  });

  const bedGroup = new THREE.Group();
  bedGroup.position.set(0.84, DECK_Y, 0.10);
  towerRoot.add(bedGroup);
  addPart(new THREE.BoxGeometry(0.82, 0.12, 1.76), MAT.timberDark, bedGroup, { pos: [0, 0.28, 0] });
  addPart(new THREE.BoxGeometry(0.84, 0.56, 0.08), MAT.timberMid, bedGroup, { pos: [0, 0.38, -0.86] });
  addPart(new THREE.BoxGeometry(0.84, 0.40, 0.08), MAT.timberMid, bedGroup, { pos: [0, 0.30, 0.86] });
  addPart(new THREE.BoxGeometry(0.74, 0.16, 1.62), MAT.oliveMattress, bedGroup, { pos: [0, 0.42, 0] });
  addPart(new THREE.BoxGeometry(0.76, 0.10, 0.90), MAT.blanketRed, bedGroup, { pos: [0, 0.48, 0.28] });
  addPart(new THREE.BoxGeometry(0.54, 0.12, 0.30), MAT.canvasLight, bedGroup, { pos: [0, 0.54, -0.58] });

  registerInteractable({
    id: 'bed',
    label: 'Rest (Toggle Day/Night)',
    group: bedGroup,
    anchor: [0.84, DECK_Y + 0.45, 0.10],
    radius: 2.0
  });

  const interiorLantern = buildLantern(towerRoot, [-1.02, DECK_Y + 1.64, -1.02], true);
  registerInteractable({
    id: 'lantern',
    label: 'Toggle Oil Lanterns',
    group: interiorLantern,
    anchor: [-1.02, DECK_Y + 1.50, -1.02],
    radius: 2.1
  });

  const firewoodM = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3 - row; col++) {
      firewoodM.push(makeMat([0.12 + col * 0.12 + row * 0.06, DECK_Y + 0.06 + row * 0.10, 1.02], [0, 0.1, Math.PI / 2]));
    }
  }
  addInstanced(new THREE.CylinderGeometry(0.055, 0.055, 0.44, 5), MAT.timberMid, firewoodM, towerRoot, { outline: true });
  addPart(new THREE.CylinderGeometry(0.16, 0.19, 0.32, 7), MAT.timberDark, towerRoot, { pos: [-0.36, DECK_Y + 0.16, 1.02] });
  addPart(new THREE.BoxGeometry(0.04, 0.24, 0.04), MAT.timberLight, towerRoot, { pos: [-0.33, DECK_Y + 0.42, 1.02], rot: [0, 0, -0.45] });
  addPart(new THREE.BoxGeometry(0.12, 0.08, 0.03), MAT.ironDark, towerRoot, { pos: [-0.39, DECK_Y + 0.34, 1.02], rot: [0, 0, -0.45] });

  return {
    root: worldRoot,
    deckY: DECK_Y,
    radius: 12.8,
    groups: {
      barrierGroup,
      gateSystem,
      towerRoot,
      cutawayGroup,
      campGroup,
      fireGroup,
      scopeGroup,
      tentGroup,
      tableGroup,
      radioGroup,
      boxGroup,
      bedGroup,
      interiorLantern
    },
    animated: {
      flagGeo,
      flagBasePos,
      leftGateLeaf,
      rightGateLeaf,
      boxLidPivot,
      flames,
      fireLight,
      lanternLights,
      lanternCores,
      radioDial
    },
    interactables,
    allOutlines,
    materials: MAT,
    outlineMat,
    resolveSurfaceY: resolveWatchpostSurfaceY,
    constants: WATCHPOST_CONSTANTS,
    stats: {
      totalTris: Math.round(totalTris),
      instancedMeshCount,
      totalInstances
    }
  };
}
