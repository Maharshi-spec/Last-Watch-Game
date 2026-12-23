import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function hash2(a, b) {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

// =========================================================================
// PROCEDURAL PAINTERLY TEXTURES & ILLUSTRATED MATERIALS
// =========================================================================
let cachedKitTextures = null;

function makeCanvas(w, h, fn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function getKitTextures() {
  if (cachedKitTextures) return cachedKitTextures;

  const woodWall = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#8b6545';
    ctx.fillRect(0, 0, w, h);
    const rows = 10;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const s = 0.85 + hash2(r, 4) * 0.25;
      ctx.fillStyle = `rgb(${Math.round(142 * s)},${Math.round(103 * s)},${Math.round(71 * s)})`;
      ctx.fillRect(0, r * rh + 2, w, rh - 3);
      for (let g = 0; g < 16; g++) {
        ctx.fillStyle = g % 2 ? 'rgba(38,22,12,0.18)' : 'rgba(220,188,145,0.12)';
        ctx.fillRect(hash2(r, g) * w, r * rh + 3 + hash2(g, r) * (rh - 8), 22 + hash2(r, g + 8) * 56, 1.8);
      }
      ctx.fillStyle = '#2c1c12';
      ctx.fillRect(0, r * rh, w, 2.2);
    }
  });

  const woodFloor = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#7c5638';
    ctx.fillRect(0, 0, w, h);
    const cols = 8;
    const cw = w / cols;
    for (let c = 0; c < cols; c++) {
      const s = 0.82 + hash2(c, 19) * 0.28;
      ctx.fillStyle = `rgb(${Math.round(142 * s)},${Math.round(101 * s)},${Math.round(64 * s)})`;
      ctx.fillRect(c * cw + 1.5, 0, cw - 3, h);
      ctx.fillStyle = '#291a10';
      ctx.fillRect(c * cw, 0, 1.8, h);
      for (let j = 0; j < 4; j++) {
        ctx.fillRect(c * cw, (j * 0.25 + hash2(c, j) * 0.15) * h, cw, 2);
      }
    }
  });

  const plaster = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#b9a384';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 200; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(90,68,50,0.16)' : 'rgba(232,216,188,0.18)';
      ctx.fillRect(hash2(i, 1) * w, hash2(i, 2) * h, 8 + hash2(i, 3) * 32, 6 + hash2(i, 4) * 20);
    }
    ctx.fillStyle = 'rgba(48,34,24,0.26)';
    ctx.fillRect(0, h - 24, w, 24);
  });

  const stone = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#4c453f';
    ctx.fillRect(0, 0, w, h);
    const rows = 8;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 5 + (r % 2);
      const cw = w / cols;
      const shift = (r % 2) * cw * 0.48;
      for (let c = -1; c <= cols; c++) {
        const s = 0.78 + hash2(r * 13 + c, 7) * 0.34;
        const warm = hash2(c, r * 5) > 0.62 ? 16 : 0;
        ctx.fillStyle = `rgb(${Math.round((125 + warm) * s)},${Math.round(114 * s)},${Math.round(103 * s)})`;
        ctx.fillRect(c * cw + shift + 2.5, r * rh + 2.5, cw - 5, rh - 5);
      }
    }
  });

  const shingle = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#3f312b';
    ctx.fillRect(0, 0, w, h);
    const rows = 10;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 9;
      const cw = w / cols;
      const off = (r % 2) * cw * 0.5;
      for (let c = -1; c <= cols; c++) {
        const k = hash2(r * 17 + c, 19);
        ctx.fillStyle = k > 0.75 ? '#845743' : (k < 0.25 ? '#483f3a' : '#645249');
        ctx.fillRect(c * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3);
      }
    }
  });

  const barnRed = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#8b3a2e';
    ctx.fillRect(0, 0, w, h);
    const cols = 12;
    const cw = w / cols;
    for (let c = 0; c < cols; c++) {
      const s = 0.84 + hash2(c, 31) * 0.26;
      ctx.fillStyle = `rgb(${Math.round(145 * s)},${Math.round(62 * s)},${Math.round(48 * s)})`;
      ctx.fillRect(c * cw + 1.5, 0, cw - 3, h);
      ctx.fillStyle = '#361913';
      ctx.fillRect(c * cw, 0, 2, h);
    }
  });

  const rustyTin = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#6c6661';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(138,65,36,0.34)' : 'rgba(52,48,45,0.28)';
      ctx.fillRect(hash2(i, 11) * w, hash2(i, 12) * h, 14 + hash2(i, 13) * 38, 14 + hash2(i, 14) * 38);
    }
  });

  const awning = makeCanvas(256, 128, (ctx, w, h) => {
    const stripes = 8;
    const sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#a13e2f' : '#e0d3b8';
      ctx.fillRect(i * sw, 0, sw, h);
    }
    ctx.fillStyle = 'rgba(32,20,14,0.22)';
    ctx.fillRect(0, h - 16, w, 16);
  });

  cachedKitTextures = { woodWall, woodFloor, plaster, stone, shingle, barnRed, rustyTin, awning };
  return cachedKitTextures;
}

