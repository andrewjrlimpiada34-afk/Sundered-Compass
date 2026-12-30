import * as THREE from 'three';
import { assets } from '../core/assets.js';
import { createContactShadow } from './terrainUtils.js';
import { WaterHairEmitter } from './waterHairVfx.js';

/**
 * Playable Wayfarer Character Controller wired to avatar_base.glb.
 * Handles:
 *   - Camera-relative walk/run, jump gravity, brook swim mode, stamina perk modifiers
 *   - Smooth skeletal AnimationMixer crossfades (idle, walk, run, climb, swim, interact)
 *   - Live outfit tinting & modular hat/backpack attachment onto socket_head / socket_back
 */
export class PlayerController {
  constructor(scene, state, world, sfx = null) {
    this.scene = scene;
    this.state = state;
    this.world = world;
    this.sfx = sfx;

    this.root = new THREE.Group();
    this.root.name = 'WayfarerPlayer';
    this.scene.add(this.root);

    this.position = this.root.position;
    this.velocity = new THREE.Vector3();
    this.isGrounded = true;
    this.isSwimming = false;
    this.isClimbing = false;
    this.isCrouching = false;
    this.isSprinting = false;
    this.headlampBright = true;
    this.facingYaw = Math.PI; // Faces north at spawn
    this._stepTimer = 0.2;
    this._wasGrounded = true;

    // Dimmable Underwater Headlamp attached to the Wayfarer (Map 4 Anglerfish Stealth!)
    this.headlamp = new THREE.PointLight('#FFE8B8', 0, 26, 1.5);
    this.headlamp.position.set(0, 1.68, 0.55);
    this.root.add(this.headlamp);

    // Grounded low-poly contact shadow disc (keeps boots visually planted across slopes & Mid shadows)
    this.contactShadow = createContactShadow(0.44, 0.035);
    this.root.add(this.contactShadow);

    this.modelRoot = null;
    this._bodyMeshes = [];
    this.mixer = null;
    this.actions = {};
    this.currentAction = null;
    this._interactAnimTimer = 0;
    this._appearanceSeq = 0;
    this._idleElapsed = 0;
    this._idleWeight = 1;

    // Combat & Active Ability runtime hooks (Tempest Dash, i-frames, Sera water boost)
    this.dashState = null; // { dirX, dirZ, speed, remaining, lift }
    this.invulnTimer = 0;
    this.waterSpeedBoostTimer = 0;

    this._hatSlot = null;
    this._faceSlot = null;
    this._packSlot = null;
    this._handRSlot = null;
    this._handLSlot = null;
    this._waterHair = null;

    this._forwardVec = new THREE.Vector3();
    this._rightVec = new THREE.Vector3();
    this._moveDir = new THREE.Vector3();
  }

  async init() {
    const { scene: model, animations } = await assets.cloneRiggedModel(
      '/assets/models/characters/avatar_base.glb'
    );
    this.modelRoot = model;
    this._bodyMeshes = [];
    model.traverse((n) => {
      if (n.isMesh) this._bodyMeshes.push(n);
    });
    this.root.add(model);

    this._hatSlot = model.getObjectByName('socket_head');
    this._faceSlot = model.getObjectByName('socket_face') || model.getObjectByName('Head');
    this._packSlot = model.getObjectByName('socket_back');
    this._handRSlot = model.getObjectByName('socket_hand_r');
    this._handLSlot = model.getObjectByName('socket_hand_l');

    this.mixer = new THREE.AnimationMixer(model);
    for (const clip of animations) {
      const key = clip.name.toLowerCase();
      this.actions[key] = this.mixer.clipAction(clip);
    }
    this._playAction('idle');

    // Place at active world's spawn point
    this.setWorld(this.world);

    await this.applyAppearance();
  }

