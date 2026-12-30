use crate::data::{catalog, AvatarDef, MapDef, QuestDef};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct TouchControlPos {
    pub x_pct: f32,
    pub y_pct: f32,
    pub scale: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct TouchLayout {
    pub opacity: f32,
    pub controls: HashMap<String, TouchControlPos>,
}

impl TouchLayout {
    pub fn preset(name: &str) -> Self {
        let mut c = HashMap::new();
        match name {
            "compact" => {
                c.insert("stick".into(), TouchControlPos { x_pct: 11.0, y_pct: 80.0, scale: 0.92 });
                c.insert("attack".into(), TouchControlPos { x_pct: 90.0, y_pct: 83.0, scale: 1.06 });
                c.insert("ability".into(), TouchControlPos { x_pct: 86.0, y_pct: 63.0, scale: 0.96 });
                c.insert("interact".into(), TouchControlPos { x_pct: 94.0, y_pct: 64.0, scale: 0.94 });
                c.insert("sprint".into(), TouchControlPos { x_pct: 79.0, y_pct: 75.0, scale: 0.86 });
                c.insert("jump".into(), TouchControlPos { x_pct: 80.0, y_pct: 89.0, scale: 0.88 });
                c.insert("quest".into(), TouchControlPos { x_pct: 70.0, y_pct: 89.0, scale: 0.82 });
                c.insert("dive".into(), TouchControlPos { x_pct: 69.0, y_pct: 75.0, scale: 0.84 });
                c.insert("lamp".into(), TouchControlPos { x_pct: 76.0, y_pct: 60.0, scale: 0.84 });
                Self { opacity: 0.9, controls: c }
            }
            "claw" => {
                c.insert("stick".into(), TouchControlPos { x_pct: 13.0, y_pct: 79.0, scale: 1.02 });
                c.insert("attack".into(), TouchControlPos { x_pct: 90.0, y_pct: 81.0, scale: 1.14 });
                c.insert("ability".into(), TouchControlPos { x_pct: 87.0, y_pct: 58.0, scale: 1.04 });
                c.insert("interact".into(), TouchControlPos { x_pct: 77.0, y_pct: 72.0, scale: 0.98 });
                c.insert("jump".into(), TouchControlPos { x_pct: 88.0, y_pct: 30.0, scale: 1.0 });
                c.insert("sprint".into(), TouchControlPos { x_pct: 12.0, y_pct: 30.0, scale: 0.96 });
                c.insert("quest".into(), TouchControlPos { x_pct: 77.0, y_pct: 88.0, scale: 0.88 });
                c.insert("dive".into(), TouchControlPos { x_pct: 78.0, y_pct: 30.0, scale: 0.92 });
                c.insert("lamp".into(), TouchControlPos { x_pct: 68.0, y_pct: 72.0, scale: 0.9 });
                Self { opacity: 0.9, controls: c }
            }
            _ => {
                // Picture-2 Tiered Cinematic RPG Layout!
                c.insert("stick".into(), TouchControlPos { x_pct: 11.5, y_pct: 81.0, scale: 1.02 });
                c.insert("attack".into(), TouchControlPos { x_pct: 91.0, y_pct: 83.0, scale: 1.14 });
                c.insert("ability".into(), TouchControlPos { x_pct: 87.5, y_pct: 62.0, scale: 1.02 });
                c.insert("interact".into(), TouchControlPos { x_pct: 95.0, y_pct: 63.0, scale: 0.96 });
                c.insert("sprint".into(), TouchControlPos { x_pct: 81.5, y_pct: 75.0, scale: 0.88 });
                c.insert("jump".into(), TouchControlPos { x_pct: 82.0, y_pct: 89.0, scale: 0.90 });
                c.insert("quest".into(), TouchControlPos { x_pct: 72.5, y_pct: 89.0, scale: 0.84 });
                c.insert("dive".into(), TouchControlPos { x_pct: 72.0, y_pct: 75.0, scale: 0.86 });
                c.insert("lamp".into(), TouchControlPos { x_pct: 78.5, y_pct: 60.0, scale: 0.86 });
                Self { opacity: 0.92, controls: c }
            }
        }
    }

    pub fn sanitized(&self) -> Self {
        let base = Self::preset("default");
        let mut out = HashMap::new();
        for (k, def) in &base.controls {
            let src = self.controls.get(k).unwrap_or(def);
            out.insert(
                k.clone(),
                TouchControlPos {
                    x_pct: src.x_pct.clamp(5.0, 95.5),
                    y_pct: src.y_pct.clamp(12.0, 93.0),
                    scale: src.scale.clamp(0.75, 1.45),
                },
            );
        }
        Self {
            opacity: self.opacity.clamp(0.35, 1.0),
            controls: out,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct EquippedCosmetics {
    pub tint_id: String,
    pub hat_id: String,
    pub backpack_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Inventory {
    #[serde(default)]
    pub compass_shards: u32,
    #[serde(default)]
    pub items: HashMap<String, u32>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct GameSettings {
    #[serde(default = "default_gfx")]
    pub graphics_quality: String, // strictly "mid" | "high"
    #[serde(default = "default_master_vol")]
    pub master_volume: f32,
    #[serde(default = "default_amb_vol")]
    pub ambience_volume: f32,
    #[serde(default = "default_sfx_vol")]
    pub sfx_volume: f32,
    #[serde(default = "default_music_vol")]
    pub music_volume: f32,
    #[serde(default = "default_touch_mode")]
    pub touch_controls_mode: String, // "auto" | "on" | "off"
    #[serde(default = "default_touch_layout")]
    pub touch_layout: TouchLayout,
    #[serde(default = "default_atmo_mode")]
    pub atmosphere_mode: String, // "auto" | "day" | "dusk" | "night" | "storm"
    #[serde(default)]
    pub show_fps: bool,
    #[serde(default = "default_sens")]
    pub camera_sensitivity: f32,
    #[serde(default)]
    pub invert_y: bool,
}

fn default_gfx() -> String { "high".into() }
fn default_master_vol() -> f32 { 0.85 }
fn default_amb_vol() -> f32 { 0.75 }
fn default_sfx_vol() -> f32 { 0.85 }
fn default_music_vol() -> f32 { 0.65 }
fn default_touch_mode() -> String { "auto".into() }
fn default_touch_layout() -> TouchLayout { TouchLayout::preset("default") }
fn default_atmo_mode() -> String { "auto".into() }
fn default_sens() -> f32 { 1.0 }

impl GameSettings {
    pub fn default_for_platform(is_mobile: bool) -> Self {
        Self {
            graphics_quality: if is_mobile { "mid".into() } else { "high".into() },
            master_volume: 0.85,
            ambience_volume: 0.75,
            sfx_volume: 0.85,
            music_volume: 0.65,
            touch_controls_mode: "auto".into(),
            touch_layout: TouchLayout::preset("default"),
            atmosphere_mode: "auto".into(),
            show_fps: false,
            camera_sensitivity: 1.0,
            invert_y: false,
        }
    }

    pub fn sanitize(&mut self, fallback_mobile: bool) {
        if self.graphics_quality != "mid" && self.graphics_quality != "high" {
            self.graphics_quality = if fallback_mobile { "mid".into() } else { "high".into() };
        }
        if !matches!(self.touch_controls_mode.as_str(), "auto" | "on" | "off") {
            self.touch_controls_mode = "auto".into();
        }
        if !matches!(self.atmosphere_mode.as_str(), "auto" | "day" | "dusk" | "night" | "storm") {
            self.atmosphere_mode = "auto".into();
        }
        self.master_volume = self.master_volume.clamp(0.0, 1.0);
        self.ambience_volume = self.ambience_volume.clamp(0.0, 1.0);
        self.sfx_volume = self.sfx_volume.clamp(0.0, 1.0);
        self.music_volume = self.music_volume.clamp(0.0, 1.0);
        self.camera_sensitivity = self.camera_sensitivity.clamp(0.35, 2.5);
        self.touch_layout = self.touch_layout.sanitized();
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SaveData {
    #[serde(default = "default_save_ver")]
    pub save_version: u32,
    pub avatar_id: String,
    pub cosmetics: EquippedCosmetics,
    pub active_map_id: String,
    #[serde(default)]
    pub unlocked_map_ids: Vec<String>,
    #[serde(default)]
    pub unlocked_seal_ids: Vec<String>,
    #[serde(default)]
    pub completed_quest_ids: Vec<String>,
    #[serde(default)]
    pub active_quest_id: Option<String>,
    #[serde(default)]
    pub active_quest_progress: HashMap<String, u32>,
    #[serde(default)]
    pub activated_waystones: Vec<String>,
    #[serde(default)]
    pub discovered_lore_ids: Vec<String>,
    #[serde(default)]
    pub epilogue_unlocked: bool,
    pub inventory: Inventory,
    pub settings: GameSettings,
}

fn default_save_ver() -> u32 { 2 }

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MapProgress {
    pub completed: u32,
    pub total: u32,
    pub percent: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QuestAdvanceResult {
    pub changed: bool,
    pub completed_now: bool,
    pub seal_unlocked: Option<String>,
    pub unlocked_map: Option<String>,
    pub toast: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ExportEnvelope {
    app: String,
    save_version: u32,
    data: SaveData,
}

#[derive(Debug, Clone)]
pub struct GameState {
    pub data: SaveData,
    pub has_existing_save: bool,
    pub is_mobile: bool,
}

impl GameState {
    pub fn new(is_mobile: bool) -> Self {
        Self {
            data: Self::create_default_save(is_mobile),
            has_existing_save: false,
            is_mobile,
        }
    }

    pub fn create_default_save(is_mobile: bool) -> SaveData {
        let cat = catalog();
        let av = &cat.avatars.avatars[0];
        let map = &cat.maps.maps[0];
        let first_q = cat.quests_for_map(&map.id).first().map(|q| q.id.clone());

        SaveData {
            save_version: 2,
            avatar_id: av.id.clone(),
            cosmetics: EquippedCosmetics {
                tint_id: av.default_cosmetics.tint_id.clone(),
                hat_id: av.default_cosmetics.hat_id.clone(),
                backpack_id: av.default_cosmetics.backpack_id.clone(),
            },
            active_map_id: map.id.clone(),
            unlocked_map_ids: vec![map.id.clone()],
            unlocked_seal_ids: Vec::new(),
            completed_quest_ids: Vec::new(),
            active_quest_id: first_q,
            active_quest_progress: HashMap::new(),
            activated_waystones: vec!["ws_outpost".into()],
            discovered_lore_ids: Vec::new(),
            epilogue_unlocked: false,
            inventory: Inventory {
                compass_shards: 0,
                items: HashMap::new(),
            },
            settings: GameSettings::default_for_platform(is_mobile),
        }
    }

    pub fn load_from_json(&mut self, raw: &str) -> Result<(), String> {
        let parsed: serde_json::Value =
            serde_json::from_str(raw).map_err(|_| "Could not parse save JSON file.".to_string())?;
        let payload = if let Some(inner) = parsed.get("data").filter(|v| v.is_object()) {
            inner.clone()
        } else {
            parsed
        };

        if !payload.is_object()
            || !payload
                .get("completedQuestIds")
                .map(|v| v.is_array())
                .unwrap_or(false)
        {
            return Err("Invalid Sundered Compass save file format.".into());
        }

        let mut incoming: SaveData = serde_json::from_value(payload)
            .map_err(|e| format!("Save schema mismatch: {}", e))?;

        // Sanitize & migrate v1 -> v2 cleanly
        incoming.save_version = 2;
        if !incoming.activated_waystones.iter().any(|w| w == "ws_outpost") {
            incoming.activated_waystones.insert(0, "ws_outpost".into());
        }
        if incoming.unlocked_map_ids.is_empty() {
            incoming.unlocked_map_ids.push("map_01_briarhaven".into());
        }
        incoming.settings.sanitize(self.is_mobile);

        self.data = incoming;
        self.has_existing_save = true;
        self.enforce_equipped_cosmetics();
        Ok(())
    }

    pub fn export_json(&self) -> String {
        let env = ExportEnvelope {
            app: "The Sundered Compass".into(),
            save_version: 2,
            data: self.data.clone(),
        };
        serde_json::to_string_pretty(&env).unwrap_or_else(|_| "{}".into())
    }

    pub fn reset_save(&mut self) {
        let keep_gfx = self.data.settings.graphics_quality.clone();
        let keep_touch = self.data.settings.touch_controls_mode.clone();
        let keep_layout = self.data.settings.touch_layout.clone();
        let keep_fps = self.data.settings.show_fps;
        self.data = Self::create_default_save(self.is_mobile);
        self.data.settings.graphics_quality = keep_gfx;
        self.data.settings.touch_controls_mode = keep_touch;
        self.data.settings.touch_layout = keep_layout;
        self.data.settings.show_fps = keep_fps;
        self.has_existing_save = false;
    }

    pub fn avatar(&self) -> &'static AvatarDef {
        catalog().avatar_by_id(&self.data.avatar_id)
    }

    pub fn active_map(&self) -> &'static MapDef {
        catalog().map_by_id(&self.data.active_map_id)
    }

    pub fn active_quest(&self) -> Option<&'static QuestDef> {
        let cat = catalog();
        if let Some(ref qid) = self.data.active_quest_id {
            if let Some(q) = cat.quest_by_id(qid) {
                if q.map_id == self.data.active_map_id {
                    return Some(q);
                }
            }
        }
        let map_quests = cat.quests_for_map(&self.data.active_map_id);
        let done: HashSet<&str> = self
            .data
            .completed_quest_ids
            .iter()
            .map(String::as_str)
            .collect();
        map_quests
            .iter()
            .copied()
            .find(|q| !done.contains(q.id.as_str()))
            .or_else(|| map_quests.first().copied())
    }

    pub fn map_progress(&self, map_id: &str) -> MapProgress {
        let qs = catalog().quests_for_map(map_id);
        let total = qs.len() as u32;
        let completed = qs
            .iter()
            .filter(|q| self.data.completed_quest_ids.iter().any(|c| c == &q.id))
            .count() as u32;
        let percent = if total > 0 {
            ((completed as f32 / total as f32) * 100.0).round() as u32
        } else {
            0
        };
        MapProgress {
            completed,
            total,
            percent,
        }
    }

    /// Strict sequential unlock policy: Map N unlocks ONLY when Map N-1 hits 100% AND its Seal is earned.
    pub fn is_map_unlocked(&self, map_id: &str) -> bool {
        let map = catalog().map_by_id(map_id);
        if map.unlock_rule.unlocked_by_default {
            return true;
        }
        let prev_ok = match &map.unlock_rule.required_map_id {
            Some(prev_id) => {
                self.map_progress(prev_id).percent >= map.unlock_rule.required_completion_percent
            }
            None => true,
        };
        let seal_ok = match &map.unlock_rule.required_seal_id {
            Some(seal_id) => self.data.unlocked_seal_ids.iter().any(|s| s == seal_id),
            None => true,
        };
        prev_ok && seal_ok
    }

    pub fn set_avatar(&mut self, avatar_id: &str, apply_defaults: bool) {
        let av = catalog().avatar_by_id(avatar_id);
        self.data.avatar_id = av.id.clone();
        if apply_defaults {
            self.data.cosmetics = EquippedCosmetics {
                tint_id: av.default_cosmetics.tint_id.clone(),
                hat_id: av.default_cosmetics.hat_id.clone(),
                backpack_id: av.default_cosmetics.backpack_id.clone(),
            };
        }
        self.enforce_equipped_cosmetics();
    }

    pub fn is_cosmetic_unlocked(&self, slot: &str, id: &str) -> bool {
        let cat = &catalog().avatars.cosmetics;
        let (default_ok, src_opt) = match slot {
            "tintId" => match cat.tints.iter().find(|t| t.id == id) {
                Some(t) => (t.unlocked_by_default, t.unlock_source.as_deref()),
                None => return false,
            },
            "hatId" => match cat.hats.iter().find(|h| h.id == id) {
                Some(h) => (h.unlocked_by_default, h.unlock_source.as_deref()),
                None => return false,
            },
            "backpackId" => match cat.backpacks.iter().find(|b| b.id == id) {
                Some(b) => (b.unlocked_by_default, b.unlock_source.as_deref()),
                None => return false,
            },
            _ => return false,
        };
        if default_ok || self.data.epilogue_unlocked {
            return true;
        }
        match src_opt {
            None => true,
            Some(src) if src.starts_with("seal_") => {
                self.data.unlocked_seal_ids.iter().any(|s| s == src)
            }
            Some(src) => self.data.completed_quest_ids.iter().any(|q| q == src),
        }
    }

    pub fn cosmetic_unlock_hint(&self, slot: &str, id: &str) -> String {
        let cat = catalog();
        let src_opt = match slot {
            "tintId" => cat.avatars.cosmetics.tints.iter().find(|t| t.id == id).and_then(|t| t.unlock_source.as_deref()),
            "hatId" => cat.avatars.cosmetics.hats.iter().find(|h| h.id == id).and_then(|h| h.unlock_source.as_deref()),
            "backpackId" => cat.avatars.cosmetics.backpacks.iter().find(|b| b.id == id).and_then(|b| b.unlock_source.as_deref()),
            _ => None,
        };
        let Some(src) = src_opt else {
            return "Unlocked".into();
        };
        if src.starts_with("seal_") {
            if let Some(m) = cat.maps.maps.iter().find(|m| m.reward_seal.id == src) {
                return format!("Claim {} ({})", m.reward_seal.name, m.name);
            }
            return format!("Claim Seal {}", src);
        }
        if let Some(q) = cat.quest_by_id(src) {
            let m = cat.map_by_id(&q.map_id);
            return format!("Complete \"{}\" ({})", q.title, m.name);
        }
        format!("Unlock via {}", src)
    }

    pub fn set_cosmetic(&mut self, slot: &str, id: &str) -> Result<(), String> {
        if !self.is_cosmetic_unlocked(slot, id) {
            return Err(format!("Locked cosmetic — {}", self.cosmetic_unlock_hint(slot, id)));
        }
        match slot {
            "tintId" => self.data.cosmetics.tint_id = id.into(),
            "hatId" => self.data.cosmetics.hat_id = id.into(),
            "backpackId" => self.data.cosmetics.backpack_id = id.into(),
            _ => return Err("Unknown cosmetic slot".into()),
        }
        Ok(())
    }

    fn enforce_equipped_cosmetics(&mut self) {
        let av = self.avatar();
        if !self.is_cosmetic_unlocked("tintId", &self.data.cosmetics.tint_id) {
            self.data.cosmetics.tint_id = av.default_cosmetics.tint_id.clone();
        }
        if !self.is_cosmetic_unlocked("hatId", &self.data.cosmetics.hat_id) {
            self.data.cosmetics.hat_id = av.default_cosmetics.hat_id.clone();
        }
        if !self.is_cosmetic_unlocked("backpackId", &self.data.cosmetics.backpack_id) {
            self.data.cosmetics.backpack_id = av.default_cosmetics.backpack_id.clone();
        }
    }

    pub fn set_graphics_quality(&mut self, preset: &str) -> bool {
        if (preset != "mid" && preset != "high") || self.data.settings.graphics_quality == preset {
            return false;
        }
        self.data.settings.graphics_quality = preset.into();
        true
    }

    pub fn set_active_map(&mut self, map_id: &str) -> bool {
        if !self.is_map_unlocked(map_id) {
            return false;
        }
        self.data.active_map_id = map_id.into();
        let next_pending = catalog()
            .quests_for_map(map_id)
            .into_iter()
            .find(|q| !self.data.completed_quest_ids.iter().any(|c| c == &q.id));
        if let Some(q) = next_pending {
            self.data.active_quest_id = Some(q.id.clone());
        }
        true
    }

    pub fn advance_quest_progress(&mut self, quest_id: &str, delta: u32) -> QuestAdvanceResult {
        let Some(quest) = catalog().quest_by_id(quest_id) else {
            return QuestAdvanceResult {
                changed: false,
                completed_now: false,
                seal_unlocked: None,
                unlocked_map: None,
                toast: String::new(),
            };
        };
        if self.data.completed_quest_ids.iter().any(|c| c == quest_id) {
            return QuestAdvanceResult {
                changed: false,
                completed_now: false,
                seal_unlocked: None,
                unlocked_map: None,
                toast: String::new(),
            };
        }

        let current = *self.data.active_quest_progress.get(quest_id).unwrap_or(&0);
        let next = (current + delta).min(quest.target_count);
        self.data.active_quest_progress.insert(quest_id.into(), next);

        if next >= quest.target_count {
            self.data.completed_quest_ids.push(quest_id.into());
            self.data.inventory.compass_shards += quest.reward.compass_shards;
            let mut seal_unlocked = None;
            let mut unlocked_map = None;
            if quest.unlocks_seal {
                if let Some(ref sid) = quest.seal_id {
                    if !self.data.unlocked_seal_ids.iter().any(|s| s == sid) {
                        self.data.unlocked_seal_ids.push(sid.clone());
                        seal_unlocked = Some(sid.clone());
                        let map = catalog().map_by_id(&quest.map_id);
                        if let Some(ref next_map) = map.reward_seal.unlocks_map_id {
                            if !self.data.unlocked_map_ids.iter().any(|m| m == next_map) {
                                self.data.unlocked_map_ids.push(next_map.clone());
                            }
                            unlocked_map = Some(next_map.clone());
                        }
                    }
                }
            }
            if let Some(next_q) = catalog()
                .quests_for_map(&quest.map_id)
                .into_iter()
                .find(|q| !self.data.completed_quest_ids.iter().any(|c| c == &q.id))
            {
                self.data.active_quest_id = Some(next_q.id.clone());
            }
            QuestAdvanceResult {
                changed: true,
                completed_now: true,
                seal_unlocked,
                unlocked_map,
                toast: format!(
                    "Quest Completed: {} (+{} Shards)",
                    quest.title, quest.reward.compass_shards
                ),
            }
        } else {
            QuestAdvanceResult {
                changed: true,
                completed_now: false,
                seal_unlocked: None,
                unlocked_map: None,
                toast: format!("{}: {}/{}", quest.title, next, quest.target_count),
            }
        }
    }

    pub fn unlock_epilogue(&mut self) {
        self.data.epilogue_unlocked = true;
        if !self.data.unlocked_seal_ids.iter().any(|s| s == "seal_05_true_north") {
            self.data.unlocked_seal_ids.push("seal_05_true_north".into());
        }
    }

    pub fn replay_quest(&mut self, quest_id: &str) -> bool {
        if catalog().quest_by_id(quest_id).is_none() {
            return false;
        }
        self.data.completed_quest_ids.retain(|id| id != quest_id);
        self.data.active_quest_progress.insert(quest_id.into(), 0);
        self.data.active_quest_id = Some(quest_id.into());
        true
    }
}
