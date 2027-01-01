import * as THREE from 'three';
import { createSkitter } from '../../assets/monsters/skitter/skitter.model.js';
import { createSkitterAnimator } from '../../assets/monsters/skitter/skitter.anim.js';
import { createEmber } from '../../assets/monsters/ember/ember.model.js';
import { createEmberAnimator } from '../../assets/monsters/ember/ember.anim.js';
import { createAshKing } from '../../assets/monsters/ash_king/ash_king.model.js';
import { createAshKingAnimator } from '../../assets/monsters/ash_king/ash_king.anim.js';

/**
 * Manages client-side 3D monster instances (Skitter 0.9m, Ember 2.2m, Ash King 9.0m),
 * IK animations, water-dulled Ember state, flare recoil, and raycast hitboxes.
 */
export function createMonsterManager(scene, terrain) {
  const { mapToWorld, getTerrainHeightMap } = terrain;
  const root = new THREE.Group();
  root.name = 'Monsters';
  scene.add(root);

  const active = new Map(); // id -> { data, wrapper, asset, anim, targetPos, targetYaw, wasGlowing }

  function createEntity(m) {
    const wrapper = new THREE.Group();
    let asset;
    let anim;

    if (m.type === 'skitter') {
      asset = createSkitter();
      asset.root.rotation.y = -Math.PI / 2; // Align +X forward to +Z
      anim = createSkitterAnimator(asset, { demoMotion: false });
    } else if (m.type === 'ember') {
      asset = createEmber();
      anim = createEmberAnimator(asset, { effectsParent: root });
    } else {
      asset = createAshKing();
      anim = createAshKingAnimator(asset, { effectsParent: root });
    }

    // Tag all meshes for Carbine raycast hit detection
    asset.root.traverse(obj => {
      if (obj.isMesh) {
        obj.userData.monsterId = m.id;
        obj.userData.monsterType = m.type;
      }
    });

    wrapper.add(asset.root);
    const { x, z } = mapToWorld(m.X, m.Y);
    const y = getTerrainHeightMap(m.X, m.Y);
    wrapper.position.set(x, y, z);
    wrapper.rotation.y = m.yaw || 0;
    root.add(wrapper);

    return {
      data: m,
      wrapper,
      asset,
      anim,
      targetPos: new THREE.Vector3(x, y, z),
      targetYaw: m.yaw || 0,
      wasGlowing: m.glowing
    };
  }

  function syncSnapshot(monsterList) {
    const seen = new Set();
    for (const m of monsterList) {
      seen.add(m.id);
      let ent = active.get(m.id);
      if (!ent) {
        ent = createEntity(m);
        active.set(m.id, ent);
      } else {
        ent.data = m;
        const { x, z } = mapToWorld(m.X, m.Y);
        const y = getTerrainHeightMap(m.X, m.Y);
        ent.targetPos.set(x, y, z);
        ent.targetYaw = m.yaw || 0;
      }

      if (m.type === 'ember' && ent.wasGlowing && !m.glowing) {
        ent.anim.hitByWater();
      }
      ent.wasGlowing = m.glowing;

      if (m.state && ent.anim.getMode() !== m.state) {
        if (m.type === 'ash_king' && m.state === 'Die') {
          ent.anim.setMode('Collapse');
        } else {
          ent.anim.setMode(m.state);
        }
      }
    }

    for (const [id, ent] of active) {
      if (!seen.has(id)) {
        root.remove(ent.wrapper);
        active.delete(id);
      }
    }
  }

  function resetSmoothing() {
    for (const ent of active.values()) {
      ent.wrapper.position.copy(ent.targetPos);
      ent.wrapper.rotation.y = ent.targetYaw;
    }
  }

  function update(dt) {
    // Frame-rate-independent exponential smoothing
    const k = 1 - Math.exp(-10 * Math.min(dt, 0.1));
    for (const ent of active.values()) {
      ent.wrapper.position.lerp(ent.targetPos, k);
      let dy = ent.targetYaw - ent.wrapper.rotation.y;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      ent.wrapper.rotation.y += dy * k;
      ent.anim.update(dt);
    }
  }

  function clearAll() {
    for (const ent of active.values()) root.remove(ent.wrapper);
    active.clear();
  }

  return {
    root,
    active,
    syncSnapshot,
    resetSmoothing,
    clearAll,
    update
  };
}