  setWorld(world) {
    this.world = world;
    if (!world) return;
    const sp = world.spawnPoint || new THREE.Vector3(-2.2, 2.2, 11.5);
    const startY = world.isUnderwaterMap ? sp.y : world.getWalkableHeight(sp.x, sp.z);
    this.position.set(sp.x, startY, sp.z);
    this.velocity.set(0, 0, 0);
    this.isGrounded = !world.isUnderwaterMap;
    this.isSwimming = Boolean(world.isUnderwaterMap);
    this.isClimbing = false;
    this._syncHeadlamp();
    this._lastUnderwater = Boolean(world.isUnderwaterMap);
  }

  toggleHeadlamp() {
    this.headlampBright = !this.headlampBright;
    this._syncHeadlamp();
    this.state.runtime.headlampBright = this.headlampBright;
    this.sfx?.playUiClick('toggle');
    this.state.showToast(
      this.headlampBright
        ? 'Headlamp BRIGHT — illuminates dark ruins (visible to Anglerfish).'
        : 'Headlamp DIMMED — stealth mode active for slipping past Anglerfish.'
    );
  }

  _syncHeadlamp() {
    const underwater = Boolean(this.world?.isUnderwaterMap);
    this.state.runtime.headlampBright = this.headlampBright;
    if (!underwater) {
      this.headlamp.intensity = 0;
    } else if (this.headlampBright) {
      this.headlamp.intensity = 5.6;
      this.headlamp.distance = 28;
    } else {
      this.headlamp.intensity = 0.85;
      this.headlamp.distance = 8;
    }
  }

  teleportTo(pos) {
    if (!pos) return;
    const y = this.world?.isUnderwaterMap ? pos.y : this.world.getWalkableHeight(pos.x, pos.z) + 0.1;
    this.position.set(pos.x, y, pos.z);
    this.velocity.set(0, 0, 0);
    this.isClimbing = false;
  }

  _clearSlot(slot) {
    if (!slot) return;
    for (let i = slot.children.length - 1; i >= 0; i--) {
      slot.remove(slot.children[i]);
    }
  }

  async applyAppearance() {
    if (!this.modelRoot) return;
    const seq = ++this._appearanceSeq;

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

    const [tintedMat, faceMesh, hatMesh, packMesh, rightWep, leftWep] = await Promise.all([
      assets.getTintedAvatarMaterial(tint),
      facePath ? assets.cloneStaticModel(facePath) : null,
      hatDef?.modelPath ? assets.cloneStaticModel(hatDef.modelPath) : null,
      packDef?.modelPath ? assets.cloneStaticModel(packDef.modelPath) : null,
      rightWeaponPath ? assets.cloneStaticModel(rightWeaponPath) : null,
      leftWeaponPath ? assets.cloneStaticModel(leftWeaponPath) : null,
    ]);

    if (seq !== this._appearanceSeq) return;

    // 1. Apply outfit tint ONLY to base body meshes (keeps face/hair/weapons palette authentic!)
    for (const mesh of this._bodyMeshes) {
      mesh.material = tintedMat;
    }

    // 2. Mount unique Hero Face & Hair (+ Sera upward-flowing water droplets!)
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

    // 3. Mount optional Headgear cleanly (zero stacking!)
    this._clearSlot(this._hatSlot);
    if (this._hatSlot && hatMesh) {
      this._hatSlot.add(hatMesh);
    }

    // 4. Mount Backpack cleanly
    this._clearSlot(this._packSlot);
    if (this._packSlot && packMesh) {
      this._packSlot.add(packMesh);
    }

    // 5. Mount Signature Weapons (Twin Daggers, Brass Wrench-Hammer, Tide Orb, Shortbow)
    this._clearSlot(this._handRSlot);
    if (this._handRSlot && rightWep) {
      this._handRSlot.add(rightWep);
    }
    this._clearSlot(this._handLSlot);
    if (this._handLSlot && leftWep) {
      this._handLSlot.add(leftWep);
    }
  }

  startDash({ dirX, dirZ, speed = 34, duration = 0.28, lift = 3.2, iFrames = 0.4 }) {
    this.dashState = { dirX, dirZ, speed, remaining: duration };
    this.invulnTimer = Math.max(this.invulnTimer, iFrames);
    if (!this.world?.isUnderwaterMap && lift > 0) {
      this.velocity.y = Math.max(this.velocity.y, lift);
      this.isGrounded = false;
    }
    this.facingYaw = Math.atan2(dirX, dirZ);
    this.root.rotation.y = this.facingYaw;
    this._playAction('run');
  }

