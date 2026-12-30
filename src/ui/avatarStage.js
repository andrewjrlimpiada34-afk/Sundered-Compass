import * as THREE from 'three';
import { assets } from '../core/assets.js';
import { WaterHairEmitter } from '../world/waterHairVfx.js';

const HERO_LAYOUT = [
  { id: 'scout', x: -2.46, plinth: '/assets/models/props/plinth_kael.glb', baseRot: 0.14 },
  { id: 'tinker', x: -0.82, plinth: '/assets/models/props/plinth_bram.glb', baseRot: 0.07 },
  { id: 'mariner', x: 0.82, plinth: '/assets/models/props/plinth_sera.glb', baseRot: -0.07 },
  { id: 'naturalist', x: 2.46, plinth: '/assets/models/props/plinth_lyra.glb', baseRot: -0.18 },
];

/**
 * Picture-1 Cinematic Full-Screen 4-Hero Hex-Pedestal 3D Stage.
 * Renders Kael, Bram, Sera (with live upward-flowing WaterHairEmitter!), and Lyra
 * simultaneously side-by-side on their 4 custom flat-shaded biome hex plinths.
 * Supports:
 *   - Smooth spotlight + gentle hero elevation/glow on the selected Wayfarer
 *   - Drag-to-rotate the active selected Wayfarer on their plinth
 *   - Zero stacked-hat race bugs via per-slot monotonic async guards
 */
export class AvatarStageRenderer {
  constructor(canvas, state) {
    this.canvas = canvas;
    this.state = state;
    this.active = false;
    this._rafId = null;
    this._lastTime = 0;
    this._loadPromise = null;
    this._slots = new Map(); // avatarId -> { group, turntable, modelRoot, bodyMeshes, mixer, ... }

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 45);
    this.camera.position.set(0, 1.48, 6.95);
    this.camera.lookAt(0, 0.94, 0);

    // Picture-1 dramatic warm golden-peach key light + cool deep-sapphire rim bounce
    const keySun = new THREE.DirectionalLight('#FFE5BE', 2.45);
    keySun.position.set(4.5, 6.0, 5.5);
    this.scene.add(keySun);

    const rimLight = new THREE.DirectionalLight('#5BD4DF', 1.15);
    rimLight.position.set(-4.5, 3.8, -4.2);
    this.scene.add(rimLight);

    this.scene.add(new THREE.HemisphereLight('#7AD3E0', '#0A1E3D', 1.02));
    this.scene.add(new THREE.AmbientLight('#091936', 0.42));

    // Active hero warm golden spotlight gliding smoothly to the selected plinth!
    this.focusLight = new THREE.PointLight('#FFD782', 3.4, 5.5, 1.6);
    this.focusLight.position.set(-2.46, 2.35, 1.5);
    this.scene.add(this.focusLight);
    this._focusTargetX = -2.46;

