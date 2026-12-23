import * as THREE from 'three';

const flat = c => new THREE.MeshStandardMaterial({
  color: c,
  flatShading: true,
  roughness: 0.85,
  side: THREE.DoubleSide
});

/**
 * Builds and returns the Skitter pack-hunter 3D model and rig parts.
 */
export function createSkitter() {
  const materials = {
    body: flat('#2a2325'),
    dark: flat('#1f191b'),
    plate: flat('#4c4143'),
    claw: flat('#7d726e'),
    glow: new THREE.MeshBasicMaterial({ color: '#ff6a2b', side: THREE.DoubleSide })
  };

  let triangles = 0;

  function mesh(positions, mat, parent) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions.flat(), 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.castShadow = mat !== materials.glow;
    parent.add(m);
    triangles += positions.length / 3;
    return m;
  }

  // Joins rings of points into one faceted solid
  function loft(rings, mat, parent) {
    const p = [];
    const n = rings[0].length;
    for (let r = 0; r < rings.length - 1; r++) {
      for (let i = 0; i < n; i++) {
        const a = rings[r][i];
        const b = rings[r][(i + 1) % n];
        const c = rings[r + 1][(i + 1) % n];
        const d = rings[r + 1][i];
        p.push(a, b, c, a, c, d);
      }
    }
    for (const ring of [rings[0], rings[rings.length - 1]]) {
      for (let i = 1; i < n - 1; i++) p.push(ring[0], ring[i], ring[i + 1]);
    }
    return mesh(p, mat, parent);
  }

  const hex = (x, top, bot, w) => {
    const mid = (top + bot) / 2;
    return [
      [x, top, -w * 0.45],
      [x, top, w * 0.45],
      [x, mid, w],
      [x, bot, w * 0.4],
      [x, bot, -w * 0.4],
      [x, mid, -w]
    ];
  };

  const quad = (x, h, w, y = 0) => [
    [x, y + h, 0],
    [x, y, w],
    [x, y - h, 0],
    [x, y, -w]
  ];

  // Pyramid spike: base centre, half length, half width, tip
  function spike([x, y, z], l, w, tip, mat, parent) {
    const a = [x + l, y, z];
    const b = [x, y, z + w];
    const c = [x - l, y, z];
    const d = [x, y, z - w];
    mesh([a, b, tip, b, c, tip, c, d, tip, d, a, tip], mat, parent);
  }

  // Three-sided tapered point, used for toes and claws
  function claw([x, y, z], r, tip, mat, parent) {
    const a = [x, y + r, z];
    const b = [x, y - r * 0.6, z + r];
    const c = [x, y - r * 0.6, z - r];
    mesh([a, b, tip, b, c, tip, c, a, tip, a, c, b], mat, parent);
  }

  // Flat zigzag glow strip from [x,y,z,width] points
  function crack(pts, parent) {
    const p = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x, y, z, w] = pts[i];
      const [X, Y, Z, W] = pts[i + 1];
      p.push([x, y, z - w], [x, y, z + w], [X, Y, Z + W], [x, y, z - w], [X, Y, Z + W], [X, Y, Z - W]);
    }
    mesh(p, materials.glow, parent);
  }

  const root = new THREE.Group();
  root.name = 'Skitter';
  const tilt = new THREE.Group();
  const body = new THREE.Group();
  root.add(tilt);
  tilt.position.y = 0.4;
  body.position.y = -0.4;
  tilt.add(body);

  const torso = new THREE.Group();
  body.add(torso);

  // Torso: lengthened predatory silhouette
  const ST = [
    [-0.46, 0.56, 0.44, 0.08],
    [-0.28, 0.63, 0.39, 0.13],
    [-0.05, 0.68, 0.37, 0.16],
    [0.16, 0.74, 0.31, 0.21],
    [0.35, 0.63, 0.34, 0.14]
  ];
  loft(ST.map(a => hex(...a)), materials.body, torso);

  function flank(x, u, s) {
    let i = 0;
    while (i < ST.length - 2 && x > ST[i + 1][0]) i++;
    const k = (x - ST[i][0]) / (ST[i + 1][0] - ST[i][0]);
    const [, top, bot, w] = ST[i].map((a, j) => a + (ST[i + 1][j] - a) * k);
    return [x, top + u * ((top + bot) / 2 - top) + 0.006, s * (w * (0.45 + 0.55 * u) + 0.008)];
  }

  function flankCrack(pts, s) {
    const p = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x, u, w] = pts[i];
      const [X, U, W] = pts[i + 1];
      const a = flank(x, u - w * 1.1, s);
      const b = flank(x, u + w * 1.1, s);
      const c = flank(X, U + W * 1.1, s);
      const d = flank(X, U - W * 1.1, s);
      p.push(a, b, c, a, c, d);
    }
    mesh(p, materials.glow, torso);
  }

  // Broad swept-back dorsal armor shards & flank cracks
  for (const s of [-1, 1]) {
    spike([0.21, 0.69, s * 0.07], 0.13, 0.055, [-0.02, 0.92, s * 0.09], materials.plate, torso);
    spike([0.03, 0.67, s * 0.06], 0.12, 0.048, [-0.18, 0.85, s * 0.07], materials.plate, torso);
    spike([-0.14, 0.64, s * 0.06], 0.11, 0.044, [-0.32, 0.78, s * 0.06], materials.plate, torso);
    spike([-0.29, 0.60, s * 0.07], 0.10, 0.040, [-0.46, 0.72, s * 0.08], materials.plate, torso);
    spike([-0.40, 0.57, s * 0.07], 0.08, 0.034, [-0.53, 0.67, s * 0.07], materials.plate, torso);
    spike([0.25, 0.61, s * 0.13], 0.09, 0.042, [0.07, 0.73, s * 0.22], materials.plate, torso);

    flankCrack([[0.21, 0.16, 0.02], [0.15, 0.44, 0.06], [0.08, 0.68, 0.025]], s);
    flankCrack([[0.15, 0.44, 0.045], [0.12, 0.76, 0.028], [0.08, 0.95, 0.01]], s);
    flankCrack([[0.01, 0.22, 0.02], [-0.05, 0.52, 0.05], [-0.11, 0.80, 0.018]], s);
    flankCrack([[-0.17, 0.18, 0.02], [-0.23, 0.48, 0.05], [-0.28, 0.78, 0.015]], s);
    flankCrack([[-0.31, 0.24, 0.018], [-0.37, 0.54, 0.04], [-0.41, 0.82, 0.01]], s);
  }

  // Spine glow crack
  crack([
    [0.31, 0.658, 0, 0.005],
    [0.23, 0.718, 0.018, 0.022],
    [0.16, 0.748, -0.014, 0.030],
    [0.07, 0.714, 0.020, 0.022],
    [-0.04, 0.688, -0.014, 0.024],
    [-0.16, 0.652, 0.018, 0.020],
    [-0.29, 0.622, -0.012, 0.018],
    [-0.42, 0.576, 0, 0.005]
  ], torso);

  const heat = [
    [0.14, 0.82, 0],
    [-0.18, 0.74, 0],
    [0.12, 0.55, 0.32],
    [0.12, 0.55, -0.32]
  ].map(p => {
    const l = new THREE.PointLight('#ff6a2b', 0.18, 0.7);
    l.position.set(...p);
    torso.add(l);
    return l;
  });

  // Tapered tail
  const tail = new THREE.Group();
  tail.position.set(-0.44, 0.52, 0);
  body.add(tail);
  loft([quad(0, 0.082, 0.078), quad(-0.24, 0.048, 0.044, 0.022), quad(-0.46, 0.01, 0.01, 0.01)], materials.body, tail);
  spike([-0.14, 0.055, 0], 0.065, 0.026, [-0.27, 0.145, 0], materials.plate, tail);
  spike([-0.31, 0.035, 0], 0.055, 0.020, [-0.43, 0.105, 0], materials.plate, tail);

  // Neck and wedge head
  const neck = new THREE.Group();
  neck.position.set(0.32, 0.53, 0);
  body.add(neck);
  loft([hex(0, 0.10, -0.13, 0.13), hex(0.11, 0.06, -0.08, 0.105)], materials.body, neck);
  spike([0.04, 0.07, 0], 0.055, 0.028, [-0.06, 0.19, 0], materials.plate, neck);

  const head = new THREE.Group();
  head.position.set(0.10, -0.015, 0);
  neck.add(head);
  loft([hex(-0.02, 0.085, -0.048, 0.118), hex(0.09, 0.062, -0.045, 0.092), hex(0.20, -0.006, -0.046, 0.032)], materials.body, head);
  for (const s of [-1, 1]) {
    spike([0.02, 0.058, s * 0.055], 0.048, 0.024, [-0.09, 0.14, s * 0.10], materials.plate, head);
    mesh([[0.065, 0.044, s * 0.082], [0.125, 0.024, s * 0.070], [0.080, 0.022, s * 0.088]], materials.glow, head);
  }

  const jaw = new THREE.Group();
  jaw.position.set(0.02, -0.042, 0);
  head.add(jaw);
  loft([quad(0, 0.036, 0.078), quad(0.17, 0.012, 0.022, -0.010)], materials.dark, jaw);
  for (const s of [-1, 1]) {
    spike([0.135, 0.004, s * 0.022], 0.011, 0.007, [0.135, 0.034, s * 0.024], materials.claw, jaw);
  }

  // Legs: three segments each for two-bone IK
  function bone(r0, r1, len, mat) {
    const g = new THREE.Group();
    body.add(g);
    loft([quad(0, r0, r0 * 0.8), quad(len, r1, r1)], mat, g);
    g.userData.len = len;
    return g;
  }

  const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

  function makeLeg(front, s) {
    const H = front ? [0.22, 0.53] : [-0.32, 0.52];
    const K = front ? [0.13, 0.30] : [-0.19, 0.32];
    const A = front ? [0.32, 0.10] : [-0.44, 0.16];
    const F = front ? [0.40, 0.056] : [-0.39, 0.056];
    const L = { front, s, H, A, F, l1: dist(H, K), l2: dist(K, A) };
    L.upper = bone(front ? 0.108 : 0.132, 0.052, L.l1, materials.body);
    L.mid = bone(0.064, 0.035, L.l2, materials.dark);
    L.low = bone(0.042, 0.033, dist(A, F), materials.body);
    L.foot = new THREE.Group();
    L.foot.scale.setScalar(1.32);
    body.add(L.foot);
    for (const z of [-1, 0, 1]) {
      claw([-0.015, 0.004, z * 0.014], 0.024, [0.105, -0.020, z * 0.058], materials.body, L.foot);
      claw([0.082, -0.012, z * 0.045], 0.011, [0.140, -0.045, z * 0.072], materials.claw, L.foot);
    }
    return L;
  }

  const legs = [makeLeg(true, 1), makeLeg(true, -1), makeLeg(false, 1), makeLeg(false, -1)];

  return {
    root,
    parts: { tilt, body, torso, tail, neck, head, jaw, legs, heat },
    materials,
    triangleCount: Math.round(triangles)
  };
}