  getForwardDirection(out = new THREE.Vector3()) {
    return out.set(Math.sin(this.facingYaw), 0, Math.cos(this.facingYaw)).normalize();
  }

  triggerAttackAnim(duration = 0.34) {
    this._interactAnimTimer = Math.max(this._interactAnimTimer, duration);
    this._playAction('interact');
  }

  triggerInteractAnim() {
    this._interactAnimTimer = 0.6;
    this._playAction('interact');
  }

  _playAction(name) {
    const next = this.actions[name];
    if (!next || this.currentAction === next) return;
    if (this.currentAction) {
      this.currentAction.fadeOut(0.16);
    }
    next.reset().fadeIn(0.16).play();
    this.currentAction = next;
  }

  update(dt, { input, cameraController, canControl, elapsed = 0 }) {
    if (!this.modelRoot) return;
    if (this.mixer) this.mixer.update(dt);
    if (this._waterHair) this._waterHair.update(dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.waterSpeedBoostTimer > 0) this.waterSpeedBoostTimer = Math.max(0, this.waterSpeedBoostTimer - dt);

    const avatar = this.state.getAvatar();
    const mods = avatar.perk?.modifiers || {};
    const maxStamina = avatar.baseStats.maxStamina || 100;

    if (!canControl) {
      this._playAction('idle');
      this._applyHeroIdleFlavor(dt, elapsed, avatar.id, true);
      return;
    }

    if (this._interactAnimTimer > 0) {
      this._interactAnimTimer -= dt;
    }

    // Sync headlamp & HUD underwater state dynamically when entering/exiting Diving Bell (Map 5)
    const nowUnderwater = Boolean(this.world?.isUnderwaterMap);
    if (nowUnderwater !== this._lastUnderwater) {
      this._lastUnderwater = nowUnderwater;
      this.state.runtime.isUnderwater = nowUnderwater;
      this._syncHeadlamp();
    }

    // --- Sky-Bridge Zipline Ride (Map 5 Convergent Reach) ---
    if (this.world?.ziplineRide?.active && typeof this.world.updateZiplineRide === 'function') {
      const zPos = this.world.updateZiplineRide(dt);
      if (zPos) {
        this.position.copy(zPos);
        this.velocity.set(0, 0, 0);
        this._playAction('climb');
        this.state.updateHud({
          compassHeadingDeg: cameraController.getCompassHeadingDeg(),
          interactionPrompt: null,
        });
        return;
      }
    }

    // --- Drivable Wooden Skiff Mode (Map 3 Solis Cay & Map 5 Shattered Basin) ---
    if (this.world?.skiff?.occupied && typeof this.world.updateSkiffControl === 'function') {
      if (input.consumeAction('jump')) {
        const shorePos = this.world.tryDisembarkSkiff();
        if (shorePos) this.teleportTo(shorePos);
      } else {
        this.world.updateSkiffControl(dt, elapsed, input, mods);
        const sk = this.world.skiff;
        this.position.set(sk.position.x, sk.position.y + 0.56, sk.position.z);
        this.facingYaw = sk.yaw;
        this.root.rotation.y = sk.yaw;
        this.isSprinting = input.sprint && Math.abs(input.moveY) > 0.1;
        this._playAction(Math.abs(sk.speed) > 1.0 ? 'interact' : 'idle');

        const nearest = this.world.findNearestInteractable(this.position);
        this.state.updateHud({
          stamina: Math.min(maxStamina, (this.state.runtime.stamina ?? maxStamina) + 18 * dt),
          maxStamina,
          compassHeadingDeg: cameraController.getCompassHeadingDeg(),
          interactionPrompt: nearest ? { label: nearest.label, sublabel: nearest.sublabel, target: nearest } : null,
        });
        return;
      }
    }

    // --- Full 3D Buoyancy Underwater Swimming (Map 4: The Abyssal Shelf) ---
    if (this.world?.isUnderwaterMap) {
      this.contactShadow.visible = false;
      this.isSwimming = true;
      this.isGrounded = false;
      this.isClimbing = false;

      cameraController.getForwardXZ(this._forwardVec);
      cameraController.getRightXZ(this._rightVec);
      this._moveDir
        .set(0, 0, 0)
        .addScaledVector(this._forwardVec, input.moveY)
        .addScaledVector(this._rightVec, input.moveX);

      const moveMag = Math.min(1, this._moveDir.length());
      if (moveMag > 0.05) this._moveDir.normalize();

      const drainRate = 18 * (mods.sprintStaminaDrainMult ?? 1.0);
      let stamina = this.state.runtime.stamina;
      this.isSprinting = input.sprint && moveMag > 0.05 && stamina > 2;
      if (this.isSprinting) stamina = Math.max(0, stamina - drainRate * dt);
      else stamina = Math.min(maxStamina, stamina + 20 * dt);

      const boost = this.waterSpeedBoostTimer > 0 ? 1.35 : 1.0;
      const swimSpd = (this.isSprinting ? 7.8 : 5.1) * boost;
      const targetVX = this._moveDir.x * swimSpd * moveMag;
      const targetVZ = this._moveDir.z * swimSpd * moveMag;

      // Vertical 3D buoyancy thrust: Space / Touch UP ascends, C / Ctrl / Touch DIVE descends!
      let vertInput = 0;
      if (input.jumpHeld) vertInput += 1;
      if (input.crouchHeld) vertInput -= 1;
      const targetVY = vertInput * (this.isSprinting ? 5.6 : 4.2);

      // Add live alternating jetstream current push if swimming inside the canyon current
      const current = typeof this.world.getCurrentForce === 'function' ? this.world.getCurrentForce(this.position) : null;
      const curX = current ? current.x : 0;
      const curY = current ? current.y : 0;
      const curZ = current ? current.z : 0;

      this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, targetVX + curX, 1 - Math.exp(-7 * dt));
      this.velocity.y = THREE.MathUtils.lerp(this.velocity.y, targetVY + curY, 1 - Math.exp(-7 * dt));
      this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, targetVZ + curZ, 1 - Math.exp(-7 * dt));

