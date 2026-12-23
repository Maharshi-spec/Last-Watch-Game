import * as THREE from 'three';

/**
 * Western Crash Site wrecked light aircraft (30 x 20 m footprint).
 */
export function createCrashedPlane(options = {}) {
  const decorate = options.decorate || (m => m);
  const metal = options.metalMat || decorate(new THREE.MeshStandardMaterial({ color: 0x5c6266, flatShading: true, roughness: 0.72 }));

  const g = new THREE.Group();
  g.name = 'CrashedPlane';
  g.rotation.set(0.14, 0.65, -0.22);

  const fuselage = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.6, 16.0), metal);
  fuselage.castShadow = true;
  fuselage.receiveShadow = true;

  const wing = new THREE.Mesh(new THREE.BoxGeometry(17.0, 0.36, 3.4), metal);
  wing.position.set(0, 0.2, -1);
  wing.castShadow = true;
  wing.receiveShadow = true;

  g.add(fuselage, wing);
  return { root: g, radius: 5.5 };
}
