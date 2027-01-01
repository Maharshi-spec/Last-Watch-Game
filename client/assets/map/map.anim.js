import * as THREE from 'three';
import { createWardenCabinAnimator } from '../buildings/cabin/cabin.anim.js';
import { createWatchpostAnimator } from '../buildings/watchpost/watchpost.anim.js';
import { createSouthReachStationAnimator } from '../buildings/south_reach_station/south_reach_station.anim.js';
import { createAirfieldAnimator } from '../buildings/airfield/airfield.anim.js';

/**
 * Create valley player locomotion, collision, rock climbing/sitting, fly mode,
 * front-view culling, and adaptive pixel scaling controller (supports 1 or more cameras).
 */
export function createValleyController(world, camera, options = {}) {
  const {
    mapData,
    skySystem,
    terrain,
    river,
    forest,
    grass,
    walkableBoxes,
    walkableRamps,
    solidColliders,
    solidBoxes = [],
    wardenCabin,
    southReachStation,
    airfield,
    watchposts = [],
    darkTreeColliders,
    climbableRocks,
    mapToWorld,
    worldToMap,
    getTerrainHeightWorld,
    isWaterAtWorld
  } = world;

  const MAP_W = terrain.MAP_W;
  const MAP_H = terrain.MAP_H;
  const WATER_LEVEL = terrain.WATER_LEVEL;
  const culler = options.culler || null;
  const pixelController = options.pixelController || null;
  let maxRenderDist = options.maxRenderDist ?? 1950;
  let foliageDetail = 'High'; // 'Low' | 'Medium' | 'High'
  const rendererRef = options.renderer || null;
  const connection = options.connection || null;
  const monsterManager = options.monsterManager || null;
  const effectsSystem = options.effectsSystem || null;
  const remotePlayers = options.remotePlayers || null;
  const carbine = options.carbine || null;
  const carbineAnim = options.carbineAnim || null;
  const viewmodel = options.viewmodel || null;
  const getLocalHp = options.getLocalHp || (() => 100);
  const onToast = options.onToast || (() => {});
  const onOpenJournal = options.onOpenJournal || (() => onToast("Warden's Journal (Day 14): \"Keep the porch lantern lit after dusk.\""));
  const onOpenMap = options.onOpenMap || (() => onToast('Sector 4 Map: South Reach Relay active, Azimuth 284° W.'));
  const onCycleTime = options.onCycleTime || (() => {});
  const onAudioEvent = options.onAudioEvent || (() => {});

  let keybinds = {
    moveForward: 'KeyW',
    moveBackward: 'KeyS',
    moveLeft: 'KeyA',
    moveRight: 'KeyD',
    sprint: 'ShiftLeft',
    jump: 'Space',
    interact: 'KeyE',
    sitOrDive: 'KeyC',
    throwFlare: 'KeyQ'
  };
  let stepAcc = 0;

  function isActionHeld(action) {
    const code = keybinds[action];
    if (code && keys[code]) return true;
    // Allow either Shift key to trigger sprint when bound to ShiftLeft/ShiftRight
    if (action === 'sprint' && (code === 'ShiftLeft' || code === 'ShiftRight')) {
      return Boolean(keys.ShiftLeft || keys.ShiftRight);
    }
    return false;
  }

  function setKeybinds(next) {
    if (next && typeof next === 'object') keybinds = { ...keybinds, ...next };
  }
  function setMaxRenderDist(d) {
    if (Number.isFinite(d) && d >= 400) maxRenderDist = d;
  }
  function setFoliageDetail(level) {
    foliageDetail = (level === 'Low' || level === 'Medium' || level === 'High') ? level : 'High';
  }

  let flaresLeft = 2;
  let justFired = false;
  let netSyncAcc = 0;
  let physAcc = 0;
  const PHYS_STEP = 1 / 60;

  if (carbine && carbine.root && !viewmodel) {
    carbine.root.position.set(0.24, -0.21, -0.38);
    carbine.root.rotation.set(0, Math.PI / 2, 0);
    carbine.root.scale.setScalar(0.82);
    carbine.root.visible = false;
    camera.add(carbine.root);
  }

  const player = {
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    yaw: 0.42,
    pitch: -0.02,
    eyeHeight: 1.78,
    onGround: true
  };

  let entered = false;
  let flyMode = false;
  let autoBiomeMood = true;
  let sittingRock = null;
  let climbedRock = null;
  const keys = Object.create(null);

  // Reusable scratch vectors (zero per-frame allocations)
  const _fwd = new THREE.Vector3();
  const _rgt = new THREE.Vector3();
  const _flyDir = new THREE.Vector3();
  const _localPlayer = new THREE.Vector3();
  const _raycaster = new THREE.Raycaster();
  const _ndc = new THREE.Vector2();

  const cabinAnimator = wardenCabin
    ? createWardenCabinAnimator(wardenCabin.asset, {
        doorOpen: false,
        onToast,
        onOpenJournal,
        onCycleTime
      })
    : null;

  const southReachAnimator = southReachStation
    ? createSouthReachStationAnimator(southReachStation.asset, {
        gateOpen: false,
        onToast,
        onOpenJournal: () => onToast('South Reach Logbook: "Microwave dish locked onto Watchpost North. All clear across Sector 4."'),
        onOpenMap,
        onCycleTime
      })
    : null;

  const airfieldAnimator = airfield
    ? createAirfieldAnimator(airfield.asset)
    : null;

  const watchpostAnimators = new Map();
  for (const wp of watchposts) {
    watchpostAnimators.set(wp.info.id, createWatchpostAnimator(wp.asset));
  }

  function triggerWatchpostInteract(anim, id) {
    switch (id) {
      case 'gate':
        anim.toggleGate();
        break;
      case 'campfire':
        anim.toggleFire();
        break;
      case 'lantern':
        anim.toggleLanterns();
        break;
      case 'storage':
        anim.toggleBox();
        break;
      case 'radio': {
        const on = anim.toggleRadio();
        onToast(on ? 'Field Radio: "Static... Watchpost relay standing by."' : 'Field Radio switched off.');
        break;
      }
      case 'bed':
        onCycleTime();
        break;
      case 'scope':
        onToast('Watchscope: Scanning the valley ridges for smoke plumes.');
        break;
      case 'tent':
        onToast('Ground Tent: Dry canvas shelter, bedroll, and spare firewood.');
        break;
      case 'table':
        onToast('Bearing Table: Fire-finder map aligned true north.');
        break;
    }
  }

  function findNearbyInteractable() {
    let best = null;
    let bestDist = Infinity;

    if (wardenCabin && cabinAnimator) {
      wardenCabin.asset.root.updateMatrixWorld();
      wardenCabin.asset.root.worldToLocal(_localPlayer.copy(player.pos));
      if (Math.abs(_localPlayer.x) <= 8.5 && Math.abs(_localPlayer.z) <= 6.5) {
        for (const it of wardenCabin.asset.interactables) {
          const horiz = Math.hypot(_localPlayer.x - it.anchor.x, _localPlayer.z - it.anchor.z);
          if (horiz < it.radius && Math.abs(_localPlayer.y - it.anchor.y) < 2.6 && horiz < bestDist) {
            best = { kind: 'cabin', item: it };
            bestDist = horiz;
          }
        }
      }
    }

    if (southReachStation && southReachAnimator) {
      southReachStation.asset.root.updateMatrixWorld();
      southReachStation.asset.root.worldToLocal(_localPlayer.copy(player.pos));
      if (Math.abs(_localPlayer.x) <= 15.0 && Math.abs(_localPlayer.z) <= 12.0) {
        for (const it of southReachStation.asset.interactables) {
          const horiz = Math.hypot(_localPlayer.x - it.anchor.x, _localPlayer.z - it.anchor.z);
          if (horiz < it.radius && Math.abs(_localPlayer.y - it.anchor.y) < 2.8 && horiz < bestDist) {
            best = { kind: 'southReach', item: it };
            bestDist = horiz;
          }
        }
      }
    }

    for (let i = 0; i < watchposts.length; i++) {
      const wp = watchposts[i];
      const s = wp.scale || 1.0;
      if (Math.hypot(player.pos.x - wp.pos.x, player.pos.z - wp.pos.z) > 16.0 * s) continue;
      wp.asset.root.updateMatrixWorld();
      wp.asset.root.worldToLocal(_localPlayer.copy(player.pos));
      for (const it of wp.asset.interactables) {
        const horiz = Math.hypot(_localPlayer.x - it.anchor.x, _localPlayer.z - it.anchor.z);
        if (horiz < it.radius && Math.abs(_localPlayer.y - it.anchor.y) < 2.6 && horiz < bestDist) {
          best = { kind: 'watchpost', wp, anim: watchpostAnimators.get(wp.info.id), item: it };
          bestDist = horiz;
        }
      }
    }

    return best;
  }

  function raycastInteractable(ndcX = 0, ndcY = 0) {
    _ndc.set(ndcX, ndcY);
    _raycaster.setFromCamera(_ndc, camera);

    if (wardenCabin && cabinAnimator && camera.position.distanceTo(wardenCabin.pos) <= 22) {
      const hits = _raycaster.intersectObjects(wardenCabin.asset.cabinRoot.children, true);
      for (const h of hits) {
        if (h.distance > 12) break;
        if (h.object.userData && h.object.userData.interactId) {
          const item = wardenCabin.asset.interactables.find(it => it.id === h.object.userData.interactId);
          if (item) return { kind: 'cabin', item };
        }
      }
    }

    if (southReachStation && southReachAnimator && camera.position.distanceTo(southReachStation.pos) <= 36) {
      const hits = _raycaster.intersectObjects(southReachStation.asset.worldRoot.children, true);
      for (const h of hits) {
        if (h.distance > 18) break;
        if (h.object.userData && h.object.userData.interactId) {
          const item = southReachStation.asset.interactables.find(it => it.id === h.object.userData.interactId);
          if (item) return { kind: 'southReach', item };
        }
      }
    }

    for (let i = 0; i < watchposts.length; i++) {
      const wp = watchposts[i];
      if (camera.position.distanceTo(wp.pos) > 34) continue;
      const hits = _raycaster.intersectObjects(wp.asset.root.children, true);
      for (const h of hits) {
        if (h.distance > 16) break;
        if (h.object.userData && h.object.userData.interactId) {
          const item = wp.asset.interactables.find(it => it.id === h.object.userData.interactId);
          if (item) return { kind: 'watchpost', wp, anim: watchpostAnimators.get(wp.info.id), item };
        }
      }
    }

    return null;
  }

  function interactAtCrosshair(ndcX = 0, ndcY = 0) {
    const hit = raycastInteractable(ndcX, ndcY) || findNearbyInteractable();
    if (!hit) return false;
    if (hit.kind === 'cabin' && cabinAnimator) {
      cabinAnimator.triggerInteract(hit.item.id);
      return true;
    }
    if (hit.kind === 'southReach' && southReachAnimator) {
      southReachAnimator.triggerInteract(hit.item.id);
      return true;
    }
    if (hit.kind === 'watchpost' && hit.anim) {
      triggerWatchpostInteract(hit.anim, hit.item.id);
      return true;
    }
    return false;
  }

  function interactOrClimb() {
    if (interactAtCrosshair(0, 0)) return;
    climbNearestRock();
  }

  function getWalkableY(x, z, footY) {
    let best = getTerrainHeightWorld(x, z);
    for (let i = 0; i < walkableBoxes.length; i++) {
      const b = walkableBoxes[i];
      if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ && footY >= b.y - 1.5) {
        if (b.y > best) best = b.y;
      }
    }
    for (let i = 0; i < walkableRamps.length; i++) {
      const r = walkableRamps[i];
      if (Math.abs(x - r.x1) <= r.halfW) {
        const minZ = Math.min(r.z1, r.z2);
        const maxZ = Math.max(r.z1, r.z2);
        if (z >= minZ - 0.5 && z <= maxZ + 0.5) {
          const t = Math.max(0, Math.min(1, (z - r.z1) / (r.z2 - r.z1)));
          const ry = r.y1 + (r.y2 - r.y1) * t;
          if (footY >= ry - 1.6 && ry > best) best = ry;
        }
      }
    }
    for (let i = 0; i < climbableRocks.length; i++) {
      const rock = climbableRocks[i];
      const dx = x - rock.x;
      const dz = z - rock.z;
      if (dx * dx + dz * dz <= rock.r * rock.r && footY >= rock.topY - 1.6 && rock.topY > best) {
        best = rock.topY;
      }
    }
    for (let i = 0; i < watchposts.length; i++) {
      const wp = watchposts[i];
      const s = wp.scale || 1.0;
      const lx = (x - wp.pos.x) / s;
      const lz = (z - wp.pos.z) / s;
      if (Math.abs(lx) <= 4.0 && Math.abs(lz) <= 4.0) {
        const sy = wp.asset.resolveSurfaceY(lx, lz, (footY - wp.pos.y) / s);
        if (sy !== null) {
          const wy = wp.pos.y + sy * s;
          if (footY >= wy - 1.6 * s && wy > best) best = wy;
        }
      }
    }
    if (southReachStation) {
      const s = southReachStation.scale || 1.0;
      southReachStation.asset.root.updateMatrixWorld();
      _localPlayer.set(x, footY, z);
      southReachStation.asset.root.worldToLocal(_localPlayer);
      if (Math.abs(_localPlayer.x) <= 12.2 && Math.abs(_localPlayer.z) <= 8.2) {
        const sy = southReachStation.asset.resolveSurfaceY(_localPlayer.x, _localPlayer.z);
        if (sy > 0) {
          const wy = southReachStation.pos.y + sy * s;
          if (footY >= wy - 1.2 * s && wy > best) best = wy;
        }
      }
    }
    return best;
  }

  function jumpToMapCoords(X, Y, yaw = player.yaw, pitch = player.pitch, onTower = false, label = '') {
    const { x, z } = mapToWorld(X, Y);
    const groundY = getTerrainHeightWorld(x, z);
    const deckH = (watchposts[0]?.asset.deckY ?? 7.6) * (watchposts[0]?.scale ?? 1.45);
    const h = onTower ? groundY + deckH + 0.18 : groundY;
    sittingRock = null;
    climbedRock = null;
    player.pos.set(x, h + player.eyeHeight, z);
    player.vel.set(0, 0, 0);
    player.yaw = yaw;
    player.pitch = pitch;
    player.onGround = true;
    if (label) onToast(label);
  }

  function teleportScenic(key) {
    const spots = mapData.scenicSpots || {};
    const spot = Array.isArray(spots) ? spots.find(s => s.id === key) : spots[key];
    if (!spot) return;
    flyMode = false;
    jumpToMapCoords(spot.X, spot.Y, spot.yaw, spot.pitch, spot.onTower, spot.label);
  }

  function climbNearestRock() {
    let nearest = null;
    let nearestDist = 18;
    for (let i = 0; i < climbableRocks.length; i++) {
      const rock = climbableRocks[i];
      const d = Math.hypot(player.pos.x - rock.x, player.pos.z - rock.z);
      if (d < nearestDist) {
        nearest = rock;
        nearestDist = d;
      }
    }
    if (!nearest) {
      onToast('Move closer to a large boulder to climb it.');
      return;
    }
    sittingRock = null;
    climbedRock = nearest;
    player.pos.set(nearest.x, nearest.topY + player.eyeHeight, nearest.z);
    player.vel.set(0, 0, 0);
    player.onGround = true;
    onToast('Climbed onto the rock. Press C to sit.');
  }

  function toggleRockSit() {
    if (sittingRock) {
      player.pos.y = sittingRock.topY + player.eyeHeight;
      sittingRock = null;
      player.onGround = true;
      onToast('Standing');
      return;
    }
    const footY = player.pos.y - player.eyeHeight;
    let target = climbedRock;
    if (!target || Math.hypot(player.pos.x - target.x, player.pos.z - target.z) > target.r + 3.0) {
      target = null;
      for (let i = 0; i < climbableRocks.length; i++) {
        const rock = climbableRocks[i];
        const d = Math.hypot(player.pos.x - rock.x, player.pos.z - rock.z);
        if (d < rock.r + 3.2 && footY >= rock.topY - 2.0) {
          target = rock;
          break;
        }
      }
    }
    if (!target) {
      onToast('Climb or stand near a boulder to sit.');
      return;
    }
    sittingRock = target;
    climbedRock = target;
    player.pos.set(target.x, target.topY + 1.05, target.z);
    player.vel.set(0, 0, 0);
    onToast('Sitting on rock — press C to stand.');
  }

  function shootCarbine(ndcX = 0, ndcY = 0) {
    if (!carbineAnim || !entered) return false;
    const fired = carbineAnim.fire();
    if (!fired) return false;
    justFired = true;
    onAudioEvent('gunshot');

    // Server-authoritative combat: send aim origin & direction ONLY (never hitMonsterId / damage / isFinale!)
    _ndc.set(ndcX, ndcY);
    _raycaster.setFromCamera(_ndc, camera);
    const { X, Y } = worldToMap(_raycaster.ray.origin.x, _raycaster.ray.origin.z);
    if (connection) {
      connection.fireShot({
        origin: { X, Y, y: _raycaster.ray.origin.y },
        dir: { x: _raycaster.ray.direction.x, y: _raycaster.ray.direction.y, z: _raycaster.ray.direction.z },
        weaponClass: 'standard'
      });
    }
    return true;
  }

  function reloadCarbine() {
    if (carbineAnim && entered) return carbineAnim.reload();
    return false;
  }

  function sprayWater() {
    if (!entered) return;
    if (viewmodel) viewmodel.triggerDip(0.55);
    onAudioEvent('water');
    camera.getWorldDirection(_flyDir);
    const origin = camera.position.clone().addScaledVector(_flyDir, 1.2);
    origin.y -= 0.2;
    if (effectsSystem) effectsSystem.spawnWaterSpray(origin, _flyDir);
    const targetWorld = camera.position.clone().addScaledVector(_flyDir, 8.0);
    const { X, Y } = worldToMap(targetWorld.x, targetWorld.z);
    if (connection) connection.sprayWater(X, Y, 10.0, 0.45);
  }

  function throwFlare() {
    if (!entered) return;
    if (flaresLeft <= 0) {
      onToast('No flares left! Resupply at the next supply drop.');
      return;
    }
    flaresLeft--;
    if (viewmodel) viewmodel.triggerDip(0.55);
    onAudioEvent('flare');
    camera.getWorldDirection(_flyDir);
    const targetWorld = camera.position.clone().addScaledVector(_flyDir, 10.0);
    const { X, Y } = worldToMap(targetWorld.x, targetWorld.z);
    if (effectsSystem) effectsSystem.spawnFlareBurst(targetWorld);
    if (connection) connection.throwFlare(X, Y, targetWorld.y, 28.0);
  }

  function spawnDevMonsters() {
    if (!connection) return;
    const { X, Y } = worldToMap(player.pos.x, player.pos.z);
    connection.spawnTestMonsters(X, Y, player.yaw);
  }

  function spawnDevFire() {
    if (!connection) return;
    const fwdX = -Math.sin(player.yaw);
    const fwdY = Math.cos(player.yaw);
    const { X, Y } = worldToMap(player.pos.x, player.pos.z);
    connection.spawnTestFire(X + fwdX * 14, Y + fwdY * 14);
  }
  function toggleFly() {
    flyMode = !flyMode;
    sittingRock = null;
    climbedRock = null;
    player.vel.set(0, 0, 0);
    onToast(flyMode ? 'Aerial Fly Mode ON (E/Q up/down, Shift fast)' : 'Ground Walk Mode ON');
  }

  function resolveHorizontalColliders(nx, nz, footY = 0) {
    let outX = nx;
    let outZ = nz;
    const minDist = 1.1;
    for (let i = 0; i < solidColliders.length; i++) {
      const c = solidColliders[i];
      const dx = outX - c.x;
      const dz = outZ - c.z;
      const dist = Math.hypot(dx, dz);
      const minR = c.r + minDist;
      if (dist > 0.001 && dist < minR) {
        outX = c.x + (dx / dist) * minR;
        outZ = c.z + (dz / dist) * minR;
      }
    }
    for (let i = 0; i < solidBoxes.length; i++) {
      const b = solidBoxes[i];
      if (b.minY !== undefined && footY < b.minY) continue;
      if (b.maxY !== undefined && footY > b.maxY) continue;
      if (b.kind === 'cabinDoor' && cabinAnimator && cabinAnimator.state.doorOpen) continue;
      if (b.kind === 'southReachGate' && southReachAnimator && southReachAnimator.state.gateOpen) continue;
      if (b.kind === 'srDoor' && southReachAnimator && southReachAnimator.state[b.doorKey]) continue;
      if (b.kind === 'watchpostGate') {
        const wpAnim = watchpostAnimators.get(b.watchpostId);
        if (wpAnim && wpAnim.getState().gateOpen) continue;
      }
      const pad = 0.28;
      if (outX > b.minX - pad && outX < b.maxX + pad && outZ > b.minZ - pad && outZ < b.maxZ + pad) {
        const dl = outX - (b.minX - pad);
        const dr = (b.maxX + pad) - outX;
        const dt = outZ - (b.minZ - pad);
        const db = (b.maxZ + pad) - outZ;
        const m = Math.min(dl, dr, dt, db);
        if (m === dl) outX = b.minX - pad;
        else if (m === dr) outX = b.maxX + pad;
        else if (m === dt) outZ = b.minZ - pad;
        else outZ = b.maxZ + pad;
      }
    }
    // Check dense Dark Forest trunk colliders only near Dark Forest biome
    const { X, Y } = worldToMap(outX, outZ);
    if (X > 1400 && Y > 1100) {
      for (let i = 0; i < darkTreeColliders.length; i++) {
        const c = darkTreeColliders[i];
        const dx = outX - c.x;
        const dz = outZ - c.z;
        const dist = Math.hypot(dx, dz);
        const minR = c.r + 0.65;
        if (dist > 0.001 && dist < minR) {
          outX = c.x + (dx / dist) * minR;
          outZ = c.z + (dz / dist) * minR;
        }
      }
    }
    // Soft physical body separation between nearby Wardens (~0.85m)
    if (remotePlayers?.remotes) {
      const minBodyDist = 0.85;
      for (const ent of remotePlayers.remotes.values()) {
        if (!ent?.ranger?.root || ent.hp <= 0) continue;
        const rp = ent.ranger.root.position;
        if (Math.abs(footY - rp.y) > 1.8) continue;
        const dx = outX - rp.x;
        const dz = outZ - rp.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.001 && dist < minBodyDist) {
          outX = rp.x + (dx / dist) * minBodyDist;
          outZ = rp.z + (dz / dist) * minBodyDist;
        } else if (dist <= 0.001) {
          outX += minBodyDist;
        }
      }
    }
    return { x: outX, z: outZ };
  }

  // Initialize player at scenic spot (Pine Overlook)
  const spots = mapData.scenicSpots || {};
  const firstSpot = Array.isArray(spots) ? spots[0] : (spots.overlook || Object.values(spots)[0]);
  if (firstSpot) {
    jumpToMapCoords(firstSpot.X, firstSpot.Y, firstSpot.yaw, firstSpot.pitch, firstSpot.onTower);
  }

  function update(dt, elapsed, isModalOpen = false, fpsHint = 60, multiplayerCameras = null) {
    if (!entered) {
      // Elevate lobby overview camera well above nearby pine crowns so no branches clip into the title screen
      const sweep = Math.sin(elapsed * 0.14) * 18;
      const lx = player.pos.x + sweep;
      const lz = player.pos.z + 22;
      const clearY = Math.max(player.pos.y + 26, getTerrainHeightWorld(lx, lz) + 28);
      camera.position.set(lx, clearY + Math.sin(elapsed * 0.45) * 0.6, lz);
      camera.rotation.order = 'YXZ';
      camera.rotation.y = player.yaw + Math.sin(elapsed * 0.14) * 0.12;
      camera.rotation.x = -0.22;
    } else if (!isModalOpen) {
      _fwd.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
      _rgt.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
      const mx = (isActionHeld('moveRight') ? 1 : 0) - (isActionHeld('moveLeft') ? 1 : 0);
      const mz = (isActionHeld('moveForward') ? 1 : 0) - (isActionHeld('moveBackward') ? 1 : 0);

      if (sittingRock) {
        player.pos.set(sittingRock.x, sittingRock.topY + 1.05, sittingRock.z);
        player.vel.set(0, 0, 0);
      } else if (flyMode) {
        const spd = isActionHeld('sprint') ? 95 : 36;
        _flyDir.set(0, 0, 0).addScaledVector(_fwd, mz).addScaledVector(_rgt, mx);
        if (isActionHeld('jump') || isActionHeld('interact')) _flyDir.y += 1;
        if (isActionHeld('throwFlare') || isActionHeld('sitOrDive')) _flyDir.y -= 1;
        if (_flyDir.lengthSq() > 0) _flyDir.normalize();
        player.pos.addScaledVector(_flyDir, spd * dt);
        player.pos.x = Math.max(-MAP_W * 0.48, Math.min(MAP_W * 0.48, player.pos.x));
        player.pos.z = Math.max(-MAP_H * 0.48, Math.min(MAP_H * 0.48, player.pos.z));
        const gY = getTerrainHeightWorld(player.pos.x, player.pos.z) + 1.2;
        if (player.pos.y < gY) player.pos.y = gY;
      } else {
        const inWater = isWaterAtWorld(player.pos.x, player.pos.z);
        const sprint = isActionHeld('sprint');
        const speed = inWater ? 6.2 : (sprint ? 16.5 : 8.8);
        _flyDir.set(0, 0, 0).addScaledVector(_fwd, mz).addScaledVector(_rgt, mx);
        if (_flyDir.lengthSq() > 0) _flyDir.normalize();

        const resolved = resolveHorizontalColliders(
          player.pos.x + _flyDir.x * speed * dt,
          player.pos.z + _flyDir.z * speed * dt,
          player.pos.y - player.eyeHeight
        );
        player.pos.x = Math.max(-MAP_W * 0.48, Math.min(MAP_W * 0.48, resolved.x));
        player.pos.z = Math.max(-MAP_H * 0.48, Math.min(MAP_H * 0.48, resolved.z));

        // Footstep cadence sound trigger while moving on solid ground
        if (player.onGround && !inWater && (mx !== 0 || mz !== 0)) {
          stepAcc += dt;
          const interval = sprint ? 0.30 : 0.48;
          if (stepAcc >= interval) {
            stepAcc = 0;
            onAudioEvent('footstep', sprint);
          }
        } else {
          stepAcc = 0.25;
        }

        // Fixed-step vertical gravity/swimming integration (identical jump height across 30/60/144 Hz)
        physAcc += Math.min(dt, 0.05);
        while (physAcc >= PHYS_STEP) {
          physAcc -= PHYS_STEP;
          if (inWater && (player.pos.y - player.eyeHeight) < WATER_LEVEL - 0.35) {
            if (isActionHeld('jump')) player.vel.y = 4.4;
            else if (isActionHeld('sitOrDive')) player.vel.y = -4.2;
            else player.vel.y = Math.max(-2.2, player.vel.y - 5.2 * PHYS_STEP);
            player.onGround = false;
          } else {
            if (isActionHeld('jump') && player.onGround) {
              player.vel.y = 8.4;
              player.onGround = false;
            }
            player.vel.y -= 22.0 * PHYS_STEP;
          }
          player.pos.y += player.vel.y * PHYS_STEP;
        }

        const walkY = getWalkableY(player.pos.x, player.pos.z, player.pos.y - player.eyeHeight);
        const minEyeY = walkY + player.eyeHeight;
        if (player.pos.y <= minEyeY) {
          player.pos.y = minEyeY;
          player.vel.y = 0;
          player.onGround = true;
        } else if (!inWater) {
          player.onGround = false;
        }
      }

      camera.position.copy(player.pos);
      camera.rotation.order = 'YXZ';
      camera.rotation.y = player.yaw;
      camera.rotation.x = player.pitch;
    }

    const groundY = getTerrainHeightWorld(camera.position.x, camera.position.z);
    const isUnderwater = river ? river.updateUnderwater(dt, camera.position) : false;
    skySystem.setUnderwater(isUnderwater ? 1.0 : 0.0);

    // Biome-driven mood synchronization (each biome has its own matching theme & grass color)
    if (autoBiomeMood) {
      const { X, Y } = worldToMap(camera.position.x, camera.position.z);
      const bio = terrain.getBiomeWeights(X, Y);
      const riv = terrain.getRiverInfo(X, Y);
      const dLake = Math.hypot(X - terrain.LAKE.X, Y - terrain.LAKE.Y);
      let targetMood = 0; // Golden Sunset (Meadows / Aspen / Default)
      if (bio.darkForest > 0.40) targetMood = 4;        // Twilight Mist
      else if (bio.burned > 0.40) targetMood = 2;       // Fiery Dusk
      else if (bio.copper > 0.40) targetMood = 5;       // Crimson Twilight
      else if (bio.highland > 0.40 || groundY > 44) targetMood = 1; // Alpine Day
      else if (dLake < terrain.LAKE.R + 75 || riv.dist < riv.halfW + 32) targetMood = 3; // Cool Morning

      skySystem.blendToMood(targetMood, dt, {
        grassUniforms: grass.grassUniforms,
        waterUniforms: river ? river.waterUniforms : null,
        renderer: rendererRef
      });
    }

    skySystem.update(elapsed, camera.position);
    grass.update(camera.position, player.pos.y - player.eyeHeight);
    if (foliageDetail === 'Low') {
      grass.grassMesh.visible = false;
    } else if (foliageDetail === 'Medium') {
      grass.grassMesh.visible = (camera.position.y - (player.pos.y - player.eyeHeight)) < 55;
    }

    if (viewmodel) {
      const moving = entered && !isModalOpen && (isActionHeld('moveForward') || isActionHeld('moveBackward') || isActionHeld('moveLeft') || isActionHeld('moveRight'));
      const sprinting = isActionHeld('sprint');
      viewmodel.setVisible(entered && !isModalOpen);
      viewmodel.syncLighting(
        skySystem.dirLight?.color?.getHex?.(),
        skySystem.dirLight?.intensity,
        skySystem.hemiLight?.color?.getHex?.(),
        skySystem.hemiLight?.intensity
      );
      viewmodel.update(dt, elapsed, {
        yaw: player.yaw,
        pitch: player.pitch,
        moving,
        sprinting,
        downed: getLocalHp() <= 0
      });
    } else if (carbine && carbine.root) {
      carbine.root.visible = entered && !isModalOpen;
      if (carbineAnim && carbine.root.visible) {
        const off = carbineAnim.update(dt);
        const moving = entered && (keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD);
        const bobX = moving ? Math.sin(elapsed * 8) * 0.008 : Math.sin(elapsed * 1.6) * 0.002;
        const bobY = moving ? Math.abs(Math.cos(elapsed * 8)) * 0.01 : Math.cos(elapsed * 1.6) * 0.002;
        carbine.root.position.set(0.24 + bobX, -0.21 - bobY, -0.38);
        if (off) {
          carbine.root.position.x += off.recoilZ * 0.15;
        }
      }
    }

    if (connection) {
      connection.updateSolo(dt);
      if (entered) {
        netSyncAcc += dt;
        if (netSyncAcc >= 0.05) {
          netSyncAcc = 0;
          const { X, Y } = worldToMap(player.pos.x, player.pos.z);
          const moving = isActionHeld('moveForward') || isActionHeld('moveBackward') || isActionHeld('moveLeft') || isActionHeld('moveRight');
          const sprint = isActionHeld('sprint');
          connection.sendPlayerState({
            X: Math.round(X * 100) / 100,
            Y: Math.round(Y * 100) / 100,
            y: Math.round((player.pos.y - player.eyeHeight) * 100) / 100,
            yaw: Math.round(player.yaw * 100) / 100,
            pitch: Math.round(player.pitch * 100) / 100,
            anim: moving ? (sprint ? 'Run' : 'Walk') : 'Idle',
            firing: justFired
          });
          justFired = false;
        }
      }
    }

    if (monsterManager) monsterManager.update(dt);
    if (effectsSystem) effectsSystem.update(dt, elapsed);
    if (remotePlayers) remotePlayers.update(dt, camera.position);
    let interactLabel = '';
    const activeHit = entered && !isModalOpen
      ? (raycastInteractable(0, 0) || findNearbyInteractable())
      : null;

    if (cabinAnimator) {
      const activeCabinItem = activeHit && activeHit.kind === 'cabin' ? activeHit.item : null;
      cabinAnimator.update(dt, elapsed, activeCabinItem);
      if (activeCabinItem) interactLabel = cabinAnimator.getInteractLabel(activeCabinItem);
    }
    if (southReachAnimator) {
      const activeSrItem = activeHit && activeHit.kind === 'southReach' ? activeHit.item : null;
      southReachAnimator.update(dt, elapsed, activeSrItem);
      if (activeSrItem) interactLabel = southReachAnimator.getInteractLabel(activeSrItem);
    }
    if (airfieldAnimator && airfield && camera.position.distanceToSquared(airfield.pos) < 420 * 420) {
      airfieldAnimator.update(dt, elapsed);
    }
    for (let i = 0; i < watchposts.length; i++) {
      const wp = watchposts[i];
      const wpAnim = watchpostAnimators.get(wp.info.id);
      if (!wpAnim) continue;
      const activeWpItem = activeHit && activeHit.kind === 'watchpost' && activeHit.wp === wp ? activeHit.item : null;
      wpAnim.setActiveInteractable(activeWpItem);
      if (activeWpItem) interactLabel = activeWpItem.getLabel();
      if (camera.position.distanceToSquared(wp.pos) < 220 * 220 || activeWpItem) {
        wpAnim.update(dt, elapsed);
      }
    }

    let visibleTerrain = terrain.chunks.length;
    let visibleTrees = forest.totalTrees;
    if (culler) {
      const views = multiplayerCameras && multiplayerCameras.length ? multiplayerCameras : [camera];
      culler.update(views);
      visibleTerrain = terrain.updateVisibility(culler, maxRenderDist);
      visibleTrees = forest.updateVisibility(culler, maxRenderDist);
    }

    let pixelRatio = 1.0;
    if (pixelController) {
      pixelRatio = pixelController.update(elapsed, camera, groundY, fpsHint);
    }

    return {
      visibleTerrain,
      visibleTrees,
      pixelRatio,
      interactLabel,
      isUnderwater,
      activeMoodIdx: skySystem.getCurrentMood(),
      flaresLeft
    };
  }

  function resetForLobby() {
    entered = false;
    flyMode = false;
    sittingRock = null;
    climbedRock = null;
    flaresLeft = 2;
    justFired = false;
    for (const k of Object.keys(keys)) keys[k] = false;
    if (viewmodel) viewmodel.setVisible(false);
    if (firstSpot) {
      jumpToMapCoords(firstSpot.X, firstSpot.Y, firstSpot.yaw, firstSpot.pitch, firstSpot.onTower);
    }
  }

  return {
    player,
    keys,
    get entered() { return entered; },
    set entered(v) { entered = v; },
    get flyMode() { return flyMode; },
    get autoBiomeMood() { return autoBiomeMood; },
    setAutoBiomeMood: v => { autoBiomeMood = Boolean(v); },
    setKeybinds,
    setMaxRenderDist,
    setFoliageDetail,
    resetForLobby,
    jumpToMapCoords,
    teleportScenic,
    interactAtCrosshair,
    interactOrClimb,
    climbNearestRock,
    toggleRockSit,
    toggleFly,
    shootCarbine,
    reloadCarbine,
    sprayWater,
    throwFlare,
    spawnDevMonsters,
    spawnDevFire,
    getFlaresLeft: () => flaresLeft,
    update
  };
}
