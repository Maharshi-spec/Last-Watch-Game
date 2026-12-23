import * as THREE from 'three';

function createFactoryMats(decorate = m => m) {
  return {
    concrete: decorate(new THREE.MeshStandardMaterial({ color: 0x6f6860, flatShading: true, roughness: 0.95 })),
    metal: decorate(new THREE.MeshStandardMaterial({ color: 0x5c6266, flatShading: true, roughness: 0.72 }))
  };
}

/**
 * Factory complex (main hall, 20 m smokestack, 3 storage tanks).
 */
export function createFactory(options = {}) {
  const mats = options.materials || createFactoryMats(options.decorate);
  const g = new THREE.Group();
  g.name = 'Factory';

  const hall = new THREE.Mesh(new THREE.BoxGeometry(18.5, 8.6, 12.5), mats.concrete);
  hall.position.y = 4.2;
  hall.castShadow = true;
  hall.receiveShadow = true;
  g.add(hall);

  const stack = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.7, 20, 8), mats.metal);
  stack.position.set(-7, 10, -4);
  stack.castShadow = true;
  g.add(stack);

  for (let i = 0; i < 3; i++) {
    const tk = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 6.8, 8), mats.metal);
    tk.position.set(12, 3.4, -4 + i * 4.2);
    tk.castShadow = true;
    tk.receiveShadow = true;
    g.add(tk);
  }

  return { root: g, radius: 11.0 };
}

/**
 * Abandoned Airfield arched Quonset hangar + runway strip markers.
 */
export function createAirfieldHangar(options = {}) {
  const mats = options.materials || createFactoryMats(options.decorate);
  const g = new THREE.Group();
  g.name = 'AirfieldHangar';

  const hangar = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.2, 23, 9, 1, false, 0, Math.PI), mats.metal);
  hangar.rotation.z = Math.PI / 2;
  hangar.position.set(-10, 0.1, -26);
  hangar.castShadow = true;
  hangar.receiveShadow = true;
  g.add(hangar);

  return { root: g, colliderOffset: { x: -10, z: -26, r: 10.0 } };
}

/**
 * Pump Station (20 x 16 m concrete pump house + external steel tanks/piping).
 */
export function createPumpStation(options = {}) {
  const mats = options.materials || createFactoryMats(options.decorate);
  const g = new THREE.Group();
  g.name = 'PumpStation';

  const house = new THREE.Mesh(new THREE.BoxGeometry(11, 4.6, 8), mats.concrete);
  house.position.y = 2.3;
  house.castShadow = true;
  house.receiveShadow = true;
  g.add(house);

  const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 5.2, 8), mats.metal);
  tank.position.set(7.2, 2.6, 0);
  tank.castShadow = true;
  g.add(tank);

  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 6.0, 6), mats.metal);
  pipe.rotation.z = Math.PI / 2;
  pipe.position.set(4.5, 3.2, 0);
  g.add(pipe);

  return { root: g, radius: 7.5 };
}

export function createFactoryShowcase() {
  const root = new THREE.Group();
  const fac = createFactory();
  fac.root.position.set(-18, 0, 0);
  const han = createAirfieldHangar();
  han.root.position.set(20, 0, 12);
  const pump = createPumpStation();
  pump.root.position.set(20, 0, -14);
  root.add(fac.root, han.root, pump.root);
  return { root };
}
