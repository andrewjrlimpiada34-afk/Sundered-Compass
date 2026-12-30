import * as THREE from 'three';
import { assets } from '../core/assets.js';
import { createContactShadow } from './terrainUtils.js';

/**
 * Escalating Biome-Themed Enemy Rosters across ALL 5 Regions of Orelia:
 *   - Map 1 (Briarhaven Town):      2 enemies (Beginner intro — village square stays peaceful!)
 *   - Map 2 (Ironpeak Ridge):       4 enemies (Easy-Medium alpine raiders & frost golems)
 *   - Map 3 (Solis Cay):            6 enemies (Medium coastal corsairs & reef brutes)
 *   - Map 4 (The Abyssal Shelf):    7 enemies (Hard 3D-swimming trench lurkers & sentinels)
 *   - Map 5 (The Convergent Reach): 9 enemies (Master multi-biome foes + Drift Warden Mini-Boss!)
 */
export const MAP_ENEMY_ROSTERS = {
  map_01_briarhaven: [
    { id: 'm1_stalker_east', name: 'Drift Stalker', model: '/assets/models/enemies/enemy_drift_stalker.glb', x: 24, z: -4, hp: 55, damage: 11, speed: 3.3, aggroRadius: 11.5, attackRange: 2.3, scale: 1.0 },
    { id: 'm1_stalker_north', name: 'Drift Stalker', model: '/assets/models/enemies/enemy_drift_stalker.glb', x: 11, z: -28, hp: 60, damage: 12, speed: 3.4, aggroRadius: 12.0, attackRange: 2.3, scale: 1.04 },
  ],
  map_02_ironpeak: [
    { id: 'm2_raider_foundry', name: 'Crag Stalker', model: '/assets/models/enemies/enemy_drift_stalker.glb', x: -16, z: 26, hp: 74, damage: 14, speed: 3.6, aggroRadius: 12.5, attackRange: 2.4, scale: 1.06 },
    { id: 'm2_golem_station', name: 'Frost-Wisp Golem', model: '/assets/models/enemies/enemy_frost_golem.glb', x: 16, z: 4, hp: 96, damage: 18, speed: 2.5, aggroRadius: 12.0, attackRange: 2.7, heavyAttacker: true, scale: 1.05 },
    { id: 'm2_raider_gorge', name: 'Crag Stalker', model: '/assets/models/enemies/enemy_drift_stalker.glb', x: 14, z: -18, hp: 78, damage: 14, speed: 3.7, aggroRadius: 12.5, attackRange: 2.4, scale: 1.06 },
    { id: 'm2_golem_spire', name: 'Frost-Wisp Golem', model: '/assets/models/enemies/enemy_frost_golem.glb', x: -10, z: -40, hp: 105, damage: 19, speed: 2.6, aggroRadius: 13.0, attackRange: 2.8, heavyAttacker: true, scale: 1.1 },
  ],
  map_03_solis_cay: [
    { id: 'm3_corsair_cove', name: 'Drift Corsair', model: '/assets/models/enemies/enemy_corsair.glb', x: -16, z: 2, hp: 85, damage: 15, speed: 3.9, aggroRadius: 12.5, attackRange: 2.4, scale: 1.02 },
    { id: 'm3_brute_east', name: 'Reef Brute', model: '/assets/models/enemies/enemy_frost_golem.glb', x: 13, z: 4, hp: 108, damage: 19, speed: 2.6, aggroRadius: 11.5, attackRange: 2.7, heavyAttacker: true, scale: 0.96 },
    { id: 'm3_corsair_bluff', name: 'Drift Corsair', model: '/assets/models/enemies/enemy_corsair.glb', x: 38, z: 12, hp: 90, damage: 16, speed: 4.0, aggroRadius: 13.0, attackRange: 2.4, scale: 1.04 },
    { id: 'm3_brute_sandbar', name: 'Reef Brute', model: '/assets/models/enemies/enemy_frost_golem.glb', x: 35, z: 4, hp: 110, damage: 19, speed: 2.7, aggroRadius: 12.0, attackRange: 2.7, heavyAttacker: true, scale: 0.98 },
    { id: 'm3_corsair_lh', name: 'Drift Corsair', model: '/assets/models/enemies/enemy_corsair.glb', x: -10, z: -1, hp: 88, damage: 16, speed: 3.9, aggroRadius: 12.0, attackRange: 2.4, scale: 1.02 },
    { id: 'm3_brute_shoal', name: 'Reef Brute', model: '/assets/models/enemies/enemy_frost_golem.glb', x: 30, z: -36, hp: 115, damage: 20, speed: 2.7, aggroRadius: 13.0, attackRange: 2.8, heavyAttacker: true, scale: 1.04 },
  ],
  map_04_abyssal_shelf: [
    { id: 'm4_lurker_bell', name: 'Trench Lurker', model: '/assets/models/enemies/enemy_abyss_lurker.glb', x: 12, y: -14.0, z: 28, hp: 105, damage: 17, speed: 4.1, aggroRadius: 14.0, attackRange: 2.8, underwater: true, scale: 1.05 },
    { id: 'm4_sentinel_clam', name: 'Abyssal Sentinel', model: '/assets/models/enemies/enemy_frost_golem.glb', x: 24, y: -15.5, z: 8, hp: 125, damage: 20, speed: 2.9, aggroRadius: 13.5, attackRange: 3.0, underwater: true, heavyAttacker: true, scale: 1.0 },
    { id: 'm4_lurker_colonnade', name: 'Trench Lurker', model: '/assets/models/enemies/enemy_abyss_lurker.glb', x: -22, y: -16.5, z: 6, hp: 108, damage: 17, speed: 4.2, aggroRadius: 14.0, attackRange: 2.8, underwater: true, scale: 1.08 },
    { id: 'm4_sentinel_kelp', name: 'Abyssal Sentinel', model: '/assets/models/enemies/enemy_frost_golem.glb', x: 20, y: -17.5, z: -12, hp: 128, damage: 21, speed: 2.9, aggroRadius: 14.0, attackRange: 3.0, underwater: true, heavyAttacker: true, scale: 1.04 },
    { id: 'm4_lurker_trench', name: 'Trench Lurker', model: '/assets/models/enemies/enemy_abyss_lurker.glb', x: -22, y: -20.0, z: -18, hp: 112, damage: 18, speed: 4.3, aggroRadius: 14.5, attackRange: 2.9, underwater: true, scale: 1.1 },
    { id: 'm4_sentinel_sanctum', name: 'Abyssal Sentinel', model: '/assets/models/enemies/enemy_frost_golem.glb', x: 12, y: -21.0, z: -30, hp: 132, damage: 21, speed: 3.0, aggroRadius: 14.5, attackRange: 3.0, underwater: true, heavyAttacker: true, scale: 1.06 },
    { id: 'm4_lurker_vault', name: 'Trench Lurker', model: '/assets/models/enemies/enemy_abyss_lurker.glb', x: -6, y: -22.5, z: -42, hp: 120, damage: 19, speed: 4.4, aggroRadius: 15.0, attackRange: 2.9, underwater: true, scale: 1.12 },
  ],
  map_05_convergent_reach: [
    { id: 'm5_stalker_south', name: 'Drift Stalker', model: '/assets/models/enemies/enemy_drift_stalker.glb', x: -18, z: 46, hp: 95, damage: 16, speed: 3.8, aggroRadius: 13.0, attackRange: 2.4, scale: 1.08 },
    { id: 'm5_stalker_east', name: 'Drift Stalker', model: '/assets/models/enemies/enemy_drift_stalker.glb', x: 22, z: 42, hp: 95, damage: 16, speed: 3.8, aggroRadius: 13.0, attackRange: 2.4, scale: 1.08 },
    { id: 'm5_golem_crag1', name: 'Frost-Wisp Golem', model: '/assets/models/enemies/enemy_frost_golem.glb', x: 42, z: 18, hp: 130, damage: 21, speed: 2.8, aggroRadius: 13.5, attackRange: 2.9, heavyAttacker: true, scale: 1.08 },
    { id: 'm5_golem_crag2', name: 'Frost-Wisp Golem', model: '/assets/models/enemies/enemy_frost_golem.glb', x: 56, z: -6, hp: 135, damage: 22, speed: 2.8, aggroRadius: 13.5, attackRange: 2.9, heavyAttacker: true, scale: 1.1 },
    { id: 'm5_corsair_lagoon1', name: 'Drift Corsair', model: '/assets/models/enemies/enemy_corsair.glb', x: -46, z: 16, hp: 112, damage: 18, speed: 4.1, aggroRadius: 13.5, attackRange: 2.5, scale: 1.05 },
    { id: 'm5_corsair_lagoon2', name: 'Drift Corsair', model: '/assets/models/enemies/enemy_corsair.glb', x: -64, z: -10, hp: 115, damage: 18, speed: 4.1, aggroRadius: 13.5, attackRange: 2.5, scale: 1.05 },
    { id: 'm5_lurker_trench1', name: 'Trench Lurker', model: '/assets/models/enemies/enemy_abyss_lurker.glb', x: -8, y: -19.5, z: -64, hp: 125, damage: 19, speed: 4.3, aggroRadius: 14.5, attackRange: 2.9, underwater: true, scale: 1.1 },
    { id: 'm5_lurker_trench2', name: 'Trench Lurker', model: '/assets/models/enemies/enemy_abyss_lurker.glb', x: 10, y: -21.0, z: -76, hp: 130, damage: 20, speed: 4.3, aggroRadius: 14.5, attackRange: 2.9, underwater: true, scale: 1.12 },
    { id: 'm5_boss_warden', name: 'Drift Warden', model: '/assets/models/enemies/enemy_drift_warden.glb', x: 0, z: -24, hp: 220, damage: 26, speed: 3.3, aggroRadius: 15.5, attackRange: 3.4, heavyAttacker: true, isBoss: true, scale: 1.15 },
  ],
};