export function createVillagePalette(decorate = m => m) {
  const tex = getKitTextures();
  const make = (opts) => decorate(new THREE.MeshStandardMaterial({ flatShading: true, ...opts }));

  return {
    plank: make({ map: tex.woodWall, roughness: 0.90 }),
    plankWarm: make({ map: tex.woodWall, color: 0xd9b38c, roughness: 0.88 }),
    plankDark: make({ color: 0x472f1e, roughness: 0.92 }),
    floorWood: make({ map: tex.woodFloor, roughness: 0.92 }),
    plaster: make({ map: tex.plaster, roughness: 0.94 }),
    stone: make({ map: tex.stone, roughness: 0.96 }),
    stoneDark: make({ map: tex.stone, color: 0xa0978e, roughness: 0.96 }),
    roofSlate: make({ map: tex.shingle, roughness: 0.88, side: THREE.DoubleSide }),
    roofTin: make({ map: tex.rustyTin, roughness: 0.72, metalness: 0.25, side: THREE.DoubleSide }),
    barnRed: make({ map: tex.barnRed, roughness: 0.88 }),
    awning: make({ map: tex.awning, roughness: 0.90, side: THREE.DoubleSide }),
    cream: make({ color: 0xdfd2b9, roughness: 0.90 }),
    furniture: make({ color: 0x9b6e44, roughness: 0.86 }),
    mattress: make({ color: 0x5c6a43, roughness: 0.90 }),
    blanket: make({ color: 0x9c4232, roughness: 0.90 }),
    pillow: make({ color: 0xe6dcc6, roughness: 0.90 }),
    metal: make({ color: 0x414449, roughness: 0.62, metalness: 0.45 }),
    rust: make({ color: 0x7b422e, roughness: 0.84, metalness: 0.22 }),
    carRed: make({ color: 0xa84531, roughness: 0.66, metalness: 0.24 }),
    carBlue: make({ color: 0x4f6670, roughness: 0.66, metalness: 0.24 }),
    carTan: make({ color: 0xa98b65, roughness: 0.72, metalness: 0.16 }),
    tire: make({ color: 0x222120, roughness: 0.95, metalness: 0.04 }),
    glass: make({ color: 0x26333a, roughness: 0.28, metalness: 0.35 }),
    amberGlow: make({ color: 0xffc663, emissive: 0xffa834, emissiveIntensity: 1.35, roughness: 0.35 }),
    deadBark: make({ color: 0x48382e, roughness: 0.96 }),
    foliage: make({ color: 0x476530, roughness: 0.90 }),
    foliageWarm: make({ color: 0x6f7c38, roughness: 0.88 }),
    inkLine: new THREE.LineBasicMaterial({ color: 0x231710, transparent: true, opacity: 0.55 })
  };
}

// =========================================================================
// FAST INK-LINED GEOMETRY BATCHER (High Detail, Low Draw Calls)
// =========================================================================
const geoCache = new Map();

function getBoxGeo(w, h, d, bevel = false) {
  const key = `${bevel ? 'R' : 'B'}_${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}`;
  let g = geoCache.get(key);
  if (!g) {
    if (bevel && Math.min(w, h, d) >= 0.08) {
      g = new RoundedBoxGeometry(w, h, d, 1, Math.min(0.03, Math.min(w, h, d) * 0.16));
    } else {
      g = new THREE.BoxGeometry(w, h, d);
    }
    geoCache.set(key, g);
  }
  return g;
}

