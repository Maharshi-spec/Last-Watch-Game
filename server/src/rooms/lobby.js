import os from 'node:os';
import dgram from 'node:dgram';
import { createMatchRoom } from './match.js';

const LAN_UDP_PORT = 41234;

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
  const discoveredLanPeers = new Map();

  function generateCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = 'LW-';
    for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return rooms.has(code) ? generateCode() : code;
  }

  function createRoom({ hostId, spawnMode = 'group', groupSpawn = null }) {
    const code = generateCode();
    const room = createMatchRoom({ code, hostId, spawnMode, groupSpawn, mapData });
    rooms.set(code, room);
    return room;
  }

  function getRoom(code) {
    if (!code) return null;
    return rooms.get(code.trim().toUpperCase()) || null;
  }

  function removeEmptyRooms() {
    for (const [code, room] of rooms) {
      if (room.players.size === 0) rooms.delete(code);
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
      if (now - peer.lastSeen > 8000) {
        discoveredLanPeers.delete(k);
      } else if (!rooms.has(peer.code)) {
        remoteRooms.push(peer);
      }
    }
    return {
      lanUrl: url,
      localIps: getLocalWifiIPs(),
      rooms: [...localRooms, ...remoteRooms]
    };
  }

  let udpSock = null;
  try {
    udpSock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    udpSock.on('message', (msg, rinfo) => {
      try {
        const data = JSON.parse(msg.toString('utf8'));
        if (data.app === 'last-watch' && Array.isArray(data.rooms)) {
          const peerUrl = `http://${rinfo.address}:${data.port || serverPort}`;
          for (const r of data.rooms) {
            if (!rooms.has(r.code)) {
              discoveredLanPeers.set(`${rinfo.address}:${r.code}`, {
                ...r,
                lanUrl: peerUrl,
                lastSeen: Date.now()
              });
            }
          }
        }
      } catch {
        // Ignore malformed UDP packets
      }
    });
    udpSock.bind(LAN_UDP_PORT, () => {
      try { udpSock.setBroadcast(true); } catch {}
    });
  } catch {
    udpSock = null;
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
    } catch {
      // Ignore broadcast errors on restricted networks
    }
  }

  return {
    rooms,
    createRoom,
    getRoom,
    removeEmptyRooms,
    getPrimaryLanUrl,
    getLanListing,
    broadcastLanPresence
  };
}
