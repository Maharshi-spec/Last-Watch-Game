import { createFireSystem } from '../../../shared/systems/fire.js';
import { createMonsterSystem } from '../../../shared/systems/monsters.js';

const SESSION_KEY = 'last_watch_viewer_session_token';

function loadToken() {
  try { return sessionStorage.getItem(SESSION_KEY) || null; } catch { return null; }
}
function saveToken(tok) {
  try { if (tok) sessionStorage.setItem(SESSION_KEY, tok); } catch { /* storage blocked */ }
}
function clearToken() {
  try { sessionStorage.removeItem(SESSION_KEY); } catch { /* storage blocked */ }
}

/**
 * Unified Network + Local Solo Simulation Client.
 * - Imports pure sim ONLY from `shared/systems/` (zero client -> server imports!).
 * - Connects via WebSocket (`ws`) for World Code & Same-WiFi LAN multiplayer.
 * - Falls back seamlessly to Solo mode using the EXACT SAME rules (including 30s downedTimer,
 *   authoritative ray hit test, fire spread, noise alerts, and flare recoil) delivered via queueMicrotask.
 */
export function createGameConnection(mapData, callbacks = {}) {
  let ws = null;
  let connected = false;
  let playerId = 'local_1';
  let roomCode = 'SOLO';
  let hostId = 'local_1';
  let isHost = true;
  let spawnMode = 'group';
  let groupSpawn = { X: 642, Y: 405, label: 'Pine Overlook Trail' };
  let lastSummary = null;

  // Telemetry for F3 Net Debug Overlay
  let bytesIn = 0;
  let bytesOut = 0;
  let prevIn = 0;
  let prevOut = 0;
  let inKbps = 0;
  let outKbps = 0;
  let snapCount = 0;
  let snapHz = 0;
  let rttMs = 0;
  let lastPlayers = 1;
  let lastFires = 0;
  let lastMonsters = 0;
  let pingTimer = null;
  let statsTimer = null;

  // Unified Solo simulation (shares identical fire.js, monsters.js & 30s downedTimer rules)
  const soloFire = createFireSystem(mapData, { seed: 2026 });
  const soloMonster = createMonsterSystem();
  let soloStarted = false;
  let soloDay = 1;
  let soloDayTime = 0;
  let soloAcc = 0;
  let soloEventId = 1;
  const FIXED_DT = 1 / 20;
  const soloPlayer = {
    id: 'local_1',
    name: 'Warden',
    role: 'Ranger',
    color: '#D64541',
    X: 642,
    Y: 405,
    y: 0,
    yaw: 0,
    pitch: 0,
    hp: 100,
    maxHp: 100,
    downedTimer: 0,
    fireCooldown: 0,
    noise: 0,
    entered: false,
    connected: true,
    spawn: { X: 642, Y: 405, label: 'Pine Overlook Trail' }
  };

  function emitAsyncEvent(ev) {
    queueMicrotask(() => {
      if (callbacks.onWorldEvent) callbacks.onWorldEvent({ eventId: soloEventId++, ...ev });
    });
  }

  function startTelemetry() {
    stopTelemetry();
    pingTimer = setInterval(() => {
      if (connected && ws?.readyState === WebSocket.OPEN) {
        send({ type: 'ping', clientTs: performance.now() });
      }
    }, 2000);
    statsTimer = setInterval(() => {
      inKbps = Math.max(0, (bytesIn - prevIn) / 1024);
      outKbps = Math.max(0, (bytesOut - prevOut) / 1024);
      prevIn = bytesIn;
      prevOut = bytesOut;
      snapHz = snapCount;
      snapCount = 0;
    }, 1000);
  }

  function stopTelemetry() {
    if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
    if (statsTimer) { clearInterval(statsTimer); statsTimer = null; }
  }

  function connect() {
    if (typeof WebSocket === 'undefined' || typeof location === 'undefined' || location.protocol === 'file:') return;
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    try {
      ws = new WebSocket(`${proto}//${location.host}`);
    } catch (err) {
      console.warn('[NET] WebSocket unavailable, using solo mode:', err.message);
      return;
    }

    ws.addEventListener('open', () => {
      connected = true;
      startTelemetry();
      // Attempt sessionToken reconnect if tab refreshed mid-game
      const saved = loadToken();
      if (saved) send({ type: 'hello', sessionToken: saved });
      if (callbacks.onConnectionChange) callbacks.onConnectionChange(true);
    });

    ws.addEventListener('close', () => {
      connected = false;
      stopTelemetry();
      if (callbacks.onConnectionChange) callbacks.onConnectionChange(false);
    });

    ws.addEventListener('error', () => {
      connected = false;
      console.warn('[NET] WebSocket connection error');
    });

    ws.addEventListener('message', ev => {
      const raw = typeof ev.data === 'string' ? ev.data : '';
      bytesIn += raw.length;
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch (err) {
        console.warn('[NET] Bad JSON frame from server:', err.message);
        return;
      }

      switch (msg.type) {
        case 'welcome':
          playerId = msg.playerId;
          if (msg.sessionToken) saveToken(msg.sessionToken);
          if (msg.reconnectedRoom) {
            roomCode = msg.reconnectedRoom;
            isHost = Boolean(msg.isHost);
            if (callbacks.onWorldEvent) callbacks.onWorldEvent({ type: 'toast', text: `Reconnected to ${roomCode}!` });
          }
          if (callbacks.onLanList) callbacks.onLanList(msg);
          break;
        case 'lan_rooms':
          if (callbacks.onLanList) callbacks.onLanList(msg);
          break;
        case 'pong':
          rttMs = Math.max(0, Math.round(performance.now() - (Number(msg.clientTs) || 0)));
          break;
        case 'room_joined':
          roomCode = msg.code;
          playerId = msg.playerId;
          isHost = msg.isHost;
          hostId = msg.summary?.hostId || (isHost ? playerId : hostId);
          spawnMode = msg.spawnMode;
          groupSpawn = msg.groupSpawn || groupSpawn;
          lastSummary = msg.summary || lastSummary;
          if (msg.sessionToken) saveToken(msg.sessionToken);
          if (callbacks.onRoomJoined) callbacks.onRoomJoined(msg);
          break;
        case 'room_update': {
          if (msg.spawnMode) spawnMode = msg.spawnMode;
          if (msg.groupSpawn) groupSpawn = msg.groupSpawn;
          if (msg.summary) lastSummary = msg.summary;
          const prevHost = isHost;
          if (msg.hostId) {
            hostId = msg.hostId;
            isHost = (hostId === playerId);
            if (!prevHost && isHost && callbacks.onWorldEvent) {
              callbacks.onWorldEvent({ type: 'toast', text: 'You are now the room Host.' });
            }
          }
          if (callbacks.onRoomUpdate) callbacks.onRoomUpdate(msg);
          break;
        }
        case 'room_error':
          console.warn('[NET] Room error:', msg.error);
          if (callbacks.onError) callbacks.onError(msg.error);
          break;
        case 'match_started':
          if (callbacks.onMatchStarted) callbacks.onMatchStarted(msg);
          break;
        case 'left_room':
          if (msg.sessionToken) saveToken(msg.sessionToken);
          else clearToken();
          roomCode = 'SOLO';
          hostId = playerId;
          isHost = true;
          lastSummary = null;
          lastPlayers = 1;
          lastFires = 0;
          lastMonsters = 0;
          if (callbacks.onLeftRoom) callbacks.onLeftRoom(msg);
          break;
        case 'world_state':
          snapCount++;
          lastPlayers = (msg.players || []).filter(p => p.connected !== false).length;
          lastFires = (msg.fires || []).length;
          lastMonsters = (msg.monsters || []).length;
          if (msg.hostId) {
            hostId = msg.hostId;
            isHost = (hostId === playerId);
          }
          if (callbacks.onWorldState) callbacks.onWorldState(msg);
          break;
      }
    });
  }

  function send(obj) {
    if (connected && ws && ws.readyState === WebSocket.OPEN) {
      try {
        const raw = JSON.stringify(obj);
        bytesOut += raw.length;
        ws.send(raw);
        return true;
      } catch (err) {
        console.warn('[NET] Send failed:', err.message);
      }
    }
    return false;
  }

  function refreshLanRooms() {
    if (!send({ type: 'list_lan' })) {
      if (callbacks.onLanList) callbacks.onLanList({ lanUrl: location.href, localIps: [], rooms: [] });
    }
  }

  function createRoom(profile, mode = 'group', spawn = null) {
    spawnMode = mode;
    if (spawn) groupSpawn = spawn;
    if (!send({ type: 'create_room', profile, spawnMode: mode, groupSpawn })) {
      roomCode = 'SOLO';
      isHost = true;
      hostId = playerId;
      Object.assign(soloPlayer, profile, {
        X: (spawn || groupSpawn).X,
        Y: (spawn || groupSpawn).Y,
        spawn: { ...(spawn || groupSpawn) }
      });
      if (callbacks.onRoomJoined) {
        callbacks.onRoomJoined({
          code: 'SOLO',
          playerId,
          isHost: true,
          spawnMode,
          groupSpawn,
          summary: { code: 'SOLO', playerCount: 1, players: [soloPlayer] }
        });
      }
    }
  }

  function joinRoom(code, profile) {
    if (!send({ type: 'join_room', code, profile, sessionToken: loadToken() || undefined })) {
      if (callbacks.onError) callbacks.onError('Start the Node server (`npm start`) to join across PCs / WiFi.');
    }
  }

  function setSpawn(mode, spawn) {
    const modeChanged = Boolean(mode && mode !== spawnMode);
    if (modeChanged && isHost) spawnMode = mode;
    if (spawnMode === 'group' && spawn && isHost) groupSpawn = spawn;
    const payload = { type: 'set_spawn', spawn };
    if (modeChanged || (isHost && mode)) payload.spawnMode = mode;
    if (isHost && mode === 'group' && spawn) payload.groupSpawn = spawn;
    if (!send(payload)) {
      if (mode) spawnMode = mode;
      if (mode === 'group' && spawn) groupSpawn = spawn;
      if (spawn) {
        soloPlayer.X = spawn.X;
        soloPlayer.Y = spawn.Y;
        soloPlayer.spawn = { ...spawn };
      }
    }
  }

  function setRole(role, color) {
    updateProfile({ role, color });
  }

  function updateProfile(patch = {}) {
    if (!roomCode || roomCode === 'SOLO' || !connected) {
      if (patch.role) soloPlayer.role = patch.role;
      if (patch.color) soloPlayer.color = patch.color;
      if (patch.name) soloPlayer.name = String(patch.name).trim().slice(0, 18) || 'Warden';
      lastSummary = {
        code: 'SOLO',
        hostId: playerId,
        spawnMode,
        playerCount: 1,
        maxPlayers: 6,
        players: [{ id: playerId, name: soloPlayer.name, role: soloPlayer.role, color: soloPlayer.color, connected: true, isHost: true }]
      };
      if (callbacks.onRoomUpdate) callbacks.onRoomUpdate({ hostId: playerId, spawnMode, groupSpawn, summary: lastSummary });
      return;
    }
    send({ type: 'update_profile', role: patch.role, name: patch.name, ready: patch.ready });
  }

  function leaveRoom() {
    soloStarted = false;
    soloPlayer.entered = false;
    soloPlayer.hp = 100;
    soloPlayer.downedTimer = 0;
    soloPlayer.noise = 0;
    soloPlayer.fireCooldown = 0;
    soloFire.fires?.clear?.();
    soloMonster.monsters?.clear?.();
    const sent = roomCode !== 'SOLO' && send({ type: 'leave_room' });
    roomCode = 'SOLO';
    hostId = playerId;
    isHost = true;
    lastSummary = null;
    lastPlayers = 1;
    lastFires = 0;
    lastMonsters = 0;
    clearToken();
    if (!sent && callbacks.onLeftRoom) {
      callbacks.onLeftRoom({ type: 'left_room', code: 'SOLO' });
    }
  }

  function startMatch() {
    if (!send({ type: 'start_match' })) {
      soloStarted = true;
      soloPlayer.entered = true;
      if (soloFire.fires.size === 0) soloFire.spawnRandomFire();
      if (callbacks.onMatchStarted) {
        callbacks.onMatchStarted({ code: 'SOLO', spawnMode, groupSpawn });
      }
    }
  }

  function sendPlayerState(state) {
    if (!send({ type: 'player_state', ...state })) {
      Object.assign(soloPlayer, state, { entered: true });
    }
  }

  /**
   * Server-authoritative fire shot: sends aim origin + dir + weaponClass (NO hitMonsterId/damage/isFinale).
   */
  function fireShot({ origin = null, dir = null, weaponClass = 'standard' } = {}) {
    if (!send({ type: 'fire_shot', origin, dir, weaponClass })) {
      if (soloPlayer.hp <= 0 || soloPlayer.fireCooldown > 0) return;
      soloPlayer.fireCooldown = 0.16;
      soloPlayer.noise = Math.min(1.5, soloPlayer.noise + (weaponClass === 'loud' ? 0.9 : 0.45));
      if (origin && dir) {
        const res = soloMonster.resolveShotRay({
          originX: origin.X,
          originY: origin.Y,
          originHeight: origin.y,
          dirX: dir.x,
          dirY: dir.y,
          dirZ: dir.z,
          maxRange: 80,
          damage: weaponClass === 'loud' ? 28 : 20,
          isFinale: false
        });
        if (res) emitAsyncEvent({ type: 'monster_hit', ...res });
      }
    }
  }

  function sprayWater(X, Y, radius = 9.0, power = 0.45) {
    if (!send({ type: 'spray_water', X, Y, radius, power })) {
      const fRes = soloFire.sprayWater(X, Y, radius, power);
      const dulled = soloMonster.sprayWater(X, Y, radius);
      if (fRes.extinguished > 0) emitAsyncEvent({ type: 'toast', text: 'Fire extinguished!' });
      if (dulled > 0) emitAsyncEvent({ type: 'toast', text: 'Ember glow dulled for 5s — shoot now!' });
    }
  }

  function throwFlare(X, Y, y = 12, radius = 26.0) {
    if (!send({ type: 'throw_flare', X, Y, y, radius })) {
      const recoiled = soloMonster.triggerFlare(X, Y, radius);
      emitAsyncEvent({ type: 'flare_fx', X, Y, y });
      if (recoiled > 0) emitAsyncEvent({ type: 'toast', text: 'Flare drove the Ash King back for 20s!' });
    }
  }

  function spawnTestMonsters(X, Y, yaw = 0) {
    if (!send({ type: 'spawn_test_monsters', X, Y, yaw })) {
      soloStarted = true;
      soloMonster.spawnTestTrio(X, Y, yaw);
      emitAsyncEvent({ type: 'toast', text: 'Spawned Skitter (0.9m), Ember (2.2m) & Ash King (9m) nearby!' });
    }
  }

  function spawnTestFire(X, Y) {
    if (!send({ type: 'spawn_fire', X, Y })) {
      soloStarted = true;
      soloFire.spawnFire(X, Y, 0.55);
      emitAsyncEvent({ type: 'toast', text: 'Forest fire ignited nearby!' });
    }
  }

  /**
   * Unified fixed-timestep Solo update (identical rules to server match.js, incl. 30s downedTimer!).
   */
  function updateSolo(dt) {
    if (connected || !soloStarted) return;
    soloAcc += Math.min(dt, 0.1);
    while (soloAcc >= FIXED_DT) {
      soloAcc -= FIXED_DT;
      soloDayTime += FIXED_DT;
      if (soloDayTime >= 240) {
        soloDayTime = 0;
        soloDay++;
        emitAsyncEvent({ type: 'toast', text: `Day ${soloDay} begins — watch the ridgelines for smoke.` });
      }
      if (soloPlayer.noise > 0) soloPlayer.noise = Math.max(0, soloPlayer.noise - FIXED_DT * 0.45);
      if (soloPlayer.fireCooldown > 0) soloPlayer.fireCooldown = Math.max(0, soloPlayer.fireCooldown - FIXED_DT);
      if (soloPlayer.hp <= 0 && soloPlayer.downedTimer > 0) {
        soloPlayer.downedTimer = Math.max(0, soloPlayer.downedTimer - FIXED_DT);
        if (soloPlayer.downedTimer <= 0) {
          soloPlayer.hp = 100;
          soloPlayer.X = soloPlayer.spawn.X;
          soloPlayer.Y = soloPlayer.spawn.Y;
          emitAsyncEvent({ type: 'toast', text: `${soloPlayer.name} returned to post.` });
        }
      }
      soloFire.update(FIXED_DT, 1);
      soloMonster.update(FIXED_DT, [soloPlayer], soloFire, (tp, dmg, mon) => {
        tp.hp = Math.max(0, tp.hp - dmg);
        if (tp.hp <= 0) tp.downedTimer = 30.0; // Unified 30s downed window (NO instant reset!)
        emitAsyncEvent({
          type: 'player_hit',
          playerId: tp.id,
          damage: dmg,
          hp: Math.round(tp.hp),
          downedTimer: Math.round(tp.downedTimer),
          by: mon.type
        });
      });
    }

    if (callbacks.onWorldState) {
      const fSnap = soloFire.getSnapshot();
      const mSnap = soloMonster.getSnapshot();
      lastPlayers = 1;
      lastFires = fSnap.fires.length;
      lastMonsters = mSnap.monsters.length;
      snapCount++;
      callbacks.onWorldState({
        type: 'world_state',
        code: 'SOLO',
        hostId: playerId,
        day: soloDay,
        dayTime: Math.round(soloDayTime),
        cityDanger: fSnap.cityDanger,
        swarmSize: mSnap.swarmSize,
        fires: fSnap.fires,
        monsters: mSnap.monsters,
        players: [{ ...soloPlayer, hp: Math.round(soloPlayer.hp), downedTimer: Math.round(soloPlayer.downedTimer) }],
        events: []
      });
    }
  }

  function getDebugStats() {
    const mode = roomCode === 'SOLO' || !connected ? 'SOLO' : (isHost ? 'HOST' : 'CLIENT');
    return {
      mode,
      roomCode: roomCode || 'SOLO',
      players: lastPlayers,
      maxPlayers: 6,
      rttMs: mode === 'SOLO' ? 0 : rttMs,
      snapHz: mode === 'SOLO' ? Math.min(60, snapHz) : snapHz,
      inKbps: inKbps.toFixed(1),
      outKbps: outKbps.toFixed(1),
      fires: lastFires,
      monsters: lastMonsters
    };
  }

  connect();

  return {
    get isConnected() { return connected; },
    get playerId() { return playerId; },
    get roomCode() { return roomCode; },
    get isHost() { return isHost; },
    get spawnMode() { return spawnMode; },
    get groupSpawn() { return groupSpawn; },
    get roomSummary() { return lastSummary; },
    refreshLanRooms,
    createRoom,
    joinRoom,
    setSpawn,
    setRole,
    updateProfile,
    leaveRoom,
    startMatch,
    sendPlayerState,
    fireShot,
    sprayWater,
    throwFlare,
    spawnTestMonsters,
    spawnTestFire,
    updateSolo,
    getDebugStats
  };
}
