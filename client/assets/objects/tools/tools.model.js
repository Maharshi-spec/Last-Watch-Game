import * as THREE from 'three';

function createMats(decorate = m => m) {
  return {
    darkWood: decorate(new THREE.MeshStandardMaterial({ color: 0x4f321e, flatShading: true, roughness: 0.92 })),
    metal: decorate(new THREE.MeshStandardMaterial({ color: 0x5c6266, flatShading: true, roughness: 0.72 })),
    wire: new THREE.LineBasicMaterial({ color: 0x1e1a18 })
  };
}

/**
 * Deep Drill Site derrick tower (30 m tall).
 */
export function createDrillDerrick(options = {}) {
  const mats = options.materials || createMats(options.decorate);
  const g = new THREE.Group();
  g.name = 'DrillDerrick';
  const derrick = new THREE.Mesh(new THREE.ConeGeometry(7.5, 30, 4), mats.metal);
  derrick.position.set(0, 14.5, 0);
  derrick.castShadow = true;
  derrick.receiveShadow = true;
  g.add(derrick);
  return { root: g, derrick, radius: 5.5 };
}

/**
 * Timberfall Camp stacked timber logs.
 */
export function createLogStack(options = {}) {
  const mats = options.materials || createMats(options.decorate);
  const g = new THREE.Group();
  g.name = 'LogStack';
  const stackGeo = new THREE.CylinderGeometry(0.34, 0.4, 8.5, 6);
  for (let row = 0; row < 3; row++) {
    const log = new THREE.Mesh(stackGeo, mats.darkWood);
    log.rotation.z = Math.PI / 2;
    log.position.set(0, 0.5 + row * 0.68, row * 0.3);
    log.castShadow = true;
    log.receiveShadow = true;
    g.add(log);
  }
  return { root: g };
}

/**
 * Telephone / powerline poles with sagging catenary wires.
 */
export function createPowerline(points, getHeight, mapToWorld, options = {}) {
  const mats = options.materials || createMats(options.decorate);
  const g = new THREE.Group();
  g.name = 'Powerline';
  const polePositions = [];
  const poleGeo = new THREE.CylinderGeometry(0.14, 0.22, 11.5, 6);
  const crossGeo = new THREE.BoxGeometry(2.6, 0.16, 0.16);

  for (let i = 0; i < points.length; i++) {
    const [X, Y] = points[i];
    const { x, z } = mapToWorld(X, Y);
    const y = getHeight(X, Y);
    const pole = new THREE.Mesh(poleGeo, mats.darkWood);
    pole.position.set(x, y + 11.5 * 0.5 - 0.4, z);
    pole.castShadow = true;
    g.add(pole);

    const cross = new THREE.Mesh(crossGeo, mats.darkWood);
    cross.position.set(x, y + 10.5, z);
    if (i < points.length - 1) {
      const [nx, nz] = points[i + 1];
      cross.rotation.y = Math.atan2(nx - X, -(nz - Y));
    }
    g.add(cross);
    polePositions.push(new THREE.Vector3(x, y + 10.5, z));
  }

  for (let i = 0; i < polePositions.length - 1; i++) {
    const a = polePositions[i];
    const b = polePositions[i + 1];
    const sag = Math.min(7.5, a.distanceTo(b) * 0.055);
    for (const offset of [-0.9, 0.9]) {
      const pts = [];
      for (let s = 0; s <= 14; s++) {
        const t = s / 14;
        const p = new THREE.Vector3().lerpVectors(a, b, t);
        p.x += offset;
        p.y -= Math.sin(t * Math.PI) * sag;
        pts.push(p);
      }
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mats.wire));
    }
  }
  return { root: g };
}

export function createToolsShowcase() {
  const root = new THREE.Group();
  const derrick = createDrillDerrick();
  derrick.root.position.set(-8, 0, 0);
  const stack = createLogStack();
  stack.root.position.set(8, 0, 0);
  root.add(derrick.root, stack.root);
  return { root };
}
