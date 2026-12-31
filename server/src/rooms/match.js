import { createFireSystem } from '../systems/fire.js';
import { createMonsterSystem } from '../systems/monsters.js';

/**
 * Authoritative match room holding synchronized players, monsters, fires, and day state.
 */
export function createMatchRoom({ code, hostId, spawnMode = 'group', groupSpawn = null, mapData }) {
  const players = new Map();
  const fireSystem = createFireSystem(mapData);
  const monsterSystem = createMonsterSystem();

  let day = 1;
  let dayTime = 0;
  let started = false;
  let lastTick = Date.now();
  const eventQueue = [];

  const defaultSpawn = groupSpawn || { X: 642, Y: 405, label: 'Pine Overlook Trail' };

  function addPlayer(client, profile) {
    const p = {
      id: client.id,
      name: profile.name || `Warden ${players.size + 1}`,
      role: profile.role || 'Ranger',
      color: profile.color || '#D64541',
      X: profile.spawn?.X ?? defaultSpawn.X,
      Y: profile.spawn?.Y ?? defaultSpawn.Y,
      y: 0,
      yaw: 0,
      pitch: 0,
      hp: 100,
      maxHp: 100,
      downedTimer: 0,
      anim: 'Idle',
      firing: false,
      noise: 0,
      entered: false,
      spawn: profile.spawn || { ...defaultSpawn },
      ip: client.ip || 'local'
    };
    players.set(client.id, p);
    return p;
  }

  function removePlayer(id) {
    players.delete(id);
  }

  function broadcast(sendFn, msg) {
    for (const p of players.values()) sendFn(p.id, msg);
  }

  function pushEvent(type, payload) {
    eventQueue.push({ type, ...payload });
  }

  function step() {
    const now = Date.now();
    const dt = Math.min(0.1, (now - lastTick) / 1000);
    lastTick = now;
    if (!started) return null;

    dayTime += dt;
    if (dayTime >= 240) {
      dayTime = 0;
      day++;
      pushEvent('toast', { text: `Day ${day} begins — watch the ridgelines for smoke.` });
    }

    const pList = Array.from(players.values());
    for (const p of pList) {
      if (p.noise > 0) p.noise = Math.max(0, p.noise - dt * 0.45);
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

    fireSystem.update(dt, pList.length);
    monsterSystem.update(dt, pList, fireSystem, (targetPlayer, dmg, monster) => {
      targetPlayer.hp = Math.max(0, targetPlayer.hp - dmg);
      if (targetPlayer.hp <= 0) targetPlayer.downedTimer = 30.0;
      pushEvent('player_hit', {
        playerId: targetPlayer.id,
        damage: dmg,
        hp: targetPlayer.hp,
        by: monster.type
      });
    });

    const fireSnap = fireSystem.getSnapshot();
    const monSnap = monsterSystem.getSnapshot();
    const events = eventQueue.splice(0, eventQueue.length);

    return {
      type: 'world_state',
      code,
      day,
      dayTime: Math.round(dayTime),
      cityDanger: fireSnap.cityDanger,
      swarmSize: monSnap.swarmSize,
      fires: fireSnap.fires,
      monsters: monSnap.monsters,
      players: pList.map(p => ({
        id: p.id,
        name: p.name,
        role: p.role,
        color: p.color,
        X: p.X,
        Y: p.Y,
        y: p.y,
        yaw: p.yaw,
        pitch: p.pitch,
        hp: p.hp,
        anim: p.anim,
        firing: p.firing,
        entered: p.entered
      })),
      events
    };
  }

  return {
    code,
    get hostId() { return hostId; },
    set hostId(v) { hostId = v; },
    get spawnMode() { return spawnMode; },
    set spawnMode(v) { spawnMode = v; },
    get groupSpawn() { return groupSpawn; },
    set groupSpawn(v) { groupSpawn = v; },
    get started() { return started; },
    set started(v) { started = v; },
    players,
    fireSystem,
    monsterSystem,
    addPlayer,
    removePlayer,
    broadcast,
    pushEvent,
    step,
    getSummary(lanUrl = '') {
      return {
        code,
        spawnMode,
        started,
        playerCount: players.size,
        players: Array.from(players.values()).map(p => ({ name: p.name, role: p.role, color: p.color })),
        lanUrl
      };
    }
  };
}