      const resolved = this.world.resolveHorizontalMovement(
        this.position.x,
        this.position.z,
        this.position.x + this.velocity.x * dt,
        this.position.z + this.velocity.z * dt,
        0.45
      );
      this.position.x = resolved.x;
      this.position.z = resolved.z;

      const seabedY = this.world.getTerrainHeight(this.position.x, this.position.z) + 0.65;
      const ceilY = this.world.ceilingY ?? -2.2;
      this.position.y = THREE.MathUtils.clamp(this.position.y + this.velocity.y * dt, seabedY, ceilY);

      if (moveMag > 0.05) {
        const targetYaw = Math.atan2(this._moveDir.x, this._moveDir.z);
        let diff = targetYaw - this.facingYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.facingYaw += diff * Math.min(1, dt * 9);
        this.root.rotation.y = this.facingYaw;
      }

      // Muffled underwater fin-kick footsteps
      const totalSpeed = Math.hypot(this.velocity.x, this.velocity.y, this.velocity.z);
      if (totalSpeed > 0.8) {
        this._stepTimer -= dt;
        if (this._stepTimer <= 0) {
          this._stepTimer = this.isSprinting ? 0.45 : 0.68;
          this.sfx?.playFootstep('underwater', { isSprinting: this.isSprinting });
        }
      }

