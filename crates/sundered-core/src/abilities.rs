use crate::combat::CombatEngine;
use crate::data::catalog;
use crate::physics::PlayerKinematics;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Projectile {
    pub kind: String, // "water_splash" | "arrow"
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub vx: f32,
    pub vy: f32,
    pub vz: f32,
    pub damage: f32,
    pub stagger_sec: f32,
    pub life: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActiveArcCoil {
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub remaining: f32,
    pub zap_cooldown: f32,
    pub radius: f32,
    pub damage: f32,
    pub stun_sec: f32,
    pub max_targets: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActiveBrambleSnare {
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub remaining: f32,
    pub tick_timer: f32,
    pub radius: f32,
    pub dps: f32,
    pub root_sec: f32,
    pub heal_per_target: f32,
    pub stamina_per_target: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AbilityEvent {
    pub kind: String,
    pub avatar_id: String,
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub dir_x: f32,
    pub dir_z: f32,
    pub radius: f32,
    pub label: String,
    pub hits: u32,
}

#[derive(Debug, Clone, Default)]
pub struct AbilityEngine {
    pub basic_cooldown: f32,
    pub ability_cooldown: f32,
    pub ability_max_cooldown: f32,
    pub projectiles: Vec<Projectile>,
    pub coils: Vec<ActiveArcCoil>,
    pub snares: Vec<ActiveBrambleSnare>,
    pub pending_events: Vec<AbilityEvent>,
}

impl AbilityEngine {
    pub fn reset_for_avatar(&mut self, avatar_id: &str) {
        let av = catalog().avatar_by_id(avatar_id);
        self.basic_cooldown = 0.0;
        self.ability_cooldown = 0.0;
        self.ability_max_cooldown = av.ability.cooldown_sec;
    }

    pub fn clear_transients(&mut self) {
        self.projectiles.clear();
        self.coils.clear();
        self.snares.clear();
        self.pending_events.clear();
    }

    pub fn drain_events(&mut self) -> Vec<AbilityEvent> {
        std::mem::take(&mut self.pending_events)
    }

    pub fn trigger_basic_attack(
        &mut self,
        avatar_id: &str,
        player: &mut PlayerKinematics,
        combat: &mut CombatEngine,
        aim_x: f32,
        aim_z: f32,
    ) -> Result<u32, String> {
        if self.basic_cooldown > 0.0 {
            return Err("Weapon recharging".into());
        }
        let av = catalog().avatar_by_id(avatar_id);
        let atk = &av.basic_attack;
        if player.stamina < atk.stamina_cost {
            return Err("Low stamina!".into());
        }
        player.stamina = (player.stamina - atk.stamina_cost).max(0.0);
        self.basic_cooldown = atk.cooldown_sec;

        let len = (aim_x * aim_x + aim_z * aim_z).sqrt().max(1e-5);
        let dir_x = aim_x / len;
        let dir_z = aim_z / len;
        player.facing_yaw = dir_x.atan2(dir_z);

        let mut hits = 0u32;
        if atk.kind == "melee" {
            for i in 0..combat.enemies.len() {
                let (alive, ex, ez) = {
                    let e = &combat.enemies[i];
                    (e.alive, e.x, e.z)
                };
                if !alive {
                    continue;
                }
                let dx = ex - player.x;
                let dz = ez - player.z;
                let dist = (dx * dx + dz * dz).sqrt();
                if dist <= atk.range_meters {
                    let dot = (dx * dir_x + dz * dir_z) / dist.max(1e-4);
                    if dot >= 0.15 || dist < 1.8 {
                        combat.damage_enemy(
                            i,
                            atk.damage,
                            atk.stagger_sec,
                            0.0,
                            0.0,
                            0.0,
                            1.0,
                            dir_x,
                            dir_z,
                            if avatar_id == "tinker" { 1.8 } else { 0.8 },
                            false,
                        );
                        hits += 1;
                    }
                }
            }
        } else {
            // Ranged weapon (Sera Water Splash / Lyra Shortbow) with gentle aim-assist
            let mut sx = dir_x;
            let mut sz = dir_z;
            let mut best_score = 0.82_f32;
            for e in &combat.enemies {
                if !e.alive {
                    continue;
                }
                let dx = e.x - player.x;
                let dz = e.z - player.z;
                let dist = (dx * dx + dz * dz).sqrt();
                if dist > 0.5 && dist <= atk.range_meters {
                    let dot = (dx * dir_x + dz * dir_z) / dist;
                    if dot > best_score {
                        best_score = dot;
                        sx = dx / dist;
                        sz = dz / dist;
                    }
                }
            }
            let spd = atk.projectile_speed.unwrap_or(24.0);
            let life = (atk.range_meters / spd).clamp(0.4, 2.0);
            self.projectiles.push(Projectile {
                kind: atk
                    .projectile_type
                    .clone()
                    .unwrap_or_else(|| "water_splash".into()),
                x: player.x + sx * 0.65,
                y: player.y + 1.15,
                z: player.z + sz * 0.65,
                vx: sx * spd,
                vy: 0.0,
                vz: sz * spd,
                damage: atk.damage,
                stagger_sec: atk.stagger_sec,
                life,
            });
        }

        self.pending_events.push(AbilityEvent {
            kind: "basic_attack".into(),
            avatar_id: avatar_id.into(),
            x: player.x,
            y: player.y + 1.0,
            z: player.z,
            dir_x,
            dir_z,
            radius: atk.range_meters,
            label: atk.name.clone(),
            hits,
        });
        Ok(hits)
    }

    pub fn trigger_signature_ability(
        &mut self,
        avatar_id: &str,
        player: &mut PlayerKinematics,
        combat: &mut CombatEngine,
        aim_x: f32,
        aim_z: f32,
        in_water_or_skiff: bool,
    ) -> Result<u32, String> {
        let av = catalog().avatar_by_id(avatar_id);
        let ab = &av.ability;
        self.ability_max_cooldown = ab.cooldown_sec;

        if self.ability_cooldown > 0.0 {
            return Err(format!(
                "{} ready in {:.1}s",
                ab.name, self.ability_cooldown
            ));
        }
        if player.stamina < ab.stamina_cost {
            return Err(format!(
                "Need {} stamina for {}",
                ab.stamina_cost as u32, ab.name
            ));
        }

        player.stamina = (player.stamina - ab.stamina_cost).max(0.0);
        self.ability_cooldown = ab.cooldown_sec;

        let len = (aim_x * aim_x + aim_z * aim_z).sqrt().max(1e-5);
        let dir_x = aim_x / len;
        let dir_z = aim_z / len;
        let mut hits = 0u32;

        match avatar_id {
            "scout" => {
                // Kael — Tempest Dash
                let dist = ab.dash_distance_meters.unwrap_or(10.5);
                let dur = ab.dash_duration_sec.unwrap_or(0.28);
                let iframes = ab.i_frames_sec.unwrap_or(0.4);
                let dmg = ab.damage.unwrap_or(38.0);
                let stag = ab.stagger_sec.unwrap_or(0.85);
                player.start_dash(dir_x, dir_z, dist / dur, dur, 3.2, iframes);

                for i in 0..combat.enemies.len() {
                    let (alive, ex, ez) = {
                        let e = &combat.enemies[i];
                        (e.alive, e.x, e.z)
                    };
                    if !alive {
                        continue;
                    }
                    let rx = ex - player.x;
                    let rz = ez - player.z;
                    let proj = rx * dir_x + rz * dir_z;
                    if proj >= -0.8 && proj <= dist + 1.4 {
                        let perp = (rx * dir_z - rz * dir_x).abs();
                        if perp <= 2.4 {
                            combat.damage_enemy(i, dmg, stag, 0.0, 0.0, 0.0, 1.0, dir_x, dir_z, 3.0, false);
                            hits += 1;
                        }
                    }
                }
            }
            "tinker" => {
                // Bram — Arc Coil
                self.coils.push(ActiveArcCoil {
                    x: player.x + dir_x * 2.2,
                    y: player.y,
                    z: player.z + dir_z * 2.2,
                    remaining: ab.duration_sec.unwrap_or(5.5),
                    zap_cooldown: 0.05,
                    radius: ab.radius_meters.unwrap_or(9.5),
                    damage: ab.damage_per_zap.unwrap_or(16.0),
                    stun_sec: ab.stun_sec.unwrap_or(1.8),
                    max_targets: ab.max_targets.unwrap_or(3),
                });
            }
            "mariner" => {
                // Sera — Riptide Surge
                let radius = ab.radius_meters.unwrap_or(7.5);
                let dmg = ab.damage.unwrap_or(28.0);
                let kb = ab.knockback_meters.unwrap_or(7.2);
                let slow_sec = ab.slow_sec.unwrap_or(3.5);
                let slow_mult = ab.slow_mult.unwrap_or(0.48);
                combat.grant_water_shield(ab.shield_sec.unwrap_or(6.0));
                if in_water_or_skiff {
                    player.water_speed_boost_timer = ab.water_speed_boost_sec.unwrap_or(4.2);
                    let refill = player.max_oxygen * ab.oxygen_refill_fraction.unwrap_or(0.25);
                    player.oxygen = (player.oxygen + refill).min(player.max_oxygen);
                }
                for i in 0..combat.enemies.len() {
                    let (alive, ex, ez) = {
                        let e = &combat.enemies[i];
                        (e.alive, e.x, e.z)
                    };
                    if !alive {
                        continue;
                    }
                    let dx = ex - player.x;
                    let dz = ez - player.z;
                    let d = (dx * dx + dz * dz).sqrt();
                    if d <= radius {
                        combat.damage_enemy(i, dmg, 0.35, 0.0, 0.0, slow_sec, slow_mult, dx, dz, kb, true);
                        hits += 1;
                    }
                }
            }
            "naturalist" => {
                // Lyra — Bramble Snare
                let sx = player.x + dir_x * 4.5;
                let sz = player.z + dir_z * 4.5;
                let radius = ab.radius_meters.unwrap_or(5.6);
                let root_sec = ab.root_sec.unwrap_or(3.8);
                let heal = ab.heal_per_target.unwrap_or(8.0);
                let stm = ab.stamina_per_target.unwrap_or(10.0);

                for i in 0..combat.enemies.len() {
                    let (alive, ex, ez) = {
                        let e = &combat.enemies[i];
                        (e.alive, e.x, e.z)
                    };
                    if !alive {
                        continue;
                    }
                    let d = ((ex - sx).powi(2) + (ez - sz).powi(2)).sqrt();
                    if d <= radius {
                        combat.damage_enemy(i, 6.0, 0.2, 0.0, root_sec, 0.0, 1.0, 0.0, 0.0, 0.0, false);
                        combat.heal_player(heal);
                        player.stamina = (player.stamina + stm).min(player.max_stamina);
                        hits += 1;
                    }
                }
                self.snares.push(ActiveBrambleSnare {
                    x: sx,
                    y: player.y,
                    z: sz,
                    remaining: ab.duration_sec.unwrap_or(3.8),
                    tick_timer: 0.75,
                    radius,
                    dps: ab.damage_per_sec.unwrap_or(12.0),
                    root_sec: 1.4,
                    heal_per_target: heal * 0.35,
                    stamina_per_target: stm * 0.35,
                });
            }
            _ => {}
        }

        self.pending_events.push(AbilityEvent {
            kind: "signature_ability".into(),
            avatar_id: avatar_id.into(),
            x: player.x,
            y: player.y,
            z: player.z,
            dir_x,
            dir_z,
            radius: ab.radius_meters.unwrap_or(ab.dash_distance_meters.unwrap_or(8.0)),
            label: format!("{}!", ab.name),
            hits,
        });
        Ok(hits)
    }

    pub fn step(
        &mut self,
        dt: f32,
        player: &mut PlayerKinematics,
        combat: &mut CombatEngine,
    ) {
        let dt = dt.clamp(0.0, 0.05);
        self.basic_cooldown = (self.basic_cooldown - dt).max(0.0);
        self.ability_cooldown = (self.ability_cooldown - dt).max(0.0);

        // 1. Update projectiles
        let mut keep_proj = Vec::with_capacity(self.projectiles.len());
        for mut p in self.projectiles.drain(..) {
            p.life -= dt;
            if p.life <= 0.0 {
                continue;
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;

            let mut hit_any = false;
            for i in 0..combat.enemies.len() {
                let (alive, ex, ey, ez) = {
                    let e = &combat.enemies[i];
                    (e.alive, e.x, e.y + 1.0, e.z)
                };
                if !alive {
                    continue;
                }
                let d2 = (ex - p.x).powi(2) + (ey - p.y).powi(2) + (ez - p.z).powi(2);
                if d2 <= 1.75 * 1.75 {
                    combat.damage_enemy(i, p.damage, p.stagger_sec, 0.0, 0.0, 0.0, 1.0, p.vx, p.vz, 1.0, false);
                    hit_any = true;
                    break;
                }
            }
            if !hit_any {
                keep_proj.push(p);
            }
        }
        self.projectiles = keep_proj;

        // 2. Update Bram Arc Coils
        let mut keep_coils = Vec::with_capacity(self.coils.len());
        for mut c in self.coils.drain(..) {
            c.remaining -= dt;
            if c.remaining <= 0.0 {
                continue;
            }
            c.zap_cooldown -= dt;
            if c.zap_cooldown <= 0.0 {
                c.zap_cooldown = 1.1;
                let mut zapped = 0usize;
                for i in 0..combat.enemies.len() {
                    if zapped >= c.max_targets {
                        break;
                    }
                    let (alive, ex, ez) = {
                        let e = &combat.enemies[i];
                        (e.alive, e.x, e.z)
                    };
                    if !alive {
                        continue;
                    }
                    if ((ex - c.x).powi(2) + (ez - c.z).powi(2)).sqrt() <= c.radius {
                        combat.damage_enemy(i, c.damage, 0.2, c.stun_sec, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, true);
                        zapped += 1;
                    }
                }
                if zapped > 0 {
                    self.pending_events.push(AbilityEvent {
                        kind: "coil_zap".into(),
                        avatar_id: "tinker".into(),
                        x: c.x,
                        y: c.y + 0.9,
                        z: c.z,
                        dir_x: 0.0,
                        dir_z: 1.0,
                        radius: c.radius,
                        label: "Arc Zap".into(),
                        hits: zapped as u32,
                    });
                }
            }
            keep_coils.push(c);
        }
        self.coils = keep_coils;

        // 3. Update Lyra Bramble Snares
        let mut keep_snares = Vec::with_capacity(self.snares.len());
        for mut s in self.snares.drain(..) {
            s.remaining -= dt;
            if s.remaining <= 0.0 {
                continue;
            }
            s.tick_timer -= dt;
            if s.tick_timer <= 0.0 {
                s.tick_timer = 0.75;
                for i in 0..combat.enemies.len() {
                    let (alive, ex, ez) = {
                        let e = &combat.enemies[i];
                        (e.alive, e.x, e.z)
                    };
                    if !alive {
                        continue;
                    }
                    if ((ex - s.x).powi(2) + (ez - s.z).powi(2)).sqrt() <= s.radius {
                        combat.damage_enemy(i, s.dps * 0.75, 0.0, 0.0, s.root_sec, 0.0, 1.0, 0.0, 0.0, 0.0, false);
                        combat.heal_player(s.heal_per_target);
                        player.stamina = (player.stamina + s.stamina_per_target).min(player.max_stamina);
                    }
                }
            }
            keep_snares.push(s);
        }
        self.snares = keep_snares;
    }
}
