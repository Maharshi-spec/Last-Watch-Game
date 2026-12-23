export function createPickupAnimator(asset) {
  let t = 0;
  return {
    update(dt) {
      t += dt;
      if (asset?.mesh) {
        asset.mesh.rotation.y += dt * 1.4;
        asset.mesh.position.y = 0.25 + Math.sin(t * 2.5) * 0.05;
      }
    }
  };
}
