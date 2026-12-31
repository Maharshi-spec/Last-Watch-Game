import * as THREE from 'three';

export const SOUTH_REACH_CONSTANTS = {
  HALF_X: 12.0,
  HALF_Z: 8.0,
  GATE_MIN_X: -4.0,
  GATE_MAX_X: -0.4,
  GATE_Z: 8.0,
  STATION_FLOOR_Y: 0.45,
  SHED_FLOOR_Y: 0.28,
  TOWER_HEIGHT: 14.4
};

let cachedTextures = null;

function makeTex(w, h, fn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  fn(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function drawSectorMap(ctx, w, h) {
  ctx.fillStyle = '#e8dab9';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(130, 108, 78, 0.28)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= w; x += w / 8) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let y = 0; y <= h; y += h / 5) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  ctx.strokeStyle = '#c0a374';
  ctx.lineWidth = 2;
  for (let r = 24; r < 160; r += 24) {
    ctx.beginPath(); ctx.ellipse(w * 0.25, h * 0.30, r * 1.15, r * 0.70, 0.2, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(w * 0.76, h * 0.36, r * 0.92, r * 0.62, -0.25, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = '#6b94a8';
  ctx.beginPath(); ctx.ellipse(w * 0.74, h * 0.76, w * 0.12, h * 0.11, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#486c7d'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = '#b5482e'; ctx.lineWidth = 3.5; ctx.setLineDash([9, 6]);
  ctx.beginPath(); ctx.moveTo(w * 0.25, h * 0.30); ctx.lineTo(w * 0.48, h * 0.68); ctx.lineTo(w * 0.76, h * 0.36); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#b5482e';
  ctx.font = `bold ${Math.round(w * 0.032)}px sans-serif`;
  ctx.textAlign = 'center';
  for (const [px, py, lbl] of [
    [w * 0.25, h * 0.30, 'WATCHPOST NORTH'],
    [w * 0.76, h * 0.36, 'FALLEN RIDGE'],
    [w * 0.48, h * 0.68, 'SOUTH REACH']
  ]) {
    ctx.beginPath(); ctx.arc(px, py, w * 0.014, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a1e16';
    ctx.fillText(lbl, px, py - w * 0.025);
    ctx.fillStyle = '#b5482e';
  }
}

export function getSouthReachTextures() {
  if (cachedTextures) return cachedTextures;

  const mapWallTex = makeTex(512, 310, drawSectorMap);

  const signWelcomeTex = makeTex(512, 140, (ctx, w, h) => {
    ctx.fillStyle = '#4a3222'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 8; ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#f4ebd8'; ctx.font = 'bold 42px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('SOUTH REACH', w / 2, 66);
    ctx.fillStyle = '#e8a840'; ctx.font = 'bold 24px sans-serif';
    ctx.fillText('SECTOR 4  ·  ELEV 1,420 M', w / 2, 108);
  });

  const signHVTex = makeTex(256, 160, (ctx, w, h) => {
    ctx.fillStyle = '#e5a922'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#1f1c1a'; ctx.lineWidth = 10; ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#1f1c1a'; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('HIGH', w / 2, 66);
    ctx.fillText('VOLTAGE', w / 2, 114);
  });

  const crtRadarTex = makeTex(256, 192, (ctx, w, h) => {
    ctx.fillStyle = '#0e2017'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#38d178'; ctx.lineWidth = 2;
    for (let r = 24; r <= 78; r += 26) { ctx.beginPath(); ctx.arc(128, 96, r, 0, Math.PI * 2); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(36, 96); ctx.lineTo(220, 96); ctx.moveTo(128, 12); ctx.lineTo(128, 180); ctx.stroke();
    ctx.fillStyle = '#68f29e'; ctx.beginPath(); ctx.arc(162, 64, 5, 0, Math.PI * 2); ctx.fill();
  });

  const crtWaveTex = makeTex(256, 192, (ctx, w, h) => {
    ctx.fillStyle = '#1f1810'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f2b632'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 14; x < w - 14; x += 6) {
      const y = 96 + Math.sin(x * 0.14) * 34 * Math.sin(x * 0.02);
      if (x === 14) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = '#f2b632'; ctx.font = 'bold 17px monospace';
    ctx.fillText('CH-04  168.4 MHz', 18, 30);
  });

  const posterTex = makeTex(200, 260, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h * 0.7);
    g.addColorStop(0, '#f4cf72'); g.addColorStop(0.55, '#e88246'); g.addColorStop(1, '#b84730');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff0c2'; ctx.beginPath(); ctx.arc(100, 108, 32, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a2426';
    ctx.beginPath(); ctx.moveTo(0, 185); ctx.lineTo(75, 130); ctx.lineTo(145, 165); ctx.lineTo(200, 128); ctx.lineTo(200, 260); ctx.lineTo(0, 260); ctx.fill();
    ctx.fillStyle = '#291518'; ctx.fillRect(0, 210, w, 50);
    ctx.fillStyle = '#f5e8d2'; ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('SOUTH REACH', 100, 240);
  });

  const blueprintTex = makeTex(256, 180, (ctx, w, h) => {
    ctx.fillStyle = '#26496b'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(225, 240, 255, 0.75)'; ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, w - 32, h - 32);
    ctx.strokeRect(42, 42, 95, 95);
    ctx.beginPath(); ctx.arc(185, 90, 38, 0, Math.PI * 2); ctx.stroke();
  });

  const plateTex = makeTex(192, 96, (ctx, w, h) => {
    ctx.fillStyle = '#f2ede0'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#35312c'; ctx.lineWidth = 6; ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#241f1b'; ctx.font = 'bold 46px monospace'; ctx.textAlign = 'center';
    ctx.fillText('SR-04', w / 2, 64);
  });

  const clockTex = makeTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f2e8d4'; ctx.beginPath(); ctx.arc(128, 128, 122, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#342419'; ctx.lineWidth = 8; ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.strokeStyle = i % 3 === 0 ? '#2b1d14' : '#6c5646';
      ctx.lineWidth = i % 3 === 0 ? 7 : 4;
      ctx.beginPath();
      ctx.moveTo(128 + Math.sin(a) * 90, 128 - Math.cos(a) * 90);
      ctx.lineTo(128 + Math.sin(a) * 110, 128 - Math.cos(a) * 110);
      ctx.stroke();
    }
  });

  cachedTextures = {
    mapWallTex,
    signWelcomeTex,
    signHVTex,
    crtRadarTex,
    crtWaveTex,
    posterTex,
    blueprintTex,
    plateTex,
    clockTex
  };
  return cachedTextures;
}

/**
 * Returns local-space floor height inside the 24 x 16 m South Reach Station compound.
 */
export function resolveSouthReachSurfaceY(x, z) {
  const { STATION_FLOOR_Y, SHED_FLOOR_Y } = SOUTH_REACH_CONSTANTS;
  if (
    (x >= -6.4 && x <= 3.6 && z >= -6.0 && z <= -1.2) ||
    (x >= -0.4 && x <= 3.6 && z >= -1.2 && z <= 2.0) ||
    (x >= -5.2 && x <= -0.4 && z >= -1.2 && z <= 1.0)
  ) {
    return STATION_FLOOR_Y;
  }
  if (x >= -3.55 && x <= -2.05 && z > 1.0 && z <= 1.92) {
    return (1 - (z - 1.0) / 0.92) * STATION_FLOOR_Y;
  }
  if (x >= 5.6 && x <= 10.2 && z >= 1.8 && z <= 5.6) {
    return SHED_FLOOR_Y;
  }
  return 0.0;
}

function geoTris(g) {
  return g.index ? g.index.count / 3 : g.attributes.position.count / 3;
}

function createExtrudedTriGeo(pts2D, thickness) {
  const s = new THREE.Shape();
  s.moveTo(pts2D[0][0], pts2D[0][1]);
  s.lineTo(pts2D[1][0], pts2D[1][1]);
  s.lineTo(pts2D[2][0], pts2D[2][1]);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: thickness, bevelEnabled: false });
  g.translate(0, 0, -thickness / 2);
  return g;
}

/**
 * Builds the 24.0 x 16.0 m South Reach Station compound:
 * L-shaped Ranger Station, Storage Cabin with lean-to & workshop interior,
 * 4x4 Ranger Utility SUV ("SR-04"), 14.4 m Communications Radio Tower,
 * perimeter fence, double gate, flagpole, chimney smoke, and dust motes.
 */
