import * as THREE from 'three';

/**
 * Renders active valley forest fires (flames + tall watchtower-visible smoke columns),
 * water spray bursts, and flare bursts.
 */
export function createEffectsSystem(scene, terrain) {
  const { mapToWorld, getTerrainHeightMap } = terrain;
  const root = new THREE.Group();
  root.name = 'FireAndFX';
  scene.add(root);

  const fireGroups = new Map();
  const transientFx = [];
  let particleDensity = 'High'; // 'Low' | 'Medium' | 'High'

  const flameGeo = new THREE.ConeGeometry(1.0, 2.8, 5);
  flameGeo.translate(0, 1.4, 0);
  const smokeGeo = new THREE.DodecahedronGeometry(1.0, 0);
  const dropGeo = new THREE.SphereGeometry(0.14, 5, 4);

  function buildFireMesh(f) {
    const g = new THREE.Group();
    const { x, z } = mapToWorld(f.X, f.Y);
    const y = getTerrainHeightMap(f.X, f.Y);
    g.position.set(x, y, z);

    const f1 = new THREE.Mesh(flameGeo, new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0.9 }));
    const f2 = new THREE.Mesh(flameGeo, new THREE.MeshBasicMaterial({ color: 0xffc63b, transparent: true, opacity: 0.85 }));
    f2.scale.set(0.65, 0.78, 0.65);
    f2.rotation.y = 1.1;
    g.add(f1, f2);

    const smokes = [];
    for (let i = 0; i < 6; i++) {
      const sm = new THREE.Mesh(
        smokeGeo,
        new THREE.MeshStandardMaterial({ color: 0x3b3532, flatShading: true, roughness: 0.98, transparent: true, opacity: 0.68 })
      );
      sm.userData.phase = i / 6;
      g.add(sm);
      smokes.push(sm);
    }

    const light = new THREE.PointLight(0xff7a24, 3.5, 24, 1.6);
    light.position.y = 2.0;
    g.add(light);

    root.add(g);
    return { g, f1, f2, smokes, light, intensity: f.intensity };
  }

  function syncFires(fireList) {
    const seen = new Set();
    for (const f of fireList) {
      seen.add(f.id);
      let ent = fireGroups.get(f.id);
      if (!ent) {
        ent = buildFireMesh(f);
        fireGroups.set(f.id, ent);
      }
      ent.intensity = f.intensity;
      const sc = 1.0 + f.intensity * 2.2;
      ent.f1.scale.set(sc * 0.9, sc * 1.1, sc * 0.9);
      ent.f2.scale.set(sc * 0.58, sc * 0.85, sc * 0.58);
      ent.light.intensity = 2.2 + f.intensity * 5.0;
    }

    for (const [id, ent] of fireGroups) {
      if (!seen.has(id)) {
        root.remove(ent.g);
        fireGroups.delete(id);
      }
    }
  }

  function setParticleDensity(level) {
    particleDensity = (level === 'Low' || level === 'Medium' || level === 'High') ? level : 'High';
  }

  function clearAll() {
    for (const ent of fireGroups.values()) root.remove(ent.g);
    fireGroups.clear();
    for (const fx of transientFx) root.remove(fx.m);
    transientFx.length = 0;
  }

  function spawnWaterSpray(origin, dir) {
    const count = particleDensity === 'Low' ? 6 : (particleDensity === 'Medium' ? 10 : 14);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(dropGeo, new THREE.MeshBasicMaterial({ color: 0x7de8ff, transparent: true, opacity: 0.82 }));
      m.position.copy(origin);
      const vel = dir.clone().multiplyScalar(18 + Math.random() * 6);
      vel.x += (Math.random() - 0.5) * 3.0;
      vel.y += (Math.random() - 0.5) * 2.2 + 1.2;
      vel.z += (Math.random() - 0.5) * 3.0;
      root.add(m);
      transientFx.push({ m, vel, age: 0, life: 0.65, gravity: 14 });
    }
  }

  function spawnFlareBurst(worldPos) {
    const flare = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xff3b28 })
    );
    flare.position.copy(worldPos);
    const light = new THREE.PointLight(0xff4224, 9.0, 32, 1.5);
    flare.add(light);
    root.add(flare);
    transientFx.push({ m: flare, vel: new THREE.Vector3(0, 6.5, 0), age: 0, life: 4.5, gravity: 3.2, bounce: true });
  }

  function update(dt, elapsed) {
    for (const ent of fireGroups.values()) {
      const pulse = 0.88 + Math.sin(elapsed * 14 + ent.g.position.x) * 0.16;
      ent.f1.scale.y = (1.0 + ent.intensity * 2.2) * 1.15 * pulse;
      ent.f1.rotation.y += dt * 1.5;
      ent.f2.rotation.y -= dt * 2.2;

      const visibleSmokes = particleDensity === 'Low' ? 2 : (particleDensity === 'Medium' ? 4 : 6);
      ent.smokes.forEach((sm, idx) => {
        sm.visible = idx < visibleSmokes;
        if (!sm.visible) return;
        sm.userData.phase = (sm.userData.phase + dt * 0.14) % 1;
        const ph = sm.userData.phase;
        sm.position.set(
          Math.sin(elapsed * 0.7 + ph * 5) * (0.8 + ph * 2.2),
          2.2 + ph * (16 + ent.intensity * 18),
          Math.cos(elapsed * 0.6 + ph * 4) * (0.8 + ph * 1.6)
        );
        const s = (1.1 + ph * 3.4) * (0.7 + ent.intensity * 0.8);
        sm.scale.setScalar(s);
        sm.material.opacity = (1 - ph) * 0.62;
      });
    }

    for (let i = transientFx.length - 1; i >= 0; i--) {
      const fx = transientFx[i];
      fx.age += dt;
      if (fx.age >= fx.life) {
        root.remove(fx.m);
        transientFx.splice(i, 1);
        continue;
      }
      fx.vel.y -= fx.gravity * dt;
      fx.m.position.addScaledVector(fx.vel, dt);
      if (fx.bounce && fx.m.position.y < getTerrainHeightMap(fx.m.position.x + 1250, 1000 - fx.m.position.z) + 0.3) {
        fx.vel.y = Math.abs(fx.vel.y) * 0.35;
      }
    }
  }

  return {
    root,
    fireGroups,
    syncFires,
    spawnWaterSpray,
    spawnFlareBurst,
    setParticleDensity,
    clearAll,
    update
  };
}