/**
 * Collector that accumulates sub-meshes by material and bakes crisp ink edges into a single LineSegments.
 */
export function createDetailBuilder(mats, addInk = true) {
  const buckets = new Map();
  const edgeGeos = [];
  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3(1, 1, 1);

  function addGeo(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, ink = addInk) {
    euler.set(rx, ry, rz, 'XYZ');
    quat.setFromEuler(euler);
    pos.set(x, y, z);
    scl.set(sx, sy, sz);
    mat4.compose(pos, quat, scl);

    const cloned = geo.clone();
    cloned.applyMatrix4(mat4);
    const nonIdx = cloned.index ? cloned.toNonIndexed() : cloned;
    if (!nonIdx.attributes.uv) {
      const count = nonIdx.attributes.position.count;
      nonIdx.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    if (!buckets.has(mat)) buckets.set(mat, []);
    buckets.get(mat).push(nonIdx);

    if (ink) {
      const edges = new THREE.EdgesGeometry(cloned, 34);
      edgeGeos.push(edges);
    }
  }

  function box(w, h, d, x, y, z, mat, rx = 0, ry = 0, rz = 0, bevel = false, ink = addInk) {
    addGeo(getBoxGeo(w, h, d, bevel), mat, x, y, z, rx, ry, rz, 1, 1, 1, ink);
  }

  function cyl(rt, rb, h, x, y, z, mat, seg = 10, rx = 0, ry = 0, rz = 0, ink = addInk) {
    const key = `C_${rt.toFixed(3)}_${rb.toFixed(3)}_${h.toFixed(3)}_${seg}`;
    let g = geoCache.get(key);
    if (!g) {
      g = new THREE.CylinderGeometry(rt, rb, h, seg);
      geoCache.set(key, g);
    }
    addGeo(g, mat, x, y, z, rx, ry, rz, 1, 1, 1, ink);
  }

  /**
   * True 3D sinusoidal corrugated sheet geometry (not a flat box!).
   */
  function corrugatedSheet(w, d, x, y, z, mat, rx = 0, ry = 0, rz = 0) {
    const segX = Math.max(8, Math.round(w / 0.14));
    const g = new THREE.PlaneGeometry(w, d, segX, 1);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i);
      p.setY(i, Math.sin(px * 26.0) * 0.028);
    }
    g.computeVertexNormals();
    addGeo(g, mat, x, y, z, rx, ry, rz, 1, 1, 1, false);
  }

  /**
   * Wavy draped striped canvas awning with scalloped edge skirt.
   */
  function drapedAwning(w, d, x, y, z, mat, tiltX = 0.28) {
    const g = new THREE.PlaneGeometry(w, d, 10, 4);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i);
      const pz = p.getZ(i);
      const sag = -Math.sin(((pz + d * 0.5) / d) * Math.PI) * 0.07;
      const wave = Math.sin(px * 6.5) * 0.022;
      p.setY(i, sag + wave);
    }
    g.computeVertexNormals();
    addGeo(g, mat, x, y, z, tiltX, 0, 0, 1, 1, 1, true);
  }

  function stoneCourse(x1, z1, x2, z2, baseY, height, depth, seed = 1) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const rows = Math.max(1, Math.round(height / 0.24));
    const rowH = height / rows;
    for (let r = 0; r < rows; r++) {
      const cols = Math.max(2, Math.round(len / 0.42));
      const colL = len / cols;
      for (let c = 0; c < cols; c++) {
        const j = hash2(seed + r * 11 + c, r * 3);
        const lz = -len * 0.5 + (c + 0.5) * colL + (r % 2 === 0 ? 0.06 : -0.06);
        const lx = (j - 0.5) * 0.05;
        const midX = (x1 + x2) * 0.5 + Math.sin(angle) * lz + Math.cos(angle) * lx;
        const midZ = (z1 + z2) * 0.5 + Math.cos(angle) * lz - Math.sin(angle) * lx;
        const stMat = j > 0.62 ? mats.stoneDark : mats.stone;
        box(depth + (j - 0.5) * 0.07, rowH * 0.92, colL * 0.94, midX, baseY + (r + 0.5) * rowH, midZ, stMat, 0, angle, 0, true);
      }
    }
  }

  function compile(name = 'DetailPart') {
    const group = new THREE.Group();
    group.name = name;
    for (const [mat, list] of buckets.entries()) {
      const merged = mergeGeometries(list, false);
      if (!merged) continue;
      const m = new THREE.Mesh(merged, mat);
      m.castShadow = mat !== mats.glass;
      m.receiveShadow = true;
      group.add(m);
    }
    if (edgeGeos.length > 0 && mats.inkLine) {
      const mergedEdges = mergeGeometries(edgeGeos, false);
      if (mergedEdges) {
        group.add(new THREE.LineSegments(mergedEdges, mats.inkLine));
      }
    }
    return group;
  }

  return { addGeo, box, cyl, corrugatedSheet, drapedAwning, stoneCourse, compile };
}

