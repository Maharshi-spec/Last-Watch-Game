import * as THREE from 'three';

export const ASH_KING_MODES = [
  'Idle', 'Walk', 'Slow stride', 'Ground shake', 'Roar',
  'Stomp', 'Sweep', 'Flare recoil', 'Finale', 'Collapse'
];

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = k => {
  const c = THREE.MathUtils.clamp(k, 0, 1);
  return c * c * (3 - 2 * c);
};
const mix = THREE.MathUtils.lerp;

/**
 * Creates a procedural IK, particle, and state animator for an Ash King instance.
 */
export function createAshKingAnimator(asset, options = {}) {
  const { root: king, parts, materials } = asset;
  const { body, tail, cage, core, coreLight, neck, head, jaw, legs, flakes, motes, seeds, sweepArc } = parts;
  const { glow, coreMat } = materials;

  const X = V(1, 0, 0);
  const dummy = new THREE.Object3D();
  const orange = new THREE.Color('#ff7a12');
  const cyan = new THREE.Color('#38d8ff');
  const cyanCore = new THREE.Color('#2fd0ff');
  const _footWorld = new THREE.Vector3();
  const pivot = V(-2.6, 5.0, 0);
  const LIFT = 0;

  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const getFxParent = () => options.effectsParent || king.parent || king;

  function place(g, a, b) {
    const d = b.clone().sub(a);
    const l = d.length();
    g.position.copy(a);
    g.quaternion.setFromUnitVectors(X, d.divideScalar(l));
    g.scale.x = l / g.userData.len;
  }

  function poseLeg(L, offset) {
    const H = L.H.clone().applyMatrix4(body.matrix);
    const F = L.F.clone().add(offset);
    const u = F.clone().sub(H);
    let d = u.length();
    u.normalize();
    d = THREE.MathUtils.clamp(d, 0.6, L.l1 + L.l2 - 0.01);
    const a = Math.acos(THREE.MathUtils.clamp((L.l1 ** 2 + d * d - L.l2 ** 2) / (2 * L.l1 * d), -1, 1));
    const f = L.bend.clone().addScaledVector(u, -L.bend.dot(u)).normalize();
    const K = H.clone().addScaledVector(u, Math.cos(a) * L.l1).addScaledVector(f, Math.sin(a) * L.l1);
    const end = H.clone().addScaledVector(u, d);
    place(L.up, H, K);
    place(L.low, K, end);
    L.knee.position.copy(K);
    L.foot.position.copy(end);
  }

  const fx = [];
  const chunk = new THREE.DodecahedronGeometry(1, 0);
  const ringGeo = new THREE.TorusGeometry(1, 0.03, 4, 24, 1.6);

  function spawn(geo, color, p, vel, life, size, grow = 0, gravity = 0) {
    const parent = getFxParent();
    const m = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false })
    );
    m.position.copy(p);
    m.scale.setScalar(size);
    parent.add(m);
    fx.push({ m, parent, vel, life, age: 0, size, grow, gravity });
    return m;
  }

  function dust(x, z, n) {
    const p = king.localToWorld(V(x, 0, z));
    for (let i = 0; i < n; i++) {
      spawn(chunk, i % 3 ? '#b5aca7' : '#6b6260', p.clone(), V((rnd() - 0.5) * 14, 3 + rnd() * 7, (rnd() - 0.5) * 14), 1.1, 0.2 + rnd() * 0.6, 0, 14);
    }
  }

  let mode = 'Idle';
  let t = 0;
  let time = 0;
  let hit = false;
  let shake = 0;
  let step = -1;
  const phase = [0, 0, 0, 0];
  const now = { x: 0, y: 0, pitch: 0, neck: 0, turn: 0, jaw: 0, open: 0, cool: 0 };
  const offs = legs.map(() => V(0, 0, 0));

  function setMode(nextMode) {
    mode = nextMode;
    t = 0;
    hit = false;
    step = -1;
    if (options.onModeChange) options.onModeChange(mode);
  }

  function update(dt) {
    t += dt;
    time += dt;
    const br = Math.sin(time * 1.3);
    const w = {
      x: 0,
      y: br * 0.07,
      pitch: br * 0.008,
      neck: 0,
      turn: Math.sin(time * 0.5) * 0.18,
      jaw: 0.04,
      open: 0,
      cool: 0
    };
    const goal = legs.map(() => V(0, 0, 0));

    if (mode === 'Walk' || mode === 'Slow stride') {
      const period = mode === 'Walk' ? 2.4 : 3.6;
      const A = mode === 'Walk' ? 1.0 : 0.85;
      const c = t / period;
      legs.forEach((L, i) => {
        const u = (c + (i === 1 || i === 2 ? 0.5 : 0)) % 1;
        let x;
        let y = 0;
        if (u < 0.6) {
          x = A - (2 * A * u) / 0.6;
        } else {
          const k = (u - 0.6) / 0.4;
          x = -A + 2 * A * smooth(k);
          y = Math.sin(k * Math.PI) * (mode === 'Walk' ? 0.8 : 0.65);
        }
        const home = L.H.x + (L.front ? 0.6 : -1.2);
        goal[i].set(home - L.F.x + x, y, 0);
      });
      w.y = Math.cos(c * Math.PI * 4) * 0.07 - 0.15;
      w.pitch = 0;
      w.neck = 0;
      w.turn = 0;
      const beat = Math.floor(c * 2);
      if (beat !== step) {
        step = beat;
        shake = 0.07;
      }
    }

    if (mode === 'Ground shake') {
      w.y = -0.8;
      w.neck = -0.2;
      shake = 0.25;
      if (dt > 0 && rnd() < dt * 14) dust(-6 + rnd() * 12, (rnd() - 0.5) * 5, 2);
    }

    if (mode === 'Roar') {
      w.pitch = 0.34;
      w.neck = 0.75;
      w.turn = 0;
      w.jaw = 0.65;
      goal[0].x = -1.6;
      if (t < 2.2 && Math.floor(t * 4) !== step) {
        step = Math.floor(t * 4);
        const m = spawn(ringGeo, '#8d8583', head.localToWorld(V(2, -0.4, 0)), V(5, 1, 0), 1.2, 0.6, 4);
        m.rotation.z = -0.8;
      }
      if (t > 2.8) setMode('Idle');
    }

    if (mode === 'Stomp') {
      w.turn = 0;
      if (t < 1.1) {
        const k = smooth(t / 0.9);
        w.pitch = 0.4 * k;
        w.jaw = 0.4;
        goal[0].set(-1 * k, 3.6 * k, 0);
        goal[1].set(0, 3.4 * k, 0);
      } else {
        w.y = -0.7;
        w.pitch = -0.08;
        w.neck = -0.2;
        if (!hit) {
          hit = true;
          shake = 0.9;
          dust(6, -2, 30);
          dust(3.4, 2, 30);
        }
      }
      if (t > 2.4) setMode('Idle');
    }

    if (mode === 'Sweep') {
      w.turn = 0;
      if (t < 0.9) {
        w.y = -0.4;
        goal[0].set(-4.5, 2.6, -3.5);
        w.pitch = 0.08;
      } else if (t < 1.6) {
        const k = smooth((t - 0.9) / 0.5);
        w.y = -0.7;
        goal[0].set(mix(-4.5, 1.2, k), mix(2.6, 1.3, k), mix(-3.5, 4, k));
        w.turn = mix(-0.4, 0.5, k);
      } else if (t > 2.3) {
        setMode('Idle');
      }
    }

    if (mode === 'Flare recoil') {
      w.x = -2.2;
      w.pitch = 0.2;
      w.neck = 0.25;
      w.jaw = 0.6;
      w.turn = Math.sin(t * 14) * 0.35;
      goal[0].y = 1.6;
      goal[0].x = -1.5;
      if (t > 2) setMode('Idle');
    }

    if (mode === 'Finale') {
      w.open = smooth(t / 1.4);
      w.cool = smooth(t / 0.8);
      w.pitch = 0.2;
      w.neck = 0.3;
      w.jaw = 0.5;
      w.turn = Math.sin(t * 7) * 0.12;
    }

    if (mode === 'Collapse') {
      const k = smooth(t / 1.6);
      w.y = -3.0 * k;
      w.pitch = -0.1 * k;
      w.neck = -0.75 * k;
      w.turn = 0;
      w.jaw = 0.3;
      w.open = 1;
      w.cool = 1;
      goal[0].x = 0.8 * k;
      goal[2].x = -0.3 * k;
      if (k > 0.95 && !hit) {
        hit = true;
        shake = 0.7;
        dust(3, 0, 40);
        dust(-3, 0, 25);
      }
    }

    const e = 1 - Math.exp(-dt * (mode === 'Stomp' && t > 1.1 ? 18 : 6));
    for (const k in now) now[k] = mix(now[k], w[k], e);

    body.position.set(pivot.x, pivot.y, 0).sub(pivot.clone().applyAxisAngle(V(0, 0, 1), now.pitch));
    body.position.x += now.x;
    body.position.y += now.y + LIFT;
    body.rotation.z = now.pitch;
    body.updateMatrix();
    neck.rotation.set(0, now.turn, now.neck - now.pitch * 0.5);
    jaw.rotation.z = -now.jaw;
    cage.forEach(r => { r.g.rotation.x = -r.s * now.open * 0.8; });
    king.updateMatrixWorld();

    legs.forEach((L, i) => {
      offs[i].lerp(goal[i], mode === 'Walk' || mode === 'Slow stride' ? 1 - Math.exp(-dt * 14) : e);
      poseLeg(L, offs[i]);
    });

    const walking = mode === 'Walk' || mode === 'Slow stride';
    if (walking && options.onFootstep) {
      const period = mode === 'Walk' ? 2.4 : 3.6;
      legs.forEach((L, i) => {
        const u = (t / period + (i === 1 || i === 2 ? 0.5 : 0)) % 1;
        if (u < phase[i]) options.onFootstep(L.foot.getWorldPosition(_footWorld), i);
        phase[i] = u;
      });
    }

    const dead = mode === 'Collapse' ? smooth((t - 1.5) / 2) : 0;
    const pulse = (0.92 + 0.08 * Math.sin(time * 4)) * (1 - 0.8 * dead);
    glow.color.copy(orange).lerp(cyan, now.cool).multiplyScalar(pulse);
    coreMat.color.set('#ffffff').lerp(cyanCore, now.cool).multiplyScalar(pulse);
    if (now.cool > 0.5) coreMat.color.multiplyScalar(1.5);
    coreLight.color.copy(glow.color);
    coreLight.intensity = 9 * (1 - dead);
    core.scale.setScalar(1 + br * 0.025 + now.open * 0.08);

    seeds.forEach(([x, y, z, ph, k], i) => {
      dummy.position.set(x + Math.sin(time * 0.35 + ph) * 0.35, y + Math.sin(time * 0.6 + ph * 2) * 0.25, z + Math.cos(time * 0.3 + ph) * 0.3);
      dummy.rotation.set(time * 0.2 + ph, time * 0.15 * k, ph);
      dummy.scale.setScalar(k);
      dummy.updateMatrix();
      if (i < 20) flakes.setMatrixAt(i, dummy.matrix);
      else motes.setMatrixAt(i - 20, dummy.matrix);
    });
    flakes.instanceMatrix.needsUpdate = motes.instanceMatrix.needsUpdate = true;

    tail.rotation.y = Math.sin(time * (mode === 'Walk' ? 2.6 : 0.9)) * 0.09;
    tail.position.x = now.x;
    tail.scale.y = Math.max(0.35, (5 + now.y) / 5);

    const sw = mode === 'Sweep' && t > 1 && t < 1.7;
    sweepArc.visible = sw;
    if (sw) {
      sweepArc.rotation.z = -2.4 + smooth((t - 1) / 0.5) * 2;
      sweepArc.material.opacity = 0.6 * (1 - smooth((t - 1.3) / 0.4));
    }

    for (let i = fx.length - 1; i >= 0; i--) {
      const p = fx[i];
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) {
        p.parent.remove(p.m);
        p.m.material.dispose();
        fx.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.m.position.addScaledVector(p.vel, dt);
      p.m.scale.setScalar(p.size + p.grow * p.age);
      p.m.material.opacity = 1 - k;
    }

    shake *= Math.exp(-dt * 5);
  }

  update(0);

  return {
    modes: ASH_KING_MODES,
    setMode,
    getMode: () => mode,
    getShake: () => shake,
    getTime: () => time,
    getModeTime: () => t,
    update
  };
}
