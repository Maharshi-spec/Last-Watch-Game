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

export function resolveRole(roleIdOrColor) {
  if (typeof roleIdOrColor === 'string') {
    const clean = roleIdOrColor.trim().toLowerCase();
    const byId = WARDEN_ROLES.find(r => r.id.toLowerCase() === clean);
    if (byId) return byId;
    const byCol = WARDEN_ROLES.find(r => r.color.toLowerCase() === clean);
    if (byCol) return byCol;
  }
  return WARDEN_ROLES[0];
}

function safeRoleHex(colorOrRole) {
  if (typeof colorOrRole === 'number' && Number.isFinite(colorOrRole)) return colorOrRole;
  try {
    return new THREE.Color(colorOrRole || '#D64541').getHex();
  } catch {
    return WARDEN_ROLES[0].hex;
  }
}

const NAMEPLATE_BASE_W = 1.34;
const NAMEPLATE_BASE_H = 0.32;

function makeNameTag(name, role, color) {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 76;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(18, 14, 14, 0.84)';
  ctx.strokeStyle = color || '#D64541';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(10, 8, 300, 60, 26);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFF5DC';
  ctx.font = 'bold 23px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(name || 'Warden').slice(0, 14), 160, 29);
  ctx.fillStyle = color || '#F2B632';
  ctx.font = 'bold 14px Inter, sans-serif';
  ctx.fillText(String(role || 'Warden').toUpperCase(), 160, 52);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.scale.set(NAMEPLATE_BASE_W, NAMEPLATE_BASE_H, 1);
  sp.position.set(0, 1.98, 0); // Just above the ranger's hat brim (~2.22m world)
  sp.renderOrder = 20;
  return { sp, tex, labelKey: `${name}|${role}|${color}` };
}

// Reusable scratch vectors for two-bone analytical arm IK (matches ranger.anim.js L1=L2=0.29)
const _ikDown = new THREE.Vector3(0, -1, 0);
const _ikD = new THREE.Vector3();
const _ikPole = new THREE.Vector3();
const _ikE = new THREE.Vector3();
const _ikFore = new THREE.Vector3();
const _ikInvSh = new THREE.Quaternion();
const _ikTargetR = new THREE.Vector3();
const _ikTargetL = new THREE.Vector3();

function solveArmIK(arm, targetInSpine) {
  if (!arm?.sh || !arm?.el) return;
  const S = arm.sh.position;
  _ikD.subVectors(targetInSpine, S);
  const rawLen = _ikD.length();
  const L = Math.min(Math.max(rawLen, 0.08), 0.578);
  if (rawLen > 1e-5) _ikD.divideScalar(rawLen);
  else _ikD.set(0, -1, 0);
  // Bend elbow outward, downward, and slightly back so forearms never clip through torso
  _ikPole.set(0.72 * arm.s, -0.58, -0.42);
  _ikPole.addScaledVector(_ikD, -_ikPole.dot(_ikD));
  if (_ikPole.lengthSq() > 1e-6) _ikPole.normalize();
  else _ikPole.set(arm.s, 0, 0);
  const c = L / (2 * 0.29);
  const sinTheta = Math.sqrt(Math.max(0, 1 - c * c));
  _ikE.copy(S).addScaledVector(_ikD, 0.29 * c).addScaledVector(_ikPole, 0.29 * sinTheta);
  _ikFore.copy(_ikE).sub(S).normalize();
  arm.sh.quaternion.setFromUnitVectors(_ikDown, _ikFore);
  _ikFore.copy(S).addScaledVector(_ikD, L).sub(_ikE).normalize();
  _ikInvSh.copy(arm.sh.quaternion).invert();
  arm.el.quaternion.setFromUnitVectors(_ikDown, _ikFore).premultiply(_ikInvSh);
}

/**
 * Manages remote multiplayer Warden avatars holding the Warden Carbine + Callsign/Role name tags.
 */
