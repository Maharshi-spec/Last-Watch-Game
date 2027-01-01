import { performance } from 'node:perf_hooks';
import { createFireSystem } from '../../../shared/systems/fire.js';
import { createMonsterSystem } from '../../../shared/systems/monsters.js';

export const MAX_PLAYERS = 6;
export const FIXED_DT = 1 / 20; // 20 Hz fixed authoritative tick (50ms)
export const MAX_CATCHUP_STEPS = 5;
export const DISCONNECT_GRACE_MS = 60_000;
const SNAP_INTERVAL_SEC = 1 / 20;

export const ALLOWED_ROLES = [
  { id: 'Ranger',    color: '#D64541' },
  { id: 'Scout',     color: '#3B82C4' },
  { id: 'Medic',     color: '#EDE8DC' },
  { id: 'Engineer',  color: '#F2B632' },
  { id: 'Forager',   color: '#5FA85A' },
  { id: 'Signaller', color: '#8B5FBF' }
];
const ROLE_BY_LOWER = new Map(ALLOWED_ROLES.map(r => [r.id.toLowerCase(), r]));

export function normalizeRole(inputRole) {
  if (typeof inputRole !== 'string') return null;
  return ROLE_BY_LOWER.get(inputRole.trim().toLowerCase()) || null;
}

const q2 = n => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;

/**
 * Authoritative match room holding synchronized players, monsters, fires, and day state.
 * Preserves the full restored viewer.html protocol (`world_state`, `room_update`, etc.)
 * with hardened fixed-timestep accumulator, host transfer, 60s reconnect, and server-auth combat.
 */
