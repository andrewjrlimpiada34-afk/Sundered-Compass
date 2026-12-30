use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::OnceLock;

const AVATARS_JSON: &str = include_str!("../../../src/data/avatars.json");
const MAPS_JSON: &str = include_str!("../../../src/data/maps.json");
const QUESTS_JSON: &str = include_str!("../../../src/data/quests.json");

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DefaultCosmetics {
    pub tint_id: String,
    pub hat_id: String,
    pub backpack_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AvatarAppearance {
    pub face_model_path: String,
    pub upward_water_hair: bool,
    pub look_summary: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BasicAttackDef {
    pub id: String,
    pub name: String,
    pub kind: String,
    #[serde(default)]
    pub projectile_type: Option<String>,
    pub icon: String,
    pub damage: f32,
    #[serde(default = "default_hits")]
    pub hits: u32,
    pub stamina_cost: f32,
    pub cooldown_sec: f32,
    pub range_meters: f32,
    #[serde(default)]
    pub projectile_speed: Option<f32>,
    #[serde(default)]
    pub stagger_sec: f32,
    #[serde(default)]
    pub right_weapon_path: Option<String>,
    #[serde(default)]
    pub left_weapon_path: Option<String>,
    pub summary: String,
}

fn default_hits() -> u32 {
    1
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AbilityDef {
    pub id: String,
    pub name: String,
    pub role: String,
    pub icon: String,
    pub card_text: String,
    pub cooldown_sec: f32,
    pub stamina_cost: f32,
    #[serde(default)]
    pub damage: Option<f32>,
    #[serde(default)]
    pub damage_per_zap: Option<f32>,
    #[serde(default)]
    pub damage_per_sec: Option<f32>,
    #[serde(default)]
    pub dash_distance_meters: Option<f32>,
    #[serde(default)]
    pub dash_duration_sec: Option<f32>,
    #[serde(default)]
    pub i_frames_sec: Option<f32>,
    #[serde(default)]
    pub stagger_sec: Option<f32>,
    #[serde(default)]
    pub duration_sec: Option<f32>,
    #[serde(default)]
    pub zap_interval_sec: Option<f32>,
    #[serde(default)]
    pub max_targets: Option<usize>,
    #[serde(default)]
    pub radius_meters: Option<f32>,
    #[serde(default)]
    pub stun_sec: Option<f32>,
    #[serde(default)]
    pub knockback_meters: Option<f32>,
    #[serde(default)]
    pub slow_sec: Option<f32>,
    #[serde(default)]
    pub slow_mult: Option<f32>,
    #[serde(default)]
    pub shield_sec: Option<f32>,
    #[serde(default)]
    pub water_speed_boost_sec: Option<f32>,
    #[serde(default)]
    pub oxygen_refill_fraction: Option<f32>,
    #[serde(default)]
    pub root_sec: Option<f32>,
    #[serde(default)]
    pub heal_per_target: Option<f32>,
    #[serde(default)]
    pub stamina_per_target: Option<f32>,
    #[serde(default)]
    pub highlight_radius_meters: Option<f32>,
    #[serde(default)]
    pub spoor_radius_meters: Option<f32>,
    pub voice_clip: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AvatarPerk {
    pub id: String,
    pub name: String,
    pub summary: String,
    #[serde(default)]
    pub modifiers: HashMap<String, serde_json::Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AvatarBaseStats {
    pub walk_speed: f32,
    pub sprint_speed: f32,
    pub max_stamina: f32,
    pub max_oxygen_seconds: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AvatarDef {
    pub id: String,
    pub name: String,
    pub class_title: String,
    pub tagline: String,
    pub bio: String,
    pub default_cosmetics: DefaultCosmetics,
    pub appearance: AvatarAppearance,
    pub basic_attack: BasicAttackDef,
    pub ability: AbilityDef,
    pub accent_color_hex: String,
    pub perk: AvatarPerk,
    pub base_stats: AvatarBaseStats,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TintDef {
    pub id: String,
    pub name: String,
    pub primary_hex: String,
    pub secondary_hex: String,
    #[serde(default)]
    pub unlocked_by_default: bool,
    #[serde(default)]
    pub unlock_source: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CosmeticItemDef {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub model_path: Option<String>,
    #[serde(default)]
    pub unlocked_by_default: bool,
    #[serde(default)]
    pub unlock_source: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CosmeticsCatalog {
    pub tints: Vec<TintDef>,
    pub hats: Vec<CosmeticItemDef>,
    pub backpacks: Vec<CosmeticItemDef>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AvatarsCatalog {
    pub avatars: Vec<AvatarDef>,
    pub cosmetics: CosmeticsCatalog,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MapUnlockRule {
    pub unlocked_by_default: bool,
    #[serde(default)]
    pub required_map_id: Option<String>,
    #[serde(default)]
    pub required_completion_percent: u32,
    #[serde(default)]
    pub required_seal_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MapRewardSeal {
    pub id: String,
    pub name: String,
    pub cardinal_fragment: String,
    pub color_hex: String,
    #[serde(default)]
    pub unlocks_map_id: Option<String>,
    pub description: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MapBounds {
    #[serde(rename = "type")]
    pub kind: String,
    pub width_meters: f32,
    pub depth_meters: f32,
    pub spawn_point: [f32; 3],
    pub waygate_point: [f32; 3],
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MapEnvironment {
    pub palette_key: String,
    pub sky_zenith_hex: String,
    pub sky_horizon_hex: String,
    pub fog_hex: String,
    pub sun_light_hex: String,
    pub shadow_ambient_hex: String,
    pub water_level_y: f32,
    pub underwater_mode: bool,
    pub skiff_enabled: bool,
    pub ambient_audio: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MapDef {
    pub id: String,
    pub order: u32,
    pub name: String,
    pub subtitle: String,
    pub biome: String,
    pub difficulty: String,
    pub quest_count: u32,
    pub unlock_rule: MapUnlockRule,
    pub reward_seal: MapRewardSeal,
    pub bounds: MapBounds,
    pub environment: MapEnvironment,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MapsCatalog {
    pub maps: Vec<MapDef>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QuestReward {
    #[serde(default)]
    pub xp: u32,
    #[serde(default)]
    pub compass_shards: u32,
    #[serde(default)]
    pub cosmetic_unlock_id: Option<String>,
    #[serde(default)]
    pub unlocks_map_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QuestDef {
    pub id: String,
    pub map_id: String,
    pub order: u32,
    pub title: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub npc_id: String,
    pub target_count: u32,
    pub mechanic_tag: String,
    pub description: String,
    pub hint: String,
    pub reward: QuestReward,
    #[serde(default)]
    pub unlocks_seal: bool,
    #[serde(default)]
    pub seal_id: Option<String>,
    #[serde(default)]
    pub requires_all_prior_in_map: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QuestsCatalog {
    pub total_quests: u32,
    pub quests: Vec<QuestDef>,
}

pub struct GameCatalog {
    pub avatars: AvatarsCatalog,
    pub maps: MapsCatalog,
    pub quests: QuestsCatalog,
}

static CATALOG: OnceLock<GameCatalog> = OnceLock::new();

pub fn catalog() -> &'static GameCatalog {
    CATALOG.get_or_init(|| {
        let avatars: AvatarsCatalog =
            serde_json::from_str(AVATARS_JSON).expect("valid avatars.json");
        let maps: MapsCatalog = serde_json::from_str(MAPS_JSON).expect("valid maps.json");
        let quests: QuestsCatalog =
            serde_json::from_str(QUESTS_JSON).expect("valid quests.json");
        GameCatalog {
            avatars,
            maps,
            quests,
        }
    })
}

impl GameCatalog {
    pub fn avatar_by_id(&self, id: &str) -> &AvatarDef {
        self.avatars
            .avatars
            .iter()
            .find(|a| a.id == id)
            .unwrap_or(&self.avatars.avatars[0])
    }

    pub fn map_by_id(&self, id: &str) -> &MapDef {
        self.maps
            .maps
            .iter()
            .find(|m| m.id == id)
            .unwrap_or(&self.maps.maps[0])
    }

    pub fn quest_by_id(&self, id: &str) -> Option<&QuestDef> {
        self.quests.quests.iter().find(|q| q.id == id)
    }

    pub fn quests_for_map(&self, map_id: &str) -> Vec<&QuestDef> {
        let mut list: Vec<&QuestDef> = self
            .quests
            .quests
            .iter()
            .filter(|q| q.map_id == map_id)
            .collect();
        list.sort_by_key(|q| q.order);
        list
    }
}
