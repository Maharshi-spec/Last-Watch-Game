import * as THREE from 'three';

const flat = (hex, opts = {}) => new THREE.MeshStandardMaterial({
  color: hex,
  flatShading: true,
  roughness: opts.roughness ?? 0.85,
  metalness: opts.metalness ?? 0.06,
  side: opts.double ? THREE.DoubleSide : THREE.FrontSide
});

export function createCarbineMaterials() {
  return {
    wood: flat('#7A5230', { roughness: 0.86 }),
    steel: flat('#2B2D30', { roughness: 0.58, metalness: 0.28 }),
    boltSteel: flat('#3B3E42', { roughness: 0.50, metalness: 0.34 }),
    breechDark: flat('#18191B', { roughness: 0.95 }),
    boreDark: flat('#151517', { roughness: 0.95 }),
    stripe: flat('#C83E2B', { roughness: 0.78 }),
    flare: flat('#FF8C2E', { roughness: 0.62 }),
    ammoYellow: flat('#F5C72E', { roughness: 0.55 }),
    strap: flat('#3D281A', { roughness: 0.90, double: true }),
    brass: flat('#F5C72E', { roughness: 0.36, metalness: 0.45 }),
    bulletTip: new THREE.MeshStandardMaterial({
      color: '#FFE033',
      emissive: '#F5C72E',
      emissiveIntensity: 0.45,
      flatShading: true,
      roughness: 0.28
    }),
    muzzleFlash: new THREE.MeshBasicMaterial({
      color: '#FFE033',
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide
    }),
    tracer: new THREE.MeshBasicMaterial({
      color: '#FFE033',
      transparent: true,
      opacity: 0.88
    }),
    outlineShell: new THREE.MeshBasicMaterial({
      color: '#1a1716',
      side: THREE.BackSide
    })
  };
}

export function addOutlinedMesh(geo, mat, parent, outlineMat, opts = {}) {
  const mesh = new THREE.Mesh(geo, mat);
  if (opts.pos) mesh.position.set(...opts.pos);
  if (opts.rot) mesh.rotation.set(...opts.rot);
  if (opts.scale) mesh.scale.set(...opts.scale);
  mesh.castShadow = opts.castShadow ?? true;
  mesh.receiveShadow = opts.receiveShadow ?? true;
  parent.add(mesh);

  if (opts.countAsGun) mesh.userData.isGunCore = true;

  if (opts.outline !== false && outlineMat) {
    const shellThick = opts.shell ?? 0.0042;
    if (shellThick > 0 && mat.side !== THREE.DoubleSide) {
      const shellGeo = geo.clone();
      shellGeo.computeVertexNormals();
      const pos = shellGeo.attributes.position;
      const nrm = shellGeo.attributes.normal;
      for (let i = 0; i < pos.count; i++) {
        pos.setXYZ(
          i,
          pos.getX(i) + nrm.getX(i) * shellThick,
          pos.getY(i) + nrm.getY(i) * shellThick,
          pos.getZ(i) + nrm.getZ(i) * shellThick
        );
      }
      mesh.add(new THREE.Mesh(shellGeo, outlineMat));
    }
  }
  return mesh;
}

