import * as THREE from 'three';

/**
 * Dedicated First-Person Viewmodel Pass (`viewmodelScene` + `viewmodelCamera`).
 * Guarantees hands & Warden Carbine NEVER clip into walls, watchtower rails, trees,
 * ground, or water, and never get sliced by the world camera's near plane (0.25).
 *
 * Includes articulated stylized forearms & gloved hands matching the Firewatch art style,
 * role-colored sleeve cuffs, look-lag sway, walk/sprint bob & cant, recoil, dip/holster
 * on water spray / flare throw, and downed posture.
 */
export function createFirstPersonViewmodel(carbine, carbineAnim) {
  const vmScene = new THREE.Scene();
  const vmCamera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.01, 10);
  vmScene.add(vmCamera);

  // Subtle balanced rig lighting so wood, steel, and gloves always read cleanly
  const hemi = new THREE.HemisphereLight(0xffe7c2, 0x3b302a, 1.35);
  const key = new THREE.DirectionalLight(0xffdfb0, 1.85);
  key.position.set(1.4, 2.0, 1.6);
  const rim = new THREE.DirectionalLight(0x9ec8e8, 0.72);
  rim.position.set(-1.6, 0.6, -1.2);
  vmScene.add(hemi, key, rim);

  // Master pivot attached to viewmodel camera space (lower-right FPS resting pose)
  const vmRoot = new THREE.Group();
  vmRoot.name = 'FPPViewmodelRoot';
  vmCamera.add(vmRoot);

  const swayPivot = new THREE.Group();
  vmRoot.add(swayPivot);

  const BASE_POS = new THREE.Vector3(0.24, -0.22, -0.44);
  const BASE_ROT = new THREE.Euler(0.02, Math.PI / 2 - 0.04, 0);
  swayPivot.position.copy(BASE_POS);
  swayPivot.rotation.copy(BASE_ROT);

  // Brighten overly dark steel/wood tones on the FPP carbine slightly so it never crushes black
  if (carbine?.materials) {
    if (carbine.materials.steel) {
      carbine.materials.steel.color.set('#464a50');
      carbine.materials.steel.roughness = 0.48;
      carbine.materials.steel.metalness = 0.35;
    }
    if (carbine.materials.boltSteel) {
      carbine.materials.boltSteel.color.set('#666b72');
      carbine.materials.boltSteel.roughness = 0.42;
    }
    if (carbine.materials.wood) {
      carbine.materials.wood.color.set('#96633b');
    }
  }

  carbine.root.position.set(0, 0, 0);
  carbine.root.rotation.set(0, 0, 0);
  carbine.root.scale.setScalar(0.86);
  carbine.root.visible = true;
  carbine.root.traverse(obj => {
    if (obj.isMesh) {
      obj.frustumCulled = false;
      obj.castShadow = false;
      obj.receiveShadow = false;
    }
  });
  swayPivot.add(carbine.root);

  // =========================================================================
  // Articulated Stylized Forearms & Gloved Hands (attached to carbine.recoilGroup
  // so hands kick, sway, and reload cleanly WITH the gun!)
  // =========================================================================
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x5c6642, roughness: 0.9, flatShading: true });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0xD64541, roughness: 0.78, flatShading: true });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x35312d, roughness: 0.85, flatShading: true });
  const outlineMat = new THREE.MeshBasicMaterial({ color: 0x1a1716, side: THREE.BackSide });

  function addPart(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0]) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    m.rotation.set(...rot);
    m.frustumCulled = false;
    const shell = geo.clone();
    shell.computeVertexNormals();
    const p = shell.attributes.position;
    const n = shell.attributes.normal;
    if (n) {
      for (let i = 0; i < p.count; i++) {
        p.setXYZ(i, p.getX(i) + n.getX(i) * 0.0028, p.getY(i) + n.getY(i) * 0.0028, p.getZ(i) + n.getZ(i) * 0.0028);
      }
      const ol = new THREE.Mesh(shell, outlineMat);
      ol.frustumCulled = false;
      m.add(ol);
    }
    parent.add(m);
    return m;
  }

  // Right Hand & Forearm (tucked cleanly around pistol grip / trigger area)
  const rightArm = new THREE.Group();
  rightArm.name = 'FPPRightArm';
  rightArm.position.set(-0.138, -0.054, 0.012);
  // Gloved palm & fingers wrapped around grip
  addPart(rightArm, new THREE.BoxGeometry(0.084, 0.064, 0.058), gloveMat, [0.016, 0.0, -0.002]);
  addPart(rightArm, new THREE.BoxGeometry(0.052, 0.026, 0.022), gloveMat, [0.048, 0.016, -0.022], [0, 0, 0.15]); // trigger finger
  addPart(rightArm, new THREE.BoxGeometry(0.050, 0.022, 0.030), gloveMat, [0.018, 0.034, -0.020], [0.2, 0, 0]); // thumb over wrist
  // Wrist cuff (compact role-colored accent tucked tightly to wrist)
  addPart(rightArm, new THREE.CylinderGeometry(0.034, 0.038, 0.040, 8).rotateZ(Math.PI / 2), cuffMat, [-0.046, -0.016, 0.008], [0.08, -0.22, -0.34]);
  // Forearm angled back toward right shoulder
  addPart(rightArm, new THREE.CylinderGeometry(0.042, 0.058, 0.34, 8).rotateZ(Math.PI / 2), sleeveMat, [-0.188, -0.082, 0.054], [0.10, -0.26, -0.36]);
  carbine.recoilGroup.add(rightArm);

  // Left Hand & Forearm (cupped beneath wooden forend/handguard supporting barrel)
  const leftArm = new THREE.Group();
  leftArm.name = 'FPPLeftArm';
  leftArm.position.set(0.145, -0.055, -0.015);
  // Gloved palm cupped under forend
  addPart(leftArm, new THREE.BoxGeometry(0.095, 0.054, 0.072), gloveMat, [0.02, 0.008, -0.004], [0.25, 0, 0]);
  addPart(leftArm, new THREE.BoxGeometry(0.058, 0.045, 0.024), gloveMat, [0.025, 0.034, 0.032], [-0.2, 0, 0]); // fingers curled up right side
  addPart(leftArm, new THREE.BoxGeometry(0.055, 0.026, 0.024), gloveMat, [0.025, 0.036, -0.038], [0.25, 0, 0]); // thumb along left side
  // Role-colored wrist cuff
  addPart(leftArm, new THREE.CylinderGeometry(0.038, 0.043, 0.055, 8).rotateZ(Math.PI / 2), cuffMat, [-0.048, -0.012, -0.028], [-0.18, 0.55, -0.25]);
  // Forearm angled diagonally back toward left shoulder
  addPart(leftArm, new THREE.CylinderGeometry(0.045, 0.064, 0.42, 8).rotateZ(Math.PI / 2), sleeveMat, [-0.205, -0.095, -0.145], [-0.18, 0.58, -0.24]);
  carbine.recoilGroup.add(leftArm);

  // Animation state
  let prevYaw = 0;
  let prevPitch = 0;
  let swayX = 0;
  let swayY = 0;
  let bobPhase = 0;
  let dipTimer = 0;      // Smooth dip/holster when throwing flare or spraying water
  let dipCurrent = 0;
  let downedCurrent = 0;
  let visible = false;
  let enableSway = true;
  let enableLookLag = true;

  function setRoleColor(hex) {
    try {
      cuffMat.color.set(hex ?? 0xD64541);
      carbine.setStripeColor?.(hex ?? 0xD64541);
    } catch {
      cuffMat.color.setHex(0xD64541);
      carbine.setStripeColor?.(0xD64541);
    }
  }

  function triggerDip(durationSec = 0.55) {
    dipTimer = Math.max(dipTimer, durationSec);
  }

  function setVisible(v) {
    visible = Boolean(v);
    vmRoot.visible = visible;
  }

  function syncLighting(skyDirColorHex, skyDirInt, skyHemiSkyHex, skyHemiInt) {
    if (skyDirColorHex !== undefined) key.color.setHex(skyDirColorHex);
    if (skyDirInt !== undefined) key.intensity = Math.max(0.85, Math.min(2.1, skyDirInt * 0.85));
    if (skyHemiSkyHex !== undefined) hemi.color.setHex(skyHemiSkyHex);
    if (skyHemiInt !== undefined) hemi.intensity = Math.max(0.75, Math.min(1.5, skyHemiInt * 1.15));
  }

  function setMotionOptions({ weaponSway, viewmodelLag } = {}) {
    if (weaponSway !== undefined) enableSway = Boolean(weaponSway);
    if (viewmodelLag !== undefined) enableLookLag = Boolean(viewmodelLag);
  }

  function update(dt, elapsed, { yaw = 0, pitch = 0, moving = false, sprinting = false, downed = false } = {}) {
    if (!visible) return null;

    // Look-lag inertia
    let dyaw = yaw - prevYaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    const dpitch = pitch - prevPitch;
    prevYaw = yaw;
    prevPitch = pitch;

    const lagTargetX = enableLookLag ? THREE.MathUtils.clamp(-dyaw * 0.55, -0.045, 0.045) : 0;
    const lagTargetY = enableLookLag ? THREE.MathUtils.clamp(dpitch * 0.45, -0.035, 0.035) : 0;
    const k = 1 - Math.exp(-10 * Math.min(dt, 0.1));
    swayX += (lagTargetX - swayX) * k;
    swayY += (lagTargetY - swayY) * k;

    // Walk/sprint bob & idle breathing
    const bobSpeed = moving ? (sprinting ? 13.5 : 8.8) : 1.7;
    bobPhase += dt * bobSpeed;
    const bobAmpX = enableSway ? (moving ? (sprinting ? 0.018 : 0.010) : 0.0025) : 0;
    const bobAmpY = enableSway ? (moving ? (sprinting ? 0.022 : 0.012) : 0.003) : 0;
    const bobX = Math.sin(bobPhase) * bobAmpX;
    const bobY = Math.abs(Math.cos(bobPhase)) * bobAmpY;

    // Dip/holster transition (flare / water spray)
    if (dipTimer > 0) dipTimer = Math.max(0, dipTimer - dt);
    const dipTarget = dipTimer > 0 ? 1.0 : 0.0;
    dipCurrent += (dipTarget - dipCurrent) * (1 - Math.exp(-11 * Math.min(dt, 0.1)));

    // Downed tilt/lowered pose
    const downTarget = downed ? 1.0 : 0.0;
    downedCurrent += (downTarget - downedCurrent) * (1 - Math.exp(-6 * Math.min(dt, 0.1)));

    // Sprint cant
    const sprintCant = (enableSway && moving && sprinting) ? 0.16 : 0;

    // Update carbine bolt/recoil/reload animation
    const off = carbineAnim ? carbineAnim.update(dt) : null;
    const recX = off?.recoilX || 0;
    const recPitch = off?.recoilPitch || 0;

    swayPivot.position.set(
      BASE_POS.x + swayX + bobX,
      BASE_POS.y + swayY - bobY - dipCurrent * 0.24 - downedCurrent * 0.18,
      BASE_POS.z - recX * 0.35 + dipCurrent * 0.08
    );
    swayPivot.rotation.set(
      BASE_ROT.x - dipCurrent * 0.65 - downedCurrent * 0.45,
      BASE_ROT.y + swayX * 0.8 + sprintCant,
      BASE_ROT.z - recPitch * 0.9 - sprintCant * 0.8 + downedCurrent * 0.55
    );

    // Subtle reload/bolt reach animations on hands
    if (off?.leftHandReload) leftArm.position.y = -0.055 - off.leftHandReload * 0.06;
    else leftArm.position.y = -0.055;
    if (off?.rightHandBolt) rightArm.position.x = -0.138 + off.rightHandBolt * 0.052;
    else rightArm.position.x = -0.138;

    return off;
  }

  function resize(w, h) {
    vmCamera.aspect = w / h;
    vmCamera.updateProjectionMatrix();
  }

  function render(renderer) {
    if (!visible) return;
    renderer.clearDepth();
    renderer.render(vmScene, vmCamera);
  }

  return {
    scene: vmScene,
    camera: vmCamera,
    root: vmRoot,
    setRoleColor,
    setVisible,
    isVisible: () => visible,
    setMotionOptions,
    triggerDip,
    syncLighting,
    update,
    resize,
    render
  };
}
