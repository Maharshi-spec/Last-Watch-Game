import * as THREE from 'three';
import { createWardenCabinAnimator } from '../buildings/cabin/cabin.anim.js';

/**
 * Create valley player locomotion, collision, rock climbing/sitting, fly mode,
 * front-view culling, and adaptive pixel scaling controller (supports 1 or more cameras).
 */
export function createValleyController(world, camera, options = {}) {
  const {
    mapData,
    skySystem,
    terrain,
    forest,
    grass,
    walkableBoxes,
    walkableRamps,
    solidColliders,
    solidBoxes = [],
    wardenCabin,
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
  const maxRenderDist = options.maxRenderDist ?? 1950;
  const onToast = options.onToast || (() => {});
  const onOpenJournal = options.onOpenJournal || (() => onToast("Warden's Journal (Day 14): \"Keep the porch lantern lit after dusk.\""));
  const onCycleTime = options.onCycleTime || (() => {});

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

  function findNearbyCabinInteractable() {
    if (!wardenCabin || !cabinAnimator) return null;
    wardenCabin.asset.root.updateMatrixWorld();
    wardenCabin.asset.root.worldToLocal(_localPlayer.copy(player.pos));
    if (Math.abs(_localPlayer.x) > 8.5 || Math.abs(_localPlayer.z) > 6.5) return null;
    let best = null;
    let bestDist = Infinity;
    for (const it of wardenCabin.asset.interactables) {
      const dx = _localPlayer.x - it.anchor.x;
      const dy = _localPlayer.y - it.anchor.y;
      const dz = _localPlayer.z - it.anchor.z;
      const horiz = Math.hypot(dx, dz);
      if (horiz < it.radius && Math.abs(dy) < 2.6 && horiz < bestDist) {
        best = it;
        bestDist = horiz;
      }
    }
    return best;
  }

  function raycastCabinInteractable(ndcX = 0, ndcY = 0) {
    if (!wardenCabin || !cabinAnimator) return null;
    if (camera.position.distanceTo(wardenCabin.pos) > 22) return null;
    _ndc.set(ndcX, ndcY);
    _raycaster.setFromCamera(_ndc, camera);
    const hits = _raycaster.intersectObjects(wardenCabin.asset.cabinRoot.children, true);
    for (const h of hits) {
      if (h.distance > 12) break;
      if (h.object.userData && h.object.userData.interactId) {
        return wardenCabin.asset.interactables.find(it => it.id === h.object.userData.interactId) || null;
      }
    }
    return null;
  }

  function interactAtCrosshair(ndcX = 0, ndcY = 0) {
    const hit = raycastCabinInteractable(ndcX, ndcY) || findNearbyCabinInteractable();
    if (hit && cabinAnimator) {
      cabinAnimator.triggerInteract(hit.id);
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
    return best;
  }

  function jumpToMapCoords(X, Y, yaw = player.yaw, pitch = player.pitch, onTower = false, label = '') {
    const { x, z } = mapToWorld(X, Y);
    const groundY = getTerrainHeightWorld(x, z);
    const deckH = mapData.sizes?.watchpost?.towerHeight ?? 12.0;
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

  function toggleFly() {
    flyMode = !flyMode;
    sittingRock = null;
    climbedRock = null;
    player.vel.set(0, 0, 0);
    onToast(flyMode ? 'Aerial Fly Mode ON (E/Q up/down, Shift fast)' : 'Ground Walk Mode ON');
  }

  function resolveHorizontalColliders(nx, nz) {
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
      if (b.kind === 'cabinDoor' && cabinAnimator && cabinAnimator.state.doorOpen) continue;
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
      camera.position.copy(player.pos);
      camera.position.y += Math.sin(elapsed * 0.5) * 0.14;
      camera.rotation.order = 'YXZ';
      camera.rotation.y = player.yaw + Math.sin(elapsed * 0.18) * 0.08;
      camera.rotation.x = player.pitch;
    } else if (!isModalOpen) {
      _fwd.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
      _rgt.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
      const mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
      const mz = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);

      if (sittingRock) {
        player.pos.set(sittingRock.x, sittingRock.topY + 1.05, sittingRock.z);
        player.vel.set(0, 0, 0);
      } else if (flyMode) {
        const spd = (keys.ShiftLeft || keys.ShiftRight) ? 95 : 36;
        _flyDir.set(0, 0, 0).addScaledVector(_fwd, mz).addScaledVector(_rgt, mx);
        if (keys.Space || keys.KeyE) _flyDir.y += 1;
        if (keys.KeyQ || keys.KeyC) _flyDir.y -= 1;
        if (_flyDir.lengthSq() > 0) _flyDir.normalize();
        player.pos.addScaledVector(_flyDir, spd * dt);
        player.pos.x = Math.max(-MAP_W * 0.48, Math.min(MAP_W * 0.48, player.pos.x));
        player.pos.z = Math.max(-MAP_H * 0.48, Math.min(MAP_H * 0.48, player.pos.z));
        const gY = getTerrainHeightWorld(player.pos.x, player.pos.z) + 1.2;
        if (player.pos.y < gY) player.pos.y = gY;
      } else {
        const inWater = isWaterAtWorld(player.pos.x, player.pos.z);
        const sprint = keys.ShiftLeft || keys.ShiftRight;
        const speed = inWater ? 6.2 : (sprint ? 16.5 : 8.8);
        _flyDir.set(0, 0, 0).addScaledVector(_fwd, mz).addScaledVector(_rgt, mx);
        if (_flyDir.lengthSq() > 0) _flyDir.normalize();

        const resolved = resolveHorizontalColliders(
          player.pos.x + _flyDir.x * speed * dt,
          player.pos.z + _flyDir.z * speed * dt
        );
        player.pos.x = Math.max(-MAP_W * 0.48, Math.min(MAP_W * 0.48, resolved.x));
        player.pos.z = Math.max(-MAP_H * 0.48, Math.min(MAP_H * 0.48, resolved.z));

        if (keys.Space && player.onGround) {
          player.vel.y = 8.4;
          player.onGround = false;
        }
        player.vel.y -= 22.0 * dt;
        player.pos.y += player.vel.y * dt;

        const walkY = getWalkableY(player.pos.x, player.pos.z, player.pos.y - player.eyeHeight);
        const minEyeY = (inWater ? Math.max(walkY, WATER_LEVEL - 0.55) : walkY) + player.eyeHeight;
        if (player.pos.y <= minEyeY) {
          player.pos.y = minEyeY;
          player.vel.y = 0;
          player.onGround = true;
        } else {
          player.onGround = false;
        }
      }

      camera.position.copy(player.pos);
      camera.rotation.order = 'YXZ';
      camera.rotation.y = player.yaw;
      camera.rotation.x = player.pitch;
    }

    const groundY = getTerrainHeightWorld(camera.position.x, camera.position.z);
    skySystem.update(elapsed, camera.position);
    grass.update(camera.position, player.pos.y - player.eyeHeight);
    let interactLabel = '';
    if (cabinAnimator) {
      const activeCabinItem = entered && !isModalOpen
        ? (raycastCabinInteractable(0, 0) || findNearbyCabinInteractable())
        : null;
      cabinAnimator.update(dt, elapsed, activeCabinItem);
      if (activeCabinItem) interactLabel = cabinAnimator.getInteractLabel(activeCabinItem);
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

    return { visibleTerrain, visibleTrees, pixelRatio, interactLabel };
  }

  return {
    player,
    keys,
    get entered() { return entered; },
    set entered(v) { entered = v; },
    get flyMode() { return flyMode; },
    jumpToMapCoords,
    teleportScenic,
    interactAtCrosshair,
    interactOrClimb,
    climbNearestRock,
    toggleRockSit,
    toggleFly,
    update
  };
}