// =========================================================================
// REUSABLE WALLS, ROOFING, GABLES & FURNITURE BUILDERS
// =========================================================================
export function pushLocalCollider(list, groupX, groupZ, groupRy, ox, oz, r) {
  const c = Math.cos(groupRy);
  const s = Math.sin(groupRy);
  list.push({
    ox: groupX + ox * c + oz * s,
    oz: groupZ - ox * s + oz * c,
    r
  });
}

export function addWindowCutout(b, mats, x, y, z, w, h, ry, broken = true) {
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  const put = (mat, lw, lh, ld, lx, ly, lz, rz = 0) => {
    const wx = x + lx * c + lz * s;
    const wz = z - lx * s + lz * c;
    b.box(lw, lh, ld, wx, y + ly, wz, mat, 0, ry, rz, true);
  };
  put(mats.plankDark, w + 0.18, 0.10, 0.34, 0, h * 0.5, 0);
  put(mats.plankDark, w + 0.24, 0.12, 0.40, 0, -h * 0.5, 0);
  put(mats.plankDark, 0.10, h, 0.34, -w * 0.5, 0, 0);
  put(mats.plankDark, 0.10, h, 0.34, w * 0.5, 0, 0);
  put(mats.plankDark, 0.05, h - 0.1, 0.08, 0, 0, 0);
  put(mats.plankDark, w - 0.1, 0.05, 0.08, 0, 0.06, 0);
  // Slatted shutters
  put(mats.furniture, w * 0.36, h * 0.92, 0.05, -w * 0.72, 0, 0.16, broken ? 0.08 : 0);
  if (!broken || hash2(x * 3, z * 3) > 0.32) {
    put(mats.furniture, w * 0.36, h * 0.92, 0.05, w * 0.72, 0, 0.16, broken ? -0.11 : 0);
  }
}

