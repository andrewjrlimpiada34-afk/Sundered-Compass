use serde_json::json;
use sundered_core::abilities::AbilityEngine;
use sundered_core::atmosphere::AtmosphereEngine;
use sundered_core::combat::CombatEngine;
use sundered_core::compass::{
    compute_compass_ribbon, hero_ability_short_label, resolve_contextual_verb,
    strip_mobile_key_hints,
};
use sundered_core::physics::PlayerKinematics;
use sundered_core::state::GameState;
use sundered_core::terrain::TerrainGrounder;
use sundered_ui::icons::render_icon;
use sundered_ui::templates::{
    render_pause_wayfarer_tab_html, render_quest_journal_html, render_ui_shell_html,
    render_wayfarer_bottom_bar_html, render_wayfarer_customize_html, render_world_map_cards_html,
};
use wasm_bindgen::prelude::*;

#[cfg(target_arch = "wasm32")]
use sundered_ui::dom::CinematicDom;

#[wasm_bindgen]
pub struct SunderedEngine {
    state: GameState,
    terrain: TerrainGrounder,
    physics: PlayerKinematics,
    atmosphere: AtmosphereEngine,
    combat: CombatEngine,
    abilities: AbilityEngine,
    packed_enemies: Vec<f32>,
    #[cfg(target_arch = "wasm32")]
    dom: Option<CinematicDom>,
}

#[wasm_bindgen]
impl SunderedEngine {
    #[wasm_bindgen(constructor)]
    pub fn new(is_mobile: bool) -> Self {
        let state = GameState::new(is_mobile);
        let mut abilities = AbilityEngine::default();
        abilities.reset_for_avatar(&state.data.avatar_id);
        Self {
            state,
            terrain: TerrainGrounder::default(),
            physics: PlayerKinematics::default(),
            atmosphere: AtmosphereEngine::default(),
            combat: CombatEngine::default(),
            abilities,
            packed_enemies: Vec::new(),
            #[cfg(target_arch = "wasm32")]
            dom: None,
        }
    }

    /// Mount the complete Rust-authored Cinematic UI directly into `#ui-root`.
    pub fn mount_ui(&mut self, root_id: &str) -> Result<(), JsValue> {
        #[cfg(target_arch = "wasm32")]
        {
            let dom = CinematicDom::mount(root_id, &self.state)
                .map_err(|e| JsValue::from_str(&e))?;
            self.dom = Some(dom);
            Ok(())
        }
        #[cfg(not(target_arch = "wasm32"))]
        {
            let _ = root_id;
            Ok(())
        }
    }

    pub fn render_shell_html(&self) -> String {
        render_ui_shell_html(&self.state)
    }

    pub fn render_icon_svg(&self, name: &str, size: u32, framed: bool) -> String {
        render_icon(name, size, framed, "")
    }

    pub fn render_wayfarer_bottom_bar(&self) -> String {
        render_wayfarer_bottom_bar_html(&self.state)
    }

    pub fn render_wayfarer_customize(&self) -> String {
        render_wayfarer_customize_html(&self.state)
    }

    pub fn render_world_map_cards(&self) -> String {
        render_world_map_cards_html(&self.state)
    }

    pub fn render_quest_journal(&self) -> String {
        render_quest_journal_html(&self.state)
    }

    pub fn render_pause_wayfarer_tab(&self) -> String {
        render_pause_wayfarer_tab_html(&self.state)
    }

    pub fn sync_ui_all(&self) {
        #[cfg(target_arch = "wasm32")]
        if let Some(ref dom) = self.dom {
            dom.sync_wayfarer_selector(&self.state);
            dom.sync_worldmap_and_journal(&self.state);
        }
    }

    /// Synchronize serialized SaveData from JS/localStorage into Rust core & refresh Rust UI.
    pub fn sync_state_json(&mut self, save_json: &str) -> Result<(), JsValue> {
        self.state
            .load_from_json(save_json)
            .map_err(|e| JsValue::from_str(&e))?;
        self.atmosphere
            .set_mode(&self.state.data.settings.atmosphere_mode);
        self.sync_ui_all();
        Ok(())
    }

    pub fn export_save_json(&self) -> String {
        self.state.export_json()
    }

    pub fn get_save_json(&self) -> String {
        serde_json::to_string(&self.state.data).unwrap_or_else(|_| "{}".into())
    }

    pub fn set_avatar(&mut self, avatar_id: &str, apply_defaults: bool) {
        self.state.set_avatar(avatar_id, apply_defaults);
        self.abilities.reset_for_avatar(avatar_id);
        self.sync_ui_all();
    }

    pub fn set_cosmetic(&mut self, slot: &str, id: &str) -> Result<(), JsValue> {
        self.state
            .set_cosmetic(slot, id)
            .map_err(|e| JsValue::from_str(&e))?;
        self.sync_ui_all();
        Ok(())
    }

    pub fn set_graphics_quality(&mut self, preset: &str) -> bool {
        self.state.set_graphics_quality(preset)
    }

    pub fn set_atmosphere_mode(&mut self, mode: &str) {
        self.atmosphere.set_mode(mode);
        self.state.data.settings.atmosphere_mode = self.atmosphere.mode.clone();
    }

