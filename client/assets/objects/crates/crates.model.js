import * as THREE from 'three';

export function createSupplyCrate(options = {}) {
  const decorate = options.decorate || (m => m);
  const wood = decorate(new THREE.MeshStandardMaterial({ color: 0x7c5132, flatShading: true, roughness: 0.88 }));
  const trim = decorate(new THREE.MeshStandardMaterial({ color: 0x4f321e, flatShading: true, roughness: 0.92 }));
  const g = new THREE.Group();
  g.name = 'SupplyCrate';
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.65, 0.65), wood);
  body.position.y = 0.325;
  body.castShadow = true;
  body.receiveShadow = true;
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.12, 0.68), trim);
  band.position.y = 0.325;
  g.add(body, band);
  return { root: g };
}
