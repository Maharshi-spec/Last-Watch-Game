import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLobbyManager } from './rooms/lobby.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');
const PORT = Number(process.env.PORT || 3000);

const mapData = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'shared/map.json'), 'utf8'));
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

function encodeWsFrame(str) {
  const payload = Buffer.from(str, 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x81;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function sendTo(clientId, obj) {
  const c = clients.get(clientId);
  if (!c || c.socket.destroyed) return;
  try {
    c.socket.write(encodeWsFrame(JSON.stringify(obj)));
  } catch {
    // Ignore closed socket
  }
}

function decodeWsFrames(client) {
  const buf = client.buffer;
  let offset = 0;
  const messages = [];

  while (offset + 2 <= buf.length) {
    const b0 = buf[offset];
    const b1 = buf[offset + 1];
    const opcode = b0 & 0x0f;
    const masked = (b1 & 0x80) !== 0;
    let payloadLen = b1 & 0x7f;
    let headerLen = 2;

    if (payloadLen === 126) {
      if (offset + 4 > buf.length) break;
      payloadLen = buf.readUInt16BE(offset + 2);
      headerLen = 4;
    } else if (payloadLen === 127) {
      if (offset + 10 > buf.length) break;
      payloadLen = Number(buf.readBigUInt64BE(offset + 2));
      headerLen = 10;
    }

    const maskLen = masked ? 4 : 0;
    if (offset + headerLen + maskLen + payloadLen > buf.length) break;

    const payloadStart = offset + headerLen + maskLen;
    const data = Buffer.allocUnsafe(payloadLen);
    if (masked) {
      const mask = buf.subarray(offset + headerLen, payloadStart);
      for (let i = 0; i < payloadLen; i++) {
        data[i] = buf[payloadStart + i] ^ mask[i % 4];
      }
    } else {
      buf.copy(data, 0, payloadStart, payloadStart + payloadLen);
    }

    offset = payloadStart + payloadLen;

    if (opcode === 0x8) {
      client.socket.end();
      break;
    } else if (opcode === 0x9) {
      const pong = Buffer.alloc(2);
      pong[0] = 0x8a;
      pong[1] = 0;
      client.socket.write(pong);
    } else if (opcode === 0x1 || opcode === 0x0) {
      messages.push(data.toString('utf8'));
    }
  }

  client.buffer = buf.subarray(offset);
  return messages;
}

function handleWsMessage(client, raw) {
  let msg;
  try {
    msg = JSON.parse(raw);
  } catch {
    return;
  }

  const room = client.roomCode ? lobby.getRoom(client.roomCode) : null;

  switch (msg.type) {
    case 'list_lan':
      sendTo(client.id, { type: 'lan_rooms', ...lobby.getLanListing() });
      break;

    case 'create_room': {
      if (room) room.removePlayer(client.id);
      const created = lobby.createRoom({
        hostId: client.id,
        spawnMode: msg.spawnMode || 'group',
        groupSpawn: msg.groupSpawn || null
      });
      client.roomCode = created.code;
      created.addPlayer(client, msg.profile || {});
      sendTo(client.id, {
        type: 'room_joined',
        code: created.code,
        playerId: client.id,
        isHost: true,
        spawnMode: created.spawnMode,
        groupSpawn: created.groupSpawn,
        summary: created.getSummary(lobby.getPrimaryLanUrl())
      });
      break;
    }

    case 'join_room': {
      const target = lobby.getRoom(msg.code);
      if (!target) {
        sendTo(client.id, { type: 'room_error', error: `World code "${msg.code}" not found.` });
        return;
      }
      if (room) room.removePlayer(client.id);
      client.roomCode = target.code;
      target.addPlayer(client, msg.profile || {});
      sendTo(client.id, {
        type: 'room_joined',
        code: target.code,
        playerId: client.id,
        isHost: target.hostId === client.id,
        spawnMode: target.spawnMode,
        groupSpawn: target.groupSpawn,
        started: target.started,
        summary: target.getSummary(lobby.getPrimaryLanUrl())
      });
      target.broadcast(sendTo, {
        type: 'room_update',
        summary: target.getSummary(lobby.getPrimaryLanUrl())
      });
      break;
    }

    case 'set_spawn': {
      if (!room) return;
      if (msg.spawnMode && room.hostId === client.id) room.spawnMode = msg.spawnMode;
      if (msg.groupSpawn && room.hostId === client.id) room.groupSpawn = msg.groupSpawn;
      const p = room.players.get(client.id);
      if (p && msg.spawn) p.spawn = msg.spawn;
      if (room.spawnMode === 'group' && room.groupSpawn) {
        for (const member of room.players.values()) member.spawn = { ...room.groupSpawn };
      }
      room.broadcast(sendTo, {
        type: 'room_update',
        spawnMode: room.spawnMode,
        groupSpawn: room.groupSpawn,
        summary: room.getSummary(lobby.getPrimaryLanUrl())
      });
      break;
    }

    case 'start_match': {
      if (!room) return;
      room.started = true;
      if (room.fireSystem.fires.size === 0) room.fireSystem.spawnRandomFire();
      for (const p of room.players.values()) {
        const sp = room.spawnMode === 'group' && room.groupSpawn ? room.groupSpawn : p.spawn;
        p.X = sp.X;
        p.Y = sp.Y;
        p.entered = true;
      }
      room.broadcast(sendTo, {
        type: 'match_started',
        code: room.code,
        spawnMode: room.spawnMode,
        groupSpawn: room.groupSpawn
      });
      break;
    }

    case 'player_state': {
      if (!room) return;
      const p = room.players.get(client.id);
      if (!p) return;
      p.X = msg.X;
      p.Y = msg.Y;
      p.y = msg.y;
      p.yaw = msg.yaw;
      p.pitch = msg.pitch;
      p.anim = msg.anim || 'Idle';
      p.firing = Boolean(msg.firing);
      p.entered = true;
      break;
    }

    case 'fire_shot': {
      if (!room) return;
      const p = room.players.get(client.id);
      if (p) p.noise = Math.min(1.5, p.noise + 0.6);
      if (msg.hitMonsterId) {
        const res = room.monsterSystem.damageMonster(msg.hitMonsterId, msg.damage ?? 20, Boolean(msg.isFinale));
        if (res) {
          room.pushEvent('monster_hit', { ...res, byPlayer: client.id });
        }
      }
      break;
    }

    case 'spray_water': {
      if (!room) return;
      const fRes = room.fireSystem.sprayWater(msg.X, msg.Y, msg.radius ?? 9.0, msg.power ?? 0.45);
      const dulled = room.monsterSystem.sprayWater(msg.X, msg.Y, msg.radius ?? 9.0);
      if (fRes.extinguished > 0) room.pushEvent('toast', { text: 'Fire extinguished!' });
      if (dulled > 0) room.pushEvent('toast', { text: 'Ember glow dulled for 5s — shoot now!' });
      break;
    }

    case 'throw_flare': {
      if (!room) return;
      const recoiled = room.monsterSystem.triggerFlare(msg.X, msg.Y, msg.radius ?? 26.0);
      room.pushEvent('flare_fx', { X: msg.X, Y: msg.Y, y: msg.y || 12 });
      if (recoiled > 0) room.pushEvent('toast', { text: 'Flare drove the Ash King back for 20s!' });
      break;
    }

    case 'spawn_test_monsters': {
      if (!room) return;
      room.started = true;
      room.monsterSystem.spawnTestTrio(msg.X, msg.Y, msg.yaw || 0);
      room.pushEvent('toast', { text: 'Spawned Skitter (0.9m), Ember (2.2m) & Ash King (9m) nearby!' });
      break;
    }

    case 'spawn_fire': {
      if (!room) return;
      room.started = true;
      room.fireSystem.spawnFire(msg.X, msg.Y, 0.55);
      room.pushEvent('toast', { text: 'Forest fire ignited nearby!' });
      break;
    }
  }
}

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);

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

  const relPath = urlPath.replace(/^\/+/, '');
  const fullPath = path.resolve(ROOT_DIR, relPath);
  if (!fullPath.startsWith(ROOT_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(fullPath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(fullPath).pipe(res);
  });
});

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key) {
    socket.destroy();
    return;
  }
  const accept = crypto
    .createHash('sha1')
    .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
    .digest('base64');

  socket.write([
    'HTTP/1.1 101 Switching Protocols',
    'Upgrade: websocket',
    'Connection: Upgrade',
    `Sec-WebSocket-Accept: ${accept}`,
    '\r\n'
  ].join('\r\n'));

  const id = `p_${nextClientId++}`;
  const ip = req.socket.remoteAddress || 'local';
  const client = { id, socket, ip, roomCode: null, buffer: Buffer.alloc(0) };
  clients.set(id, client);

  sendTo(id, { type: 'welcome', playerId: id, ...lobby.getLanListing() });

  socket.on('data', chunk => {
    client.buffer = Buffer.concat([client.buffer, chunk]);
    for (const raw of decodeWsFrames(client)) {
      handleWsMessage(client, raw);
    }
  });

  const cleanup = () => {
    if (client.roomCode) {
      const r = lobby.getRoom(client.roomCode);
      if (r) {
        r.removePlayer(id);
        r.broadcast(sendTo, { type: 'room_update', summary: r.getSummary(lobby.getPrimaryLanUrl()) });
      }
      lobby.removeEmptyRooms();
    }
    clients.delete(id);
  };
  socket.on('close', cleanup);
  socket.on('error', cleanup);
});

setInterval(() => {
  for (const room of lobby.rooms.values()) {
    const snap = room.step();
    if (snap) room.broadcast(sendTo, snap);
  }
}, 50);

setInterval(() => lobby.broadcastLanPresence(), 2500);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Last Watch server running at ${lobby.getPrimaryLanUrl()} (also http://localhost:${PORT})`);
});
