import * as THREE from 'three';

/**
 * Animator & interactive state controller for the 10x6m Firewatch Warden Cabin.
 */
export function createWardenCabinAnimator(cabinAsset, options = {}) {
  const { parts, interactables } = cabinAsset;
  const {
    roofFullGroup,
    roofFrontGroup,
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
    dustGeo
  } = parts;

  const state = {
    doorOpen: options.doorOpen ?? false,
    crateOpen: false,
    stoveLit: true,
    kettleBoiling: true,
    twHop: 0,
    roofState: 0, // 0 Full, 1 Cutaway, 2 Off
    lampBoost: 1.0,
    showBeams: true
  };

  const onToast = options.onToast || (() => {});
  const onOpenJournal = options.onOpenJournal || (() => {});
  const onCycleTime = options.onCycleTime || (() => {});
  const playClick = options.playClick || (() => {});
  const playCreak = options.playCreak || (() => {});

  function setRoofState(s) {
    state.roofState = s;
    roofFullGroup.visible = s < 2;
    roofFrontGroup.visible = s === 0;
    frontWallGroup.visible = s !== 1;
  }

  function toggleLamp(l) {
    l.on = !l.on;
    if (l.light) l.light.visible = l.on;
    l.core.material.emissiveIntensity = l.on ? 1.9 : 0;
    playClick(l.on ? 640 : 280);
  }

  function triggerInteract(id) {
    switch (id) {
      case 'door':
        state.doorOpen = !state.doorOpen;
        playCreak(state.doorOpen ? 230 : 170);
        break;
      case 'porch_lantern':
        toggleLamp(porchLantern);
        break;
      case 'desk_lamp':
        toggleLamp(deskLamp);
        break;
      case 'night_lantern':
        toggleLamp(nightLantern);
        break;
      case 'pendant':
        toggleLamp(pendant);
        break;
      case 'flyer':
        playClick(520);
        onToast('Bulletin: "Fire Danger EXTREME — keep porch lantern lit & hose ready."');
        break;
      case 'journal':
        playClick(520);
        onOpenJournal();
        break;
      case 'typewriter':
        state.twHop = 1.0;
        for (let i = 0; i < 4; i++) setTimeout(() => playClick(760 + Math.random() * 200), i * 80);
        onToast('Dispatch typed: "Sector clear. Smoke holding north of ridge."');
        break;
      case 'crate':
        state.crateOpen = !state.crateOpen;
        playCreak(state.crateOpen ? 290 : 195);
        break;
      case 'bed':
        onCycleTime();
        break;
      case 'stove':
        state.stoveLit = !state.stoveLit;
        if (stoveLight) stoveLight.visible = state.stoveLit;
        stoveEmber.material.emissiveIntensity = state.stoveLit ? 2.1 : 0;
        playClick(state.stoveLit ? 460 : 210);
        break;
      case 'kettle':
        state.kettleBoiling = !state.kettleBoiling;
        playClick(state.kettleBoiling ? 880 : 420);
        onToast(state.kettleBoiling ? 'Kettle boiling — steam rising' : 'Kettle cooled');
        break;
    }
  }

  function getInteractLabel(it) {
    switch (it.id) {
      case 'door': return state.doorOpen ? it.labelOn : it.labelOff;
      case 'porch_lantern': return porchLantern.on ? it.labelOn : it.labelOff;
      case 'desk_lamp': return deskLamp.on ? it.labelOn : it.labelOff;
      case 'night_lantern': return nightLantern.on ? it.labelOn : it.labelOff;
      case 'pendant': return pendant.on ? it.labelOn : it.labelOff;
      case 'crate': return state.crateOpen ? it.labelOn : it.labelOff;
      case 'stove': return state.stoveLit ? it.labelOn : it.labelOff;
      case 'kettle': return state.kettleBoiling ? it.labelOn : it.labelOff;
      default: return it.labelOn;
    }
  }

  function update(dt, t, activeItem = null) {
    doorPivot.rotation.y += ((state.doorOpen ? -1.48 : 0) - doorPivot.rotation.y) * Math.min(1, dt * 7);
    crateLid.rotation.x += ((state.crateOpen ? -1.45 : 0) - crateLid.rotation.x) * Math.min(1, dt * 7);
    if (state.twHop > 0) {
      state.twHop = Math.max(0, state.twHop - dt * 3.5);
      twCarriage.position.z = Math.sin(state.twHop * Math.PI * 3) * 0.025;
    }

    clockHandMin.rotation.z = -t * 0.12;

    for (let i = 0; i < lamps.length; i++) {
      const l = lamps[i];
      if (l.on && l.light) {
        l.light.intensity = l.baseInt * state.lampBoost + Math.sin(t * 8.0 + i * 2.1) * 0.28;
      }
    }
    if (state.stoveLit && stoveLight) {
      stoveLight.intensity = 3.2 * state.lampBoost + Math.sin(t * 11.2) * 0.45;
    }

    for (let i = 0; i < smokePuffs.length; i++) {
      const p = smokePuffs[i];
      p.mesh.visible = state.stoveLit && state.roofState < 2;
      if (p.mesh.visible) {
        p.phase = (p.phase + dt * 0.25) % 1;
        p.mesh.position.set(
          3.25 + Math.sin(t * 0.8 + p.phase * 4) * 0.22,
          4.35 + p.phase * 2.2,
          -2.36 + p.phase * 0.35
        );
        p.mesh.scale.setScalar(0.55 + Math.sin(p.phase * Math.PI) * 0.95);
      }
    }

    for (let i = 0; i < steamPuffs.length; i++) {
      const p = steamPuffs[i];
      p.mesh.visible = state.kettleBoiling;
      if (p.mesh.visible) {
        p.phase = (p.phase + dt * 0.65) % 1;
        p.mesh.position.set(4.52 + Math.sin(t * 3 + p.phase * 5) * 0.05, 1.62 + p.phase * 0.55, 0.84);
        p.mesh.scale.setScalar(0.45 + Math.sin(p.phase * Math.PI) * 0.75);
      }
    }

    const dAttr = dustGeo.attributes.position;
    for (let i = 0; i < dAttr.count; i++) {
      let y = dAttr.getY(i) + dt * (0.04 + (i % 3) * 0.015);
      if (y > 2.85) y = 0.75;
      dAttr.setY(i, y);
      dAttr.setX(i, dAttr.getX(i) + Math.sin(t * 0.6 + i) * 0.0018);
    }
    dAttr.needsUpdate = true;
    beamGroup.visible = state.showBeams;

    const pulse = 0.22 + 0.12 * Math.sin(t * 4.5);
    for (let i = 0; i < interactables.length; i++) {
      const it = interactables[i];
      it.glow += (((it === activeItem) ? 1 : 0) - it.glow) * Math.min(1, dt * 8);
      for (const m of it.mats) {
        if (m.emissive && !['porch_lantern', 'desk_lamp', 'night_lantern', 'pendant', 'stove'].includes(it.id)) {
          m.emissive.set('#F2B632');
          m.emissiveIntensity = it.glow * pulse;
        }
      }
      for (const hl of it.hlLines) hl.opacity = it.glow * 0.85;
    }
  }

  return {
    state,
    setRoofState,
    triggerInteract,
    getInteractLabel,
    update
  };
}
