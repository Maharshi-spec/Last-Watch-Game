import * as THREE from 'three';
import { createRanger } from '../../assets/players/ranger/ranger.model.js';
import { createRangerAnimator } from '../../assets/players/ranger/ranger.anim.js';
import { createCarbine } from '../../assets/weapons/carbine/carbine.model.js';

export const WARDEN_ROLES = [
  { id: 'Ranger',    color: '#D64541', hex: 0xD64541, desc: 'Wide-brim hat · Coiled rope' },
  { id: 'Scout',     color: '#3B82C4', hex: 0x3B82C4, desc: 'Cap · Binoculars' },
  { id: 'Medic',     color: '#EDE8DC', hex: 0xEDE8DC, desc: 'Headband · Medical satchel' },
  { id: 'Engineer',  color: '#F2B632', hex: 0xF2B632, desc: 'Hard hat · Tool belt' },
  { id: 'Forager',   color: '#5FA85A', hex: 0x5FA85A, desc: 'Hood · Herb pouch' },
  { id: 'Signaller', color: '#8B5FBF', hex: 0x8B5FBF, desc: 'Headset · Antenna pack' }
];

function makeNameTag(name, color) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(18, 14, 14, 0.76)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(12, 10, 232, 44, 22);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFF5DC';
  ctx.font = 'bold 22px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.slice(0, 14), 128, 32);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.scale.set(1.9, 0.48, 1);
  sp.position.set(0, 2.35, 0);
  return sp;
}

/**
 * Manages remote multiplayer Warden avatars holding the Warden Carbine + name tags.
 */
export function createRemotePlayerManager(scene, terrain) {
  const { mapToWorld, getTerrainHeightWorld } = terrain;
  const root = new THREE.Group();
  root.name = 'RemotePlayers';
  scene.add(root);

  const remotes = new Map();

  function spawnRemote(p) {
    const ranger = createRanger();
    ranger.root.scale.setScalar(1.12);
    ranger.setRoleColor(new THREE.Color(p.color || '#D64541').getHex());

    // Equip Warden Carbine in right hand/body
    const carbine = createCarbine();
    carbine.root.scale.setScalar(0.95);
    carbine.root.position.set(0.18, 1.24, 0.34);
    carbine.root.rotation.set(0, -Math.PI * 0.5, 0);
    ranger.root.add(carbine.root);

    const tag = makeNameTag(p.name || 'Warden', p.color || '#D64541');
    ranger.root.add(tag);

    const downedRing = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 1.0, 24),
      new THREE.MeshBasicMaterial({ color: p.color || '#D64541', side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    downedRing.rotation.x = -Math.PI / 2;
    downedRing.position.y = 0.08;
    downedRing.visible = false;
    ranger.root.add(downedRing);

    const anim = createRangerAnimator(ranger);
    anim.play('Idle');

    const { x, z } = mapToWorld(p.X, p.Y);
    const y = getTerrainHeightWorld(x, z);
    ranger.root.position.set(x, y, z);
    root.add(ranger.root);

    return {
      ranger,
      anim,
      downedRing,
      targetPos: new THREE.Vector3(x, y, z),
      targetYaw: p.yaw || 0,
      hp: p.hp ?? 100
    };
  }

  function syncPlayers(playersList, localPlayerId) {
    const seen = new Set();
    for (const p of playersList) {
      if (p.id === localPlayerId || !p.entered) continue;
      seen.add(p.id);

      let ent = remotes.get(p.id);
      if (!ent) {
        ent = spawnRemote(p);
        remotes.set(p.id, ent);
      }

      const { x, z } = mapToWorld(p.X, p.Y);
      const y = p.y !== undefined && p.y !== 0 ? p.y : getTerrainHeightWorld(x, z);
      ent.targetPos.set(x, y, z);
      ent.targetYaw = (p.yaw || 0) + Math.PI;
      ent.hp = p.hp ?? 100;
      ent.downedRing.visible = ent.hp <= 0;

      const targetAnim = ent.hp <= 0 ? 'Fall' : (p.firing ? 'Fire' : (p.anim || 'Idle'));
      if (ent.anim.getCurrentName() !== targetAnim) ent.anim.play(targetAnim);
    }

    for (const [id, ent] of remotes) {
      if (!seen.has(id)) {
        root.remove(ent.ranger.root);
        remotes.delete(id);
      }
    }
  }

  function update(dt) {
    const k = Math.min(1, dt * 12);
    for (const ent of remotes.values()) {
      ent.ranger.root.position.lerp(ent.targetPos, k);
      let dy = ent.targetYaw - ent.ranger.root.rotation.y;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      ent.ranger.root.rotation.y += dy * k;
      ent.anim.update(dt);
    }
  }

  return {
    root,
    remotes,
    syncPlayers,
    update
  };
}