export function addDetailedWall(b, colliders, gx, gz, gry, mats, x1, z1, x2, z2, baseY, h, thick, mat, doorGap = 0, windowGap = 0) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const angle = Math.atan2(dx, dz);
  const mx = (x1 + x2) * 0.5;
  const mz = (z1 + z2) * 0.5;
  const sn = Math.sin(angle);
  const cs = Math.cos(angle);

  const place = (m, lw, lh, ld, ly, lz, bev = false) => {
    b.box(lw, lh, ld, mx + sn * lz, baseY + ly, mz + cs * lz, m, 0, angle, 0, bev);
  };

  if (doorGap > 0) {
    const seg = (len - doorGap) * 0.5;
    if (seg > 0.12) {
      place(mat, thick, h, seg, h * 0.5, -(doorGap * 0.5 + seg * 0.5));
      place(mat, thick, h, seg, h * 0.5, doorGap * 0.5 + seg * 0.5);
      const lintelH = Math.max(0.45, h - 2.30);
      place(mat, thick, lintelH, doorGap + 0.12, h - lintelH * 0.5, 0);
    }
    // Door casing + ajar plank door
    place(mats.plankDark, thick + 0.08, 2.32, 0.12, 1.16, -doorGap * 0.5, true);
    place(mats.plankDark, thick + 0.08, 2.32, 0.12, 1.16, doorGap * 0.5, true);
    place(mats.plankDark, thick + 0.10, 0.14, doorGap + 0.24, 2.32, 0, true);
    for (const sign of [-1, 1]) {
      const steps = Math.max(1, Math.round(seg / 1.3));
      for (let i = 0; i < steps; i++) {
        const lz = sign * (doorGap * 0.5 + (i + 0.5) * (seg / steps));
        pushLocalCollider(colliders, gx, gz, gry, mx + sn * lz, mz + cs * lz, 0.52);
      }
    }
  } else if (windowGap > 0) {
    const sideLen = (len - windowGap) * 0.5;
    place(mat, thick, h, sideLen, h * 0.5, -(windowGap * 0.5 + sideLen * 0.5));
    place(mat, thick, h, sideLen, h * 0.5, windowGap * 0.5 + sideLen * 0.5);
    place(mat, thick, 1.05, windowGap + 0.12, 0.525, 0);
    const topH = Math.max(0.40, h - 2.18);
    place(mat, thick, topH, windowGap + 0.12, h - topH * 0.5, 0);
    addWindowCutout(b, mats, mx, baseY + 1.60, mz, windowGap, 1.12, angle + Math.PI * 0.5, true);
    const steps = Math.max(2, Math.round(len / 1.4));
    for (let i = 0; i < steps; i++) {
      const lz = -len * 0.5 + (i + 0.5) * (len / steps);
      pushLocalCollider(colliders, gx, gz, gry, mx + sn * lz, mz + cs * lz, 0.52);
    }
  } else {
    place(mat, thick, h, len, h * 0.5, 0);
    const steps = Math.max(2, Math.round(len / 1.4));
    for (let i = 0; i < steps; i++) {
      const lz = -len * 0.5 + (i + 0.5) * (len / steps);
      pushLocalCollider(colliders, gx, gz, gry, mx + sn * lz, mz + cs * lz, 0.52);
    }
  }

  // Timber skirting, top plate & exterior vertical stud ribs
  place(mats.plankDark, thick + 0.07, 0.14, len + 0.04, 0.07, 0, true);
  place(mats.plankDark, thick + 0.08, 0.16, len + 0.04, h - 0.05, 0, true);
  const studs = Math.max(2, Math.floor(len / 1.7));
  for (let i = 1; i < studs; i++) {
    const lz = -len * 0.5 + (i / studs) * len;
    if (doorGap > 0 && Math.abs(lz) < doorGap * 0.55) continue;
    if (windowGap > 0 && Math.abs(lz) < windowGap * 0.55) continue;
    place(mats.plankDark, thick + 0.07, h, 0.11, h * 0.5, lz, false);
  }
}

export function addDetailedGableWall(b, spanW, riseH, thickZ, x, baseY, z, mat, trimMat) {
  const shape = new THREE.Shape();
  shape.moveTo(-spanW * 0.5, 0);
  shape.lineTo(spanW * 0.5, 0);
  shape.lineTo(0, riseH);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickZ, bevelEnabled: false });
  geo.translate(0, 0, -thickZ * 0.5);
  b.addGeo(geo, mat, x, baseY, z, 0, 0, 0, 1, 1, 1, true);
  b.box(0.14, riseH, thickZ + 0.06, x, baseY + riseH * 0.5, z, trimMat);
}

/**
 * Hand-crafted broken timber & corrugated-tin gable roof with exposed beams, rafters, holes & loose planks.
 */
