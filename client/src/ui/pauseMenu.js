/**
 * Last Watch — In-Game Pause Menu & 5-Tab Settings UI (Step 2: Live Persistence + Wiring).
 * Stores ONLY user settings under `localStorage['lw_settings_v1']` (debounced ~150ms).
 * `sessionToken` and `playerId` remain strictly in `sessionStorage` inside connection.js.
 */
export const SETTINGS_STORAGE_KEY = 'lw_settings_v1';
const SETTINGS_VERSION = 1;

export const GRAPHICS_PRESETS = {
  Low:    { renderScale: 70,  shadows: 'Off',    viewDistance: 'Short',  particles: 'Low',    foliage: 'Low',    weaponSway: true },
  Medium: { renderScale: 85,  shadows: 'Low',    viewDistance: 'Medium', particles: 'Medium', foliage: 'Medium', weaponSway: true },
  High:   { renderScale: 100, shadows: 'Medium', viewDistance: 'Far',    particles: 'High',   foliage: 'High',   weaponSway: true },
  Ultra:  { renderScale: 100, shadows: 'High',   viewDistance: 'Far',    particles: 'High',   foliage: 'High',   weaponSway: true }
};

export const DEFAULT_LW_SETTINGS = {
  display: {
    fullscreen: false,
    fov: 72,
    brightness: 100,
    uiScale: 100,
    crosshairStyle: 'Dot',
    showHud: true
  },
  graphics: {
    preset: 'High',
    renderScale: 100,
    shadows: 'Medium',
    viewDistance: 'Far',
    particles: 'High',
    foliage: 'High',
    weaponSway: true
  },
  audio: {
    muted: false,
    master: 80,
    sfx: 85,
    ambience: 70,
    footsteps: 75,
    radio: 85
  },
  keybinds: {
    moveForward: 'KeyW',
    moveBackward: 'KeyS',
    moveLeft: 'KeyA',
    moveRight: 'KeyD',
    sprint: 'ShiftLeft',
    jump: 'Space',
    fire: 'Mouse0',
    sprayWater: 'Mouse2',
    sprayWaterAlt: 'KeyB',
    throwFlare: 'KeyQ',
    reload: 'KeyR',
    interact: 'KeyE',
    sitOrDive: 'KeyC',
    toggleMap: 'KeyM',
    toggleJournal: 'KeyJ',
    toggleFly: 'KeyF',
    toggleHud: 'KeyH',
    toggleNetDebug: 'F3',
    spawnTestMonsters: 'KeyT',
    spawnTestFire: 'KeyY'
  },
  mouse: {
    sensitivity: 1.0,
    verticalRatio: 1.0,
    invertY: false,
    invertX: false,
    spikeClamp: true,
    viewmodelLag: true
  }
};

export const KEYBIND_ACTIONS = [
  { key: 'moveForward',       label: 'Move Forward' },
  { key: 'moveBackward',      label: 'Move Backward' },
  { key: 'moveLeft',          label: 'Move Left' },
  { key: 'moveRight',         label: 'Move Right' },
  { key: 'sprint',            label: 'Sprint' },
  { key: 'jump',              label: 'Jump / Swim Up' },
  { key: 'fire',              label: 'Primary Fire' },
  { key: 'sprayWater',        label: 'Spray Water' },
  { key: 'sprayWaterAlt',     label: 'Alt Spray Water' },
  { key: 'throwFlare',        label: 'Throw Flare' },
  { key: 'reload',            label: 'Reload Carbine' },
  { key: 'interact',          label: 'Interact / Climb' },
  { key: 'sitOrDive',         label: 'Sit / Swim Down' },
  { key: 'toggleMap',         label: 'Toggle Map' },
  { key: 'toggleJournal',     label: 'Toggle Journal' },
  { key: 'toggleFly',         label: 'Toggle Fly Mode' },
  { key: 'toggleHud',         label: 'Show / Hide HUD' },
  { key: 'toggleNetDebug',    label: 'Toggle Net Debug' },
  { key: 'spawnTestMonsters', label: 'Spawn Test Monsters (Dev)' },
  { key: 'spawnTestFire',     label: 'Spawn Test Fire (Dev)' }
];

const SETTINGS_TABS = ['Display', 'Graphics', 'Audio', 'Keybinds', 'Mouse'];

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function mergeSettings(raw) {
  const out = clone(DEFAULT_LW_SETTINGS);
  if (!raw || typeof raw !== 'object') return out;
  for (const section of ['display', 'graphics', 'audio', 'keybinds', 'mouse']) {
    if (raw[section] && typeof raw[section] === 'object') {
      for (const key of Object.keys(out[section])) {
        if (raw[section][key] !== undefined && typeof raw[section][key] === typeof out[section][key]) {
          out[section][key] = raw[section][key];
        }
      }
    }
  }
  return out;
}

