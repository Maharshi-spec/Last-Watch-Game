import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { sin, cos, PI, max, min, exp } = Math;
const DOWN = V(0, -1, 0);
const smooth = x => {
  const c = min(max(x, 0), 1);
  return c * c * (3 - 2 * c);
};
const show = (o, v) => o.scale.setScalar(v ? 1 : 0.0001);

export const ANIMS = {
  Idle: [3, 1],
  Walk: [1.1, 1],
  Run: [0.7, 1],
  Aim: [2.5, 1],
  Fire: [0.45, 1],
  Reload: [2, 1],
  Carry: [1.1, 1],
  Chop: [1.3, 1],
  Hose: [2, 1],
  Revive: [0.8, 1],
  Fall: [1.6, 0]
};

/**
 * Creates a baked AnimationMixer controller for the Signaller Warden.
 */
export function createSignallerAnimator(asset, options = {}) {
  const { root, rig, body } = asset;
  const { hips, spine, head, arms, legs, tools } = rig;
  const { rifle, mag, flash, axe, hose, crate, water } = tools;

  function reach(a, t) {
    const S = a.sh.position;
    const d = t.clone().sub(S);
    const L = min(max(d.length(), 0.08), 0.578);
    d.normalize();
    const pole = V(0.7 * a.s, -0.6, -0.45);
    pole.addScaledVector(d, -pole.dot(d)).normalize();
    const c = (L * L) / (2 * 0.29 * L);
    const E = d.clone().multiplyScalar(0.29 * c).addScaledVector(pole, 0.29 * Math.sqrt(1 - c * c)).add(S);
    a.sh.quaternion.setFromUnitVectors(DOWN, E.clone().sub(S).normalize());
    const fore = S.clone().addScaledVector(d, L).sub(E).normalize();
    a.el.quaternion.setFromUnitVectors(DOWN, fore).premultiply(a.sh.quaternion.clone().invert());
  }

  function pose(n, t, fp) {
    const p = t * PI * 2;
    hips.position.set(0, 0.95, 0);
    hips.rotation.set(0, 0, 0);
    spine.rotation.set(0, 0, 0);
    head.rotation.set(0, 0, 0);
    for (const k in legs) {
      legs[k].th.rotation.set(0, 0, 0.065 * arms[k].s);
      legs[k].kn.rotation.set(0, 0, 0);
    }
    [rifle, axe, hose, crate, flash].forEach(o => {
      show(o, false);
      o.rotation.set(0, 0, 0);
    });
    mag.position.y = -0.085;
    const L = V(0.34, -0.17, 0.03);
    const R = V(-0.34, -0.17, 0.03);

    const gun = (x, y, z, rx = 0, ry = 0, rz = 0) => {
      show(rifle, true);
      rifle.position.set(x, y, z);
      rifle.rotation.set(rx, ry, rz);
      R.set(0, -0.05, -0.01).applyEuler(rifle.rotation).add(rifle.position);
      L.set(0.02, -0.04, 0.25).applyEuler(rifle.rotation).add(rifle.position);
    };

    if (n === 'Idle') {
      spine.position.y = 0.08 + sin(p) * 0.006;
      head.rotation.y = sin(p) * 0.12;
      L.y += sin(p) * 0.008;
      R.y += sin(p) * 0.008;
    } else {
      spine.position.y = 0.08;
    }

    if (n === 'Walk' || n === 'Run' || n === 'Carry') {
      const run = n === 'Run';
      const A = run ? 0.85 : 0.45;
      const K = run ? 1.6 : 0.85;
      for (const [k, o] of [['L', 0], ['R', PI]]) {
        legs[k].th.rotation.x = -sin(p + o) * A - (run ? 0.2 : 0);
        legs[k].kn.rotation.x = max(0, cos(p + o)) * K + 0.08;
      }
      hips.position.y = (run ? 0.93 : 0.94) + Math.abs(cos(p)) * (run ? 0.06 : 0.025);
      spine.rotation.x = run ? 0.28 : 0.04;
      if (run) {
        L.set(0.29, 0.1 - sin(p) * 0.08, 0.12 - sin(p) * 0.24);
        R.set(-0.29, 0.1 + sin(p) * 0.08, 0.12 + sin(p) * 0.24);
      } else {
        L.z -= sin(p) * 0.2;
        R.z += sin(p) * 0.2;
      }
    }

    if (n === 'Carry') {
      spine.rotation.x = -0.05;
      show(crate, true);
      crate.position.set(0, 0.09, 0.39);
      L.set(0.22, 0.06, 0.35);
      R.set(-0.22, 0.06, 0.35);
    }
    if (n === 'Aim') {
      gun(-0.07, 0.36 + sin(p) * 0.005, 0.23);
      head.rotation.x = 0.08;
    }
    if (n === 'Fire') {
      const r = exp(-t * 7);
      gun(-0.07, 0.36 + r * 0.015, 0.23 - r * 0.05, -r * 0.13);
      spine.rotation.x = -r * 0.05;
      show(flash, t < 0.18);
    }
    if (n === 'Reload') {
      const k = smooth(t * 5) * smooth((1 - t) * 5);
      const m = t > 0.2 && t < 0.8 ? sin(((t - 0.2) / 0.6) * PI) : 0;
      gun(-0.09, 0.36 - k * 0.14, 0.23, -k * 0.25, 0, k * 0.4);
      mag.position.y = -0.085 - m * 0.22;
      const grab = V(0.02, -0.12, 0.11).applyEuler(rifle.rotation).add(rifle.position);
      grab.y -= m * 0.22;
      L.lerp(grab, k);
      head.rotation.x = k * 0.3;
    }
    if (n === 'Chop') {
      const k = t < 0.6 ? smooth(t / 0.6) : t < 0.75 ? 1 - smooth((t - 0.6) / 0.15) : 0;
      show(axe, true);
      axe.position.set(-0.09, 0.08 + k * 0.47, 0.4 - k * 0.22);
      axe.rotation.x = 0.75 - k * 2.3;
      R.copy(axe.position);
      L.set(0.04, 0, 0.17).applyEuler(axe.rotation).add(axe.position);
      spine.rotation.x = 0.45 * (1 - k);
      legs.L.th.rotation.x = -0.35;
      legs.L.kn.rotation.x = 0.4;
      legs.R.th.rotation.x = 0.2;
      legs.R.kn.rotation.x = 0.1;
      hips.position.y = 0.92;
    }
    if (n === 'Hose') {
      show(hose, true);
      hose.position.set(-0.11, 0.08, 0.27);
      hose.rotation.set(0.08, sin(p) * 0.25, 0);
      R.set(0, -0.03, 0).add(hose.position);
      L.set(0.02, -0.04, 0.22).applyEuler(hose.rotation).add(hose.position);
      spine.rotation.y = sin(p) * 0.15;
      spine.rotation.x = 0.1;
      water.scale.setScalar(1 + sin(p * 8) * 0.05);
      legs.L.th.rotation.x = -0.3;
      legs.L.kn.rotation.x = 0.3;
      legs.R.th.rotation.x = 0.2;
      hips.position.y = 0.93;
    }
    if (n === 'Revive') {
      const push = (1 - cos(p)) / 2;
      hips.position.y = 0.52;
      legs.L.th.rotation.x = -1.5;
      legs.L.kn.rotation.x = 1.55;
      legs.R.kn.rotation.x = 1.65;
      spine.rotation.x = 0.6 + push * 0.12;
      head.rotation.x = 0.25;
      L.set(0.045, 0.04 - push * 0.1, 0.45);
      R.set(-0.045, 0.02 - push * 0.1, 0.45);
    }
    if (n === 'Fall') {
      const k = min(t / 0.7, 1) ** 2;
      const buckle = sin(min(t / 0.7, 1) * PI);
      hips.position.set(0, 0.95 - k * 0.76, -k * 0.3);
      hips.rotation.x = (-PI / 2) * k;
      for (const g of Object.values(legs)) {
        g.th.rotation.x = -buckle * 0.5;
        g.kn.rotation.x = buckle * 0.9;
      }
      L.set(0.34 + k * 0.2, -0.17 + k * 0.3, 0.03);
      R.set(-0.34 - k * 0.2, -0.17 + k * 0.15, 0.03);
      head.rotation.y = k * 0.5;
    }

    if (fp && ['Idle', 'Walk', 'Run'].includes(n)) {
      const b = sin(p * (n === 'Idle' ? 1 : 2)) * (n === 'Run' ? 0.03 : 0.01);
      gun(-0.13, 0.22 + b, 0.27, n === 'Run' ? 0.3 : 0.05, n === 'Run' ? 0.6 : 0.08);
    }
    reach(arms.L, L);
    reach(arms.R, R);
  }

  const animated = [
    hips, spine, head,
    ...Object.values(arms).flatMap(a => [a.sh, a.el]),
    ...Object.values(legs).flatMap(l => [l.th, l.kn]),
    rifle, mag, flash, axe, hose, crate, water
  ];

  function bake(n, fp) {
    const [dur] = ANIMS[n];
    const N = 40;
    const times = [];
    const data = animated.map(() => ({ p: [], q: [], s: [] }));
    for (let i = 0; i <= N; i++) {
      times.push((i / N) * dur);
      pose(n, i / N, fp);
      animated.forEach((o, j) => {
        data[j].p.push(...o.position);
        data[j].q.push(...o.quaternion.toArray());
        data[j].s.push(...o.scale);
      });
    }
    return new THREE.AnimationClip(
      n,
      dur,
      animated.flatMap((o, j) => [
        new THREE.VectorKeyframeTrack(o.name + '.position', times, data[j].p),
        new THREE.QuaternionKeyframeTrack(o.name + '.quaternion', times, data[j].q),
        new THREE.VectorKeyframeTrack(o.name + '.scale', times, data[j].s)
      ])
    );
  }

  const clips = [false, true].map(fp => Object.fromEntries(Object.keys(ANIMS).map(n => [n, bake(n, fp)])));
  const mixer = new THREE.AnimationMixer(root);
  let current = null;
  let name = 'Idle';
  let first = false;

  function play(n) {
    name = n;
    const next = mixer.clipAction(clips[+first][n]);
    next.reset();
    if (!ANIMS[n][1]) {
      next.setLoop(THREE.LoopOnce);
      next.clampWhenFinished = true;
    }
    next.play();
    if (current && current !== next) current.crossFadeTo(next, 0.18, false);
    current = next;
    if (options.onChange) options.onChange({ name, first });
  }

  function setFirstPerson(fp) {
    if (fp !== first) {
      first = fp;
      mixer.stopAllAction();
      current = null;
    }
    body.forEach(m => {
      m.visible = !first || m.userData.group !== 'body';
    });
    play(name);
  }

  setFirstPerson(false);

  return {
    anims: ANIMS,
    clips,
    mixer,
    play,
    setFirstPerson,
    update: dt => mixer.update(dt),
    getCurrentName: () => name,
    isFirstPerson: () => first,
    getExportClips: () => Object.values(clips[0])
  };
}
