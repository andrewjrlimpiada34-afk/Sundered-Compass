use crate::terrain::TerrainGrounder;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EnemyBlueprint {
    pub id: String,
    pub name: String,
    pub model: String,
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub max_hp: f32,
    pub damage: f32,
    pub speed: f32,
    pub aggro_radius: f32,
    pub attack_range: f32,
    pub heavy_attacker: bool,
    pub underwater: bool,
    pub is_boss: bool,
    pub scale: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EnemyInstance {
    pub id: String,
    pub name: String,
    pub model: String,
    pub home_x: f32,
    pub home_y: f32,
    pub home_z: f32,
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub yaw: f32,
    pub hp: f32,
    pub max_hp: f32,
    pub damage: f32,
    pub speed: f32,
    pub aggro_radius: f32,
    pub attack_range: f32,
    pub heavy_attacker: bool,
    pub underwater: bool,
    pub is_boss: bool,
    pub scale: f32,
    pub alive: bool,
    pub respawn_timer: f32,
    pub stun_timer: f32,
    pub root_timer: f32,
    pub slow_timer: f32,
    pub slow_mult: f32,
    pub stagger_timer: f32,
    pub windup_timer: f32,
    pub windup_total: f32,
    pub attack_cooldown: f32,
    pub patrol_phase: f32,
    pub vx: f32,
    pub vz: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CombatTickOutput {
    pub player_hp: f32,
    pub player_max_hp: f32,
    pub water_shield_active: bool,
    pub player_damaged: f32,
    pub shield_blocked: bool,
    pub iframe_dodged: bool,
    pub player_respawned: bool,
    pub defeated_ids: Vec<String>,
}

pub fn map_enemy_roster(map_id: &str) -> Vec<EnemyBlueprint> {
    let mk = |id: &str, name: &str, model: &str, x: f32, y: f32, z: f32, hp: f32, dmg: f32, spd: f32, aggro: f32, rng: f32, heavy: bool, uw: bool, boss: bool, scale: f32| EnemyBlueprint {
        id: id.into(),
        name: name.into(),
        model: model.into(),
        x, y, z, max_hp: hp, damage: dmg, speed: spd, aggro_radius: aggro, attack_range: rng,
        heavy_attacker: heavy, underwater: uw, is_boss: boss, scale,
    };

    match map_id {
        "map_01_briarhaven" => vec![
            mk("m1_stalker_east", "Drift Stalker", "/assets/models/enemies/enemy_drift_stalker.glb", 24.0, 2.0, -4.0, 55.0, 11.0, 3.3, 11.5, 2.3, false, false, false, 1.0),
            mk("m1_stalker_north", "Drift Stalker", "/assets/models/enemies/enemy_drift_stalker.glb", 11.0, 2.0, -28.0, 60.0, 12.0, 3.4, 12.0, 2.3, false, false, false, 1.04),
        ],
        "map_02_ironpeak" => vec![
            mk("m2_raider_foundry", "Crag Stalker", "/assets/models/enemies/enemy_drift_stalker.glb", -16.0, 8.0, 26.0, 74.0, 14.0, 3.6, 12.5, 2.4, false, false, false, 1.06),
            mk("m2_golem_station", "Frost-Wisp Golem", "/assets/models/enemies/enemy_frost_golem.glb", 16.0, 14.0, 4.0, 96.0, 18.0, 2.5, 12.0, 2.7, true, false, false, 1.05),
            mk("m2_raider_gorge", "Crag Stalker", "/assets/models/enemies/enemy_drift_stalker.glb", 14.0, 20.0, -18.0, 78.0, 14.0, 3.7, 12.5, 2.4, false, false, false, 1.06),
            mk("m2_golem_spire", "Frost-Wisp Golem", "/assets/models/enemies/enemy_frost_golem.glb", -10.0, 26.0, -40.0, 105.0, 19.0, 2.6, 13.0, 2.8, true, false, false, 1.1),
        ],
        "map_03_solis_cay" => vec![
            mk("m3_corsair_cove", "Drift Corsair", "/assets/models/enemies/enemy_corsair.glb", -16.0, 2.0, 2.0, 85.0, 15.0, 3.9, 12.5, 2.4, false, false, false, 1.02),
            mk("m3_brute_east", "Reef Brute", "/assets/models/enemies/enemy_frost_golem.glb", 13.0, 2.0, 4.0, 108.0, 19.0, 2.6, 11.5, 2.7, true, false, false, 0.96),
            mk("m3_corsair_bluff", "Drift Corsair", "/assets/models/enemies/enemy_corsair.glb", 38.0, 3.0, 12.0, 90.0, 16.0, 4.0, 13.0, 2.4, false, false, false, 1.04),
            mk("m3_brute_sandbar", "Reef Brute", "/assets/models/enemies/enemy_frost_golem.glb", 35.0, 2.0, 4.0, 110.0, 19.0, 2.7, 12.0, 2.7, true, false, false, 0.98),
            mk("m3_corsair_lh", "Drift Corsair", "/assets/models/enemies/enemy_corsair.glb", -10.0, 2.0, -1.0, 88.0, 16.0, 3.9, 12.0, 2.4, false, false, false, 1.02),
            mk("m3_brute_shoal", "Reef Brute", "/assets/models/enemies/enemy_frost_golem.glb", 30.0, 3.0, -36.0, 115.0, 20.0, 2.7, 13.0, 2.8, true, false, false, 1.04),
        ],
        "map_04_abyssal_shelf" => vec![
            mk("m4_lurker_bell", "Trench Lurker", "/assets/models/enemies/enemy_abyss_lurker.glb", 12.0, -14.0, 28.0, 105.0, 17.0, 4.1, 14.0, 2.8, false, true, false, 1.05),
            mk("m4_sentinel_clam", "Abyssal Sentinel", "/assets/models/enemies/enemy_frost_golem.glb", 24.0, -15.5, 8.0, 125.0, 20.0, 2.9, 13.5, 3.0, true, true, false, 1.0),
            mk("m4_lurker_colonnade", "Trench Lurker", "/assets/models/enemies/enemy_abyss_lurker.glb", -22.0, -16.5, 6.0, 108.0, 17.0, 4.2, 14.0, 2.8, false, true, false, 1.08),
            mk("m4_sentinel_kelp", "Abyssal Sentinel", "/assets/models/enemies/enemy_frost_golem.glb", 20.0, -17.5, -12.0, 128.0, 21.0, 2.9, 14.0, 3.0, true, true, false, 1.04),
            mk("m4_lurker_trench", "Trench Lurker", "/assets/models/enemies/enemy_abyss_lurker.glb", -22.0, -20.0, -18.0, 112.0, 18.0, 4.3, 14.5, 2.9, false, true, false, 1.1),
            mk("m4_sentinel_sanctum", "Abyssal Sentinel", "/assets/models/enemies/enemy_frost_golem.glb", 12.0, -21.0, -30.0, 132.0, 21.0, 3.0, 14.5, 3.0, true, true, false, 1.06),
            mk("m4_lurker_vault", "Trench Lurker", "/assets/models/enemies/enemy_abyss_lurker.glb", -6.0, -22.5, -42.0, 120.0, 19.0, 4.4, 15.0, 2.9, false, true, false, 1.12),
        ],
        "map_05_convergent_reach" => vec![
            mk("m5_stalker_south", "Drift Stalker", "/assets/models/enemies/enemy_drift_stalker.glb", -18.0, 2.0, 46.0, 95.0, 16.0, 3.8, 13.0, 2.4, false, false, false, 1.08),
            mk("m5_stalker_east", "Drift Stalker", "/assets/models/enemies/enemy_drift_stalker.glb", 22.0, 2.0, 42.0, 95.0, 16.0, 3.8, 13.0, 2.4, false, false, false, 1.08),
            mk("m5_golem_crag1", "Frost-Wisp Golem", "/assets/models/enemies/enemy_frost_golem.glb", 42.0, 8.0, 18.0, 130.0, 21.0, 2.8, 13.5, 2.9, true, false, false, 1.08),
            mk("m5_golem_crag2", "Frost-Wisp Golem", "/assets/models/enemies/enemy_frost_golem.glb", 56.0, 12.0, -6.0, 135.0, 22.0, 2.8, 13.5, 2.9, true, false, false, 1.1),
            mk("m5_corsair_lagoon1", "Drift Corsair", "/assets/models/enemies/enemy_corsair.glb", -46.0, 2.0, 16.0, 112.0, 18.0, 4.1, 13.5, 2.5, false, false, false, 1.05),
            mk("m5_corsair_lagoon2", "Drift Corsair", "/assets/models/enemies/enemy_corsair.glb", -64.0, 2.0, -10.0, 115.0, 18.0, 4.1, 13.5, 2.5, false, false, false, 1.05),
            mk("m5_lurker_trench1", "Trench Lurker", "/assets/models/enemies/enemy_abyss_lurker.glb", -8.0, -19.5, -64.0, 125.0, 19.0, 4.3, 14.5, 2.9, false, true, false, 1.1),
            mk("m5_lurker_trench2", "Trench Lurker", "/assets/models/enemies/enemy_abyss_lurker.glb", 10.0, -21.0, -76.0, 130.0, 20.0, 4.3, 14.5, 2.9, false, true, false, 1.12),
            mk("m5_boss_warden", "Drift Warden", "/assets/models/enemies/enemy_drift_warden.glb", 0.0, 4.0, -24.0, 220.0, 26.0, 3.3, 15.5, 3.4, true, false, true, 1.15),
        ],
        _ => Vec::new(),
    }
}

#[derive(Debug, Clone)]
pub struct CombatEngine {
    pub enemies: Vec<EnemyInstance>,
    pub player_hp: f32,
    pub player_max_hp: f32,
    pub water_shield_timer: f32,
    pub out_of_combat_timer: f32,
}

impl Default for CombatEngine {
    fn default() -> Self {
        Self {
            enemies: Vec::new(),
            player_hp: 100.0,
            player_max_hp: 100.0,
            water_shield_timer: 0.0,
            out_of_combat_timer: 0.0,
        }
    }
}

impl CombatEngine {
    pub fn load_map(&mut self, map_id: &str, grounder: &TerrainGrounder) {
        self.enemies = map_enemy_roster(map_id)
            .into_iter()
            .enumerate()
            .map(|(i, bp)| {
                let y = if bp.underwater {
                    bp.y
                } else {
                    grounder.sample(bp.x, bp.z, bp.y).y
                };
                EnemyInstance {
                    id: bp.id,
                    name: bp.name,
                    model: bp.model,
                    home_x: bp.x,
                    home_y: y,
                    home_z: bp.z,
                    x: bp.x,
                    y,
                    z: bp.z,
                    yaw: 0.0,
                    hp: bp.max_hp,
                    max_hp: bp.max_hp,
                    damage: bp.damage,
                    speed: bp.speed,
                    aggro_radius: bp.aggro_radius,
                    attack_range: bp.attack_range,
                    heavy_attacker: bp.heavy_attacker,
                    underwater: bp.underwater,
                    is_boss: bp.is_boss,
                    scale: bp.scale,
                    alive: true,
                    respawn_timer: 0.0,
                    stun_timer: 0.0,
                    root_timer: 0.0,
                    slow_timer: 0.0,
                    slow_mult: 1.0,
                    stagger_timer: 0.0,
                    windup_timer: 0.0,
                    windup_total: if bp.heavy_attacker { 0.85 } else { 0.55 },
                    attack_cooldown: 0.0,
                    patrol_phase: (i as f32) * 1.4,
                    vx: 0.0,
                    vz: 0.0,
                }
            })
            .collect();
        self.player_hp = self.player_max_hp;
        self.water_shield_timer = 0.0;
    }

    pub fn grant_water_shield(&mut self, sec: f32) {
        self.water_shield_timer = self.water_shield_timer.max(sec);
    }

    pub fn heal_player(&mut self, amount: f32) {
        self.player_hp = (self.player_hp + amount).min(self.player_max_hp);
    }

    #[allow(clippy::too_many_arguments)]
    pub fn damage_enemy(
        &mut self,
        idx: usize,
        amount: f32,
        stagger_sec: f32,
        stun_sec: f32,
        root_sec: f32,
        slow_sec: f32,
        slow_mult: f32,
        knock_dir_x: f32,
        knock_dir_z: f32,
        knock_dist: f32,
        interrupt_heavy: bool,
    ) -> bool {
        let Some(e) = self.enemies.get_mut(idx) else {
            return false;
        };
        if !e.alive {
            return false;
        }
        e.hp = (e.hp - amount).max(0.0);
        if stagger_sec > 0.0 {
            e.stagger_timer = e.stagger_timer.max(stagger_sec);
        }
        if stun_sec > 0.0 {
            e.stun_timer = e.stun_timer.max(stun_sec);
        }
        if root_sec > 0.0 {
            e.root_timer = e.root_timer.max(root_sec);
        }
        if slow_sec > 0.0 {
            e.slow_timer = e.slow_timer.max(slow_sec);
            e.slow_mult = e.slow_mult.min(slow_mult.clamp(0.25, 1.0));
        }
        if interrupt_heavy || stun_sec > 0.0 {
            e.windup_timer = 0.0;
        }
        if knock_dist > 0.0 {
            let len = (knock_dir_x * knock_dir_x + knock_dir_z * knock_dir_z).sqrt().max(1e-5);
            e.vx += (knock_dir_x / len) * knock_dist * 3.2;
            e.vz += (knock_dir_z / len) * knock_dist * 3.2;
        }
        if e.hp <= 0.0 {
            e.alive = false;
            e.respawn_timer = if e.is_boss { 45.0 } else { 24.0 };
            e.windup_timer = 0.0;
            return true;
        }
        false
    }

    pub fn step(
        &mut self,
        dt: f32,
        px: f32,
        py: f32,
        pz: f32,
        player_invuln: bool,
        grounder: &TerrainGrounder,
    ) -> CombatTickOutput {
        let dt = dt.clamp(0.0, 0.05);
        self.water_shield_timer = (self.water_shield_timer - dt).max(0.0);

        let mut player_damaged = 0.0;
        let mut shield_blocked = false;
        let mut iframe_dodged = false;
        let mut in_combat = false;

        for e in &mut self.enemies {
            if !e.alive {
                e.respawn_timer -= dt;
                if e.respawn_timer <= 0.0 {
                    e.alive = true;
                    e.hp = e.max_hp;
                    e.x = e.home_x;
                    e.y = e.home_y;
                    e.z = e.home_z;
                    e.stun_timer = 0.0;
                    e.root_timer = 0.0;
                    e.slow_timer = 0.0;
                    e.stagger_timer = 0.0;
                    e.windup_timer = 0.0;
                }
                continue;
            }

            e.stun_timer = (e.stun_timer - dt).max(0.0);
            e.root_timer = (e.root_timer - dt).max(0.0);
            e.stagger_timer = (e.stagger_timer - dt).max(0.0);
            e.attack_cooldown = (e.attack_cooldown - dt).max(0.0);
            if e.slow_timer > 0.0 {
                e.slow_timer = (e.slow_timer - dt).max(0.0);
                if e.slow_timer <= 0.0 {
                    e.slow_mult = 1.0;
                }
            }

            // Apply knockback decay
            if e.vx.abs() > 0.05 || e.vz.abs() > 0.05 {
                e.x += e.vx * dt;
                e.z += e.vz * dt;
                let damp = (-9.0 * dt).exp();
                e.vx *= damp;
                e.vz *= damp;
            }

            let dx = px - e.x;
            let dy = py - e.y;
            let dz = pz - e.z;
            let dist_xz = (dx * dx + dz * dz).sqrt();
            let dist_3d = (dx * dx + dy * dy + dz * dz).sqrt();
            let dist = if e.underwater { dist_3d } else { dist_xz };

            if dist <= e.aggro_radius {
                in_combat = true;
            }

            let disabled = e.stun_timer > 0.0 || e.stagger_timer > 0.0;
            if !disabled {
                if e.windup_timer > 0.0 {
                    e.windup_timer -= dt;
                    if e.windup_timer <= 0.0 {
                        e.attack_cooldown = if e.heavy_attacker { 2.0 } else { 1.45 };
                        if dist <= e.attack_range + 0.85 {
                            if player_invuln {
                                iframe_dodged = true;
                            } else if self.water_shield_timer > 0.0 {
                                self.water_shield_timer = 0.0;
                                shield_blocked = true;
                            } else {
                                self.player_hp = (self.player_hp - e.damage).max(0.0);
                                player_damaged += e.damage;
                            }
                        }
                    }
                } else if dist <= e.attack_range && e.attack_cooldown <= 0.0 {
                    e.windup_timer = e.windup_total;
                    e.yaw = dx.atan2(dz);
                } else if dist <= e.aggro_radius && e.root_timer <= 0.0 {
                    let spd = e.speed * e.slow_mult;
                    let nx = dx / dist_xz.max(1e-4);
                    let nz = dz / dist_xz.max(1e-4);
                    e.x += nx * spd * dt;
                    e.z += nz * spd * dt;
                    if e.underwater {
                        let ny = dy / dist_3d.max(1e-4);
                        e.y = (e.y + ny * spd * 0.7 * dt).clamp(-26.0, -4.0);
                    }
                    e.yaw = nx.atan2(nz);
                } else if e.root_timer <= 0.0 {
                    // Gentle patrol orbit around home point
                    e.patrol_phase += dt * 0.55;
                    let tx = e.home_x + e.patrol_phase.cos() * 3.0;
                    let tz = e.home_z + e.patrol_phase.sin() * 3.0;
                    let pdx = tx - e.x;
                    let pdz = tz - e.z;
                    let pd = (pdx * pdx + pdz * pdz).sqrt();
                    if pd > 0.25 {
                        let spd = e.speed * 0.42;
                        e.x += (pdx / pd) * spd * dt;
                        e.z += (pdz / pd) * spd * dt;
                        e.yaw = pdx.atan2(pdz);
                    }
                }
            }

            // Ground non-underwater enemies via O(1) Rust TerrainGrounder
            if !e.underwater {
                e.y = grounder.sample(e.x, e.z, e.home_y).y;
            }
        }

        // Gentle out-of-combat HP recovery
        if in_combat || player_damaged > 0.0 {
            self.out_of_combat_timer = 0.0;
        } else {
            self.out_of_combat_timer += dt;
            if self.out_of_combat_timer >= 4.0 && self.player_hp < self.player_max_hp {
                self.player_hp = (self.player_hp + 8.0 * dt).min(self.player_max_hp);
            }
        }

        let mut player_respawned = false;
        if self.player_hp <= 0.0 {
            self.player_hp = self.player_max_hp;
            self.water_shield_timer = 0.0;
            player_respawned = true;
        }

        CombatTickOutput {
            player_hp: self.player_hp,
            player_max_hp: self.player_max_hp,
            water_shield_active: self.water_shield_timer > 0.0,
            player_damaged,
            shield_blocked,
            iframe_dodged,
            player_respawned,
            defeated_ids: Vec::new(),
        }
    }

    /// Pack active enemy transforms into a flat f32 stride-8 slice for zero-GC Three.js sync:
    /// [x, y, z, yaw, hp_ratio, windup_ratio, status_flags, alive(0/1)]
    pub fn write_packed_transforms(&self, out: &mut Vec<f32>) {
        out.clear();
        out.reserve(self.enemies.len() * 8);
        for e in &self.enemies {
            let status_bits = ((e.stun_timer > 0.0) as u32)
                | (((e.root_timer > 0.0) as u32) << 1)
                | (((e.slow_timer > 0.0) as u32) << 2)
                | (((e.stagger_timer > 0.0) as u32) << 3);
            let windup = if e.windup_timer > 0.0 {
                1.0 - (e.windup_timer / e.windup_total.max(0.01)).clamp(0.0, 1.0)
            } else {
                0.0
            };
            out.push(e.x);
            out.push(e.y);
            out.push(e.z);
            out.push(e.yaw);
            out.push((e.hp / e.max_hp.max(1.0)).clamp(0.0, 1.0));
            out.push(windup);
            out.push(status_bits as f32);
            out.push(if e.alive { 1.0 } else { 0.0 });
        }
    }
}
