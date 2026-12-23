import * as THREE from 'three';

function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function mergeGeometries(geos) {
  let totalVerts = 0;
  const list = geos.map(g => {
    const ng = g.index ? g.toNonIndexed() : g.clone();
    if (!ng.attributes.normal) ng.computeVertexNormals();
    totalVerts += ng.attributes.position.count;
    return ng;
  });
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const col = new Float32Array(totalVerts * 3);
  let off = 0;
  for (const ng of list) {
    const count = ng.attributes.position.count;
    pos.set(ng.attributes.position.array, off * 3);
    norm.set(ng.attributes.normal.array, off * 3);
    if (ng.attributes.uv) uv.set(ng.attributes.uv.array, off * 2);
    if (ng.attributes.color) {
      col.set(ng.attributes.color.array, off * 3);
    } else {
      col.fill(1.0, off * 3, (off + count) * 3);
    }
    off += count;
    ng.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

let cachedTextures = null;

export function getTreeTextures() {
  if (cachedTextures) return cachedTextures;

  // Pine Bough Texture
  const pc = document.createElement('canvas');
  pc.width = 512; pc.height = 512;
  const pctx = pc.getContext('2d');
  pctx.strokeStyle = '#3a2a1d';
  pctx.lineWidth = 10;
  pctx.lineCap = 'round';
  pctx.beginPath();
  pctx.moveTo(256, 495);
  pctx.quadraticCurveTo(250, 280, 256, 48);
  pctx.stroke();

  const needleColors = ['#243b29', '#2e4a31', '#3b5c39', '#4a6b3e', '#1c2e20'];
  for (let i = 0; i < 42; i++) {
    const t = i / 41;
    const y = 465 - t * 410;
    const spread = (1 - t * 0.78) * 185 + 24;
    const side = i % 2 === 0 ? 1 : -1;
    const bx = 256 + side * spread * (0.45 + hash2(i, 7) * 0.55);
    const by = y - 22 - hash2(i, 13) * 38;
    pctx.strokeStyle = '#3d2c1e';
    pctx.lineWidth = Math.max(2, (1 - t) * 5);
    pctx.beginPath();
    pctx.moveTo(256, y);
    pctx.quadraticCurveTo(256 + side * spread * 0.45, y - 4, bx, by);
    pctx.stroke();

    const tufts = Math.floor(6 + (1 - t) * 7);
    for (let k = 0; k < tufts; k++) {
      const f = (k + 0.5) / tufts;
      const tx = 256 + (bx - 256) * f;
      const ty = y + (by - y) * f;
      for (let n = 0; n < 11; n++) {
        const ang = Math.atan2(by - y, bx - 256) + (n / 10 - 0.5) * 2.15;
        const len = 18 + hash2(i * 31 + k, n) * 28 * (1 - t * 0.35);
        pctx.strokeStyle = needleColors[(i + k + n) % needleColors.length];
        pctx.lineWidth = 3.2 + hash2(k, n) * 2.4;
        pctx.beginPath();
        pctx.moveTo(tx, ty);
        pctx.lineTo(tx + Math.cos(ang) * len, ty + Math.sin(ang) * len);
        pctx.stroke();
      }
    }
  }
  for (let n = 0; n < 18; n++) {
    const ang = -Math.PI / 2 + (n / 17 - 0.5) * 1.9;
    const len = 24 + hash2(n, 99) * 30;
    pctx.strokeStyle = needleColors[n % needleColors.length];
    pctx.lineWidth = 3.5;
    pctx.beginPath();
    pctx.moveTo(256, 56);
    pctx.lineTo(256 + Math.cos(ang) * len, 56 + Math.sin(ang) * len);
    pctx.stroke();
  }
  const pineBoughTex = new THREE.CanvasTexture(pc);
  pineBoughTex.colorSpace = THREE.SRGBColorSpace;
  pineBoughTex.anisotropy = 4;

  // Aspen Leaf Texture
  const ac = document.createElement('canvas');
  ac.width = 512; ac.height = 512;
  const actx = ac.getContext('2d');
  actx.strokeStyle = '#5c4d3c';
  actx.lineWidth = 5;
  actx.beginPath();
  actx.moveTo(256, 480); actx.lineTo(256, 80);
  actx.moveTo(256, 360); actx.lineTo(110, 210);
  actx.moveTo(256, 310); actx.lineTo(400, 170);
  actx.moveTo(256, 220); actx.lineTo(145, 110);
  actx.moveTo(256, 200); actx.lineTo(375, 95);
  actx.stroke();

  const leafPalette = ['#4b7a34', '#63943a', '#7eb042', '#9ec44b', '#c9cf55', '#3d632c'];
  for (let i = 0; i < 165; i++) {
    const ang = hash2(i, 11) * Math.PI * 2;
    const rad = Math.pow(hash2(i, 23), 0.58) * 198;
    const lx = 256 + Math.cos(ang) * rad;
    const ly = 250 + Math.sin(ang) * rad * 0.92;
    const rx = 14 + hash2(i, 37) * 16;
    actx.save();
    actx.translate(lx, ly);
    actx.rotate(hash2(i, 41) * Math.PI);
    actx.fillStyle = leafPalette[i % leafPalette.length];
    actx.beginPath();
    actx.ellipse(0, 0, rx, rx * 0.72, 0, 0, Math.PI * 2);
    actx.fill();
    actx.restore();
  }
  const aspenLeafTex = new THREE.CanvasTexture(ac);
  aspenLeafTex.colorSpace = THREE.SRGBColorSpace;
  aspenLeafTex.anisotropy = 4;

  // Aspen Bark Texture
  const abc = document.createElement('canvas');
  abc.width = 256; abc.height = 512;
  const abctx = abc.getContext('2d');
  const grad = abctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#e5e2d5');
  grad.addColorStop(0.75, '#d8d5c6');
  grad.addColorStop(0.92, '#737062');
  grad.addColorStop(1.0, '#2e2b26');
  abctx.fillStyle = grad;
  abctx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 60; i++) {
    abctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(90,95,85,0.08)';
    abctx.fillRect(hash2(i, 3) * 256, 0, 6 + hash2(i, 5) * 18, 512);
  }
  for (let i = 0; i < 55; i++) {
    abctx.fillStyle = hash2(i, 61) > 0.35 ? '#262321' : '#4a4640';
    abctx.beginPath();
    abctx.ellipse(hash2(i, 29) * 240, hash2(i, 17) * 460, (18 + hash2(i, 43) * 58) * 0.5, (3 + hash2(i, 53) * 11) * 0.5, (hash2(i, 71) - 0.5) * 0.12, 0, Math.PI * 2);
    abctx.fill();
  }
  const aspenBarkTex = new THREE.CanvasTexture(abc);
  aspenBarkTex.wrapS = aspenBarkTex.wrapT = THREE.RepeatWrapping;
  aspenBarkTex.colorSpace = THREE.SRGBColorSpace;

  // Pine Bark Texture
  const pbc = document.createElement('canvas');
  pbc.width = 256; pbc.height = 512;
  const pbctx = pbc.getContext('2d');
  pbctx.fillStyle = '#473022';
  pbctx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 120; i++) {
    pbctx.fillStyle = i % 3 === 0 ? '#2b1b13' : (i % 3 === 1 ? '#5c3f2c' : '#3a261b');
    pbctx.fillRect(hash2(i, 9) * 256, hash2(i, 19) * 512, 5 + hash2(i, 31) * 16, 40 + hash2(i, 47) * 110);
  }
  const pineBarkTex = new THREE.CanvasTexture(pbc);
  pineBarkTex.wrapS = pineBarkTex.wrapT = THREE.RepeatWrapping;
  pineBarkTex.colorSpace = THREE.SRGBColorSpace;

  cachedTextures = { pineBoughTex, aspenLeafTex, aspenBarkTex, pineBarkTex };
  return cachedTextures;
}

