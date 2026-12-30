import * as THREE from 'three';

/**
 * Hero Weapons, Projectiles & Signature Active Ability Engine (v1.2.0).
 * Implements:
 *   - 4 Unique Basic Weapon Attacks (each with stamina cost, cooldown & VFX):
 *       1. Kael (Path-Scout)     -> Twin Climbing Daggers (rapid twin melee slash)
 *       2. Bram (Guild Tinker)   -> Brass Wrench-Hammer (heavy cleaving melee swing)
 *       3. Sera (Tide-Mariner)   -> Water Splash Range Basic (mid-range aqua bolts)
 *       4. Lyra (Wild-Naturalist)-> Shortbow Range Basic (long-range leaf-fletched arrows)
 *   - 4 Signature Active Abilities (individual cooldowns, stamina costs, combat + exploration
 *     utilities, bespoke flat-shaded low-poly VFX, & spoken unique character voice callouts):
 *       1. Kael -> Tempest Dash
 *       2. Bram -> Arc Coil
 *       3. Sera -> Riptide Surge
 *       4. Lyra -> Bramble Snare
 */
export class AbilitySystem {
  constructor(scene, state, { combat, sfx, voices } = {}) {
    this.scene = scene;
    this.state = state;
    this.combat = combat;
    this.sfx = sfx || null;
    this.voices = voices || null;

    this.root = new THREE.Group();
    this.root.name = 'HeroAbilitiesVfx';
    this.scene.add(this.root);

    // Per-hero cooldown tracking
    this.abilityCooldown = 0;
    this.abilityMaxCooldown = 7.0;
    this.basicAttackCooldown = 0;
    this.calloutTimer = 0;

    // Active ability runtime states
    this._activeDash = null; // Kael Tempest Dash
    this._activeCoils = []; // Bram Arc Coils
    this._activeWaves = []; // Sera Riptide Surge expanding rings
    this._activeSnares = []; // Lyra Bramble Snare thorn rings
    this._projectiles = []; // Sera Water Splash bolts & Lyra Shortbow arrows
    this._ephemeralVfx = []; // Slash arcs, ribbons, lightning bolts, utility pings

    // Sera's 1-hit Water Shield visual & timer
    this.waterShieldTimer = 0;
    this._shieldMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.12, 0),
      new THREE.MeshBasicMaterial({
        color: '#66E6DB',
        wireframe: true,
        transparent: true,
        opacity: 0.72,
      })
    );
    this._shieldMesh.visible = false;
    this.root.add(this._shieldMesh);

    this._tmpDir = new THREE.Vector3();
    this._tmpVec = new THREE.Vector3();
  }

  clearTransient() {
    this._activeDash = null;
    this.waterShieldTimer = 0;
    this._shieldMesh.visible = false;

    for (const c of this._activeCoils) this.root.remove(c.group);
    this._activeCoils.length = 0;

    for (const w of this._activeWaves) this.root.remove(w.group);
    this._activeWaves.length = 0;

    for (const s of this._activeSnares) this.root.remove(s.group);
    this._activeSnares.length = 0;

    for (const p of this._projectiles) this.root.remove(p.mesh);
    this._projectiles.length = 0;

    for (const v of this._ephemeralVfx) this.root.remove(v.mesh);
    this._ephemeralVfx.length = 0;
  }

  consumeWaterShield() {
    if (this.waterShieldTimer <= 0) return false;
    this.waterShieldTimer = 0;
    this._shieldMesh.visible = false;
    this.state.updateHud({ waterShieldActive: false });
    return true;
  }

  _resolveAimDirection(player, cameraController, maxRange, isUnderwater) {
    // Soft auto-aim toward the closest enemy within cone in front of player/camera
    const fwd = cameraController
      ? cameraController.getForwardXZ(this._tmpDir)
      : player.getForwardDirection(this._tmpDir);

    const enemies = this.combat ? this.combat.getActiveEnemies(isUnderwater) : [];
    let bestEnemy = null;
    let bestScore = Infinity;
    for (const e of enemies) {
      const dx = e.group.position.x - player.position.x;
      const dz = e.group.position.z - player.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > maxRange + 2.5 || dist < 0.01) continue;
      const dot = (dx * fwd.x + dz * fwd.z) / dist;
      if (dot < -0.15) continue;
      const score = dist * (1.25 - dot * 0.45);
      if (score < bestScore) {
        bestScore = score;
        bestEnemy = e;
      }
    }

    if (bestEnemy) {
      const aim = new THREE.Vector3().subVectors(bestEnemy.group.position, player.position);
      if (!isUnderwater) aim.y = 0;
      if (aim.lengthSq() > 1e-4) aim.normalize();
      player.facingYaw = Math.atan2(aim.x, aim.z);
      player.root.rotation.y = player.facingYaw;
      return { dir: aim, target: bestEnemy };
    }
    return { dir: fwd.clone(), target: null };
  }

  // -------------------------------------------------------------------------
  // 1. HERO BASIC WEAPON ATTACKS (Melee & Ranged!)
  // -------------------------------------------------------------------------

  triggerBasicAttack(player, cameraController, world) {
    if (!player || !world || this.basicAttackCooldown > 0) return false;
    const avatar = this.state.getAvatar();
    const atk = avatar?.basicAttack;
    if (!atk) return false;

    const curStm = this.state.runtime.stamina ?? 100;
    if (curStm < atk.staminaCost) {
      this.state.showToast('Low Stamina!');
      return false;
    }

    this.state.updateHud({ stamina: Math.max(0, curStm - atk.staminaCost) });
    this.basicAttackCooldown = atk.cooldownSec;
    player.triggerAttackAnim(0.32);
    this.sfx?.playWeaponAttack(avatar.id);

    const isUnderwater = Boolean(world.isUnderwaterMap);
    const { dir, target } = this._resolveAimDirection(player, cameraController, atk.rangeMeters, isUnderwater);

    if (atk.kind === 'ranged') {
      this._spawnRangedProjectile(avatar.id, atk, player.position, dir, target, isUnderwater);
      return true;
    }

    // Melee attacks (Kael Twin Climbing Daggers / Bram Brass Wrench-Hammer)
    this._spawnMeleeSlashVfx(avatar.id, player.position, dir);
    const enemies = this.combat ? this.combat.getActiveEnemies(isUnderwater) : [];
    const coneDot = avatar.id === 'tinker' ? 0.1 : 0.25; // Bram cleaves wider!
    for (const e of enemies) {
      const dx = e.group.position.x - player.position.x;
      const dz = e.group.position.z - player.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > atk.rangeMeters + 0.4) continue;
      const dot = dist > 0.01 ? (dx * dir.x + dz * dir.z) / dist : 1;
      if (dot < coneDot) continue;
      this.combat.damageEnemy(e, atk.damage, {
        staggerSec: atk.staggerSec || 0.15,
        knockbackDir: dir,
        knockbackMeters: avatar.id === 'tinker' ? 1.8 : 0.9,
        sparkColor: avatar.id === 'tinker' ? '#FFD15C' : '#FFF5E4',
      });
    }
    return true;
  }

  _spawnMeleeSlashVfx(avatarId, origin, dir) {
    const isBram = avatarId === 'tinker';
    const yaw = Math.atan2(dir.x, dir.z);
    const slashes = isBram ? 1 : 2; // Kael gets twin crossed climbing-dagger slash arcs!
    for (let i = 0; i < slashes; i++) {
      const geo = new THREE.RingGeometry(0.95, isBram ? 2.6 : 2.1, 7, 1, -0.85, 1.7);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: isBram ? '#F3BA42' : i === 0 ? '#FAF0CE' : '#4CD1C8',
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(origin.x + dir.x * 1.1, origin.y + 1.05 + (i === 0 ? 0.1 : -0.1), origin.z + dir.z * 1.1);
      mesh.rotation.y = yaw;
      mesh.rotation.z = isBram ? 0.12 : i === 0 ? 0.34 : -0.34;
      this.root.add(mesh);
      this._ephemeralVfx.push({ mesh, age: 0, maxAge: 0.22, grow: 1.8 });
    }
  }

  _spawnRangedProjectile(avatarId, atk, origin, dir, target, isUnderwater) {
    const isWater = atk.projectileType === 'water_splash';
    const group = new THREE.Group();

    if (isWater) {
      // Sera Water Splash: faceted aqua & seafoam shard bolt
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        new THREE.MeshBasicMaterial({ color: '#4CD1C8' })
      );
      const crest = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 0.56, 4),
        new THREE.MeshBasicMaterial({ color: '#EEF8E8', transparent: true, opacity: 0.88 })
      );
      crest.rotation.x = Math.PI / 2;
      group.add(core, crest);
    } else {
      // Lyra Shortbow: cedar wooden arrow with bright lime-leaf fletching
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.72, 5),
        new THREE.MeshBasicMaterial({ color: '#DFCE9A' })
      );
      shaft.rotation.x = Math.PI / 2;
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.055, 0.16, 4),
        new THREE.MeshBasicMaterial({ color: '#F4F1E6' })
      );
      tip.rotation.x = Math.PI / 2;
      tip.position.z = 0.4;
      const fletch = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.02, 0.18),
        new THREE.MeshBasicMaterial({ color: '#B2B97A' })
      );
      fletch.position.z = -0.32;
      group.add(shaft, tip, fletch);
    }

    const startPos = new THREE.Vector3(origin.x + dir.x * 0.8, origin.y + 1.25, origin.z + dir.z * 0.8);
    const vel = dir.clone();
    if (target) {
      const aimPt = target.group.position.clone().add(new THREE.Vector3(0, 1.05, 0));
      vel.subVectors(aimPt, startPos).normalize();
    }
    group.position.copy(startPos);
    group.lookAt(startPos.clone().add(vel));
    this.root.add(group);

    this._projectiles.push({
      mesh: group,
      vel: vel.multiplyScalar(atk.projectileSpeed || 24),
      damage: atk.damage,
      staggerSec: atk.staggerSec || 0.12,
      maxDist: atk.rangeMeters || 16,
      traveled: 0,
      isWater,
      isUnderwater,
    });
  }

  // -------------------------------------------------------------------------
  // 2. SIGNATURE ACTIVE HERO ABILITIES (Cooldown + Stamina + VFX + Spoken Voice!)
  // -------------------------------------------------------------------------

  triggerSignatureAbility(player, cameraController, world) {
    if (!player || !world) return false;
    const avatar = this.state.getAvatar();
    const ab = avatar?.ability;
    if (!ab) return false;

    if (this.abilityCooldown > 0.05) {
      this.state.showToast(`${ab.name} recharging (${this.abilityCooldown.toFixed(1)}s)`);
      return false;
    }

    const curStm = this.state.runtime.stamina ?? 100;
    if (curStm < ab.staminaCost) {
      this.state.showToast(`Not enough Stamina for ${ab.name} (needs ${ab.staminaCost} STM)`);
      return false;
    }

    // Consume Stamina & start individual per-ability cooldown
    this.state.updateHud({
      stamina: Math.max(0, curStm - ab.staminaCost),
      abilityCooldown: ab.cooldownSec,
      abilityMaxCooldown: ab.cooldownSec,
      calloutBanner: { text: `${ab.name.toUpperCase()}!`, color: avatar.accentColorHex || '#FFD15C' },
    });
    this.abilityCooldown = ab.cooldownSec;
    this.abilityMaxCooldown = ab.cooldownSec;
    this.calloutTimer = 1.65;

    // Speak ability out loud with unique character voice + signature SFX!
    this.voices?.playAbilityCallout(avatar.id);
    this.sfx?.playAbilitySfx(avatar.id);
    player.triggerAttackAnim(0.45);

    const isUnderwater = Boolean(world.isUnderwaterMap);

    if (avatar.id === 'scout') {
      this._castTempestDash(ab, player, cameraController, isUnderwater);
    } else if (avatar.id === 'tinker') {
      this._castArcCoil(ab, player, world, isUnderwater);
    } else if (avatar.id === 'mariner') {
      this._castRiptideSurge(ab, player, world, isUnderwater);
    } else if (avatar.id === 'naturalist') {
      this._castBrambleSnare(ab, player, cameraController, world, isUnderwater);
    }
    return true;
  }

  _castTempestDash(ab, player, cameraController, isUnderwater) {
    const { dir } = this._resolveAimDirection(player, cameraController, ab.dashDistanceMeters, isUnderwater);
    const speed = ab.dashDistanceMeters / ab.dashDurationSec;
    player.startDash({
      dirX: dir.x,
      dirZ: dir.z,
      speed,
      duration: ab.dashDurationSec,
      lift: 3.4, // Doubles as gap-closer & ledge vault!
      iFrames: ab.iFramesSec,
    });
    this._activeDash = {
      remaining: ab.dashDurationSec + 0.06,
      dir: dir.clone(),
      damage: ab.damage,
      staggerSec: ab.staggerSec,
      hitIds: new Set(),
      ribbonTimer: 0,
      isUnderwater,
    };
  }

  _castArcCoil(ab, player, world, isUnderwater) {
    const fwd = player.getForwardDirection(this._tmpDir);
    const px = player.position.x + fwd.x * 1.9;
    const pz = player.position.z + fwd.z * 1.9;
    const py = isUnderwater ? player.position.y : world.getTerrainHeight(px, pz);

    // Low-poly spinning brass clockwork gear coil
    const group = new THREE.Group();
    group.position.set(px, py, pz);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.46, 0.24, 8),
      new THREE.MeshStandardMaterial({ color: '#9E7A56', flatShading: true, roughness: 0.7 })
    );
    base.position.y = 0.12;
    const pylon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.16, 0.85, 6),
      new THREE.MeshStandardMaterial({ color: '#3A4454', flatShading: true, roughness: 0.6 })
    );
    pylon.position.y = 0.56;
    const gear = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.12, 8),
      new THREE.MeshStandardMaterial({
        color: '#F3BA42',
        emissive: '#FFB830',
        emissiveIntensity: 0.9,
        flatShading: true,
      })
    );
    gear.position.y = 1.02;
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshBasicMaterial({ color: '#FFF4A8' })
    );
    orb.position.y = 1.28;
    const rangeRing = new THREE.Mesh(
      new THREE.RingGeometry(ab.radiusMeters - 0.15, ab.radiusMeters, 16),
      new THREE.MeshBasicMaterial({
        color: '#FFD15C',
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    rangeRing.rotation.x = -Math.PI / 2;
    rangeRing.position.y = 0.08;
    group.add(base, pylon, gear, orb, rangeRing);
    this.root.add(group);

    this._activeCoils.push({
      group,
      gear,
      orb,
      pos: new THREE.Vector3(px, py + 1.28, pz),
      remaining: ab.durationSec,
      zapTimer: 0.05, // First zap almost instant!
      zapInterval: ab.zapIntervalSec,
      damage: ab.damagePerZap,
      maxTargets: ab.maxTargets,
      radius: ab.radiusMeters,
      stunSec: ab.stunSec,
      isUnderwater,
    });

    // Extra utility perk: highlight nearby hidden conduits, levers, mechanisms & leaks within 20m!
    let flagged = 0;
    if (Array.isArray(world.interactables)) {
      for (const item of world.interactables) {
        if (item.isActive && !item.isActive()) continue;
        if (!item.position) continue;
        const dist = item.position.distanceTo(player.position);
        if (dist <= ab.highlightRadiusMeters) {
          const lbl = (typeof item.label === 'function' ? item.label() : item.label || '').toLowerCase();
          if (/repair|tune|leak|lever|gear|valve|beacon|mirror|astrolabe|sundial|patch|prism|conduit|relay|bell/.test(lbl)) {
            world.spawnPulseRing?.(item.position, '#FFD15C');
            flagged++;
          }
        }
      }
    }
    if (flagged > 0) {
      this.state.showToast(`Arc Coil flagged ${flagged} nearby mechanism${flagged > 1 ? 's' : ''}!`);
    }
  }

  _castRiptideSurge(ab, player, world, isUnderwater) {
    // Expanding faceted aqua/seafoam wave ring + rising white triangular splash droplets
    const group = new THREE.Group();
    group.position.copy(player.position);

    const crestCount = 12;
    for (let i = 0; i < crestCount; i++) {
      const ang = (i / crestCount) * Math.PI * 2;
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.42, 1.15, 4),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? '#4CD1C8' : '#EEF8E8',
          transparent: true,
          opacity: 0.88,
        })
      );
      cone.position.set(Math.cos(ang) * 1.1, 0.55, Math.sin(ang) * 1.1);
      cone.rotation.z = -Math.cos(ang) * 0.35;
      cone.rotation.x = Math.sin(ang) * 0.35;
      group.add(cone);
    }
    this.root.add(group);
    this._activeWaves.push({
      group,
      age: 0,
      duration: 0.55,
      maxRadius: ab.radiusMeters,
    });

    // Grant Sera's 1-hit Water Shield
    this.waterShieldTimer = ab.shieldSec;
    this._shieldMesh.visible = true;
    this.state.updateHud({ waterShieldActive: true });

    // Extra utility perk: when cast in water, underwater, or aboard skiff -> speed burst + 25% O2 refill!
    const inWater = isUnderwater || player.isSwimming || Boolean(world.skiff?.occupied) || player.position.y <= (world.waterLevel ?? 0) + 0.3;
    if (inWater) {
      player.waterSpeedBoostTimer = Math.max(player.waterSpeedBoostTimer, ab.waterSpeedBoostSec);
      const maxO2 = this.state.runtime.maxOxygen || 65;
      const curO2 = this.state.runtime.oxygen ?? maxO2;
      const nextO2 = Math.min(maxO2, curO2 + maxO2 * ab.oxygenRefillFraction);
      this.state.updateHud({ oxygen: nextO2 });
      this.state.showToast('Riptide Surge: +35% Water Speed & +25% O2!');
    }

    // Immediate 360° radial knockback + slow + damage against surrounding enemies
    const enemies = this.combat ? this.combat.getActiveEnemies(isUnderwater) : [];
    for (const e of enemies) {
      const dx = e.group.position.x - player.position.x;
      const dz = e.group.position.z - player.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > ab.radiusMeters) continue;
      const push = new THREE.Vector3(dx, 0, dz);
      if (push.lengthSq() < 1e-4) push.set(1, 0, 0);
      else push.normalize();
      this.combat.damageEnemy(e, ab.damage, {
        staggerSec: 0.45,
        slowSec: ab.slowSec,
        slowMult: ab.slowMult,
        knockbackDir: push,
        knockbackMeters: ab.knockbackMeters,
        interruptHeavy: true,
        sparkColor: '#66E6DB',
      });
    }
  }

  _castBrambleSnare(ab, player, cameraController, world, isUnderwater) {
    const { dir, target } = this._resolveAimDirection(player, cameraController, ab.radiusMeters + 4, isUnderwater);
    let cx = player.position.x + dir.x * 4.2;
    let cz = player.position.z + dir.z * 4.2;
    if (target) {
      cx = target.group.position.x;
      cz = target.group.position.z;
    }
    const cy = isUnderwater ? player.position.y : world.getTerrainHeight(cx, cz);

    // Staggered olive-sage faceted thorn spikes erupting around the snare ring + golden pollen bits
    const group = new THREE.Group();
    group.position.set(cx, cy, cz);

    const spikes = [];
    const spikeCount = 14;
    for (let i = 0; i < spikeCount; i++) {
      const ang = (i / spikeCount) * Math.PI * 2;
      const r = ab.radiusMeters * (0.45 + (i % 3) * 0.24);
      const h = 1.05 + (i % 3) * 0.42;
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, h, 4),
        new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? '#749374' : '#A2AB74',
          flatShading: true,
          roughness: 0.88,
        })
      );
      spike.position.set(Math.cos(ang) * r, 0, Math.sin(ang) * r);
      spike.rotation.z = -Math.cos(ang) * 0.28;
      spike.rotation.x = Math.sin(ang) * 0.28;
      group.add(spike);
      spikes.push({ mesh: spike, targetY: h * 0.48 });
    }

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(ab.radiusMeters - 0.2, ab.radiusMeters, 14),
      new THREE.MeshBasicMaterial({
        color: '#B2B97A',
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    group.add(ring);

    const pollens = [];
    for (let i = 0; i < 10; i++) {
      const p = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.09, 0),
        new THREE.MeshBasicMaterial({ color: '#FFEF9A', transparent: true, opacity: 0.9 })
      );
      const ang = (i / 10) * Math.PI * 2;
      const r = 1.2 + (i % 4) * 1.1;
      p.position.set(Math.cos(ang) * r, 0.4 + (i % 3) * 0.4, Math.sin(ang) * r);
      group.add(p);
      pollens.push({ mesh: p, baseY: p.position.y, phase: i * 0.9 });
    }

    this.root.add(group);
    this._activeSnares.push({
      group,
      spikes,
      pollens,
      center: new THREE.Vector3(cx, cy, cz),
      radius: ab.radiusMeters,
      remaining: ab.durationSec,
      age: 0,
      tickTimer: 0.05,
      dotPerSec: ab.dotPerSec,
      hpSiphon: ab.hpSiphonPerTarget,
      stmSiphon: ab.staminaSiphonPerTarget,
      siphonedIds: new Set(),
      isUnderwater,
    });

    // Extra utility perk: highlight nearby herbs / spoor / collectibles within 24m (leaves passive wildlife calm!)
    if (Array.isArray(world.interactables)) {
      let spoorCount = 0;
      for (const item of world.interactables) {
        if (item.isActive && !item.isActive()) continue;
        if (!item.position) continue;
        if (item.position.distanceTo(player.position) <= ab.spoorRadiusMeters) {
          const lbl = (typeof item.label === 'function' ? item.label() : item.label || '').toLowerCase();
          if (/herb|mint|flower|pearl|shell|spoor|track|pick|gather|specimen|journal|letter/.test(lbl)) {
            world.spawnPulseRing?.(item.position, '#B2B97A');
            spoorCount++;
          }
        }
      }
      if (spoorCount > 0) {
        this.state.showToast(`Bramble Snare revealed ${spoorCount} nearby spoor/gatherable${spoorCount > 1 ? 's' : ''}!`);
      }
    }
  }

  _spawnLightningBoltLine(from, to) {
    const pts = [];
    const segs = 5;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = new THREE.Vector3().lerpVectors(from, to, t);
      if (i > 0 && i < segs) {
        p.x += (Math.random() - 0.5) * 0.75;
        p.y += (Math.random() - 0.5) * 0.55;
        p.z += (Math.random() - 0.5) * 0.75;
      }
      pts.push(p);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color: '#FFD15C', transparent: true, opacity: 1.0 });
    const line = new THREE.Line(geo, mat);
    this.root.add(line);
    this._ephemeralVfx.push({ mesh: line, age: 0, maxAge: 0.24, grow: 0 });
  }

  update(dt, elapsed, { player, world, isUnderwater = false }) {
    // 1. Cooldown timers & callout banner decay
    if (this.basicAttackCooldown > 0) {
      this.basicAttackCooldown = Math.max(0, this.basicAttackCooldown - dt);
    }
    if (this.abilityCooldown > 0) {
      this.abilityCooldown = Math.max(0, this.abilityCooldown - dt);
      this.state.updateHud({ abilityCooldown: this.abilityCooldown });
    }
    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) {
        this.state.updateHud({ calloutBanner: null });
      }
    }

    // 2. Sera's 1-hit Water Shield visual orbit
    if (this.waterShieldTimer > 0 && player) {
      this.waterShieldTimer -= dt;
      this._shieldMesh.visible = true;
      this._shieldMesh.position.set(player.position.x, player.position.y + 1.05, player.position.z);
      this._shieldMesh.rotation.y += dt * 1.9;
      this._shieldMesh.rotation.x = Math.sin(elapsed * 2.5) * 0.2;
      if (this.waterShieldTimer <= 0) {
        this._shieldMesh.visible = false;
        this.state.updateHud({ waterShieldActive: false });
      }
    }

    // 3. Kael's Tempest Dash active line pierce & cream-and-teal triangular ribbon trail!
    if (this._activeDash && player) {
      const d = this._activeDash;
      d.remaining -= dt;
      d.ribbonTimer -= dt;
      if (d.ribbonTimer <= 0) {
        d.ribbonTimer = 0.032;
        const tri = new THREE.Mesh(
          new THREE.ConeGeometry(0.42, 1.35, 3),
          new THREE.MeshBasicMaterial({
            color: Math.random() > 0.45 ? '#FFF5E4' : '#4CD1C8',
            transparent: true,
            opacity: 0.85,
          })
        );
        tri.position.set(player.position.x, player.position.y + 0.95, player.position.z);
        tri.rotation.y = Math.atan2(d.dir.x, d.dir.z);
        tri.rotation.x = -Math.PI / 2;
        this.root.add(tri);
        this._ephemeralVfx.push({ mesh: tri, age: 0, maxAge: 0.34, grow: 0.6 });
      }

      const enemies = this.combat ? this.combat.getActiveEnemies(d.isUnderwater) : [];
      for (const e of enemies) {
        if (d.hitIds.has(e.id)) continue;
        if (e.group.position.distanceTo(player.position) <= 2.75) {
          d.hitIds.add(e.id);
          this.combat.damageEnemy(e, d.damage, {
            staggerSec: d.staggerSec,
            knockbackDir: d.dir,
            knockbackMeters: 2.8,
            interruptHeavy: true,
            sparkColor: '#FFF5E4',
          });
        }
      }
      if (d.remaining <= 0) this._activeDash = null;
    }

    // 4. Bram's deployed Arc Coils (spinning brass gear + chaining golden zigzag lightning!)
    for (let i = this._activeCoils.length - 1; i >= 0; i--) {
      const c = this._activeCoils[i];
      c.remaining -= dt;
      c.gear.rotation.y += dt * 7.5;
      c.orb.rotation.y -= dt * 5.0;
      c.zapTimer -= dt;

      if (c.zapTimer <= 0) {
        c.zapTimer = c.zapInterval;
        const enemies = this.combat ? this.combat.getActiveEnemies(c.isUnderwater) : [];
        const nearby = enemies
          .filter((e) => e.group.position.distanceTo(c.pos) <= c.radius)
          .sort((a, b) => a.group.position.distanceTo(c.pos) - b.group.position.distanceTo(c.pos))
          .slice(0, c.maxTargets);

        let prevOrigin = c.pos;
        for (const e of nearby) {
          const hitPt = e.group.position.clone().add(new THREE.Vector3(0, 1.15, 0));
          this._spawnLightningBoltLine(prevOrigin, hitPt);
          this.combat.damageEnemy(e, c.damage, {
            stunSec: c.stunSec,
            interruptHeavy: true,
            sparkColor: '#FFD15C',
          });
          prevOrigin = hitPt;
        }
        if (nearby.length > 0) this.sfx?.playAbilitySfx('tinker');
      }

      if (c.remaining <= 0) {
        this.root.remove(c.group);
        this._activeCoils.splice(i, 1);
      }
    }

    // 5. Sera's expanding Riptide Surge waves
    for (let i = this._activeWaves.length - 1; i >= 0; i--) {
      const w = this._activeWaves[i];
      w.age += dt;
      const t = Math.min(1, w.age / w.duration);
      const scaleXZ = 1.0 + t * (w.maxRadius / 1.1);
      w.group.scale.set(scaleXZ, 1.0 - t * 0.45, scaleXZ);
      w.group.rotation.y += dt * 1.4;
      w.group.traverse((ch) => {
        if (ch.isMesh && ch.material) ch.material.opacity = (1 - t) * 0.88;
      });
      if (t >= 1) {
        this.root.remove(w.group);
        this._activeWaves.splice(i, 1);
      }
    }

    // 6. Lyra's Bramble Snare thorny rings (root + DoT + HP/Stamina siphon!)
    for (let i = this._activeSnares.length - 1; i >= 0; i--) {
      const s = this._activeSnares[i];
      s.age += dt;
      s.remaining -= dt;
      const riseT = Math.min(1, s.age / 0.25);
      for (const sp of s.spikes) {
        sp.mesh.position.y = sp.targetY * riseT;
      }
      for (const pol of s.pollens) {
        pol.mesh.position.y = pol.baseY + Math.sin(elapsed * 2.8 + pol.phase) * 0.42 + s.age * 0.12;
        pol.mesh.rotation.y += dt * 3;
      }

      s.tickTimer -= dt;
      if (s.tickTimer <= 0) {
        s.tickTimer = 0.5; // Apply steady DoT every 0.5s
        const enemies = this.combat ? this.combat.getActiveEnemies(s.isUnderwater) : [];
        for (const e of enemies) {
          if (Math.hypot(e.group.position.x - s.center.x, e.group.position.z - s.center.z) <= s.radius) {
            this.combat.damageEnemy(e, s.dotPerSec * 0.5, {
              rootSec: 0.9,
              sparkColor: '#A2AB74',
            });
            // Siphon HP & Stamina once per trapped target!
            if (!s.siphonedIds.has(e.id)) {
              s.siphonedIds.add(e.id);
              const maxHp = this.state.runtime.maxHp || 100;
              const maxStm = this.state.runtime.maxStamina || 100;
              this.state.updateHud({
                hp: Math.min(maxHp, (this.state.runtime.hp ?? maxHp) + s.hpSiphon),
                stamina: Math.min(maxStm, (this.state.runtime.stamina ?? maxStm) + s.stmSiphon),
              });
            }
          }
        }
      }

      if (s.remaining <= 0) {
        this.root.remove(s.group);
        this._activeSnares.splice(i, 1);
      }
    }

    // 7. Ranged Projectiles (Sera Water Splash bolts & Lyra Shortbow arrows!)
    for (let i = this._projectiles.length - 1; i >= 0; i--) {
      const pr = this._projectiles[i];
      const stepDist = pr.vel.length() * dt;
      pr.mesh.position.addScaledVector(pr.vel, dt);
      pr.traveled += stepDist;
      if (pr.isWater) pr.mesh.rotation.z += dt * 10;

      let hit = false;
      const enemies = this.combat ? this.combat.getActiveEnemies(pr.isUnderwater) : [];
      for (const e of enemies) {
        const dx = e.group.position.x - pr.mesh.position.x;
        const dz = e.group.position.z - pr.mesh.position.z;
        const dy = e.group.position.y + 1.0 - pr.mesh.position.y;
        if (Math.hypot(dx, dz) < 1.35 && Math.abs(dy) < 1.6) {
          this.combat.damageEnemy(e, pr.damage, {
            staggerSec: pr.staggerSec,
            knockbackDir: pr.vel.clone().setY(0).normalize(),
            knockbackMeters: pr.isWater ? 1.6 : 0.8,
            sparkColor: pr.isWater ? '#4CD1C8' : '#DFCE9A',
          });
          hit = true;
          break;
        }
      }

      if (hit || pr.traveled >= pr.maxDist) {
        if (pr.isWater && this.combat) {
          this.combat.spawnImpactSparks(pr.mesh.position, '#EEF8E8', 6);
        }
        this.root.remove(pr.mesh);
        this._projectiles.splice(i, 1);
      }
    }

    // 8. Ephemeral VFX decay (slashes, ribbons, lightning bolts)
    for (let i = this._ephemeralVfx.length - 1; i >= 0; i--) {
      const v = this._ephemeralVfx[i];
      v.age += dt;
      const t = v.age / v.maxAge;
      if (t >= 1) {
        this.root.remove(v.mesh);
        v.mesh.geometry?.dispose?.();
        v.mesh.material?.dispose?.();
        this._ephemeralVfx.splice(i, 1);
      } else {
        if (v.grow) v.mesh.scale.setScalar(1 + t * v.grow);
        if (v.mesh.material) v.mesh.material.opacity = (1 - t) * 0.9;
      }
    }
  }
}
