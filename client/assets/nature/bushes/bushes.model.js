import * as THREE from 'three';
import { mergeGeometries } from '../trees/trees.model.js';

function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

let cachedShrubTex = null;

export function getShrubTexture() {
  if (cachedShrubTex) return cachedShrubTex;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.strokeStyle = '#3e2d1f';
  ctx.lineWidth = 4;
  for (let i = 0; i < 11; i++) {
    const ang = -Math.PI * 0.90 + (i / 10) * Math.PI * 0.80;
    ctx.beginPath();
    ctx.moveTo(128, 245);
    ctx.lineTo(128 + Math.cos(ang) * 105, 245 + Math.sin(ang) * 135);
    ctx.stroke();
  }
  const cols = ['#3b5428', '#4e6b31', '#698038', '#8c8a3a', '#2b3d1e'];
  for (let i = 0; i < 210; i++) {
    const ang = -Math.PI * 0.96 + hash2(i, 5) * Math.PI * 0.92;
    const r = 22 + Math.pow(hash2(i, 11), 0.65) * 96;
    ctx.fillStyle = cols[i % cols.length];
    ctx.beginPath();
    ctx.ellipse(128 + Math.cos(ang) * r, 225 + Math.sin(ang) * r * 1.05, 10 + hash2(i, 17) * 10, 6 + hash2(i, 23) * 6, hash2(i, 29) * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  cachedShrubTex = new THREE.CanvasTexture(c);
  cachedShrubTex.colorSpace = THREE.SRGBColorSpace;
  return cachedShrubTex;
}

export function buildShrubGeo() {
  const parts = [];
  for (let i = 0; i < 3; i++) {
    const p = new THREE.PlaneGeometry(1.9, 1.5);
    p.translate(0, 0.68, 0);
    p.rotateY((i / 3) * Math.PI);
    parts.push(p);
  }
  return mergeGeometries(parts);
}

export function buildGrassTuftGeo() {
  const parts = [];
  for (let b = 0; b < 5; b++) {
    const ang = (b / 5) * Math.PI + (b === 2 ? 0.18 : 0);
    const w = 0.15 + (b % 2) * 0.025;
    const h = 0.82 + ((b * 7) % 4) * 0.09;
    const g = new THREE.BufferGeometry();
    const verts = new Float32Array([
      -w, 0, 0, w, 0, 0, w * 0.62, h * 0.36, 0.04,
      -w, 0, 0, w * 0.62, h * 0.36, 0.04, -w * 0.62, h * 0.36, 0.04,
      -w * 0.62, h * 0.36, 0.04, w * 0.62, h * 0.36, 0.04, w * 0.38, h * 0.72, 0.13,
      -w * 0.62, h * 0.36, 0.04, w * 0.38, h * 0.72, 0.13, -w * 0.38, h * 0.72, 0.13,
      -w * 0.38, h * 0.72, 0.13, w * 0.38, h * 0.72, 0.13, 0.025, h, 0.20
    ]);
    const uvs = new Float32Array([
      0, 0, 1, 0, 0.82, 0.36,
      0, 0, 0.82, 0.36, 0.18, 0.36,
      0.18, 0.36, 0.82, 0.36, 0.72, 0.72,
      0.18, 0.36, 0.72, 0.72, 0.28, 0.72,
      0.28, 0.72, 0.72, 0.72, 0.5, 1.0
    ]);
    g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.rotateY(ang);
    parts.push(g);
  }
  return mergeGeometries(parts);
}

export function createShrubMaterial(decorate = m => m) {
  return decorate(new THREE.MeshStandardMaterial({
    map: getShrubTexture(),
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.9
  }), { windAmp: 0.14, windFreq: 2.2 });
}

export function createBushShowcase() {
  const shrubGeo = buildShrubGeo();
  const shrubMat = createShrubMaterial();
  const grassGeo = buildGrassTuftGeo();
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x7b9838, side: THREE.DoubleSide, roughness: 0.9 });

  const root = new THREE.Group();
  root.name = 'BushesShowcase';

  for (let i = -2; i <= 2; i++) {
    const s = new THREE.Mesh(shrubGeo, shrubMat);
    s.position.set(i * 2.4, 0, -1.2);
    s.scale.setScalar(0.85 + Math.abs(i) * 0.15);
    s.rotation.y = i * 0.7;
    root.add(s);
  }

  for (let x = -4; x <= 4; x++) {
    for (let z = 1; z <= 3; z++) {
      const g = new THREE.Mesh(grassGeo, grassMat);
      g.position.set(x * 0.9, 0, z * 0.9);
      g.rotation.y = hash2(x, z) * 6.28;
      root.add(g);
    }
  }

  return { root, shrubGeo, grassGeo, materials: { shrubMat, grassMat } };
}
