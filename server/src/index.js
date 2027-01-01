import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { createLobbyManager } from './rooms/lobby.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');
const CLIENT_DIR = path.resolve(ROOT_DIR, 'client');
const SHARED_DIR = path.resolve(ROOT_DIR, 'shared');
const PORT = Number(process.env.PORT || 3000);
const MAX_PAYLOAD_BYTES = 16384;

const mapData = JSON.parse(fs.readFileSync(path.join(SHARED_DIR, 'map.json'), 'utf8'));
const lobby = createLobbyManager(mapData, PORT);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

const clients = new Map();
let nextClientId = 1;

function sendTo(clientId, obj) {
  const c = clients.get(clientId);
  if (!c || c.ws.readyState !== WebSocket.OPEN) return;
  try {
    c.ws.send(JSON.stringify(obj));
  } catch (err) {
    console.warn(`[NET] Failed sending to ${clientId}:`, err.message);
  }
}

function allowMessageRate(client) {
  const now = Date.now();
  const elapsed = (now - client.lastRateMs) / 1000;
  client.lastRateMs = now;
  client.rateTokens = Math.min(90, client.rateTokens + elapsed * 60);
  if (client.rateTokens < 1) return false;
  client.rateTokens -= 1;
  return true;
}

function handleWsMessage(client, rawText) {
  if (!allowMessageRate(client)) {
    console.warn(`[NET] Rate limit hit for ${client.id}`);
    return;
  }
  if (rawText.length > MAX_PAYLOAD_BYTES) {
    console.warn(`[NET] Dropped oversized payload (${rawText.length}B) from ${client.id}`);
    return;
  }

  let msg;
  try {
    msg = JSON.parse(rawText);
  } catch (err) {
    console.warn(`[NET] Invalid JSON from ${client.id}:`, err.message);
    return;
  }
  if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') {
    console.warn(`[NET] Rejected malformed message from ${client.id}`);
    return;
  }

  const room = client.roomCode ? lobby.getRoom(client.roomCode) : null;

  switch (msg.type) {
    case 'hello': {
      // Attempt sessionToken reconnect within 60s grace window
      if (typeof msg.sessionToken === 'string' && msg.sessionToken.length >= 12 && msg.sessionToken.length <= 64) {
        const prevRoom = lobby.lookupRoomByToken(msg.sessionToken);
        if (prevRoom && prevRoom.hasReconnectSlot(msg.sessionToken)) {
          client.sessionToken = msg.sessionToken;
          client.roomCode = prevRoom.code;
          prevRoom.addOrReconnectPlayer(client, {});
          lobby.registerToken(client.sessionToken, prevRoom.code);
          sendTo(client.id, {
            type: 'welcome',
            playerId: client.id,
            sessionToken: client.sessionToken,
            reconnectedRoom: prevRoom.code,
            isHost: prevRoom.hostId === client.id,
            ...lobby.getLanListing()
          });
          prevRoom.broadcast(sendTo, {
            type: 'room_update',
            spawnMode: prevRoom.spawnMode,
            groupSpawn: prevRoom.groupSpawn,
            hostId: prevRoom.hostId,
            summary: prevRoom.getSummary(lobby.getPrimaryLanUrl())
          });
          if (prevRoom.started) {
            const p = prevRoom.players.get(client.id);
            sendTo(client.id, {
              type: 'match_started',
              code: prevRoom.code,
              spawnMode: prevRoom.spawnMode,
              groupSpawn: prevRoom.groupSpawn,
              playerSpawn: prevRoom.getSpawnForPlayer(client.id),
              profile: p ? { name: p.name, role: p.role, color: p.color } : undefined,
              reconnected: true
            });
            sendTo(client.id, prevRoom.buildWorldState(false));
          }
          return;
        }
      }
      sendTo(client.id, {
        type: 'welcome',
        playerId: client.id,
        sessionToken: client.sessionToken,
        ...lobby.getLanListing()
      });
      break;
    }

    case 'list_lan':
      sendTo(client.id, { type: 'lan_rooms', ...lobby.getLanListing() });
      break;

    case 'ping':
      sendTo(client.id, { type: 'pong', clientTs: Number(msg.clientTs) || 0, serverTs: Date.now() });
      break;

    case 'create_room': {
      if (room) {
        room.removePlayer(client.id);
        room.broadcast(sendTo, { type: 'room_update', hostId: room.hostId, summary: room.getSummary(lobby.getPrimaryLanUrl()) });
      }
      const created = lobby.createRoom({
        hostId: client.id,
        spawnMode: msg.spawnMode === 'individual' ? 'individual' : 'group',
        groupSpawn: msg.groupSpawn || null
      });
      client.roomCode = created.code;
      created.addOrReconnectPlayer(client, msg.profile || {});
      lobby.registerToken(client.sessionToken, created.code);
      sendTo(client.id, {
        type: 'room_joined',
        code: created.code,
        playerId: client.id,
        sessionToken: client.sessionToken,
        isHost: true,
        spawnMode: created.spawnMode,
        groupSpawn: created.groupSpawn,
        summary: created.getSummary(lobby.getPrimaryLanUrl())
      });
      break;
    }

    case 'join_room': {
      const target = lobby.getRoom(msg.code);
      const tokenToTry = (typeof msg.sessionToken === 'string' && msg.sessionToken) || client.sessionToken;
      const check = lobby.canJoinRoom(target, tokenToTry);
      if (!check.ok) {
        console.warn(`[AUTH] Join denied for ${client.id}: ${check.error}`);
        sendTo(client.id, { type: 'room_error', error: check.error });
        return;
      }
      if (room && room !== target) {
        room.removePlayer(client.id);
        room.broadcast(sendTo, { type: 'room_update', hostId: room.hostId, summary: room.getSummary(lobby.getPrimaryLanUrl()) });
      }
      if (check.reconnect) client.sessionToken = tokenToTry;
      client.roomCode = target.code;
      const { reconnected } = target.addOrReconnectPlayer(client, msg.profile || {});
      lobby.registerToken(client.sessionToken, target.code);

      sendTo(client.id, {
        type: 'room_joined',
        code: target.code,
        playerId: client.id,
        sessionToken: client.sessionToken,
        isHost: target.hostId === client.id,
        spawnMode: target.spawnMode,
        groupSpawn: target.groupSpawn,
        started: target.started,
        reconnected,
        summary: target.getSummary(lobby.getPrimaryLanUrl())
      });
      target.broadcast(sendTo, {
        type: 'room_update',
        hostId: target.hostId,
        spawnMode: target.spawnMode,
        groupSpawn: target.groupSpawn,
        summary: target.getSummary(lobby.getPrimaryLanUrl())
      });
      if (target.started) {
        const joinedPlayer = target.players.get(client.id);
        sendTo(client.id, {
          type: 'match_started',
          code: target.code,
          spawnMode: target.spawnMode,
          groupSpawn: target.groupSpawn,
          playerSpawn: target.getSpawnForPlayer(client.id),
          profile: joinedPlayer ? { name: joinedPlayer.name, role: joinedPlayer.role, color: joinedPlayer.color } : undefined,
          lateJoin: !reconnected,
          reconnected
        });
        target.broadcast(sendTo, target.buildWorldState(false));
      }
      break;
    }

    case 'set_role':
    case 'update_profile': {
      if (!room) return;
      const res = room.updatePlayerProfile(client.id, {
        role: msg.role,
        name: msg.name ?? msg.callsign,
        ready: msg.ready
      });
      if (!res.ok) {
        console.warn(`[AUTH] Rejected ${msg.type} from ${client.id} in ${room.code}: ${res.error}`);
        sendTo(client.id, { type: 'room_error', error: res.error });
        return;
      }
      room.broadcast(sendTo, {
        type: 'room_update',
        hostId: room.hostId,
        spawnMode: room.spawnMode,
        groupSpawn: room.groupSpawn,
        summary: room.getSummary(lobby.getPrimaryLanUrl())
      });
      if (room.started) {
        room.broadcast(sendTo, room.buildWorldState(false));
      }
      break;
    }

    case 'set_spawn': {
      if (!room) return;
      const wantsModeChange = typeof msg.spawnMode === 'string' && msg.spawnMode !== room.spawnMode;
      const wantsGroupChange = Boolean(msg.groupSpawn) && room.spawnMode === 'group';
      if ((wantsModeChange || wantsGroupChange) && room.hostId !== client.id) {
        console.warn(`[AUTH] Non-host ${client.id} denied set_spawn mode/group change in ${room.code}`);
        sendTo(client.id, { type: 'room_error', error: 'Only the host can change group spawn settings.' });
        return;
      }
      if (wantsModeChange && room.hostId === client.id) {
        room.spawnMode = msg.spawnMode === 'individual' ? 'individual' : 'group';
      }
      if (msg.groupSpawn && room.hostId === client.id && Number.isFinite(msg.groupSpawn.X) && Number.isFinite(msg.groupSpawn.Y)) {
        room.groupSpawn = { ...msg.groupSpawn };
      }
      const p = room.players.get(client.id);
      if (p && msg.spawn && Number.isFinite(msg.spawn.X) && Number.isFinite(msg.spawn.Y)) {
        if (room.spawnMode === 'individual' || room.hostId === client.id) {
          p.spawn = { ...msg.spawn };
        }
      }
      if (room.spawnMode === 'group' && room.groupSpawn) {
        for (const member of room.players.values()) member.spawn = { ...room.groupSpawn };
      }
      room.broadcast(sendTo, {
        type: 'room_update',
        hostId: room.hostId,
        spawnMode: room.spawnMode,
        groupSpawn: room.groupSpawn,
        summary: room.getSummary(lobby.getPrimaryLanUrl())
      });
      break;
    }

    case 'start_match': {
      if (!room) return;
      if (room.hostId !== client.id) {
        console.warn(`[AUTH] Non-host ${client.id} denied start_match in ${room.code}`);
        sendTo(client.id, { type: 'room_error', error: 'Only the host can start the match.' });
        return;
      }
      room.startNow();
      for (const member of room.players.values()) {
        if (!member.connected) continue;
        sendTo(member.id, {
          type: 'match_started',
          code: room.code,
          spawnMode: room.spawnMode,
          groupSpawn: room.groupSpawn,
          playerSpawn: room.getSpawnForPlayer(member.id),
          profile: { name: member.name, role: member.role, color: member.color }
        });
      }
      room.broadcast(sendTo, room.buildWorldState(false));
      break;
    }

    case 'leave_room': {
      if (!room) {
        sendTo(client.id, { type: 'left_room', code: 'SOLO' });
        return;
      }
      const prevCode = room.code;
      room.removePlayer(client.id);
      client.roomCode = null;
      // Rotate sessionToken so an intentional leave never auto-rejoins the old room
      client.sessionToken = crypto.randomBytes(16).toString('hex');
      room.broadcast(sendTo, {
        type: 'room_update',
        hostId: room.hostId,
        spawnMode: room.spawnMode,
        groupSpawn: room.groupSpawn,
        summary: room.getSummary(lobby.getPrimaryLanUrl())
      });
      if (room.started) {
        room.broadcast(sendTo, room.buildWorldState(false));
      }
      sendTo(client.id, { type: 'left_room', code: prevCode, sessionToken: client.sessionToken });
      console.log(`[NET] Player ${client.id} intentionally left room ${prevCode}`);
      break;
    }

    case 'player_state': {
      if (!room) return;
      const p = room.players.get(client.id);
      if (p) room.sanitizePose(p, msg);
      break;
    }

    case 'fire_shot': {
      if (!room) return;
      const p = room.players.get(client.id);
      // Server-authoritative: ignores client hitMonsterId, damage, and isFinale!
      if (p) room.handleFireShot(p, msg);
      break;
    }

    case 'spray_water': {
      if (!room) return;
      if (!Number.isFinite(msg.X) || !Number.isFinite(msg.Y)) return;
      const radius = Math.max(2, Math.min(18, Number(msg.radius) || 9.0));
      const power = Math.max(0.05, Math.min(1.0, Number(msg.power) || 0.45));
      const fRes = room.fireSystem.sprayWater(msg.X, msg.Y, radius, power);
      const dulled = room.monsterSystem.sprayWater(msg.X, msg.Y, radius);
      if (fRes.extinguished > 0) room.pushEvent('toast', { text: 'Fire extinguished!' });
      if (dulled > 0) room.pushEvent('toast', { text: 'Ember glow dulled for 5s — shoot now!' });
      break;
    }

    case 'throw_flare': {
      if (!room) return;
      if (!Number.isFinite(msg.X) || !Number.isFinite(msg.Y)) return;
      const recoiled = room.monsterSystem.triggerFlare(msg.X, msg.Y, 26.0);
      room.pushEvent('flare_fx', { X: msg.X, Y: msg.Y, y: Number(msg.y) || 12 });
      if (recoiled > 0) room.pushEvent('toast', { text: 'Flare drove the Ash King back for 20s!' });
      break;
    }

    case 'spawn_test_monsters': {
      if (!room) return;
      if (!Number.isFinite(msg.X) || !Number.isFinite(msg.Y)) return;
      room.started = true;
      room.monsterSystem.spawnTestTrio(msg.X, msg.Y, Number(msg.yaw) || 0);
      room.pushEvent('toast', { text: 'Spawned Skitter (0.9m), Ember (2.2m) & Ash King (9m) nearby!' });
      break;
    }

    case 'spawn_fire': {
      if (!room) return;
      if (!Number.isFinite(msg.X) || !Number.isFinite(msg.Y)) return;
      room.started = true;
      room.fireSystem.spawnFire(msg.X, msg.Y, 0.55);
      room.pushEvent('toast', { text: 'Forest fire ignited nearby!' });
      break;
    }
  }
}

