/**
 * Last Watch — Lightweight Web Audio Bus (no external audio assets required).
 * Unlocked on the first user gesture. Routes synthesized SFX, wind/forest ambience,
 * footsteps, and radio/UI tones through separate category gain nodes into master.
 */
export function createAudioBus() {
  let ctx = null;
  let masterGain = null;
  let sfxGain = null;
  let ambienceGain = null;
  let footstepsGain = null;
  let radioGain = null;
  let noiseBuffer = null;
  let ambienceNode = null;
  let ambienceFilter = null;
  let ambienceWanted = false;

  const state = {
    muted: false,
    master: 80,
    sfx: 85,
    ambience: 70,
    footsteps: 75,
    radio: 85
  };

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }
    const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
    if (!AC) return null;
    try {
      ctx = new AC();
      masterGain = ctx.createGain();
      sfxGain = ctx.createGain();
      ambienceGain = ctx.createGain();
      footstepsGain = ctx.createGain();
      radioGain = ctx.createGain();

      sfxGain.connect(masterGain);
      ambienceGain.connect(masterGain);
      footstepsGain.connect(masterGain);
      radioGain.connect(masterGain);
      masterGain.connect(ctx.destination);

      // Shared 2-second white/pink-ish noise buffer for gunfire, water spray, flare & breeze
      const len = ctx.sampleRate * 2;
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let b0 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.94 * b0 + white * 0.06;
        data[i] = Math.max(-1, Math.min(1, white * 0.55 + b0 * 2.2));
      }

      applyGains();
      if (ambienceWanted) startAmbience();
    } catch (err) {
      console.warn('[AUDIO] Web Audio unavailable:', err.message);
      ctx = null;
    }
    return ctx;
  }

  function applyGains() {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    const m = state.muted ? 0 : Math.max(0, Math.min(1, state.master / 100));
    masterGain.gain.setTargetAtTime(m, now, 0.02);
    sfxGain.gain.setTargetAtTime(Math.max(0, Math.min(1, state.sfx / 100)), now, 0.02);
    ambienceGain.gain.setTargetAtTime(Math.max(0, Math.min(1, state.ambience / 100)) * 0.16, now, 0.05);
    footstepsGain.gain.setTargetAtTime(Math.max(0, Math.min(1, state.footsteps / 100)) * 0.36, now, 0.02);
    radioGain.gain.setTargetAtTime(Math.max(0, Math.min(1, state.radio / 100)) * 0.45, now, 0.02);
  }

  function applyAudioSettings(audioCfg = {}) {
    if (audioCfg.muted !== undefined) state.muted = Boolean(audioCfg.muted);
    if (Number.isFinite(audioCfg.master)) state.master = audioCfg.master;
    if (Number.isFinite(audioCfg.sfx)) state.sfx = audioCfg.sfx;
    if (Number.isFinite(audioCfg.ambience)) state.ambience = audioCfg.ambience;
    if (Number.isFinite(audioCfg.footsteps)) state.footsteps = audioCfg.footsteps;
    if (Number.isFinite(audioCfg.radio)) state.radio = audioCfg.radio;
    applyGains();
  }

  function unlock() {
    ensureContext();
  }

  function startAmbience() {
    ambienceWanted = true;
    const c = ensureContext();
    if (!c || !noiseBuffer || ambienceNode) return;
    try {
      const src = c.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      filter.Q.value = 0.8;
      src.connect(filter);
      filter.connect(ambienceGain);
      src.start();
      ambienceNode = src;
      ambienceFilter = filter;
    } catch { /* ignore */ }
  }

  function stopAmbience() {
    ambienceWanted = false;
    if (ambienceNode) {
      try { ambienceNode.stop(); } catch { /* already stopped */ }
      try { ambienceNode.disconnect(); } catch { /* ignore */ }
      ambienceNode = null;
    }
    if (ambienceFilter) {
      try { ambienceFilter.disconnect(); } catch { /* ignore */ }
      ambienceFilter = null;
    }
  }

  function playGunshot() {
    const c = ensureContext();
    if (!c || !noiseBuffer) return;
    const now = c.currentTime;
    // Crisp crack
    const n = c.createBufferSource();
    n.buffer = noiseBuffer;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now);
    bp.frequency.exponentialRampToValueAtTime(320, now + 0.14);
    bp.Q.value = 0.9;
    const g = c.createGain();
    g.gain.setValueAtTime(0.55, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    n.connect(bp);
    bp.connect(g);
    g.connect(sfxGain);
    n.start(now);
    n.stop(now + 0.21);
    // Low punch
    const osc = c.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(155, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    const og = c.createGain();
    og.gain.setValueAtTime(0.45, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(og);
    og.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  function playWaterSpray() {
    const c = ensureContext();
    if (!c || !noiseBuffer) return;
    const now = c.currentTime;
    const n = c.createBufferSource();
    n.buffer = noiseBuffer;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200, now);
    bp.Q.value = 1.4;
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    n.connect(bp);
    bp.connect(g);
    g.connect(sfxGain);
    n.start(now);
    n.stop(now + 0.38);
  }

  function playFlare() {
    const c = ensureContext();
    if (!c || !noiseBuffer) return;
    const now = c.currentTime;
    const n = c.createBufferSource();
    n.buffer = noiseBuffer;
    const hp = c.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(520, now);
    hp.frequency.exponentialRampToValueAtTime(2400, now + 0.32);
    hp.Q.value = 1.6;
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    n.connect(hp);
    hp.connect(g);
    g.connect(sfxGain);
    n.start(now);
    n.stop(now + 0.48);
  }

  function playFootstep(sprinting = false) {
    const c = ensureContext();
    if (!c || !noiseBuffer) return;
    const now = c.currentTime;
    const n = c.createBufferSource();
    n.buffer = noiseBuffer;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = sprinting ? 480 : 320;
    const g = c.createGain();
    const peak = sprinting ? 0.28 : 0.16;
    g.gain.setValueAtTime(peak, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    n.connect(lp);
    lp.connect(g);
    g.connect(footstepsGain);
    n.start(now);
    n.stop(now + 0.09);
  }

  function playTestSound() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    // Crisp two-tone watchpost radio chime
    const freqs = [660, 880];
    freqs.forEach((f, idx) => {
      const osc = c.createOscillator();
      osc.type = 'sine';
      const t0 = now + idx * 0.085;
      osc.frequency.setValueAtTime(f, t0);
      const g = c.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.35, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
      osc.connect(g);
      g.connect(radioGain);
      osc.start(t0);
      osc.stop(t0 + 0.13);
    });
  }

  function playAlertPing() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.setValueAtTime(640, now + 0.06);
    const g = c.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(radioGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  return {
    unlock,
    applyAudioSettings,
    startAmbience,
    stopAmbience,
    playGunshot,
    playWaterSpray,
    playFlare,
    playFootstep,
    playTestSound,
    playAlertPing
  };
}
