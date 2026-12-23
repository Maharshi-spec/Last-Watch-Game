import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const flat = c => new THREE.MeshStandardMaterial({
  color: c,
  flatShading: true,
  roughness: 0.85,
  side: THREE.DoubleSide
});

const group = (parent, x = 0, y = 0, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};

/**
 * Builds and returns the Ash King 9 m night-boss 3D model and rig parts.
 */
export function createAshKing() {
  const materials = {
    skin: flat('#352c2c'),
    dark: flat('#261f20'),
    stone: flat('#4a4040'),
    ash: flat('#776b67'),
    wood: flat('#40312d'),
    glow: new THREE.MeshBasicMaterial({ color: '#ff7a12', side: THREE.DoubleSide }),
    coreMat: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
  };

  let triangles = 0;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mix0 = (a, b, k) => a + (b - a) * k;

  function mesh(pts, mat, parent) {
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.castShadow = mat !== materials.glow;
    parent.add(m);
    triangles += pts.length / 3;
    return m;
  }

  function tube(path, radii, mat, parent, n = 6, jag = 0.14) {
    const rings = path.map((p, i) => {
      const d = path[Math.min(i + 1, path.length - 1)].clone().sub(path[Math.max(i - 1, 0)]).normalize();
      const a = Math.abs(d.z) > 0.9 ? V(1, 0, 0) : V(0, 0, 1);
      const u = a.clone().addScaledVector(d, -a.dot(d)).normalize();
      const w = d.clone().cross(u);
      return Array.from({ length: n }, (_, k) => {
        const q = (k / n) * Math.PI * 2;
        const r = radii[i] * (1 + (rnd() - 0.5) * jag * 2);
        return p.clone().addScaledVector(u, Math.cos(q) * r).addScaledVector(w, Math.sin(q) * r);
      });
    });
    const out = [];
    for (let i = 0; i < rings.length - 1; i++) {
      for (let k = 0; k < n; k++) {
        const j = (k + 1) % n;
        out.push(rings[i][k], rings[i][j], rings[i + 1][j], rings[i][k], rings[i + 1][j], rings[i + 1][k]);
      }
    }
    for (const e of [0, rings.length - 1]) {
      for (let k = 0; k < n; k++) out.push(path[e], rings[e][k], rings[e][(k + 1) % n]);
    }
    return mesh(out, mat, parent);
  }

  function crack(parent, pts) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x, y, z, w] = pts[i];
      const [X, Y, Z, W] = pts[i + 1];
      out.push(V(x, y - w, z), V(x, y + w, z), V(X, Y + W, Z), V(x, y - w, z), V(X, Y + W, Z), V(X, Y - W, Z));
    }
    mesh(out, materials.glow, parent);
  }

  function hide(parent, pos, n, t, len, wid, mat) {
    const nn = n.clone().normalize();
    const tt = t.clone().addScaledVector(nn, -t.dot(nn)).normalize();
    const b = nn.clone().cross(tt);
    const P = (l, w, h) => pos.clone().addScaledVector(tt, l * len).addScaledVector(b, w * wid).addScaledVector(nn, h * wid);
    const ring = [P(-0.55, 0, -0.05), P(-0.15, 0.6, -0.08), P(0.9, 0, 0.32), P(-0.15, -0.6, -0.08)];
    const top = P(0, 0, 0.36);
    const under = P(0, 0, -0.25);
    const out = [];
    ring.forEach((a, i) => {
      const c = ring[(i + 1) % 4];
      out.push(a, c, top, c, a, under);
    });
    mesh(out, mat, parent);
  }

  const king = new THREE.Group();
  king.name = 'AshKing';
  const LIFT = 0;
  const body = group(king, 0, LIFT, 0);

  // Spine and hump
  tube(
    [V(-3.8, 4.9, 0), V(-2.7, 5.2, 0), V(-1.2, 5.6, 0), V(0.8, 6.1, 0), V(2.9, 6.6, 0), V(4.3, 6.4, 0), V(5.5, 6.2, 0), V(6.7, 5.75, 0)],
    [0.35, 1.25, 1.45, 1.75, 1.75, 1.1, 0.72, 0.5],
    materials.skin,
    body,
    7,
    0.14
  );

  const spine = [
    [-3.8, 4.9, 0.35], [-2.7, 5.2, 1.25], [-1.2, 5.6, 1.45], [0.8, 6.1, 1.75],
    [2.9, 6.6, 1.75], [4.3, 6.4, 1.1], [5.5, 6.2, 0.72], [6.7, 5.75, 0.5]
  ];
  for (let row = 0, x = -3.1; x < 5.4; x += 0.86, row++) {
    let i = 0;
    while (i < spine.length - 2 && x > spine[i + 1][0]) i++;
    const k = (x - spine[i][0]) / (spine[i + 1][0] - spine[i][0]);
    const cy = mix0(spine[i][1], spine[i + 1][1], k);
    const r = mix0(spine[i][2], spine[i + 1][2], k);
    for (let j = -3; j <= 3; j++) {
      const a = j * 0.52 + (row % 2 ? 0.26 : 0);
      if (Math.abs(a) > 1.7 || (x > 2.0 && Math.abs(a) > 1.0)) continue;
      const n = V(0, Math.cos(a), Math.sin(a));
      hide(body, V(x, cy, 0).addScaledVector(n, r * 0.98), n, V(-1, 0.1, 0), r * 0.62, r * 0.55, (row + j) % 3 ? materials.dark : materials.stone);
    }
  }
  for (const [x, y, l] of [[2.8, 8.2, 1.5], [1.2, 7.9, 1.4], [-1.4, 6.9, 1.2]]) {
    hide(body, V(x, y, 0), V(0.1, 1, 0), V(-1, 0.45, 0), l, l * 0.7, materials.dark);
  }
  for (const s of [-1, 1]) {
    hide(body, V(-1.2, 6.2, s * 1.9), V(0, 0.35, s), V(-1, 0.75, 0), 1.6, 1.15, materials.ash);
    crack(body, [[0.9, 6.3, s * 2.05, 0.01], [0.2, 5.9, s * 2.15, 0.12], [-0.3, 6.0, s * 2.1, 0.06], [-0.9, 5.2, s * 1.9, 0.01]]);
    crack(body, [[-1.6, 6.0, s * 1.75, 0.01], [-2.1, 5.4, s * 1.72, 0.1], [-2.7, 4.9, s * 1.45, 0.01]]);
  }

  // Long tail
  const tail = group(king);
  const tp = [V(-3.4, 5.0, 0), V(-4.9, 4.3, 0), V(-6.1, 2.9, 0.1), V(-7.2, 1.4, 0.3), V(-8.5, 0.55, 0.5), V(-10, 0.35, 0.4), V(-11.4, 0.2, 0)];
  const tr = [1.0, 0.78, 0.62, 0.5, 0.36, 0.24, 0.04];
  tube(tp, tr, materials.skin, tail, 6, 0.12);
  for (let i = 1; i < 6; i++) {
    for (const u of [0, 0.5]) {
      const c = tp[i].clone().lerp(tp[i + 1], u);
      const r = tr[i] + (tr[i + 1] - tr[i]) * u;
      const t = tp[i + 1].clone().sub(tp[i]).normalize();
      const n = V(0, 1, 0).addScaledVector(t, -t.y);
      hide(tail, c.addScaledVector(n.normalize(), r * 0.9), n, t, r * 1.3, r, i % 2 ? materials.dark : materials.stone);
    }
  }

  // Glowing core inside close-fitting hinged ribcage
  const CX = 3.8;
  const CY = 4.85;
  const CR = V(0.92, 0.8, 0.96);
  const R = V(1.26, 1.12, 1.32);
  const coreGeo = new THREE.IcosahedronGeometry(1, 1).scale(CR.x, CR.y, CR.z);
  const col = [];
  const pos = coreGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const hot = Math.max(0, 1 - Math.hypot(pos.getX(i) - CR.x * 0.5, pos.getY(i) + CR.y * 0.25) / (CR.x * 1.1));
    const c = new THREE.Color('#ff6a00').lerp(new THREE.Color('#ffe27a'), Math.min(1, hot * 1.5));
    col.push(c.r, c.g, c.b);
  }
  coreGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const core = new THREE.Mesh(coreGeo, materials.coreMat);
  core.position.set(CX, CY, 0);
  body.add(core);
  triangles += pos.count / 3;

  const shell = new THREE.IcosahedronGeometry(1.03, 2).attributes.position;
  const cage = [];
  for (const s of [-1, 1]) {
    const g = group(body, CX, CY + R.y, 0);
    const faces = [];
    for (let i = 0; i < shell.count; i += 3) {
      const f = [0, 1, 2].map(k => V().fromBufferAttribute(shell, i + k));
      const x = (f[0].x + f[1].x + f[2].x) / 3;
      const y = (f[0].y + f[1].y + f[2].y) / 3;
      const z = (f[0].z + f[1].z + f[2].z) / 3;
      if (z * s <= 0 || (y < 0.48 && x > -0.62)) continue;
      faces.push(...f.map(v => v.multiply(R).add(V(0, -R.y, 0))));
    }
    mesh(faces, materials.skin, g);
    const on = (x, y) => V(x * R.x, y * R.y - R.y, s * R.z * Math.sqrt(Math.max(0.015, 1 - x * x - y * y)));
    const top = [];
    const bottom = [];
    for (const c of [-0.88, -0.53, -0.18, 0.17, 0.52, 0.87]) {
      const pts = [0.92, 0.48, 0, -0.48, -0.92].map(y => {
        const lim = Math.sqrt(1 - y * y);
        return on(THREE.MathUtils.clamp(c - 0.22 * y, -lim, lim) * 0.98, y);
      });
      tube(pts, [0.16, 0.17, 0.17, 0.16, 0.14], materials.stone, g, 5, 0.1);
      top.push(pts[0]);
      bottom.push(pts[4]);
    }
    const by = (a, b) => a.x - b.x;
    tube(top.sort(by), top.map(() => 0.21), materials.stone, g, 5, 0.08);
    tube(bottom.sort(by), bottom.map(() => 0.21), materials.stone, g, 5, 0.08);
    const front = [0.88, 0.45, 0, -0.45, -0.88].map(y => V(R.x * Math.sqrt(1 - y * y), y * R.y - R.y, s * 0.14));
    tube(front, [0.22, 0.24, 0.24, 0.22, 0.2], materials.stone, g, 5, 0.08);
    cage.push({ g, s });
  }
  tube([V(2.8, 4.9, 0), V(1.1, 4.65, 0), V(-0.7, 4.6, 0), V(-2.4, 4.6, 0)], [1.45, 1.2, 0.98, 0.8], materials.skin, body, 8, 0.08);

  const coreLight = new THREE.PointLight('#ff8a1a', 7, 5);
  coreLight.position.set(CX + 0.3, CY - 0.3, 0);
  body.add(coreLight);

  // Head, jaw, eyes, dead-branch antlers
  const neck = group(body, 6.0, 6.0, 0);
  const head = group(neck, 0.8, -0.25, 0);
  tube([V(-0.6, 0.05, 0), V(0, 0.22, 0), V(0.55, 0.05, 0), V(0.95, -0.35, 0), V(1.15, -0.72, 0)], [0.55, 0.74, 0.54, 0.34, 0.15], materials.dark, head, 6, 0.08);
  const jaw = group(head, 0, -0.42, 0);
  tube([V(0, 0, 0), V(0.45, -0.28, 0), V(0.85, -0.62, 0)], [0.4, 0.27, 0.11], materials.skin, jaw, 5, 0.08);
  for (const s of [-1, 1]) {
    mesh([V(0.3, 0.18, s * 0.71), V(0.72, -0.05, s * 0.6), V(0.36, -0.03, s * 0.7)], materials.glow, head);
    hide(head, V(0.4, 0.46, s * 0.45), V(0, 1, s * 0.6), V(-1, 0.3, s * 0.15), 0.7, 0.42, materials.stone);
    hide(head, V(0.8, -0.08, s * 0.4), V(0.2, 0.7, s), V(-1, 0.5, 0), 0.4, 0.24, materials.dark);
    hide(head, V(0.1, -0.35, s * 0.68), V(0, 0, s), V(-1, -0.15, 0), 0.85, 0.45, materials.dark);
    const a = (x, y, z) => V(x * 1.4, y * 1.3 - 0.15, z * s * 1.25);
    const branch = (p, r) => tube(p, r, materials.wood, head, 5, 0.3);
    branch([a(0, 0.45, 0.35), a(-0.15, 0.95, 0.75), a(0.25, 1.4, 1.05), a(-0.15, 1.95, 1.3), a(-0.8, 2.15, 1.55), a(-1.15, 2.75, 1.75), a(-1.9, 2.9, 1.9)], [0.4, 0.37, 0.3, 0.26, 0.2, 0.14, 0.02]);
    branch([a(0.25, 1.4, 1.05), a(0.95, 1.65, 1.35), a(1.15, 2.2, 1.55), a(1.75, 2.45, 1.6)], [0.24, 0.18, 0.11, 0.02]);
    branch([a(-0.15, 1.95, 1.3), a(0.25, 2.55, 1.55), a(0.05, 3.15, 1.7)], [0.2, 0.12, 0.02]);
    branch([a(-0.8, 2.15, 1.55), a(-1.5, 1.9, 1.8), a(-2.1, 2.1, 2.0)], [0.16, 0.1, 0.02]);
  }

  // Legs
  function segment(len, radii, s, plates, glowing) {
    const g = group(king);
    const ts = [0, 0.22, 0.5, 0.78, 1];
    tube(ts.map(t => V(t * len, 0, 0)), radii, materials.skin, g, 7, 0.1);
    for (const [t, i, a, sz] of plates) {
      for (const da of [-0.55, 0.6]) {
        const q = (a + da) * s;
        const n = V(0, Math.sin(q), Math.cos(q) * s);
        hide(g, V(t * len, 0, 0).addScaledVector(n, radii[i] * 0.95), n, V(-1, 0, 0), len * sz, radii[i] * 0.8, da > 0 ? materials.stone : materials.dark);
      }
    }
    if (glowing) {
      crack(g, [
        [len * 0.3, 0.1, s * radii[2] * 1.12, 0.01],
        [len * 0.5, -0.15, s * radii[2] * 1.14, 0.11],
        [len * 0.66, 0.08, s * radii[2] * 1.05, 0.05],
        [len * 0.85, -0.05, s * radii[3] * 1.1, 0.01]
      ]);
    }
    g.userData.len = len;
    return g;
  }

  function nail(parent, a) {
    const P = (da, r, y) => V(0.15 + Math.cos(a + da) * r, y, Math.sin(a + da) * r);
    const tl = P(-0.2, 0.76, -0.42);
    const tr_ = P(0.2, 0.76, -0.42);
    const bl = P(-0.3, 0.88, -0.9);
    const br = P(0.3, 0.88, -0.9);
    const tip = P(0, 1.16, -0.84);
    mesh([tl, tr_, tip, tl, tip, bl, tr_, br, tip, bl, tip, br], materials.ash, parent);
  }

  function makeLeg(H, K, F, front, s) {
    const L = { H, F, front, s, bend: K.clone().sub(H), l1: H.distanceTo(K) * 1.03, l2: K.distanceTo(F) * 1.03 };
    L.up = segment(L.l1, front ? [0.9, 1.25, 1.05, 0.8, 0.62] : [1.0, 1.45, 1.15, 0.75, 0.52], s, [[0.3, 1, 0.3, 0.42], [0.66, 2, 0.3, 0.34]], !front);
    L.low = segment(L.l2, front ? [0.65, 1.0, 1.05, 0.82, 0.6] : [0.55, 0.82, 0.66, 0.5, 0.55], s, [[0.3, 1, 0.3, 0.4], [0.62, 2, 0.3, 0.36]], front);
    L.knee = group(king);
    hide(L.knee, V(front ? -0.35 : 0.4, 0, s * 0.25), V(front ? -1 : 1, 0.2, s * 0.4), V(0, 1, 0), 0.9, 0.7, materials.stone);
    L.foot = group(king);
    tube([V(0, 0.3, 0), V(0.05, -0.3, 0), V(0.15, -0.9, 0)], [0.55, 0.74, 0.86], materials.skin, L.foot, 8, 0.05);
    for (const a of [-1.15, -0.38, 0.38, 1.15]) nail(L.foot, a);
    return L;
  }

  const legs = [
    makeLeg(V(1.5, 5.5, -2.1), V(2.8, 2.9, -3.0), V(1.9, 0.9, -2.9), true, -1),
    makeLeg(V(3.8, 5.8, 1.7), V(5.7, 3.4, 2.6), V(7.7, 0.9, 2.5), true, 1),
    makeLeg(V(-2.4, 5.1, -1.6), V(-2.6, 3.0, -2.7), V(-5.0, 0.9, -2.5), false, -1),
    makeLeg(V(-2.3, 5.1, 1.5), V(-0.9, 3.2, 2.5), V(-2.4, 0.9, 2.5), false, 1)
  ];

  // Floating rubble and ash above the back
  const flakes = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.3), materials.stone, 20);
  const motes = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.08), materials.ash, 38);
  const seeds = Array.from({ length: 58 }, () => {
    const x = -5 + rnd() * 7;
    return [x, 8.9 - Math.abs(x) * 0.42 + rnd() * 1.6, (rnd() - 0.5) * 4, rnd() * 6.3, 0.5 + rnd() * 0.9];
  });
  king.add(flakes, motes);
  flakes.frustumCulled = motes.frustumCulled = false;
  triangles += 232;

  const sweepArc = new THREE.Mesh(
    new THREE.RingGeometry(3.5, 6, 32, 1, 0, 3),
    new THREE.MeshBasicMaterial({ color: '#9d938f', transparent: true, side: THREE.DoubleSide, depthWrite: false })
  );
  sweepArc.rotation.x = -Math.PI / 2;
  sweepArc.position.set(2.5, 2, 0);
  sweepArc.visible = false;
  king.add(sweepArc);

  // Normalize scale so antler tips stand exactly 9 m high
  body.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(body);
  const scaleFactor = 9 / box.max.y;
  king.scale.setScalar(scaleFactor);

  return {
    root: king,
    parts: { body, tail, cage, core, coreLight, neck, head, jaw, legs, flakes, motes, seeds, sweepArc },
    materials,
    triangleCount: Math.round(triangles),
    heightMeters: 9,
    approxLengthMeters: Math.round(21 * scaleFactor)
  };
}