export function loadSavedSettings() {
  try {
    if (typeof localStorage === 'undefined') return clone(DEFAULT_LW_SETTINGS);
    const txt = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!txt) return clone(DEFAULT_LW_SETTINGS);
    const parsed = JSON.parse(txt);
    return mergeSettings(parsed?.data || parsed);
  } catch (err) {
    console.warn('[SETTINGS] Failed to load lw_settings_v1; using defaults:', err.message);
    return clone(DEFAULT_LW_SETTINGS);
  }
}

function writeSavedSettings(cfg) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({
      version: SETTINGS_VERSION,
      savedAt: Date.now(),
      data: cfg
    }));
  } catch (err) {
    console.warn('[SETTINGS] Failed to save lw_settings_v1:', err.message);
  }
}

function fallbackCopyText(text) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  } catch { /* clipboard unavailable */ }
}

export function formatKeybindCode(code) {
  if (!code) return 'Unbound';
  if (code === 'Mouse0') return 'LMB';
  if (code === 'Mouse1') return 'MMB';
  if (code === 'Mouse2') return 'RMB';
  if (code === 'Space') return 'Space';
  if (code === 'ShiftLeft') return 'L-Shift';
  if (code === 'ShiftRight') return 'R-Shift';
  if (code === 'ControlLeft') return 'L-Ctrl';
  if (code === 'ControlRight') return 'R-Ctrl';
  if (code === 'AltLeft') return 'L-Alt';
  if (code === 'AltRight') return 'R-Alt';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}