function createEnemyBarSprite(name, isBoss = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 56;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(isBoss ? 2.6 : 1.9, isBoss ? 0.75 : 0.56, 1);
  sprite.visible = false;

  const redraw = (hp, maxHp, statusText = '') => {
    ctx.clearRect(0, 0, 192, 56);
    // Title pill
    ctx.font = '800 16px Trebuchet MS, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = isBoss ? '#FFD15C' : '#FFF5E4';
    ctx.strokeStyle = '#07215A';
    ctx.lineWidth = 4;
    const title = statusText ? `${name} · ${statusText}` : name;
    ctx.strokeText(title, 96, 20);
    ctx.fillText(title, 96, 20);

    // HP bar background
    ctx.fillStyle = 'rgba(7, 25, 68, 0.9)';
    ctx.fillRect(20, 29, 152, 16);
    ctx.strokeStyle = '#E8DFBE';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(20, 29, 152, 16);

    const pct = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    ctx.fillStyle = isBoss ? '#F3BA42' : '#F4606C';
    ctx.fillRect(23, 32, Math.round(146 * pct), 10);
    tex.needsUpdate = true;
  };
  redraw(100, 100, '');
  return { sprite, redraw, dispose: () => { tex.dispose(); mat.dispose(); } };
}

/**
 * Reusable 5-Map Combat & Escalating Enemy Encounter System.
 * Handles grounded enemy spawning (zero-float via TerrainGrounder + contact shadows),
 * patrol/aggro/telegraph/attack AI, crowd-control states (stagger, stun, slow, root, knockback),
 * Sera 1-hit Water Shield & Kael Tempest Dash i-frame dodges, and gentle Waystone recovery.
 */