/**
 * Strict static file allowlist: ONLY /client/ and /shared/ are served.
 * /server/, .env, package.json, and path traversal are strictly denied with 403.
 */
function resolveSafeStaticPath(urlPath) {
  let clean;
  try {
    clean = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (clean.includes('\0') || clean.includes('..')) return null;

  let baseDir = null;
  let rel = null;
  if (clean.startsWith('/client/')) {
    baseDir = CLIENT_DIR;
    rel = clean.slice('/client/'.length);
  } else if (clean.startsWith('/shared/')) {
    baseDir = SHARED_DIR;
    rel = clean.slice('/shared/'.length);
  } else {
    return null;
  }

  const fullPath = path.resolve(baseDir, rel);
  if (!fullPath.startsWith(baseDir + path.sep) && fullPath !== baseDir) return null;
  return fullPath;
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/api/lan-rooms') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(lobby.getLanListing()));
    return;
  }
  if (urlPath === '/') {
    res.writeHead(302, { Location: '/client/assets/map/viewer.html' });
    res.end();
    return;
  }
  if (urlPath === '/favicon.ico') {
    res.writeHead(204);
    res.end();
    return;
  }

  const fullPath = resolveSafeStaticPath(urlPath);
  if (!fullPath) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(fullPath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(fullPath).on('error', sErr => {
      console.warn('[NET] Static stream error:', sErr.message);
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }).pipe(res);
  });
});

