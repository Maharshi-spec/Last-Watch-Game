/**
 * Controls Watchpost animations (flag ripple, sliding metal gate, storage box lid,
 * campfire & oil lantern flicker, radio dial pulse, and interactable hover highlights).
 */
export function createWatchpostAnimator(watchpost, options = {}) {
  const { groups, animated, interactables, allOutlines } = watchpost;
  const {
    flagGeo,
    flagBasePos,
    leftGateLeaf,
    rightGateLeaf,
    boxLidPivot,
    flames,
    fireLight,
    lanternLights,
    lanternCores,
    radioDial
  } = animated;

  let gateOpen = false;
  let gateSlide = 0;
  let boxOpen = false;
  let fireOn = true;
  let lanternsOn = true;
  let radioOn = false;
  let cutawayMode = false;
  let outlinesVisible = true;
  let nightMode = false;
  let activeInteractable = null;

  const byId = Object.fromEntries(interactables.map(it => [it.id, it]));

  // Attach dynamic labels so UI prompts reflect live state
  if (byId.gate) byId.gate.getLabel = () => (gateOpen ? 'Close Sliding Metal Gate' : 'Open Sliding Metal Gate');
  if (byId.campfire) byId.campfire.getLabel = () => (fireOn ? 'Douse Campfire' : 'Light Campfire');
  if (byId.radio) byId.radio.getLabel = () => (radioOn ? 'Turn Off Field Radio' : 'Use Field Radio');
  if (byId.storage) byId.storage.getLabel = () => (boxOpen ? 'Close Storage Box' : 'Open Storage Box');
  if (byId.lantern) byId.lantern.getLabel = () => (lanternsOn ? 'Extinguish Lanterns' : 'Light Oil Lanterns');

  function toggleGate(force) {
    gateOpen = force !== undefined ? Boolean(force) : !gateOpen;
    if (options.onGateChange) options.onGateChange(gateOpen);
    return gateOpen;
  }

  function toggleFire(force) {
    fireOn = force !== undefined ? Boolean(force) : !fireOn;
    if (fireLight) fireLight.visible = fireOn;
    flames.forEach(f => { f.visible = fireOn; });
    if (options.onFireChange) options.onFireChange(fireOn);
    return fireOn;
  }

  function toggleLanterns(force) {
    lanternsOn = force !== undefined ? Boolean(force) : !lanternsOn;
    lanternLights.forEach(l => { l.visible = lanternsOn; });
    lanternCores.forEach(c => { c.material.emissiveIntensity = lanternsOn ? 1.75 : 0.0; });
    if (options.onLanternsChange) options.onLanternsChange(lanternsOn);
    return lanternsOn;
  }

  function toggleBox(force) {
    boxOpen = force !== undefined ? Boolean(force) : !boxOpen;
    if (options.onBoxChange) options.onBoxChange(boxOpen);
    return boxOpen;
  }

  function toggleRadio(force) {
    radioOn = force !== undefined ? Boolean(force) : !radioOn;
    if (options.onRadioChange) options.onRadioChange(radioOn);
    return radioOn;
  }

  function setCutaway(on) {
    cutawayMode = Boolean(on);
    groups.cutawayGroup.visible = !cutawayMode;
    if (options.onCutawayChange) options.onCutawayChange(cutawayMode);
  }

  function setOutlinesVisible(on) {
    outlinesVisible = Boolean(on);
    allOutlines.forEach(l => { l.visible = outlinesVisible; });
    if (options.onOutlinesChange) options.onOutlinesChange(outlinesVisible);
  }

  function setNightMode(on) {
    nightMode = Boolean(on);
    if (options.onNightChange) options.onNightChange(nightMode);
  }

  function setActiveInteractable(itemOrId) {
    activeInteractable = typeof itemOrId === 'string' ? (byId[itemOrId] || null) : (itemOrId || null);
  }

  let elapsed = 0;

  function update(dt, tInput) {
    elapsed = tInput !== undefined ? tInput : elapsed + dt;
    const t = elapsed;

    // Tattered flag gentle ripple
    const fAttr = flagGeo.attributes.position;
    for (let i = 0; i < fAttr.count; i++) {
      const bx = flagBasePos[i * 3];
      fAttr.setZ(i, Math.sin(bx * 4.4 - t * 5.0) * 0.11 * (bx / 1.18));
    }
    fAttr.needsUpdate = true;

    // Double-sided sliding metal gate interpolation
    gateSlide += ((gateOpen ? 1 : 0) - gateSlide) * Math.min(1, dt * 4.5);
    leftGateLeaf.position.x = -1.06 - gateSlide * 2.05;
    rightGateLeaf.position.x = 1.06 + gateSlide * 2.05;

    // Storage box lid interpolation
    boxLidPivot.rotation.x += ((boxOpen ? -1.45 : 0) - boxLidPivot.rotation.x) * Math.min(1, dt * 8);

    // Campfire flicker, oil lanterns & radio dial
    if (fireOn) {
      if (fireLight) fireLight.intensity = (nightMode ? 6.2 : 3.8) + Math.sin(t * 11) * 0.55 + Math.sin(t * 23) * 0.25;
      flames.forEach((f, i) => {
        f.scale.y = 0.85 + Math.sin(t * 14 + i * 2.1) * 0.22;
        f.rotation.y = t * (1.8 + i);
      });
    }
    if (lanternsOn) {
      const lInt = (nightMode ? 5.8 : 3.2) + Math.sin(t * 8.5) * 0.35;
      lanternLights.forEach(l => { l.intensity = lInt; });
    }
    radioDial.material.emissive.set('#F2B632');
    radioDial.material.emissiveIntensity = radioOn ? (0.9 + 0.6 * Math.sin(t * 7)) : 0.0;

    // Soft #F2B632 interactable highlight
    const pulse = 0.24 + 0.12 * Math.sin(t * 4.5);
    for (const item of interactables) {
      const isNear = item === activeInteractable;
      item.glow += ((isNear ? 1 : 0) - item.glow) * Math.min(1, dt * 8);
      for (const m of item.mats) {
        if (m.emissive) {
          if (item.id === 'lantern' && lanternsOn) continue;
          if (item.id === 'campfire' && fireOn && m.color.getHex() === 0xffbf47) continue;
          m.emissive.set('#F2B632');
          m.emissiveIntensity = item.glow * pulse;
        }
      }
      for (const hl of item.highlightLines) hl.opacity = item.glow * 0.85;
    }
  }

  return {
    toggleGate,
    toggleFire,
    toggleLanterns,
    toggleBox,
    toggleRadio,
    setCutaway,
    setOutlinesVisible,
    setNightMode,
    setActiveInteractable,
    getInteractable: id => byId[id] || null,
    getState: () => ({
      gateOpen,
      gateSlide,
      boxOpen,
      fireOn,
      lanternsOn,
      radioOn,
      cutawayMode,
      outlinesVisible,
      nightMode
    }),
    update
  };
}
