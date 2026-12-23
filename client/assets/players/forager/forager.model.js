import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const SHARED_GRAD = (() => {
  const g = new THREE.DataTexture(new Uint8Array([150, 205, 255]), 3, 1, THREE.RedFormat);
  g.needsUpdate = true;
  return g;
})();
const SHARED_LINE_MAT = new THREE.MeshBasicMaterial({ color: 0x17130f, side: THREE.BackSide });

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { sin, cos, PI, min } = Math;

const box = (w, h, d, r = 0.3) => new RoundedBoxGeometry(w, h, d, 3, min(w, h, d) * r);
const cyl = (rt, rb, h, s = 20, open = false) => new THREE.CylinderGeometry(rt, rb, h, s, 1, open);
const strip = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), 24, r, 8);

function loft(rings, N = 24) {
  rings = [...rings].sort((a, b) => a[0] - b[0]);
  const v = [];
  const f = [];
  const R = rings.length;
  for (const [y, rx, rz = rx, z = 0] of rings) {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * PI * 2;
      v.push(sin(a) * rx, y, cos(a) * rz + z);
    }
  }
  for (let j = 0; j < R - 1; j++) {
    for (let i = 0; i < N; i++) {
      const a = j * N + i;
      const b = j * N + ((i + 1) % N);
      f.push(a, b, a + N, b, b + N, a + N);
    }
  }
  v.push(0, rings[0][0], rings[0][3] || 0, 0, rings[R - 1][0], rings[R - 1][3] || 0);
  for (let i = 0; i < N; i++) {
    const k = (i + 1) % N;
    f.push(R * N, k, i, R * N + 1, (R - 1) * N + i, (R - 1) * N + k);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setIndex(f);
  g.computeVertexNormals();
  return g;
}

function node(name, parent, x = 0, y = 0, z = 0, Type = THREE.Bone) {
  const b = new Type();
  b.name = name;
  b.position.set(x, y, z);
  parent.add(b);
  return b;
}

/**
 * Builds and returns the Forager Warden 3D model, rig, and held tools.
 */
