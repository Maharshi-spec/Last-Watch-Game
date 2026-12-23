import * as THREE from 'three';

export const SKITTER_MODES = ['Idle', 'Circle', 'Run burst', 'Short pause', 'Leap and bite', 'Die'];

const smooth = k => {
  const c = THREE.MathUtils.clamp(k, 0, 1);
  return c * c * (3 - 2 * c);
};

/**
 * Creates a procedural IK animator for a Skitter model instance.
 */
export function createSkitterAnimator(asset, options = {}) {
  const { root, parts, materials } = asset;
  const { tilt, body, torso, tail, neck, head, jaw, legs, heat } = parts;
  const demoMotion = options.demoMotion ?? true;
  const onClick = options.onClick ?? null;

  const X = new THREE.Vector3(1, 0, 0);
  const v = new THREE.Vector3();

  function place(b, a, c) {
    v.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const d = v.length();
    b.position.set(...a);
    b.quaternion.setFromUnitVectors(X, v.normalize());
    b.scale.x = d / b.userData.len;
  }

  function poseLeg(L, dx, lift, pose) {
    const fx = L.F[0] + dx;
    const fy = L.F[1] + lift;
    const c = Math.cos(pose.pitch);
    const n = Math.sin(pose.pitch);
    const ry = fy - 0.4 - pose.y;
    const local = [fx * c + ry * n, -fx * n + ry * c + 0.4];
    const foot = [
      local[0] + (L.F[0] - fx) * pose.fold,
      local[1] + (L.H[1] - 0.25 - local[1]) * pose.fold
    ];
    const ax = foot[0] + L.A[0] - L.F[0];
    const ay = foot[1] + L.A[1] - L.F[1];
    const ex = ax - L.H[0];
    const ey = ay - L.H[1];
    const d = THREE.MathUtils.clamp(Math.hypot(ex, ey), 0.08, L.l1 + L.l2 - 0.001);
    const a = Math.acos(THREE.MathUtils.clamp((L.l1 * L.l1 + d * d - L.l2 * L.l2) / (2 * L.l1 * d), -1, 1));
    const ang = Math.atan2(ey, ex) + (L.front ? -a : a);
    const hip = [L.H[0], L.H[1], L.s * 0.13];
    const knee = [L.H[0] + Math.cos(ang) * L.l1, L.H[1] + Math.sin(ang) * L.l1, L.s * 0.20];
    const ankle = [ax, ay, L.s * 0.20];
    const toe = [foot[0], foot[1], L.s * 0.22];
    place(L.upper, hip, knee);
    place(L.mid, knee, ankle);
    place(L.low, ankle, toe);
    L.foot.position.set(...toe);
    L.foot.rotation.set(0, -L.s * 0.12, -pose.pitch * 0.3);
  }

  let mode = 'Idle';
  let t = 0;
  let angle = 0;
  const now = { y: 0, pitch: 0, neck: -0.05, head: 0, jaw: 0.05, fold: 0, roll: 0 };

  function setMode(nextMode) {
    mode = nextMode;
    t = 0;
    if (options.onModeChange) options.onModeChange(mode);
  }

  function update(dt) {
    t += dt;
    const want = {
      y: Math.sin(t * 2.4) * 0.008,
      pitch: 0,
      neck: -0.05,
      head: Math.sin(t * 0.8) * 0.25,
      jaw: 0.05,
      fold: 0,
      roll: 0
    };
    let gait = 0;
    let speed = 0;
    let leap = 0;
    let air = 0;

    if (mode === 'Circle') {
      gait = 1;
      speed = 8;
      want.y = -0.04;
      want.neck = -0.22;
      want.head = 0.35;
    }
    if (mode === 'Run burst') {
      const k = t % 1.5;
      if (k < 1) {
        gait = 1.7;
        speed = 17;
        want.pitch = Math.sin(t * speed) * 0.05;
        want.neck = -0.15;
        want.head = 0;
      } else {
        want.y = -0.09;
        want.neck = -0.3;
      }
    }
    if (mode === 'Short pause') {
      want.y = -0.17;
      want.pitch = -0.12;
      want.neck = -0.28;
      want.head = Math.sin(t * 9) > 0.9 ? 0.3 : 0;
      want.jaw = 0.15;
    }
    if (mode === 'Leap and bite') {
      want.head = 0;
      if (t < 0.5) {
        want.y = -0.18;
        want.pitch = -0.1;
        want.neck = -0.25;
      } else if (t < 1.1) {
        const k = (t - 0.5) / 0.6;
        leap = k * 1.1;
        air = 1;
        want.y = Math.sin(k * Math.PI) * 0.45;
        want.pitch = Math.cos(k * Math.PI) * 0.3;
        want.jaw = k < 0.8 ? 0.75 : 0;
        want.neck = 0.08;
      } else if (t < 1.5) {
        leap = 1.1;
        want.y = -0.12;
        want.neck = -0.2;
      } else if (t < 2.3) {
        leap = 1.1 * (1 - smooth((t - 1.5) / 0.8));
        gait = 0.8;
        speed = 14;
      } else {
        setMode('Idle');
      }
    }
    if (mode === 'Die') {
      want.roll = smooth((t - 0.15) / 0.7);
      want.fold = smooth(t / 0.8) * 0.6;
      want.y = -0.1;
      want.head = 0;
      want.neck = -0.4;
      want.jaw = 0.4;
    }

    const ease = 1 - Math.exp(-dt * (mode === 'Leap and bite' ? 22 : 10));
    for (const key in now) now[key] += (want[key] - now[key]) * ease;

    body.position.set(Math.sin(now.pitch) * 0.4, -Math.cos(now.pitch) * 0.4 + now.y, 0);
    body.rotation.set(0, 0, now.pitch);
    tilt.rotation.x = now.roll * 1.45;
    tilt.position.y = 0.4 - now.roll * 0.22;
    neck.rotation.z = now.neck;
    head.rotation.y = now.head;
    jaw.rotation.z = -now.jaw;
    tail.rotation.y = Math.sin(t * (gait ? speed * 0.5 : 1.7)) * 0.18;
    tail.rotation.z = now.pitch * -0.6;
    torso.scale.y = 1 + Math.sin(t * 2.4) * (mode === 'Die' ? 0 : 0.006);

    legs.forEach((L, i) => {
      let dx = 0;
      let lift = 0;
      if (gait) {
        const p = t * speed + (i === 1 || i === 2 ? Math.PI : 0);
        dx = Math.cos(p) * 0.09 * gait;
        lift = Math.max(0, -Math.sin(p)) * 0.09 * gait;
      }
      if (air) {
        dx = L.front ? 0.16 : -0.18;
        lift = now.y + 0.05;
      }
      poseLeg(L, dx, lift, now);
    });

    if (demoMotion) {
      if (mode === 'Circle') {
        angle += dt * 1.3;
        root.position.set(Math.cos(angle) * 1.1, 0, -Math.sin(angle) * 1.1);
        root.rotation.y = angle + Math.PI / 2;
      } else {
        root.position.lerp(v.set(leap, 0, 0), mode === 'Leap and bite' ? 1 : ease);
        root.rotation.y = Math.atan2(Math.sin(root.rotation.y), Math.cos(root.rotation.y)) * (1 - ease);
      }
    }

    const fade = mode === 'Die' ? 1 - 0.85 * smooth((t - 0.5) / 1.5) : 0.92 + Math.sin(t * 4) * 0.08;
    materials.glow.color.set('#ff6a2b').multiplyScalar(fade);
    heat.forEach((l, i) => {
      l.intensity = 0.18 * fade * (1 + 0.2 * Math.sin(t * 4 + i * 2));
    });

    if (onClick && mode !== 'Die' && Math.random() < dt * (gait ? 14 : 4)) onClick();
  }

  // Pose into default stance immediately
  update(0);

  return {
    modes: SKITTER_MODES,
    setMode,
    getMode: () => mode,
    update
  };
}
