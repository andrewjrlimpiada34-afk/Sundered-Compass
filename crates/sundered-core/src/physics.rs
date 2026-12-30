use serde::{Deserialize, Serialize};

pub const GRAVITY_MPS2: f32 = 24.0;
pub const JUMP_VELOCITY: f32 = 9.4;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PhysicsStepInput {
    pub dt: f32,
    pub move_x: f32,
    pub move_z: f32,
    pub sprinting: bool,
    pub jump_pressed: bool,
    pub swim_up: bool,
    pub swim_down: bool,
    pub is_underwater: bool,
    pub ground_y: f32,
    pub ground_normal_y: f32,
    pub walk_speed: f32,
    pub sprint_speed: f32,
    pub sprint_stamina_mult: f32,
    pub o2_drain_mult: f32,
    pub near_watchfire: bool,
    pub in_cold_zone: bool,
    pub in_air_pocket: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayerKinematics {
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub vx: f32,
    pub vy: f32,
    pub vz: f32,
    pub facing_yaw: f32,
    pub is_grounded: bool,
    pub is_sprinting: bool,
    pub stamina: f32,
    pub max_stamina: f32,
    pub warmth: f32,
    pub oxygen: f32,
    pub max_oxygen: f32,
    pub invuln_timer: f32,
    pub water_speed_boost_timer: f32,
    pub dash_remaining: f32,
    pub dash_dir_x: f32,
    pub dash_dir_z: f32,
    pub dash_speed: f32,
}

impl Default for PlayerKinematics {
    fn default() -> Self {
        Self {
            x: -3.0,
            y: 2.1,
            z: 13.5,
            vx: 0.0,
            vy: 0.0,
            vz: 0.0,
            facing_yaw: std::f32::consts::PI,
            is_grounded: true,
            is_sprinting: false,
            stamina: 120.0,
            max_stamina: 120.0,
            warmth: 100.0,
            oxygen: 45.0,
            max_oxygen: 45.0,
            invuln_timer: 0.0,
            water_speed_boost_timer: 0.0,
            dash_remaining: 0.0,
            dash_dir_x: 0.0,
            dash_dir_z: 1.0,
            dash_speed: 34.0,
        }
    }
}

impl PlayerKinematics {
    pub fn start_dash(
        &mut self,
        dir_x: f32,
        dir_z: f32,
        speed: f32,
        duration: f32,
        lift: f32,
        i_frames: f32,
    ) {
        let len = (dir_x * dir_x + dir_z * dir_z).sqrt().max(1e-5);
        self.dash_dir_x = dir_x / len;
        self.dash_dir_z = dir_z / len;
        self.dash_speed = speed;
        self.dash_remaining = duration;
        self.invuln_timer = self.invuln_timer.max(i_frames);
        if lift > 0.0 {
            self.vy = self.vy.max(lift);
            self.is_grounded = false;
        }
        self.facing_yaw = self.dash_dir_x.atan2(self.dash_dir_z);
    }

    pub fn step(&mut self, inp: &PhysicsStepInput) {
        let dt = inp.dt.clamp(0.0, 0.05);
        self.invuln_timer = (self.invuln_timer - dt).max(0.0);
        self.water_speed_boost_timer = (self.water_speed_boost_timer - dt).max(0.0);

        let move_mag = (inp.move_x * inp.move_x + inp.move_z * inp.move_z).sqrt();
        let can_sprint = inp.sprinting && move_mag > 0.15 && self.stamina > 2.0;
        self.is_sprinting = can_sprint;

        // Stamina update
        if can_sprint {
            self.stamina = (self.stamina - 18.0 * inp.sprint_stamina_mult * dt).max(0.0);
        } else {
            let regen = if move_mag < 0.1 { 26.0 } else { 15.0 };
            self.stamina = (self.stamina + regen * dt).min(self.max_stamina);
        }

        // Dash override vs standard locomotion
        if self.dash_remaining > 0.0 {
            self.dash_remaining = (self.dash_remaining - dt).max(0.0);
            self.vx = self.dash_dir_x * self.dash_speed;
            self.vz = self.dash_dir_z * self.dash_speed;
        } else {
            // Slope-aware grade modulation: steep slopes gently slow uphill climbing
            let slope_factor = inp.ground_normal_y.clamp(0.62, 1.0);
            let boost = if inp.is_underwater && self.water_speed_boost_timer > 0.0 {
                1.35
            } else {
                1.0
            };
            let base_speed = if can_sprint {
                inp.sprint_speed
            } else {
                inp.walk_speed
            };
            let speed = base_speed * (0.72 + 0.28 * slope_factor) * boost;

            if move_mag > 0.01 {
                let nx = inp.move_x / move_mag.max(1.0);
                let nz = inp.move_z / move_mag.max(1.0);
                self.vx = nx * speed;
                self.vz = nz * speed;
                self.facing_yaw = nx.atan2(nz);
            } else {
                let damp = (-14.0 * dt).exp();
                self.vx *= damp;
                self.vz *= damp;
            }
        }

        self.x += self.vx * dt;
        self.z += self.vz * dt;

        // Vertical kinematics: Underwater buoyancy vs Land parabolic gravity
        if inp.is_underwater {
            let target_vy = if inp.swim_up {
                4.2
            } else if inp.swim_down {
                -4.2
            } else {
                0.0
            };
            self.vy += (target_vy - self.vy) * (6.0 * dt).min(1.0);
            self.y = (self.y + self.vy * dt).clamp(inp.ground_y + 0.35, -1.6);
            self.is_grounded = false;

            if inp.in_air_pocket {
                self.oxygen = (self.oxygen + 28.0 * dt).min(self.max_oxygen);
            } else {
                self.oxygen = (self.oxygen - inp.o2_drain_mult * dt).max(0.0);
            }
        } else {
            self.oxygen = self.max_oxygen;
            if inp.jump_pressed && self.is_grounded {
                self.vy = JUMP_VELOCITY;
                self.is_grounded = false;
            }
            self.vy -= GRAVITY_MPS2 * dt;
            self.y += self.vy * dt;
            if self.y <= inp.ground_y {
                self.y = inp.ground_y;
                self.vy = 0.0;
                self.is_grounded = true;
            } else if (self.y - inp.ground_y) < 0.08 && self.vy <= 0.0 {
                self.y = inp.ground_y;
                self.vy = 0.0;
                self.is_grounded = true;
            }
        }

        // Thermal warmth (Ironpeak snow zones & watchfire braziers)
        if inp.near_watchfire {
            self.warmth = (self.warmth + 24.0 * dt).min(100.0);
        } else if inp.in_cold_zone {
            self.warmth = (self.warmth - 4.2 * dt).max(0.0);
        } else {
            self.warmth = (self.warmth + 10.0 * dt).min(100.0);
        }
    }
}
