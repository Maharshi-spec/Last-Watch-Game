import * as THREE from 'three';

/**
 * Wrecked Car (5 x 2 m footprint) matching v4.
 */
export function createWreckedCar(options = {}) {
  const decorate = options.decorate || (m => m);
  const roofMat = options.roofMat || decorate(new THREE.MeshStandardMaterial({ color: 0x8f3429, flatShading: true, roughness: 0.82 }));
  const g = new THREE.Group();
  g.name = 'WreckedCar';
  const car = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.3, 4.4), roofMat);
  car.position.y = 0.6;
  car.rotation.set(0.08, 0.72, -0.14);
  car.castShadow = true;
  car.receiveShadow = true;
  g.add(car);
  return { root: g, radius: 2.5 };
}
