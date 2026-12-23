import * as THREE from 'three';

export function createPickup(type = 'ammo') {
  const colors = { ammo: 0xf5c72e, medkit: 0xd64541, flare: 0xff8c2e };
  const mat = new THREE.MeshStandardMaterial({
    color: colors[type] ?? 0xf5c72e,
    flatShading: true,
    roughness: 0.45
  });
  const g = new THREE.Group();
  g.name = `Pickup_${type}`;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 8), mat);
  mesh.position.y = 0.22;
  mesh.castShadow = true;
  g.add(mesh);
  return { root: g, mesh };
}
