/**
 * Animator & lighting-state controller for the 360 x 120 m Abandoned Airfield compound.
 */
export function createAirfieldAnimator(airfieldAsset) {
  const { parts, materials: MAT } = airfieldAsset;
  const {
    puddleMat,
    liveRadar,
    flowMaterials,
    verletCloths,
    towerSearchlightPivot,
    forkliftBeaconPivot,
    crashFireCore,
    localDustSystems,
    sparkEmitters,
    smokePuffs,
    windsockCone,
    volumetricCones,
    guard,
    gHip,
    gLegL,
    gLegR,
    gArmL,
    gArmR
  } = parts;

  function stepVerletCloth(elapsed) {
    for (const cl of verletCloths) {
      const wX = cl.wind[0] + Math.sin(elapsed * 2.1 + cl.phase) * cl.sway * 0.65;
      const wZ = cl.wind[2] + Math.sin(elapsed * 3.4 + cl.phase) * cl.sway;
      for (const p of cl.pts) {
        if (p.pin) continue;
        const vx = (p.x - p.ox) * 0.94, vy = (p.y - p.oy) * 0.94, vz = (p.z - p.oz) * 0.94;
        p.ox = p.x; p.oy = p.y; p.oz = p.z;
        p.x += vx + wX;
        p.y += vy + cl.wind[1];
        p.z += vz + wZ + Math.sin(elapsed * 4.5 + p.x * 1.4 + cl.phase) * cl.sway * 0.35;
      }
      for (let iter = 0; iter < 3; iter++) {
        for (const [a, b, rest] of cl.links) {
          const pa = cl.pts[a], pb = cl.pts[b];
          const dx = pb.x - pa.x, dy = pb.y - pa.y, dz = pb.z - pa.z;
          const dist = Math.hypot(dx, dy, dz) || 0.0001;
          const diff = (dist - rest) / dist;
          if (!pa.pin) { pa.x += dx * diff * 0.5; pa.y += dy * diff * 0.5; pa.z += dz * diff * 0.5; }
          if (!pb.pin) { pb.x -= dx * diff * 0.5; pb.y -= dy * diff * 0.5; pb.z -= dz * diff * 0.5; }
        }
      }
      const posAttr = cl.geo.attributes.position;
      for (let i = 0; i < cl.pts.length; i++) posAttr.setXYZ(i, cl.pts[i].x, cl.pts[i].y, cl.pts[i].z);
      posAttr.needsUpdate = true;
      cl.geo.computeVertexNormals();
    }
  }

  function setTimeMode(timeIdx) {
    for (const c of volumetricCones) {
      const { baseOp = 0.055, kind = 'beam' } = c.userData;
      const mult = kind === 'sun'
        ? (timeIdx === 0 ? 1.1 : timeIdx === 1 ? 0.55 : 0.18)
        : (timeIdx === 0 ? 0.85 : timeIdx === 1 ? 1.8 : 2.65);
      c.material.opacity = baseOp * mult;
    }
  }

  function update(dt = 0.016, elapsed = 0) {
    puddleMat.uniforms.uTime.value = elapsed;
    liveRadar.update(elapsed);
    for (const fm of flowMaterials) fm.uniforms.uTime.value = elapsed;
    stepVerletCloth(elapsed);

    if (towerSearchlightPivot) towerSearchlightPivot.rotation.y = Math.sin(elapsed * 0.28) * 1.15;
    if (forkliftBeaconPivot) forkliftBeaconPivot.rotation.y = elapsed * 6.5;

    if (crashFireCore) {
      const flk = 0.85 + Math.sin(elapsed * 18.0) * 0.18 + Math.cos(elapsed * 11.3) * 0.12;
      crashFireCore.core.scale.setScalar(flk);
      crashFireCore.light.intensity = 24 * flk;
    }

    for (const ds of localDustSystems) {
      const dp = ds.geo.attributes.position;
      for (let i = 0; i < ds.count; i++) {
        let py = dp.getY(i) + Math.sin(elapsed * 0.9 + i) * dt * 0.25;
        if (py > ds.cy + ds.h * 0.5) py = ds.cy - ds.h * 0.5;
        if (py < ds.cy - ds.h * 0.5) py = ds.cy + ds.h * 0.5;
        dp.setY(i, py);
      }
      dp.needsUpdate = true;
    }

    for (const sp of sparkEmitters) {
      sp.life -= dt;
      const sa = sp.geo.attributes.position;
      if (sp.life <= -sp.interval) {
        sp.life = 0.65;
        for (let i = 0; i < sp.count; i++) {
          sa.setXYZ(i, sp.ox, sp.oy, sp.oz);
          sp.vel[i].set((Math.random() - 0.5) * sp.spread, 1.2 + Math.random() * sp.spread, (Math.random() - 0.5) * sp.spread);
        }
        sa.needsUpdate = true;
      }
      const active = sp.life > 0;
      sp.pts.visible = active;
      if (active) {
        for (let i = 0; i < sp.count; i++) {
          sp.vel[i].y -= 7.5 * dt;
          sa.setXYZ(i, sa.getX(i) + sp.vel[i].x * dt, Math.max(0.25, sa.getY(i) + sp.vel[i].y * dt), sa.getZ(i) + sp.vel[i].z * dt);
        }
        sa.needsUpdate = true;
      }
    }

    for (const puff of smokePuffs) {
      puff.userData.t = (puff.userData.t + dt * 0.16) % 1;
      const t = puff.userData.t;
      puff.position.set(112.5 + t * 14 + Math.sin(elapsed * 1.2 + t * 8) * 1.4, 2.2 + t * 28, -32.8 + t * 5.5);
      const s = 0.75 + t * 4.4;
      puff.scale.setScalar(s);
      puff.material.opacity = (1 - t) * 0.52;
    }

    windsockCone.rotation.y = Math.sin(elapsed * 1.1) * 0.18 + 0.35;
    windsockCone.rotation.z = Math.sin(elapsed * 3.8) * 0.08 - 0.06;

    const blink = Math.sin(elapsed * 4.2) > 0.2 ? 2.8 : 0.35;
    MAT.beaconRed.emissiveIntensity = blink;
    MAT.navRed.emissiveIntensity = blink;
    MAT.navGreen.emissiveIntensity = Math.sin(elapsed * 4.2 + 1.0) > 0.2 ? 2.6 : 0.45;

    const patrolT = elapsed * 0.22;
    const gx = -8 + Math.sin(patrolT) * 20;
    const gDir = Math.cos(patrolT) >= 0 ? 1 : -1;
    guard.position.set(gx, 0, -19.5);
    guard.rotation.y = gDir > 0 ? Math.PI / 2 : -Math.PI / 2;
    const step = Math.sin(elapsed * 5.6) * 0.5;
    gLegL.rotation.x = step;
    gLegR.rotation.x = -step;
    gArmL.rotation.x = -step * 0.75;
    gArmR.rotation.x = step * 0.75;
    gHip.position.y = 0.98 + Math.abs(Math.sin(elapsed * 5.6)) * 0.04;
  }

  return { update, setTimeMode };
}