export function createMatchRoom({ code, hostId: initialHostId, spawnMode = 'group', groupSpawn = null, mapData, seed = 2026 }) {
  const players = new Map();       // playerId -> player state
  const tokenIndex = new Map();    // sessionToken -> playerId
  const fireSystem = createFireSystem(mapData, { seed });
  const monsterSystem = createMonsterSystem();

  let hostId = initialHostId;
  let day = 1;
  let dayTime = 0;
  let started = false;
  let nextEventId = 1;
  const eventQueue = [];

  // Fixed-timestep accumulator state
  let lastPumpMs = performance.now();
  let accumulatorSec = 0;
  let snapAccSec = 0;

  const playable = mapData?.dimensions?.playable || { minX: 100, maxX: 2400, minY: 100, maxY: 1900 };
  const defaultSpawn = groupSpawn || { X: 642, Y: 405, label: 'Pine Overlook Trail' };

  function pushEvent(type, payload = {}) {
    eventQueue.push({ eventId: nextEventId++, type, ...payload });
  }

  function computeGroupSpawnPos(baseSpawn, idx, total) {
    const sp = baseSpawn || defaultSpawn;
    const count = Math.max(1, total || 1);
    const spacing = 2.6; // ~2.6m side-by-side arc so all 6 wardens see each other immediately!
    const offsetIndex = count > 1 ? idx - (count - 1) * 0.5 : 0;
    const arcZ = count > 1 ? -Math.abs(offsetIndex) * 0.48 : 0;
    return {
      X: Math.max(playable.minX, Math.min(playable.maxX, sp.X + offsetIndex * spacing)),
      Y: Math.max(playable.minY, Math.min(playable.maxY, sp.Y + arcZ)),
      label: sp.label || 'Valley',
      onTower: Boolean(sp.onTower)
    };
  }

  function updatePlayerProfile(id, patch = {}) {
    const p = players.get(id);
    if (!p) return { ok: false, error: 'Player not found in room.' };
    if (patch.role !== undefined) {
      const matched = normalizeRole(patch.role);
      if (!matched) {
        return { ok: false, error: `Invalid role "${String(patch.role).slice(0, 20)}". Choose one of: ${ALLOWED_ROLES.map(r => r.id).join(', ')}.` };
      }
      p.role = matched.id;
      p.color = matched.color;
    }
    if (patch.name !== undefined) {
      const cleanName = String(patch.name || '').trim().slice(0, 18);
      if (cleanName) p.name = cleanName;
    }
    if (patch.ready !== undefined) {
      p.ready = Boolean(patch.ready);
    }
    return { ok: true, player: p };
  }

  function addOrReconnectPlayer(client, profile = {}) {
    const token = client.sessionToken || null;
    const prevId = token ? tokenIndex.get(token) : null;
    if (prevId && players.has(prevId)) {
      const p = players.get(prevId);
      // Only reclaim a slot that is genuinely DISCONNECTED (prevents duplicated browser tabs hijacking an active player!)
      if (!p.connected) {
        if (prevId !== client.id) {
          p.id = client.id;
          players.delete(prevId);
          players.set(client.id, p);
          tokenIndex.set(token, client.id);
          if (hostId === prevId) hostId = client.id;
        }
        p.connected = true;
        p.disconnectedAt = 0;
        p.ip = client.ip || p.ip;
        pushEvent('toast', { text: `${p.name} reconnected.` });
        console.log(`[AUTH] Player reconnected: ${p.name} (${client.id}) in ${code}`);
        return { player: p, reconnected: true };
      }
    }

    const matchedRole = normalizeRole(profile.role) || ALLOWED_ROLES[0];
    const slotIdx = players.size;
    const lateSpawn = started && spawnMode === 'group'
      ? computeGroupSpawnPos(groupSpawn || defaultSpawn, slotIdx, slotIdx + 1)
      : (profile.spawn ? { ...profile.spawn } : { ...defaultSpawn });
    const p = {
      id: client.id,
      sessionToken: token,
      name: String(profile.name || `Warden ${slotIdx + 1}`).trim().slice(0, 18) || `Warden ${slotIdx + 1}`,
      role: matchedRole.id,
      color: matchedRole.color,
      ready: false,
      X: Number.isFinite(lateSpawn.X) ? lateSpawn.X : defaultSpawn.X,
      Y: Number.isFinite(lateSpawn.Y) ? lateSpawn.Y : defaultSpawn.Y,
      y: 0,
      yaw: 0,
      pitch: 0,
      hp: 100,
      maxHp: 100,
      downedTimer: 0,
      anim: 'Idle',
      firing: false,
      fireCooldown: 0,
      noise: 0,
      entered: started, // Late joiners into a live match enter immediately
      connected: true,
      disconnectedAt: 0,
      joinedAt: Date.now(),
      lastPoseAt: Date.now(),
      spawn: { ...lateSpawn },
      ip: client.ip || 'local'
    };
    players.set(client.id, p);
    if (token) tokenIndex.set(token, client.id);
    if (!hostId || !players.get(hostId)?.connected) hostId = client.id;
    return { player: p, reconnected: false };
  }

  function reassignHostIfNeeded() {
    const cur = players.get(hostId);
    if (cur && cur.connected) return false;
    let oldest = null;
    for (const p of players.values()) {
      if (!p.connected) continue;
      if (!oldest || p.joinedAt < oldest.joinedAt) oldest = p;
    }
    const prev = hostId;
    hostId = oldest ? oldest.id : null;
    if (hostId && hostId !== prev) {
      pushEvent('host_changed', { hostId, name: oldest.name });
      pushEvent('toast', { text: `${oldest.name} is now the Host.` });
      console.log(`[AUTH] Host transferred in ${code}: ${prev} -> ${hostId}`);
      return true;
    }
    return false;
  }

  function disconnectPlayer(id) {
    const p = players.get(id);
    if (!p) return false;
    p.connected = false;
    p.disconnectedAt = Date.now();
    pushEvent('toast', { text: `${p.name} disconnected (60s reconnect window).` });
    const hostChanged = reassignHostIfNeeded();
    return hostChanged;
  }

  function removePlayer(id) {
    const p = players.get(id);
    if (p?.sessionToken) tokenIndex.delete(p.sessionToken);
    players.delete(id);
    return reassignHostIfNeeded();
  }

  function hasReconnectSlot(sessionToken) {
    const pid = sessionToken ? tokenIndex.get(sessionToken) : null;
    if (!pid) return false;
    const p = players.get(pid);
    // Only allow reconnect into a disconnected slot (never steal an active tab's slot!)
    return Boolean(p && !p.connected);
  }

  function getConnectedCount() {
    let n = 0;
    for (const p of players.values()) if (p.connected) n++;
    return n;
  }

  function gcDisconnected(nowMs, onExpireToken) {
    let changed = false;
    for (const [id, p] of players) {
      if (p.connected) continue;
      if (nowMs - p.disconnectedAt >= DISCONNECT_GRACE_MS) {
        if (p.sessionToken) {
          tokenIndex.delete(p.sessionToken);
          if (onExpireToken) onExpireToken(p.sessionToken);
        }
        players.delete(id);
        changed = true;
        console.log(`[AUTH] Expired reconnect slot ${id} in ${code}`);
      }
    }
    return changed;
  }

  function sanitizePose(player, msg) {
    const now = Date.now();
    const dt = Math.max(0.02, Math.min(1.0, (now - player.lastPoseAt) / 1000));
    player.lastPoseAt = now;

    const nx = Number.isFinite(msg.X) ? Math.max(playable.minX - 60, Math.min(playable.maxX + 60, msg.X)) : player.X;
    const ny = Number.isFinite(msg.Y) ? Math.max(playable.minY - 60, Math.min(playable.maxY + 60, msg.Y)) : player.Y;
    // Allow generous fly-mode speed (~115 m/s) while clamping teleport cheats
    const maxStep = 125 * dt + 12;
    if (!player.entered || Math.hypot(nx - player.X, ny - player.Y) <= maxStep) {
      player.X = nx;
      player.Y = ny;
    } else {
      console.warn(`[AUTH] Clamped suspicious pose jump for ${player.id} in ${code}`);
    }
    if (Number.isFinite(msg.y)) player.y = Math.max(-20, Math.min(400, msg.y));
    if (Number.isFinite(msg.yaw)) player.yaw = msg.yaw;
    if (Number.isFinite(msg.pitch)) player.pitch = Math.max(-1.55, Math.min(1.55, msg.pitch));
    player.anim = typeof msg.anim === 'string' ? msg.anim.slice(0, 12) : 'Idle';
    player.firing = Boolean(msg.firing);
    player.entered = true;
  }

  /**
   * Server-authoritative combat: NEVER trusts client-supplied hitMonsterId, damage, or isFinale!
   */
  function handleFireShot(player, msg) {
    if (!player || player.hp <= 0 || player.fireCooldown > 0) return null;
    const damage = msg.weaponClass === 'loud' ? 28 : 20;
    const noiseGain = msg.weaponClass === 'loud' ? 0.9 : 0.45;
    player.fireCooldown = 0.16;
    player.noise = Math.min(1.5, player.noise + noiseGain);
    player.firing = true;

    const originX = Number.isFinite(msg.origin?.X) ? msg.origin.X : player.X;
    const originY = Number.isFinite(msg.origin?.Y) ? msg.origin.Y : player.Y;
    const originHeight = Number.isFinite(msg.origin?.y) ? msg.origin.y : (player.y + 1.78);
    // Prevent remote-origin spoofing
    const ox = Math.hypot(originX - player.X, originY - player.Y) <= 5.0 ? originX : player.X;
    const oy = Math.hypot(originX - player.X, originY - player.Y) <= 5.0 ? originY : player.Y;

    const dirX = Number.isFinite(msg.dir?.x) ? msg.dir.x : -Math.sin(player.yaw);
    const dirY = Number.isFinite(msg.dir?.y) ? msg.dir.y : Math.sin(player.pitch);
    const dirZ = Number.isFinite(msg.dir?.z) ? msg.dir.z : -Math.cos(player.yaw);

    const res = monsterSystem.resolveShotRay({
      originX: ox,
      originY: oy,
      originHeight,
      dirX,
      dirY,
      dirZ,
      maxRange: 80,
      damage,
      isFinale: false // Strictly server-controlled (Phase 3 will toggle finale!)
    });
    if (res) {
      pushEvent('monster_hit', { ...res, byPlayer: player.id });
    }
    return res;
  }

  function broadcast(sendFn, msg) {
    for (const p of players.values()) {
      if (p.connected) sendFn(p.id, msg);
    }
  }

  function stepFixed(dt) {
    dayTime += dt;
    if (dayTime >= 240) {
      dayTime = 0;
      day++;
      pushEvent('toast', { text: `Day ${day} begins — watch the ridgelines for smoke.` });
    }

    const pList = Array.from(players.values());
    for (const p of pList) {
      if (p.noise > 0) p.noise = Math.max(0, p.noise - dt * 0.45);
      if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);
      if (p.hp <= 0 && p.downedTimer > 0) {
        p.downedTimer = Math.max(0, p.downedTimer - dt);
        if (p.downedTimer <= 0) {
          p.hp = 100;
          p.X = p.spawn.X;
          p.Y = p.spawn.Y;
          pushEvent('toast', { text: `${p.name} returned to post.` });
        }
      }
    }

    fireSystem.update(dt, Math.max(1, getConnectedCount()));
    monsterSystem.update(dt, pList, fireSystem, (targetPlayer, dmg, monster) => {
      targetPlayer.hp = Math.max(0, targetPlayer.hp - dmg);
      if (targetPlayer.hp <= 0) targetPlayer.downedTimer = 30.0;
      pushEvent('player_hit', {
        playerId: targetPlayer.id,
        damage: dmg,
        hp: Math.round(targetPlayer.hp),
        downedTimer: Math.round(targetPlayer.downedTimer),
        by: monster.type
      });
    });
  }

  function buildWorldState(includeEvents = true) {
    const fireSnap = fireSystem.getSnapshot();
    const monSnap = monsterSystem.getSnapshot();
    const events = includeEvents ? eventQueue.splice(0, eventQueue.length) : [];
    return {
      type: 'world_state',
      code,
      hostId,
      day,
      dayTime: Math.round(dayTime),
      cityDanger: fireSnap.cityDanger,
      swarmSize: monSnap.swarmSize,
      fires: fireSnap.fires,
      monsters: monSnap.monsters,
      players: Array.from(players.values()).map(p => ({
        id: p.id,
        name: p.name,
        role: p.role,
        color: p.color,
        X: q2(p.X),
        Y: q2(p.Y),
        y: q2(p.y),
        yaw: q2(p.yaw),
        pitch: q2(p.pitch),
        hp: Math.round(p.hp),
        downedTimer: Math.round(p.downedTimer),
        anim: p.anim,
        firing: p.firing,
        entered: p.entered,
        connected: p.connected
      })),
      events
    };
  }

  /**
   * Fixed-timestep accumulator pump (called at ~15ms by server/src/index.js).
   */
  function pump() {
    const nowMs = performance.now();
    const frameSec = Math.min(0.25, Math.max(0, (nowMs - lastPumpMs) / 1000));
    lastPumpMs = nowMs;

    if (!started || getConnectedCount() === 0) return null;

    accumulatorSec += frameSec;
    let steps = 0;
    while (accumulatorSec >= FIXED_DT && steps < MAX_CATCHUP_STEPS) {
      stepFixed(FIXED_DT);
      accumulatorSec -= FIXED_DT;
      steps++;
    }
    if (steps === MAX_CATCHUP_STEPS && accumulatorSec >= FIXED_DT) {
      console.warn(`[SIM] Room ${code} hit catch-up cap (${MAX_CATCHUP_STEPS}); dropping ${(accumulatorSec * 1000).toFixed(1)}ms lag`);
      accumulatorSec = 0;
    }

    snapAccSec += frameSec;
    if (snapAccSec >= SNAP_INTERVAL_SEC) {
      snapAccSec %= SNAP_INTERVAL_SEC;
      return buildWorldState(true);
    }
    return null;
  }

  function startNow() {
    started = true;
    lastPumpMs = performance.now();
    accumulatorSec = 0;
    snapAccSec = SNAP_INTERVAL_SEC;
    if (fireSystem.fires.size === 0) fireSystem.spawnRandomFire();
    const list = Array.from(players.values());
    const count = list.length;
    list.forEach((p, idx) => {
      if (spawnMode === 'group') {
        const sp = computeGroupSpawnPos(groupSpawn || p.spawn || defaultSpawn, idx, count);
        p.X = sp.X;
        p.Y = sp.Y;
        p.spawn = sp;
      } else {
        const sp = p.spawn || defaultSpawn;
        p.X = Math.max(playable.minX, Math.min(playable.maxX, sp.X));
        p.Y = Math.max(playable.minY, Math.min(playable.maxY, sp.Y));
      }
      p.entered = true;
    });
  }

  function getSpawnForPlayer(id) {
    const p = players.get(id);
    if (!p) return { ...(groupSpawn || defaultSpawn) };
    return { X: q2(p.X), Y: q2(p.Y), label: p.spawn?.label || 'Valley', onTower: Boolean(p.spawn?.onTower) };
  }

  return {
    code,
    get hostId() { return hostId; },
    get spawnMode() { return spawnMode; },
    set spawnMode(v) { spawnMode = v; },
    get groupSpawn() { return groupSpawn; },
    set groupSpawn(v) { groupSpawn = v; },
    get started() { return started; },
    set started(v) { started = v; },
    players,
    fireSystem,
    monsterSystem,
    addOrReconnectPlayer,
    updatePlayerProfile,
    getSpawnForPlayer,
    disconnectPlayer,
    removePlayer,
    hasReconnectSlot,
    getConnectedCount,
    gcDisconnected,
    sanitizePose,
    handleFireShot,
    broadcast,
    pushEvent,
    startNow,
    buildWorldState,
    pump,
    getSummary(lanUrl = '') {
      return {
        code,
        hostId,
        spawnMode,
        started,
        playerCount: getConnectedCount(),
        maxPlayers: MAX_PLAYERS,
        players: Array.from(players.values()).map(p => ({
          id: p.id,
          name: p.name,
          role: p.role,
          color: p.color,
          ready: Boolean(p.ready),
          connected: p.connected,
          entered: Boolean(p.entered),
          isHost: p.id === hostId
        })),
        lanUrl
      };
    }
  };
}