export function createForager() {
  const ROLE_COLOR = 0x5FA85A;
  const JACKET = 0x5b6340;
  const DARK = 0x4a5234;
  const TROUSER = 0x35322c;
  const BOOT = 0x4a3426;
  const SKIN = 0xbd8560;
  const GLOVE = 0x2a2724;
  const PACK = 0x2e2e29;
  const METAL = 0x25272a;
  const WOOD = 0x8a5a33;
  const HAIR = 0x3a261a;

  const mats = {};
  const lines = [];
  const body = [];
  const grad = SHARED_GRAD;
  const lineMat = SHARED_LINE_MAT;
  const mat = c => (mats[c] ??= new THREE.MeshToonMaterial({ color: c, gradientMap: grad }));

  function add(parent, geo, color, x = 0, y = 0, z = 0, group = 'body') {
    const m = new THREE.Mesh(geo, mat(color));
    m.position.set(x, y, z);
    parent.add(m);
    const hull = geo.clone();
    const p = hull.attributes.position;
    const n = hull.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      p.setXYZ(i, p.getX(i) + n.getX(i) * 0.0055, p.getY(i) + n.getY(i) * 0.0055, p.getZ(i) + n.getZ(i) * 0.0055);
    }
    const l = new THREE.Mesh(hull, lineMat);
    m.add(l);
    lines.push(l);
    m.userData.group = group;
    body.push(m);
    return m;
  }

  const warden = new THREE.Group();
  warden.name = 'Forager';
  const hips = node('hips', warden, 0, 0.95, 0);
  const spine = node('spine', hips, 0, 0.08, 0);
  const head = node('head', spine, 0, 0.49, 0);
  const arms = {};
  const legs = {};

  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const sh = node('shoulder' + k, spine, 0.23 * s, 0.38, 0);
    const el = node('elbow' + k, sh, 0, -0.29, 0);
    add(sh, loft([[0.055, 0.035], [0.03, 0.075], [-0.05, 0.083], [-0.16, 0.07], [-0.25, 0.064], [-0.31, 0.062]]), JACKET, 0, 0, 0, 'arm');
    add(el, loft([[0.02, 0.063], [-0.05, 0.071], [-0.13, 0.062], [-0.2, 0.049]]), JACKET, 0, 0, 0, 'arm');
    add(el, cyl(0.054, 0.054, 0.035), DARK, 0, -0.205, 0, 'arm');
    add(el, cyl(0.049, 0.045, 0.05), GLOVE, 0, -0.235, 0, 'arm');
    add(el, box(0.062, 0.095, 0.092, 0.45), GLOVE, 0, -0.29, 0, 'arm');
    for (let i = 0; i < 4; i++) {
      add(el, new THREE.CapsuleGeometry(0.0115, 0.042, 3, 8), GLOVE, -0.008 * s, -0.352, 0.034 - i * 0.023, 'arm').rotation.z = -0.25 * s;
    }
    add(el, new THREE.CapsuleGeometry(0.015, 0.038, 3, 8), GLOVE, -0.022 * s, -0.305, 0.058, 'arm').rotation.x = -0.5;
    arms[k] = { s, sh, el };

    const th = node('thigh' + k, hips, 0.105 * s, 0, 0);
    const kn = node('knee' + k, th, 0, -0.44, 0);
    add(th, loft([[0.04, 0.085], [-0.08, 0.103, 0.105], [-0.2, 0.092], [-0.36, 0.078], [-0.46, 0.072]]), TROUSER);
    add(th, box(0.04, 0.15, 0.11), TROUSER, 0.09 * s, -0.25, 0);
    add(th, box(0.048, 0.04, 0.118), GLOVE, 0.092 * s, -0.17, 0);
    add(kn, loft([[0.02, 0.072], [-0.07, 0.08], [-0.15, 0.072], [-0.19, 0.083], [-0.225, 0.064]]), TROUSER);
    add(kn, loft([[-0.2, 0.07], [-0.23, 0.072], [-0.33, 0.062], [-0.42, 0.058], [-0.47, 0.066]]), BOOT);
    add(kn, box(0.132, 0.09, 0.235, 0.48), BOOT, 0, -0.453, 0.048);
    add(kn, box(0.146, 0.036, 0.255, 0.4), 0x2c2018, 0, -0.492, 0.048);
    for (let i = 0; i < 4; i++) {
      add(kn, box(0.075, 0.009, 0.012), 0x1d1510, 0, -0.27 - i * 0.045, 0.069 - i * 0.003).rotation.z = i % 2 ? 0.3 : -0.3;
    }
    legs[k] = { th, kn };
  }

  add(hips, loft([[-0.11, 0.09, 0.08], [-0.06, 0.165, 0.115], [0.07, 0.165, 0.112]]), TROUSER);
  add(hips, loft([[0.055, 0.174, 0.122], [0.115, 0.172, 0.12]]), 0x33261b);
  add(hips, box(0.07, 0.052, 0.02), 0xa08a58, 0, 0.085, 0.123);
  for (const x of [-0.12, 0.11]) add(hips, box(0.065, 0.08, 0.04), BOOT, x, 0.06, 0.12);

  add(spine, loft([[0, 0.172, 0.116], [0.07, 0.165, 0.11], [0.17, 0.183, 0.122], [0.29, 0.218, 0.136], [0.37, 0.23, 0.128], [0.43, 0.19, 0.105], [0.475, 0.085, 0.078]]), JACKET);
  add(spine, box(0.016, 0.39, 0.014), DARK, 0, 0.23, 0.133);
  for (const s of [-1, 1]) {
    add(spine, box(0.105, 0.095, 0.028), JACKET, 0.092 * s, 0.27, 0.128).rotation.y = 0.2 * s;
    add(spine, box(0.115, 0.032, 0.038), DARK, 0.092 * s, 0.323, 0.13).rotation.y = 0.2 * s;
    add(spine, box(0.095, 0.08, 0.03), JACKET, 0.085 * s, 0.075, 0.109).rotation.y = 0.25 * s;
    add(spine, box(0.105, 0.026, 0.038), DARK, 0.085 * s, 0.12, 0.111).rotation.y = 0.25 * s;
    add(spine, box(0.075, 0.085, 0.018), DARK, 0.052 * s, 0.45, 0.098).rotation.set(-0.35, 0.3 * s, 0.65 * s);
    add(spine, strip([[0.11 * s, 0.42, -0.15], [0.14 * s, 0.485, -0.02], [0.14 * s, 0.4, 0.115], [0.15 * s, 0.27, 0.138], [0.17 * s, 0.15, 0.1], [0.14 * s, 0.08, -0.1]], 0.019), PACK);
  }
  add(spine, loft([[0.44, 0.082, 0.078], [0.5, 0.068, 0.066]]), JACKET);

  add(spine, box(0.33, 0.4, 0.16, 0.3), PACK, 0, 0.24, -0.21);
  add(spine, box(0.34, 0.12, 0.175, 0.35), 0x383830, 0, 0.4, -0.212);
  add(spine, box(0.25, 0.17, 0.06, 0.35), PACK, 0, 0.16, -0.3);
  for (const s of [-1, 1]) add(spine, box(0.018, 0.4, 0.012), METAL, 0.085 * s, 0.25, -0.3);
  add(spine, box(0.065, 0.12, 0.048), METAL, 0.15, 0.34, 0.158);
  add(spine, box(0.04, 0.03, 0.012), 0x555a5c, 0.15, 0.37, 0.186);
  add(spine, cyl(0.007, 0.009, 0.17, 8), METAL, 0.168, 0.48, 0.158);

  add(arms.L.sh, cyl(0.089, 0.083, 0.08, 24, true), ROLE_COLOR, 0, -0.13, 0, 'arm');
  add(arms.R.sh, new THREE.CylinderGeometry(0.089, 0.083, 0.08, 16, 1, true, PI * 0.75, PI * 0.65), ROLE_COLOR, 0, -0.13, 0, 'arm');

  add(head, cyl(0.048, 0.056, 0.09), SKIN, 0, 0.01, 0);
  add(head, loft([[0.015, 0.035, 0.035, 0.035], [0.04, 0.066, 0.068, 0.018], [0.085, 0.084, 0.088, 0.006], [0.14, 0.09, 0.095], [0.185, 0.078, 0.085], [0.21, 0.04, 0.045]]), SKIN);
  add(head, new THREE.ConeGeometry(0.017, 0.05, 8), SKIN, 0, 0.092, 0.096);
  add(head, loft([[0.07, 0.07, 0.05, -0.045], [0.11, 0.095, 0.085, -0.022], [0.17, 0.096, 0.092, -0.018], [0.205, 0.06, 0.065, -0.01]]), HAIR);
  for (const s of [-1, 1]) {
    add(head, new THREE.SphereGeometry(0.024, 12, 10), SKIN, 0.09 * s, 0.09, -0.005).scale.x = 0.5;
    add(head, box(0.012, 0.07, 0.028), HAIR, 0.088 * s, 0.12, 0.035);
  }

  // Forager-specific gear: Cowl Hood + Herb Pouches
  const N = 20;
  const hv = [];
  const hf = [];
  const rings = [
    [-0.035, 0.122, 0.118, -0.010, 0.45],
    [0.025, 0.130, 0.128, -0.012, 0.58],
    [0.095, 0.136, 0.138, -0.010, 0.68],
    [0.165, 0.134, 0.142, -0.008, 0.68],
    [0.225, 0.118, 0.134, -0.005, 0.56],
    [0.268, 0.088, 0.112, -0.002, 0.38],
    [0.295, 0.048, 0.075, 0.005, 0.18]
  ];
  for (let j = 0; j < rings.length; j++) {
    const [y, rx, rz, zo, gap] = rings[j];
    const a0 = gap;
    const a1 = PI * 2 - gap;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const a = a0 + (a1 - a0) * t;
      const peak = j >= 5 ? sin(t * PI) * 0.016 : 0;
      const x = sin(a) * rx;
      const z = cos(a) * rz + zo + (j >= 4 && Math.abs(x) < 0.06 ? 0.025 : 0);
      hv.push(x, y + peak, z);
    }
  }
  const stride = N + 1;
  for (let j = 0; j < rings.length - 1; j++) {
    for (let i = 0; i < N; i++) {
      const a = j * stride + i;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      hf.push(a, b, c, b, d, c);
    }
  }
  const topCenter = hv.length / 3;
  hv.push(0, 0.308, -0.012);
  const lastRow = (rings.length - 1) * stride;
  for (let i = 0; i < N; i++) hf.push(lastRow + i, lastRow + i + 1, topCenter);
  const hoodGeo = new THREE.BufferGeometry();
  hoodGeo.setAttribute('position', new THREE.Float32BufferAttribute(hv, 3));
  hoodGeo.setIndex(hf);
  hoodGeo.computeVertexNormals();
  const hoodMesh = add(head, hoodGeo, JACKET, 0, 0, 0);
  hoodMesh.material = hoodMesh.material.clone();
  hoodMesh.material.side = THREE.DoubleSide;
  add(head, loft([[-0.04, 0.132, 0.128, -0.015], [-0.01, 0.126, 0.122, -0.012], [0.02, 0.118, 0.114, -0.008]]), DARK);
  const rimPts = [
    [-0.055, -0.02, 0.072], [-0.102, 0.05, 0.088], [-0.116, 0.135, 0.098],
    [-0.098, 0.215, 0.104], [-0.048, 0.272, 0.106], [0, 0.296, 0.108],
    [0.048, 0.272, 0.106], [0.098, 0.215, 0.104], [0.116, 0.135, 0.098],
    [0.102, 0.05, 0.088], [0.055, -0.02, 0.072]
  ];
  add(head, strip(rimPts, 0.019), JACKET);

  const POUCH = 0x7c744c;
  const POUCH_DARK = 0x5d5738;
  const STRAP = 0x6e5032;
  const LEAF = 0xb8d458;
  const LEAF_DARK = 0x88b042;
  add(hips, strip([[-0.165, 0.05, 0.09], [-0.05, 0.02, 0.138], [0.10, -0.02, 0.145], [0.20, -0.03, 0.055], [0.145, -0.02, -0.125], [0, 0.01, -0.145]], 0.018), STRAP);
  const makePouch = (px, py, pz, ry, rz, scale = 1) => {
    const g = node('herbPouch', hips, px, py, pz, THREE.Group);
    g.rotation.set(0, ry, rz);
    g.scale.setScalar(scale);
    add(g, box(0.185, 0.21, 0.09, 0.32), POUCH, 0, 0, 0);
    add(g, box(0.19, 0.096, 0.098, 0.35), POUCH_DARK, 0, 0.066, 0.008).rotation.x = 0.08;
    const leaf = (lx, ly, lz, lrz, sx, sy, col) => {
      const l = add(g, new THREE.SphereGeometry(0.028, 10, 8), col, lx, ly, lz);
      l.scale.set(sx, sy, 0.28);
      l.rotation.z = lrz;
    };
    leaf(0, -0.012, 0.052, 0, 0.64, 1.68, LEAF);
    leaf(-0.028, -0.032, 0.05, 0.65, 0.56, 1.28, LEAF_DARK);
    leaf(0.028, -0.032, 0.05, -0.65, 0.56, 1.28, LEAF_DARK);
  };
  makePouch(0.135, -0.095, 0.13, 0.42, -0.06, 1.18);
  makePouch(0.095, -0.09, -0.145, PI - 0.32, 0.04, 1.12);

  // Tools
  const item = name => node(name, spine, 0, 0, 0, THREE.Group);
  const rifle = item('rifle');
  const axe = item('axe');
  const hose = item('hose');
  const crate = item('crate');

  add(rifle, box(0.065, 0.09, 0.34), METAL, 0, 0.02, 0.08, 'item');
  add(rifle, box(0.055, 0.1, 0.18), WOOD, 0, -0.005, -0.17, 'item');
  add(rifle, box(0.07, 0.065, 0.17), WOOD, 0, 0.015, 0.31, 'item');
  add(rifle, cyl(0.015, 0.015, 0.24), METAL, 0, 0.035, 0.5, 'item').rotation.x = PI / 2;
  add(rifle, box(0.035, 0.09, 0.045), METAL, 0, -0.055, -0.01, 'item');
  add(rifle, box(0.025, 0.035, 0.08), METAL, 0, 0.085, 0.05, 'item');
  const mag = node('mag', rifle, 0, -0.085, 0.11, THREE.Group);
  add(mag, box(0.04, 0.13, 0.065), PACK, 0, 0, 0, 'item');
  const flash = node('flash', rifle, 0, 0.035, 0.68, THREE.Group);
  add(flash, new THREE.ConeGeometry(0.06, 0.14, 6), 0xffb31a, 0, 0, 0, 'item').rotation.x = PI / 2;

  add(axe, cyl(0.02, 0.023, 0.62), WOOD, 0, 0, 0.2, 'item').rotation.x = PI / 2;
  add(axe, box(0.04, 0.17, 0.09), METAL, 0, -0.06, 0.48, 'item');

  add(hose, cyl(0.035, 0.045, 0.34, 8), 0xc9a23a, 0, 0.02, 0.12, 'item').rotation.x = PI / 2;
  const hoseTube = new THREE.CatmullRomCurve3([V(0, 0.01, -0.05), V(-0.2, -0.2, -0.15), V(-0.3, -0.7, -0.1), V(-0.3, -1.05, -0.5)]);
  add(hose, new THREE.TubeGeometry(hoseTube, 12, 0.03, 6), 0x4a4a45, 0, 0, 0, 'item');
  const water = add(hose, new THREE.ConeGeometry(0.14, 0.8, 8, 1, true), 0x7cc4f2, 0, 0.02, 0.69, 'item');
  water.name = 'water';
  water.rotation.x = -PI / 2;
  water.children[0].visible = false;
  water.material.transparent = true;
  water.material.opacity = 0.5;
  water.material.side = THREE.DoubleSide;

  add(crate, box(0.4, 0.28, 0.28), WOOD, 0, 0, 0, 'item');
  add(crate, box(0.41, 0.05, 0.29), BOOT, 0, 0, 0, 'item');

  const triangleCount = body
    .filter(m => m.userData.group !== 'item')
    .reduce((s, m) => s + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0);

  return {
    root: warden,
    rig: { hips, spine, head, arms, legs, tools: { rifle, mag, flash, axe, hose, crate, water } },
    materials: mats,
    lines,
    body,
    triangleCount
  };
}