    pub fn is_map_unlocked(&self, map_id: &str) -> bool {
        self.state.is_map_unlocked(map_id)
    }

    pub fn is_cosmetic_unlocked(&self, slot: &str, id: &str) -> bool {
        self.state.is_cosmetic_unlocked(slot, id)
    }

    pub fn advance_quest(&mut self, quest_id: &str, delta: u32) -> String {
        let res = self.state.advance_quest_progress(quest_id, delta);
        self.sync_ui_all();
        serde_json::to_string(&res).unwrap_or_else(|_| "{}".into())
    }

    /// Upload terrain geometry once on map load into the compiled Rust O(1) barycentric TerrainGrounder!
    pub fn load_terrain_mesh(
        &mut self,
        positions: &[f32],
        indices: &[u32],
        ox: f32,
        oy: f32,
        oz: f32,
        cell_size: f32,
    ) -> usize {
        self.terrain = TerrainGrounder::from_flat_mesh(positions, indices, [ox, oy, oz], cell_size);
        self.terrain.triangle_count()
    }

    pub fn sample_terrain_y(&self, x: f32, z: f32, fallback_y: f32) -> f32 {
        self.terrain.sample(x, z, fallback_y).y
    }

    pub fn sample_terrain_normal_y(&self, x: f32, z: f32) -> f32 {
        self.terrain.sample(x, z, 0.0).normal_y
    }

    pub fn step_atmosphere(
        &mut self,
        dt: f32,
        map_id: &str,
        altitude_y: f32,
        is_underwater: bool,
    ) -> String {
        let snap = self.atmosphere.step(dt, map_id, altitude_y, is_underwater);
        serde_json::to_string(&snap).unwrap_or_else(|_| "{}".into())
    }

    pub fn trigger_lightning(&mut self, distance_meters: f32, azimuth_rad: f32) -> String {
        let ev = self.atmosphere.trigger_lightning(distance_meters, azimuth_rad);
        serde_json::to_string(&ev).unwrap_or_else(|_| "{}".into())
    }

    /// Compute Picture-2 Compass Ribbon state in Rust & apply dirty-checked HUD DOM updates directly!
    #[allow(clippy::too_many_arguments, unused_variables)]
    pub fn update_hud_frame(
        &mut self,
        heading_deg: f32,
        player_x: f32,
        player_z: f32,
        has_objective: bool,
        obj_x: f32,
        obj_z: f32,
        hp_pct: f32,
        stm_pct: f32,
        wrm_pct: f32,
        o2_pct: f32,
        show_warmth: bool,
        show_o2: bool,
        shield_active: bool,
        ability_cd: f32,
        weather_icon: &str,
        weather_label: &str,
        time_label: &str,
        prompt_label: &str,
        prompt_sub: &str,
        is_touch: bool,
        fps: i32,
        show_fps: bool,
    ) -> String {
        let obj = if has_objective {
            Some((obj_x, obj_z))
        } else {
            None
        };
        let ribbon = compute_compass_ribbon(heading_deg, player_x, player_z, obj);
        #[cfg(target_arch = "wasm32")]
        if let Some(ref mut dom) = self.dom {
            dom.update_hud_frame(
                &ribbon,
                hp_pct,
                stm_pct,
                wrm_pct,
                o2_pct,
                show_warmth,
                show_o2,
                shield_active,
                ability_cd,
                weather_icon,
                weather_label,
                time_label,
                prompt_label,
                prompt_sub,
                is_touch,
                fps,
                show_fps,
            );
        }
        serde_json::to_string(&ribbon).unwrap_or_else(|_| "{}".into())
    }

    pub fn resolve_verb_json(&self, label: &str) -> String {
        serde_json::to_string(&resolve_contextual_verb(label)).unwrap_or_else(|_| "{}".into())
    }

    pub fn strip_mobile_hints(&self, text: &str) -> String {
        strip_mobile_key_hints(text)
    }

    pub fn ability_short_label(&self, avatar_id: &str) -> String {
        hero_ability_short_label(avatar_id).into()
    }

    pub fn load_map_enemies(&mut self, map_id: &str) -> String {
        self.combat.load_map(map_id, &self.terrain);
        serde_json::to_string(&self.combat.enemies).unwrap_or_else(|_| "[]".into())
    }

    pub fn step_combat_and_abilities(
        &mut self,
        dt: f32,
        px: f32,
        py: f32,
        pz: f32,
        player_invuln: bool,
    ) -> String {
        self.physics.x = px;
        self.physics.y = py;
        self.physics.z = pz;
        self.abilities.step(dt, &mut self.physics, &mut self.combat);
        let out = self.combat.step(dt, px, py, pz, player_invuln, &self.terrain);
        let events = self.abilities.drain_events();
        serde_json::to_string(&json!({
            "combat": out,
            "events": events,
            "abilityCooldown": self.abilities.ability_cooldown,
            "basicCooldown": self.abilities.basic_cooldown,
        }))
        .unwrap_or_else(|_| "{}".into())
    }

    pub fn enemy_transforms_packed(&mut self) -> Vec<f32> {
        self.combat.write_packed_transforms(&mut self.packed_enemies);
        self.packed_enemies.clone()
    }
}
