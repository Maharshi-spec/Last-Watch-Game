/**
 * Lightweight wind sway animation for bush & grass showcase.
 */
export function createBushAnimator(asset) {
  let time = 0;

  function update(dt) {
    time += dt;
    if (!asset.root) return;
    asset.root.children.forEach((child, i) => {
      child.rotation.z = Math.sin(time * 2.1 + i * 0.7) * 0.04;
    });
  }

  return { update };
}
