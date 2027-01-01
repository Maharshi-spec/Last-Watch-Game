/**
 * Shared Pure-JS Authoritative Monster System matching Last Watch Monster Style Guide:
 * - Skitter:  0.9m tall, 40 HP, 6 m/s, 8 dmg
 * - Ember:    2.2m tall, 160 HP (half dmg while glowing; water dulls 5s), 2.5 m/s, 20 dmg
 * - Ash King: 9.0m tall, 4 m/s, 60 dmg, unkillable until finale; flare drives back 20s
 *
 * Includes server-authoritative ray hit resolution with ~150ms position history rewind
 * so clients NEVER dictate hitMonsterId, damage, or isFinale.
 * Zero Three.js, DOM, or Node deps.
 */
export const MONSTER_STATS = {
  skitter:  { hp: 40,   speed: 6.0, damage: 8,  height: 0.9, radius: 0.85, attackRange: 2.3, attackCd: 1.1 },
  ember:    { hp: 160,  speed: 2.5, damage: 20, height: 2.2, radius: 1.05, attackRange: 2.8, attackCd: 1.8 },
  ash_king: { hp: 1200, speed: 4.0, damage: 60, height: 9.0, radius: 2.8,  attackRange: 5.2, attackCd: 2.4 }
};

export function createMonsterSystem() {
  let nextId = 1;
  const monsters = new Map();
  let swarmSize = 0;
  let simTime = 0;
  // ~280ms ring buffer for 120-150ms lag-tolerance shot resolution
  const history = [];

  function spawnMonster(type, X, Y, yaw = 0) {
    const spec = MONSTER_STATS[type] || MONSTER_STATS.skitter;
    const id = `mon_${nextId++}`;
    const m = {
      id,
      type,
      X,
      Y,
      yaw,
      hp: spec.hp,
      maxHp: spec.hp,
      speed: spec.speed,
      damage: spec.damage,
      height: spec.height,
      radius: spec.radius,
      state: 'Idle',
      glowing: type === 'ember',
      dullTimer: 0,
      flareTimer: 0,
      finaleExposed: false,
      attackTimer: 0,
      standFireTimer: 0,
      deadTimer: 0,
      hitFlash: 0
    };
    monsters.set(id, m);
    return m;
  }

  function spawnTestTrio(X, Y, yaw = 0) {
    const fwdX = -Math.sin(yaw);
    const fwdY = Math.cos(yaw);
    const rgtX = Math.cos(yaw);
    const rgtY = Math.sin(yaw);

    const s = spawnMonster('skitter', X + fwdX * 11 - rgtX * 4.5, Y + fwdY * 11 - rgtY * 4.5, yaw + Math.PI);
    const e = spawnMonster('ember', X + fwdX * 13, Y + fwdY * 13, yaw + Math.PI);
    const a = spawnMonster('ash_king', X + fwdX * 19 + rgtX * 6.0, Y + fwdY * 19 + rgtY * 6.0, yaw + Math.PI);
    return [s, e, a];
  }

  function damageMonster(id, rawDamage, isFinale = false) {
    const m = monsters.get(id);
    if (!m || m.hp <= 0) return null;

    if (m.type === 'ash_king' && !isFinale && !m.finaleExposed) {
      m.hitFlash = 0.25;
      return { id, type: m.type, dmg: 0, immune: true, hp: m.hp, killed: false };
    }

    let dmg = rawDamage;
    if (m.type === 'ember' && m.glowing) {
      dmg = Math.round(rawDamage * 0.5);
    }

    m.hp = Math.max(0, m.hp - dmg);
    m.hitFlash = 0.22;
    if (m.hp <= 0) {
      m.state = 'Die';
      m.deadTimer = 2.6;
      swarmSize = Math.max(0, swarmSize - 4);
    }
    return { id, type: m.type, dmg, immune: false, hp: m.hp, killed: m.hp <= 0 };
  }

  /**
   * Server-authoritative ray hit test in map-plane coordinates (X, Y) + vertical height.
   * Uses ~140ms rewind history for crisp co-op feel; ignores any client-supplied hit/damage.
   * Direction is in Three.js world space: (dx, dy, dz) maps to map delta (dx, -dz).
   */
  function resolveShotRay({ originX, originY, originHeight, dirX, dirY, dirZ, maxRange = 75, damage = 20, isFinale = false, getBaseY = null }) {
    const mapDx = dirX;
    const mapDy = -dirZ;
    const len = Math.hypot(mapDx, dirY, mapDy) || 1;
    const dx = mapDx / len;
    const dy = dirY / len;
    const dz = mapDy / len;

    // Select history snapshot closest to 140ms ago
    let rewind = null;
    if (history.length > 0) {
      const target = simTime - 0.14;
      let best = history[history.length - 1];
      let bestDiff = Infinity;
      for (const fr of history) {
        const diff = Math.abs(fr.t - target);
        if (diff < bestDiff) { bestDiff = diff; best = fr; }
      }
      rewind = best.pos;
    }

    let bestMon = null;
    let bestT = maxRange;

    for (const m of monsters.values()) {
      if (m.hp <= 0) continue;
      const spec = MONSTER_STATS[m.type] || MONSTER_STATS.skitter;
      const hp = rewind?.get(m.id);
      const mx = hp ? hp.X : m.X;
      const my = hp ? hp.Y : m.Y;
      const baseH = getBaseY ? getBaseY(mx, my) : (originHeight - 1.78);
      const centerH = baseH + spec.height * 0.55;

      const ox = mx - originX;
      const oh = centerH - originHeight;
      const oy = my - originY;
      const proj = ox * dx + oh * dy + oy * dz;
      if (proj < 0 || proj > bestT) continue;

      const px = originX + dx * proj - mx;
      const ph = originHeight + dy * proj - centerH;
      const py = originY + dz * proj - my;
      const hitR = spec.radius + 0.55; // Generous co-op lag tolerance radius
      if (px * px + py * py <= hitR * hitR && Math.abs(ph) <= Math.max(1.25, spec.height * 0.78)) {
        bestT = proj;
        bestMon = m;
      }
    }

    if (!bestMon) return null;
    return damageMonster(bestMon.id, damage, isFinale);
  }

  function sprayWater(X, Y, radius = 9.0) {
    let dulled = 0;
    for (const m of monsters.values()) {
      if (m.type === 'ember' && m.hp > 0 && Math.hypot(m.X - X, m.Y - Y) <= radius + 1.5) {
        m.glowing = false;
        m.dullTimer = 5.0;
        dulled++;
      }
    }
    return dulled;
  }

  function triggerFlare(X, Y, radius = 26.0) {
    let recoiled = 0;
    for (const m of monsters.values()) {
      if (m.type === 'ash_king' && m.hp > 0 && Math.hypot(m.X - X, m.Y - Y) <= radius) {
        m.flareTimer = 20.0;
        m.state = 'Flare recoil';
        recoiled++;
      } else if (m.type !== 'ash_king' && m.hp > 0 && Math.hypot(m.X - X, m.Y - Y) <= radius * 0.85) {
        m.flareTimer = 5.0;
        m.state = 'Flare recoil';
      }
    }
    return recoiled;
  }

  function update(dt, players, fireSystem, onPlayerHit = null) {
    simTime += dt;
    const alivePlayers = players.filter(p => p.hp > 0 && p.entered && p.connected !== false);

    for (const [id, m] of monsters) {
      if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt);

      if (m.hp <= 0) {
        m.deadTimer -= dt;
        if (m.deadTimer <= 0) monsters.delete(id);
        continue;
      }

      if (m.attackTimer > 0) m.attackTimer = Math.max(0, m.attackTimer - dt);

      if (m.type === 'ember' && m.dullTimer > 0) {
        m.dullTimer = Math.max(0, m.dullTimer - dt);
        if (m.dullTimer <= 0) m.glowing = true;
      }

      if (m.flareTimer > 0) {
        m.flareTimer = Math.max(0, m.flareTimer - dt);
        let near = null;
        let nearD = Infinity;
        for (const p of alivePlayers) {
          const d = Math.hypot(p.X - m.X, p.Y - m.Y);
          if (d < nearD) { nearD = d; near = p; }
        }
        if (near) {
          const dx = m.X - near.X;
          const dy = m.Y - near.Y;
          const len = Math.hypot(dx, dy) || 1;
          m.X += (dx / len) * m.speed * 1.15 * dt;
          m.Y += (dy / len) * m.speed * 1.15 * dt;
          m.yaw = Math.atan2(dx, -dy);
          m.state = m.flareTimer > (m.type === 'ash_king' ? 18.8 : 4.2) ? 'Flare recoil' : 'Walk';
        }
        continue;
      }

      let target = null;
      let targetDist = Infinity;
      let targetIsFire = false;

      if (m.type === 'ember' && fireSystem && fireSystem.fires.size > 0) {
        for (const f of fireSystem.fires.values()) {
          const d = Math.hypot(f.X - m.X, f.Y - m.Y);
          if (d < targetDist && d > 3.5) {
            targetDist = d;
            target = f;
            targetIsFire = true;
          }
        }
      }

      for (const p of alivePlayers) {
        const d = Math.hypot(p.X - m.X, p.Y - m.Y);
        const weight = m.type === 'ash_king' ? d - (p.noise || 0) * 18 : d;
        if (weight < targetDist && (!targetIsFire || d < 24)) {
          targetDist = d;
          target = p;
          targetIsFire = false;
        }
      }

      if (!target) {
        m.state = 'Idle';
        continue;
      }

      const dx = target.X - m.X;
      const dy = target.Y - m.Y;
      const dist = Math.hypot(dx, dy) || 0.001;
      m.yaw = Math.atan2(dx, -dy);

      const spec = MONSTER_STATS[m.type];
      if (!targetIsFire && dist <= spec.attackRange) {
        if (m.attackTimer <= 0) {
          m.attackTimer = spec.attackCd;
          m.state = m.type === 'skitter' ? 'Leap and bite' : (m.type === 'ember' ? 'Arm swing' : 'Stomp');
          if (onPlayerHit) onPlayerHit(target, m.damage, m);
        }
      } else if (dist > 1.8) {
        const spd = m.type === 'skitter' && dist < 12 ? m.speed * 1.15 : m.speed;
        m.X += (dx / dist) * spd * dt;
        m.Y += (dy / dist) * spd * dt;
        m.state = m.type === 'skitter' ? 'Run burst' : (m.type === 'ash_king' ? 'Slow stride' : 'Walk');
      } else {
        m.state = 'Idle';
        if (m.type === 'ember' && fireSystem) {
          m.standFireTimer += dt;
          if (m.standFireTimer > 6.0) {
            m.standFireTimer = 0;
            fireSystem.spawnFire(m.X, m.Y, 0.28);
            swarmSize = Math.min(100, swarmSize + 2);
          }
        }
      }
    }

    // Record history snapshot for rewind hit detection
    const pos = new Map();
    for (const m of monsters.values()) {
      if (m.hp > 0) pos.set(m.id, { X: m.X, Y: m.Y });
    }
    history.push({ t: simTime, pos });
    while (history.length > 0 && simTime - history[0].t > 0.3) history.shift();
  }

  function getSnapshot() {
    const q2 = n => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
    return {
      swarmSize,
      monsters: Array.from(monsters.values()).map(m => ({
        id: m.id,
        type: m.type,
        X: q2(m.X),
        Y: q2(m.Y),
        yaw: q2(m.yaw),
        hp: Math.round(m.hp),
        maxHp: m.maxHp,
        state: m.state,
        glowing: Boolean(m.glowing)
      }))
    };
  }

  return {
    monsters,
    spawnMonster,
    spawnTestTrio,
    damageMonster,
    resolveShotRay,
    sprayWater,
    triggerFlare,
    update,
    getSnapshot
  };
}
