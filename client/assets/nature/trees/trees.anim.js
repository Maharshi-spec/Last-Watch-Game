/**
 * Lightweight wind sway & showcase animation for trees.
 */
export function createTreeAnimator(asset, options = {}) {
  let time = 0;
  let windEnabled = options.windEnabled ?? true;

  function update(dt) {
    time += dt;
    if (!windEnabled || !asset.items) return;
    for (let i = 0; i < asset.items.length; i++) {
      const g = asset.items[i].group;
      g.rotation.z = Math.sin(time * 1.4 + i * 0.9) * 0.015;
    }
  }

  return {
    setWindEnabled: v => { windEnabled = Boolean(v); },
    isWindEnabled: () => windEnabled,
    update
  };
}