export class CombatSystem {
  constructor(scene, state, { sfx } = {}) {
    this.scene = scene;
    this.state = state;
    this.sfx = sfx || null;

    this.root = new THREE.Group();
    this.root.name = 'CombatEnemiesRoot';
    this.scene.add(this.root);

    this.enemies = [];
    this._sparks = [];
    this._world = null;
    this._mapId = null;
    this._loadSeq = 0;
    this._outOfCombatTimer = 0;

    // Shared geometries/materials for telegraphs & status rings
    this._telegraphGeo = new THREE.RingGeometry(0.95, 1.35, 10);
    this._telegraphGeo.rotateX(-Math.PI / 2);
    this._telegraphMat = new THREE.MeshBasicMaterial({
      color: '#F4606C',
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this._statusGeo = new THREE.RingGeometry(0.75, 1.02, 8);
    this._statusGeo.rotateX(-Math.PI / 2);
    this._sparkGeo = new THREE.OctahedronGeometry(0.14, 0);
  }

  clear() {
    this._loadSeq++;
    for (const e of this.enemies) {
      this.root.remove(e.group);
      e.bar.dispose();
      e.statusRing.material.dispose();
    }
    this.enemies.length = 0;
    for (const sp of this._sparks) {
      this.root.remove(sp.mesh);
      sp.mesh.material.dispose();
    }
    this._sparks.length = 0;
  }

  async loadForMap(mapId, world) {
    this.clear();
    const seq = ++this._loadSeq;
    this._mapId = mapId;
    this._world = world;

    const specs = MAP_ENEMY_ROSTERS[mapId] || [];
    for (const spec of specs) {
      const model = await assets.cloneStaticModel(spec.model, { castShadow: true, receiveShadow: true });
      if (seq !== this._loadSeq) return;

      const group = new THREE.Group();
      group.name = `Enemy_${spec.id}`;
      model.scale.setScalar(spec.scale || 1.0);
      group.add(model);

      const startY = spec.underwater
        ? spec.y
        : world.getTerrainHeight(spec.x, spec.z) - 0.02;
      group.position.set(spec.x, startY, spec.z);

      if (!spec.underwater) {
        group.add(createContactShadow(spec.isBoss ? 0.85 : 0.56, 0.045));
      }

      // Coral telegraphed windup danger ring
      const telegraph = new THREE.Mesh(this._telegraphGeo, this._telegraphMat);
      telegraph.position.y = 0.09;
      telegraph.visible = false;
      group.add(telegraph);

      // Status indicator ring (gold = STUN, sage = ROOT, aqua = SLOW)
      const statusRing = new THREE.Mesh(
        this._statusGeo,
        new THREE.MeshBasicMaterial({
          color: '#FFD15C',
          transparent: true,
          opacity: 0.82,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      statusRing.position.y = 0.14;
      statusRing.visible = false;
      group.add(statusRing);

      // Floating HP & status bar
      const bar = createEnemyBarSprite(spec.name, spec.isBoss);
      bar.sprite.position.set(0, spec.isBoss ? 3.15 : 2.35, 0);
      group.add(bar.sprite);

      this.root.add(group);
      this.enemies.push({
        ...spec,
        maxHp: spec.hp,
        group,
        model,
        telegraph,
        statusRing,
        bar,
        homePos: new THREE.Vector3(spec.x, startY, spec.z),
        alive: true,
        respawnTimer: 0,
        aiState: 'patrol', // 'patrol' | 'chase' | 'windup' | 'cooldown'
        windupTimer: 0,
        attackCooldown: 0,
        staggerTimer: 0,
        stunTimer: 0,
        slowTimer: 0,
        slowMult: 1.0,
        rootTimer: 0,
        knockVel: new THREE.Vector3(),
        patrolAngle: Math.random() * Math.PI * 2,
        hitFlash: 0,
        engaged: false,
      });
    }
  }

  getActiveEnemies(isUnderwater = false) {
    return this.enemies.filter((e) => e.alive && Boolean(e.underwater) === Boolean(isUnderwater));
  }

  spawnImpactSparks(pos, colorHex = '#FFD15C', count = 7) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
      const mesh = new THREE.Mesh(this._sparkGeo, mat);
      mesh.position.copy(pos).add(new THREE.Vector3(0, 1.0, 0));
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const spd = 2.6 + Math.random() * 3.6;
      const vel = new THREE.Vector3(Math.cos(ang) * spd, 2.5 + Math.random() * 2.8, Math.sin(ang) * spd);
      this.root.add(mesh);
      this._sparks.push({ mesh, vel, age: 0, maxAge: 0.48 });
    }
  }

  /**
   * Apply damage & crowd control to a single enemy (called by AbilitySystem weapons & skills).
   */
  damageEnemy(
    enemy,
    amount,
    {
      staggerSec = 0,
      stunSec = 0,
      slowSec = 0,
      slowMult = 0.5,
      rootSec = 0,
      knockbackDir = null,
      knockbackMeters = 0,
      interruptHeavy = false,
      sparkColor = '#FFD15C',
    } = {}
  ) {
    if (!enemy || !enemy.alive) return { hit: false, defeated: false };

    enemy.engaged = true;
    enemy.hp = Math.max(0, enemy.hp - amount);
    enemy.hitFlash = 0.16;

    if (staggerSec > 0) enemy.staggerTimer = Math.max(enemy.staggerTimer, staggerSec);
    if (stunSec > 0) enemy.stunTimer = Math.max(enemy.stunTimer, stunSec);
    if (slowSec > 0) {
      enemy.slowTimer = Math.max(enemy.slowTimer, slowSec);
      enemy.slowMult = Math.min(enemy.slowMult, slowMult);
    }
    if (rootSec > 0) enemy.rootTimer = Math.max(enemy.rootTimer, rootSec);

    // Interrupt heavy telegraph on stun, stagger, or explicit interrupt!
    if ((interruptHeavy || stunSec > 0 || staggerSec >= 0.3) && enemy.aiState === 'windup') {
      enemy.aiState = 'cooldown';
      enemy.windupTimer = 0;
      enemy.attackCooldown = 1.25;
      enemy.telegraph.visible = false;
    }

    if (knockbackDir && knockbackMeters > 0) {
      const resist = enemy.isBoss ? 0.45 : 1.0;
      enemy.knockVel.addScaledVector(knockbackDir, knockbackMeters * 2.8 * resist);
    }

    this.spawnImpactSparks(enemy.group.position, sparkColor, amount >= 25 ? 10 : 6);
    this.sfx?.playCombatHit(amount >= 22);

    if (enemy.hp <= 0) {
      enemy.alive = false;
      enemy.respawnTimer = enemy.isBoss ? 65.0 : 45.0;
      enemy.group.visible = false;
      enemy.telegraph.visible = false;
      this.spawnImpactSparks(enemy.group.position, '#66E6DB', 14);
      this.sfx?.playEnemyDefeat();

      // Reward crisp defeat recovery (+10 HP & +14 Stamina!)
      const maxHp = this.state.runtime.maxHp || 100;
      const maxStm = this.state.runtime.maxStamina || 100;
      this.state.updateHud({
        hp: Math.min(maxHp, (this.state.runtime.hp ?? maxHp) + 10),
        stamina: Math.min(maxStm, (this.state.runtime.stamina ?? maxStm) + 14),
      });
      this.state.showToast(`${enemy.name} defeated! (+10 HP · +14 STM)`);
      return { hit: true, defeated: true };
    }

    this._redrawBar(enemy);
    return { hit: true, defeated: false };
  }

  _redrawBar(enemy) {
    let status = '';
    if (enemy.stunTimer > 0) status = 'STUNNED';
    else if (enemy.rootTimer > 0) status = 'ROOTED';
    else if (enemy.slowTimer > 0) status = 'SLOWED';
    else if (enemy.aiState === 'windup') status = 'ATTACK!';
    enemy.bar.redraw(enemy.hp, enemy.maxHp, status);
    enemy.bar.sprite.visible = enemy.engaged || enemy.hp < enemy.maxHp;
  }

  update(dt, elapsed, { player, world, abilitySystem, isUnderwater = false }) {
    if (!player || !world) return;
    const playerPos = player.position;
    const avatar = this.state.getAvatar();
    const aggroMult = avatar?.perk?.modifiers?.wildlifeAggroRadiusMult ?? 1.0;

    // 1. Update faceted impact sparks
    for (let i = this._sparks.length - 1; i >= 0; i--) {
      const sp = this._sparks[i];
      sp.age += dt;
      if (sp.age >= sp.maxAge) {
        this.root.remove(sp.mesh);
        sp.mesh.material.dispose();
        this._sparks.splice(i, 1);
      } else {
        sp.vel.y -= 11.5 * dt;
        sp.mesh.position.addScaledVector(sp.vel, dt);
        sp.mesh.rotation.x += dt * 7;
        sp.mesh.rotation.y += dt * 5;
        const t = 1 - sp.age / sp.maxAge;
        sp.mesh.scale.setScalar(t);
        sp.mesh.material.opacity = t;
      }
    }

    // 2. Gentle out-of-combat HP recovery
    this._outOfCombatTimer += dt;
    const curHp = this.state.runtime.hp ?? 100;
    const maxHp = this.state.runtime.maxHp || 100;
    if (this._outOfCombatTimer > 5.5 && curHp < maxHp) {
      this.state.updateHud({ hp: Math.min(maxHp, curHp + 4.0 * dt) });
    }

    // 3. Update enemies matching active layer (surface vs underwater)
    const worldLimit = (world.worldHalfSize || 68) - 5;
    for (const e of this.enemies) {
      const layerMatches = Boolean(e.underwater) === Boolean(isUnderwater);
      if (!e.alive) {
        e.respawnTimer -= dt;
        if (e.respawnTimer <= 0) {
          e.alive = true;
          e.hp = e.maxHp;
          e.engaged = false;
          e.aiState = 'patrol';
          e.stunTimer = 0;
          e.rootTimer = 0;
          e.slowTimer = 0;
          e.staggerTimer = 0;
          e.knockVel.set(0, 0, 0);
          e.group.position.copy(e.homePos);
          e.group.visible = layerMatches;
          e.bar.sprite.visible = false;
        }
        continue;
      }

      e.group.visible = layerMatches;
      if (!layerMatches) continue;

      // Decay status timers
      if (e.stunTimer > 0) e.stunTimer = Math.max(0, e.stunTimer - dt);
      if (e.rootTimer > 0) e.rootTimer = Math.max(0, e.rootTimer - dt);
      if (e.staggerTimer > 0) e.staggerTimer = Math.max(0, e.staggerTimer - dt);
      if (e.slowTimer > 0) {
        e.slowTimer = Math.max(0, e.slowTimer - dt);
        if (e.slowTimer <= 0) e.slowMult = 1.0;
      }
      if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      if (e.hitFlash > 0) {
        e.hitFlash = Math.max(0, e.hitFlash - dt);
        e.model.scale.setScalar((e.scale || 1.0) * (1 + e.hitFlash * 0.55));
      } else {
        e.model.scale.setScalar(e.scale || 1.0);
      }

      // Status ring visual feedback
      if (e.stunTimer > 0) {
        e.statusRing.visible = true;
        e.statusRing.material.color.set('#FFD15C');
        e.statusRing.rotation.z = elapsed * 6;
      } else if (e.rootTimer > 0) {
        e.statusRing.visible = true;
        e.statusRing.material.color.set('#8A9D6F');
        e.statusRing.rotation.z = elapsed * 2;
      } else if (e.slowTimer > 0) {
        e.statusRing.visible = true;
        e.statusRing.material.color.set('#4CD1C8');
        e.statusRing.rotation.z = -elapsed * 3;
      } else {
        e.statusRing.visible = false;
      }

      // Apply knockback impulse smoothly
      if (e.knockVel.lengthSq() > 0.04) {
        e.group.position.x = THREE.MathUtils.clamp(e.group.position.x + e.knockVel.x * dt, -worldLimit, worldLimit);
        e.group.position.z = THREE.MathUtils.clamp(e.group.position.z + e.knockVel.z * dt, -worldLimit, worldLimit);
        e.knockVel.multiplyScalar(Math.exp(-7.5 * dt));
      }

      // Skip AI movement while stunned or staggered
      const incapacitated = e.stunTimer > 0 || e.staggerTimer > 0;
      const distPlayer = e.group.position.distanceTo(playerPos);
      const distHome = e.group.position.distanceTo(e.homePos);
      const effectiveAggro = e.aggroRadius * (e.engaged ? 1.45 : aggroMult);

      if (incapacitated) {
        e.telegraph.visible = false;
        e.model.rotation.z = Math.sin(elapsed * 28) * 0.14;
      } else {
        e.model.rotation.z = 0;

        if (e.aiState === 'windup') {
          e.windupTimer -= dt;
          e.telegraph.visible = true;
          const pulse = 0.85 + Math.sin(elapsed * 24) * 0.22;
          e.telegraph.scale.setScalar(pulse * (e.isBoss ? 1.45 : 1.0));
          // Face player during early windup
          const dx = playerPos.x - e.group.position.x;
          const dz = playerPos.z - e.group.position.z;
          e.group.rotation.y = Math.atan2(dx, dz);

          if (e.windupTimer <= 0) {
            e.telegraph.visible = false;
            e.aiState = 'cooldown';
            e.attackCooldown = e.heavyAttacker ? 1.85 : 1.35;
            // Resolve hit against player!
            if (distPlayer <= e.attackRange + 0.85) {
              this._applyEnemyStrikeToPlayer(e, player, abilitySystem, world);
            }
          }
        } else if (distPlayer < effectiveAggro && distHome < 26 && !world.skiff?.occupied) {
          e.engaged = true;
          const dx = playerPos.x - e.group.position.x;
          const dy = playerPos.y - e.group.position.y;
          const dz = playerPos.z - e.group.position.z;
          e.group.rotation.y = Math.atan2(dx, dz);

          if (distPlayer <= e.attackRange && e.attackCooldown <= 0) {
            e.aiState = 'windup';
            e.windupTimer = e.heavyAttacker ? 0.85 : 0.62;
          } else if (e.rootTimer <= 0) {
            // Chase player (respecting Sera's Riptide slow!)
            const moveSpd = e.speed * (e.slowTimer > 0 ? e.slowMult : 1.0);
            const horiz = Math.hypot(dx, dz) || 1;
            if (horiz > e.attackRange * 0.82) {
              e.group.position.x = THREE.MathUtils.clamp(e.group.position.x + (dx / horiz) * moveSpd * dt, -worldLimit, worldLimit);
              e.group.position.z = THREE.MathUtils.clamp(e.group.position.z + (dz / horiz) * moveSpd * dt, -worldLimit, worldLimit);
            }
            if (e.underwater) {
              e.group.position.y = THREE.MathUtils.clamp(e.group.position.y + Math.sign(dy) * Math.min(Math.abs(dy), moveSpd * 0.7 * dt), -24, -4);
            }
          }
        } else {
          // Return gently to patrol orbit
          e.engaged = false;
          e.telegraph.visible = false;
          e.aiState = 'patrol';
          if (e.rootTimer <= 0) {
            e.patrolAngle += dt * 0.42;
            const tx = e.homePos.x + Math.cos(e.patrolAngle) * 3.0;
            const tz = e.homePos.z + Math.sin(e.patrolAngle) * 3.0;
            const dx = tx - e.group.position.x;
            const dz = tz - e.group.position.z;
            const d = Math.hypot(dx, dz);
            if (d > 0.15) {
              const step = Math.min(d, e.speed * 0.45 * dt);
              e.group.position.x += (dx / d) * step;
              e.group.position.z += (dz / d) * step;
              e.group.rotation.y = Math.atan2(dx, dz);
            }
          }
        }
      }

      // Ground land enemies strictly onto triangulated mesh surface (zero floating!)
      if (!e.underwater) {
        e.group.position.y = world.getTerrainHeight(e.group.position.x, e.group.position.z) - 0.02;
      } else {
        e.model.position.y = Math.sin(elapsed * 2.4 + e.homePos.x) * 0.18;
      }

      if (e.engaged || e.hp < e.maxHp) {
        this._redrawBar(e);
      } else {
        e.bar.sprite.visible = false;
      }
    }
  }

  _applyEnemyStrikeToPlayer(enemy, player, abilitySystem, world) {
    // 1. Kael Tempest Dash mid-dash dodge invulnerability!
    if (player.invulnTimer > 0) {
      this.spawnImpactSparks(player.position, '#FFF5E4', 8);
      this.state.showToast('Dodged!');
      return;
    }

    // 2. Sera Riptide Surge 1-hit Water Shield!
    if (abilitySystem?.consumeWaterShield?.()) {
      this.spawnImpactSparks(player.position, '#4CD1C8', 12);
      this.sfx?.playShieldBlock();
      this.state.showToast('Riptide Shield absorbed the hit!');
      return;
    }

    // 3. Apply HP damage + gentle knockback
    this._outOfCombatTimer = 0;
    const maxHp = this.state.runtime.maxHp || 100;
    const nextHp = Math.max(0, (this.state.runtime.hp ?? maxHp) - enemy.damage);
    this.sfx?.playCombatHit(true);
    this.spawnImpactSparks(player.position, '#F4606C', 8);

    if (nextHp <= 0) {
      this.state.updateHud({ hp: maxHp, stamina: this.state.runtime.maxStamina || 100 });
      player.teleportTo(world.spawnPoint);
      this.state.showToast('Knocked back! Regrouped safely at camp with full HP.');
    } else {
      this.state.updateHud({ hp: nextHp });
    }
  }
}
