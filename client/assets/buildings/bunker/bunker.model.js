import * as THREE from 'three';

function createBunkerMat(decorate = m => m) {
  return decorate(new THREE.MeshStandardMaterial({ color: 0x6f6860, flatShading: true, roughness: 0.95 }));
}

/**
 * Main Bunker (14 x 10 m) or Bunker Alpha (8 x 8 m).
 */
export function createBunker(variant = 'main', options = {}) {
  const mat = options.concreteMat || createBunkerMat(options.decorate);
  const g = new THREE.Group();
  g.name = variant === 'alpha' ? 'BunkerAlpha' : 'MainBunker';

  const [w, h, d] = variant === 'alpha' ? [8.0, 3.2, 8.0] : [14.0, 4.4, 10.0];
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.y = h * 0.45;
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);

  return { root: g, radius: variant === 'alpha' ? 4.8 : 7.0 };
}

export function createBunkerShowcase() {
  const root = new THREE.Group();
  const main = createBunker('main');
  main.root.position.set(-9, 0, 0);
  const alpha = createBunker('alpha');
  alpha.root.position.set(9, 0, 0);
  root.add(main.root, alpha.root);
  return { root };
}