export function createSouthReachStation(options = {}) {
  const decorate = options.decorate || (m => m);
  const enablePointLights = options.enablePointLights ?? true;
  const tex = getSouthReachTextures();

  const flat = (hex, opts = {}) => decorate(new THREE.MeshStandardMaterial({
    color: hex,
    flatShading: true,
    roughness: opts.roughness ?? 0.89,
    metalness: opts.metalness ?? 0.05,
    side: opts.double ? THREE.DoubleSide : THREE.FrontSide
  }));

  const MAT = {
    dirt: flat('#b68e66', { roughness: 0.96 }),
    dirtLight: flat('#c6a17a', { roughness: 0.96 }),
    dirtDark: flat('#9d7752', { roughness: 0.96 }),
    padRim: flat('#6c5642', { roughness: 0.95 }),
    boulder: flat('#7d756f', { roughness: 0.94 }),
    trim: flat('#3d281b', { roughness: 0.90 }),
    wainscot: flat('#704a31'),
    butcher: flat('#9c6b43', { roughness: 0.82 }),
    plaster: flat('#dcd0bc', { roughness: 0.94 }),
    whiteInst: flat('#ffffff', { roughness: 0.88 }),
    concrete: flat('#8e8a83', { roughness: 0.95 }),
    galv: flat('#8d9398', { roughness: 0.56, metalness: 0.36 }),
    steel: flat('#4a4e52', { roughness: 0.62, metalness: 0.34 }),
    iron: flat('#2a2726', { roughness: 0.64, metalness: 0.34 }),
    chrome: flat('#cfd4d8', { roughness: 0.25, metalness: 0.72 }),
    dishWhite: flat('#dfd9cf', { roughness: 0.60, metalness: 0.14, double: true }),
    suvBody: flat('#8d7f5d', { roughness: 0.68, metalness: 0.14 }),
    suvStripe: flat('#f2ede0', { roughness: 0.72 }),
    suvSeat: flat('#574435', { roughness: 0.90 }),
    rubber: flat('#28282a', { roughness: 0.95 }),
    olive: flat('#596645'),
    sage: flat('#6f7e68'),
    rust: flat('#b5482e'),
    teal: flat('#4c7a76'),
    greenLamp: flat('#2d6b4c', { roughness: 0.45 }),
    mustard: flat('#d9a438'),
    blueDrum: flat('#46657c'),
    cream: flat('#ebe2d1'),
    burlap: flat('#b89f74', { roughness: 0.96 }),
    brass: flat('#cfa042', { roughness: 0.40, metalness: 0.48 }),
    glass: new THREE.MeshStandardMaterial({
      color: '#a8d4e8',
      emissive: '#f5b841',
      emissiveIntensity: 0.14,
      transparent: true,
      opacity: 0.38,
      roughness: 0.10,
      metalness: 0.25,
      depthWrite: false,
      side: THREE.DoubleSide
    }),
    suvGlass: new THREE.MeshStandardMaterial({
      color: '#2c3d4a',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      roughness: 0.12,
      side: THREE.DoubleSide
    }),
    glow: new THREE.MeshStandardMaterial({
      color: '#ffe082', emissive: '#ffad33', emissiveIntensity: 1.9, flatShading: true, roughness: 0.25
    }),
    tailRed: new THREE.MeshStandardMaterial({
      color: '#d93829', emissive: '#ff2b1a', emissiveIntensity: 0.8, flatShading: true
    }),
    ember: new THREE.MeshStandardMaterial({
      color: '#ff9633', emissive: '#ff4d14', emissiveIntensity: 2.2, flatShading: true, roughness: 0.3
    }),
    beaconRed: new THREE.MeshStandardMaterial({
      color: '#ff3b30', emissive: '#ff261b', emissiveIntensity: 2.2, flatShading: true
    }),
    ledGreen: new THREE.MeshStandardMaterial({
      color: '#4ade80', emissive: '#22c55e', emissiveIntensity: 1.2, flatShading: true
    }),
    smoke: flat('#b8b2ac', { roughness: 0.96 })
  };

  const edgeMat = new THREE.LineBasicMaterial({ color: '#241712', transparent: true, opacity: 0.46 });

  let totalTris = 0;
  let instancedBatches = 0;
  let totalInstances = 0;
  const allEdges = [];

  function addPart(geo, mat, parent, opts = {}) {
    const m = new THREE.Mesh(geo, mat);
    if (opts.pos) m.position.set(...opts.pos);
    if (opts.rot) m.rotation.set(...opts.rot);
    if (opts.scale) m.scale.set(...opts.scale);
    m.castShadow = opts.castShadow ?? true;
    m.receiveShadow = opts.receiveShadow ?? true;
    parent.add(m);
    if (!opts.noCount) totalTris += geoTris(geo);
    if (opts.edge !== false && !mat.transparent) {
      const line = new THREE.LineSegments(new THREE.EdgesGeometry(geo, opts.edgeAngle ?? 26), edgeMat);
      m.add(line);
      allEdges.push(line);
    }
    return m;
  }

  function addBox(x0, x1, y0, y1, z0, z1, mat, parent, opts = {}) {
    const w = Math.abs(x1 - x0);
    const h = Math.abs(y1 - y0);
    const d = Math.abs(z1 - z0);
    if (w < 0.002 || h < 0.002 || d < 0.002) return null;
    return addPart(new THREE.BoxGeometry(w, h, d), mat, parent, {
      ...opts,
      pos: [(x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5]
    });
  }

  function addBeam(a, b, w, d, mat, parent, opts = {}) {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const dir = new THREE.Vector3().subVectors(vb, va);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(va, vb).multiplyScalar(0.5);
    const m = addPart(new THREE.BoxGeometry(w, len, d), mat, parent, opts);
    m.position.copy(mid);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return m;
  }

  function addInstanced(geo, mat, matrices, parent, opts = {}) {
    if (!matrices.length) return null;
    const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
    inst.castShadow = opts.castShadow ?? true;
    inst.receiveShadow = opts.receiveShadow ?? true;
    matrices.forEach((m, i) => inst.setMatrixAt(i, m));
    if (opts.colors) {
      const c = new THREE.Color();
      opts.colors.forEach((hex, i) => inst.setColorAt(i, c.set(hex)));
      inst.instanceColor.needsUpdate = true;
    }
    inst.instanceMatrix.needsUpdate = true;
    parent.add(inst);
    instancedBatches++;
    totalInstances += matrices.length;
    if (!opts.noCount) totalTris += geoTris(geo) * matrices.length;
    return inst;
  }

  const dummy = new THREE.Object3D();
  function makeMat(pos, rot = [0, 0, 0], scale = [1, 1, 1]) {
    dummy.position.set(...pos);
    dummy.rotation.set(...rot);
    dummy.scale.set(...scale);
    dummy.updateMatrix();
    return dummy.matrix.clone();
  }

  // Clean wall builder partitioning wall slabs and clapboards strictly around openings
  const clapCols = ['#8c6244', '#7d563b', '#996e4f', '#6f4b33'];
  const clapGeo = new THREE.BoxGeometry(1, 0.165, 0.028);

  function buildWallWithOpenings({
    axis, fixed, start, end, y0, y1, thickness = 0.14,
    openings = [], inSide = 1, parent,
    clapM, clapC, upperMat = MAT.plaster, lowerMat = MAT.wainscot,
    wainscotY = 1.25, shutters = false
  }) {
    const out = -inSide;
    const sorted = [...openings].sort((p, q) => (p.c - p.w / 2) - (q.c - q.w / 2));

    const putBand = (s, e, b0, b1) => {
      const len = e - s;
      const h = b1 - b0;
      if (len < 0.015 || h < 0.015) return;
      if (axis === 'z') {
        if (b0 < wainscotY) addBox(s, e, b0, Math.min(b1, wainscotY), fixed - thickness / 2, fixed + thickness / 2, lowerMat, parent, { edge: false });
        if (b1 > wainscotY) addBox(s, e, Math.max(b0, wainscotY), b1, fixed - thickness / 2, fixed + thickness / 2, upperMat, parent, { edge: false });
        for (let y = b0 + 0.085; y < b1 - 0.02; y += 0.165) {
          clapM.push(makeMat([(s + e) * 0.5, y, fixed + out * (thickness / 2 + 0.015)], [out * 0.07, 0, 0], [len, 1, 1]));
          clapC.push(clapCols[Math.abs(Math.floor(y * 9 + s * 3)) % clapCols.length]);
        }
      } else {
        if (b0 < wainscotY) addBox(fixed - thickness / 2, fixed + thickness / 2, b0, Math.min(b1, wainscotY), s, e, lowerMat, parent, { edge: false });
        if (b1 > wainscotY) addBox(fixed - thickness / 2, fixed + thickness / 2, Math.max(b0, wainscotY), b1, s, e, upperMat, parent, { edge: false });
        for (let y = b0 + 0.085; y < b1 - 0.02; y += 0.165) {
          clapM.push(makeMat([fixed + out * (thickness / 2 + 0.015), y, (s + e) * 0.5], [0, Math.PI / 2, -out * 0.07], [len, 1, 1]));
          clapC.push(clapCols[Math.abs(Math.floor(y * 9 + s * 3)) % clapCols.length]);
        }
      }
    };

    let cur = start;
    for (const op of sorted) {
      const a0 = op.c - op.w / 2;
      const a1 = op.c + op.w / 2;
      putBand(cur, a0, y0, y1);
      putBand(a0, a1, y0, op.y0);
      putBand(a0, a1, op.y1, y1);

      if (!op.door) {
        const midY = (op.y0 + op.y1) * 0.5;
        const h = op.y1 - op.y0;
        if (axis === 'z') {
          addPart(new THREE.PlaneGeometry(op.w - 0.04, h - 0.04), MAT.glass, parent, {
            pos: [op.c, midY, fixed], edge: false, castShadow: false
          });
          addBox(a0 - 0.06, a1 + 0.06, op.y0 - 0.05, op.y0, fixed - 0.12, fixed + 0.12, MAT.trim, parent);
          addBox(a0 - 0.06, a1 + 0.06, op.y1, op.y1 + 0.05, fixed - 0.10, fixed + 0.10, MAT.trim, parent);
          addBox(a0 - 0.05, a0, op.y0, op.y1, fixed - 0.09, fixed + 0.09, MAT.trim, parent, { edge: false });
          addBox(a1, a1 + 0.05, op.y0, op.y1, fixed - 0.09, fixed + 0.09, MAT.trim, parent, { edge: false });
          addBox(op.c - 0.018, op.c + 0.018, op.y0, op.y1, fixed - 0.025, fixed + 0.025, MAT.trim, parent, { edge: false });
          addBox(a0, a1, midY - 0.018, midY + 0.018, fixed - 0.025, fixed + 0.025, MAT.trim, parent, { edge: false });
          if (shutters) {
            addBox(a0 - 0.26, a0 - 0.05, op.y0, op.y1, fixed + out * 0.09, fixed + out * 0.12, MAT.sage, parent, { edge: false });
            addBox(a1 + 0.05, a1 + 0.26, op.y0, op.y1, fixed + out * 0.09, fixed + out * 0.12, MAT.sage, parent, { edge: false });
          }
        } else {
          addPart(new THREE.PlaneGeometry(op.w - 0.04, h - 0.04), MAT.glass, parent, {
            pos: [fixed, midY, op.c], rot: [0, Math.PI / 2, 0], edge: false, castShadow: false
          });
          addBox(fixed - 0.12, fixed + 0.12, op.y0 - 0.05, op.y0, a0 - 0.06, a1 + 0.06, MAT.trim, parent);
          addBox(fixed - 0.10, fixed + 0.10, op.y1, op.y1 + 0.05, a0 - 0.06, a1 + 0.06, MAT.trim, parent);
          addBox(fixed - 0.09, fixed + 0.09, op.y0, op.y1, a0 - 0.05, a0, MAT.trim, parent, { edge: false });
          addBox(fixed - 0.09, fixed + 0.09, op.y0, op.y1, a1, a1 + 0.05, MAT.trim, parent, { edge: false });
          addBox(fixed - 0.025, fixed + 0.025, op.y0, op.y1, op.c - 0.018, op.c + 0.018, MAT.trim, parent, { edge: false });
          addBox(fixed - 0.025, fixed + 0.025, midY - 0.018, midY + 0.018, a0, a1, MAT.trim, parent, { edge: false });
          if (shutters) {
            addBox(fixed + out * 0.09, fixed + out * 0.12, op.y0, op.y1, a0 - 0.26, a0 - 0.05, MAT.sage, parent, { edge: false });
            addBox(fixed + out * 0.09, fixed + out * 0.12, op.y0, op.y1, a1 + 0.05, a1 + 0.26, MAT.sage, parent, { edge: false });
          }
        }
      } else {
        if (axis === 'z') {
          addBox(a0 - 0.05, a0, op.y0, op.y1, fixed - 0.09, fixed + 0.09, MAT.trim, parent, { edge: false });
          addBox(a1, a1 + 0.05, op.y0, op.y1, fixed - 0.09, fixed + 0.09, MAT.trim, parent, { edge: false });
          addBox(a0 - 0.05, a1 + 0.05, op.y1, op.y1 + 0.05, fixed - 0.09, fixed + 0.09, MAT.trim, parent, { edge: false });
        } else {
          addBox(fixed - 0.09, fixed + 0.09, op.y0, op.y1, a0 - 0.05, a0, MAT.trim, parent, { edge: false });
          addBox(fixed - 0.09, fixed + 0.09, op.y0, op.y1, a1, a1 + 0.05, MAT.trim, parent, { edge: false });
          addBox(fixed - 0.09, fixed + 0.09, op.y1, op.y1 + 0.05, a0 - 0.05, a1 + 0.05, MAT.trim, parent, { edge: false });
        }
      }
      cur = a1;
    }
    putBand(cur, end, y0, y1);
  }

  const root = new THREE.Group();
  root.name = 'SouthReachStation';
  const worldRoot = new THREE.Group();
  worldRoot.name = 'SouthReachCompound';
  root.add(worldRoot);

  const roofFullGroups = [];
  const roofCutHideGroups = [];
  const interactables = [];

  function registerInteractable({ id, labelOn, labelOff, group, anchor, radius = 2.6 }) {
    const hlLines = [];
    const mats = new Set();
    group.traverse(obj => {
      if (obj.isMesh && obj.material && !obj.material.transparent) {
        if (!obj.userData.uniqueMat) {
          obj.material = obj.material.clone();
          obj.userData.uniqueMat = true;
        }
        mats.add(obj.material);
        const hlMat = new THREE.LineBasicMaterial({ color: '#F2B632', transparent: true, opacity: 0 });
        const line = new THREE.LineSegments(new THREE.EdgesGeometry(obj.geometry, 26), hlMat);
        line.scale.setScalar(1.018);
        obj.add(line);
        hlLines.push(hlMat);
        obj.userData.interactId = id;
      }
    });
    const it = {
      id,
      labelOn,
      labelOff: labelOff ?? labelOn,
      group,
      anchor: new THREE.Vector3(...anchor),
      radius,
      mats: [...mats],
      hlLines,
      glow: 0
    };
    interactables.push(it);
    return it;
  }

  const lamps = [];
  function buildLamp(parent, pos, intensity = 3.2, shadeMat = MAT.iron) {
    const g = new THREE.Group();
    g.position.set(...pos);
    parent.add(g);
    addPart(new THREE.ConeGeometry(0.13, 0.09, 8), shadeMat, g, { pos: [0, 0.08, 0] });
    const core = addPart(new THREE.CylinderGeometry(0.06, 0.055, 0.14, 6), MAT.glow.clone(), g, { pos: [0, -0.03, 0], castShadow: false });
    let light = null;
    if (enablePointLights) {
      light = new THREE.PointLight('#ffba49', intensity, 8.5, 1.6);
      light.position.set(0, -0.04, 0);
      g.add(light);
    }
    const obj = { group: g, light, core, baseInt: intensity, on: true };
    lamps.push(obj);
    return obj;
  }

  // ============================================================================
  // 1. COMPOUND BASE (24.0 x 16.0 m), DUCKBOARDS, FENCE, DOUBLE GATE & FLAGPOLE
  // ============================================================================
  addBox(-12.0, 12.0, -0.16, 0.0, -8.0, 8.0, MAT.dirt, worldRoot, { castShadow: false });
  addBox(-12.25, 12.25, -0.28, -0.16, -8.25, 8.25, MAT.padRim, worldRoot, { castShadow: false, edge: false });

  addPart(new THREE.CylinderGeometry(2.8, 3.0, 0.02, 10), MAT.dirtLight, worldRoot, { pos: [-2.2, 0.005, 5.2], scale: [1.1, 1, 1.3], castShadow: false, edge: false });
  addPart(new THREE.BoxGeometry(0.38, 0.014, 6.2), MAT.dirtDark, worldRoot, { pos: [-5.1, 0.007, 5.7], rot: [0, 0.62, 0], castShadow: false, edge: false });
  addPart(new THREE.BoxGeometry(0.38, 0.014, 6.2), MAT.dirtDark, worldRoot, { pos: [-3.9, 0.007, 6.3], rot: [0, 0.62, 0], castShadow: false, edge: false });

  const duckM = [];
  for (let z = 2.1; z <= 7.4; z += 0.28) duckM.push(makeMat([THREE.MathUtils.lerp(-2.8, -2.2, (z - 2.1) / 5.3), 0.03, z]));
  for (let x = -0.2; x <= 5.2; x += 0.28) duckM.push(makeMat([x, 0.03, THREE.MathUtils.lerp(2.6, 3.6, (x + 0.2) / 5.4)], [0, Math.PI / 2, 0]));
  for (let z = -3.4; z <= 2.4; z += 0.28) duckM.push(makeMat([4.65, 0.03, z]));
  addInstanced(new THREE.BoxGeometry(1.05, 0.045, 0.22), MAT.wainscot, duckM, worldRoot, { castShadow: false });

  const fPostM = [];
  const fPlinthM = [];
  const fRailM = [];
  function addFenceRun(x0, z0, x1, z1) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const segs = Math.max(1, Math.round(len / 2.2));
    const yaw = Math.atan2(x1 - x0, z1 - z0);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const px = THREE.MathUtils.lerp(x0, x1, t);
      const pz = THREE.MathUtils.lerp(z0, z1, t);
      fPlinthM.push(makeMat([px, 0.10, pz]));
      fPostM.push(makeMat([px, 0.68, pz]));
    }
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    fRailM.push(makeMat([mx, 0.52, mz], [0, yaw, 0], [1, 1, len]));
    fRailM.push(makeMat([mx, 1.00, mz], [0, yaw, 0], [1, 1, len]));
  }
  addFenceRun(-12, -8, 12, -8);
  addFenceRun(-12, 8, -12, -8);
  addFenceRun(12, -8, 12, 8);
  addFenceRun(-12, 8, -4.2, 8);
  addFenceRun(-0.2, 8, 12, 8);
  addInstanced(new THREE.BoxGeometry(0.30, 0.20, 0.30), MAT.concrete, fPlinthM, worldRoot, { castShadow: false });
  addInstanced(new THREE.BoxGeometry(0.18, 1.24, 0.18), MAT.trim, fPostM, worldRoot);
  addInstanced(new THREE.BoxGeometry(0.08, 0.11, 1), MAT.wainscot, fRailM, worldRoot);

  // Overhead Signboard Arch + Double Swinging Gate + Rural Mailbox + Flagpole
  for (const gx of [-4.25, -0.15]) {
    addBox(gx - 0.34, gx + 0.34, 0, 1.55, 7.66, 8.34, MAT.boulder, worldRoot);
    addBox(gx - 0.40, gx + 0.40, 1.55, 1.68, 7.60, 8.40, MAT.concrete, worldRoot);
    addBox(gx - 0.12, gx + 0.12, 1.68, 3.35, 7.88, 8.12, MAT.trim, worldRoot);
  }
  addBox(-4.45, 0.05, 3.25, 3.45, 7.84, 8.16, MAT.trim, worldRoot);
  addBox(-3.65, -0.75, 2.65, 3.25, 7.94, 8.06, MAT.trim, worldRoot);
  addPart(new THREE.PlaneGeometry(2.75, 0.54), decorate(new THREE.MeshStandardMaterial({ map: tex.signWelcomeTex, roughness: 0.88 })), worldRoot, { pos: [-2.2, 2.95, 8.07], edge: false, castShadow: false });

  const gateGroup = new THREE.Group();
  worldRoot.add(gateGroup);
  const gateLeafL = new THREE.Group();
  gateLeafL.position.set(-4.0, 0, 8.0);
  gateGroup.add(gateLeafL);
  const gateLeafR = new THREE.Group();
  gateLeafR.position.set(-0.4, 0, 8.0);
  gateGroup.add(gateLeafR);
  function buildGateLeaf(p, d) {
    addBox(d > 0 ? 0 : -1.78, d > 0 ? 1.78 : 0, 0.24, 0.36, -0.05, 0.05, MAT.iron, p);
    addBox(d > 0 ? 0 : -1.78, d > 0 ? 1.78 : 0, 1.05, 1.17, -0.05, 0.05, MAT.iron, p);
    addBox(d > 0 ? 0.04 : -0.14, d > 0 ? 0.14 : -0.04, 0.24, 1.17, -0.06, 0.06, MAT.trim, p);
    addBox(d > 0 ? 1.66 : -1.76, d > 0 ? 1.76 : -1.66, 0.24, 1.17, -0.06, 0.06, MAT.trim, p);
    addBeam([d * 0.12, 0.32, 0], [d * 1.68, 1.09, 0], 0.08, 0.08, MAT.wainscot, p, { edge: false });
    addBeam([d * 0.12, 1.09, 0], [d * 1.68, 0.32, 0], 0.08, 0.08, MAT.wainscot, p, { edge: false });
  }
  buildGateLeaf(gateLeafL, 1);
  buildGateLeaf(gateLeafR, -1);
  registerInteractable({
    id: 'gate',
    labelOn: 'Close Double Gate',
    labelOff: 'Open Double Gate',
    group: gateGroup,
    anchor: [-2.2, 0.85, 8.0],
    radius: 3.6
  });

  addBox(0.75, 0.85, 0, 1.08, 7.95, 8.05, MAT.trim, worldRoot);
  addBox(0.62, 0.98, 1.06, 1.28, 7.80, 8.22, MAT.steel, worldRoot);

  addPart(new THREE.CylinderGeometry(0.04, 0.07, 5.6, 8), MAT.chrome, worldRoot, { pos: [-5.6, 2.8, 1.4] });
  addPart(new THREE.SphereGeometry(0.08, 8, 6), MAT.brass, worldRoot, { pos: [-5.6, 5.64, 1.4], edge: false });
  const flagGeo = new THREE.PlaneGeometry(1.15, 0.56, 6, 2);
  flagGeo.translate(0.58, 0, 0);
  const flagBase = new Float32Array(flagGeo.attributes.position.array);
  addPart(flagGeo, MAT.rust, worldRoot, { pos: [-5.56, 5.25, 1.4], edge: false });

  // ============================================================================
  // 2. L-SHAPED RANGER STATION (North Wing + SE Wing + Inner-Corner Porch)
  // ============================================================================
  const stationRoot = new THREE.Group();
  worldRoot.add(stationRoot);
  const stRoofFull = new THREE.Group();
  const stRoofFront = new THREE.Group();
  const stRoofBack = new THREE.Group();
  const stFrontCut = new THREE.Group();
  stationRoot.add(stRoofFull, stFrontCut);
  stRoofFull.add(stRoofFront, stRoofBack);
  roofFullGroups.push(stRoofFull);
  roofCutHideGroups.push(stRoofFront, stFrontCut);

  const stPierM = [];
  for (const px of [-6.2, -3.7, -1.2, 1.2, 3.4]) for (const pz of [-5.8, -3.5, -1.3]) stPierM.push(makeMat([px, 0.22, pz]));
  for (const px of [-0.2, 1.6, 3.4]) for (const pz of [0.3, 1.8]) stPierM.push(makeMat([px, 0.22, pz]));
  for (const px of [-5.0, -2.8, -0.6]) stPierM.push(makeMat([px, 0.22, 0.85]));
  addInstanced(new THREE.BoxGeometry(0.34, 0.44, 0.34), MAT.concrete, stPierM, stationRoot, { castShadow: false });

  addBox(-6.4, 3.6, 0.32, 0.45, -6.0, -1.2, MAT.trim, stationRoot, { edge: false });
  addBox(-0.4, 3.6, 0.32, 0.45, -1.2, 2.0, MAT.trim, stationRoot, { edge: false });
  addBox(-5.2, -0.4, 0.32, 0.45, -1.2, 1.0, MAT.trim, stationRoot, { edge: false });

  const pineCols = ['#9e6f45', '#90623b', '#a8784d', '#865a36'];
  const flM = [];
  const flC = [];
  for (let r = 0; r < 16; r++) { flM.push(makeMat([-1.4, 0.458, -5.82 + r * 0.30], [0, 0, 0], [9.8, 1, 1])); flC.push(pineCols[r % 4]); }
  for (let r = 0; r < 10; r++) { flM.push(makeMat([1.6, 0.458, -1.05 + r * 0.30], [0, 0, 0], [3.85, 1, 1])); flC.push(pineCols[(r + 1) % 4]); }
  for (let r = 0; r < 7; r++) { flM.push(makeMat([-2.8, 0.458, -1.05 + r * 0.30], [0, 0, 0], [4.75, 1, 1])); flC.push(pineCols[(r + 2) % 4]); }
  addInstanced(new THREE.BoxGeometry(1, 0.025, 0.285), MAT.whiteInst, flM, stationRoot, { colors: flC, castShadow: false });

  const stClapM = [];
  const stClapC = [];
  const stCutClapM = [];
  const stCutClapC = [];
  buildWallWithOpenings({ axis: 'z', fixed: -5.93, start: -6.4, end: 3.6, y0: 0.45, y1: 2.68, inSide: 1, parent: stationRoot, clapM: stClapM, clapC: stClapC, shutters: true, openings: [{ c: -4.2, w: 1.35, y0: 1.28, y1: 2.22 }, { c: 1.6, w: 1.35, y0: 1.28, y1: 2.22 }] });
  buildWallWithOpenings({ axis: 'x', fixed: -6.33, start: -6.0, end: -1.2, y0: 0.45, y1: 2.68, inSide: 1, parent: stationRoot, clapM: stClapM, clapC: stClapC, shutters: true, openings: [{ c: -3.6, w: 1.35, y0: 1.28, y1: 2.22 }] });
  buildWallWithOpenings({ axis: 'x', fixed: 3.53, start: -6.0, end: 2.0, y0: 0.45, y1: 2.68, inSide: -1, parent: stationRoot, clapM: stClapM, clapC: stClapC, shutters: true, openings: [{ c: -3.5, w: 1.35, y0: 1.28, y1: 2.22 }, { c: 0.4, w: 1.35, y0: 1.28, y1: 2.22 }] });
  buildWallWithOpenings({ axis: 'z', fixed: -1.20, start: -6.4, end: -0.4, y0: 0.45, y1: 2.68, inSide: -1, parent: stFrontCut, clapM: stCutClapM, clapC: stCutClapC, shutters: true, openings: [{ c: -4.6, w: 1.25, y0: 1.28, y1: 2.22 }, { c: -2.0, w: 1.02, y0: 0.45, y1: 2.55, door: true }] });
  buildWallWithOpenings({ axis: 'x', fixed: -0.40, start: -1.2, end: 2.0, y0: 0.45, y1: 2.68, inSide: 1, parent: stFrontCut, clapM: stCutClapM, clapC: stCutClapC, openings: [{ c: 0.45, w: 0.94, y0: 0.45, y1: 2.55, door: true }] });
  buildWallWithOpenings({ axis: 'z', fixed: 1.93, start: -0.4, end: 3.6, y0: 0.45, y1: 2.68, inSide: -1, parent: stFrontCut, clapM: stCutClapM, clapC: stCutClapC, shutters: true, openings: [{ c: 1.6, w: 1.50, y0: 1.28, y1: 2.22 }] });

  addInstanced(clapGeo, MAT.whiteInst, stClapM, stationRoot, { colors: stClapC });
  addInstanced(clapGeo, MAT.whiteInst, stCutClapM, stFrontCut, { colors: stCutClapC });

  addPart(createExtrudedTriGeo([[-2.4, 0], [2.4, 0], [0, 1.60]], 0.14), MAT.wainscot, stationRoot, { pos: [-6.33, 2.68, -3.6], rot: [0, Math.PI / 2, 0] });
  addPart(createExtrudedTriGeo([[-2.4, 0], [2.4, 0], [0, 1.60]], 0.14), MAT.wainscot, stationRoot, { pos: [3.53, 2.68, -3.6], rot: [0, Math.PI / 2, 0] });
  addPart(createExtrudedTriGeo([[-2.0, 0], [2.0, 0], [0, 1.50]], 0.14), MAT.wainscot, stFrontCut, { pos: [1.60, 2.68, 1.93] });
  for (const [cx, cz] of [[-6.35, -5.95], [3.55, -5.95], [3.55, 1.95], [-6.35, -1.20], [-0.40, 1.95]]) {
    addBox(cx - 0.09, cx + 0.09, 0.45, 2.68, cz - 0.09, cz + 0.09, MAT.trim, stationRoot);
  }

  const stDoorPivot = new THREE.Group();
  stDoorPivot.position.set(-1.49, 0.45, -1.2);
  stFrontCut.add(stDoorPivot);
  addBox(-1.02, 0, 0, 2.10, -0.04, 0.04, MAT.wainscot, stDoorPivot);
  addPart(new THREE.PlaneGeometry(0.60, 0.68), MAT.glass, stDoorPivot, { pos: [-0.51, 1.54, 0.045], edge: false, castShadow: false });
  addPart(new THREE.SphereGeometry(0.045, 6, 5), MAT.brass, stDoorPivot, { pos: [-0.88, 1.02, 0.08], edge: false });
  registerInteractable({ id: 'st_door', labelOn: 'Close Front Door', labelOff: 'Open Front Door', group: stDoorPivot, anchor: [-2.0, 1.35, -1.05] });

  const sideDoorPivot = new THREE.Group();
  sideDoorPivot.position.set(-0.4, 0.45, -0.02);
  stFrontCut.add(sideDoorPivot);
  addBox(-0.04, 0.04, 0, 2.10, 0, 0.94, MAT.wainscot, sideDoorPivot);
  addPart(new THREE.SphereGeometry(0.042, 6, 5), MAT.brass, sideDoorPivot, { pos: [-0.08, 1.02, 0.80], edge: false });
  registerInteractable({ id: 'side_door', labelOn: 'Close L-Wing Door', labelOff: 'Open L-Wing Door', group: sideDoorPivot, anchor: [-0.55, 1.35, 0.45] });

  for (let i = 0; i < 3; i++) addBox(-3.55, -2.05, 0, 0.45 - (i + 1) * 0.15, 1.0 + i * 0.28, 1.30 + i * 0.28, MAT.butcher, stationRoot);
  for (const px of [-5.12, -3.60, -2.00, -0.50]) addBox(px - 0.08, px + 0.08, 0.45, 2.52, 0.86, 1.02, MAT.trim, stationRoot);
  addBox(-5.2, -0.4, 2.44, 2.56, 0.84, 1.04, MAT.trim, stationRoot);
  for (const ry of [1.28, 0.72]) {
    addBox(-5.12, -3.60, ry - 0.04, ry + 0.04, 0.90, 0.98, MAT.trim, stationRoot);
    addBox(-5.16, -5.08, ry - 0.04, ry + 0.04, -1.2, 0.94, MAT.trim, stationRoot);
  }
  addBox(-4.85, -3.75, 0.86, 0.92, -0.95, -0.45, MAT.butcher, stationRoot);
  addPart(new THREE.CylinderGeometry(0.28, 0.26, 0.78, 10), MAT.wainscot, stationRoot, { pos: [-5.55, 0.39, 0.85] });
  const porchLamp = buildLamp(stationRoot, [-1.25, 2.15, -0.98], 3.4);
  registerInteractable({ id: 'porch_lamp', labelOn: 'Turn Off Porch Lantern', labelOff: 'Light Porch Lantern', group: porchLamp.group, anchor: [-1.25, 2.0, -0.85] });

  const M_ANG = Math.atan((4.28 - 2.68) / 2.4);
  const mSlope = Math.hypot(2.75, 2.75 * Math.tan(M_ANG));
  addPart(new THREE.BoxGeometry(10.6, 0.10, mSlope), MAT.trim, stRoofBack, { pos: [-1.4, 3.45, -4.95], rot: [-M_ANG, 0, 0] });
  addPart(new THREE.BoxGeometry(10.6, 0.10, mSlope), MAT.trim, stRoofFront, { pos: [-1.4, 3.45, -2.25], rot: [M_ANG, 0, 0] });
  addBox(-6.75, 3.95, 4.24, 4.34, -3.76, -3.44, MAT.trim, stRoofBack);

  const C_ANG = Math.atan((4.18 - 2.68) / 2.0);
  const cSlope = Math.hypot(2.35, 2.35 * Math.tan(C_ANG));
  addPart(new THREE.BoxGeometry(cSlope, 0.10, 6.0), MAT.trim, stRoofFront, { pos: [0.55, 3.40, -0.65], rot: [0, 0, C_ANG] });
  addPart(new THREE.BoxGeometry(cSlope, 0.10, 6.0), MAT.trim, stRoofBack, { pos: [2.65, 3.40, -0.65], rot: [0, 0, -C_ANG] });
  addBox(1.44, 1.76, 4.14, 4.24, -3.65, 2.35, MAT.trim, stRoofBack);
  addPart(new THREE.BoxGeometry(5.1, 0.08, 2.55), MAT.trim, stRoofFront, { pos: [-2.85, 2.58, -0.05], rot: [0.16, 0, 0] });

  const shCols = ['#5a4035', '#68493c', '#4f3930', '#715041'];
  const shBM = [];
  const shBC = [];
  const shFM = [];
  const shFC = [];
  for (let r = 0; r < 8; r++) {
    const dist = (r + 0.5) / 8 * 2.68;
    const y = 4.28 - dist * Math.tan(M_ANG) + 0.068;
    for (let c = 0; c < 14; c++) {
      const x = -6.3 + c * 0.74;
      const col = shCols[(r * 3 + c) % shCols.length];
      shBM.push(makeMat([x, y, -3.6 - dist], [-M_ANG - 0.03, 0, 0])); shBC.push(col);
      shFM.push(makeMat([x, y, -3.6 + dist], [M_ANG + 0.03, 0, 0])); shFC.push(col);
    }
  }
  const shGeo = new THREE.BoxGeometry(0.72, 0.03, 0.36);
  addInstanced(shGeo, MAT.whiteInst, shBM, stRoofBack, { colors: shBC });
  addInstanced(shGeo, MAT.whiteInst, shFM, stRoofFront, { colors: shFC });

  addBox(-6.95, -6.15, 0, 5.0, -4.05, -3.15, MAT.boulder, stRoofBack);
  addBox(-7.05, -6.05, 4.95, 5.10, -4.15, -3.05, MAT.rust, stRoofBack);
  const smokeM = [];
  const smokeData = [];
  for (let i = 0; i < 8; i++) {
    smokeM.push(makeMat([-6.55, 5.2, -3.6]));
    smokeData.push({ phase: i / 8 });
  }
  const smokeInst = addInstanced(new THREE.DodecahedronGeometry(0.24, 0), MAT.smoke, smokeM, stationRoot, { castShadow: false });

  // Station Interior — Zone A: West Bunk & Stove Quarters
  const bedGroup = new THREE.Group();
  stationRoot.add(bedGroup);
  addBox(-6.0, -4.0, 0.65, 0.80, -5.6, -4.4, MAT.trim, bedGroup);
  addBox(-6.0, -5.88, 0.45, 1.36, -5.6, -4.4, MAT.wainscot, bedGroup);
  addBox(-5.88, -4.04, 0.80, 0.96, -5.56, -4.44, MAT.olive, bedGroup);
  addBox(-5.0, -4.02, 0.86, 1.02, -5.58, -4.42, MAT.rust, bedGroup);
  addBox(-5.78, -5.36, 0.96, 1.10, -5.44, -4.96, MAT.cream, bedGroup);
  registerInteractable({ id: 'bed', labelOn: 'Rest (Cycle Lighting)', group: bedGroup, anchor: [-5.0, 1.0, -5.0] });
  addBox(-5.1, -3.1, 0.47, 0.485, -4.1, -2.4, MAT.rust, stationRoot, { castShadow: false, edge: false });

  const stoveGroup = new THREE.Group();
  stoveGroup.position.set(-5.7, 0.45, -2.2);
  stationRoot.add(stoveGroup);
  addBox(-0.48, 0.48, 0, 0.06, -0.48, 0.48, MAT.concrete, stoveGroup, { castShadow: false });
  addPart(new THREE.CylinderGeometry(0.28, 0.30, 0.82, 8), MAT.iron, stoveGroup, { pos: [0, 0.48, 0] });
  const stoveEmber = addPart(new THREE.BoxGeometry(0.24, 0.26, 0.06), MAT.ember.clone(), stoveGroup, { pos: [0.27, 0.44, 0], edge: false });
  addPart(new THREE.CylinderGeometry(0.08, 0.08, 2.1, 8), MAT.iron, stoveGroup, { pos: [0, 1.85, 0] });
  let stoveLight = null;
  if (enablePointLights) {
    stoveLight = new THREE.PointLight('#ff7624', 3.4, 6.5, 1.6);
    stoveLight.position.set(0.45, 0.5, 0);
    stoveGroup.add(stoveLight);
  }
  registerInteractable({ id: 'stove', labelOn: 'Extinguish Wood Stove', labelOff: 'Light Wood Stove', group: stoveGroup, anchor: [-5.7, 1.0, -2.2] });
  addPart(new THREE.PlaneGeometry(0.68, 0.88), decorate(new THREE.MeshStandardMaterial({ map: tex.posterTex, roughness: 0.85 })), stationRoot, { pos: [-4.6, 1.88, -5.84], edge: false, castShadow: false });

  // Zone B: Central Dispatch Hall
  addBox(-1.9, 0.2, 1.16, 1.22, -5.0, -4.05, MAT.butcher, stationRoot);
  addBox(-1.85, -1.45, 0.45, 1.16, -4.95, -4.10, MAT.wainscot, stationRoot);
  addBox(-0.25, 0.15, 0.45, 1.16, -4.95, -4.10, MAT.wainscot, stationRoot);
  for (const [mx, crtTex] of [[-1.42, tex.crtRadarTex], [-0.58, tex.crtWaveTex]]) {
    addBox(mx - 0.24, mx + 0.24, 1.22, 1.62, -4.88, -4.52, MAT.iron, stationRoot);
    addPart(new THREE.PlaneGeometry(0.40, 0.30), new THREE.MeshBasicMaterial({ map: crtTex }), stationRoot, { pos: [mx, 1.42, -4.515], edge: false, castShadow: false });
  }
  const journalGroup = new THREE.Group();
  journalGroup.position.set(-0.98, 1.24, -4.28);
  stationRoot.add(journalGroup);
  addPart(new THREE.BoxGeometry(0.28, 0.04, 0.34), MAT.rust, journalGroup);
  addPart(new THREE.BoxGeometry(0.24, 0.03, 0.31), MAT.cream, journalGroup, { pos: [0.02, 0.005, 0], edge: false });
  registerInteractable({ id: 'journal', labelOn: 'Read Station Field Logbook', group: journalGroup, anchor: [-0.98, 1.3, -4.28] });

  const mapFrame = new THREE.Group();
  mapFrame.position.set(-0.85, 2.02, -5.84);
  stationRoot.add(mapFrame);
  addBox(-1.15, 1.15, -0.70, 0.70, -0.04, 0.02, MAT.trim, mapFrame);
  addPart(new THREE.PlaneGeometry(2.14, 1.28), decorate(new THREE.MeshStandardMaterial({ map: tex.mapWallTex, roughness: 0.88 })), mapFrame, { pos: [0, 0, 0.026], edge: false, castShadow: false });
  registerInteractable({ id: 'wall_map', labelOn: 'Inspect Sector 4 Map', group: mapFrame, anchor: [-0.85, 2.0, -5.65] });

  addBox(0.65, 1.20, 0.45, 1.75, -5.75, -5.15, MAT.steel, stationRoot);
  addBox(0.70, 1.15, 1.12, 1.38, -5.15, -4.80, MAT.steel, stationRoot);
  addPart(new THREE.CircleGeometry(0.20, 12), decorate(new THREE.MeshStandardMaterial({ map: tex.clockTex, roughness: 0.85 })), stationRoot, { pos: [0.85, 2.25, -5.84], edge: false, castShadow: false });
  const clockHand = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.12, 0.01), MAT.iron);
  clockHand.position.set(0.85, 2.25, -5.83);
  stationRoot.add(clockHand);
  const hallLamp = buildLamp(stationRoot, [-0.8, 2.45, -3.4], 3.8, MAT.greenLamp);
  registerInteractable({ id: 'hall_lamp', labelOn: 'Turn Off Hall Lamp', labelOff: 'Light Hall Lamp', group: hallLamp.group, anchor: [-0.8, 2.3, -3.4] });

  // Zone C: SE L-Wing Briefing Room & Kitchenette
  addBox(0.55, 2.05, 1.16, 1.22, -0.35, 0.75, MAT.butcher, stationRoot);
  addBox(0.65, 0.77, 0.45, 1.16, -0.25, 0.65, MAT.trim, stationRoot);
  addBox(1.83, 1.95, 0.45, 1.16, -0.25, 0.65, MAT.trim, stationRoot);
  addPart(new THREE.PlaneGeometry(0.95, 0.68), decorate(new THREE.MeshStandardMaterial({ map: tex.blueprintTex, roughness: 0.88 })), stationRoot, { pos: [1.30, 1.226, 0.20], rot: [-Math.PI / 2, 0, 0.08], edge: false, castShadow: false });
  addPart(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 8), MAT.brass, stationRoot, { pos: [1.85, 1.235, 0.48], edge: false });
  addBox(2.75, 3.45, 0.45, 1.28, -0.95, 1.75, MAT.cream, stationRoot);
  addBox(2.72, 3.46, 1.28, 1.34, -0.97, 1.77, MAT.butcher, stationRoot);
  addBox(2.85, 3.35, 1.31, 1.36, 0.10, 0.85, MAT.chrome, stationRoot, { edge: false });
  addPart(new THREE.CylinderGeometry(0.08, 0.10, 0.16, 8), MAT.rust, stationRoot, { pos: [3.10, 1.42, -0.45] });
  addBox(-0.28, 0.35, 0.45, 2.15, 1.32, 1.82, MAT.olive, stationRoot);
  const lWingLamp = buildLamp(stationRoot, [1.5, 2.45, 0.3], 3.2, MAT.greenLamp);
  registerInteractable({ id: 'lwing_lamp', labelOn: 'Turn Off Briefing Lamp', labelOff: 'Light Briefing Lamp', group: lWingLamp.group, anchor: [1.5, 2.3, 0.3] });

  // ============================================================================
  // 3. STORAGE CABIN (4.6 x 3.8 m, SEALED GABLE ROOF, LEAN-TO & WORKSHOP)
  // ============================================================================
  const shedRoot = new THREE.Group();
  worldRoot.add(shedRoot);
  const shedRoofFull = new THREE.Group();
  const shedRoofFront = new THREE.Group();
  const shedRoofBack = new THREE.Group();
  const shedCutWall = new THREE.Group();
  shedRoot.add(shedRoofFull, shedCutWall);
  shedRoofFull.add(shedRoofFront, shedRoofBack);
  roofFullGroups.push(shedRoofFull);
  roofCutHideGroups.push(shedRoofFront, shedCutWall);

  const shPierM = [];
  for (const px of [5.85, 7.90, 9.95]) for (const pz of [2.05, 3.70, 5.35]) shPierM.push(makeMat([px, 0.14, pz]));
  addInstanced(new THREE.BoxGeometry(0.32, 0.28, 0.32), MAT.concrete, shPierM, shedRoot, { castShadow: false });
  addBox(5.60, 10.20, 0.16, 0.28, 1.80, 5.60, MAT.wainscot, shedRoot);
  addPart(new THREE.BoxGeometry(0.95, 0.08, 1.95), MAT.butcher, shedRoot, { pos: [5.15, 0.13, 3.70], rot: [0, 0, 0.28] });

  const shClapM = [];
  const shClapC = [];
  const shCutClapM = [];
  const shCutClapC = [];
  buildWallWithOpenings({ axis: 'z', fixed: 1.87, start: 5.60, end: 10.20, y0: 0.28, y1: 2.58, inSide: 1, parent: shedRoot, clapM: shClapM, clapC: shClapC, upperMat: MAT.wainscot, openings: [{ c: 7.90, w: 1.25, y0: 1.22, y1: 2.12 }] });
  buildWallWithOpenings({ axis: 'x', fixed: 10.13, start: 1.80, end: 5.60, y0: 0.28, y1: 2.58, inSide: -1, parent: shedRoot, clapM: shClapM, clapC: shClapC, upperMat: MAT.wainscot, openings: [{ c: 3.70, w: 1.15, y0: 1.22, y1: 2.12 }] });
  buildWallWithOpenings({ axis: 'z', fixed: 5.53, start: 5.60, end: 10.20, y0: 0.28, y1: 2.58, inSide: -1, parent: shedCutWall, clapM: shCutClapM, clapC: shCutClapC, upperMat: MAT.wainscot, openings: [{ c: 7.90, w: 1.25, y0: 1.22, y1: 2.12 }] });
  buildWallWithOpenings({ axis: 'x', fixed: 5.67, start: 1.80, end: 5.60, y0: 0.28, y1: 2.58, inSide: 1, parent: shedRoot, clapM: shClapM, clapC: shClapC, upperMat: MAT.wainscot, openings: [{ c: 3.70, w: 1.80, y0: 0.28, y1: 2.38, door: true }] });

  addInstanced(clapGeo, MAT.whiteInst, shClapM, shedRoot, { colors: shClapC });
  addInstanced(clapGeo, MAT.whiteInst, shCutClapM, shedCutWall, { colors: shCutClapC });

  for (const [cx, cz] of [[5.62, 1.82], [10.18, 1.82], [5.62, 5.58], [10.18, 5.58]]) {
    addBox(cx - 0.08, cx + 0.08, 0.28, 2.58, cz - 0.08, cz + 0.08, MAT.trim, shedRoot);
  }

  const shedDoorGroup = new THREE.Group();
  shedRoot.add(shedDoorGroup);
  const shedDoorL = new THREE.Group();
  shedDoorL.position.set(5.67, 0.28, 2.80);
  shedDoorGroup.add(shedDoorL);
  const shedDoorR = new THREE.Group();
  shedDoorR.position.set(5.67, 0.28, 4.60);
  shedDoorGroup.add(shedDoorR);
  function buildBarnDoor(p, dir) {
    addBox(-0.04, 0.04, 0, 2.10, dir > 0 ? 0 : -0.90, dir > 0 ? 0.90 : 0, MAT.butcher, p);
    addBeam([0, 0.14, dir * 0.08], [0, 1.94, dir * 0.82], 0.08, 0.08, MAT.trim, p, { edge: false });
    addBox(-0.06, 0.06, 0.35, 0.43, dir > 0 ? 0.02 : -0.45, dir > 0 ? 0.45 : -0.02, MAT.iron, p, { edge: false });
    addBox(-0.06, 0.06, 1.65, 1.73, dir > 0 ? 0.02 : -0.45, dir > 0 ? 0.45 : -0.02, MAT.iron, p, { edge: false });
  }
  buildBarnDoor(shedDoorL, 1);
  buildBarnDoor(shedDoorR, -1);
  registerInteractable({ id: 'shed_doors', labelOn: 'Close Shed Barn Doors', labelOff: 'Open Shed Barn Doors', group: shedDoorGroup, anchor: [5.5, 1.25, 3.70], radius: 3.0 });

  const gooseLamp = buildLamp(shedRoot, [5.38, 2.52, 3.70], 2.4, MAT.iron);
  gooseLamp.group.scale.setScalar(0.75);
  addBox(5.38, 5.66, 2.58, 2.63, 3.68, 3.72, MAT.iron, shedRoot, { edge: false });

  const SH_RISE = 0.90;
  const SH_HALF_Z = 1.90;
  const SH_OVH = 0.32;
  const SH_ANG = Math.atan2(SH_RISE, SH_HALF_Z);
  const shSlopeRun = SH_HALF_Z + SH_OVH;
  const shSlopeLen = Math.hypot(shSlopeRun, shSlopeRun * Math.tan(SH_ANG));
  const shMidDist = shSlopeRun * 0.5;
  const shMidY = 3.48 - shMidDist * Math.tan(SH_ANG);

  for (const gx of [5.67, 10.13]) {
    addPart(createExtrudedTriGeo([[-SH_HALF_Z, 0], [SH_HALF_Z, 0], [0, SH_RISE]], 0.14), MAT.wainscot, shedRoofBack, { pos: [gx, 2.58, 3.70], rot: [0, Math.PI / 2, 0] });
    const sign = gx < 7 ? -1 : 1;
    addBox(gx + sign * 0.06, gx + sign * 0.11, 2.86, 3.16, 3.48, 3.92, MAT.trim, shedRoofBack);
    addBox(gx + sign * 0.08, gx + sign * 0.12, 2.92, 3.10, 3.54, 3.86, MAT.iron, shedRoofBack, { edge: false });
  }

  addPart(new THREE.BoxGeometry(5.10, 0.08, shSlopeLen), MAT.galv, shedRoofBack, { pos: [7.90, shMidY, 3.70 - shMidDist], rot: [-SH_ANG, 0, 0] });
  addPart(new THREE.BoxGeometry(5.10, 0.08, shSlopeLen), MAT.galv, shedRoofFront, { pos: [7.90, shMidY, 3.70 + shMidDist], rot: [SH_ANG, 0, 0] });
  addBox(5.32, 10.48, 3.46, 3.56, 3.58, 3.82, MAT.iron, shedRoofBack);

  const ribBM = [];
  const ribFM = [];
  const shRafM = [];
  for (let rx = 5.55; rx <= 10.25; rx += 0.36) {
    ribBM.push(makeMat([rx, shMidY + 0.055, 3.70 - shMidDist], [-SH_ANG, 0, 0]));
    ribFM.push(makeMat([rx, shMidY + 0.055, 3.70 + shMidDist], [SH_ANG, 0, 0]));
  }
  for (let rx = 5.75; rx <= 10.05; rx += 0.72) {
    shRafM.push(makeMat([rx, 2.46, 1.62], [-SH_ANG, 0, 0]));
    shRafM.push(makeMat([rx, 2.46, 5.78], [SH_ANG, 0, 0]));
  }
  const ribGeo = new THREE.BoxGeometry(0.06, 0.035, shSlopeLen);
  addInstanced(ribGeo, MAT.steel, ribBM, shedRoofBack, { castShadow: false });
  addInstanced(ribGeo, MAT.steel, ribFM, shedRoofFront, { castShadow: false });
  addInstanced(new THREE.BoxGeometry(0.07, 0.12, 0.42), MAT.trim, shRafM, shedRoofFull);

  addPart(new THREE.CylinderGeometry(0.06, 0.06, 5.12, 6, 1, false, 0, Math.PI), MAT.steel, shedRoofBack, { pos: [7.90, 2.40, 1.48], rot: [0, 0, Math.PI / 2] });
  addPart(new THREE.CylinderGeometry(0.04, 0.04, 2.0, 6), MAT.steel, shedRoot, { pos: [5.48, 1.42, 1.65] });
  addPart(new THREE.CylinderGeometry(0.28, 0.26, 0.76, 10), MAT.blueDrum, shedRoot, { pos: [5.48, 0.38, 1.48] });

  addPart(new THREE.BoxGeometry(3.8, 0.07, 1.55), MAT.galv, shedRoot, { pos: [7.90, 2.12, 6.32], rot: [0.22, 0, 0] });
  addBox(6.10, 6.22, 0, 1.98, 6.95, 7.07, MAT.trim, shedRoot);
  addBox(9.58, 9.70, 0, 1.98, 6.95, 7.07, MAT.trim, shedRoot);
  addBox(6.45, 8.45, 0, 0.12, 5.80, 6.85, MAT.wainscot, shedRoot);
  for (const [dx, dz, dm] of [[6.95, 6.30, MAT.olive], [7.55, 6.30, MAT.rust], [8.15, 6.35, MAT.blueDrum]]) {
    addPart(new THREE.CylinderGeometry(0.26, 0.26, 0.88, 10), dm, shedRoot, { pos: [dx, 0.56, dz] });
  }
  const fwM = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) fwM.push(makeMat([8.65 + c * 0.18, 0.08 + r * 0.15, 6.25], [Math.PI / 2, 0, 0]));
  addInstanced(new THREE.CylinderGeometry(0.07, 0.07, 0.65, 6), MAT.wainscot, fwM, shedRoot);
  addPart(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12), MAT.rubber, shedRoot, { pos: [6.05, 0.36, 6.35], rot: [0, 0.4, Math.PI / 2] });

  addBox(6.0, 9.8, 0.28, 1.10, 2.02, 2.72, MAT.butcher, shedRoot);
  addBox(6.4, 7.1, 1.10, 1.40, 2.14, 2.52, MAT.rust, shedRoot);
  addBox(7.8, 8.1, 1.10, 1.30, 2.50, 2.70, MAT.iron, shedRoot);
  addBox(6.4, 7.4, 1.35, 2.05, 1.94, 1.98, MAT.burlap, shedRoot);
  addBox(6.55, 6.62, 1.50, 1.92, 1.99, 2.02, MAT.chrome, shedRoot, { edge: false });
  addBox(6.78, 7.18, 1.72, 1.84, 1.99, 2.02, MAT.steel, shedRoot, { edge: false });
  addBox(7.24, 7.29, 1.48, 1.84, 1.99, 2.02, MAT.butcher, shedRoot, { edge: false });

  for (const sy of [0.55, 1.05, 1.55, 2.05]) addBox(9.35, 10.02, sy, sy + 0.04, 2.85, 5.25, MAT.steel, shedRoot);
  for (const [sx, sz] of [[9.38, 2.88], [9.98, 2.88], [9.38, 5.22], [9.98, 5.22]]) addBox(sx - 0.03, sx + 0.03, 0.28, 2.15, sz - 0.03, sz + 0.03, MAT.iron, shedRoot, { edge: false });
  addBox(9.45, 9.90, 1.09, 1.46, 3.15, 3.65, MAT.mustard, shedRoot);
  addBox(9.45, 9.90, 1.09, 1.46, 4.10, 4.60, MAT.olive, shedRoot);
  addPart(new THREE.CylinderGeometry(0.08, 0.08, 0.20, 8), MAT.teal, shedRoot, { pos: [9.68, 1.69, 3.40] });
  addPart(new THREE.CylinderGeometry(0.08, 0.08, 0.20, 8), MAT.rust, shedRoot, { pos: [9.68, 1.69, 3.65] });

  const shedCrate = new THREE.Group();
  shedCrate.position.set(7.6, 0.28, 4.45);
  shedRoot.add(shedCrate);
  addBox(-0.42, 0.42, 0, 0.44, -0.32, 0.32, MAT.olive, shedCrate);
  const shedCrateLid = new THREE.Group();
  shedCrateLid.position.set(0, 0.44, -0.32);
  shedCrate.add(shedCrateLid);
  addBox(-0.44, 0.44, 0, 0.08, 0, 0.64, MAT.butcher, shedCrateLid);
  registerInteractable({ id: 'shed_crate', labelOn: 'Close Iron Footlocker', labelOff: 'Open Iron Footlocker', group: shedCrate, anchor: [7.6, 0.7, 4.45] });

  const shedLamp = buildLamp(shedRoot, [7.9, 2.48, 3.70], 3.2, MAT.greenLamp);
  registerInteractable({ id: 'shed_lamp', labelOn: 'Turn Off Workshop Lamp', labelOff: 'Light Workshop Lamp', group: shedLamp.group, anchor: [7.9, 2.3, 3.70] });

  // ============================================================================
  // 4. 4x4 RANGER UTILITY SUV ("SR-04")
  // ============================================================================
  const suvGroup = new THREE.Group();
  suvGroup.position.set(-7.2, 0, 3.8);
  suvGroup.rotation.y = 0.24;
  worldRoot.add(suvGroup);

  addBox(-1.85, 1.85, 0.32, 0.46, -0.58, 0.58, MAT.iron, suvGroup);
  addPart(new THREE.CylinderGeometry(0.06, 0.06, 1.85, 6), MAT.iron, suvGroup, { pos: [-1.32, 0.42, 0], rot: [Math.PI / 2, 0, 0], edge: false });
  addPart(new THREE.CylinderGeometry(0.06, 0.06, 1.85, 6), MAT.iron, suvGroup, { pos: [1.32, 0.42, 0], rot: [Math.PI / 2, 0, 0], edge: false });
  addBox(-2.08, 2.06, 0.48, 1.08, -0.92, 0.92, MAT.suvBody, suvGroup);
  addBox(-2.09, 2.07, 0.72, 0.80, -0.93, 0.93, MAT.suvStripe, suvGroup, { edge: false });
  addBox(0.90, 2.04, 1.08, 1.16, -0.82, 0.82, MAT.suvBody, suvGroup);
  for (const [ax, az] of [[-1.32, -0.96], [1.32, -0.96], [-1.32, 0.96], [1.32, 0.96]]) {
    addBox(ax - 0.52, ax + 0.52, 0.62, 0.96, az - 0.08, az + 0.08, MAT.rubber, suvGroup);
  }
  addBox(-0.82, 0.82, 0.36, 0.44, -1.04, -0.90, MAT.iron, suvGroup);
  addBox(-0.82, 0.82, 0.36, 0.44, 0.90, 1.04, MAT.iron, suvGroup);

  addBox(-1.90, 0.65, 1.66, 1.76, -0.84, 0.84, MAT.suvBody, suvGroup);
  for (const [px, pz] of [[-1.84, -0.80], [-1.84, 0.80], [-0.45, -0.80], [-0.45, 0.80], [0.68, -0.80], [0.68, 0.80]]) {
    addBox(px - 0.06, px + 0.06, 1.08, 1.68, pz - 0.05, pz + 0.05, MAT.suvBody, suvGroup);
  }
  addBox(-1.80, 0.64, 1.12, 1.64, -0.82, 0.82, MAT.suvGlass, suvGroup, { edge: false, castShadow: false });
  for (const sz of [-0.42, 0.42]) {
    addBox(-0.20, 0.30, 0.65, 0.82, sz - 0.24, sz + 0.24, MAT.suvSeat, suvGroup, { edge: false });
    addBox(-0.22, -0.06, 0.82, 1.44, sz - 0.24, sz + 0.24, MAT.suvSeat, suvGroup, { edge: false });
  }
  addBox(-1.45, -0.90, 0.65, 1.38, -0.68, 0.68, MAT.suvSeat, suvGroup, { edge: false });
  addBox(0.50, 0.86, 0.90, 1.15, -0.76, 0.76, MAT.iron, suvGroup, { edge: false });
  addPart(new THREE.TorusGeometry(0.16, 0.025, 6, 10), MAT.rubber, suvGroup, { pos: [0.46, 1.12, 0.42], rot: [0, Math.PI / 2, 0], edge: false });

  addBox(2.06, 2.26, 0.42, 0.66, -0.96, 0.96, MAT.iron, suvGroup);
  addBox(2.14, 2.26, 0.66, 1.04, -0.52, 0.52, MAT.iron, suvGroup);
  addPart(new THREE.CylinderGeometry(0.09, 0.09, 0.42, 8), MAT.steel, suvGroup, { pos: [2.18, 0.60, 0], rot: [Math.PI / 2, 0, 0] });
  addBox(2.04, 2.09, 0.70, 1.00, -0.58, 0.58, MAT.iron, suvGroup);
  for (const hz of [-0.68, 0.68]) {
    addPart(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 10), MAT.chrome, suvGroup, { pos: [2.06, 0.86, hz], rot: [0, 0, Math.PI / 2] });
    addPart(new THREE.CylinderGeometry(0.095, 0.095, 0.07, 10), MAT.glow, suvGroup, { pos: [2.07, 0.86, hz], rot: [0, 0, Math.PI / 2], castShadow: false, edge: false });
    addBox(-2.12, -2.06, 0.72, 0.92, hz - 0.10, hz + 0.10, MAT.tailRed, suvGroup, { edge: false });
  }
  for (const mz of [-0.98, 0.98]) addBox(0.55, 0.68, 1.14, 1.32, mz - 0.06, mz + 0.06, MAT.iron, suvGroup);
  addBox(-2.22, -2.06, 0.42, 0.66, -0.96, 0.96, MAT.iron, suvGroup);
  addPart(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 12), MAT.rubber, suvGroup, { pos: [-2.18, 0.98, 0], rot: [0, 0, Math.PI / 2] });
  addPart(new THREE.PlaneGeometry(0.42, 0.21), decorate(new THREE.MeshStandardMaterial({ map: tex.plateTex, roughness: 0.8 })), suvGroup, { pos: [2.268, 0.54, 0], rot: [0, Math.PI / 2, 0], edge: false, castShadow: false });

  addBox(-1.72, 0.48, 1.76, 1.84, -0.78, 0.78, MAT.iron, suvGroup);
  addBox(-1.50, -0.95, 1.84, 2.12, -0.55, -0.15, MAT.rust, suvGroup);
  addBox(-0.85, -0.10, 1.84, 2.16, -0.55, 0.48, MAT.wainscot, suvGroup);
  addPart(new THREE.CylinderGeometry(0.32, 0.32, 0.20, 10), MAT.rubber, suvGroup, { pos: [-1.25, 1.94, 0.36] });

  for (const [wx, wz] of [[-1.32, -0.96], [1.32, -0.96], [-1.32, 0.96], [1.32, 0.96]]) {
    addPart(new THREE.CylinderGeometry(0.44, 0.44, 0.30, 12), MAT.rubber, suvGroup, { pos: [wx, 0.44, wz], rot: [Math.PI / 2, 0, 0] });
    addPart(new THREE.CylinderGeometry(0.24, 0.24, 0.32, 8), MAT.chrome, suvGroup, { pos: [wx, 0.44, wz], rot: [Math.PI / 2, 0, 0], edge: false });
  }

  const suvLights = [];
  if (enablePointLights) {
    for (const hz of [-0.68, 0.68]) {
      const sp = new THREE.SpotLight('#ffe49c', 0, 20, 0.55, 0.5);
      sp.position.set(2.12, 0.86, hz);
      sp.target.position.set(10.5, 0, hz);
      suvGroup.add(sp, sp.target);
      suvLights.push(sp);
    }
  }
  registerInteractable({ id: 'suv', labelOn: 'Turn Off SUV Lights & Honk', labelOff: 'Toggle SUV Lights & Honk', group: suvGroup, anchor: [-5.8, 1.0, 3.8], radius: 3.6 });

  // ============================================================================
  // 5. 14.4 m COMMUNICATIONS RADIO TOWER (x=8.1, z=-4.0)
  // ============================================================================
  const towerRoot = new THREE.Group();
  towerRoot.position.set(8.1, 0, -4.0);
  worldRoot.add(towerRoot);

  for (const [fx, fz] of [[-2.7, -2.6], [2.7, -2.6], [-2.7, 2.6], [2.7, 2.6], [0, -2.6], [0, 2.6], [2.7, 0]]) {
    addBox(fx - 0.06, fx + 0.06, 0, 2.25, fz - 0.06, fz + 0.06, MAT.steel, towerRoot);
    addBeam([fx, 2.22, fz], [fx + Math.sign(fx || 1) * 0.25, 2.55, fz + Math.sign(fz || 1) * 0.25], 0.04, 0.04, MAT.iron, towerRoot, { edge: false });
  }
  for (const ry of [0.95, 2.15]) {
    addBox(-2.7, 2.7, ry - 0.03, ry + 0.03, -2.63, -2.57, MAT.steel, towerRoot, { edge: false });
    addBox(-2.7, 2.7, ry - 0.03, ry + 0.03, 2.57, 2.63, MAT.steel, towerRoot, { edge: false });
    addBox(2.67, 2.73, ry - 0.03, ry + 0.03, -2.6, 2.6, MAT.steel, towerRoot, { edge: false });
    addBox(-2.73, -2.67, ry - 0.03, ry + 0.03, -2.6, -0.5, MAT.steel, towerRoot, { edge: false });
    addBox(-2.73, -2.67, ry - 0.03, ry + 0.03, 0.9, 2.6, MAT.steel, towerRoot, { edge: false });
  }
  addPart(new THREE.PlaneGeometry(0.70, 0.44), decorate(new THREE.MeshStandardMaterial({ map: tex.signHVTex, roughness: 0.85 })), towerRoot, { pos: [-2.76, 1.45, 1.6], rot: [0, -Math.PI / 2, 0], edge: false, castShadow: false });

  const secGatePivot = new THREE.Group();
  secGatePivot.position.set(-2.7, 0, -0.5);
  towerRoot.add(secGatePivot);
  addBox(-0.04, 0.04, 0.1, 2.15, 0, 1.4, MAT.steel, secGatePivot);
  registerInteractable({ id: 'sec_gate', labelOn: 'Close Tower Security Gate', labelOff: 'Open Tower Security Gate', group: secGatePivot, anchor: [5.3, 1.1, -3.8] });

  const lb = [[-1.35, 0.55, -1.35], [1.35, 0.55, -1.35], [-1.35, 0.55, 1.35], [1.35, 0.55, 1.35]];
  const lt = [[-0.58, 8.40, -0.58], [0.58, 8.40, -0.58], [-0.58, 8.40, 0.58], [0.58, 8.40, 0.58]];
  for (let i = 0; i < 4; i++) {
    addBox(lb[i][0] - 0.28, lb[i][0] + 0.28, 0, 0.55, lb[i][2] - 0.28, lb[i][2] + 0.28, MAT.concrete, towerRoot);
    addBeam(lb[i], lt[i], 0.13, 0.13, MAT.steel, towerRoot);
  }
  const tAt = (i, y) => {
    const k = (y - 0.55) / 7.85;
    return [THREE.MathUtils.lerp(lb[i][0], lt[i][0], k), y, THREE.MathUtils.lerp(lb[i][2], lt[i][2], k)];
  };
  const tY = [0.60, 2.55, 4.50, 6.45, 8.35];
  for (let b = 0; b < 4; b++) {
    for (const [a, c] of [[0, 1], [1, 3], [3, 2], [2, 0]]) {
      addBeam(tAt(a, tY[b]), tAt(c, tY[b + 1]), 0.065, 0.065, MAT.iron, towerRoot, { edge: false });
      addBeam(tAt(c, tY[b]), tAt(a, tY[b + 1]), 0.065, 0.065, MAT.iron, towerRoot, { edge: false });
      addBeam(tAt(a, tY[b + 1]), tAt(c, tY[b + 1]), 0.09, 0.09, MAT.steel, towerRoot, { edge: false });
    }
  }

  const hoopM = [];
  for (let hy = 1.6; hy <= 8.0; hy += 0.9) hoopM.push(makeMat([0, hy, 1.05 - (hy / 8.4) * 0.45], [Math.PI / 2, 0, 0]));
  addInstanced(new THREE.TorusGeometry(0.32, 0.025, 5, 10), MAT.iron, hoopM, towerRoot);

  addBox(-1.15, 1.15, 8.32, 8.48, -1.15, 1.15, MAT.steel, towerRoot);
  for (const ry of [8.98, 9.48]) {
    addBox(-1.15, 1.15, ry - 0.03, ry + 0.03, -1.15, -1.09, MAT.iron, towerRoot, { edge: false });
    addBox(-1.15, 1.15, ry - 0.03, ry + 0.03, 1.09, 1.15, MAT.iron, towerRoot, { edge: false });
    addBox(-1.15, -1.09, ry - 0.03, ry + 0.03, -1.15, 1.15, MAT.iron, towerRoot, { edge: false });
    addBox(1.09, 1.15, ry - 0.03, ry + 0.03, -1.15, 1.15, MAT.iron, towerRoot, { edge: false });
  }
  addPart(new THREE.CylinderGeometry(0.08, 0.15, 6.0, 8), MAT.steel, towerRoot, { pos: [0, 11.4, 0] });

  const dishPivot = new THREE.Group();
  dishPivot.position.set(0, 11.6, 0);
  towerRoot.add(dishPivot);
  const dishGeo = new THREE.SphereGeometry(1.12, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.34);
  dishGeo.rotateX(Math.PI / 2);
  addPart(dishGeo, MAT.dishWhite, dishPivot, { pos: [0, 0, 0.72] });
  addPart(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 6), MAT.iron, dishPivot, { pos: [0, 0, 1.15], rot: [Math.PI / 2, 0, 0] });
  addPart(new THREE.BoxGeometry(1.4, 0.05, 0.05), MAT.chrome, towerRoot, { pos: [0.55, 13.0, 0] });

  const beaconMesh = addPart(new THREE.SphereGeometry(0.16, 8, 6), MAT.beaconRed, towerRoot, { pos: [0, 14.4, 0], castShadow: false, edge: false });
  let beaconLight = null;
  if (enablePointLights) {
    beaconLight = new THREE.PointLight('#ff3b30', 5.5, 24.0, 1.5);
    beaconLight.position.set(0, 14.4, 0);
    towerRoot.add(beaconLight);
  }

  const genGroup = new THREE.Group();
  genGroup.position.set(-1.55, 0, 1.45);
  towerRoot.add(genGroup);
  addBox(-0.62, 0.62, 0, 0.14, -0.45, 0.45, MAT.concrete, genGroup);
  addBox(-0.54, 0.54, 0.14, 1.05, -0.38, 0.38, MAT.mustard, genGroup);
  addPart(new THREE.CylinderGeometry(0.05, 0.05, 0.82, 6), MAT.iron, genGroup, { pos: [0.38, 1.38, 0.22] });
  const genLed = addPart(new THREE.BoxGeometry(0.08, 0.08, 0.04), MAT.ledGreen, genGroup, { pos: [-0.55, 0.82, 0], castShadow: false, edge: false });
  registerInteractable({ id: 'generator', labelOn: 'Generator: Normal Mode', labelOff: 'Boost Generator & Dish Sweep', group: genGroup, anchor: [6.55, 0.75, -2.55] });

  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(6.6, 0.06, -3.0),
    new THREE.Vector3(5.2, 0.04, -3.2),
    new THREE.Vector3(3.6, 0.12, -3.4)
  ]);
  addPart(new THREE.TubeGeometry(cableCurve, 12, 0.045, 6, false), MAT.iron, worldRoot, { edge: false });

  // Dust motes inside the Ranger Station
  const DUST_N = 65;
  const dustPos = new Float32Array(DUST_N * 3);
  for (let i = 0; i < DUST_N; i++) {
    dustPos[i * 3] = -6.0 + Math.random() * 9.2;
    dustPos[i * 3 + 1] = 0.8 + Math.random() * 2.0;
    dustPos[i * 3 + 2] = -5.6 + Math.random() * 6.8;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({ color: '#ffe194', size: 0.06, transparent: true, opacity: 0.72, depthWrite: false });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  worldRoot.add(dustPoints);

  return {
    root,
    worldRoot,
    radius: 14.5,
    width: 24.0,
    depth: 16.0,
    floorY: SOUTH_REACH_CONSTANTS.STATION_FLOOR_Y,
    parts: {
      roofFullGroups,
      roofCutHideGroups,
      gateLeafL,
      gateLeafR,
      stDoorPivot,
      sideDoorPivot,
      shedDoorL,
      shedDoorR,
      secGatePivot,
      shedCrateLid,
      flagGeo,
      flagBase,
      dishPivot,
      beaconMesh,
      beaconLight,
      genLed,
      suvLights,
      lamps,
      porchLamp,
      hallLamp,
      lWingLamp,
      shedLamp,
      gooseLamp,
      stoveEmber,
      stoveLight,
      clockHand,
      smokeInst,
      smokeData,
      dustGeo,
      dustMat,
      dustPoints
    },
    materials: MAT,
    allEdges,
    interactables,
    resolveSurfaceY: resolveSouthReachSurfaceY,
    constants: SOUTH_REACH_CONSTANTS,
    stats: {
      tris: Math.round(totalTris),
      instancedBatches,
      totalInstances
    }
  };
}
