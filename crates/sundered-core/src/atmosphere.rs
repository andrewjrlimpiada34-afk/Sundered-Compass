use serde::{Deserialize, Serialize};

pub const SPEED_OF_SOUND_MPS: f32 = 343.0;
pub const ALPINE_SNOWLINE_METERS: f32 = 14.5;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ThunderEvent {
    pub delay_sec: f32,
    pub distance_meters: f32,
    pub azimuth_rad: f32,
    pub intensity: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AtmosphereSnapshot {
    pub time_hours: f32,
    pub time_label: String,
    pub sun_elevation_rad: f32,
    pub sun_azimuth_rad: f32,
    pub daylight_factor: f32,
    pub night_factor: f32,
    pub star_alpha: f32,
    pub lantern_glow: f32,
    pub weather_label: String,
    pub weather_icon: String,
    pub precip_intensity: f32,
    pub is_snow: bool,
    pub lightning_flash: f32,
    pub pending_thunder: Option<ThunderEvent>,
}

#[derive(Debug, Clone)]
pub struct AtmosphereEngine {
    pub time_hours: f32,
    pub mode: String, // "auto" | "day" | "dusk" | "night" | "storm"
    pub weather_timer: f32,
    pub storm_intensity: f32,
    pub lightning_flash: f32,
    pub thunder_countdown: Option<ThunderEvent>,
    rng_state: u64,
}

impl Default for AtmosphereEngine {
    fn default() -> Self {
        Self {
            time_hours: 10.25,
            mode: "auto".into(),
            weather_timer: 18.0,
            storm_intensity: 0.0,
            lightning_flash: 0.0,
            thunder_countdown: None,
            rng_state: 0x5EED_C0DE_2026_1234,
        }
    }
}

impl AtmosphereEngine {
    fn next_rand(&mut self) -> f32 {
        // Deterministic fast SplitMix64 PRNG (zero external RNG crate required)
        self.rng_state = self.rng_state.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.rng_state;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^= z >> 31;
        ((z >> 40) as f32) / ((1u32 << 24) as f32)
    }

    pub fn set_mode(&mut self, mode: &str) {
        self.mode = match mode {
            "day" | "dusk" | "night" | "storm" | "auto" => mode.into(),
            _ => "auto".into(),
        };
        match self.mode.as_str() {
            "day" => {
                self.time_hours = 11.0;
                self.storm_intensity = 0.0;
            }
            "dusk" => {
                self.time_hours = 18.35;
                self.storm_intensity = 0.15;
            }
            "night" => {
                self.time_hours = 22.5;
                self.storm_intensity = 0.0;
            }
            "storm" => {
                self.time_hours = 15.5;
                self.storm_intensity = 1.0;
            }
            _ => {}
        }
    }

    pub fn trigger_lightning(&mut self, distance_meters: f32, azimuth_rad: f32) -> ThunderEvent {
        let dist = distance_meters.clamp(120.0, 2600.0);
        let delay_sec = dist / SPEED_OF_SOUND_MPS;
        let intensity = (1.0 - (dist - 120.0) / 2800.0).clamp(0.25, 1.0);
        self.lightning_flash = 1.0;
        let ev = ThunderEvent {
            delay_sec,
            distance_meters: dist,
            azimuth_rad,
            intensity,
        };
        self.thunder_countdown = Some(ev.clone());
        ev
    }

    pub fn step(
        &mut self,
        dt: f32,
        map_id: &str,
        altitude_y: f32,
        is_underwater: bool,
    ) -> AtmosphereSnapshot {
        let dt = dt.clamp(0.0, 0.05);
        if self.mode == "auto" {
            // 1 real minute = 1.2 in-game hours (gentle scenic progression)
            self.time_hours = (self.time_hours + dt * 0.02) % 24.0;
        }

        // Solar elevation curve: sunrise 06:00, solar noon 12:00, sunset 18:00
        let solar_phase = ((self.time_hours - 6.0) / 24.0) * std::f32::consts::TAU;
        let sun_elevation_rad = solar_phase.sin() * 1.18;
        let sun_azimuth_rad = solar_phase.cos() * 0.95 + 0.72;
        let daylight_factor = ((sun_elevation_rad + 0.14) / 0.52).clamp(0.0, 1.0);
        let night_factor = 1.0 - daylight_factor;
        let star_alpha = ((night_factor - 0.35) / 0.55).clamp(0.0, 1.0) * (1.0 - self.storm_intensity * 0.7);
        let lantern_glow = ((night_factor - 0.15) / 0.65).clamp(0.0, 1.0);

        // Decay lightning flash & fire delayed speed-of-sound thunder
        self.lightning_flash = (self.lightning_flash - dt * 3.8).max(0.0);
        let mut fired_thunder = None;
        if let Some(mut th) = self.thunder_countdown.take() {
            th.delay_sec -= dt;
            if th.delay_sec <= 0.0 {
                fired_thunder = Some(th);
            } else {
                self.thunder_countdown = Some(th);
            }
        }

        // Periodic storm lightning when storming above water
        if !is_underwater && self.storm_intensity > 0.65 && self.thunder_countdown.is_none() {
            self.weather_timer -= dt;
            if self.weather_timer <= 0.0 {
                self.weather_timer = 7.0 + self.next_rand() * 9.0;
                let dist = 260.0 + self.next_rand() * 1400.0;
                let az = (self.next_rand() - 0.5) * std::f32::consts::TAU;
                self.trigger_lightning(dist, az);
            }
        }

        let is_snow = !is_underwater && (map_id == "map_02_ironpeak" || altitude_y >= ALPINE_SNOWLINE_METERS);
        let precip_intensity = if is_underwater { 0.0 } else { self.storm_intensity };

        let (weather_label, weather_icon) = if is_underwater {
            ("ABYSS", "weather_night")
        } else if self.storm_intensity >= 0.7 {
            if is_snow { ("SNOW", "weather_rain") } else { ("STORM", "weather_storm") }
        } else if self.storm_intensity >= 0.25 {
            if is_snow { ("FLURRY", "weather_rain") } else { ("RAIN", "weather_rain") }
        } else if night_factor >= 0.65 {
            ("NIGHT", "weather_night")
        } else if daylight_factor < 0.72 {
            ("DUSK", "weather_dusk")
        } else {
            ("DAY", "weather_day")
        };

        let hh = (self.time_hours.floor() as u32) % 24;
        let mm = (((self.time_hours - self.time_hours.floor()) * 60.0).floor() as u32) % 60;

        AtmosphereSnapshot {
            time_hours: self.time_hours,
            time_label: format!("{:02}:{:02}", hh, mm),
            sun_elevation_rad,
            sun_azimuth_rad,
            daylight_factor,
            night_factor,
            star_alpha,
            lantern_glow,
            weather_label: weather_label.into(),
            weather_icon: weather_icon.into(),
            precip_intensity,
            is_snow,
            lightning_flash: self.lightning_flash,
            pending_thunder: fired_thunder,
        }
    }
}
