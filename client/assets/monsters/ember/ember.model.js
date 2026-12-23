import * as THREE from 'three';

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
 * Builds and returns the Ember fire-walker 3D model and rig parts.
 */
export function createEmber() {
  const materials = {
    skin: flat('#33292a'),
    dark: flat('#241d1f'),
    bark: flat('#6e5d57'),
    bark2: flat('#55453f'),
    glow: new THREE.MeshBasicMaterial({ color: '#ff6a2b', side: THREE.DoubleSide }),
    core: new THREE.MeshBasicMaterial({ color: '#ff6a2b', side: THREE.DoubleSide })
  };

  let triangles = 0;

  function mesh(pts, mat, parent) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.castShadow = mat !== materials.glow && mat !== materials.core;
    parent.add(m);
    triangles += pts.length / 3;
    return m;
  }

  // Faceted solid from rings: [y, halfWidth, halfDepth, zOffset]
  function loft(rows, mat, parent, n = 6) {
    const R = rows.map(([y, w, d, z = 0]) =>
      Array.from({ length: n }, (_, i) => {
        const a = ((i + 0.5) / n) * Math.PI * 2;
        return [Math.sin(a) * w, y, Math.cos(a) * d + z];
      })
    );
    const p = [];
    for (let r = 0; r < R.length - 1; r++) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        p.push(R[r][i], R[r][j], R[r + 1][j], R[r][i], R[r + 1][j], R[r + 1][i]);
      }
    }
    for (const ring of [R[0], R[R.length - 1]]) {
      for (let i = 1; i < n - 1; i++) p.push(ring[0], ring[i], ring[i + 1]);
    }
    return mesh(p, mat, parent);
  }

  // Bark shard: stretched, tilted eight-sided rock
  function rock(parent, pos, size, rot = [0, 0, 0], mat = materials.bark) {
    const [x, y, z] = size;
    const T = [0, y, 0];
    const B = [0, -y * 0.6, 0];
    const s = [[x, 0, 0], [0, y * 0.15, z], [-x, 0, 0], [0, -y * 0.1, -z]];
    const p = [];
    for (let i = 0; i < 4; i++) p.push(s[i], s[(i + 1) % 4], T, s[(i + 1) % 4], s[i], B);
    const m = mesh(p, mat, parent);
    m.position.set(...pos);
    m.rotation.set(...rot);
    return m;
  }

  // Layered bark scale
  function slab(parent, pos, w, h, rot = [0, 0, 0], mat = materials.bark) {
    const o = [
      [0, h, 0.02],
      [w, h * 0.35, 0],
      [w * 0.65, -h * 0.45, 0],
      [w * 0.1, -h, 0.03],
      [-w * 0.75, -h * 0.5, 0],
      [-w, h * 0.45, 0]
    ];
    const front = [w * 0.1, h * 0.1, w * 0.55];
    const back = [0, 0, -0.02];
    const p = [];
    o.forEach((a, i) => {
      const b = o[(i + 1) % 6];
      p.push(a, b, front, b, a, back);
    });
    const m = mesh(p, mat, parent);
    m.position.set(...pos);
    m.rotation.set(...rot);
    return m;
  }

  function crack(parent, pts) {
    const p = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x, y, z, w] = pts[i];
      const [X, Y, Z, W] = pts[i + 1];
      p.push([x - w, y, z], [x + w, y, z], [X + W, Y, Z], [x - w, y, z], [X + W, Y, Z], [X - W, Y, Z]);
    }
    mesh(p, materials.glow, parent);
  }

  const root = new THREE.Group();
  root.name = 'Ember';
  const hips = group(root, 0, 1.04, 0);
  loft([[-0.14, 0.15, 0.12], [0.02, 0.24, 0.16], [0.14, 0.16, 0.13]], materials.dark, hips, 8);

  const torso = group(hips, 0, 0.08, 0);
  loft([[0, 0.16, 0.13], [0.22, 0.21, 0.17], [0.55, 0.50, 0.28], [0.76, 0.46, 0.25], [0.90, 0.17, 0.14]], materials.skin, torso, 8);

  // Open glowing chest
  const rim = [[0, 0.68, 0.268], [0.17, 0.61, 0.268], [0.14, 0.43, 0.256], [0, 0.27, 0.215], [-0.14, 0.43, 0.256], [-0.17, 0.61, 0.268]];
  rim.forEach((a, i) => mesh([[0, 0.51, 0.30], a, rim[(i + 1) % 6]], materials.core, torso));

  for (const s of [-1, 1]) {
    rock(torso, [s * 0.27, 0.62, 0.22], [0.13, 0.17, 0.07], [0, s * 0.3, s * 0.5], materials.skin);
    slab(torso, [s * 0.50, 0.88, 0.08], 0.17, 0.24, [-0.35, s * 0.5, -s * 0.75]);
    slab(torso, [s * 0.40, 0.98, -0.08], 0.13, 0.27, [-0.5, s * 0.3, -s * 0.4], materials.bark2);
    slab(torso, [s * 0.62, 0.76, -0.04], 0.13, 0.23, [-0.1, s * 1.3, -s * 0.6], materials.bark2);
    rock(torso, [s * 0.20, 0.72, -0.24], [0.17, 0.25, 0.09], [-0.3, s * 0.4, -s * 0.3]);
    rock(torso, [s * 0.26, 0.50, -0.25], [0.12, 0.19, 0.07], [-0.45, s * 0.35, -s * 0.4], materials.bark2);
    rock(torso, [s * 0.13, 0.36, -0.21], [0.09, 0.15, 0.06], [-0.55, s * 0.25, -s * 0.3]);
    crack(torso, [[s * 0.16, 0.61, 0.27, 0.02], [s * 0.27, 0.70, 0.265, 0.016], [s * 0.36, 0.69, 0.23, 0.004]]);
    crack(torso, [[s * 0.05, 0.68, -0.276, 0.014], [s * 0.18, 0.63, -0.268, 0.018], [s * 0.30, 0.57, -0.245, 0.006]]);
    crack(torso, [[s * 0.01, 0.47, -0.242, 0.012], [s * 0.13, 0.43, -0.232, 0.016], [s * 0.21, 0.39, -0.205, 0.005]]);
  }
  rock(torso, [0, 0.96, -0.17], [0.11, 0.25, 0.09], [-0.7, 0, 0]);
  rock(torso, [0, 0.64, -0.26], [0.09, 0.18, 0.07], [-0.65, 0, 0], materials.bark2);
  rock(torso, [0, 0.40, -0.22], [0.08, 0.14, 0.06], [-0.6, 0, 0]);
  crack(torso, [[0, 0.82, -0.262, 0.006], [0.05, 0.66, -0.278, 0.03], [-0.02, 0.45, -0.235, 0.022], [0.02, 0.22, -0.175, 0.004]]);

  const head = group(torso, 0, 0.85, 0.23);
  loft([[-0.15, 0.035, 0.05, 0.09], [-0.04, 0.11, 0.13, 0.05], [0.09, 0.14, 0.14], [0.17, 0.09, 0.10, -0.02], [0.23, 0.02, 0.04, -0.05]], materials.dark, head);
  for (const s of [-1, 1]) {
    mesh([[s * 0.025, 0.005, 0.20], [s * 0.125, 0.075, 0.165], [s * 0.095, 0.02, 0.19], [s * 0.025, 0.005, 0.20], [s * 0.095, 0.02, 0.19], [s * 0.05, -0.012, 0.195]], materials.core, head);
    mesh([[0, 0.035, 0.225], [s * 0.15, 0.125, 0.16], [s * 0.04, 0.12, 0.19], [s * 0.15, 0.125, 0.16], [s * 0.08, 0.18, 0.08], [s * 0.04, 0.12, 0.19]], materials.skin, head);
    slab(head, [s * 0.11, -0.045, 0.11], 0.045, 0.09, [0, s * 0.9, s * 0.35], materials.bark2);
    slab(head, [s * 0.14, 0.13, -0.01], 0.06, 0.19, [-0.45, s * 1.2, -s * 0.4]);
  }
  mesh([
    [0, 0.07, 0.215], [-0.035, 0.17, 0.13], [0, 0.33, -0.02],
    [0, 0.07, 0.215], [0, 0.33, -0.02], [0.035, 0.17, 0.13],
    [-0.035, 0.17, 0.13], [0, 0.17, -0.10], [0, 0.33, -0.02],
    [0.035, 0.17, 0.13], [0, 0.33, -0.02], [0, 0.17, -0.10]
  ], materials.bark, head);

  function makeArm(s) {
    const shoulder = group(torso, s * 0.53, 0.68, 0);
    shoulder.rotation.order = 'YXZ';
    loft([[0.08, 0.09, 0.09], [-0.18, 0.15, 0.14], [-0.68, 0.085, 0.085]], materials.skin, shoulder);
    slab(shoulder, [s * 0.13, -0.18, 0], 0.12, 0.26, [0, s * 1.57, s * 0.1]);
    crack(shoulder, [[s * 0.02, -0.14, 0.128, 0.004], [0, -0.34, 0.108, 0.024], [s * 0.03, -0.52, 0.093, 0.004]]);
    const elbow = group(shoulder, 0, -0.68, 0);
    loft([[0.03, 0.09, 0.09], [-0.27, 0.195, 0.175], [-0.52, 0.165, 0.15], [-0.74, 0.10, 0.095]], materials.skin, elbow);
    slab(elbow, [s * 0.16, -0.14, -0.04], 0.13, 0.30, [0.2, s * 1.57, s * 0.15]);
    slab(elbow, [s * 0.17, -0.36, 0.02], 0.12, 0.27, [0.05, s * 1.57, 0], materials.bark2);
    slab(elbow, [s * 0.14, -0.56, 0.03], 0.09, 0.21, [0, s * 1.57, -s * 0.08]);
    slab(elbow, [s * 0.03, -0.17, -0.17], 0.11, 0.27, [-0.2, 3.14, 0], materials.bark2);
    crack(elbow, [[0, -0.07, 0.11, 0.004], [s * 0.05, -0.27, 0.158, 0.042], [-s * 0.02, -0.45, 0.14, 0.024], [s * 0.02, -0.66, 0.098, 0.004]]);
    const hand = group(elbow, 0, -0.74, 0);
    loft([[0.03, 0.095, 0.085], [-0.09, 0.135, 0.08], [-0.17, 0.11, 0.06]], materials.dark, hand);
    for (const x of [-0.085, 0, 0.085]) {
      loft([[-0.13, 0.038, 0.04, 0.01], [-0.25, 0.030, 0.033, 0.07], [-0.31, 0.026, 0.028, 0.08], [-0.39, 0.002, 0.002, 0.03]], materials.dark, hand, 4).position.x = x;
    }
    const thumb = group(hand, -s * 0.115, -0.03, 0.04);
    thumb.rotation.z = -s * 0.55;
    loft([[0.02, 0.05, 0.055], [-0.11, 0.045, 0.048, 0.06], [-0.19, 0.030, 0.032, 0.09], [-0.27, 0.002, 0.002, 0.06]], materials.dark, thumb, 4);
    return { s, shoulder, elbow, hand };
  }
  const arms = [makeArm(1), makeArm(-1)];

  function makeLeg(s) {
    const thigh = group(hips, s * 0.18, -0.04, 0);
    const shin = group(hips);
    const foot = group(root);
    loft([[0.05, 0.09, 0.10], [-0.18, 0.13, 0.14], [-0.54, 0.07, 0.07]], materials.skin, thigh);
    loft([[0.03, 0.08, 0.08], [-0.18, 0.11, 0.12], [-0.54, 0.055, 0.06]], materials.skin, shin);
    slab(shin, [0, -0.10, 0.12], 0.09, 0.18, [0.1, 0, 0], materials.bark2);
    loft([[0.17, 0.06, 0.06, -0.03], [0.07, 0.11, 0.13, 0.02], [0, 0.13, 0.16, 0.04]], materials.dark, foot);
    for (const x of [-0.07, 0.07]) rock(foot, [x, 0.035, 0.19], [0.05, 0.035, 0.11], [0, x * 3, 0], materials.dark);
    return { s, thigh, shin, foot };
  }
  const legs = [makeLeg(1), makeLeg(-1)];

  const swoosh = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.55, 20, 1, 0, 2.6),
    new THREE.MeshBasicMaterial({ color: '#ff9a1f', transparent: true, side: THREE.DoubleSide, depthWrite: false })
  );
  swoosh.rotation.x = -Math.PI / 2;
  swoosh.position.y = 1.25;
  swoosh.visible = false;
  root.add(swoosh);

  const heat = new THREE.PointLight('#ff7a10', 0.8, 2);
  heat.position.set(0, 0.5, 0.55);
  torso.add(heat);

  return {
    root,
    parts: { hips, torso, head, arms, legs, heat, swoosh },
    materials,
    triangleCount: Math.round(triangles)
  };
}