function makeBoughCard(w, l, droop) {
  const g = new THREE.PlaneGeometry(w, l, 2, 3);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const t = (y + l * 0.5) / l;
    const zOut = t * l;
    const yDroop = -t * t * droop + Math.sin(t * Math.PI) * 0.25 - Math.abs(x) * 0.14;
    p.setXYZ(i, x, yDroop, zOut);
  }
  g.computeVertexNormals();
  return g;
}

export function buildPineParts(seedOffset = 0, sparse = false) {
  const trunkParts = [];
  const leafParts = [];
  const H = sparse ? 13.5 : 11.5;

  const trunk = new THREE.CylinderGeometry(0.06, 0.34, H, 7, 5);
  trunk.translate(0, H * 0.5, 0);
  const tp = trunk.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const f = tp.getY(i) / H;
    const rootFlare = f < 0.14 ? 1.0 + Math.pow(1.0 - f / 0.14, 2.0) * 0.45 : 1.0;
    const bend = Math.sin(f * Math.PI * 1.15) * (sparse ? 0.32 : 0.18);
    tp.setX(i, tp.getX(i) * rootFlare + bend);
    tp.setZ(i, tp.getZ(i) * rootFlare + Math.cos(f * Math.PI * 0.9) * 0.08);
  }
  trunk.computeVertexNormals();
  trunkParts.push(trunk);

  for (let s = 0; s < 5; s++) {
    const sy = 2.0 + s * 0.85 + hash2(s, seedOffset + 3) * 0.45;
    const stub = new THREE.CylinderGeometry(0.02, 0.06, 1.1 + hash2(s, seedOffset + 7) * 0.8, 4);
    stub.rotateZ(Math.PI * 0.5 + 0.22);
    stub.translate(0.55, 0, 0);
    stub.rotateY(s * 2.35 + seedOffset);
    stub.translate(0, sy, 0);
    trunkParts.push(stub);
  }

  const tiers = sparse ? 11 : 14;
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1);
    const y = H * (sparse ? 0.28 : 0.24) + f * H * 0.72;
    const branchesInTier = f > 0.85 ? 2 : (sparse ? 2 + (t % 2) : 3 + (t % 2));
    const profile = Math.sin(Math.pow(1 - f, 0.78) * Math.PI * 0.78) * (sparse ? 0.75 : 1.05);
    const bLen = Math.max(0.95, (1.0 - f * 0.72) * 3.1 * (0.65 + profile * 0.55));
    const bWid = bLen * (sparse ? 0.78 : 0.92);

    for (let b = 0; b < branchesInTier; b++) {
      const ang = (b / branchesInTier) * Math.PI * 2 + t * 1.18 + hash2(t * 7 + b, seedOffset) * 0.8;
      const card = makeBoughCard(bWid, bLen, bLen * (0.28 + (1 - f) * 0.16));
      const pitch = -0.15 + f * 0.35 + (hash2(t, b + seedOffset) - 0.5) * 0.18;
      card.rotateX(-pitch);
      card.rotateZ((hash2(b, t + seedOffset) - 0.5) * 0.35);
      card.rotateY(ang);
      const bendX = Math.sin((y / H) * Math.PI * 1.15) * (sparse ? 0.32 : 0.18);
      card.translate(bendX, y + (hash2(b, t) - 0.5) * 0.35, 0);
      leafParts.push(card);

      if (!sparse && f < 0.72 && b % 2 === 0) {
        const crossCard = makeBoughCard(bWid * 0.75, bLen * 0.86, bLen * 0.22);
        crossCard.rotateZ(0.68 * (b % 4 === 0 ? 1 : -1));
        crossCard.rotateX(-pitch + 0.12);
        crossCard.rotateY(ang + 0.22);
        crossCard.translate(bendX, y + 0.14, 0);
        leafParts.push(crossCard);
      }
    }
  }

  for (let k = 0; k < 2; k++) {
    const top = new THREE.PlaneGeometry(1.2, 2.0);
    top.rotateY(k * Math.PI * 0.5 + seedOffset);
    top.translate(0, H + 0.3, 0);
    leafParts.push(top);
  }

  return { trunkGeo: mergeGeometries(trunkParts), leafGeo: mergeGeometries(leafParts), height: H };
}

