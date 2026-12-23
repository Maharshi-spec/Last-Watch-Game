import * as THREE from 'three';

function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x, y, octaves = 3) {
  let v = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < octaves; i++) {
    v += amp * valueNoise(x * freq, y * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return v;
}

/**
 * Sculpted angular Firewatch granite boulder / cliff slab geometry.
 */
export function buildAngularRockGeo(seed = 1) {
  const g = new THREE.IcosahedronGeometry(1.0, 1).toNonIndexed();
  const p = g.attributes.position;
  const colors = new Float32Array(p.count * 3);
  const v = new THREE.Vector3();
  const c = new THREE.Color();

  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = fbm(v.x * 1.4 + seed * 7.3, v.z * 1.4 + v.y * 1.2 + seed * 3.1, 3);
    v.multiplyScalar(0.75 + n * 0.62);
    if (v.y < -0.25) v.y *= 0.55;
    v.x *= 1.25;
    v.z *= 0.95;
    v.x += v.y * 0.22 * (seed % 2 === 0 ? 1 : -1);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const norm = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const ny = norm.getY(i);
    c.setRGB(
      0.56 + Math.max(0, ny) * 0.20,
      0.50 + Math.max(0, ny) * 0.16,
      0.46 + Math.max(0, ny) * 0.10
    );
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

export function createRockMaterial(decorate = m => m) {
  return decorate(new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.90
  }));
}

export function createRockShowcase() {
  const mat = createRockMaterial();
  const geoA = buildAngularRockGeo(1);
  const geoB = buildAngularRockGeo(2);

  const root = new THREE.Group();
  root.name = 'RocksShowcase';

  const placements = [
    { geo: geoA, pos: [-4, 1.2, 0], scale: [2.2, 1.6, 1.9], rot: [0.1, 0.4, -0.15] },
    { geo: geoB, pos: [0, 1.4, 0], scale: [2.6, 2.0, 2.2], rot: [-0.08, 1.3, 0.12] },
    { geo: geoA, pos: [4.5, 2.4, 0], scale: [2.8, 4.2, 2.4], rot: [0.15, 0.5, -0.28] }
  ];

  for (const p of placements) {
    const m = new THREE.Mesh(p.geo, mat);
    m.position.set(...p.pos);
    m.scale.set(...p.scale);
    m.rotation.set(...p.rot);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
  }

  return { root, geometries: { geoA, geoB }, material: mat };
}
