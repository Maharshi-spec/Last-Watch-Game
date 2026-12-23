import * as THREE from 'three';

export const EMBER_MODES = ['Idle', 'Walk', 'Turn', 'Arm swing', 'Die'];

const smooth = k => {
  const c = THREE.MathUtils.clamp(k, 0, 1);
  return c * c * (3 - 2 * c);
};
const mix = THREE.MathUtils.lerp;
const rand = a => (Math.random() - 0.5) * a;
const worldPos = (g, x, y, z) => g.localToWorld(new THREE.Vector3(x, y, z));

/**
 * Creates a procedural IK, particle, and state animator for an Ember model instance.
 */
export function createEmberAnimator(asset, options = {}) {
  const { root, parts, materials } = asset;
  const { hips, torso, head, arms, legs, heat, swoosh } = parts;
  const { glow, core } = materials;

  const puffGeo = new THREE.IcosahedronGeometry(1, 0);
  const flameGeo = new THREE.ConeGeometry(1, 2, 4);
  const puffs = [];

  const getFxParent = () => options.effectsParent || root.parent || root;

  function particle(geo, color, pos, vel, life, size, grow = 0, gravity = 0) {
    const parent = getFxParent();
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }));
    m.position.copy(pos);
    m.scale.setScalar(size);
    parent.add(m);
    puffs.push({ m, parent, vel, life, age: 0, size, grow, gravity });
  }

  function flame(pos, life) {
    [['#d9421e', 0.09], ['#ff8a2b', 0.065], ['#ffd25a', 0.04]].forEach(([c, s]) => {
      particle(flameGeo, c, pos.clone().add(new THREE.Vector3(rand(0.2), s, rand(0.2))), new THREE.Vector3(0, 0.05, 0), life, s);
    });
  }

  const down = new THREE.Vector3(0, -1, 0);
  const dir = new THREE.Vector3();
  const _legU = new THREE.Vector3();
  const _legF = new THREE.Vector3();
  const _legK = new THREE.Vector3();
  const aim = (g, x, y, z) => g.quaternion.setFromUnitVectors(down, dir.set(x, y, z).normalize());

  function poseLeg(L, z, lift) {
    const L1 = 0.54;
    const L2 = 0.54;
    const x = L.s * 0.34;
    const ankle = 0.12 + lift;
    const hx = L.s * 0.18;
    const hy = hips.position.y - 0.04;
    const hz = hips.position.z;
    const dx = x - hx;
    const dy = ankle - hy;
    const dz = z - hz;
    const d = Math.min(Math.hypot(dx, dy, dz), L1 + L2 - 0.001);
    const a = Math.acos(THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    _legU.set(dx, dy, dz).normalize();
    _legF.set(L.s * 0.25, 0, 1);
    _legF.addScaledVector(_legU, -_legF.dot(_legU)).normalize();
    _legK.copy(_legU).multiplyScalar(Math.cos(a) * L1).addScaledVector(_legF, Math.sin(a) * L1);
    aim(L.thigh, _legK.x, _legK.y, _legK.z);
    L.shin.position.set(hx + _legK.x, hy - hips.position.y + _legK.y, _legK.z);
    aim(L.shin, dx - _legK.x, dy - _legK.y, dz - _legK.z);
    L.foot.position.set(x, lift, z);
    L.foot.rotation.y = L.s * 0.2;
  }

  let mode = 'Idle';
  let t = 0;
  let clockT = 0;
  let wet = 0;
  let trail = false;
  let swung = false;
  let step = 0;

  const now = {
    y: 1.02,
    lean: 0.38,
    twist: 0,
    turn: 0,
    fall: 0,
    rx: -0.38,
    rz: 0.2,
    ry: 0,
    elbow: -0.3,
    arx: -0.38,
    arz: -0.2
  };

  function setMode(nextMode) {
    if (nextMode === 'Die') wet = 0;
    mode = nextMode;
    t = 0;
    swung = false;
    if (options.onModeChange) options.onModeChange(mode);
  }

  function hitByWater() {
    wet = 5;
    for (let i = 0; i < 50; i++) {
      const from = new THREE.Vector3(rand(0.6), 1.5 + rand(0.8), 1.4 + rand(0.3));
      particle(
        puffGeo,
        '#4aa8e0',
        root.localToWorld(from),
        new THREE.Vector3(rand(0.6), 0.8 + rand(0.8), -2.2).applyQuaternion(root.quaternion),
        0.65,
        0.025,
        0,
        4
      );
    }
  }

  function update(dt) {
    t += dt;
    clockT += dt;
    wet = Math.max(0, wet - dt);

    const br = Math.sin(clockT * 1.8);
    const w = {
      y: 1.0 + br * 0.012,
      lean: 0.38 + br * 0.02,
      twist: 0,
      turn: 0,
      fall: 0,
      rx: -0.38,
      rz: 0.22,
      ry: 0,
      elbow: -0.32,
      arx: -0.38,
      arz: -0.22
    };
    const feet = [[0.03, 0], [0.03, 0]];

    if (mode === 'Walk' || mode === 'Turn') {
      const p = t * 3.4;
      feet.forEach((f, i) => {
        const q = p + i * Math.PI;
        f[0] = Math.cos(q) * (mode === 'Walk' ? 0.3 : 0.1);
        f[1] = Math.max(0, -Math.sin(q)) * 0.16;
      });
      w.y = 0.97 + Math.abs(Math.sin(p)) * 0.04;
      w.twist = Math.cos(p) * 0.12;
      w.rx = -0.38 + Math.cos(p) * 0.3;
      w.arx = -0.38 - Math.cos(p) * 0.3;
      if (mode === 'Turn') w.turn = t * 1.4;
      const s = Math.floor(p / Math.PI);
      if (s !== step) {
        step = s;
        if (trail) flame(worldPos(legs[s & 1].foot, 0, 0, 0), 2);
      }
    }

    if (mode === 'Arm swing') {
      feet[0] = [-0.25, 0];
      feet[1] = [0.3, 0];
      w.y = 0.86;
      if (t < 0.7) {
        w.rz = 1.75;
        w.ry = 0.8;
        w.rx = 0;
        w.elbow = -0.5;
        w.twist = 0.55;
      } else if (t < 1.4) {
        w.rz = 1.55;
        w.ry = -2.1;
        w.rx = 0;
        w.elbow = -0.15;
        w.twist = -0.55;
        w.lean = 0.5;
      } else {
        setMode('Idle');
      }
      if (t > 0.95 && !swung) {
        swung = true;
        flame(worldPos(root, -0.4, 0, 1.2), 3);
      }
    }

    if (mode === 'Die') {
      const k = smooth(t / 0.9);
      w.y = mix(1, 0.7, k);
      w.lean = 0.38 + k * 0.4;
      w.fall = smooth((t - 0.8) / 0.8) * 1.3;
      w.rx = -0.9;
      w.arx = -0.9;
      w.elbow = -0.6;
    }

    const e = 1 - Math.exp(-dt * (mode === 'Arm swing' ? 12 : 8));
    for (const k in now) {
      now[k] = k === 'turn' && mode === 'Turn' ? w[k] : mix(now[k], w[k], e);
    }

    hips.position.y = now.y;
    torso.rotation.set(now.lean, now.twist, 0);
    head.rotation.set(-now.lean * 0.75, Math.sin(clockT * 0.7) * 0.15 - now.twist * 0.6, 0);
    root.rotation.set(now.fall, now.turn, 0, 'YXZ');
    root.position.y = Math.sin(now.fall) * 0.22;
    arms[0].shoulder.rotation.set(now.rx, now.ry, now.rz);
    arms[1].shoulder.rotation.set(now.arx, 0, now.arz);
    for (const a of arms) a.elbow.rotation.x = now.elbow;
    legs.forEach((L, i) => poseLeg(L, feet[i][0], feet[i][1]));
    root.updateMatrixWorld();

    const sw = mode === 'Arm swing' && t > 0.75 && t < 1.4;
    swoosh.visible = sw;
    if (sw) {
      swoosh.rotation.z = -2.2 + smooth((t - 0.75) / 0.45) * 1.9;
      swoosh.material.opacity = 0.75 * (1 - smooth((t - 1.1) / 0.3));
    }

    const dead = mode === 'Die' ? smooth((t - 0.8) / 1.5) : 0;
    const lit = (wet > 0 ? 0.32 : 1) * (1 - 0.85 * dead);
    glow.color.set('#ff6a2b').multiplyScalar(lit);
    core.color.set('#ff6a2b').multiplyScalar(lit * (0.95 + 0.05 * Math.sin(clockT * 5)));
    heat.intensity = 0.8 * lit * lit;

    if (dt > 0 && Math.random() < dt * 9 * (1 - dead)) {
      const side = Math.random() < 0.5 ? -1 : 1;
      particle(
        puffGeo,
        wet > 0 ? '#c9c9cc' : '#8d8583',
        worldPos(torso, side * 0.35 + rand(0.1), 1.05, -0.18),
        new THREE.Vector3(rand(0.15), 0.35, rand(0.15) - 0.08),
        1.6,
        0.045,
        0.09
      );
    }

    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) {
        p.parent.remove(p.m);
        p.m.material.dispose();
        puffs.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.m.position.addScaledVector(p.vel, dt);
      p.m.scale.setScalar(p.size + p.grow * p.age);
      p.m.material.opacity = (1 - k) * (p.grow ? 0.55 : 1);
      if (p.m.geometry === flameGeo) p.m.scale.y *= 1 + Math.sin(clockT * 18 + i) * 0.25;
    }

    if (options.onTick) options.onTick({ dt, lit, dead, wet });
  }

  update(0);

  return {
    modes: EMBER_MODES,
    setMode,
    getMode: () => mode,
    hitByWater,
    setFireTrail: v => { trail = Boolean(v); },
    isFireTrail: () => trail,
    getWetRemaining: () => wet,
    update
  };
}