function injectStyles() {
  if (document.getElementById('lw-pause-styles')) return;
  const style = document.createElement('style');
  style.id = 'lw-pause-styles';
  style.textContent = `
    #pointer-lock-overlay {
      position: fixed; inset: 0; z-index: 32; display: none; align-items: center; justify-content: center;
      padding: 18px;
      background: radial-gradient(circle at 50% 45%, rgba(18, 12, 10, 0.28) 0%, rgba(10, 7, 7, 0.56) 100%);
      pointer-events: auto;
      font-family: 'Inter', system-ui, -apple-system, sans-serif;
    }
    #pointer-lock-overlay.show { display: flex; }

    .lw-pause-card {
      width: min(440px, 94vw);
      background: rgba(18, 14, 14, 0.88);
      border: 1px solid rgba(255, 214, 130, 0.36);
      backdrop-filter: blur(14px);
      border-radius: 16px;
      padding: 20px 22px 16px;
      color: #f6efe6;
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.62);
      display: flex; flex-direction: column; gap: 14px;
      cursor: default;
    }
    .lw-pause-card.wide {
      width: min(650px, 95vw);
      max-height: min(86vh, 660px);
    }

    .lw-pause-head {
      display: flex; flex-direction: column; gap: 8px;
      border-bottom: 1px solid rgba(255, 240, 210, 0.12);
      padding-bottom: 12px;
    }
    .lw-pause-title-row {
      display: flex; justify-content: space-between; align-items: center; gap: 10px;
    }
    .lw-pause-title {
      font-size: 20px; font-weight: 800; letter-spacing: 0.18em; text-transform: uppercase;
      color: #FFF3D4;
    }
    .lw-pause-kicker {
      font-family: 'JetBrains Mono', monospace;
      font-size: 10.5px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase;
      color: #FFD27A;
    }
    .lw-status-strip {
      display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
      font-family: 'JetBrains Mono', monospace; font-size: 11px; color: rgba(246, 236, 218, 0.86);
    }
    .lw-chip {
      display: inline-flex; align-items: center; gap: 5px;
      padding: 3px 8px; border-radius: 999px;
      background: rgba(255, 244, 224, 0.08); border: 1px solid rgba(255, 214, 130, 0.22);
    }
    .lw-chip strong { color: #FFD27A; }
    .lw-copy-btn {
      padding: 3px 8px; border-radius: 999px;
      border: 1px solid rgba(255, 214, 130, 0.36); background: rgba(242, 148, 76, 0.18);
      color: #FFF3D4; font-family: 'JetBrains Mono', monospace; font-size: 10px; font-weight: 700;
      cursor: pointer; transition: background 0.14s ease;
    }
    .lw-copy-btn:hover { background: rgba(242, 148, 76, 0.4); }

    .lw-pause-actions {
      display: flex; flex-direction: column; gap: 8px;
    }
    .lw-btn {
      padding: 10px 16px; border-radius: 10px;
      border: 1px solid rgba(255, 214, 130, 0.28);
      background: rgba(255, 244, 224, 0.08);
      color: #FFF3D4; font: inherit; font-size: 13px; font-weight: 700; letter-spacing: 0.05em;
      cursor: pointer; transition: all 0.14s ease;
    }
    .lw-btn:hover { background: rgba(255, 214, 130, 0.18); border-color: rgba(255, 214, 130, 0.5); }
    .lw-btn-primary {
      background: linear-gradient(135deg, #F2944C, #FFD27A);
      color: #19100c; border-color: #FFE3A3; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase;
    }
    .lw-btn-primary:hover { filter: brightness(1.06); transform: translateY(-1px); }
    .lw-btn-danger {
      background: rgba(214, 69, 65, 0.18); border-color: rgba(214, 69, 65, 0.5); color: #ffb4ae;
    }
    .lw-btn-danger:hover { background: rgba(214, 69, 65, 0.34); color: #fff; }
    .lw-btn-sm { padding: 6px 12px; font-size: 11.5px; border-radius: 8px; }

    .lw-confirm-box {
      border-radius: 10px; padding: 11px 12px;
      background: rgba(214, 69, 65, 0.14); border: 1px solid rgba(214, 69, 65, 0.45);
      display: flex; flex-direction: column; gap: 8px;
    }
    .lw-confirm-text { font-size: 12.5px; font-weight: 600; color: #ffe3df; text-align: center; }
    .lw-confirm-row { display: flex; gap: 8px; justify-content: center; }

    .lw-pause-foot {
      display: flex; flex-direction: column; gap: 3px; text-align: center;
      font-size: 11px; color: rgba(240, 226, 204, 0.68);
      border-top: 1px solid rgba(255, 240, 210, 0.1); padding-top: 10px;
    }
    .lw-pause-foot .lw-live-note { color: #9de6b2; font-weight: 600; }

    /* Settings Tabs */
    .lw-tabs {
      display: flex; flex-wrap: wrap; gap: 5px;
      background: rgba(0, 0, 0, 0.28); padding: 4px; border-radius: 10px;
      border: 1px solid rgba(255, 255, 255, 0.08);
    }
    .lw-tab {
      flex: 1; min-width: 72px; padding: 6px 8px; border-radius: 7px;
      border: 1px solid transparent; background: transparent;
      color: rgba(246, 236, 218, 0.78); font: inherit; font-size: 11.5px; font-weight: 700;
      cursor: pointer; transition: all 0.14s ease;
    }
    .lw-tab:hover { background: rgba(255, 220, 160, 0.12); color: #FFF5DC; }
    .lw-tab.active {
      background: rgba(242, 148, 76, 0.92); color: #19100c; border-color: rgba(255, 228, 165, 0.6);
    }

    .lw-settings-body {
      overflow-y: auto; max-height: 410px; padding-right: 4px;
      display: flex; flex-direction: column; gap: 9px;
    }
    .lw-settings-body::-webkit-scrollbar { width: 6px; }
    .lw-settings-body::-webkit-scrollbar-thumb { background: rgba(255, 214, 130, 0.28); border-radius: 99px; }

    .lw-row {
      display: flex; justify-content: space-between; align-items: center; gap: 12px;
      padding: 7px 10px; border-radius: 9px;
      background: rgba(255, 244, 224, 0.045); border: 1px solid rgba(255, 255, 255, 0.06);
    }
    .lw-row-label { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .lw-row-label span { font-size: 12.5px; font-weight: 600; color: #FFF3D8; }
    .lw-row-label small { font-size: 10.5px; color: rgba(240, 226, 204, 0.6); }
    .lw-control { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
    .lw-val {
      min-width: 48px; text-align: right;
      font-family: 'JetBrains Mono', monospace; font-size: 11.5px; font-weight: 700; color: #FFD27A;
    }
    .lw-slider {
      width: 140px; accent-color: #F2944C; cursor: pointer;
    }
    .lw-select {
      padding: 5px 9px; border-radius: 7px;
      border: 1px solid rgba(255, 214, 130, 0.28); background: rgba(16, 12, 12, 0.85);
      color: #FFF5DC; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; outline: none;
    }
    .lw-seg {
      display: inline-flex; border-radius: 7px; overflow: hidden;
      border: 1px solid rgba(255, 214, 130, 0.28); background: rgba(0, 0, 0, 0.35);
    }
    .lw-seg button {
      padding: 4px 10px; border: none; background: transparent;
      color: rgba(246, 236, 218, 0.78); font: inherit; font-size: 11px; font-weight: 700; cursor: pointer;
    }
    .lw-seg button.active { background: #F2944C; color: #19100c; }
    .lw-note {
      font-size: 10.5px; color: rgba(240, 226, 204, 0.62); padding: 2px 4px; font-style: italic;
    }

    /* Keybinds table */
    .lw-kb-head {
      display: flex; justify-content: space-between; align-items: center; gap: 8px;
      padding: 0 2px 4px;
    }
    .lw-kb-btn {
      min-width: 98px; padding: 5px 10px; border-radius: 7px;
      border: 1px solid rgba(255, 214, 130, 0.32); background: rgba(0, 0, 0, 0.42);
      color: #FFF3D4; font-family: 'JetBrains Mono', monospace; font-size: 11px; font-weight: 700;
      cursor: pointer; text-align: center; transition: all 0.14s ease;
    }
    .lw-kb-btn:hover { background: rgba(242, 148, 76, 0.24); }
    .lw-kb-btn.listening {
      background: rgba(242, 148, 76, 0.92); color: #19100c; border-color: #FFE3A3;
      min-width: 196px;
    }
    .lw-kb-btn.conflict {
      border-color: #f2b632; color: #ffe39a; background: rgba(242, 182, 50, 0.16);
    }
    .lw-conflict-badge {
      font-family: 'JetBrains Mono', monospace; font-size: 9.5px; font-weight: 700;
      padding: 2px 6px; border-radius: 999px;
      background: rgba(242, 182, 50, 0.22); border: 1px solid rgba(242, 182, 50, 0.6); color: #ffd970;
    }

    .lw-settings-foot {
      display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap;
      border-top: 1px solid rgba(255, 240, 210, 0.12); padding-top: 11px;
    }
    .lw-foot-left { display: flex; gap: 7px; }
  `;
  document.head.appendChild(style);
}

