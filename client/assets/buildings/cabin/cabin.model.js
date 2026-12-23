import * as THREE from 'three';

let cachedCabinTextures = null;

function makeCanvasTex(w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  drawFn(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function getWardenCabinTextures() {
  if (cachedCabinTextures) return cachedCabinTextures;

  const posterTex = makeCanvasTex(256, 340, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68);
    sky.addColorStop(0, '#f5d27a');
    sky.addColorStop(0.5, '#ef8d4d');
    sky.addColorStop(1, '#c85038');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.42, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a03b31';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    ctx.lineTo(w * 0.35, h * 0.46);
    ctx.lineTo(w * 0.72, h * 0.58);
    ctx.lineTo(w, h * 0.48);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();
    ctx.fillStyle = '#5c2627';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.74);
    ctx.lineTo(w * 0.55, h * 0.58);
    ctx.lineTo(w, h * 0.70);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();
    ctx.fillStyle = '#2c171b';
    ctx.fillRect(0, h * 0.80, w, h * 0.20);
    ctx.fillRect(156, 134, 4, 70);
    ctx.fillRect(178, 134, 4, 70);
    ctx.fillRect(148, 118, 42, 18);
    ctx.beginPath();
    ctx.moveTo(142, 120);
    ctx.lineTo(169, 102);
    ctx.lineTo(196, 120);
    ctx.fill();
    ctx.fillStyle = '#f5e8d2';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TWO FORKS', w / 2, h - 22);
  });

  const mapTex = makeCanvasTex(320, 220, (ctx, w, h) => {
    ctx.fillStyle = '#e5d4b1';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#c4a878';
    ctx.lineWidth = 2;
    for (let r = 24; r < 140; r += 22) {
      ctx.beginPath();
      ctx.ellipse(98, 92, r * 1.15, r * 0.78, 0.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(235, 138, r * 0.85, r * 0.65, -0.3, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#c23a2c';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(35, 185);
    ctx.lineTo(95, 110);
    ctx.lineTo(175, 120);
    ctx.lineTo(240, 62);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#c23a2c';
    for (const [px, py] of [[95, 110], [175, 120], [240, 62]]) {
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const flyerTex = makeCanvasTex(256, 300, (ctx, w, h) => {
    ctx.fillStyle = '#ede2cb';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#b5482e';
    ctx.fillRect(16, 16, w - 32, 46);
    ctx.fillStyle = '#f5efe4';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FIRE DANGER', w / 2, 47);
    ctx.fillStyle = '#e8a840';
    ctx.beginPath();
    ctx.moveTo(32, 175);
    ctx.arc(128, 175, 96, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#2e5942';
    ctx.beginPath();
    ctx.moveTo(128, 175);
    ctx.lineTo(50, 118);
    ctx.lineTo(128, 145);
    ctx.fill();
    ctx.fillStyle = '#3a2b20';
    ctx.fillRect(124, 98, 8, 78);
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('EXTREME TODAY', w / 2, 224);
    ctx.fillStyle = '#6b5848';
    for (let i = 0; i < 3; i++) ctx.fillRect(36, 246 + i * 14, w - 72, 6);
  });

  const clockTex = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f2e8d4';
    ctx.beginPath();
    ctx.arc(128, 128, 122, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#342419';
    ctx.lineWidth = 8;
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.strokeStyle = i % 3 === 0 ? '#2b1d14' : '#6c5646';
      ctx.lineWidth = i % 3 === 0 ? 7 : 4;
      ctx.beginPath();
      ctx.moveTo(128 + Math.sin(a) * 92, 128 - Math.cos(a) * 92);
      ctx.lineTo(128 + Math.sin(a) * 110, 128 - Math.cos(a) * 110);
      ctx.stroke();
    }
  });

  const paperTex = makeCanvasTex(180, 220, (ctx, w, h) => {
    ctx.fillStyle = '#f5eedc';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#4a3d32';
    ctx.fillRect(22, 24, 90, 8);
    ctx.fillStyle = '#736558';
    for (let i = 0; i < 9; i++) {
      ctx.fillRect(22, 48 + i * 16, i % 3 === 2 ? 102 : 134, 5);
    }
  });

  const journalTex = makeCanvasTex(256, 320, (ctx, w, h) => {
    ctx.fillStyle = '#5a3826';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#d8a242';
    ctx.lineWidth = 6;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.fillStyle = '#d8a242';
    ctx.beginPath();
    ctx.arc(128, 148, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a3826';
    ctx.beginPath();
    ctx.arc(128, 148, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d8a242';
    ctx.beginPath();
    ctx.moveTo(128, 116);
    ctx.lineTo(138, 138);
    ctx.lineTo(160, 148);
    ctx.lineTo(138, 158);
    ctx.lineTo(128, 180);
    ctx.lineTo(118, 158);
    ctx.lineTo(96, 148);
    ctx.lineTo(118, 138);
    ctx.closePath();
    ctx.fill();
  });

  cachedCabinTextures = { posterTex, mapTex, flyerTex, clockTex, paperTex, journalTex };
  return cachedCabinTextures;
}

function geoTris(g) {
  return g.index ? g.index.count / 3 : g.attributes.position.count / 3;
}

function createTriGeo(a, b, c) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Detailed 10.0m x 6.0m x 3.5m Firewatch Warden Cabin with 4-zone interior,
 * cutaway roof/wall groups, instanced clapboards/shingles/floorboards, and interactables.
 */
export function createWardenCabin(options = {}) {
  const decorate = options.decorate || (m => m);
  const { posterTex, mapTex, flyerTex, clockTex, paperTex, journalTex } = getWardenCabinTextures();

  const flat = (hex, opts = {}) => decorate(new THREE.MeshStandardMaterial({
    color: hex,
    flatShading: true,
    roughness: opts.roughness ?? 0.88,
    metalness: opts.metalness ?? 0.04,
    side: opts.double ? THREE.DoubleSide : THREE.FrontSide
  }));

  const MAT = {
    trim: flat('#3d281b', { roughness: 0.90 }),
    wainscot: flat('#6e482f'),
    plaster: flat('#d9c5a6', { roughness: 0.94 }),
    baseboard: flat('#4a3020'),
    floorPine: flat('#ffffff', { roughness: 0.84 }),
    clapboard: flat('#ffffff', { roughness: 0.88 }),
    shingle: flat('#ffffff', { roughness: 0.90 }),
    concrete: flat('#8e8982', { roughness: 0.95 }),
    iron: flat('#2c2827', { roughness: 0.68, metalness: 0.28 }),
    brass: flat('#cfa042', { roughness: 0.40, metalness: 0.48 }),
    cream: flat('#e8decb', { roughness: 0.86 }),
    sage: flat('#6e7d67', { roughness: 0.88 }),
    butcher: flat('#9a6840', { roughness: 0.82 }),
    rust: flat('#b5482e', { roughness: 0.86 }),
    terracotta: flat('#b95a3c', { roughness: 0.90 }),
    teal: flat('#4f7c78', { roughness: 0.90 }),
    mustard: flat('#d6a33a', { roughness: 0.88 }),
    orange: flat('#cf6930', { roughness: 0.88 }),
    porcelain: flat('#efeae0', { roughness: 0.35 }),
    rope: flat('#c6a777', { roughness: 0.94 }),
    rubber: flat('#282524', { roughness: 0.96 }),
    glass: new THREE.MeshStandardMaterial({
      color: '#cfe2f2',
      emissive: '#f5b841',
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      roughness: 0.15,
      side: THREE.DoubleSide
    }),
    glow: new THREE.MeshStandardMaterial({
      color: '#ffe082',
      emissive: '#ffad33',
      emissiveIntensity: 1.9,
      flatShading: true,
      roughness: 0.25
    }),
    ember: new THREE.MeshStandardMaterial({
      color: '#ff9633',
      emissive: '#ff4d14',
      emissiveIntensity: 2.1,
      flatShading: true,
      roughness: 0.35
    }),
    smoke: flat('#b5b0aa', { roughness: 0.96 })
  };

  const edgeMat = new THREE.LineBasicMaterial({ color: '#241712', transparent: true, opacity: 0.48 });

  let totalTris = 0;
  let instancedBatches = 0;
  let totalInstances = 0;
  const allEdges = [];

  function addPart(geo, mat, parent, opts = {}) {
    const mesh = new THREE.Mesh(geo, mat);
    if (opts.pos) mesh.position.set(...opts.pos);
    if (opts.rot) mesh.rotation.set(...opts.rot);
    if (opts.scale) mesh.scale.set(...opts.scale);
    mesh.castShadow = opts.castShadow ?? true;
    mesh.receiveShadow = opts.receiveShadow ?? true;
    parent.add(mesh);

    if (!opts.noCount) totalTris += geoTris(geo);

    if (opts.edge !== false) {
      const line = new THREE.LineSegments(new THREE.EdgesGeometry(geo, opts.edgeAngle ?? 28), edgeMat);
      mesh.add(line);
      allEdges.push(line);
    }
    return mesh;
  }

  function addBox(x0, x1, y0, y1, z0, z1, mat, parent, opts = {}) {
    const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
    if (w < 0.002 || h < 0.002 || d < 0.002) return null;
    return addPart(new THREE.BoxGeometry(w, h, d), mat, parent, {
      ...opts,
      pos: [(x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5]
    });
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

  const root = new THREE.Group();
  root.name = 'WardenCabin';
  const cabinRoot = new THREE.Group();
  root.add(cabinRoot);

  const roofFullGroup = new THREE.Group();
  const roofFrontGroup = new THREE.Group();
  const roofBackGroup = new THREE.Group();
  const frontWallGroup = new THREE.Group();
  cabinRoot.add(roofFullGroup, frontWallGroup);
  roofFullGroup.add(roofFrontGroup, roofBackGroup);

  const interactables = [];
  function registerInteractable({ id, labelOn, labelOff, isOn, group, anchor, radius = 2.35, action }) {
    const hlLines = [];
    const mats = new Set();
    group.traverse(obj => {
      if (obj.isMesh && obj.material && !obj.material.transparent && obj.material.type !== 'ShaderMaterial') {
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
    const it = { id, labelOn, labelOff, isOn, group, anchor: new THREE.Vector3(...anchor), radius, action, mats: [...mats], hlLines, glow: 0 };
    interactables.push(it);
    return it;
  }

  // Foundation, skirting, honey-pine floorboards & front steps
  const FOOT_X = [-4.72, -2.36, 0.0, 2.36, 4.72];
  const FOOT_Z = [-2.72, 0.0, 2.72];
  const padM = [], pierM = [];
  for (const px of FOOT_X) {
    for (const pz of FOOT_Z) {
      padM.push(makeMat([px, 0.05, pz]));
      pierM.push(makeMat([px, 0.23, pz]));
    }
  }
  addInstanced(new THREE.BoxGeometry(0.46, 0.10, 0.46), MAT.concrete, padM, cabinRoot, { castShadow: false });
  addInstanced(new THREE.CylinderGeometry(0.16, 0.20, 0.34, 4), MAT.trim, pierM, cabinRoot);

  // Solid recessed stone foundation plinth & gravel pad so no hollow gap shows around edges
  addBox(-4.96, 4.96, -0.35, 0.36, -2.96, 2.96, MAT.concrete, cabinRoot, { edge: false, castShadow: false });
  addBox(-5.0, 5.0, 0.34, 0.48, -3.0, -2.84, MAT.trim, cabinRoot);
  addBox(-5.0, 5.0, 0.34, 0.48, 2.84, 3.0, MAT.trim, cabinRoot);
  addBox(-5.0, -4.84, 0.34, 0.48, -2.84, 2.84, MAT.trim, cabinRoot);
  addBox(4.84, 5.0, 0.34, 0.48, -2.84, 2.84, MAT.trim, cabinRoot);

  const skirtM = [];
  for (let x = -4.60; x <= 4.60; x += 0.28) {
    if (x > -3.18 && x < -1.72) continue;
    skirtM.push(makeMat([x, 0.18, 2.88]));
    skirtM.push(makeMat([x, 0.18, -2.88]));
  }
  for (let z = -2.55; z <= 2.55; z += 0.28) {
    skirtM.push(makeMat([-4.88, 0.18, z], [0, Math.PI / 2, 0]));
    skirtM.push(makeMat([4.88, 0.18, z], [0, Math.PI / 2, 0]));
  }
  addInstanced(new THREE.BoxGeometry(0.08, 0.32, 0.03), MAT.baseboard, skirtM, cabinRoot, { castShadow: false });

  addBox(-4.94, 4.94, 0.36, 0.46, -2.94, 2.94, MAT.trim, cabinRoot, { edge: false });

  const pineShades = ['#9a6b42', '#90623b', '#a37349', '#885b37', '#966740'];
  const plankM = [], plankC = [];
  for (let row = 0; row < 20; row++) {
    const z = -2.85 + row * 0.30;
    const off = (row % 2) * 0.8;
    for (let i = 0; i < 4; i++) {
      const x0 = Math.max(-4.96, -5.0 + off + i * 2.5 - (off > 0 ? 1.2 : 0));
      const x1 = Math.min(4.96, x0 + 2.46);
      if (x1 - x0 < 0.3) continue;
      plankM.push(makeMat([(x0 + x1) * 0.5, 0.47, z], [0, 0, 0], [x1 - x0, 1, 1]));
      plankC.push(pineShades[(row + i * 2) % pineShades.length]);
    }
  }
  addInstanced(new THREE.BoxGeometry(1, 0.03, 0.285), MAT.floorPine, plankM, cabinRoot, { colors: plankC, castShadow: false });

  for (let i = 0; i < 3; i++) {
    const yTop = 0.48 - (i + 1) * (0.48 / 3.0);
    const z0 = 3.0 + i * 0.30;
    addBox(-3.15, -1.75, 0.0, yTop - 0.03, z0, z0 + 0.28, MAT.trim, cabinRoot, { edge: false });
    addBox(-3.18, -1.72, yTop - 0.03, yTop, z0, z0 + 0.32, MAT.butcher, cabinRoot);
  }
  for (const sx of [-3.18, -1.72]) {
    addBox(sx - 0.04, sx + 0.04, 0.0, 0.40, 2.98, 3.92, MAT.trim, cabinRoot);
    addBox(sx - 0.045, sx + 0.045, 0.0, 0.78, 3.84, 3.93, MAT.trim, cabinRoot);
    addPart(new THREE.BoxGeometry(0.08, 0.06, 1.08), MAT.trim, cabinRoot, { pos: [sx, 0.98, 3.44], rot: [0.43, 0, 0] });
  }

  // Walls, windows, curtains & clapboard courses
  const WALL_Y0 = 0.48, WALL_Y1 = 2.60, WALL_T = 0.14;
  const clapColors = ['#7a4d30', '#6d4329', '#855638', '#643c25', '#74492d'];
  const clapM = [], clapC = [];
  const clapCutM = [], clapCutC = [];

  function addWindowAssembly(axis, fixedCoord, center, width, yMin, yMax, inSide, parent, hasCurtains = true) {
    const a0 = center - width / 2, a1 = center + width / 2;
    const midY = (yMin + yMax) / 2, h = yMax - yMin;
    const outSide = -inSide;

    if (axis === 'z') {
      addPart(new THREE.PlaneGeometry(width, h), MAT.glass, parent, { pos: [center, midY, fixedCoord], edge: false, castShadow: false });
      addBox(a0 - 0.06, a1 + 0.06, yMin - 0.06, yMin, fixedCoord + outSide * 0.01, fixedCoord + outSide * 0.14, MAT.trim, parent);
      addBox(a0 - 0.07, a1 + 0.07, yMax, yMax + 0.06, fixedCoord + outSide * 0.01, fixedCoord + outSide * 0.13, MAT.trim, parent);
      addBox(a0 - 0.07, a0, yMin, yMax, fixedCoord - 0.09, fixedCoord + 0.09, MAT.trim, parent, { edge: false });
      addBox(a1, a1 + 0.07, yMin, yMax, fixedCoord - 0.09, fixedCoord + 0.09, MAT.trim, parent, { edge: false });
      addBox(center - 0.018, center + 0.018, yMin, yMax, fixedCoord - 0.025, fixedCoord + 0.025, MAT.trim, parent, { edge: false });
      addBox(a0, a1, midY - 0.018, midY + 0.018, fixedCoord - 0.025, fixedCoord + 0.025, MAT.trim, parent, { edge: false });
      if (hasCurtains) {
        const cz = fixedCoord + inSide * 0.12;
        addPart(new THREE.CylinderGeometry(0.014, 0.014, width + 0.24, 6), MAT.iron, parent, {
          pos: [center, yMax + 0.07, cz], rot: [0, 0, Math.PI / 2], edge: false, castShadow: false
        });
        const drapeMat = (Math.round(center * 10) % 2 === 0) ? MAT.teal : MAT.mustard;
        addBox(a0 - 0.04, a0 + 0.18, yMin + 0.04, yMax + 0.05, cz - 0.025, cz + 0.025, drapeMat, parent, { edge: false });
        addBox(a1 - 0.18, a1 + 0.04, yMin + 0.04, yMax + 0.05, cz - 0.025, cz + 0.025, drapeMat, parent, { edge: false });
      }
    } else {
      addPart(new THREE.PlaneGeometry(width, h), MAT.glass, parent, {
        pos: [fixedCoord, midY, center], rot: [0, Math.PI / 2, 0], edge: false, castShadow: false
      });
      addBox(fixedCoord + outSide * 0.01, fixedCoord + outSide * 0.14, yMin - 0.06, yMin, a0 - 0.06, a1 + 0.06, MAT.trim, parent);
      addBox(fixedCoord + outSide * 0.01, fixedCoord + outSide * 0.13, yMax, yMax + 0.06, a0 - 0.07, a1 + 0.07, MAT.trim, parent);
      addBox(fixedCoord - 0.09, fixedCoord + 0.09, yMin, yMax, a0 - 0.07, a0, MAT.trim, parent, { edge: false });
      addBox(fixedCoord - 0.09, fixedCoord + 0.09, yMin, yMax, a1, a1 + 0.07, MAT.trim, parent, { edge: false });
      addBox(fixedCoord - 0.025, fixedCoord + 0.025, yMin, yMax, center - 0.018, center + 0.018, MAT.trim, parent, { edge: false });
      addBox(fixedCoord - 0.025, fixedCoord + 0.025, midY - 0.018, midY + 0.018, a0, a1, MAT.trim, parent, { edge: false });
      if (hasCurtains) {
        const cx = fixedCoord + inSide * 0.12;
        addPart(new THREE.CylinderGeometry(0.014, 0.014, width + 0.24, 6), MAT.iron, parent, {
          pos: [cx, yMax + 0.07, center], rot: [Math.PI / 2, 0, 0], edge: false, castShadow: false
        });
        const drapeMat = (Math.round(center * 10) % 2 === 0) ? MAT.mustard : MAT.teal;
        addBox(cx - 0.025, cx + 0.025, yMin + 0.04, yMax + 0.05, a0 - 0.04, a0 + 0.18, drapeMat, parent, { edge: false });
        addBox(cx - 0.025, cx + 0.025, yMin + 0.04, yMax + 0.05, a1 - 0.18, a1 + 0.04, drapeMat, parent, { edge: false });
      }
    }
  }

  function buildWall(axis, fixedCoord, start, end, openings, inSide, parent, targetClapM = clapM, targetClapC = clapC) {
    const sorted = [...openings].sort((p, q) => (p.center - p.width / 2) - (q.center - q.width / 2));
    const outSide = -inSide;
    const WAIN_Y = 1.28;

    const putSeg = (a0, a1, y0, y1) => {
      if (a1 - a0 <= 0.01 || y1 - y0 <= 0.01) return;
      const bands = [];
      if (y0 < WAIN_Y) bands.push([y0, Math.min(y1, WAIN_Y), MAT.wainscot]);
      if (y1 > WAIN_Y) bands.push([Math.max(y0, WAIN_Y), y1, MAT.plaster]);

      for (const [by0, by1, mat] of bands) {
        if (axis === 'z') {
          addBox(a0, a1, by0, by1, fixedCoord - WALL_T / 2, fixedCoord + WALL_T / 2, mat, parent, { edge: false });
        } else {
          addBox(fixedCoord - WALL_T / 2, fixedCoord + WALL_T / 2, by0, by1, a0, a1, mat, parent, { edge: false });
        }
      }
      const courseH = 0.16;
      const len = a1 - a0;
      const midA = (a0 + a1) * 0.5;
      for (let y = y0 + courseH * 0.5; y < y1 - 0.01; y += courseH) {
        const idx = Math.abs(Math.floor(y * 7 + midA * 3)) % clapColors.length;
        if (axis === 'z') {
          targetClapM.push(makeMat([midA, y, fixedCoord + outSide * (WALL_T / 2 + 0.016)], [outSide * 0.09, 0, 0], [len, 1, 1]));
        } else {
          targetClapM.push(makeMat([fixedCoord + outSide * (WALL_T / 2 + 0.016), y, midA], [0, Math.PI / 2, -outSide * 0.09], [len, 1, 1]));
        }
        targetClapC.push(clapColors[idx]);
      }
    };

    let cur = start;
    for (const op of sorted) {
      const a0 = op.center - op.width / 2, a1 = op.center + op.width / 2;
      putSeg(cur, a0, WALL_Y0, WALL_Y1);
      putSeg(a0, a1, WALL_Y0, op.yMin);
      putSeg(a0, a1, op.yMax, WALL_Y1);
      if (!op.isDoor) addWindowAssembly(axis, fixedCoord, op.center, op.width, op.yMin, op.yMax, inSide, parent, op.curtains !== false);
      cur = a1;
    }
    putSeg(cur, end, WALL_Y0, WALL_Y1);

    const trimPos = fixedCoord + inSide * (WALL_T / 2 + 0.018);
    if (axis === 'z') {
      addBox(start, end, WALL_Y0, WALL_Y0 + 0.10, trimPos - 0.018, trimPos + 0.018, MAT.baseboard, parent, { edge: false, castShadow: false });
      addBox(start, end, WALL_Y1 - 0.09, WALL_Y1, trimPos - 0.018, trimPos + 0.018, MAT.baseboard, parent, { edge: false, castShadow: false });
    } else {
      addBox(trimPos - 0.018, trimPos + 0.018, WALL_Y0, WALL_Y0 + 0.10, start, end, MAT.baseboard, parent, { edge: false, castShadow: false });
      addBox(trimPos - 0.018, trimPos + 0.018, WALL_Y1 - 0.09, WALL_Y1, start, end, MAT.baseboard, parent, { edge: false, castShadow: false });
    }
  }

  buildWall('x', -4.93, -3.0, 1.1, [{ center: -0.95, width: 1.35, yMin: 1.32, yMax: 2.22 }], 1, cabinRoot);
  buildWall('z', 1.1, -5.0, -1.2, [{ center: -2.35, width: 0.96, yMin: 0.48, yMax: 2.42, isDoor: true }], -1, cabinRoot);
  buildWall('x', -1.2, 1.1, 3.0, [{ center: 2.05, width: 0.65, yMin: 1.48, yMax: 2.18, curtains: false }], 1, cabinRoot);
  buildWall('z', 2.93, -1.2, 5.0, [
    { center: 0.55, width: 1.60, yMin: 1.28, yMax: 2.24 },
    { center: 3.35, width: 1.55, yMin: 1.32, yMax: 2.22 }
  ], -1, frontWallGroup, clapCutM, clapCutC);
  buildWall('x', 4.93, -3.0, 3.0, [
    { center: -1.55, width: 0.85, yMin: 1.45, yMax: 2.15, curtains: false },
    { center: 0.85, width: 1.35, yMin: 1.32, yMax: 2.22 }
  ], -1, cabinRoot);
  buildWall('z', -2.93, -5.0, 5.0, [
    { center: -2.55, width: 1.25, yMin: 1.32, yMax: 2.22 },
    { center: 1.75, width: 1.20, yMin: 1.32, yMax: 2.22 }
  ], 1, cabinRoot);

  const clapGeo = new THREE.BoxGeometry(1, 0.175, 0.032);
  addInstanced(clapGeo, MAT.clapboard, clapM, cabinRoot, { colors: clapC, castShadow: true });
  addInstanced(clapGeo, MAT.clapboard, clapCutM, frontWallGroup, { colors: clapCutC, castShadow: true });

  for (const side of [-1, 1]) {
    const gx = side * 4.94;
    addPart(createTriGeo([gx, 2.60, side > 0 ? -3.0 : 3.0], [gx, 2.60, side > 0 ? 3.0 : -3.0], [gx, 3.42, 0.0]), MAT.wainscot, cabinRoot);
    for (let bz = -2.4; bz <= 2.4; bz += 0.48) {
      const topY = 3.42 - Math.abs(bz) * 0.2733;
      if (topY > 2.64) addBox(gx + side * 0.01, gx + side * 0.035, 2.60, topY, bz - 0.025, bz + 0.025, MAT.trim, cabinRoot, { edge: false });
    }
    addBox(gx + side * 0.02, gx + side * 0.06, 2.84, 3.16, -0.26, 0.26, MAT.trim, cabinRoot);
    addBox(gx + side * 0.04, gx + side * 0.08, 2.90, 3.10, -0.18, 0.18, MAT.iron, cabinRoot, { edge: false });
  }

  for (const [cx, cz] of [[-4.96, -2.96], [4.96, -2.96], [4.96, 2.96], [-4.96, 1.06], [-1.20, 2.96]]) {
    addBox(cx - 0.09, cx + 0.09, WALL_Y0, WALL_Y1, cz - 0.09, cz + 0.09, MAT.trim, cabinRoot);
  }

  // Roof & Shingles
  const SLOPE_ANG = Math.atan((3.42 - 2.60) / 3.0);
  const slopeLen = Math.hypot(3.38, 3.38 * 0.27333);

  addPart(new THREE.BoxGeometry(10.52, 0.10, slopeLen), MAT.baseboard, roofBackGroup, { pos: [0, 2.96, -1.69], rot: [-SLOPE_ANG, 0, 0] });
  addPart(new THREE.BoxGeometry(10.52, 0.10, slopeLen), MAT.baseboard, roofFrontGroup, { pos: [0, 2.96, 1.69], rot: [SLOPE_ANG, 0, 0] });

  const shinCols = ['#463228', '#4f392d', '#3d2b22', '#583f31', '#49342a'];
  const shinBackM = [], shinBackC = [], shinFrontM = [], shinFrontC = [];
  for (let row = 0; row < 10; row++) {
    const t = (row + 0.5) / 10;
    const dist = t * 3.36;
    const y = 3.42 - dist * 0.27333 + 0.068;
    for (let col = 0; col < 14; col++) {
      const x = -4.90 + col * 0.75 + (row % 2) * 0.12;
      const cHex = shinCols[(row * 3 + col) % shinCols.length];
      shinBackM.push(makeMat([Math.max(-4.95, Math.min(4.95, x)), y, -dist], [-SLOPE_ANG - 0.04, 0, 0]));
      shinBackC.push(cHex);
      shinFrontM.push(makeMat([Math.max(-4.95, Math.min(4.95, x)), y, dist], [SLOPE_ANG + 0.04, 0, 0]));
      shinFrontC.push(cHex);
    }
  }
  const shingleGeo = new THREE.BoxGeometry(0.73, 0.032, 0.36);
  addInstanced(shingleGeo, MAT.shingle, shinBackM, roofBackGroup, { colors: shinBackC });
  addInstanced(shingleGeo, MAT.shingle, shinFrontM, roofFrontGroup, { colors: shinFrontC });

  addBox(-5.18, 5.18, 3.38, 3.46, -0.32, 0.0, MAT.trim, roofBackGroup);
  addBox(-5.18, 5.18, 3.46, 3.50, -0.22, 0.0, MAT.butcher, roofBackGroup);
  addBox(-5.18, 5.18, 3.38, 3.46, 0.0, 0.32, MAT.trim, roofFrontGroup);
  addBox(-5.18, 5.18, 3.46, 3.50, 0.0, 0.22, MAT.butcher, roofFrontGroup);

  const rafterM = [];
  for (let x = -4.8; x <= 4.8; x += 0.8) {
    rafterM.push(makeMat([x, 2.48, -3.18], [-SLOPE_ANG, 0, 0]));
    rafterM.push(makeMat([x, 2.48, 3.18], [SLOPE_ANG, 0, 0]));
  }
  addInstanced(new THREE.BoxGeometry(0.08, 0.14, 0.44), MAT.trim, rafterM, roofFullGroup);

  addBox(-5.0, 5.0, 3.24, 3.36, -0.09, 0.09, MAT.trim, roofBackGroup, { edge: false });
  for (const tx of [-2.6, 0.0, 2.6]) {
    addBox(tx - 0.07, tx + 0.07, 2.52, 2.64, -2.86, 2.86, MAT.trim, roofBackGroup, { edge: false });
    addBox(tx - 0.06, tx + 0.06, 2.64, 3.26, -0.06, 0.06, MAT.trim, roofBackGroup, { edge: false });
  }

  addBox(3.01, 3.49, 2.62, 4.10, -2.60, -2.12, MAT.iron, roofBackGroup);
  addBox(2.94, 3.56, 4.02, 4.14, -2.67, -2.05, MAT.concrete, roofBackGroup);
  addBox(2.90, 3.60, 4.24, 4.30, -2.71, -2.01, MAT.iron, roofBackGroup);
  for (const [fx, fz] of [[3.04, -2.57], [3.46, -2.57], [3.04, -2.15], [3.46, -2.15]]) {
    addBox(fx - 0.02, fx + 0.02, 4.12, 4.25, fz - 0.02, fz + 0.02, MAT.iron, roofBackGroup, { edge: false });
  }

  // Porch posts, balustrade, door, lanterns & exterior props
  for (const [px, pz] of [[-4.91, 2.91], [-3.28, 2.91], [-1.62, 2.91], [-4.91, 1.15]]) {
    addBox(px - 0.085, px + 0.085, WALL_Y0, WALL_Y1, pz - 0.085, pz + 0.085, MAT.trim, cabinRoot);
    if (pz > 2.0) {
      addPart(new THREE.BoxGeometry(0.08, 0.08, 0.42), MAT.trim, cabinRoot, { pos: [px, 2.38, pz - 0.22], rot: [-0.72, 0, 0], edge: false });
    }
  }
  addBox(-5.0, -1.2, 2.48, 2.60, 2.83, 2.99, MAT.trim, cabinRoot);
  for (const ry of [1.34, 0.66]) {
    addBox(-4.95, -4.87, ry - 0.04, ry + 0.04, 1.15, 2.91, MAT.trim, cabinRoot);
    addBox(-4.91, -3.28, ry - 0.04, ry + 0.04, 2.87, 2.95, MAT.trim, cabinRoot);
  }
  const balM = [];
  for (let z = 1.42; z <= 2.66; z += 0.28) balM.push(makeMat([-4.91, 1.00, z]));
  for (let x = -4.64; x <= -3.52; x += 0.28) balM.push(makeMat([x, 1.00, 2.91]));
  addInstanced(new THREE.BoxGeometry(0.05, 0.64, 0.05), MAT.baseboard, balM, cabinRoot);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(-1.87, 0.48, 1.10);
  cabinRoot.add(doorPivot);
  addBox(-0.96, 0.0, 0.0, 1.94, -0.04, 0.04, MAT.wainscot, doorPivot);
  addBox(-0.84, -0.12, 0.14, 0.90, -0.05, 0.05, MAT.baseboard, doorPivot, { edge: false });
  addPart(new THREE.PlaneGeometry(0.62, 0.62), MAT.glass, doorPivot, { pos: [-0.48, 1.42, 0.045], edge: false, castShadow: false });
  addPart(new THREE.PlaneGeometry(0.62, 0.62), MAT.glass, doorPivot, { pos: [-0.48, 1.42, -0.045], rot: [0, Math.PI, 0], edge: false, castShadow: false });
  addPart(new THREE.SphereGeometry(0.04, 7, 5), MAT.brass, doorPivot, { pos: [-0.84, 0.96, 0.08], edge: false });
  addPart(new THREE.SphereGeometry(0.04, 7, 5), MAT.brass, doorPivot, { pos: [-0.84, 0.96, -0.08], edge: false });
  registerInteractable({ id: 'door', labelOn: 'Close Front Door', labelOff: 'Open Front Door', group: doorPivot, anchor: [-2.35, 1.40, 1.10] });

  const usePointLights = options.enablePointLights !== false;
  const lamps = [];
  function buildLantern(parent, pos, intensity = 3.2) {
    const g = new THREE.Group();
    g.position.set(...pos);
    parent.add(g);
    addPart(new THREE.BoxGeometry(0.04, 0.04, 0.18), MAT.iron, g, { pos: [0, 0.22, -0.09], edge: false });
    addPart(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 5), MAT.iron, g, { pos: [0, 0.14, 0], edge: false });
    addPart(new THREE.ConeGeometry(0.11, 0.09, 6), MAT.iron, g, { pos: [0, 0.06, 0] });
    addPart(new THREE.CylinderGeometry(0.085, 0.095, 0.045, 6), MAT.iron, g, { pos: [0, -0.14, 0] });
    const core = addPart(new THREE.CylinderGeometry(0.065, 0.06, 0.16, 6), MAT.glow.clone(), g, { pos: [0, -0.04, 0], castShadow: false });
    let light = null;
    if (usePointLights) {
      light = new THREE.PointLight('#ffba49', intensity, 8.5, 1.6);
      light.position.set(0, -0.04, 0);
      g.add(light);
    }
    const obj = { group: g, light, core, baseInt: intensity, on: true };
    lamps.push(obj);
    return obj;
  }

  const porchLantern = buildLantern(cabinRoot, [-1.55, 2.02, 1.30], 3.4);
  registerInteractable({ id: 'porch_lantern', labelOn: 'Turn Off Porch Lantern', labelOff: 'Light Porch Lantern', group: porchLantern.group, anchor: [-1.55, 1.95, 1.30] });

  const flyerGroup = new THREE.Group();
  flyerGroup.position.set(-3.95, 1.65, 1.19);
  cabinRoot.add(flyerGroup);
  addBox(-0.42, 0.42, -0.48, 0.48, -0.03, 0.02, MAT.trim, flyerGroup);
  addPart(new THREE.PlaneGeometry(0.72, 0.84), new THREE.MeshStandardMaterial({ map: flyerTex, roughness: 0.9 }), flyerGroup, { pos: [0, 0, 0.026], edge: false, castShadow: false });
  registerInteractable({ id: 'flyer', labelOn: 'Read Fire Danger Bulletin', labelOff: 'Read Fire Danger Bulletin', group: flyerGroup, anchor: [-3.95, 1.65, 1.35] });

  // Porch Props
  addBox(-4.82, -4.40, 0.48, 1.24, 1.24, 1.72, MAT.trim, cabinRoot, { edge: false });
  const logM = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 3; c++) logM.push(makeMat([-4.61, 0.56 + r * 0.14, 1.34 + c * 0.14], [0, 0, Math.PI / 2]));
  }
  addInstanced(new THREE.CylinderGeometry(0.06, 0.06, 0.36, 6), MAT.wainscot, logM, cabinRoot);

  addBox(-4.38, -3.92, 0.82, 0.88, 1.92, 2.38, MAT.butcher, cabinRoot);
  addBox(-4.38, -3.92, 0.88, 1.38, 1.92, 1.98, MAT.trim, cabinRoot);
  addBox(-4.34, -3.96, 0.88, 0.96, 2.02, 2.34, MAT.terracotta, cabinRoot, { edge: false });

  addPart(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 10), MAT.brass, cabinRoot, { pos: [-4.76, 1.48, 2.38], rot: [0, 0, Math.PI / 2] });
  addPart(new THREE.TorusGeometry(0.16, 0.05, 6, 10), MAT.rust, cabinRoot, { pos: [-4.72, 1.48, 2.38], rot: [0, Math.PI / 2, 0], edge: false });

  addBox(-2.82, -1.96, 0.48, 0.50, 1.24, 1.66, MAT.rubber, cabinRoot, { edge: false, castShadow: false });
  addBox(-3.04, -2.92, 0.48, 0.68, 1.28, 1.50, MAT.baseboard, cabinRoot, { edge: false });
  addBox(-2.90, -2.78, 0.48, 0.68, 1.28, 1.50, MAT.baseboard, cabinRoot, { edge: false });

  addBox(-4.05, -3.35, 0.0, 0.52, 3.06, 3.56, MAT.baseboard, cabinRoot);
  addBox(5.06, 5.56, 0.0, 0.54, 1.60, 2.25, MAT.baseboard, cabinRoot);
  addBox(5.06, 5.48, 0.0, 0.46, -2.10, -1.55, MAT.wainscot, cabinRoot);

  // Zone 1: Study
  addBox(-4.84, -3.96, 1.18, 1.24, -1.85, -0.05, MAT.butcher, cabinRoot);
  addBox(-4.80, -4.00, 0.48, 1.18, -1.80, -1.42, MAT.wainscot, cabinRoot);
  addBox(-4.80, -4.00, 0.48, 1.18, -0.48, -0.10, MAT.wainscot, cabinRoot);
  addBox(-4.42, -4.12, 1.24, 1.255, -1.25, -0.65, MAT.sage, cabinRoot, { edge: false, castShadow: false });
  addPart(new THREE.CylinderGeometry(0.04, 0.045, 0.09, 6), MAT.teal, cabinRoot, { pos: [-4.16, 1.285, -0.26], edge: false });

  const journalGroup = new THREE.Group();
  journalGroup.position.set(-4.26, 1.26, -0.82);
  journalGroup.rotation.y = 0.24;
  cabinRoot.add(journalGroup);
  addPart(new THREE.BoxGeometry(0.26, 0.042, 0.34), new THREE.MeshStandardMaterial({ map: journalTex, roughness: 0.72 }), journalGroup);
  addPart(new THREE.BoxGeometry(0.23, 0.032, 0.32), MAT.cream, journalGroup, { pos: [0.02, 0.002, 0], edge: false });
  addPart(new THREE.BoxGeometry(0.022, 0.012, 0.14), MAT.mustard, journalGroup, { pos: [0.05, 0.024, 0.17], edge: false });
  registerInteractable({ id: 'journal', labelOn: "Read Warden's Journal", labelOff: "Read Warden's Journal", group: journalGroup, anchor: [-4.26, 1.32, -0.82] });

  const twGroup = new THREE.Group();
  twGroup.position.set(-4.38, 1.24, -1.48);
  cabinRoot.add(twGroup);
  addBox(-0.18, 0.18, 0.0, 0.12, -0.18, 0.18, MAT.iron, twGroup);
  const twCarriage = addPart(new THREE.CylinderGeometry(0.035, 0.035, 0.34, 7), MAT.iron, twGroup, { pos: [-0.04, 0.15, 0], rot: [Math.PI / 2, 0, 0], edge: false });
  addPart(new THREE.PlaneGeometry(0.18, 0.22), new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.9, side: THREE.DoubleSide }), twGroup, { pos: [-0.06, 0.22, 0], rot: [0, Math.PI / 2, -0.18], edge: false });
  registerInteractable({ id: 'typewriter', labelOn: 'Type Dispatch Note', labelOff: 'Type Dispatch Note', group: twGroup, anchor: [-4.38, 1.38, -1.48] });

  const deskLamp = buildLantern(cabinRoot, [-4.58, 1.48, -0.32], 2.5);
  deskLamp.group.scale.setScalar(0.75);
  addPart(new THREE.CylinderGeometry(0.07, 0.08, 0.26, 6), MAT.brass, cabinRoot, { pos: [-4.58, 1.36, -0.32], edge: false });
  registerInteractable({ id: 'desk_lamp', labelOn: 'Turn Off Desk Lamp', labelOff: 'Turn On Desk Lamp', group: deskLamp.group, anchor: [-4.58, 1.45, -0.32] });

  addBox(-4.05, -2.55, 0.485, 0.50, -1.75, -0.15, MAT.rust, cabinRoot, { castShadow: false, edge: false });
  addBox(-4.05, -2.55, 0.50, 0.506, -1.35, -0.55, MAT.teal, cabinRoot, { castShadow: false, edge: false });
  addBox(-3.65, -3.20, 0.88, 0.94, -1.18, -0.72, MAT.butcher, cabinRoot, { rot: [0, 0.25, 0] });
  addBox(-3.26, -3.18, 0.94, 1.42, -1.18, -0.72, MAT.trim, cabinRoot, { rot: [0, 0.25, 0] });

  addBox(-4.72, -3.55, 0.48, 2.15, -2.86, -2.44, MAT.trim, cabinRoot);
  const bookM = [], bookC = [];
  const bCols = ['#b5482e', '#4f7c78', '#d6a33a', '#6e7d67', '#8c5338', '#e8decb'];
  for (const sy of [0.95, 1.35, 1.75]) {
    for (let i = 0; i < 11; i++) {
      bookM.push(makeMat([-4.58 + i * 0.088, sy, -2.62], [0, 0, (i % 5 === 0 ? 0.14 : 0)], [1, 0.82 + (i % 3) * 0.12, 1]));
      bookC.push(bCols[(i + Math.round(sy * 3)) % bCols.length]);
    }
  }
  addInstanced(new THREE.BoxGeometry(0.068, 0.24, 0.18), MAT.floorPine, bookM, cabinRoot, { colors: bookC });

  addPart(new THREE.BoxGeometry(0.76, 0.98, 0.04), MAT.trim, cabinRoot, { pos: [-3.55, 1.85, -2.84] });
  addPart(new THREE.PlaneGeometry(0.68, 0.90), new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.85 }), cabinRoot, { pos: [-3.55, 1.85, -2.815], edge: false, castShadow: false });
  addPart(new THREE.BoxGeometry(1.10, 0.78, 0.04), MAT.trim, cabinRoot, { pos: [-2.55, 2.02, -2.84] });
  addPart(new THREE.PlaneGeometry(1.02, 0.70), new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.88 }), cabinRoot, { pos: [-2.55, 2.02, -2.815], edge: false, castShadow: false });

  const crateGroup = new THREE.Group();
  crateGroup.position.set(-4.42, 0.48, 0.54);
  cabinRoot.add(crateGroup);
  addBox(-0.36, 0.36, 0.0, 0.40, -0.32, 0.32, MAT.wainscot, crateGroup);
  addPart(new THREE.TorusGeometry(0.11, 0.032, 5, 8), MAT.rope, crateGroup, { pos: [-0.12, 0.34, 0], rot: [Math.PI / 2, 0, 0], edge: false });
  addPart(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 6), MAT.rust, crateGroup, { pos: [0.16, 0.34, 0.06], rot: [0, 0, Math.PI / 2], edge: false });
  const crateLid = new THREE.Group();
  crateLid.position.set(0, 0.40, -0.32);
  crateGroup.add(crateLid);
  addBox(-0.38, 0.38, 0.0, 0.08, 0.0, 0.66, MAT.butcher, crateLid);
  registerInteractable({ id: 'crate', labelOn: 'Close Storage Crate', labelOff: 'Open Storage Crate', group: crateGroup, anchor: [-4.42, 0.85, 0.54] });

  // Zone 2: Bed Corner
  const bedGroup = new THREE.Group();
  cabinRoot.add(bedGroup);
  addBox(-1.60, 0.45, 0.66, 0.82, -2.84, -1.74, MAT.trim, bedGroup);
  addBox(-1.60, -1.50, 0.48, 1.38, -2.84, -1.74, MAT.wainscot, bedGroup);
  addBox(-1.50, 0.40, 0.82, 0.98, -2.80, -1.78, MAT.sage, bedGroup);
  addBox(-0.85, 0.42, 0.86, 1.02, -2.82, -1.76, MAT.orange, bedGroup);
  addBox(-1.42, -1.10, 0.98, 1.12, -2.68, -2.10, MAT.cream, bedGroup);
  addBox(-1.42, -1.10, 0.98, 1.12, -2.06, -1.84, MAT.cream, bedGroup);
  registerInteractable({ id: 'bed', labelOn: 'Rest (Cycle Time / Lighting)', labelOff: 'Rest (Cycle Time / Lighting)', group: bedGroup, anchor: [-0.55, 1.0, -2.28] });

  addBox(0.62, 1.18, 0.48, 0.96, -2.84, -2.30, MAT.wainscot, cabinRoot);
  const nightLantern = buildLantern(cabinRoot, [0.90, 1.14, -2.56], 2.2);
  nightLantern.group.scale.setScalar(0.72);
  registerInteractable({ id: 'night_lantern', labelOn: 'Turn Off Night Lantern', labelOff: 'Light Night Lantern', group: nightLantern.group, anchor: [0.90, 1.14, -2.56] });

  // Zone 3: Lounge & Stove
  addBox(-0.45, 1.55, 0.485, 0.50, -0.35, 1.65, MAT.terracotta, cabinRoot, { castShadow: false, edge: false });
  addBox(-0.15, 1.25, 0.50, 0.506, -0.05, 1.35, MAT.teal, cabinRoot, { castShadow: false, edge: false });
  addPart(new THREE.CylinderGeometry(0.62, 0.62, 0.06, 12), MAT.butcher, cabinRoot, { pos: [0.55, 1.22, 0.65] });
  addPart(new THREE.CylinderGeometry(0.09, 0.14, 0.72, 8), MAT.trim, cabinRoot, { pos: [0.55, 0.84, 0.65] });
  addPart(new THREE.CylinderGeometry(0.065, 0.075, 0.16, 7), MAT.teal, cabinRoot, { pos: [0.38, 1.33, 0.52], edge: false });
  addPart(new THREE.CylinderGeometry(0.038, 0.04, 0.08, 6), MAT.cream, cabinRoot, { pos: [0.68, 1.29, 0.76], edge: false });
  for (const [sx, sz] of [[-0.22, 0.96], [1.32, 0.36]]) {
    addPart(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 8), MAT.butcher, cabinRoot, { pos: [sx, 0.90, sz] });
    addPart(new THREE.CylinderGeometry(0.08, 0.11, 0.40, 6), MAT.trim, cabinRoot, { pos: [sx, 0.68, sz], edge: false });
  }

  const pendant = buildLantern(cabinRoot, [0.20, 2.38, 0.35], 3.8);
  registerInteractable({ id: 'pendant', labelOn: 'Turn Off Pendant Lamp', labelOff: 'Turn On Pendant Lamp', group: pendant.group, anchor: [0.20, 2.20, 0.35] });

  const stoveGroup = new THREE.Group();
  stoveGroup.position.set(3.25, 0.48, -2.36);
  cabinRoot.add(stoveGroup);
  addBox(-0.50, 0.50, 0.0, 0.06, -0.46, 0.46, MAT.concrete, stoveGroup, { castShadow: false });
  addBox(-0.32, 0.32, 0.16, 0.80, -0.28, 0.28, MAT.iron, stoveGroup);
  const stoveEmber = addBox(-0.18, 0.18, 0.28, 0.58, 0.27, 0.30, MAT.ember.clone(), stoveGroup, { edge: false });
  addPart(new THREE.CylinderGeometry(0.085, 0.085, 2.20, 8), MAT.iron, stoveGroup, { pos: [0, 1.88, 0] });
  let stoveLight = null;
  if (usePointLights) {
    stoveLight = new THREE.PointLight('#ff7624', 3.4, 6.5, 1.6);
    stoveLight.position.set(0, 0.45, 0.52);
    stoveGroup.add(stoveLight);
  }
  registerInteractable({ id: 'stove', labelOn: 'Extinguish Wood Stove', labelOff: 'Light Wood Stove', group: stoveGroup, anchor: [3.25, 1.0, -2.36] });

  addPart(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 12), MAT.trim, cabinRoot, { pos: [0.25, 2.28, -2.84], rot: [Math.PI / 2, 0, 0] });
  addPart(new THREE.CircleGeometry(0.15, 12), new THREE.MeshStandardMaterial({ map: clockTex, roughness: 0.85 }), cabinRoot, { pos: [0.25, 2.28, -2.812], edge: false, castShadow: false });
  const clockHandMin = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.11, 0.01), MAT.iron);
  clockHandMin.position.set(0.25, 2.28, -2.805);
  cabinRoot.add(clockHandMin);

  // Zone 4: L-Shaped Kitchen
  addBox(2.35, 4.88, 0.48, 1.32, 2.18, 2.86, MAT.cream, cabinRoot);
  addBox(2.32, 4.90, 1.32, 1.38, 2.16, 2.88, MAT.butcher, cabinRoot);
  addBox(2.90, 3.80, 1.35, 1.40, 2.32, 2.74, MAT.porcelain, cabinRoot, { edge: false });
  addPart(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 6), MAT.brass, cabinRoot, { pos: [3.35, 1.48, 2.78], edge: false });

  addBox(4.18, 4.88, 0.48, 1.32, -0.95, 2.86, MAT.cream, cabinRoot);
  addBox(4.16, 4.90, 1.32, 1.38, -0.97, 2.88, MAT.butcher, cabinRoot);
  addBox(4.14, 4.18, 0.62, 1.18, 0.45, 1.25, MAT.iron, cabinRoot, { edge: false });
  for (const [bx, bz] of [[4.36, 0.64], [4.68, 0.64], [4.36, 1.02], [4.68, 1.02]]) {
    addPart(new THREE.CylinderGeometry(0.095, 0.095, 0.025, 8), MAT.iron, cabinRoot, { pos: [bx, 1.39, bz], edge: false });
  }

  const kettleGroup = new THREE.Group();
  kettleGroup.position.set(4.52, 1.49, 0.84);
  cabinRoot.add(kettleGroup);
  addPart(new THREE.CylinderGeometry(0.08, 0.11, 0.16, 8), MAT.rust, kettleGroup);
  addPart(new THREE.TorusGeometry(0.075, 0.014, 5, 8, Math.PI), MAT.iron, kettleGroup, { pos: [0, 0.09, 0], edge: false });
  registerInteractable({ id: 'kettle', labelOn: 'Take Kettle Off Boil', labelOff: 'Boil Red Kettle', group: kettleGroup, anchor: [4.52, 1.56, 0.84] });

  addBox(4.22, 4.86, 0.48, 2.26, -1.92, -1.10, MAT.sage, cabinRoot);

  // FX attached in cabin local space so rotating/translating cabin preserves chimney & kettle placement!
  const smokeGeo = new THREE.DodecahedronGeometry(0.18, 0);
  const smokePuffs = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(smokeGeo, MAT.smoke);
    cabinRoot.add(m);
    smokePuffs.push({ mesh: m, phase: i / 6 });
  }
  const steamGeo = new THREE.OctahedronGeometry(0.055, 0);
  const steamPuffs = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(steamGeo, MAT.cream);
    cabinRoot.add(m);
    steamPuffs.push({ mesh: m, phase: i / 4 });
  }

  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color('#ffd37a') }, uOpacity: { value: 0.17 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv;
      void main(){
        float fadeY = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.3, vUv.y);
        float fadeX = smoothstep(0.0, 0.35, vUv.x) * smoothstep(1.0, 0.65, vUv.x);
        gl_FragColor = vec4(uColor, fadeY * fadeX * uOpacity);
      }`
  });
  const beamGroup = new THREE.Group();
  cabinRoot.add(beamGroup);
  for (const [bx, by, bz, bw, bh, rx, ry, rz] of [
    [-4.2, 1.55, -0.95, 1.15, 2.5, 0.25, -0.95, 0.32],
    [0.55, 1.50, 1.85, 1.45, 2.8, -0.95, 0.0, -0.2],
    [3.35, 1.55, 1.85, 1.35, 2.6, -0.95, 0.0, -0.2]
  ]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), beamMat);
    m.position.set(bx, by, bz);
    m.rotation.set(rx, ry, rz);
    beamGroup.add(m);
  }

  const DUST_COUNT = 75;
  const dustPos = new Float32Array(DUST_COUNT * 3);
  for (let i = 0; i < DUST_COUNT; i++) {
    dustPos[i * 3]     = -4.6 + Math.random() * 9.2;
    dustPos[i * 3 + 1] = 0.75 + Math.random() * 2.1;
    dustPos[i * 3 + 2] = -2.6 + Math.random() * 5.2;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({ color: '#ffe194', size: 0.055, transparent: true, opacity: 0.72, depthWrite: false });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  cabinRoot.add(dustPoints);

  return {
    root,
    cabinRoot,
    radius: 6.0,
    width: 10.0,
    depth: 6.0,
    floorY: 0.48,
    parts: {
      roofFullGroup,
      roofFrontGroup,
      roofBackGroup,
      frontWallGroup,
      doorPivot,
      crateLid,
      twCarriage,
      clockHandMin,
      stoveEmber,
      stoveLight,
      lamps,
      porchLantern,
      deskLamp,
      nightLantern,
      pendant,
      smokePuffs,
      steamPuffs,
      beamGroup,
      beamMat,
      dustGeo,
      dustMat,
      dustPoints
    },
    materials: MAT,
    allEdges,
    interactables,
    stats: { tris: Math.round(totalTris), instancedBatches, totalInstances }
  };
}

function createBuildingMats(decorate = m => m) {
  return {
    wood: decorate(new THREE.MeshStandardMaterial({ color: 0x7c5132, flatShading: true, roughness: 0.88 })),
    darkWood: decorate(new THREE.MeshStandardMaterial({ color: 0x4f321e, flatShading: true, roughness: 0.92 })),
    roof: decorate(new THREE.MeshStandardMaterial({ color: 0x8f3429, flatShading: true, roughness: 0.82 })),
    concrete: decorate(new THREE.MeshStandardMaterial({ color: 0x6f6860, flatShading: true, roughness: 0.95 }))
  };
}

function addSimpleBox(parent, w, h, d, x, y, z, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function createCampCabin(options = {}) {
  const mats = options.materials || createBuildingMats(options.decorate);
  const g = new THREE.Group();
  g.name = options.name || 'CampCabin';
  const w = options.width ?? 8.5;
  const d = options.depth ?? 6.6;
  const h = options.height ?? 4.2;
  addSimpleBox(g, w, h, d, 0, h * 0.5, 0, options.concrete ? mats.concrete : mats.darkWood);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w, d) * 0.66, 2.8, 4), mats.roof);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = h + 1.3;
  roof.castShadow = true;
  g.add(roof);
  return { root: g, radius: Math.max(w, d) * 0.72 };
}

export function createLookoutTower(options = {}) {
  const mats = options.materials || createBuildingMats(options.decorate);
  const TOWER_H = options.towerHeight ?? 11.8;
  const g = new THREE.Group();
  g.name = 'Watchtower';

  for (const [px, pz] of [[-2.7, -2.7], [2.7, -2.7], [-2.7, 2.7], [2.7, 2.7]]) {
    addSimpleBox(g, 0.42, TOWER_H + 0.6, 0.42, px, (TOWER_H + 0.6) * 0.5 - 0.3, pz, mats.darkWood);
  }
  for (let lv = 0; lv < 2; lv++) {
    const ly = 2.9 + lv * 5.4;
    for (const side of [-2.7, 2.7]) {
      addSimpleBox(g, 7.3, 0.2, 0.16, 0, ly, side, mats.wood).rotation.z = 0.68;
      addSimpleBox(g, 7.3, 0.2, 0.16, 0, ly, side, mats.wood).rotation.z = -0.68;
      addSimpleBox(g, 0.16, 0.2, 7.3, side, ly, 0, mats.wood).rotation.x = 0.68;
      addSimpleBox(g, 0.16, 0.2, 7.3, side, ly, 0, mats.wood).rotation.x = -0.68;
    }
  }

  addSimpleBox(g, 7.8, 0.36, 7.8, 0, TOWER_H, 0, mats.wood);
  const railY = TOWER_H + 1.15;
  addSimpleBox(g, 7.8, 0.16, 0.18, 0, railY, -3.75, mats.darkWood);
  addSimpleBox(g, 7.8, 0.12, 0.14, 0, railY - 0.48, -3.75, mats.wood);
  addSimpleBox(g, 0.18, 0.16, 7.8, -3.75, railY, 0, mats.darkWood);
  addSimpleBox(g, 0.18, 0.16, 7.8, 3.75, railY, 0, mats.darkWood);
  addSimpleBox(g, 2.7, 0.16, 0.18, -2.55, railY, 3.75, mats.darkWood);
  addSimpleBox(g, 2.7, 0.16, 0.18, 2.55, railY, 3.75, mats.darkWood);

  const cabH = 3.3;
  const cabBase = TOWER_H + 0.18;
  addSimpleBox(g, 4.8, 1.15, 0.22, 0, cabBase + 0.58, -2.3, mats.wood);
  addSimpleBox(g, 0.22, 1.15, 4.6, -2.3, cabBase + 0.58, 0, mats.wood);
  addSimpleBox(g, 0.22, 1.15, 4.6, 2.3, cabBase + 0.58, 0, mats.wood);
  for (const [cx, cz] of [[-2.3, -2.3], [2.3, -2.3], [-2.3, 2.3], [2.3, 2.3]]) {
    addSimpleBox(g, 0.26, cabH, 0.26, cx, cabBase + cabH * 0.5, cz, mats.darkWood);
  }
  for (let rz = -2.2; rz <= 2.2; rz += 1.1) {
    addSimpleBox(g, 6.4, 0.22, 0.18, 0, cabBase + cabH, rz, mats.darkWood);
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.6, 4), mats.roof);
  roof.rotation.y = Math.PI / 4;
  roof.position.set(0, cabBase + cabH + 1.35, 0);
  roof.castShadow = true;
  g.add(roof);

  const rLen = Math.hypot(11.6, TOWER_H);
  const ramp = addSimpleBox(g, 2.1, 0.28, rLen, 0, TOWER_H * 0.5, 3.7 + 5.8, mats.wood);
  ramp.rotation.x = Math.atan2(TOWER_H, 11.6);

  return { root: g, deckY: cabBase, towerHeight: TOWER_H };
}

export function createCabinShowcase() {
  const root = new THREE.Group();
  root.add(createWardenCabin().root);
  return { root };
}
