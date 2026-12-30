import * as THREE from 'three';
import { assets } from '../core/assets.js';
import { WaterHairEmitter } from '../world/waterHairVfx.js';

/**
 * Live Rotating 3D Preview Renderer for the Avatar Selector Screen.
 * Renders the rigged avatar_base.glb with:
 *   - Monotonic async generation guard (prevents stacked hats on rapid clicks!)
 *   - Unique per-hero flat-shaded face & hairstyle (Kael, Bram, Sera, Lyra)
 *   - Sera's live upward-flowing animated water-hair droplets (WaterHairEmitter)
 *   - Signature hero weapons (Twin Daggers, Brass Wrench-Hammer, Tide Orb, Shortbow)
 *   - Live outfit tinting, optional headgear, and backpack attachments
 */
export class AvatarPreviewRenderer {
  constructor(canvas, state) {
    this.canvas = canvas;
    this.state = state;
    this.active = false;
    this._rafId = null;
    this._lastTime = 0;
    this._appearanceSeq = 0;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 40);
    this.camera.position.set(0, 1.38, 3.05);
    this.camera.lookAt(0, 1.05, 0);

    // Warm sun + cool indigo bounce matching docs/art-bible.md
    const sun = new THREE.DirectionalLight('#FFE8C2', 2.45);
    sun.position.set(3.2, 4.5, 3.8);
    this.scene.add(sun);
    this.scene.add(new THREE.HemisphereLight('#6CC7D1', '#0B5C6F', 1.05));
    this.scene.add(new THREE.AmbientLight('#07215A', 0.36));

    // Rotating diorama turntable group
    this.turntable = new THREE.Group();
    this.scene.add(this.turntable);