export function addHandcraftedBrokenRoof(b, w, d, wallTopY, ridgeRise, matShingle, matTin, mats, seed = 1) {
  const over = 0.55;
  const hw = w * 0.5 + over;
  const hd = d * 0.5 + over;
  const slopeLen = Math.hypot(hw, ridgeRise);
  const ang = Math.atan2(ridgeRise, hw);
  const midY = wallTopY + ridgeRise * 0.5;

  // Heavy ridge timber + longitudinal purlins
  b.box(0.22, 0.24, d + over * 2.2, 0, wallTopY + ridgeRise - 0.04, 0, mats.plankDark, 0, 0, 0, true);
  for (const frac of [0.35, 0.72]) {
    for (const s of [-1, 1]) {
      b.box(0.14, 0.14, d + over * 2.1, s * hw * frac, wallTopY + ridgeRise * (1 - frac) - 0.07, 0, mats.plankDark);
    }
  }

  // Individual sloped rafters + interior ceiling joists
  const rafterCount = Math.max(6, Math.round(d / 1.1));
  for (let i = 0; i <= rafterCount; i++) {
    const z = -hd + 0.15 + (i / rafterCount) * (d + over * 1.7);
    const brokenL = hash2(seed + i, 3) < 0.18;
    const brokenR = hash2(seed + i, 9) < 0.18;
    b.box(brokenL ? slopeLen * 0.55 : slopeLen, 0.14, 0.12, brokenL ? -hw * 0.75 : -hw * 0.5, midY - (brokenL ? ridgeRise * 0.22 : 0.04), z, mats.plankDark, 0, 0, ang);
    b.box(brokenR ? slopeLen * 0.55 : slopeLen, 0.14, 0.12, brokenR ? hw * 0.75 : hw * 0.5, midY - (brokenR ? ridgeRise * 0.22 : 0.04), z, mats.plankDark, 0, 0, -ang);
    if (i > 0 && i < rafterCount && i % 2 === 0) {
      b.box(w - 0.3, 0.14, 0.14, 0, wallTopY - 0.06, z, mats.plankDark);
    }
  }

  // Layered roof courses (3D corrugated tin panels + shingle plank slats with jagged gaps!)
  const cols = 8;
  const colD = (d + over * 2.0) / cols;
  for (const side of [-1, 1]) {
    for (let c = 0; c < cols; c++) {
      for (let tier = 0; tier < 3; tier++) {
        const rnd = hash2(seed * 29 + c * 5 + tier, side + 11);
        if (rnd < 0.30) continue; // Daylight roof hole exposing interior rafters!
        const z = -hd + (c + 0.5) * colD;
        const frac = 0.17 + tier * 0.33;
        const cx = side * hw * frac;
        const cy = wallTopY + ridgeRise * (1 - frac) + 0.08;
        if (rnd > 0.66) {
          b.corrugatedSheet(slopeLen * 0.36, colD * 0.98, cx, cy + 0.02, z, matTin, 0, (rnd - 0.5) * 0.05, -side * ang);
        } else {
          b.box(slopeLen * 0.36, 0.07, colD * 0.96, cx, cy, z, matShingle, 0, (rnd - 0.5) * 0.04, -side * ang);
        }
      }
    }
  }
}

/**
 * Multi-board planked porch/floor surface so individual boards & gaps catch shadows!
 */
export function addPlankedDeck(b, w, d, x, y, z, mat, boardsAlongZ = true) {
  const count = Math.max(4, Math.round((boardsAlongZ ? d : w) / 0.32));
  const step = (boardsAlongZ ? d : w) / count;
  for (let i = 0; i < count; i++) {
    const off = -(boardsAlongZ ? d : w) * 0.5 + (i + 0.5) * step;
    if (boardsAlongZ) {
      b.box(w, 0.09, step * 0.91, x, y, z + off, mat, 0, 0, 0, false, false);
    } else {
      b.box(step * 0.91, 0.09, d, x + off, y, z, mat, 0, 0, 0, false, false);
    }
  }
}

export function addDetailedBed(b, x, y, z, ry, mats) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const put = (m, w, h, d, lx, ly, lz, bev = true) =>
    b.box(w, h, d, x + lx * c + lz * s, y + ly, z - lx * s + lz * c, m, 0, ry, 0, bev);
  for (const [px, pz] of [[-0.58, -0.96], [0.58, -0.96], [-0.58, 0.96], [0.58, 0.96]]) {
    put(mats.plankDark, 0.11, pz < 0 ? 1.06 : 0.70, 0.11, px, pz < 0 ? 0.53 : 0.35, pz);
  }
  put(mats.furniture, 1.12, 0.44, 0.08, 0, 0.74, -0.96);
  put(mats.furniture, 1.18, 0.16, 1.92, 0, 0.30, 0);
  put(mats.mattress, 1.10, 0.22, 1.84, 0, 0.48, 0);
  put(mats.blanket, 1.13, 0.12, 1.12, 0, 0.55, 0.34);
  put(mats.pillow, 0.76, 0.13, 0.38, 0, 0.64, -0.68);
}