export function buildAspenParts() {
  const H = 8.0;
  const trunkParts = [];
  const leafParts = [];

  const trunk = new THREE.CylinderGeometry(0.06, 0.20, H, 7, 5);
  trunk.translate(0, H * 0.5, 0);
  const tp = trunk.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const f = tp.getY(i) / H;
    tp.setX(i, tp.getX(i) + Math.sin(f * Math.PI) * 0.22);
  }
  trunk.computeVertexNormals();
  trunkParts.push(trunk);

  for (let i = 0; i < 5; i++) {
    const y = H * 0.56 + i * 0.65;
    const limb = new THREE.CylinderGeometry(0.025, 0.065, 2.2, 5);
    limb.rotateZ(0.55);
    limb.translate(0.55, 0.85, 0);
    limb.rotateY(i * 1.7 + 0.4);
    limb.translate(0.12, y, 0);
    trunkParts.push(limb);
  }

  for (let i = 0; i < 24; i++) {
    const f = i / 23;
    const ang = i * 2.39996;
    const rad = (0.28 + Math.sin(f * Math.PI) * 1.7) * (0.68 + hash2(i, 41) * 0.55);
    const y = H * 0.48 + f * H * 0.52;
    const sz = 1.8 + hash2(i, 59) * 1.4;
    const card = new THREE.PlaneGeometry(sz, sz);
    card.rotateX((hash2(i, 61) - 0.5) * 1.1);
    card.rotateY(ang);
    card.rotateZ((hash2(i, 73) - 0.5) * 0.9);
    card.translate(Math.cos(ang) * rad + 0.12, y, Math.sin(ang) * rad);
    leafParts.push(card);
  }

  return { trunkGeo: mergeGeometries(trunkParts), leafGeo: mergeGeometries(leafParts), height: H };
}

