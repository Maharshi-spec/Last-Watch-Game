import { createFireSystem } from '../../../server/src/systems/fire.js';
import { createMonsterSystem } from '../../../server/src/systems/monsters.js';

/**
 * Unified Network + Local Solo Simulation Client.
 * Connects to the Node WebSocket server when available for World Code & Same-WiFi multiplayer,
 * and seamlessly falls back to local solo simulation when opened statically without a server.
 */
export function createGameConnection(mapData, callbacks = {}) {
  let ws = null;
  let connected = false;
  let playerId = 'local_1';
  let roomCode = 'SOLO';
  let isHost = true;
  let spawnMode = 'group';
  let groupSpawn = { X: 642, Y: 405, label: 'Pine Overlook Trail' };

  // Local solo fallback simulation
  const soloFire = createFireSystem(mapData);
  const soloMonster = createMonsterSystem();
  let soloStarted = false;
  let soloDay = 1;
  let soloDayTime = 0;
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
    noise: 0,
    entered: false
  };

  function connect() {
    if (typeof WebSocket === 'undefined' || location.protocol === 'file:') return;
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    try {
      ws = new WebSocket(`${proto}//${location.host}`);
    } catch {
      return;
    }

    ws.addEventListener('open', () => {
      connected = true;
      if (callbacks.onConnectionChange) callbacks.onConnectionChange(true);
    });

    ws.addEventListener('close', () => {
      connected = false;
      if (callbacks.onConnectionChange) callbacks.onConnectionChange(false);
    });

    ws.addEventListener('error', () => {
      connected = false;
    });

    ws.addEventListener('message', ev => {
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }

      switch (msg.type) {
        case 'welcome':
          playerId = msg.playerId;
          if (callbacks.onLanList) callbacks.onLanList(msg);
          break;
        case 'lan_rooms':
          if (callbacks.onLanList) callbacks.onLanList(msg);
          break;
        case 'room_joined':
          roomCode = msg.code;
          playerId = msg.playerId;
          isHost = msg.isHost;
          spawnMode = msg.spawnMode;
          groupSpawn = msg.groupSpawn || groupSpawn;
          if (callbacks.onRoomJoined) callbacks.onRoomJoined(msg);
          break;
        case 'room_update':
          if (msg.spawnMode) spawnMode = msg.spawnMode;
          if (msg.groupSpawn) groupSpawn = msg.groupSpawn;
          if (callbacks.onRoomUpdate) callbacks.onRoomUpdate(msg);
          break;
        case 'room_error':
          if (callbacks.onError) callbacks.onError(msg.error);
          break;
        case 'match_started':
          if (callbacks.onMatchStarted) callbacks.onMatchStarted(msg);
          break;
        case 'world_state':
          if (callbacks.onWorldState) callbacks.onWorldState(msg);
          break;
      }
    });
  }

  function send(obj) {
    if (connected && ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(obj));
      return true;
    }
    return false;
  }

  function refreshLanRooms() {
    if (!send({ type: 'list_lan' })) {
      if (callbacks.onLanList) {
        callbacks.onLanList({ lanUrl: location.href, localIps: [], rooms: [] });
      }
    }
  }

  function createRoom(profile, mode = 'group', spawn = null) {
    spawnMode = mode;
    if (spawn) groupSpawn = spawn;
    if (!send({ type: 'create_room', profile, spawnMode: mode, groupSpawn })) {
      roomCode = 'SOLO';
      isHost = true;
      Object.assign(soloPlayer, profile, {
        X: (spawn || groupSpawn).X,
        Y: (spawn || groupSpawn).Y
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
    if (!send({ type: 'join_room', code, profile })) {
      if (callbacks.onError) callbacks.onError('Start the Node server (`npm start`) to join across PCs / WiFi.');
    }
  }

  function setSpawn(mode, spawn) {
    if (mode) spawnMode = mode;
    if (mode === 'group' && spawn) groupSpawn = spawn;
    if (!send({ type: 'set_spawn', spawnMode, groupSpawn, spawn })) {
      if (spawn) {
        soloPlayer.X = spawn.X;
        soloPlayer.Y = spawn.Y;
      }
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

  function fireShot({ hitMonsterId = null, damage = 20, isFinale = false } = {}) {
    if (!send({ type: 'fire_shot', hitMonsterId, damage, isFinale })) {
      soloPlayer.noise = Math.min(1.5, soloPlayer.noise + 0.6);
      if (hitMonsterId) {
        const res = soloMonster.damageMonster(hitMonsterId, damage, isFinale);
        if (res && callbacks.onWorldEvent) callbacks.onWorldEvent({ type: 'monster_hit', ...res });
      }
    }
  }

  function sprayWater(X, Y, radius = 9.0, power = 0.45) {
    if (!send({ type: 'spray_water', X, Y, radius, power })) {
      const fRes = soloFire.sprayWater(X, Y, radius, power);
      const dulled = soloMonster.sprayWater(X, Y, radius);
      if (fRes.extinguished > 0 && callbacks.onWorldEvent) {
        callbacks.onWorldEvent({ type: 'toast', text: 'Fire extinguished!' });
      }
      if (dulled > 0 && callbacks.onWorldEvent) {
        callbacks.onWorldEvent({ type: 'toast', text: 'Ember glow dulled for 5s — shoot now!' });
      }
    }
  }

  function throwFlare(X, Y, y = 12, radius = 26.0) {
    if (!send({ type: 'throw_flare', X, Y, y, radius })) {
      const recoiled = soloMonster.triggerFlare(X, Y, radius);
      if (callbacks.onWorldEvent) callbacks.onWorldEvent({ type: 'flare_fx', X, Y, y });
      if (recoiled > 0 && callbacks.onWorldEvent) {
        callbacks.onWorldEvent({ type: 'toast', text: 'Flare drove the Ash King back for 20s!' });
      }
    }
  }

  function spawnTestMonsters(X, Y, yaw = 0) {
    if (!send({ type: 'spawn_test_monsters', X, Y, yaw })) {
      soloStarted = true;
      soloMonster.spawnTestTrio(X, Y, yaw);
      if (callbacks.onWorldEvent) {
        callbacks.onWorldEvent({ type: 'toast', text: 'Spawned Skitter (0.9m), Ember (2.2m) & Ash King (9m) nearby!' });
      }
    }
  }

  function spawnTestFire(X, Y) {
    if (!send({ type: 'spawn_fire', X, Y })) {
      soloStarted = true;
      soloFire.spawnFire(X, Y, 0.55);
      if (callbacks.onWorldEvent) {
        callbacks.onWorldEvent({ type: 'toast', text: 'Forest fire ignited nearby!' });
      }
    }
  }

  function updateSolo(dt) {
    if (connected || !soloStarted) return;
    soloDayTime += dt;
    if (soloDayTime >= 240) {
      soloDayTime = 0;
      soloDay++;
    }
    if (soloPlayer.noise > 0) soloPlayer.noise = Math.max(0, soloPlayer.noise - dt * 0.45);
    soloFire.update(dt, 1);
    soloMonster.update(dt, [soloPlayer], soloFire, (tp, dmg, mon) => {
      tp.hp = Math.max(0, tp.hp - dmg);
      if (tp.hp <= 0) tp.hp = 100;
      if (callbacks.onWorldEvent) {
        callbacks.onWorldEvent({ type: 'player_hit', playerId: tp.id, damage: dmg, hp: tp.hp, by: mon.type });
      }
    });

    if (callbacks.onWorldState) {
      const fSnap = soloFire.getSnapshot();
      const mSnap = soloMonster.getSnapshot();
      callbacks.onWorldState({
        type: 'world_state',
        code: 'SOLO',
        day: soloDay,
        dayTime: Math.round(soloDayTime),
        cityDanger: fSnap.cityDanger,
        swarmSize: mSnap.swarmSize,
        fires: fSnap.fires,
        monsters: mSnap.monsters,
        players: [soloPlayer],
        events: []
      });
    }
  }

  connect();

  return {
    get isConnected() { return connected; },
    get playerId() { return playerId; },
    get roomCode() { return roomCode; },
    get isHost() { return isHost; },
    get spawnMode() { return spawnMode; },
    get groupSpawn() { return groupSpawn; },
    refreshLanRooms,
    createRoom,
    joinRoom,
    setSpawn,
    startMatch,
    sendPlayerState,
    fireShot,
    sprayWater,
    throwFlare,
    spawnTestMonsters,
    spawnTestFire,
    updateSolo
  };
}