    // Selection ring glow orbiting beneath the focused hex plinth
    const ringGeo = new THREE.RingGeometry(0.95, 1.08, 6);
    ringGeo.rotateX(-Math.PI / 2);
    ringGeo.rotateY(Math.PI / 6);
    this.selectRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: '#F3BA42',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      })
    );
    this.selectRing.position.set(-2.46, -0.22, 0);
    this.scene.add(this.selectRing);

    this._dragging = false;
    this._lastX = 0;
    this._bindDrag();
  }

  _bindDrag() {
    this.canvas.addEventListener('pointerdown', (e) => {
      this._dragging = true;
      this._lastX = e.clientX;
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this._dragging) return;
      const dx = e.clientX - this._lastX;
      this._lastX = e.clientX;
      const activeId = this.state.data.avatarId;
      const slot = this._slots.get(activeId);
      if (slot) {
        slot.userSpin += dx * 0.012;
      }
    });
    const end = () => {
      this._dragging = false;
    };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
  }

  async ensureLoaded() {
    if (this._slots.size === HERO_LAYOUT.length) return;
    if (this._loadPromise) return this._loadPromise;

    this._loadPromise = (async () => {
      await Promise.all(
        HERO_LAYOUT.map(async (entry, idx) => {
          const avatarDef = this.state.getAvatar(entry.id);
          const group = new THREE.Group();
          group.position.set(entry.x, 0.0, 0.0);
          this.scene.add(group);

          const turntable = new THREE.Group();
          turntable.rotation.y = entry.baseRot;
          group.add(turntable);

          // Load custom flat-shaded biome hex plinth
          try {
            const plinth = await assets.cloneStaticModel(entry.plinth, {
              castShadow: false,
              receiveShadow: false,
            });
            turntable.add(plinth);
          } catch {
            // Procedural hex fallback if plinth unavailable
            const fallbackHex = new THREE.Mesh(
              new THREE.CylinderGeometry(0.86, 0.92, 0.24, 6),
              new THREE.MeshStandardMaterial({ color: '#7D996B', flatShading: true, roughness: 0.92 })
            );
            fallbackHex.position.y = -0.12;
            turntable.add(fallbackHex);
          }

          // Load shared rigged humanoid standing flush on top of plinth (Y = 0)
          const { scene: model, animations } = await assets.cloneRiggedModel(
            '/assets/models/characters/avatar_base.glb',
            { castShadow: false, receiveShadow: false }
          );
          const bodyMeshes = [];
          model.traverse((n) => {
            if (n.isMesh) bodyMeshes.push(n);
          });
          turntable.add(model);

          const mixer = new THREE.AnimationMixer(model);
          const idleClip = animations.find((a) => a.name.toLowerCase().includes('idle')) || animations[0];
          if (idleClip) {
            const action = mixer.clipAction(idleClip);
            action.play();
            // Stagger idle breathing phase so all 4 heroes feel alive independently!
            mixer.update(idx * 0.42);
          }

          const slot = {
            id: entry.id,
            x: entry.x,
            baseRot: entry.baseRot,
            userSpin: 0,
            phase: idx * 1.45,
            flourishT: 0,
            group,
            turntable,
            modelRoot: model,
            bodyMeshes,
            mixer,
            avatarDef,
            headBone: model.getObjectByName('Head'),
            hatSlot: model.getObjectByName('socket_head'),
            faceSlot: model.getObjectByName('socket_face') || model.getObjectByName('Head'),
            packSlot: model.getObjectByName('socket_back'),
            handRSlot: model.getObjectByName('socket_hand_r'),
            handLSlot: model.getObjectByName('socket_hand_l'),
            waterHair: null,
            seq: 0,
          };
          this._slots.set(entry.id, slot);
          await this._applySlotAppearance(slot, entry.id === this.state.data.avatarId);
        })
      );
      this._updateFocusTargets();
    })();
    return this._loadPromise;
  }

  _clearNode(node) {
    if (!node) return;
    for (let i = node.children.length - 1; i >= 0; i--) {
      node.remove(node.children[i]);
    }
  }

  async _applySlotAppearance(slot, useEquippedCosmetics) {
    const seq = ++slot.seq;
    const avatar = slot.avatarDef;
    const tints = this.state.avatarsData.cosmetics.tints;
    const hats = this.state.avatarsData.cosmetics.hats;
    const packs = this.state.avatarsData.cosmetics.backpacks;

    const cos = useEquippedCosmetics ? this.state.data.cosmetics : avatar.defaultCosmetics;
    const tint = tints.find((t) => t.id === cos.tintId) || tints[0];
    const hatDef = hats.find((h) => h.id === cos.hatId);
    const packDef = packs.find((p) => p.id === cos.backpackId);
    const facePath = avatar?.appearance?.faceModelPath || null;
    const rightWeaponPath = avatar?.basicAttack?.rightWeaponPath || null;
    const leftWeaponPath = avatar?.basicAttack?.leftWeaponPath || null;

    const [tintedMat, faceMesh, hatMesh, packMesh, rightWep, leftWep] = await Promise.all([
      assets.getTintedAvatarMaterial(tint),
      facePath ? assets.cloneStaticModel(facePath, { castShadow: false, receiveShadow: false }) : null,
      hatDef?.modelPath ? assets.cloneStaticModel(hatDef.modelPath, { castShadow: false, receiveShadow: false }) : null,
      packDef?.modelPath ? assets.cloneStaticModel(packDef.modelPath, { castShadow: false, receiveShadow: false }) : null,
      rightWeaponPath ? assets.cloneStaticModel(rightWeaponPath, { castShadow: false, receiveShadow: false }) : null,
      leftWeaponPath ? assets.cloneStaticModel(leftWeaponPath, { castShadow: false, receiveShadow: false }) : null,
    ]);

    if (seq !== slot.seq) return;

    for (const mesh of slot.bodyMeshes) {
      mesh.material = tintedMat;
    }

    if (slot.waterHair) {
      slot.waterHair.dispose();
      slot.waterHair = null;
    }
    this._clearNode(slot.faceSlot);
    if (slot.faceSlot && faceMesh) slot.faceSlot.add(faceMesh);
    if (slot.faceSlot && avatar?.appearance?.upwardWaterHair) {
      slot.waterHair = new WaterHairEmitter(16);
      slot.faceSlot.add(slot.waterHair.group);
    }

    this._clearNode(slot.hatSlot);
    if (slot.hatSlot && hatMesh) slot.hatSlot.add(hatMesh);

    this._clearNode(slot.packSlot);
    if (slot.packSlot && packMesh) slot.packSlot.add(packMesh);

    this._clearNode(slot.handRSlot);
    if (slot.handRSlot && rightWep) slot.handRSlot.add(rightWep);

    this._clearNode(slot.handLSlot);
    if (slot.handLSlot && leftWep) slot.handLSlot.add(leftWep);
  }

  triggerSelectFlourish(avatarId) {
    const slot = this._slots.get(avatarId || this.state.data.avatarId);
    if (!slot) return;
    slot.flourishT = 1.0;
    this._updateFocusTargets();
  }

  _updateFocusTargets() {
    const activeId = this.state.data.avatarId;
    const activeSlot = this._slots.get(activeId);
    if (activeSlot) {
      this._focusTargetX = activeSlot.x;
    }
  }

  async syncAppearance() {
    await this.ensureLoaded();
    this._updateFocusTargets();
    const activeId = this.state.data.avatarId;
    await Promise.all(
      Array.from(this._slots.values()).map((slot) =>
        this._applySlotAppearance(slot, slot.id === activeId)
      )
    );
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(Math.floor(rect.width), 320);
    const h = Math.max(Math.floor(rect.height), 240);
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;
    // Dynamically pull camera back slightly on narrower mobile/portrait viewports so all 4 heroes fit cleanly!
    const dist = aspect < 1.35 ? 8.6 : aspect < 1.65 ? 7.65 : 6.75;
    this.camera.position.z = dist;
    this.camera.updateProjectionMatrix();
  }

  start() {
    if (this.active) return;
    this.active = true;
    this.resize();
    this._lastTime = performance.now();
    this._tick(this._lastTime);
  }

  stop() {
    this.active = false;
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  _tick = (now) => {
    if (!this.active) return;
    this._rafId = requestAnimationFrame(this._tick);
    const dt = Math.min((now - this._lastTime) * 0.001, 0.05);
    this._lastTime = now;

    const activeId = this.state.data.avatarId;
    this.focusLight.position.x = THREE.MathUtils.lerp(this.focusLight.position.x, this._focusTargetX, Math.min(1, dt * 8));
    this.selectRing.position.x = this.focusLight.position.x;
    this.selectRing.rotation.y += dt * 0.35;

    // Gentle camera tracking toward focused hero while keeping all 4 heroes cleanly in frame
    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, this._focusTargetX * 0.14, Math.min(1, dt * 5));
    this.camera.lookAt(this._focusTargetX * 0.08, 0.90, 0);

    const tSec = now * 0.001;
    for (const slot of this._slots.values()) {
      slot.mixer.update(dt);
      if (slot.waterHair) slot.waterHair.update(dt);
      const isSelected = slot.id === activeId;
      const targetZ = isSelected ? 0.42 : 0.0;
      const targetScale = isSelected ? 1.07 : 0.97;
      slot.group.position.z = THREE.MathUtils.lerp(slot.group.position.z, targetZ, Math.min(1, dt * 7));
      const nextS = THREE.MathUtils.lerp(slot.group.scale.x, targetScale, Math.min(1, dt * 7));
      slot.group.scale.setScalar(nextS);

      // Selection flourish impulse decay (snappy celebratory stance & weapon lift!)
      if (slot.flourishT > 0) {
        slot.flourishT = Math.max(0, slot.flourishT - dt * 1.45);
      }
      const fl = Math.sin(slot.flourishT * Math.PI);

      // Distinct per-hero idle personality overlaid cleanly atop 96-frame skeletal anim_idle!
      const p = tSec + slot.phase;
      let bobY = 0;
      let bodyRoll = 0;
      let bodyPitch = 0;
      let rWepX = 0;
      let rWepZ = 0;
      let lWepX = 0;
      let headYaw = 0;
      let headTilt = 0;

      if (slot.id === 'scout') {
        // Kael: nimble agile weight-bounce + crisp twin climbing pick wrist check
        bobY = Math.abs(Math.sin(p * 2.15)) * 0.018 + fl * 0.065;
        bodyRoll = Math.sin(p * 1.35) * 0.028;
        rWepX = Math.sin(p * 2.4) * 0.14 - fl * 0.45;
        lWepX = Math.cos(p * 2.4) * 0.14 - fl * 0.38;
        headYaw = Math.sin(p * 0.72) * 0.12;
      } else if (slot.id === 'tinker') {
        // Bram: deep steady craftsman breath + periodic Brass Wrench-Hammer heft
        bobY = Math.sin(p * 1.25) * 0.010 + fl * 0.035;
        bodyPitch = Math.sin(p * 1.25) * 0.022;
        rWepX = Math.sin(p * 1.45) * 0.09 - fl * 0.52;
        rWepZ = Math.cos(p * 1.15) * 0.06;
        headYaw = Math.sin(p * 0.55) * 0.09;
      } else if (slot.id === 'mariner') {
        // Sera: rhythmic oceanic sway + Gilded Tide Spear poise + water hair flow
        bobY = Math.sin(p * 1.75) * 0.016 + fl * 0.055;
        bodyRoll = Math.sin(p * 1.1) * 0.038;
        rWepX = Math.sin(p * 1.75 + 0.5) * 0.11 - fl * 0.48;
        rWepZ = Math.sin(p * 1.1) * 0.07;
        headYaw = Math.sin(p * 0.65) * 0.10;
      } else {
        // Lyra: soft meadow sway + curious head tilt + gentle recurve shortbow poise
        bobY = Math.sin(p * 1.55) * 0.013 + fl * 0.05;
        bodyRoll = Math.sin(p * 0.95) * 0.032;
        lWepX = Math.sin(p * 1.55) * 0.12 - fl * 0.42;
        headYaw = Math.sin(p * 0.85) * 0.14;
        headTilt = Math.cos(p * 0.85) * 0.08;
      }

      slot.modelRoot.position.y = bobY;
      slot.modelRoot.rotation.z = bodyRoll;
      slot.modelRoot.rotation.x = bodyPitch;
      if (slot.handRSlot) {
        slot.handRSlot.rotation.x = rWepX;
        slot.handRSlot.rotation.z = rWepZ;
      }
      if (slot.handLSlot) {
        slot.handLSlot.rotation.x = lWepX;
      }
      if (slot.faceSlot) {
        slot.faceSlot.rotation.y = headYaw;
        slot.faceSlot.rotation.z = headTilt;
      }

      if (!isSelected) {
        slot.userSpin = THREE.MathUtils.lerp(slot.userSpin, 0, Math.min(1, dt * 4));
      }
      const idleSway = isSelected && !this._dragging ? Math.sin(tSec * 1.1) * 0.12 + fl * 0.22 : 0;
      slot.turntable.rotation.y = slot.baseRot + slot.userSpin + idleSway;
    }

    this.selectRing.scale.setScalar(1.0 + Math.sin(tSec * 3.2) * 0.035);
    this.renderer.render(this.scene, this.camera);
  };
}