      this._playAction(this._interactAnimTimer > 0 ? 'interact' : 'swim');
      const nearest = this.world.findNearestInteractable(this.position);
      this.state.updateHud({
        stamina,
        maxStamina,
        compassHeadingDeg: cameraController.getCompassHeadingDeg(),
        interactionPrompt: nearest ? { label: nearest.label, sublabel: nearest.sublabel, target: nearest } : null,
      });
      return;
    }

    // Build camera-relative movement vector
    cameraController.getForwardXZ(this._forwardVec);
    cameraController.getRightXZ(this._rightVec);

    this._moveDir
      .set(0, 0, 0)
      .addScaledVector(this._forwardVec, input.moveY)
      .addScaledVector(this._rightVec, input.moveX);

    const moveMag = Math.min(1, this._moveDir.length());
    const wantsMove = moveMag > 0.05;
    if (wantsMove) this._moveDir.normalize();

    // Sprint & Climb stamina logic honoring Scout's Windstride perk
    const drainRate = 24 * (mods.sprintStaminaDrainMult ?? 1.0);
    const climbDrainRate = 18 * (mods.climbStaminaDrainMult ?? 1.0);
    const climbSpeed = 3.8 * (mods.climbSpeedMult ?? 1.0);
    this.isCrouching = Boolean(input.crouchHeld && this.isGrounded && !this.isSwimming);

    const climbZone =
      typeof this.world.getActiveClimbZone === 'function'
        ? this.world.getActiveClimbZone(this.position.x, this.position.z, this.position.y)
        : null;

    let stamina = this.state.runtime.stamina;

    if (climbZone && (input.jumpHeld || input.moveY > 0.25) && stamina > 1.5) {
      // Stamina climbing up chalk-marked alpine cliff ledges!
      this.isClimbing = true;
      this.isSprinting = false;
      this.isGrounded = false;
      this.velocity.set(0, 0, 0);
      stamina = Math.max(0, stamina - climbDrainRate * dt);
      this.position.y += climbSpeed * dt;

      if (this.position.y >= climbZone.topY - 0.1) {
        // Mantle cleanly onto the flat ledge summit!
        this.position.set(climbZone.topCenterX, climbZone.topY, climbZone.topCenterZ);
        this.isClimbing = false;
        this.isGrounded = true;
        this.sfx?.playLand('stone');
      }

      this._playAction('climb');
      const nearest = this.world.findNearestInteractable(this.position);
      this.state.updateHud({
        stamina,
        maxStamina,
        compassHeadingDeg: cameraController.getCompassHeadingDeg(),
        interactionPrompt: nearest ? { label: nearest.label, sublabel: nearest.sublabel, target: nearest } : null,
      });
      return;
    }

    this.isClimbing = false;
    const wantsSprint = input.sprint && wantsMove && !this.isCrouching && stamina > 2;
    this.isSprinting = wantsSprint;

    if (this.isSprinting) {
      stamina = Math.max(0, stamina - drainRate * dt);
    } else {
      stamina = Math.min(maxStamina, stamina + 20 * dt);
    }

    const walkSpeed = (avatar.baseStats.walkSpeed || 4.7) * (this.isCrouching ? 0.58 : 1.0);
    const sprintSpeed = (avatar.baseStats.sprintSpeed || 7.4) * (mods.sprintSpeedMult ?? 1.0);
    // Slope-aware gravity kinematics: gentle resistance uphill, natural momentum downhill
    let slopeFactor = 1.0;
    if (wantsMove && this.isGrounded && !this.isSwimming) {
      const hNow = this.world.getWalkableHeight(this.position.x, this.position.z);
      const hAhead = this.world.getWalkableHeight(
        this.position.x + this._moveDir.x * 0.65,
        this.position.z + this._moveDir.z * 0.65
      );
      const grade = (hAhead - hNow) / 0.65; // tan(slope angle)
      if (grade > 0.22) {
        slopeFactor = THREE.MathUtils.clamp(1.0 - (grade - 0.22) * 0.34, 0.76, 1.0);
      } else if (grade < -0.22) {
        slopeFactor = THREE.MathUtils.clamp(1.0 + (-grade - 0.22) * 0.16, 1.0, 1.12);
      }
    }
    const targetSpeed =
      (this.isSwimming ? 3.4 : this.isSprinting ? sprintSpeed : walkSpeed * moveMag) * slopeFactor;

    // Kael Tempest Dash active blitz overrides normal horizontal inertia cleanly
    if (this.dashState && this.dashState.remaining > 0) {
      this.dashState.remaining -= dt;
      this.velocity.x = this.dashState.dirX * this.dashState.speed;
      this.velocity.z = this.dashState.dirZ * this.dashState.speed;
      if (this.dashState.remaining <= 0) {
        this.dashState = null;
        this.velocity.x *= 0.35;
        this.velocity.z *= 0.35;
      }
    } else if (wantsMove) {
      this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, this._moveDir.x * targetSpeed, 1 - Math.exp(-12 * dt));
      this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, this._moveDir.z * targetSpeed, 1 - Math.exp(-12 * dt));

      // Rotate character smoothly toward travel direction
      const targetYaw = Math.atan2(this._moveDir.x, this._moveDir.z);
      let diff = targetYaw - this.facingYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facingYaw += diff * Math.min(1, dt * 12);
      this.root.rotation.y = this.facingYaw;
    } else {
      this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, 0, 1 - Math.exp(-14 * dt));
      this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, 0, 1 - Math.exp(-14 * dt));
    }

    // Jump impulse
    if (input.consumeAction('jump') && (this.isGrounded || this.isSwimming)) {
      this.velocity.y = this.isSwimming ? 5.6 : 7.6;
      this.isGrounded = false;
      this.sfx?.playJump(this.isSwimming);
    }

    // Gravity & water buoyancy (true parabolic jump kinematics g = 24 m/s^2)
    const gravity = this.isSwimming ? -6.5 : -24.0;
    this.velocity.y += gravity * dt;

    // Integrate position with solid-building, bridge handrail & slope collision resolution
    const prevX = this.position.x;
    const prevZ = this.position.z;
    const rawNextX = prevX + this.velocity.x * dt;
    const rawNextZ = prevZ + this.velocity.z * dt;
    if (typeof this.world.resolveHorizontalMovement === 'function') {
      const resolved = this.world.resolveHorizontalMovement(prevX, prevZ, rawNextX, rawNextZ, 0.42);
      this.position.x = resolved.x;
      this.position.z = resolved.z;
    } else {
      const limit = this.world.worldHalfSize - 4;
      this.position.x = THREE.MathUtils.clamp(rawNextX, -limit, limit);
      this.position.z = THREE.MathUtils.clamp(rawNextZ, -limit, limit);
    }
    this.position.y += this.velocity.y * dt;

    const surfaceY = this.world.getWalkableHeight(this.position.x, this.position.z);
    const swimSurfaceY = this.world.waterLevel - 0.55;
    const prevGrounded = this.isGrounded;

    if (surfaceY < swimSurfaceY && this.position.y <= swimSurfaceY) {
      this.isSwimming = true;
      this.position.y = THREE.MathUtils.lerp(this.position.y, swimSurfaceY, Math.min(1, dt * 8));
      this.velocity.y = Math.max(this.velocity.y, -1.0);
      this.isGrounded = false;
    } else {
      this.isSwimming = false;
      if (this.position.y <= surfaceY) {
        this.position.y = surfaceY;
        if (!prevGrounded && this.velocity.y < -3.2) {
          const landSurface = this.world.getSurfaceType(this.position.x, this.position.z, this.position.y, false);
          this.sfx?.playLand(landSurface);
        }
        this.velocity.y = 0;
        this.isGrounded = true;
      } else {
        this.isGrounded = false;
      }
    }

    // Keep player contact shadow anchored directly to ground surface, shrinking smoothly when airborne
    if (this.isSwimming || this.world?.skiff?.occupied) {
      this.contactShadow.visible = false;
    } else {
      const airGap = Math.max(0, this.position.y - surfaceY);
      const shadowScale = Math.max(0.18, 0.44 * (1 - airGap * 0.22));
      this.contactShadow.visible = airGap < 4.0;
      this.contactShadow.position.y = surfaceY - this.position.y + 0.032;
      this.contactShadow.scale.setScalar(shadowScale);
    }

    // Surface-aware procedural footsteps & swim strokes
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if ((this.isGrounded || this.isSwimming) && horizSpeed > 0.65) {
      const interval = this.isSwimming ? 0.62 : this.isSprinting ? 0.28 : 0.44;
      this._stepTimer -= dt;
      if (this._stepTimer <= 0) {
        this._stepTimer = interval;
        const surf = this.world.getSurfaceType(
          this.position.x,
          this.position.z,
          this.position.y,
          this.isSwimming
        );
        this.sfx?.playFootstep(surf, { isSprinting: this.isSprinting });
      }
    } else {
      this._stepTimer = 0.14;
    }

    // Choose skeletal animation clip
    let isIdleNow = false;
    if (this._interactAnimTimer > 0) {
      this._playAction('interact');
    } else if (this.isSwimming) {
      this._playAction('swim');
    } else if (!this.isGrounded && this.velocity.y > 0.5) {
      this._playAction('climb');
    } else if (horizSpeed > 5.4) {
      this._playAction('run');
    } else if (horizSpeed > 0.45) {
      this._playAction('walk');
    } else {
      this._playAction('idle');
      isIdleNow = true;
    }

    // Expressive in-game per-hero idle movement (breathing, stance shift, weapon poise & horizon glance!)
    this._applyHeroIdleFlavor(dt, elapsed, avatar.id, isIdleNow);

    // Update live HUD gauges & nearest interactable prompt
    const nearest = this.world.findNearestInteractable(this.position);
    this.state.updateHud({
      stamina,
      maxStamina,
      compassHeadingDeg: cameraController.getCompassHeadingDeg(),
      interactionPrompt: nearest ? { label: nearest.label, sublabel: nearest.sublabel, target: nearest } : null,
    });
  }

  _applyHeroIdleFlavor(dt, elapsed, avatarId, isIdle) {
    if (!this.modelRoot) return;
    if (isIdle) {
      this._idleElapsed += dt;
      this._idleWeight = Math.min(1, this._idleWeight + dt * 3.5);
    } else {
      this._idleElapsed = 0;
      this._idleWeight = Math.max(0, this._idleWeight - dt * 6.5);
    }
    const w = this._idleWeight;
    const t = elapsed || performance.now() * 0.001;

    // Gentle periodic horizon look-around after standing still for ~3 seconds
    const glanceWave = this._idleElapsed > 2.8 ? Math.sin((this._idleElapsed - 2.8) * 0.85) * 0.16 : 0;

    let bobY = 0;
    let rollZ = 0;
    let rWepX = 0;
    let lWepX = 0;
    let headTilt = 0;

    if (avatarId === 'scout') {
      bobY = Math.abs(Math.sin(t * 2.1)) * 0.015;
      rollZ = Math.sin(t * 1.3) * 0.022;
      rWepX = Math.sin(t * 2.3) * 0.11;
      lWepX = Math.cos(t * 2.3) * 0.11;
    } else if (avatarId === 'tinker') {
      bobY = Math.sin(t * 1.2) * 0.010;
      rollZ = Math.sin(t * 0.8) * 0.015;
      rWepX = Math.sin(t * 1.4) * 0.08;
    } else if (avatarId === 'mariner') {
      bobY = Math.sin(t * 1.7) * 0.014;
      rollZ = Math.sin(t * 1.05) * 0.030;
      rWepX = Math.sin(t * 1.7) * 0.09;
    } else {
      bobY = Math.sin(t * 1.5) * 0.012;
      rollZ = Math.sin(t * 0.9) * 0.025;
      lWepX = Math.sin(t * 1.5) * 0.10;
      headTilt = Math.cos(t * 0.85) * 0.06;
    }

    this.modelRoot.position.y = bobY * w;
    this.modelRoot.rotation.z = rollZ * w;
    if (this._handRSlot) this._handRSlot.rotation.x = rWepX * w;
    if (this._handLSlot) this._handLSlot.rotation.x = lWepX * w;
    if (this._faceSlot) {
      this._faceSlot.rotation.y = glanceWave * w;
      this._faceSlot.rotation.z = headTilt * w;
    }
  }
}