export function addDetailedTableAndChairs(b, x, y, z, w, d, ry, mats, chairs = true) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const put = (m, lw, lh, ld, lx, ly, lz, bev = true) =>
    b.box(lw, lh, ld, x + lx * c + lz * s, y + ly, z - lx * s + lz * c, m, 0, ry, 0, bev);
  put(mats.furniture, w, 0.09, d, 0, 0.78, 0);
  put(mats.plankDark, w - 0.14, 0.10, d - 0.14, 0, 0.70, 0);
  for (const sx of [-w * 0.42, w * 0.42]) {
    for (const sz of [-d * 0.42, d * 0.42]) put(mats.plankDark, 0.09, 0.74, 0.09, sx, 0.37, sz);
  }
  // Lantern + book on table
  b.cyl(0.09, 0.11, 0.22, x + 0.18 * c, y + 0.93, z - 0.18 * s, mats.amberGlow, 8);
  put(mats.barnRed, 0.26, 0.06, 0.20, -0.22, 0.85, 0.06);

  if (chairs) {
    for (const side of [-1, 1]) {
      const cz = side * (d * 0.5 + 0.36);
      put(mats.furniture, 0.44, 0.07, 0.44, 0, 0.45, cz);
      for (const cx of [-0.17, 0.17]) {
        for (const kz of [-0.17, 0.17]) put(mats.plankDark, 0.06, 0.44, 0.06, cx, 0.22, cz + kz);
      }
      put(mats.plankDark, 0.44, 0.50, 0.06, 0, 0.72, cz + side * 0.19);
    }
  }
}

export function addStockedShelfUnit(b, x, y, z, w, h, ry, mats) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const put = (m, lw, lh, ld, lx, ly, lz) =>
    b.box(lw, lh, ld, x + lx * c + lz * s, y + ly, z - lx * s + lz * c, m, 0, ry, 0, true);
  put(mats.plankDark, w, h, 0.07, 0, h * 0.5, -0.22);
  put(mats.plankDark, 0.09, h, 0.48, -w * 0.48, h * 0.5, 0);
  put(mats.plankDark, 0.09, h, 0.48, w * 0.48, h * 0.5, 0);
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const sy = 0.22 + i * ((h - 0.35) / (tiers - 1));
    put(mats.furniture, w - 0.10, 0.07, 0.46, 0, sy, 0);
    if (i < tiers - 1) {
      for (let j = -2; j <= 2; j++) {
        const k = hash2(i * 7 + j, Math.round(x * 3 + z));
        if (k > 0.26) {
          const im = k > 0.72 ? mats.carRed : (k > 0.5 ? mats.cream : mats.carBlue);
          const lx = j * (w * 0.18), lz = 0.03;
          b.cyl(0.10, 0.10, 0.25, x + lx * c + lz * s, y + sy + 0.16, z - lx * s + lz * c, im, 8);
        }
      }
    }
  }
}

export function addDetailedCrate(b, x, y, z, ry, mats, s = 1.0) {
  const c = Math.cos(ry), sn = Math.sin(ry);
  const put = (m, lw, lh, ld, lx, ly, lz, rz = 0) =>
    b.box(lw * s, lh * s, ld * s, x + (lx * c + lz * sn) * s, y + ly * s, z + (-lx * sn + lz * c) * s, m, 0, ry, rz, true);
  put(mats.furniture, 0.86, 0.72, 0.86, 0, 0.36, 0);
  put(mats.plankDark, 0.92, 0.10, 0.92, 0, 0.68, 0);
  put(mats.plankDark, 0.92, 0.10, 0.92, 0, 0.08, 0);
  put(mats.plankDark, 0.94, 0.09, 0.09, 0, 0.38, 0.44, 0.7);
  put(mats.plankDark, 0.94, 0.09, 0.09, 0, 0.38, -0.44, -0.7);
}

export function addDetailedBarrel(b, x, y, z, mats, s = 1.0) {
  b.cyl(0.36 * s, 0.32 * s, 0.94 * s, x, y + 0.47 * s, z, mats.plankWarm, 12);
  b.cyl(0.38 * s, 0.38 * s, 0.08 * s, x, y + 0.18 * s, z, mats.metal, 12);
  b.cyl(0.38 * s, 0.38 * s, 0.08 * s, x, y + 0.76 * s, z, mats.metal, 12);
}
