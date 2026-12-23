/**
 * Lightweight showcase rotation animator for rock assets.
 */
export function createRockAnimator(asset) {
  let spin = false;

  function update(dt) {
    if (spin && asset.root) asset.root.rotation.y += dt * 0.35;
  }

  return {
    setSpin: v => { spin = Boolean(v); },
    update
  };
}
