export function createCrateAnimator(asset) {
  let t = 0;
  return {
    update(dt) {
      t += dt;
      if (asset?.root) asset.root.position.y = Math.sin(t * 2) * 0.02;
    }
  };
}