export function createPauseMenu(overlayEl, options = {}) {
  injectStyles();

  const applySettingsHook = options.applySettings || (() => {});
  const onResumeHook = options.onResume || (() => {});
  const onLeaveGameHook = options.onLeaveGame || (() => {});
  const onTestSoundHook = options.onTestSound || (() => {});
  const onCopyCodeHook = options.onCopyCode || (() => {});

  const settings = loadSavedSettings();
  let saveTimer = null;
  let view = 'hidden'; // 'hidden' | 'pause' | 'settings' | 'confirm_leave'
  let activeTab = 'Display';
  let listeningKey = null;
  let copiedRoomCode = false;
  let lastContext = {
    mode: 'SOLO',
    role: 'Ranger',
    players: 1,
    maxPlayers: 6,
    roomCode: 'SOLO',
    entered: false,
    modalOpen: false,
    locked: false
  };

  function emitSettingsChange(reason = 'change') {
    const snap = clone(settings);
    applySettingsHook(snap, reason);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => writeSavedSettings(snap), 150);
  }

  function findKeybindConflicts() {
    const counts = new Map();
    for (const val of Object.values(settings.keybinds)) {
      if (!val) continue;
      counts.set(val, (counts.get(val) || 0) + 1);
    }
    const conflicts = new Set();
    for (const [k, v] of Object.entries(settings.keybinds)) {
      if (v && (counts.get(v) || 0) > 1) conflicts.add(k);
    }
    return conflicts;
  }

  function stopListening() {
    listeningKey = null;
  }

  function makeToggle(value, offLabel, onLabel, onChange) {
    const wrap = document.createElement('div');
    wrap.className = 'lw-seg';
    const bOff = document.createElement('button');
    bOff.type = 'button';
    bOff.textContent = offLabel;
    bOff.classList.toggle('active', !value);
    const bOn = document.createElement('button');
    bOn.type = 'button';
    bOn.textContent = onLabel;
    bOn.classList.toggle('active', Boolean(value));
    bOff.onclick = () => { if (value) { onChange(false); render(); } };
    bOn.onclick = () => { if (!value) { onChange(true); render(); } };
    wrap.append(bOff, bOn);
    return wrap;
  }

  function makeSelect(optionsList, current, onChange) {
    const sel = document.createElement('select');
    sel.className = 'lw-select';
    for (const opt of optionsList) {
      const o = document.createElement('option');
      o.value = opt;
      o.textContent = opt;
      if (opt === current) o.selected = true;
      sel.appendChild(o);
    }
    sel.onchange = () => { onChange(sel.value); render(); };
    return sel;
  }

  function makeSlider({ min, max, step = 1, value, format, onChange }) {
    const wrap = document.createElement('div');
    wrap.className = 'lw-control';
    const input = document.createElement('input');
    input.type = 'range';
    input.className = 'lw-slider';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(value);
    const valEl = document.createElement('span');
    valEl.className = 'lw-val';
    valEl.textContent = format(value);
    input.oninput = () => {
      const num = Number(input.value);
      valEl.textContent = format(num);
      onChange(num);
    };
    wrap.append(input, valEl);
    return wrap;
  }

  function makeRow(label, subText, controlEl, extraEl = null) {
    const row = document.createElement('div');
    row.className = 'lw-row';
    const left = document.createElement('div');
    left.className = 'lw-row-label';
    const span = document.createElement('span');
    span.textContent = label;
    left.appendChild(span);
    if (subText) {
      const sm = document.createElement('small');
      sm.textContent = subText;
      left.appendChild(sm);
    }
    const right = document.createElement('div');
    right.className = 'lw-control';
    if (extraEl) right.appendChild(extraEl);
    right.appendChild(controlEl);
    row.append(left, right);
    return row;
  }

  function markGraphicsCustom() {
    settings.graphics.preset = 'Custom';
  }

  function renderTabBody(body) {
    if (activeTab === 'Display') {
      const d = settings.display;
      body.appendChild(makeRow('Fullscreen Mode', 'Switch between windowed and fullscreen view',
        makeToggle(d.fullscreen, 'Windowed', 'Fullscreen', v => { d.fullscreen = v; emitSettingsChange('display.fullscreen'); })));
      body.appendChild(makeRow('Field of View (FOV)', 'Camera horizontal angle',
        makeSlider({ min: 60, max: 105, step: 1, value: d.fov, format: v => `${v}°`, onChange: v => { d.fov = v; emitSettingsChange('display.fov'); } })));
      body.appendChild(makeRow('Brightness / Exposure', 'Overall scene exposure multiplier',
        makeSlider({ min: 60, max: 160, step: 5, value: d.brightness, format: v => `${v}%`, onChange: v => { d.brightness = v; emitSettingsChange('display.brightness'); } })));
      body.appendChild(makeRow('UI Scale', 'Adjust HUD readability',
        makeSlider({ min: 80, max: 120, step: 5, value: d.uiScale, format: v => `${v}%`, onChange: v => { d.uiScale = v; emitSettingsChange('display.uiScale'); } })));
      body.appendChild(makeRow('Crosshair Style', 'Center reticle style while locked',
        makeSelect(['Dot', 'Cross', 'Off'], d.crosshairStyle, v => { d.crosshairStyle = v; emitSettingsChange('display.crosshairStyle'); })));
      body.appendChild(makeRow('Show Gameplay HUD', 'Toggle top bars and status pills',
        makeToggle(d.showHud, 'Off', 'On', v => { d.showHud = v; emitSettingsChange('display.showHud'); })));
      return;
    }

    if (activeTab === 'Graphics') {
      const g = settings.graphics;
      body.appendChild(makeRow('Quality Preset', 'Quickly balance visual fidelity vs. FPS',
        makeSelect(['Low', 'Medium', 'High', 'Ultra', 'Custom'], g.preset, v => {
          g.preset = v;
          if (GRAPHICS_PRESETS[v]) Object.assign(g, GRAPHICS_PRESETS[v]);
          emitSettingsChange('graphics.preset');
        })));
      body.appendChild(makeRow('Render Scale', 'Adjusts quality vs. FPS',
        makeSlider({ min: 50, max: 100, step: 5, value: g.renderScale, format: v => `${v}%`, onChange: v => { g.renderScale = v; markGraphicsCustom(); emitSettingsChange('graphics.renderScale'); } })));
      body.appendChild(makeRow('Shadows', 'Sun shadow map fidelity',
        makeSelect(['Off', 'Low', 'Medium', 'High'], g.shadows, v => { g.shadows = v; markGraphicsCustom(); emitSettingsChange('graphics.shadows'); })));
      body.appendChild(makeRow('View / Fog Distance', 'Terrain draw and atmosphere range',
        makeSelect(['Short', 'Medium', 'Far'], g.viewDistance, v => { g.viewDistance = v; markGraphicsCustom(); emitSettingsChange('graphics.viewDistance'); })));
      body.appendChild(makeRow('Particles / Fire FX Density', 'Smoke, embers, sparks & spray density',
        makeSelect(['Low', 'Medium', 'High'], g.particles, v => { g.particles = v; markGraphicsCustom(); emitSettingsChange('graphics.particles'); })));
      body.appendChild(makeRow('Foliage / Grass Detail', 'Meadow grass and canopy density',
        makeSelect(['Low', 'Medium', 'High'], g.foliage, v => { g.foliage = v; markGraphicsCustom(); emitSettingsChange('graphics.foliage'); })));
      body.appendChild(makeRow('FPP Weapon Sway / Bob', 'First-person breathing and movement sway',
        makeToggle(g.weaponSway, 'Off', 'On', v => { g.weaponSway = v; markGraphicsCustom(); emitSettingsChange('graphics.weaponSway'); })));
      const note = document.createElement('div');
      note.className = 'lw-note';
      note.textContent = 'Changes apply live — balance visual quality vs. FPS.';
      body.appendChild(note);
      return;
    }

    if (activeTab === 'Audio') {
      const a = settings.audio;
      body.appendChild(makeRow('Mute All', 'Silence all game audio instantly',
        makeToggle(a.muted, 'Off', 'On', v => { a.muted = v; emitSettingsChange('audio.muted'); })));
      body.appendChild(makeRow('Master Volume', 'Global output level',
        makeSlider({ min: 0, max: 100, step: 1, value: a.master, format: v => `${v}%`, onChange: v => { a.master = v; emitSettingsChange('audio.master'); } })));
      body.appendChild(makeRow('SFX Volume', 'Gunfire, water spray, flares',
        makeSlider({ min: 0, max: 100, step: 1, value: a.sfx, format: v => `${v}%`, onChange: v => { a.sfx = v; emitSettingsChange('audio.sfx'); } })));
      body.appendChild(makeRow('Ambience Volume', 'Wind, forest, fire, Ash King hum',
        makeSlider({ min: 0, max: 100, step: 1, value: a.ambience, format: v => `${v}%`, onChange: v => { a.ambience = v; emitSettingsChange('audio.ambience'); } })));
      body.appendChild(makeRow('Footsteps Volume', 'Player and teammate movement steps',
        makeSlider({ min: 0, max: 100, step: 1, value: a.footsteps, format: v => `${v}%`, onChange: v => { a.footsteps = v; emitSettingsChange('audio.footsteps'); } })));
      body.appendChild(makeRow('Radio / Alerts Volume', 'Watchpost radio, pings & warnings',
        makeSlider({ min: 0, max: 100, step: 1, value: a.radio, format: v => `${v}%`, onChange: v => { a.radio = v; emitSettingsChange('audio.radio'); } })));
      const testBtn = document.createElement('button');
      testBtn.type = 'button';
      testBtn.className = 'lw-btn lw-btn-sm';
      testBtn.textContent = 'Test Sound';
      testBtn.onclick = () => onTestSoundHook(clone(settings));
      body.appendChild(makeRow('Audio Check', 'Preview SFX output level', testBtn));
      return;
    }

    if (activeTab === 'Keybinds') {
      const conflicts = findKeybindConflicts();
      const head = document.createElement('div');
      head.className = 'lw-kb-head';
      const hint = document.createElement('span');
      hint.className = 'lw-note';
      hint.textContent = conflicts.size
        ? `ESC is reserved for Pause/Cancel · ${conflicts.size} duplicate key conflict(s) detected`
        : 'Click any binding to rebind · ESC stays locked as Pause/Cancel';
      const resetKb = document.createElement('button');
      resetKb.type = 'button';
      resetKb.className = 'lw-btn lw-btn-sm';
      resetKb.textContent = 'Reset Keybinds';
      resetKb.onclick = () => {
        stopListening();
        settings.keybinds = clone(DEFAULT_LW_SETTINGS.keybinds);
        emitSettingsChange('keybinds.reset');
        render();
      };
      head.append(hint, resetKb);
      body.appendChild(head);

      for (const act of KEYBIND_ACTIONS) {
        const isListen = listeningKey === act.key;
        const hasConflict = conflicts.has(act.key);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lw-kb-btn' + (isListen ? ' listening' : (hasConflict ? ' conflict' : ''));
        btn.textContent = isListen
          ? 'Press any key or mouse button… (ESC cancels)'
          : formatKeybindCode(settings.keybinds[act.key]);
        btn.onclick = (e) => {
          e.stopPropagation();
          listeningKey = isListen ? null : act.key;
          render();
        };
        let badge = null;
        if (hasConflict && !isListen) {
          badge = document.createElement('span');
          badge.className = 'lw-conflict-badge';
          badge.textContent = '⚠ Conflict';
        }
        body.appendChild(makeRow(act.label, null, btn, badge));
      }
      return;
    }

    if (activeTab === 'Mouse') {
      const m = settings.mouse;
      body.appendChild(makeRow('Mouse Sensitivity', 'Horizontal aim speed',
        makeSlider({ min: 0.2, max: 3.0, step: 0.05, value: m.sensitivity, format: v => `${v.toFixed(2)}x`, onChange: v => { m.sensitivity = v; emitSettingsChange('mouse.sensitivity'); } })));
      body.appendChild(makeRow('Vertical Sensitivity Ratio', 'Multiplier relative to horizontal speed',
        makeSlider({ min: 0.5, max: 1.5, step: 0.05, value: m.verticalRatio, format: v => `${v.toFixed(2)}x`, onChange: v => { m.verticalRatio = v; emitSettingsChange('mouse.verticalRatio'); } })));
      body.appendChild(makeRow('Invert Y-Axis', 'Reverse vertical look direction',
        makeToggle(m.invertY, 'Off', 'On', v => { m.invertY = v; emitSettingsChange('mouse.invertY'); })));
      body.appendChild(makeRow('Invert X-Axis', 'Reverse horizontal look direction',
        makeToggle(m.invertX, 'Off', 'On', v => { m.invertX = v; emitSettingsChange('mouse.invertX'); })));
      const spikeRow = makeRow('Pointer-Lock Spike Clamp', 'Prevents camera snapping on Chromium lock glitches',
        makeToggle(m.spikeClamp, 'Off', 'On', v => { m.spikeClamp = v; emitSettingsChange('mouse.spikeClamp'); }));
      spikeRow.title = 'Prevents camera snapping on Chromium lock glitches';
      body.appendChild(spikeRow);
      body.appendChild(makeRow('Viewmodel Look-Lag / Inertia', 'Smooth subtle weapon sway when turning',
        makeToggle(m.viewmodelLag, 'Off', 'On', v => { m.viewmodelLag = v; emitSettingsChange('mouse.viewmodelLag'); })));
    }
  }

  function render() {
    const show = view !== 'hidden' && Boolean(lastContext.entered) && !lastContext.modalOpen;
    overlayEl.classList.toggle('show', show);
    if (!show) return;

    overlayEl.innerHTML = '';
    const card = document.createElement('div');
    card.className = 'lw-pause-card' + (view === 'settings' ? ' wide' : '');
    card.addEventListener('mousedown', e => e.stopPropagation());
    card.addEventListener('click', e => e.stopPropagation());

    if (view === 'pause' || view === 'confirm_leave') {
      const head = document.createElement('div');
      head.className = 'lw-pause-head';
      const titleRow = document.createElement('div');
      titleRow.className = 'lw-pause-title-row';
      titleRow.innerHTML = `<span class="lw-pause-title">Paused</span><span class="lw-pause-kicker">Last Watch</span>`;

      const strip = document.createElement('div');
      strip.className = 'lw-status-strip';
      const isMulti = lastContext.mode !== 'SOLO' && lastContext.roomCode && lastContext.roomCode !== 'SOLO';
      strip.innerHTML =
        `<span class="lw-chip">Mode <strong>${lastContext.mode}</strong></span>` +
        `<span class="lw-chip">Role <strong>${lastContext.role}</strong></span>` +
        (isMulti ? `<span class="lw-chip">Players <strong>${lastContext.players}/${lastContext.maxPlayers}</strong></span>` : '') +
        (isMulti ? `<span class="lw-chip">Room <strong>${lastContext.roomCode}</strong></span>` : '');

      if (isMulti) {
        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'lw-copy-btn';
        copyBtn.textContent = copiedRoomCode ? 'Copied!' : 'Copy Code';
        copyBtn.onclick = () => {
          const code = lastContext.roomCode;
          if (navigator.clipboard?.writeText) {
            navigator.clipboard.writeText(code).catch(() => fallbackCopyText(code));
          } else {
            fallbackCopyText(code);
          }
          copiedRoomCode = true;
          copyBtn.textContent = 'Copied!';
          setTimeout(() => { copiedRoomCode = false; if (copyBtn.isConnected) copyBtn.textContent = 'Copy Code'; }, 1400);
          onCopyCodeHook(code);
        };
        strip.appendChild(copyBtn);
      }

      head.append(titleRow, strip);
      card.appendChild(head);

      const actions = document.createElement('div');
      actions.className = 'lw-pause-actions';

      const btnResume = document.createElement('button');
      btnResume.type = 'button';
      btnResume.className = 'lw-btn lw-btn-primary';
      btnResume.textContent = 'Resume';
      btnResume.onclick = () => {
        stopListening();
        onResumeHook();
      };

      const btnSettings = document.createElement('button');
      btnSettings.type = 'button';
      btnSettings.className = 'lw-btn';
      btnSettings.textContent = 'Settings';
      btnSettings.onclick = () => {
        stopListening();
        view = 'settings';
        render();
      };

      const btnLeave = document.createElement('button');
      btnLeave.type = 'button';
      btnLeave.className = 'lw-btn lw-btn-danger';
      btnLeave.textContent = 'Leave Game';
      btnLeave.onclick = () => {
        view = 'confirm_leave';
        render();
      };

      actions.append(btnResume, btnSettings, btnLeave);

      if (view === 'confirm_leave') {
        const confirmBox = document.createElement('div');
        confirmBox.className = 'lw-confirm-box';
        const txt = document.createElement('div');
        txt.className = 'lw-confirm-text';
        txt.textContent = 'Leave match and return to lobby?';
        const row = document.createElement('div');
        row.className = 'lw-confirm-row';
        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'lw-btn lw-btn-sm';
        cancelBtn.textContent = 'Cancel';
        cancelBtn.onclick = () => {
          view = 'pause';
          render();
        };
        const confirmBtn = document.createElement('button');
        confirmBtn.type = 'button';
        confirmBtn.className = 'lw-btn lw-btn-danger lw-btn-sm';
        confirmBtn.textContent = 'Confirm Leave';
        confirmBtn.onclick = () => {
          stopListening();
          view = 'pause';
          render();
          onLeaveGameHook();
        };
        row.append(cancelBtn, confirmBtn);
        confirmBox.append(txt, row);
        actions.appendChild(confirmBox);
      }

      card.appendChild(actions);

      const foot = document.createElement('div');
      foot.className = 'lw-pause-foot';
      if (isMulti) {
        const live = document.createElement('div');
        live.className = 'lw-live-note';
        live.textContent = 'Multiplayer session stays live while paused';
        foot.appendChild(live);
      }
      const hint = document.createElement('div');
      hint.textContent = 'Press ESC or click Resume to keep playing';
      foot.appendChild(hint);
      card.appendChild(foot);
    } else if (view === 'settings') {
      const head = document.createElement('div');
      head.className = 'lw-pause-head';
      const titleRow = document.createElement('div');
      titleRow.className = 'lw-pause-title-row';
      titleRow.innerHTML = `<span class="lw-pause-title" style="font-size:16px;">Settings</span><span class="lw-pause-kicker">${activeTab}</span>`;
      head.appendChild(titleRow);

      const tabBar = document.createElement('div');
      tabBar.className = 'lw-tabs';
      for (const tab of SETTINGS_TABS) {
        const tb = document.createElement('button');
        tb.type = 'button';
        tb.className = 'lw-tab' + (tab === activeTab ? ' active' : '');
        tb.textContent = tab;
        tb.onclick = () => {
          stopListening();
          activeTab = tab;
          render();
        };
        tabBar.appendChild(tb);
      }
      head.appendChild(tabBar);
      card.appendChild(head);

      const body = document.createElement('div');
      body.className = 'lw-settings-body';
      renderTabBody(body);
      card.appendChild(body);

      const foot = document.createElement('div');
      foot.className = 'lw-settings-foot';
      const left = document.createElement('div');
      left.className = 'lw-foot-left';

      const resetTabBtn = document.createElement('button');
      resetTabBtn.type = 'button';
      resetTabBtn.className = 'lw-btn lw-btn-sm';
      resetTabBtn.textContent = 'Reset Tab';
      resetTabBtn.onclick = () => {
        stopListening();
        const sectionKey = activeTab.toLowerCase();
        settings[sectionKey] = clone(DEFAULT_LW_SETTINGS[sectionKey]);
        emitSettingsChange(`${sectionKey}.reset`);
        render();
      };

      const resetAllBtn = document.createElement('button');
      resetAllBtn.type = 'button';
      resetAllBtn.className = 'lw-btn lw-btn-danger lw-btn-sm';
      resetAllBtn.textContent = 'Reset All';
      resetAllBtn.onclick = () => {
        stopListening();
        Object.assign(settings, clone(DEFAULT_LW_SETTINGS));
        emitSettingsChange('all.reset');
        render();
      };

      left.append(resetTabBtn, resetAllBtn);

      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.className = 'lw-btn lw-btn-primary lw-btn-sm';
      backBtn.textContent = 'Back';
      backBtn.onclick = () => {
        stopListening();
        view = 'pause';
        render();
      };

      foot.append(left, backBtn);
      card.appendChild(foot);
    }

    overlayEl.appendChild(card);
  }

  // Clicking dark backdrop outside the card while on main Pause Menu resumes cleanly
  overlayEl.addEventListener('mousedown', e => {
    if (e.target !== overlayEl) return;
    if (listeningKey) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (view === 'pause') {
      e.preventDefault();
      e.stopPropagation();
      onResumeHook();
    }
  });

  // Keybind capture listener (capture phase so gameplay hotkeys & firing don't react while binding)
  window.addEventListener('keydown', e => {
    if (!listeningKey) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.code === 'Escape') {
      stopListening();
      render();
      return;
    }
    settings.keybinds[listeningKey] = e.code;
    const changed = listeningKey;
    stopListening();
    emitSettingsChange(`keybinds.${changed}`);
    render();
  }, true);

  window.addEventListener('mousedown', e => {
    if (!listeningKey) return;
    // Clicking the active listening button itself cancels cleanly instead of binding LMB
    if (e.button === 0 && e.target?.closest?.('.lw-kb-btn.listening')) return;
    e.preventDefault();
    e.stopPropagation();
    settings.keybinds[listeningKey] = `Mouse${e.button}`;
    const changed = listeningKey;
    stopListening();
    emitSettingsChange(`keybinds.${changed}`);
    render();
  }, true);

  function syncContext(ctx = {}) {
    const prevKey = `${lastContext.mode}|${lastContext.role}|${lastContext.players}|${lastContext.roomCode}|${lastContext.entered}|${lastContext.modalOpen}|${lastContext.locked}`;
    Object.assign(lastContext, ctx);
    const nextKey = `${lastContext.mode}|${lastContext.role}|${lastContext.players}|${lastContext.roomCode}|${lastContext.entered}|${lastContext.modalOpen}|${lastContext.locked}`;
    const shouldPause = Boolean(lastContext.entered) && !lastContext.modalOpen && !lastContext.locked;
    const prevView = view;
    if (!shouldPause) {
      stopListening();
      view = 'hidden';
    } else if (view === 'hidden') {
      view = 'pause';
    }
    // Preserve active Settings slider/scroll state if visibility didn't change
    if (view === 'settings' && prevView === 'settings') return;
    if (prevView === view && prevKey === nextKey) return;
    render();
  }

  function handleEscape() {
    if (listeningKey) {
      stopListening();
      render();
      return true;
    }
    if (view === 'confirm_leave') {
      view = 'pause';
      render();
      return true;
    }
    if (view === 'settings') {
      view = 'pause';
      render();
      return true;
    }
    if (view === 'pause') {
      onResumeHook();
      return true;
    }
    return false;
  }

  function setFullscreenState(isFs) {
    if (settings.display.fullscreen === Boolean(isFs)) return;
    settings.display.fullscreen = Boolean(isFs);
    if (view === 'settings' && activeTab === 'Display') render();
  }

  return {
    getSettings: () => clone(settings),
    getView: () => view,
    isListeningKeybind: () => Boolean(listeningKey),
    syncContext,
    setFullscreenState,
    openPause: () => { stopListening(); view = 'pause'; render(); },
    showSettings: (tab) => { stopListening(); if (tab && SETTINGS_TABS.includes(tab)) activeTab = tab; view = 'settings'; render(); },
    hide: () => { stopListening(); view = 'hidden'; render(); },
    handleEscape
  };
}