export function buildDeadSnagGeo() {
  const parts = [];
  const H = 11.5;
  const trunk = new THREE.CylinderGeometry(0.04, 0.28, H, 6, 5);
  trunk.translate(0, H * 0.5, 0);
  const tp = trunk.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const f = tp.getY(i) / H;
    tp.setX(i, tp.getX(i) + Math.sin(f * Math.PI * 1.3) * 0.38);
  }
  trunk.computeVertexNormals();
  parts.push(trunk);

  for (let i = 0; i < 10; i++) {
    const f = 0.25 + (i / 9) * 0.68;
    const y = f * H;
    const len = (1 - f * 0.55) * (1.2 + hash2(i, 19) * 1.5);
    const b = new THREE.CylinderGeometry(0.015, 0.055, len, 4);
    b.rotateZ(Math.PI * 0.5 + 0.25 + hash2(i, 29) * 0.3);
    b.translate(len * 0.48, -0.08, 0);
    b.rotateY(i * 2.25);
    b.translate(Math.sin(f * Math.PI * 1.3) * 0.38, y, 0);
    parts.push(b);
  }
  return mergeGeometries(parts);
}

export function buildStumpParts() {
  const stumpGeo = new THREE.CylinderGeometry(0.42, 0.68, 1.35, 8);
  const stumpCutGeo = new THREE.CylinderGeometry(0.39, 0.39, 0.08, 8);
  const stumpRootGeo = new THREE.CylinderGeometry(0.06, 0.32, 1.9, 5);
  return { stumpGeo, stumpCutGeo, stumpRootGeo };
}

export function buildLogGeo() {
  const g = new THREE.CylinderGeometry(0.28, 0.40, 7.5, 6);
  g.rotateZ(Math.PI * 0.5);
  return g;
}

// Simple low-poly LOD geometries for >300 m rendering
export function buildPineLodGeo(height = 11.5) {
  const c1 = new THREE.ConeGeometry(2.4, height * 0.65, 5);
  c1.translate(0, height * 0.58, 0);
  const c2 = new THREE.ConeGeometry(1.7, height * 0.5, 5);
  c2.translate(0, height * 0.80, 0);
  const t = new THREE.CylinderGeometry(0.18, 0.30, height * 0.35, 5);
  t.translate(0, height * 0.175, 0);
  return mergeGeometries([t, c1, c2]);
}

export function buildAspenLodGeo(height = 8.0) {
  const crown = new THREE.IcosahedronGeometry(2.3, 0);
  crown.scale(1.0, 1.25, 1.0);
  crown.translate(0, height * 0.72, 0);
  const t = new THREE.CylinderGeometry(0.12, 0.22, height * 0.55, 5);
  t.translate(0, height * 0.275, 0);
  return mergeGeometries([t, crown]);
}

export function buildDeadLodGeo(height = 11.5) {
  const t = new THREE.ConeGeometry(0.32, height, 4);
  t.translate(0, height * 0.5, 0);
  return t;
}

