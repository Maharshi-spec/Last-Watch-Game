import * as THREE from 'three';

/**
 * Animator & interactive state controller for the 24 x 16 m South Reach Station compound.
 */
export function createSouthReachStationAnimator(stationAsset, options = {}) {
  const { parts, interactables, allEdges } = stationAsset;
  const {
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
    stoveEmber,
    stoveLight,
    clockHand,
    smokeInst,
    smokeData,
    dustGeo
  } = parts;

  const state = {
    gateOpen: options.gateOpen ?? false,
    stDoorOpen: false,
    sideDoorOpen: false,
    shedOpen: false,
    secGateOpen: false,
    shedCrateOpen: false,
    stoveLit: true,
    suvLightsOn: false,
    towerBoost: false,
    roofState: 0, // 0 Full, 1 Cutaway, 2 Off
    edgesVisible: true,
    lampBoost: 1.0,
    beaconBoost: 1.0,
    headlightBase: 0.0
  };

  const onToast = options.onToast || (() => {});
  const onOpenJournal = options.onOpenJournal || (() => onToast('Station Logbook: "Microwave dish locked onto Watchpost North."'));
  const onOpenMap = options.onOpenMap || (() => onToast('Sector 4 Map: South Reach Relay active, Azimuth 284° W.'));
  const onCycleTime = options.onCycleTime || (() => {});
  const playClick = options.playClick || (() => {});
  const playCreak = options.playCreak || (() => {});
  const playHorn = options.playHorn || (() => {});

  const dummy = new THREE.Object3D();

  function setRoofState(s) {
    state.roofState = s;
    roofFullGroups.forEach(g => { g.visible = s < 2; });
    roofCutHideGroups.forEach(g => { g.visible = s === 0; });
  }

  function setOutlinesVisible(on) {
    state.edgesVisible = Boolean(on);
    allEdges.forEach(l => { l.visible = state.edgesVisible; });
  }

  function toggleLamp(l) {
    l.on = !l.on;
    if (l.light) l.light.visible = l.on;
    l.core.material.emissiveIntensity = l.on ? 1.9 : 0;
    playClick(l.on ? 640 : 280);
  }

  function triggerInteract(id) {
    switch (id) {
      case 'gate':
        state.gateOpen = !state.gateOpen;
        playCreak(state.gateOpen ? 230 : 170);
        break;
      case 'st_door':
        state.stDoorOpen = !state.stDoorOpen;
        playCreak(state.stDoorOpen ? 230 : 175);
        break;
      case 'side_door':
        state.sideDoorOpen = !state.sideDoorOpen;
        playCreak(state.sideDoorOpen ? 240 : 185);
        break;
      case 'shed_doors':
        state.shedOpen = !state.shedOpen;
        playCreak(state.shedOpen ? 235 : 175);
        break;
      case 'sec_gate':
        state.secGateOpen = !state.secGateOpen;
        playCreak(state.secGateOpen ? 310 : 220);
        break;
      case 'shed_crate':
        state.shedCrateOpen = !state.shedCrateOpen;
        playClick(state.shedCrateOpen ? 440 : 280);
        onToast(state.shedCrateOpen ? 'Footlocker: Spare Flares, Oil Cans, Pulaski Axe' : 'Footlocker closed');
        break;
      case 'porch_lamp':
        toggleLamp(porchLamp);
        break;
      case 'hall_lamp':
        toggleLamp(hallLamp);
        break;
      case 'lwing_lamp':
        toggleLamp(lWingLamp);
        break;
      case 'shed_lamp':
        toggleLamp(shedLamp);
        break;
      case 'bed':
        onCycleTime();
        break;
      case 'stove':
        state.stoveLit = !state.stoveLit;
        if (stoveLight) stoveLight.visible = state.stoveLit;
        stoveEmber.material.emissiveIntensity = state.stoveLit ? 2.2 : 0;
        playClick(state.stoveLit ? 460 : 210);
        break;
      case 'journal':
        playClick(520);
        onOpenJournal();
        break;
      case 'wall_map':
        playClick(560);
        onOpenMap();
        break;
      case 'suv':
        state.suvLightsOn = !state.suvLightsOn;
        playHorn();
        onToast(state.suvLightsOn ? 'SR-04 Headlights ON' : 'SR-04 Lights OFF');
        break;
      case 'generator':
        state.towerBoost = !state.towerBoost;
        playClick(state.towerBoost ? 680 : 320);
        onToast(state.towerBoost ? 'Generator Boosted' : 'Generator Normal Power');
        break;
    }
  }

  function getInteractLabel(it) {
    switch (it.id) {
      case 'gate': return state.gateOpen ? it.labelOn : it.labelOff;
      case 'st_door': return state.stDoorOpen ? it.labelOn : it.labelOff;
      case 'side_door': return state.sideDoorOpen ? it.labelOn : it.labelOff;
      case 'shed_doors': return state.shedOpen ? it.labelOn : it.labelOff;
      case 'sec_gate': return state.secGateOpen ? it.labelOn : it.labelOff;
      case 'shed_crate': return state.shedCrateOpen ? it.labelOn : it.labelOff;
      case 'porch_lamp': return porchLamp.on ? it.labelOn : it.labelOff;
      case 'hall_lamp': return hallLamp.on ? it.labelOn : it.labelOff;
      case 'lwing_lamp': return lWingLamp.on ? it.labelOn : it.labelOff;
      case 'shed_lamp': return shedLamp.on ? it.labelOn : it.labelOff;
      case 'stove': return state.stoveLit ? it.labelOn : it.labelOff;
      case 'suv': return state.suvLightsOn ? it.labelOn : it.labelOff;
      case 'generator': return state.towerBoost ? it.labelOn : it.labelOff;
      default: return it.labelOn;
    }
  }

  function update(dt, t, activeItem = null) {
    const k6 = Math.min(1, dt * 6);
    const k7 = Math.min(1, dt * 7);

    gateLeafL.rotation.y += ((state.gateOpen ? 1.45 : 0) - gateLeafL.rotation.y) * k6;
    gateLeafR.rotation.y += ((state.gateOpen ? -1.45 : 0) - gateLeafR.rotation.y) * k6;
    stDoorPivot.rotation.y += ((state.stDoorOpen ? -1.45 : 0) - stDoorPivot.rotation.y) * k7;
    sideDoorPivot.rotation.y += ((state.sideDoorOpen ? 1.45 : 0) - sideDoorPivot.rotation.y) * k7;
    shedDoorL.rotation.y += ((state.shedOpen ? -1.55 : 0) - shedDoorL.rotation.y) * k7;
    shedDoorR.rotation.y += ((state.shedOpen ? 1.55 : 0) - shedDoorR.rotation.y) * k7;
    secGatePivot.rotation.y += ((state.secGateOpen ? 1.45 : 0) - secGatePivot.rotation.y) * k7;
    shedCrateLid.rotation.x += ((state.shedCrateOpen ? -1.42 : 0) - shedCrateLid.rotation.x) * k7;

    const fAttr = flagGeo.attributes.position;
    for (let i = 0; i < fAttr.count; i++) {
      const bx = flagBase[i * 3];
      fAttr.setZ(i, Math.sin(bx * 4.5 - t * 5.2) * 0.09 * (bx / 1.15));
    }
    fAttr.needsUpdate = true;

    dishPivot.rotation.y = Math.sin(t * (state.towerBoost ? 2.4 : 0.65)) * 1.05;
    const blink = Math.pow(0.5 + 0.5 * Math.sin(t * (state.towerBoost ? 7.5 : 3.2)), 3.0);
    beaconMesh.material.emissiveIntensity = 0.5 + blink * 2.8 * state.beaconBoost;
    if (beaconLight) beaconLight.intensity = blink * 7.5 * state.beaconBoost;
    genLed.material.emissiveIntensity = state.towerBoost ? (1.5 + Math.sin(t * 10) * 0.8) : 0.9;

    const hlInt = state.suvLightsOn ? 11.0 : state.headlightBase;
    for (let i = 0; i < suvLights.length; i++) suvLights[i].intensity = hlInt;

    for (let i = 0; i < lamps.length; i++) {
      const l = lamps[i];
      if (l.on && l.light) {
        l.light.intensity = l.baseInt * state.lampBoost + Math.sin(t * 7.5 + i) * 0.25;
      }
    }
    if (state.stoveLit && stoveLight) {
      stoveLight.intensity = 3.2 * state.lampBoost + Math.sin(t * 11) * 0.45;
    }
    clockHand.rotation.z = -t * 0.12;

    if (smokeInst) {
      smokeInst.visible = state.stoveLit && state.roofState < 2;
      if (smokeInst.visible) {
        for (let i = 0; i < smokeData.length; i++) {
          smokeData[i].phase = (smokeData[i].phase + dt * 0.22) % 1;
          const ph = smokeData[i].phase;
          dummy.position.set(-6.55 + Math.sin(t * 0.7 + ph * 4) * 0.35, 5.2 + ph * 3.4, -3.6 + ph * 0.6);
          dummy.rotation.set(t * 0.4, ph * 3, 0);
          dummy.scale.setScalar(0.5 + Math.sin(ph * Math.PI) * 1.15);
          dummy.updateMatrix();
          smokeInst.setMatrixAt(i, dummy.matrix);
        }
        smokeInst.instanceMatrix.needsUpdate = true;
      }
    }

    const dAttr = dustGeo.attributes.position;
    for (let i = 0; i < dAttr.count; i++) {
      let y = dAttr.getY(i) + dt * 0.04;
      if (y > 2.8) y = 0.8;
      dAttr.setY(i, y);
    }
    dAttr.needsUpdate = true;

    const pulse = 0.22 + 0.12 * Math.sin(t * 4.5);
    for (let i = 0; i < interactables.length; i++) {
      const it = interactables[i];
      it.glow += (((it === activeItem) ? 1 : 0) - it.glow) * Math.min(1, dt * 8);
      for (const m of it.mats) {
        if (m.emissive && !['porch_lamp', 'hall_lamp', 'lwing_lamp', 'shed_lamp', 'stove'].includes(it.id)) {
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
    setOutlinesVisible,
    triggerInteract,
    getInteractLabel,
    update
  };
}