    // Low-poly faceted Briarhaven stone & meadow plinth
    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.78, 0.92, 0.22, 8),
      new THREE.MeshStandardMaterial({ color: '#B7B09C', flatShading: true, roughness: 0.92 })
    );
    stone.position.y = -0.11;
    this.turntable.add(stone);

    const turf = new THREE.Mesh(
      new THREE.CylinderGeometry(0.74, 0.78, 0.06, 8),
      new THREE.MeshStandardMaterial({ color: '#A2AB74', flatShading: true, roughness: 0.92 })
    );
    turf.position.y = 0.02;
    this.turntable.add(turf);

    this.modelRoot = null;
    this._bodyMeshes = [];
    this.mixer = null;
    this._hatSlot = null;
    this._faceSlot = null;
    this._packSlot = null;
    this._handRSlot = null;
    this._handLSlot = null;
    this._waterHair = null;

    // Interactive drag-to-spin
    this._dragging = false;
    this._lastX = 0;
    this._bindDrag();
  }

  _bindDrag() {
    this.canvas.addEventListener('pointerdown', (e) => {
      this._dragging = true;
      this._lastX = e.clientX;
      this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this._dragging) return;
      const dx = e.clientX - this._lastX;
      this._lastX = e.clientX;
      this.turntable.rotation.y += dx * 0.012;
    });
    const end = () => {
      this._dragging = false;
    };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
  }

  async ensureLoaded() {
    if (this.modelRoot) return;
    if (this._loadPromise) return this._loadPromise;

    this._loadPromise = (async () => {
      const { scene: model, animations } = await assets.cloneRiggedModel(
        '/assets/models/characters/avatar_base.glb',
        { castShadow: false, receiveShadow: false }
      );
      model.position.y = 0.05;
      this.modelRoot = model;
      this._bodyMeshes = [];
      model.traverse((n) => {
        if (n.isMesh) this._bodyMeshes.push(n);
      });
      this.turntable.add(model);

      this._hatSlot = model.getObjectByName('socket_head');
      this._faceSlot = model.getObjectByName('socket_face') || model.getObjectByName('Head');
      this._packSlot = model.getObjectByName('socket_back');
      this._handRSlot = model.getObjectByName('socket_hand_r');
      this._handLSlot = model.getObjectByName('socket_hand_l');

      this.mixer = new THREE.AnimationMixer(model);
      const idleClip = animations.find((a) => a.name.toLowerCase().includes('idle')) || animations[0];
      if (idleClip) this.mixer.clipAction(idleClip).play();
    })();
    return this._loadPromise;
  }

  _clearSlot(slot) {
    if (!slot) return;
    for (let i = slot.children.length - 1; i >= 0; i--) {
      slot.remove(slot.children[i]);
    }
  }

  async syncAppearance() {
    const seq = ++this._appearanceSeq;
    await this.ensureLoaded();
    if (seq !== this._appearanceSeq) return;

    const avatar = this.state.getAvatar();
    const cosmetics = this.state.data.cosmetics;
    const tints = this.state.avatarsData.cosmetics.tints;
    const hats = this.state.avatarsData.cosmetics.hats;
    const packs = this.state.avatarsData.cosmetics.backpacks;

    const tint = tints.find((t) => t.id === cosmetics.tintId) || tints[0];
    const hatDef = hats.find((h) => h.id === cosmetics.hatId);
    const packDef = packs.find((p) => p.id === cosmetics.backpackId);
    const facePath = avatar?.appearance?.faceModelPath || null;
    const rightWeaponPath = avatar?.basicAttack?.rightWeaponPath || null;
    const leftWeaponPath = avatar?.basicAttack?.leftWeaponPath || null;

    // Resolve all async clones in parallel, THEN check monotonic seq before mutating scene graph!
    const [tintedMat, faceMesh, hatMesh, packMesh, rightWep, leftWep] = await Promise.all([
      assets.getTintedAvatarMaterial(tint),
      facePath ? assets.cloneStaticModel(facePath, { castShadow: false, receiveShadow: false }) : null,
      hatDef?.modelPath ? assets.cloneStaticModel(hatDef.modelPath, { castShadow: false, receiveShadow: false }) : null,
      packDef?.modelPath ? assets.cloneStaticModel(packDef.modelPath, { castShadow: false, receiveShadow: false }) : null,
      rightWeaponPath ? assets.cloneStaticModel(rightWeaponPath, { castShadow: false, receiveShadow: false }) : null,
      leftWeaponPath ? assets.cloneStaticModel(leftWeaponPath, { castShadow: false, receiveShadow: false }) : null,
    ]);

    // Stale async request -> discard so hats/weapons NEVER stack!
    if (seq !== this._appearanceSeq) return;

    // 1. Tint ONLY the base body mesh (preserves unique face/hair/water/flower/weapon palette colors!)
    for (const mesh of this._bodyMeshes) {
      mesh.material = tintedMat;
    }

    // 2. Mount unique Hero Face & Hairstyle (+ Sera upward-flowing water droplets!)
    if (this._waterHair) {
      this._waterHair.dispose();
      this._waterHair = null;
    }
    this._clearSlot(this._faceSlot);
    if (this._faceSlot && faceMesh) {
      this._faceSlot.add(faceMesh);
    }
    if (this._faceSlot && avatar?.appearance?.upwardWaterHair) {
      this._waterHair = new WaterHairEmitter(16);
      this._faceSlot.add(this._waterHair.group);
    }

    // 3. Mount optional Headgear cleanly (never stacks!)
    this._clearSlot(this._hatSlot);
    if (this._hatSlot && hatMesh) {
      this._hatSlot.add(hatMesh);
    }

    // 4. Mount Backpack cleanly
    this._clearSlot(this._packSlot);
    if (this._packSlot && packMesh) {
      this._packSlot.add(packMesh);
    }

    // 5. Mount Signature Hero Weapons (Twin Daggers, Brass Wrench-Hammer, Tide Orb, Shortbow)
    this._clearSlot(this._handRSlot);
    if (this._handRSlot && rightWep) {
      this._handRSlot.add(rightWep);
    }
    this._clearSlot(this._handLSlot);
    if (this._handLSlot && leftWep) {
      this._handLSlot.add(leftWep);
    }
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(Math.floor(rect.width), 160);
    const h = Math.max(Math.floor(rect.height), 160);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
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

    if (this.mixer) this.mixer.update(dt);
    if (this._waterHair) this._waterHair.update(dt);
    if (!this._dragging) {
      this.turntable.rotation.y += dt * 0.55;
    }
    this.renderer.render(this.scene, this.camera);
  };
}