export function createTreeMaterials(decorate = m => m) {
  const { pineBoughTex, aspenLeafTex, aspenBarkTex, pineBarkTex } = getTreeTextures();
  return {
    pineBark: decorate(new THREE.MeshStandardMaterial({ map: pineBarkTex, roughness: 0.95 })),
    pineLeaf: decorate(new THREE.MeshStandardMaterial({ map: pineBoughTex, alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.86 }), { windAmp: 0.24, windFreq: 1.5 }),
    aspenBark: decorate(new THREE.MeshStandardMaterial({ map: aspenBarkTex, roughness: 0.88 })),
    aspenLeaf: decorate(new THREE.MeshStandardMaterial({ map: aspenLeafTex, alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.82 }), { windAmp: 0.30, windFreq: 2.0 }),
    copperLeaf: decorate(new THREE.MeshStandardMaterial({ map: aspenLeafTex, color: 0xe87b35, alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.84 }), { windAmp: 0.26, windFreq: 1.8 }),
    deadSnag: decorate(new THREE.MeshStandardMaterial({ color: 0x3b2c22, flatShading: true, roughness: 0.96 })),
    darkPineBark: decorate(new THREE.MeshStandardMaterial({ map: pineBarkTex, color: 0x54455a, roughness: 0.98 })),
    darkPineLeaf: decorate(new THREE.MeshStandardMaterial({ map: pineBoughTex, color: 0x35485d, alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.96 }), { windAmp: 0.08, windFreq: 0.8 }),
    darkAspenBark: decorate(new THREE.MeshStandardMaterial({ map: aspenBarkTex, color: 0x777082, roughness: 0.96 })),
    darkAspenLeaf: decorate(new THREE.MeshStandardMaterial({ map: aspenLeafTex, color: 0x45496a, alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.95 }), { windAmp: 0.09, windFreq: 0.9 }),
    darkSnag: decorate(new THREE.MeshStandardMaterial({ color: 0x302a3b, flatShading: true, roughness: 0.98 })),
    stump: decorate(new THREE.MeshStandardMaterial({ color: 0x59402c, roughness: 0.96, flatShading: true })),
    stumpCut: decorate(new THREE.MeshStandardMaterial({ color: 0xc39a62, roughness: 0.92, flatShading: true })),
    // LOD materials
    pineLod: decorate(new THREE.MeshStandardMaterial({ color: 0x2c472f, flatShading: true, roughness: 0.92 })),
    aspenLod: decorate(new THREE.MeshStandardMaterial({ color: 0x6b9439, flatShading: true, roughness: 0.90 })),
    copperLod: decorate(new THREE.MeshStandardMaterial({ color: 0xc2692e, flatShading: true, roughness: 0.90 })),
    darkPineLod: decorate(new THREE.MeshStandardMaterial({ color: 0x24303f, flatShading: true, roughness: 0.98 })),
    deadLod: decorate(new THREE.MeshStandardMaterial({ color: 0x3b2c22, flatShading: true, roughness: 0.96 }))
  };
}

export function createTreeShowcase() {
  const mats = createTreeMaterials();
  const pineA = buildPineParts(11, false);
  const pineB = buildPineParts(47, true);
  const aspen = buildAspenParts();
  const dead = buildDeadSnagGeo();
  const pineLod = buildPineLodGeo();
  const aspenLod = buildAspenLodGeo();

  const root = new THREE.Group();
  root.name = 'TreesShowcase';

  const entries = [
    { name: 'Pine A', x: -16, t: pineA.trunkGeo, l: pineA.leafGeo, tm: mats.pineBark, lm: mats.pineLeaf },
    { name: 'Pine B', x: -10, t: pineB.trunkGeo, l: pineB.leafGeo, tm: mats.pineBark, lm: mats.pineLeaf },
    { name: 'Aspen', x: -4, t: aspen.trunkGeo, l: aspen.leafGeo, tm: mats.aspenBark, lm: mats.aspenLeaf },
    { name: 'Copper Broadleaf', x: 2, t: aspen.trunkGeo, l: aspen.leafGeo, tm: mats.aspenBark, lm: mats.copperLeaf },
    { name: 'Dark Pine', x: 8, t: pineA.trunkGeo, l: pineA.leafGeo, tm: mats.darkPineBark, lm: mats.darkPineLeaf },
    { name: 'Dead Snag', x: 14, t: dead, l: null, tm: mats.deadSnag, lm: null },
    { name: 'Pine LOD (>300m)', x: 20, t: pineLod, l: null, tm: mats.pineLod, lm: null },
    { name: 'Aspen LOD (>300m)', x: 25, t: aspenLod, l: null, tm: mats.aspenLod, lm: null }
  ];

  const items = [];
  for (const e of entries) {
    const g = new THREE.Group();
    g.position.set(e.x, 0, 0);
    const tm = new THREE.Mesh(e.t, e.tm);
    tm.castShadow = true;
    tm.receiveShadow = true;
    g.add(tm);
    if (e.l && e.lm) {
      const lm = new THREE.Mesh(e.l, e.lm);
      lm.castShadow = true;
      g.add(lm);
    }
    root.add(g);
    items.push({ name: e.name, group: g });
  }

  return { root, items, materials: mats };
}
