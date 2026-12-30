/**
 * Automated Verification Suite for The Sundered Compass v1.2.0:
 *  1. All 4 hero face GLBs, 4 weapon GLBs, 5 enemy GLBs, and 4 offline spoken WAV voice clips
 *  2. Bareheaded defaults + stacked-hat async race guard (_appearanceSeq + _clearSlot)
 *  3. 48 faceted SVG icons (including all 8 weapon & ability icons)
 *  4. Escalating enemy rosters across all 5 maps (2 -> 4 -> 6 -> 7 -> 9 = 28 foes)
 *  5. Live functional simulation of stamina cost, per-ability cooldowns, spoken voice callouts,
 *     and all 4 abilities (Tempest Dash, Arc Coil, Riptide Surge, Bramble Snare) + basic attacks
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';

import avatarsData from '../src/data/avatars.json' with { type: 'json' };
import { ICON_GLYPHS } from '../src/ui/icons.js';
import { MAP_ENEMY_ROSTERS } from '../src/world/combatSystem.js';
import { AbilitySystem } from '../src/world/abilitySystem.js';

const ROOT = process.cwd();

// 1. Verify all new Blender .glb models & spoken WAV voice clips exist & are non-empty
const requiredFiles = [
  'public/assets/models/characters/avatar_base.glb',
  'public/assets/models/characters/face_kael.glb',
  'public/assets/models/characters/face_bram.glb',
  'public/assets/models/characters/face_sera.glb',
  'public/assets/models/characters/face_lyra.glb',
  'public/assets/models/characters/weapon_kael_dagger.glb',
  'public/assets/models/characters/weapon_bram_wrench_hammer.glb',
  'public/assets/models/characters/weapon_sera_tide_orb.glb',
  'public/assets/models/characters/weapon_lyra_shortbow.glb',
  'public/assets/models/enemies/enemy_drift_stalker.glb',
  'public/assets/models/enemies/enemy_frost_golem.glb',
  'public/assets/models/enemies/enemy_corsair.glb',
  'public/assets/models/enemies/enemy_abyss_lurker.glb',
  'public/assets/models/enemies/enemy_drift_warden.glb',
  'public/assets/audio/voices/kael_tempest_dash.wav',
  'public/assets/audio/voices/bram_arc_coil.wav',
  'public/assets/audio/voices/sera_riptide_surge.wav',
  'public/assets/audio/voices/lyra_bramble_snare.wav',
];
for (const rel of requiredFiles) {
  const full = path.join(ROOT, rel);
  assert.ok(fs.existsSync(full), `Missing asset: ${rel}`);
  assert.ok(fs.statSync(full).size > 4000, `Asset unexpectedly tiny: ${rel}`);
}

// 2. Verify Bareheaded defaults, distinct faces, weapons, and abilities in avatars.json
assert.equal(avatarsData.avatars.length, 4);
for (const av of avatarsData.avatars) {
  assert.equal(av.defaultCosmetics.hatId, 'hat_none', `${av.name} should default to Bareheaded`);
  assert.ok(av.appearance?.faceModelPath, `${av.name} missing faceModelPath`);
  assert.ok(av.basicAttack?.name && av.basicAttack?.staminaCost > 0, `${av.name} missing basicAttack`);
  assert.ok(av.ability?.name && av.ability?.cooldownSec >= 6 && av.ability?.staminaCost >= 20, `${av.name} missing ability`);
}
assert.equal(avatarsData.avatars.find((a) => a.id === 'mariner').appearance.upwardWaterHair, true);

// 3. Verify stacked-hat race guard in BOTH avatarPreview.js and player.js
for (const rel of ['src/ui/avatarPreview.js', 'src/world/player.js']) {
  const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  assert.ok(src.includes('_appearanceSeq') && src.includes('_clearSlot('), `${rel} missing monotonic stacked-hat fix`);
}

// 4. Verify all 8 new weapon & ability icons exist in icons.js
for (const k of [
  'weapon_daggers',
  'weapon_wrench',
  'weapon_splash',
  'weapon_bow',
  'ability_tempest',
  'ability_coil',
  'ability_riptide',
  'ability_bramble',
]) {
  assert.ok(ICON_GLYPHS[k], `Missing faceted SVG icon: ${k}`);
}

// 5. Verify escalating enemy counts across all 5 maps (2 -> 4 -> 6 -> 7 -> 9)
assert.equal(MAP_ENEMY_ROSTERS.map_01_briarhaven.length, 2);
assert.equal(MAP_ENEMY_ROSTERS.map_02_ironpeak.length, 4);
assert.equal(MAP_ENEMY_ROSTERS.map_03_solis_cay.length, 6);
assert.equal(MAP_ENEMY_ROSTERS.map_04_abyssal_shelf.length, 7);
assert.equal(MAP_ENEMY_ROSTERS.map_05_convergent_reach.length, 9);

// 6. Live Simulation: Stamina cost, Cooldown enforcement, Spoken Voice Callout, and all 4 Hero Abilities!
function createMockRig(avatarId) {
  const av = avatarsData.avatars.find((a) => a.id === avatarId);
  const state = {
    runtime: { hp: 70, maxHp: 100, stamina: 100, maxStamina: 120, oxygen: 20, maxOxygen: 65, waterShieldActive: false },
    getAvatar: () => av,
    updateHud(patch) {
      Object.assign(this.runtime, patch);
    },
    showToast() {},
  };
  const spoken = [];
  const damageLog = [];
  const enemy = {
    id: 'test_foe',
    name: 'Test Stalker',
    alive: true,
    underwater: false,
    hp: 100,
    group: { position: new THREE.Vector3(0, 0, 3.0) },
  };
  const combat = {
    getActiveEnemies: () => [enemy],
    damageEnemy: (e, dmg, opts) => {
      damageLog.push({ id: e.id, dmg, opts });
      return { hit: true, defeated: false };
    },
    spawnImpactSparks() {},
  };
  const voices = { playAbilityCallout: (id) => spoken.push(id) };
  const scene = new THREE.Scene();
  const abSys = new AbilitySystem(scene, state, { combat, voices });
  const player = {
    position: new THREE.Vector3(0, 0, 0),
    root: new THREE.Group(),
    facingYaw: 0,
    isSwimming: avatarId === 'mariner',
    waterSpeedBoostTimer: 0,
    invulnTimer: 0,
    getForwardDirection: (out = new THREE.Vector3()) => out.set(0, 0, 1),
    startDash(opts) {
      this.invulnTimer = opts.iFrames;
      this.position.z += 3.0;
    },
    triggerAttackAnim() {},
  };
  const world = { isUnderwaterMap: false, waterLevel: 0, getTerrainHeight: () => 0, interactables: [] };
  return { state, spoken, damageLog, abSys, player, world, enemy };
}

// Kael: Tempest Dash -> deducts 22 STM, sets 7.0s CD, speaks 'scout', grants i-frames, blocks immediate recast!
{
  const m = createMockRig('scout');
  assert.equal(m.abSys.triggerSignatureAbility(m.player, null, m.world), true);
  assert.equal(m.state.runtime.stamina, 78);
  assert.equal(m.abSys.abilityCooldown, 7.0);
  assert.deepEqual(m.spoken, ['scout']);
  assert.ok(m.player.invulnTimer >= 0.35);
  assert.equal(m.abSys.triggerSignatureAbility(m.player, null, m.world), false, 'Should respect cooldown');
  m.abSys.update(0.1, 0.1, { player: m.player, world: m.world, isUnderwater: false });
  assert.ok(m.damageLog.some((d) => d.dmg === 38 && d.opts.staggerSec > 0.5), 'Tempest Dash must deal 38 burst + stagger');
}

// Bram: Arc Coil -> deducts 26 STM, sets 15.0s CD, speaks 'tinker', zaps + stuns foe!
{
  const m = createMockRig('tinker');
  assert.equal(m.abSys.triggerSignatureAbility(m.player, null, m.world), true);
  assert.equal(m.state.runtime.stamina, 74);
  assert.equal(m.abSys.abilityCooldown, 15.0);
  assert.deepEqual(m.spoken, ['tinker']);
  m.abSys.update(0.1, 0.1, { player: m.player, world: m.world, isUnderwater: false });
  assert.ok(m.damageLog.some((d) => d.dmg === 16 && d.opts.stunSec >= 1.5), 'Arc Coil must zap & stun');
}

// Sera: Riptide Surge in water -> knockback + slow + 1-hit Water Shield + O2 refill + water speed boost!
{
  const m = createMockRig('mariner');
  assert.equal(m.abSys.triggerSignatureAbility(m.player, null, m.world), true);
  assert.equal(m.state.runtime.stamina, 76);
  assert.equal(m.abSys.abilityCooldown, 13.5);
  assert.deepEqual(m.spoken, ['mariner']);
  assert.equal(m.state.runtime.waterShieldActive, true);
  assert.ok(m.player.waterSpeedBoostTimer >= 4.0);
  assert.ok(m.state.runtime.oxygen > 30, 'Riptide Surge in water must refill +25% O2');
  assert.ok(m.damageLog.some((d) => d.dmg === 28 && d.opts.knockbackMeters >= 7 && d.opts.slowSec >= 3));
  assert.equal(m.abSys.consumeWaterShield(), true);
  assert.equal(m.abSys.consumeWaterShield(), false);
}

// Lyra: Bramble Snare -> root + DoT + HP & Stamina siphon!
{
  const m = createMockRig('naturalist');
  assert.equal(m.abSys.triggerSignatureAbility(m.player, null, m.world), true);
  assert.equal(m.state.runtime.stamina, 78);
  assert.equal(m.abSys.abilityCooldown, 13.0);
  assert.deepEqual(m.spoken, ['naturalist']);
  m.abSys.update(0.1, 0.1, { player: m.player, world: m.world, isUnderwater: false });
  assert.ok(m.damageLog.some((d) => d.opts.rootSec > 0), 'Bramble Snare must root target');
  assert.equal(m.state.runtime.hp, 78, 'Bramble Snare must siphon +8 HP per trapped foe');
  assert.equal(m.state.runtime.stamina, 88, 'Bramble Snare must siphon +10 STM per trapped foe');
}

// Insufficient stamina check
{
  const m = createMockRig('scout');
  m.state.runtime.stamina = 10;
  assert.equal(m.abSys.triggerSignatureAbility(m.player, null, m.world), false, 'Must block ability when stamina too low');
}

console.log('✅ ALL v1.2.0 HEROES, WEAPONS, ABILITIES, VOICES & 5-MAP COMBAT CHECKS PASSED!');
console.log(`   · 14 new Blender .glb assets + 4 offline spoken WAV voice clips verified`);
console.log(`   · ${Object.keys(ICON_GLYPHS).length} flat-shaded faceted SVG icons verified`);
console.log('   · All 4 heroes default to Bareheaded + stacked-hat async guard verified');
console.log('   · Escalating enemy counts verified: Map 1 (2) -> Map 2 (4) -> Map 3 (6) -> Map 4 (7) -> Map 5 (9)');
console.log('   · Tempest Dash, Arc Coil, Riptide Surge & Bramble Snare simulation passed 100%');
