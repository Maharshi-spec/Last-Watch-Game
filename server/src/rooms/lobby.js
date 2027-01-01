import os from 'node:os';
import dgram from 'node:dgram';
import crypto from 'node:crypto';
import { createMatchRoom, MAX_PLAYERS } from './match.js';

const LAN_UDP_PORT = 41234;
const EMPTY_ROOM_TTL_MS = 120_000;

export function getLocalWifiIPs() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push({ iface: name, address: net.address });
      }
    }
  }
  return ips;
}

export function createLobbyManager(mapData, serverPort = 3000) {
  const rooms = new Map();
  const tokenToRoom = new Map(); // sessionToken -> roomCode
  const discoveredLanPeers = new Map();
  const roomEmptySince = new Map();

  function generateCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let i = 0; i < 20; i++) {
      let code = 'LW-';
      const bytes = crypto.randomBytes(4);
      for (let j = 0; j < 4; j++) code += chars[bytes[j] % chars.length];
      if (!rooms.has(code)) return code;
    }
    return `LW-${Date.now().toString(36).slice(-4).toUpperCase()}`;
  }

  function createRoom({ hostId, spawnMode = 'group', groupSpawn = null }) {
    const code = generateCode();
    const seed = crypto.randomInt(1, 0x7fffffff);
    const room = createMatchRoom({ code, hostId, spawnMode, groupSpawn, mapData, seed });
    rooms.set(code, room);
    console.log(`[NET] Room created: ${code} (host=${hostId}, seed=${seed})`);
    return room;
  }

  function getRoom(code) {
    if (typeof code !== 'string') return null;
    const clean = code.trim().toUpperCase();
    return clean ? (rooms.get(clean) || null) : null;
  }

  function canJoinRoom(room, sessionToken = null) {
    if (!room) return { ok: false, error: 'World code not found.' };
    if (sessionToken && room.hasReconnectSlot(sessionToken)) return { ok: true, reconnect: true };
    if (room.players.size >= MAX_PLAYERS) {
      return { ok: false, error: `Room ${room.code} is full (${MAX_PLAYERS}/${MAX_PLAYERS}).` };
    }
    return { ok: true, reconnect: false };
  }

  function registerToken(token, code) {
    if (token && code) tokenToRoom.set(token, code);
  }

  function lookupRoomByToken(token) {
    if (!token) return null;
    const code = tokenToRoom.get(token);
    return code ? (rooms.get(code) || null) : null;
  }

  function gcRooms(nowMs = Date.now()) {
    for (const [code, room] of rooms) {
      room.gcDisconnected(nowMs, expired => tokenToRoom.delete(expired));
      if (room.getConnectedCount() === 0 && room.players.size === 0) {
        const since = roomEmptySince.get(code) || nowMs;
        roomEmptySince.set(code, since);
        if (nowMs - since > EMPTY_ROOM_TTL_MS || !room.started) {
          rooms.delete(code);
          roomEmptySince.delete(code);
          console.log(`[NET] Removed empty room: ${code}`);
        }
      } else {
        roomEmptySince.delete(code);
      }
    }
  }

  function getPrimaryLanUrl() {
    const ips = getLocalWifiIPs();
    const ip = ips[0]?.address || '127.0.0.1';
    return `http://${ip}:${serverPort}`;
  }

  function getLanListing() {
    const url = getPrimaryLanUrl();
    const localRooms = Array.from(rooms.values()).map(r => r.getSummary(url));
    const now = Date.now();
    const remoteRooms = [];
    for (const [k, peer] of discoveredLanPeers) {
      if (now - peer.lastSeen > 8000) discoveredLanPeers.delete(k);
      else if (!rooms.has(peer.code)) remoteRooms.push(peer);
    }
    return {
      lanUrl: url,
      localIps: getLocalWifiIPs(),
      rooms: [...localRooms, ...remoteRooms]
    };
  }

  // Same-WiFi LAN UDP discovery (guarded with tagged [NET] logs)
  let udpSock = null;
  if (process.env.DISABLE_LAN_UDP !== '1') {
    try {
      udpSock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
      udpSock.on('error', err => {
        console.warn('[NET] LAN UDP socket disabled:', err.message);
        try { udpSock?.close(); } catch { /* closing */ }
        udpSock = null;
      });
      udpSock.on('message', (msg, rinfo) => {
        try {
          const data = JSON.parse(msg.toString('utf8'));
          if (data.app === 'last-watch' && Array.isArray(data.rooms)) {
            const peerUrl = `http://${rinfo.address}:${data.port || serverPort}`;
            for (const r of data.rooms) {
              if (r?.code && !rooms.has(r.code)) {
                discoveredLanPeers.set(`${rinfo.address}:${r.code}`, {
                  ...r,
                  lanUrl: peerUrl,
                  lastSeen: Date.now()
                });
              }
            }
          }
        } catch (err) {
          console.warn('[NET] Ignored malformed LAN UDP packet:', err.message);
        }
      });
      udpSock.bind(LAN_UDP_PORT, () => {
        try {
          udpSock.setBroadcast(true);
        } catch (err) {
          console.warn('[NET] LAN UDP setBroadcast unavailable:', err.message);
        }
      });
    } catch (err) {
      console.warn('[NET] LAN UDP discovery unavailable:', err.message);
      udpSock = null;
    }
  }

  function broadcastLanPresence() {
    if (!udpSock || rooms.size === 0) return;
    try {
      const payload = Buffer.from(JSON.stringify({
        app: 'last-watch',
        port: serverPort,
        rooms: Array.from(rooms.values()).map(r => r.getSummary(getPrimaryLanUrl()))
      }));
      udpSock.send(payload, 0, payload.length, LAN_UDP_PORT, '255.255.255.255');
    } catch (err) {
      console.warn('[NET] LAN UDP broadcast failed:', err.message);
    }
  }

  function shutdown() {
    rooms.clear();
    tokenToRoom.clear();
    if (udpSock) {
      try { udpSock.close(); } catch (err) { console.warn('[NET] UDP close warning:', err.message); }
      udpSock = null;
    }
  }

  return {
    rooms,
    createRoom,
    getRoom,
    canJoinRoom,
    registerToken,
    lookupRoomByToken,
    gcRooms,
    getPrimaryLanUrl,
    getLanListing,
    broadcastLanPresence,
    shutdown
  };
}
