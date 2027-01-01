import * as THREE from 'three';
import { createAmmoCylinder } from './carbine.model.js';

export const CARBINE_CONFIG = {
  MAX_MAG: 8,
  MAX_SPARE: 40,
  FIRE_COOLDOWN: 1.0,
  RELOAD_DURATION: 2.5,
  BULLET_RANGE: 60,
  BULLET_SPEED: 48,
  BULLET_DAMAGE: 20,
  THROW_DAMAGE: 4
};

/**
 * Manages firing, bolt-action cycling, throw-cylinder reload, tracers, casings, and impacts.
 */
export function createCarbineAnimator(carbine, options = {}) {
  const { recoilGroup: gunRecoil, gunRoot, parts, materials: MAT } = carbine;
  const { boltSlide, boltRotate, attachedCylinder, muzzleFlash, cylHomePos: CYL_HOME_POS } = parts;

  const getFxParent = () => options.effectsParent || carbine.root.parent || carbine.root;
  const emitSound = (type, ...args) => options.onSound && options.onSound(type, ...args);
  const emitToast = msg => options.onToast && options.onToast(msg);
  const emitHud = () => options.onHudUpdate && options.onHudUpdate(getState());

  // Shared geometries for projectiles, casings, and impact sparks
  const projTipGeo = new THREE.ConeGeometry(0.0085, 0.044, 5);
  projTipGeo.rotateZ(-Math.PI / 2);
  const projTracerGeo = new THREE.BoxGeometry(0.70, 0.009, 0.009);
  projTracerGeo.translate(-0.36, 0, 0);
  const casingGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.034, 6);
  casingGeo.rotateZ(Math.PI / 2);
  const sparkGeo = new THREE.OctahedronGeometry(0.032, 0);

  const projectiles = [];
  const casings = [];
  const thrownCylinders = [];
  const impactEffects = [];

  let mag = options.initialMag ?? CARBINE_CONFIG.MAX_MAG;
  let spare = options.initialSpare ?? CARBINE_CONFIG.MAX_SPARE;
  let fireTimer = 0;
  let casingEjected = false;
  let boltClickPlayed = false;

  let reloading = false;
  let reloadElapsed = 0;
  let cylinderThrown = false;
  let lockClickPlayed = false;

  const frameOffsets = {
    recoilX: 0,
    recoilPitch: 0,
    rightHandBolt: 0,
    leftHandReload: 0
  };

  function getState() {
    return {
      mag,
      spare,
      maxMag: CARBINE_CONFIG.MAX_MAG,
      maxSpare: CARBINE_CONFIG.MAX_SPARE,
      reloading,
      reloadElapsed,
      reloadDuration: CARBINE_CONFIG.RELOAD_DURATION,
      fireTimer
    };
  }

  function spawnYellowBullet() {
    const parent = getFxParent();
    let muzzleWorld;
    let dirWorld;
    let q = new THREE.Quaternion();
    if (options.getWorldRay) {
      const wr = options.getWorldRay();
      dirWorld = wr.dir.clone().normalize();
      muzzleWorld = wr.origin.clone().addScaledVector(dirWorld, 0.72);
      muzzleWorld.y -= 0.14;
      q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dirWorld);
    } else {
      gunRoot.updateMatrixWorld(true);
      muzzleWorld = new THREE.Vector3(0.51, 0.040, 0).applyMatrix4(gunRoot.matrixWorld);
      gunRoot.getWorldQuaternion(q);
      dirWorld = new THREE.Vector3(1, 0, 0).applyQuaternion(q).normalize();
    }

    const g = new THREE.Group();
    g.position.copy(muzzleWorld);
    g.quaternion.copy(q);
    g.add(new THREE.Mesh(projTipGeo, MAT.bulletTip), new THREE.Mesh(projTracerGeo, MAT.tracer));
    parent.add(g);

    projectiles.push({ mesh: g, parent, dir: dirWorld, dist: 0, speed: CARBINE_CONFIG.BULLET_SPEED });
    if (options.onBulletSpawn) options.onBulletSpawn({ origin: muzzleWorld, dir: dirWorld });
  }

  function spawnSpentCasing() {
    const parent = getFxParent();
    gunRoot.updateMatrixWorld(true);
    const portWorld = new THREE.Vector3(-0.055, 0.065, 0.022).applyMatrix4(gunRoot.matrixWorld);
    const q = new THREE.Quaternion();
    gunRoot.getWorldQuaternion(q);
    const vel = new THREE.Vector3(
      -0.25 + (Math.random() - 0.5) * 0.2,
      1.35 + Math.random() * 0.25,
      1.15 + Math.random() * 0.3
    ).applyQuaternion(q);

    const m = new THREE.Mesh(casingGeo, MAT.brass);
    m.position.copy(portWorld);
    m.castShadow = true;
    parent.add(m);

    casings.push({ mesh: m, parent, vel, spin: new THREE.Vector3(14, 18, 11), life: 2.5, bounced: false });
  }

  function spawnThrownCylinder() {
    const parent = getFxParent();
    attachedCylinder.updateMatrixWorld(true);
    const startPos = new THREE.Vector3();
    const startQuat = new THREE.Quaternion();
    attachedCylinder.getWorldPosition(startPos);
    attachedCylinder.getWorldQuaternion(startQuat);

    const forward = new THREE.Vector3(1, 0, 0).applyQuaternion(startQuat).normalize();
    forward.y = 0;
    if (forward.lengthSq() < 0.01) forward.set(1, 0, 0);
    else forward.normalize();

    const vy = options.getThrowVy ? options.getThrowVy() : 4.6;
    const vh = 10.2;
    const vel = forward.clone().multiplyScalar(vh).add(new THREE.Vector3(0, vy, 0));

    const cylMesh = createAmmoCylinder(MAT, false);
    cylMesh.position.copy(startPos);
    cylMesh.quaternion.copy(startQuat);
    parent.add(cylMesh);

    thrownCylinders.push({
      mesh: cylMesh,
      parent,
      startPos: startPos.clone(),
      vel,
      spin: new THREE.Vector3(2.5, 3.0, -11.5),
      landed: false,
      life: 4.0
    });
  }

  function spawnImpactBurst(pos, distMetres) {
    const parent = getFxParent();
    const ringGeo = new THREE.RingGeometry(0.08, 0.16, 12);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: '#FF8C2E', transparent: true, opacity: 0.95, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(pos.x, 0.015, pos.z);
    parent.add(ring);

    const sparks = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
      const sm = new THREE.Mesh(sparkGeo, MAT.bulletTip);
      sm.position.set(pos.x, 0.05, pos.z);
      parent.add(sm);
      sparks.push({
        mesh: sm,
        vel: new THREE.Vector3(Math.cos(a) * (1.8 + Math.random() * 1.2), 2.2 + Math.random() * 1.4, Math.sin(a) * (1.8 + Math.random() * 1.2))
      });
    }

    impactEffects.push({ parent, ring, ringGeo, ringMat, sparks, age: 0, maxAge: 0.55 });
    emitSound('clatter');
    emitToast(`Spent Cylinder Impact · 4 DMG (2/10) · ~${Math.round(distMetres)} m range`);
    if (options.onCylinderImpact) options.onCylinderImpact({ position: pos.clone(), distance: distMetres });
  }

  function fire() {
    if (options.beforeFire) options.beforeFire();
    if (reloading || fireTimer > 0) return false;
    if (mag <= 0) {
      emitSound('click', 420, 0.12);
      if (options.onEmptyFire) options.onEmptyFire(getState());
      emitToast(spare > 0 ? 'Cylinder empty — press Reload (Throw) [R]' : 'Out of ammo — click Restock (40)');
      return false;
    }

    mag--;
    emitHud();
    fireTimer = CARBINE_CONFIG.FIRE_COOLDOWN;
    casingEjected = false;
    boltClickPlayed = false;

    muzzleFlash.visible = true;
    muzzleFlash.rotation.x = Math.random() * Math.PI * 2;
    spawnYellowBullet();
    emitSound('gunshot');
    return true;
  }

  function reload() {
    if (options.beforeReload) options.beforeReload();
    if (reloading) return false;
    if (mag === CARBINE_CONFIG.MAX_MAG) {
      emitToast('Cylinder already full (8 / 8)');
      emitSound('click', 560, 0.06);
      return false;
    }
    if (spare <= 0) {
      emitToast('No spare cylinders — click Restock (40)');
      emitSound('click', 380, 0.08);
      emitHud();
      return false;
    }

    reloading = true;
    reloadElapsed = 0;
    fireTimer = 0;
    cylinderThrown = false;
    lockClickPlayed = false;
    emitSound('click', 680, 0.10);
    if (options.onReloadStart) options.onReloadStart(getState());
    return true;
  }

  function restock() {
    spare = CARBINE_CONFIG.MAX_SPARE;
    emitHud();
    emitSound('click', 820, 0.10);
    emitToast('Restocked 40 spare rounds (5 cylinders)');
  }

  function update(dt) {
    let recoilX = 0;
    let recoilPitch = 0;
    let reloadTiltZ = 0;
    let reloadRoll = 0;
    let boltRotX = 0;
    let boltBackX = 0;
    let rightHandBolt = 0;
    let leftHandReload = 0;

    if (fireTimer > 0) {
      fireTimer = Math.max(0, fireTimer - dt);
      const elapsed = CARBINE_CONFIG.FIRE_COOLDOWN - fireTimer;
      muzzleFlash.visible = elapsed < 0.06;

      if (elapsed < 0.24) {
        const k = Math.sin((elapsed / 0.24) * Math.PI);
        recoilX = -0.055 * k;
        recoilPitch = 0.095 * k;
      }
      if (elapsed >= 0.22 && elapsed <= 0.85) {
        const bT = (elapsed - 0.22) / 0.63;
        rightHandBolt = Math.sin(bT * Math.PI);
        if (bT < 0.20) {
          boltRotX = -(bT / 0.20) * 1.14;
        } else if (bT < 0.50) {
          boltRotX = -1.14;
          boltBackX = -((bT - 0.20) / 0.30) * 0.085;
        } else if (bT < 0.80) {
          if (!casingEjected) {
            casingEjected = true;
            spawnSpentCasing();
            emitSound('click', 940, 0.08);
          }
          boltRotX = -1.14;
          boltBackX = -(1 - (bT - 0.50) / 0.30) * 0.085;
        } else {
          if (!boltClickPlayed) {
            boltClickPlayed = true;
            emitSound('click', 620, 0.09);
          }
          boltRotX = -(1 - (bT - 0.80) / 0.20) * 1.14;
        }
      }
    }

    if (reloading) {
      reloadElapsed += dt;
      const u = Math.min(1, reloadElapsed / CARBINE_CONFIG.RELOAD_DURATION);
      let phaseText = 'LOCKING FRESH CYLINDER';

      if (reloadElapsed < 0.45) {
        phaseText = 'DETACHING CYLINDER';
        const k = reloadElapsed / 0.45;
        attachedCylinder.visible = true;
        attachedCylinder.position.set(CYL_HOME_POS.x + k * 0.09, CYL_HOME_POS.y - k * 0.055, 0);
        reloadTiltZ = 0.06 * k;
        leftHandReload = 0.35 * k;
      } else if (reloadElapsed < 1.25) {
        phaseText = 'THROWING SPENT CYLINDER';
        if (!cylinderThrown) {
          cylinderThrown = true;
          spawnThrownCylinder();
          emitSound('throw');
          attachedCylinder.visible = false;
        }
        const k = (reloadElapsed - 0.45) / 0.80;
        reloadTiltZ = 0.06 + Math.sin(k * Math.PI) * 0.08;
        reloadRoll = Math.sin(k * Math.PI) * 0.14;
        leftHandReload = k < 0.45 ? 1.0 - k : -(k - 0.45) * 1.8;
      } else if (reloadElapsed < CARBINE_CONFIG.RELOAD_DURATION) {
        phaseText = 'LOCKING FRESH CYLINDER';
        const k = (reloadElapsed - 1.25) / 1.25;
        attachedCylinder.visible = true;
        if (k < 0.68) {
          const r = k / 0.68;
          const ease = 1 - Math.pow(1 - r, 2);
          attachedCylinder.position.set(
            CYL_HOME_POS.x + 0.09 * (1 - ease * 0.3),
            CYL_HOME_POS.y - 0.34 * (1 - ease),
            -0.06 * (1 - ease)
          );
          leftHandReload = -1.0 + ease;
        } else {
          const s = (k - 0.68) / 0.32;
          attachedCylinder.position.set(CYL_HOME_POS.x + 0.063 * (1 - s), CYL_HOME_POS.y, 0);
          if (s > 0.72 && !lockClickPlayed) {
            lockClickPlayed = true;
            emitSound('click', 880, 0.13);
          }
          recoilPitch = s > 0.72 ? Math.sin(((s - 0.72) / 0.28) * Math.PI) * 0.045 : 0;
          leftHandReload = 0;
        }
      } else {
        reloading = false;
        attachedCylinder.visible = true;
        attachedCylinder.position.copy(CYL_HOME_POS);
        const needed = Math.min(CARBINE_CONFIG.MAX_MAG - mag, spare);
        mag += needed;
        spare -= needed;
        emitHud();
        if (options.onReloadComplete) options.onReloadComplete(getState());
      }

      if (reloading && options.onReloadProgress) {
        options.onReloadProgress({
          progress: u,
          remaining: Math.max(0, CARBINE_CONFIG.RELOAD_DURATION - reloadElapsed),
          phase: phaseText
        });
      }
    } else {
      attachedCylinder.visible = true;
      attachedCylinder.position.copy(CYL_HOME_POS);
    }

    gunRecoil.position.set(recoilX, 0, 0);
    gunRecoil.rotation.set(reloadRoll, 0, recoilPitch + reloadTiltZ);
    boltSlide.position.x = -0.095 + boltBackX;
    boltRotate.rotation.x = boltRotX;

    frameOffsets.recoilX = recoilX;
    frameOffsets.recoilPitch = recoilPitch;
    frameOffsets.rightHandBolt = rightHandBolt;
    frameOffsets.leftHandReload = leftHandReload;

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      const step = p.speed * dt;
      p.mesh.position.addScaledVector(p.dir, step);
      p.dist += step;
      if (p.dist >= CARBINE_CONFIG.BULLET_RANGE) {
        p.parent.remove(p.mesh);
        projectiles.splice(i, 1);
      }
    }

    for (let i = casings.length - 1; i >= 0; i--) {
      const c = casings[i];
      c.vel.y -= 9.8 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += c.spin.x * dt;
      c.mesh.rotation.y += c.spin.y * dt;
      c.mesh.rotation.z += c.spin.z * dt;
      if (c.mesh.position.y < 0.008) {
        c.mesh.position.y = 0.008;
        c.vel.y *= -0.4;
        c.vel.x *= 0.65;
        c.vel.z *= 0.65;
        c.spin.multiplyScalar(0.5);
        if (!c.bounced) {
          c.bounced = true;
          emitSound('click', 1350, 0.03);
        }
      }
      c.life -= dt;
      if (c.life <= 0) {
        c.parent.remove(c.mesh);
        casings.splice(i, 1);
      }
    }

    for (let i = thrownCylinders.length - 1; i >= 0; i--) {
      const tc = thrownCylinders[i];
      if (!tc.landed) {
        tc.vel.y -= 9.8 * dt;
        tc.mesh.position.addScaledVector(tc.vel, dt);
        tc.mesh.rotation.x += tc.spin.x * dt;
        tc.mesh.rotation.y += tc.spin.y * dt;
        tc.mesh.rotation.z += tc.spin.z * dt;

        if (tc.mesh.position.y <= 0.03) {
          tc.mesh.position.y = 0.03;
          tc.landed = true;
          tc.mesh.rotation.z = 0;
          const dist = Math.hypot(tc.mesh.position.x - tc.startPos.x, tc.mesh.position.z - tc.startPos.z);
          spawnImpactBurst(tc.mesh.position, dist);
        }
      } else {
        tc.life -= dt;
        if (tc.life < 0.6) tc.mesh.scale.setScalar(Math.max(0.001, tc.life / 0.6));
        if (tc.life <= 0) {
          tc.parent.remove(tc.mesh);
          thrownCylinders.splice(i, 1);
        }
      }
    }

    for (let i = impactEffects.length - 1; i >= 0; i--) {
      const fx = impactEffects[i];
      fx.age += dt;
      const k = fx.age / fx.maxAge;
      fx.ring.scale.setScalar(1 + k * 4.2);
      fx.ringMat.opacity = Math.max(0, 1 - k);
      for (const sp of fx.sparks) {
        sp.vel.y -= 9.8 * dt;
        sp.mesh.position.addScaledVector(sp.vel, dt);
        if (sp.mesh.position.y < 0.02) sp.mesh.position.y = 0.02;
        sp.mesh.scale.setScalar(Math.max(0.001, 1 - k));
      }
      if (fx.age >= fx.maxAge) {
        fx.parent.remove(fx.ring);
        fx.ringGeo.dispose();
        fx.ringMat.dispose();
        fx.sparks.forEach(sp => fx.parent.remove(sp.mesh));
        impactEffects.splice(i, 1);
      }
    }

    return frameOffsets;
  }

  return {
    config: CARBINE_CONFIG,
    fire,
    reload,
    restock,
    update,
    getState,
    getFrameOffsets: () => frameOffsets
  };
}