export function createRemotePlayerManager(scene, terrain) {
  const { mapToWorld, getTerrainHeightWorld } = terrain;
  const root = new THREE.Group();
  root.name = 'RemotePlayers';
  scene.add(root);

  const remotes = new Map();

  function spawnRemote(p) {
    const resolvedRole = resolveRole(p.role);
    const safeColor = typeof p.color === 'string' && p.color ? p.color : resolvedRole.color;
    const roleHex = safeRoleHex(safeColor);

    const ranger = createRanger();
    ranger.root.scale.setScalar(1.12);
    ranger.root.visible = true;
    if (typeof ranger.setRoleColor === 'function') {
      ranger.setRoleColor(roleHex);
    }

    // Ensure dynamic rig meshes never get erroneously frustum-culled or stuck on wrong layer
    ranger.root.traverse(obj => {
      if (obj.isMesh) {
        obj.frustumCulled = false;
        obj.layers.set(0);
      }
    });

    // Dedicated weaponMount socket parented to spine so carbine follows torso breathing, sprint lean & pitch
    const weaponMount = new THREE.Group();
    weaponMount.name = 'WeaponMount3P';
    weaponMount.rotation.order = 'YXZ';
    weaponMount.position.set(-0.115, 0.265, 0.275);
    weaponMount.rotation.set(0, 0.25, 0.03);
    ranger.rig.spine.add(weaponMount);

    // Equip Warden Carbine pointing straight forward (+Z in spine space) inside weaponMount
    const carbine = createCarbine({ stripeColor: roleHex });
    carbine.root.scale.setScalar(0.82);
    carbine.root.position.set(0, 0, 0);
    carbine.root.rotation.set(0, -Math.PI * 0.5, 0);
    carbine.root.traverse(obj => {
      if (obj.isMesh) {
        obj.frustumCulled = false;
        obj.layers.set(0);
      }
    });
    weaponMount.add(carbine.root);

    // Exact grip sockets inside carbine recoilGroup so both IK hands stay glued across every pose & recoil frame
    const rightGripSocket = new THREE.Object3D();
    rightGripSocket.name = 'RightGripSocket3P';
    rightGripSocket.position.set(-0.135, -0.052, 0.0);
    carbine.recoilGroup.add(rightGripSocket);

    const leftGripSocket = new THREE.Object3D();
    leftGripSocket.name = 'LeftGripSocket3P';
    leftGripSocket.position.set(0.185, -0.028, 0.0);
    carbine.recoilGroup.add(leftGripSocket);

    // Remote muzzle flash cone parented to weaponMount at barrel tip so it follows aim pitch & recoil
    const muzzleFlash = new THREE.Mesh(
      new THREE.ConeGeometry(0.095, 0.36, 6).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffd24d, transparent: true, opacity: 0.92 })
    );
    muzzleFlash.position.set(0, 0.033, 0.59);
    muzzleFlash.frustumCulled = false;
    muzzleFlash.visible = false;
    weaponMount.add(muzzleFlash);

    const safeName = String(p.name || 'Warden').slice(0, 18);
    const tag = makeNameTag(safeName, resolvedRole.id, safeColor);
    ranger.root.add(tag.sp);

    const downedRing = new THREE.Mesh(
      new THREE.RingGeometry(0.78, 1.08, 24),
      new THREE.MeshBasicMaterial({ color: roleHex, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    downedRing.rotation.x = -Math.PI / 2;
    downedRing.position.y = 0.08;
    downedRing.frustumCulled = false;
    downedRing.visible = false;
    ranger.root.add(downedRing);

    const anim = createRangerAnimator(ranger);
    anim.play('Idle');

    const safeX = Number.isFinite(p.X) ? p.X : 642;
    const safeY = Number.isFinite(p.Y) ? p.Y : 405;
    const { x, z } = mapToWorld(safeX, safeY);
    const groundY = getTerrainHeightWorld(x, z);
    const y = (Number.isFinite(p.y) && p.y > 0.5) ? p.y : groundY;
    ranger.root.position.set(x, y, z);
    root.add(ranger.root);

    return {
      ranger,
      carbine,
      weaponMount,
      rightGripSocket,
      leftGripSocket,
      anim,
      tag,
      muzzleFlash,
      downedRing,
      name: safeName,
      role: resolvedRole.id,
      color: safeColor,
      mapX: safeX,
      mapY: safeY,
      targetPos: new THREE.Vector3(x, y, z),
      targetYaw: (Number.isFinite(p.yaw) ? p.yaw : 0) + Math.PI,
      targetPitch: Number.isFinite(p.pitch) ? THREE.MathUtils.clamp(p.pitch, -1.2, 1.2) : 0,
      smoothPitch: 0,
      recoil: 0,
      oneHandBlend: 0,
      phase: Math.random() * Math.PI * 2,
      animName: p.anim || 'Idle',
      firing: Boolean(p.firing),
      hp: p.hp ?? 100
    };
  }

  function syncPlayers(playersList, localPlayerId) {
    if (!Array.isArray(playersList)) return;
    const seen = new Set();

    for (const p of playersList) {
      if (!p || !p.id) continue;
      // Strict self-ID guard (never skip when localPlayerId is undefined!)
      if (localPlayerId && p.id === localPlayerId) continue;
      if (p.connected === false || !p.entered) continue;
      seen.add(p.id);

      try {
        let ent = remotes.get(p.id);
        if (!ent) {
          ent = spawnRemote(p);
          remotes.set(p.id, ent);
        }

        const resolvedRole = resolveRole(p.role);
        const safeName = String(p.name || ent.name || 'Warden').slice(0, 18);
        const safeColor = typeof p.color === 'string' && p.color ? p.color : resolvedRole.color;
        const roleHex = safeRoleHex(safeColor);

        // Refresh nameplate, ranger uniform, carbine stripe & downed ring if role/name/color updated
        const nextKey = `${safeName}|${resolvedRole.id}|${safeColor}`;
        if (ent.tag.labelKey !== nextKey) {
          ent.ranger.root.remove(ent.tag.sp);
          ent.tag.tex.dispose();
          ent.tag = makeNameTag(safeName, resolvedRole.id, safeColor);
          ent.ranger.root.add(ent.tag.sp);
          if (typeof ent.ranger.setRoleColor === 'function') {
            ent.ranger.setRoleColor(roleHex);
          }
          if (ent.carbine && typeof ent.carbine.setStripeColor === 'function') {
            ent.carbine.setStripeColor(roleHex);
          }
          if (ent.downedRing?.material?.color) {
            ent.downedRing.material.color.setHex(roleHex);
          }
          ent.name = safeName;
          ent.role = resolvedRole.id;
          ent.color = safeColor;
        }

        const safeX = Number.isFinite(p.X) ? p.X : ent.mapX;
        const safeY = Number.isFinite(p.Y) ? p.Y : ent.mapY;
        const { x, z } = mapToWorld(safeX, safeY);
        const groundY = getTerrainHeightWorld(x, z);
        // Never bury avatar underground if server sent y=0 before first client pose
        const y = (Number.isFinite(p.y) && Math.abs(p.y) > 0.01) ? Math.max(groundY - 0.15, p.y) : groundY;
        ent.mapX = safeX;
        ent.mapY = safeY;
        ent.targetPos.set(x, y, z);
        ent.targetYaw = (Number.isFinite(p.yaw) ? p.yaw : 0) + Math.PI;
        ent.targetPitch = Number.isFinite(p.pitch) ? THREE.MathUtils.clamp(p.pitch, -1.1, 1.1) : 0;
        ent.hp = p.hp ?? 100;
        ent.animName = typeof p.anim === 'string' ? p.anim : 'Idle';
        ent.firing = Boolean(p.firing && ent.hp > 0);
        if (ent.firing) ent.recoil = Math.max(ent.recoil, 1.0);
        ent.downedRing.visible = ent.hp <= 0;
        ent.muzzleFlash.visible = Boolean(ent.firing && ent.hp > 0);

        const isSprayOrFlare = ent.animName === 'Hose' || ent.animName === 'Spray' || ent.animName === 'Flare';
        const targetAnim = ent.hp <= 0 ? 'Fall' : (isSprayOrFlare ? 'Idle' : (ent.animName === 'Run' ? 'Run' : (ent.animName === 'Walk' ? 'Walk' : 'Idle')));
        if (ent.anim.getCurrentName() !== targetAnim) ent.anim.play(targetAnim);
      } catch (err) {
        console.warn(`[RENDER] Failed syncing remote player ${p.id}:`, err);
      }
    }

    for (const [id, ent] of remotes) {
      if (!seen.has(id)) {
        root.remove(ent.ranger.root);
        ent.tag.tex.dispose();
        remotes.delete(id);
      }
    }
  }

  function resetSmoothing() {
    for (const ent of remotes.values()) {
      ent.ranger.root.position.copy(ent.targetPos);
      ent.ranger.root.rotation.y = ent.targetYaw;
    }
  }

  function update(dt, cameraPos = null) {
    const safeDt = Math.min(dt, 0.1);
    const k = 1 - Math.exp(-12 * safeDt);
    const pk = 1 - Math.exp(-10 * safeDt);
    const bk = 1 - Math.exp(-9 * safeDt);

    for (const ent of remotes.values()) {
      ent.ranger.root.position.lerp(ent.targetPos, k);
      let dy = ent.targetYaw - ent.ranger.root.rotation.y;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      ent.ranger.root.rotation.y += dy * k;

      ent.anim.update(safeDt);

      // Update nameplate scale with distance clamping so close teammates don't cover the top HUD
      if (ent.tag?.sp && cameraPos) {
        const dist = cameraPos.distanceTo(ent.ranger.root.position);
        const factor = THREE.MathUtils.clamp(0.68 + dist * 0.032, 0.72, 1.35);
        ent.tag.sp.scale.set(NAMEPLATE_BASE_W * factor, NAMEPLATE_BASE_H * factor, 1);
      }

      // Smooth recoil, aim pitch & one-handed spray/flare blend
      ent.smoothPitch += (ent.targetPitch - ent.smoothPitch) * pk;
      ent.recoil *= Math.exp(-12 * safeDt);
      if (ent.recoil < 0.01) ent.recoil = 0;

      const wantsOneHand = ent.hp > 0 && (ent.animName === 'Hose' || ent.animName === 'Spray' || ent.animName === 'Flare');
      ent.oneHandBlend += ((wantsOneHand ? 1 : 0) - ent.oneHandBlend) * bk;

      const { spine, head, arms } = ent.ranger.rig;
      if (ent.hp <= 0) {
        // Downed: keep rifle tucked cleanly beside the downed body with zero floating offset
        ent.weaponMount.position.set(-0.28, 0.05, 0.06);
        ent.weaponMount.rotation.set(0.32, 0.08, 0.42);
        ent.muzzleFlash.visible = false;
        continue;
      }

      const isMoving = ent.animName === 'Walk' || ent.animName === 'Run';
      const isRun = ent.animName === 'Run';
      ent.phase += safeDt * (isRun ? 10.5 : (isMoving ? 6.8 : 1.7));
      const bobY = Math.sin(ent.phase * 2) * (isRun ? 0.018 : (isMoving ? 0.010 : 0.004));
      const bobX = Math.sin(ent.phase) * (isRun ? 0.012 : (isMoving ? 0.006 : 0.002));
      const oh = ent.oneHandBlend;

      // Upper-body / head pitch tilt tracks synced player.pitch
      if (head) {
        head.rotation.x = THREE.MathUtils.clamp(-ent.smoothPitch * 0.55, -0.55, 0.55);
      }

      // Compensate spine forward lean during sprint so barrel stays aimed forward downrange
      const runComp = isRun ? -0.18 : (isMoving ? -0.04 : 0);
      const twoHandX = -0.115 + bobX;
      const twoHandY = 0.265 + bobY;
      const twoHandZ = 0.275 - ent.recoil * 0.065;
      const twoHandRotX = -ent.smoothPitch * 0.72 + runComp - ent.recoil * 0.11;
      const twoHandRotY = 0.25 + bobX * 0.8;
      const twoHandRotZ = 0.03;

      ent.weaponMount.position.set(
        THREE.MathUtils.lerp(twoHandX, -0.22, oh),
        THREE.MathUtils.lerp(twoHandY, 0.09, oh),
        THREE.MathUtils.lerp(twoHandZ, 0.16, oh)
      );
      ent.weaponMount.rotation.set(
        THREE.MathUtils.lerp(twoHandRotX, 0.52, oh),
        THREE.MathUtils.lerp(twoHandRotY, 0.08, oh),
        THREE.MathUtils.lerp(twoHandRotZ, -0.08, oh)
      );

      // Update matrices so world positions of grip sockets reflect exact weapon pose this frame
      ent.ranger.root.updateMatrixWorld(true);
      ent.rightGripSocket.getWorldPosition(_ikTargetR);
      spine.worldToLocal(_ikTargetR);
      solveArmIK(arms.R, _ikTargetR);

      if (oh > 0.35) {
        // Free left hand extends forward for water spray / flare throw
        _ikTargetL.set(0.14, 0.24 - ent.smoothPitch * 0.18, 0.44);
        solveArmIK(arms.L, _ikTargetL);
      } else {
        ent.leftGripSocket.getWorldPosition(_ikTargetL);
        spine.worldToLocal(_ikTargetL);
        solveArmIK(arms.L, _ikTargetL);
      }
    }
  }

  function getDebugInfo(localPos) {
    const teammates = [];
    for (const ent of remotes.values()) {
      const d = localPos ? localPos.distanceTo(ent.ranger.root.position) : 0;
      teammates.push({
        name: ent.name,
        role: ent.role,
        dist: Math.round(d * 10) / 10,
        X: Math.round(ent.mapX),
        Y: Math.round(ent.mapY),
        y: Math.round(ent.ranger.root.position.y * 10) / 10
      });
    }
    teammates.sort((a, b) => a.dist - b.dist);
    return {
      renderedCount: remotes.size,
      closest: teammates[0] || null,
      teammates
    };
  }

  function getMapMarkers() {
    const out = [];
    for (const ent of remotes.values()) {
      out.push({ X: ent.mapX, Y: ent.mapY, name: ent.name, role: ent.role, color: ent.color, yaw: ent.targetYaw - Math.PI, downed: ent.hp <= 0 });
    }
    return out;
  }

  function clearAll() {
    for (const ent of remotes.values()) {
      root.remove(ent.ranger.root);
      ent.tag?.tex?.dispose?.();
    }
    remotes.clear();
  }

  return {
    root,
    remotes,
    syncPlayers,
    resetSmoothing,
    clearAll,
    update,
    getDebugInfo,
    getMapMarkers
  };
}
