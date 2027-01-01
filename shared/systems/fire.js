/**
 * Shared Pure-JS Authoritative Forest Fire System.
 * Used identically by Node.js server rooms and client Solo loopback.
 * Zero Three.js, DOM, or Node deps.
 */
import { createRng } from './rng.js';

export function createFireSystem(mapData, options = {}) {
  const rng = options.rng || createRng(options.seed ?? 2026);
  let nextFireId = 1;
  const fires = new Map();
  let cityDanger = 0; // 0..100
  let fireCooldown = 18;

  const playable = mapData?.dimensions?.playable || { minX: 180, maxX: 2320, minY: 180, maxY: 1820 };

  function spawnFire(X, Y, intensity = 0.45) {
    const id = `fire_${nextFireId++}`;
    const fire = {
      id,
      X: Math.max(playable.minX, Math.min(playable.maxX, X)),
      Y: Math.max(playable.minY, Math.min(playable.maxY, Y)),
      intensity: Math.max(0.15, Math.min(1.0, intensity)),
      radius: 3.5 + intensity * 7.5,
      age: 0
    };
    fires.set(id, fire);
    return fire;
  }

  function spawnRandomFire() {
    const X = playable.minX + 120 + rng.next() * (playable.maxX - playable.minX - 240);
    const Y = playable.minY + 120 + rng.next() * (playable.maxY - playable.minY - 240);
    return spawnFire(X, Y, 0.35 + rng.next() * 0.25);
  }

  function sprayWater(X, Y, radius = 9.0, power = 0.45) {
    let hit = 0;
    let extinguished = 0;
    for (const [id, f] of fires) {
      const d = Math.hypot(f.X - X, f.Y - Y);
      if (d <= radius + f.radius * 0.65) {
        hit++;
        f.intensity -= power;
        f.radius = 2.5 + Math.max(0, f.intensity) * 9.5;
        if (f.intensity <= 0.05) {
          fires.delete(id);
          extinguished++;
        }
      }
    }
    return { hit, extinguished };
  }

  function update(dt, playerCount = 1) {
    fireCooldown -= dt;
    if (fireCooldown <= 0 && fires.size < Math.min(6, 2 + playerCount)) {
      spawnRandomFire();
      fireCooldown = 32;
    }

    let totalHeat = 0;
    for (const f of fires.values()) {
      f.age += dt;
      f.intensity = Math.min(1.0, f.intensity + dt * 0.012 * (0.7 + playerCount * 0.15));
      f.radius = 3.0 + f.intensity * 9.5;
      totalHeat += f.intensity;
    }
    if (totalHeat > 0) {
      cityDanger = Math.min(100, cityDanger + totalHeat * dt * 0.22);
    } else {
      cityDanger = Math.max(0, cityDanger - dt * 0.15);
    }
  }

  function getSnapshot() {
    const q2 = n => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
    return {
      cityDanger: Math.round(cityDanger),
      fires: Array.from(fires.values()).map(f => ({
        id: f.id,
        X: q2(f.X),
        Y: q2(f.Y),
        intensity: q2(f.intensity),
        radius: q2(f.radius)
      }))
    };
  }

  return {
    fires,
    spawnFire,
    spawnRandomFire,
    sprayWater,
    update,
    getSnapshot,
    getCityDanger: () => cityDanger
  };
}