function createLoftGeo(rings, capStart = true, capEnd = true) {
  const pts = [];
  const ringVerts = rings.map(([x, yTop, yBot, hw]) => [
    [x, yTop, -hw],
    [x, yTop, hw],
    [x, yBot, hw],
    [x, yBot, -hw]
  ]);
  for (let r = 0; r < ringVerts.length - 1; r++) {
    const a = ringVerts[r];
    const b = ringVerts[r + 1];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      pts.push(...a[i], ...b[i], ...b[j], ...a[i], ...b[j], ...a[j]);
    }
  }
  if (capStart) {
    const s = ringVerts[0];
    pts.push(...s[0], ...s[1], ...s[2], ...s[0], ...s[2], ...s[3]);
  }
  if (capEnd) {
    const e = ringVerts[ringVerts.length - 1];
    pts.push(...e[0], ...e[2], ...e[1], ...e[0], ...e[3], ...e[2]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  geo.computeVertexNormals();
  return geo;
}

export function createStrapRibbonGeo(points, width = 0.024) {
  const pts = [];
  const hw = width / 2;
  const side = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  const verts = points.map((p, i) => {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    tangent.subVectors(next, prev).normalize();
    side.crossVectors(tangent, up);
    if (side.lengthSq() < 0.01) side.set(0, 0, 1);
    else side.normalize();
    return [
      p.clone().addScaledVector(side, -hw),
      p.clone().addScaledVector(side, hw)
    ];
  });

  for (let i = 0; i < verts.length - 1; i++) {
    const [a0, a1] = verts[i];
    const [b0, b1] = verts[i + 1];
    pts.push(a0.x, a0.y, a0.z, b0.x, b0.y, b0.z, b1.x, b1.y, b1.z);
    pts.push(a0.x, a0.y, a0.z, b1.x, b1.y, b1.z, a1.x, a1.y, a1.z);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  geo.computeVertexNormals();
  return geo;
}

export function createAmmoCylinder(MAT, countAsGun = false) {
  const g = new THREE.Group();

  const bodyGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.185, 6);
  bodyGeo.rotateZ(-Math.PI / 2);
  addOutlinedMesh(bodyGeo, MAT.steel, g, MAT.outlineShell, { pos: [0, 0, 0], countAsGun });

  const stripeGeo = new THREE.CylinderGeometry(0.0262, 0.0262, 0.028, 6, 1, true);
  stripeGeo.rotateZ(-Math.PI / 2);
  addOutlinedMesh(stripeGeo, MAT.ammoYellow, g, MAT.outlineShell, { pos: [-0.042, 0, 0], countAsGun, shell: 0 });
  addOutlinedMesh(stripeGeo, MAT.ammoYellow, g, MAT.outlineShell, { pos: [0.032, 0, 0], countAsGun, shell: 0 });

  const tipGeo = new THREE.CylinderGeometry(0.0265, 0.0265, 0.058, 6);
  tipGeo.rotateZ(-Math.PI / 2);
  addOutlinedMesh(tipGeo, MAT.flare, g, MAT.outlineShell, { pos: [0.121, 0, 0], countAsGun });

  const boreGeo = new THREE.CircleGeometry(0.018, 6);
  boreGeo.rotateY(Math.PI / 2);
  addOutlinedMesh(boreGeo, MAT.boreDark, g, MAT.outlineShell, { pos: [0.1508, 0, 0], outline: false, castShadow: false, countAsGun });

  return g;
}

/**
 * Builds and returns the 1.00 m Warden Carbine 3D model and moving assemblies.
 */
export function createCarbine(options = {}) {
  const MAT = createCarbineMaterials();
  if (options.stripeColor) MAT.stripe.color.set(options.stripeColor);

  const gunAnchor = new THREE.Group();
  gunAnchor.name = 'WardenCarbine';
  const gunRecoil = new THREE.Group();
  gunAnchor.add(gunRecoil);
  const gunRoot = new THREE.Group();
  gunRecoil.add(gunRoot);

  const add = (geo, mat, parent, opts = {}) => addOutlinedMesh(geo, mat, parent, MAT.outlineShell, opts);

  // Wooden Stock & Forend
  const stockRings = [
    [-0.465, 0.008, -0.105, 0.021],
    [-0.250, 0.012, -0.072, 0.020],
    [-0.175, -0.004, -0.068, 0.018],
    [-0.120, 0.018, -0.036, 0.021],
    [0.080, 0.018, -0.034, 0.020],
    [0.250, 0.014, -0.018, 0.015]
  ];
  add(createLoftGeo(stockRings, true, true), MAT.wood, gunRoot, { countAsGun: true });

  // Rear Buttpad
  add(createLoftGeo([
    [-0.500, 0.006, -0.112, 0.0215],
    [-0.465, 0.008, -0.105, 0.0215]
  ], true, true), MAT.steel, gunRoot, { countAsGun: true });

  // Player Color Stripe
  add(createLoftGeo([
    [-0.405, 0.011, -0.097, 0.0222],
    [-0.370, 0.012, -0.092, 0.0222]
  ], false, false), MAT.stripe, gunRoot, { countAsGun: true, shell: 0 });

  // Receiver, Breech, Sights, Barrel, Trigger Guard & Trigger
  add(new THREE.BoxGeometry(0.23, 0.042, 0.038), MAT.steel, gunRoot, { pos: [-0.055, 0.036, 0], countAsGun: true });
  add(new THREE.PlaneGeometry(0.095, 0.022), MAT.breechDark, gunRoot, {
    pos: [-0.055, 0.0575, 0.004], rot: [-Math.PI / 2, 0, 0], outline: false, castShadow: false, countAsGun: true
  });
  add(new THREE.BoxGeometry(0.032, 0.020, 0.026), MAT.steel, gunRoot, { pos: [-0.125, 0.064, 0], countAsGun: true });
  add(new THREE.BoxGeometry(0.045, 0.048, 0.042), MAT.steel, gunRoot, { pos: [0.072, 0.038, 0], countAsGun: true });

  const barrelGeo = new THREE.CylinderGeometry(0.016, 0.017, 0.42, 6);
  barrelGeo.rotateZ(-Math.PI / 2);
  add(barrelGeo, MAT.steel, gunRoot, { pos: [0.29, 0.040, 0], countAsGun: true });

  add(new THREE.BoxGeometry(0.016, 0.032, 0.010), MAT.steel, gunRoot, { pos: [0.44, 0.066, 0], countAsGun: true });
  add(new THREE.BoxGeometry(0.105, 0.010, 0.014), MAT.steel, gunRoot, { pos: [-0.105, -0.072, 0], countAsGun: true });
  add(new THREE.BoxGeometry(0.012, 0.038, 0.014), MAT.steel, gunRoot, { pos: [-0.056, -0.052, 0], rot: [0, 0, 0.20], countAsGun: true });
  add(new THREE.BoxGeometry(0.008, 0.026, 0.007), MAT.steel, gunRoot, { pos: [-0.108, -0.048, 0], rot: [0, 0, -0.25], countAsGun: true });

  // Animated Bolt-Action Assembly
  const boltSlide = new THREE.Group();
  boltSlide.position.set(-0.095, 0.042, 0);
  gunRoot.add(boltSlide);

  const boltRotate = new THREE.Group();
  boltSlide.add(boltRotate);

  const boltCylGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.105, 6);
  boltCylGeo.rotateZ(-Math.PI / 2);
  add(boltCylGeo, MAT.boltSteel, boltRotate, { pos: [0.02, 0, 0], countAsGun: true });
  add(new THREE.BoxGeometry(0.012, 0.055, 0.012), MAT.steel, boltRotate, { pos: [0, -0.022, 0.024], rot: [-0.22, 0, 0.14], countAsGun: true });
  add(new THREE.OctahedronGeometry(0.013, 0), MAT.boltSteel, boltRotate, { pos: [-0.005, -0.050, 0.030], countAsGun: true });

  // Underbarrel Rail Bracket & Detachable Ammo Cylinder
  add(new THREE.BoxGeometry(0.15, 0.024, 0.032), MAT.steel, gunRoot, { pos: [0.22, 0.014, 0], countAsGun: true });

  const CYL_HOME_POS = new THREE.Vector3(0.275, -0.015, 0);
  const attachedCylinder = createAmmoCylinder(MAT, true);
  attachedCylinder.position.copy(CYL_HOME_POS);
  gunRoot.add(attachedCylinder);

  // Carrying Strap Swivels & Slack Ribbon
  const REAR_SWIVEL = new THREE.Vector3(-0.41, -0.098, 0);
  const FRONT_SWIVEL = new THREE.Vector3(0.20, -0.038, 0);
  add(new THREE.BoxGeometry(0.014, 0.016, 0.016), MAT.steel, gunRoot, { pos: [REAR_SWIVEL.x, REAR_SWIVEL.y, 0], countAsGun: true });
  add(new THREE.BoxGeometry(0.014, 0.016, 0.016), MAT.steel, gunRoot, { pos: [FRONT_SWIVEL.x, FRONT_SWIVEL.y, 0], countAsGun: true });

  const hangingStrapGroup = new THREE.Group();
  gunRoot.add(hangingStrapGroup);

  const hangPts = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const x = THREE.MathUtils.lerp(REAR_SWIVEL.x, FRONT_SWIVEL.x, t);
    const yBase = THREE.MathUtils.lerp(REAR_SWIVEL.y, FRONT_SWIVEL.y, t);
    hangPts.push(new THREE.Vector3(x, yBase - Math.sin(t * Math.PI) * 0.14, 0));
  }
  add(createStrapRibbonGeo(hangPts, 0.022), MAT.strap, hangingStrapGroup, { countAsGun: true, shell: 0 });
  add(new THREE.BoxGeometry(0.020, 0.012, 0.026), MAT.steel, hangingStrapGroup, {
    pos: [hangPts[6].x, hangPts[6].y, 0], rot: [0, 0, 0.35], countAsGun: true
  });

  // Muzzle Flash
  const flashGeo = new THREE.ConeGeometry(0.055, 0.22, 5);
  flashGeo.rotateZ(-Math.PI / 2);
  flashGeo.translate(0.11, 0, 0);
  const muzzleFlash = new THREE.Mesh(flashGeo, MAT.muzzleFlash);
  muzzleFlash.position.set(0.505, 0.040, 0);
  muzzleFlash.visible = false;
  gunRoot.add(muzzleFlash);

  let gunTris = 0;
  gunRoot.traverse(obj => {
    if (obj.isMesh && obj.userData.isGunCore) {
      gunTris += obj.geometry.index ? obj.geometry.index.count / 3 : obj.geometry.attributes.position.count / 3;
    }
  });

  function setStripeColor(hex) {
    MAT.stripe.color.set(hex);
  }

  return {
    root: gunAnchor,
    recoilGroup: gunRecoil,
    gunRoot,
    parts: {
      boltSlide,
      boltRotate,
      attachedCylinder,
      hangingStrapGroup,
      muzzleFlash,
      rearSwivel: REAR_SWIVEL,
      frontSwivel: FRONT_SWIVEL,
      cylHomePos: CYL_HOME_POS
    },
    materials: MAT,
    triangleCount: Math.round(gunTris),
    setStripeColor
  };
}