// Replaced fragile raw RFC 6455 parser with real `ws` WebSocketServer
const wss = new WebSocketServer({
  server,
  maxPayload: MAX_PAYLOAD_BYTES,
  perMessageDeflate: false
});

wss.on('connection', (ws, req) => {
  const id = `p_${nextClientId++}`;
  const sessionToken = crypto.randomBytes(16).toString('hex');
  const ip = req.socket.remoteAddress || 'local';
  const client = { id, ws, ip, sessionToken, roomCode: null, rateTokens: 60, lastRateMs: Date.now() };
  clients.set(id, client);

  sendTo(id, {
    type: 'welcome',
    playerId: id,
    sessionToken,
    ...lobby.getLanListing()
  });

  ws.on('message', (data, isBinary) => {
    if (isBinary) {
      console.warn(`[NET] Ignored unexpected binary frame from ${id}`);
      return;
    }
    handleWsMessage(client, data.toString('utf8'));
  });

  ws.on('error', err => {
    console.warn(`[NET] Socket error for ${id}:`, err.message);
  });

  ws.on('close', () => {
    if (client.roomCode) {
      const r = lobby.getRoom(client.roomCode);
      if (r) {
        r.disconnectPlayer(id);
        r.broadcast(sendTo, {
          type: 'room_update',
          hostId: r.hostId,
          spawnMode: r.spawnMode,
          groupSpawn: r.groupSpawn,
          summary: r.getSummary(lobby.getPrimaryLanUrl())
        });
      }
    }
    clients.delete(id);
  });
});

// 15ms pump drives performance.now() fixed-timestep accumulator (FIXED_DT = 1/20s, cap 5 steps)
const pumpTimer = setInterval(() => {
  for (const room of lobby.rooms.values()) {
    const snap = room.pump();
    if (snap) room.broadcast(sendTo, snap);
  }
}, 15);

const gcTimer = setInterval(() => lobby.gcRooms(), 5000);
const lanTimer = setInterval(() => lobby.broadcastLanPresence(), 2500);

function shutdown() {
  console.log('[NET] Shutting down Last Watch server...');
  clearInterval(pumpTimer);
  clearInterval(gcTimer);
  clearInterval(lanTimer);
  lobby.shutdown();
  wss.close();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[NET] Last Watch server running at ${lobby.getPrimaryLanUrl()} (also http://localhost:${PORT}/client/assets/map/viewer.html)`);
});
