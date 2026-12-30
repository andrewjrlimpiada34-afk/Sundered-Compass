#[cfg(target_arch = "wasm32")]
use crate::icons::render_icon;
#[cfg(target_arch = "wasm32")]
use crate::templates::{
    compass_ribbon_neighbors, format_compass_objective_pct, render_pause_wayfarer_tab_html,
    render_quest_journal_html, render_ui_shell_html, render_wayfarer_bottom_bar_html,
    render_wayfarer_customize_html, render_world_map_cards_html,
};
#[cfg(target_arch = "wasm32")]
use sundered_core::compass::{
    hero_ability_short_label, resolve_contextual_verb, strip_mobile_key_hints, CompassRibbonState,
};
#[cfg(target_arch = "wasm32")]
use sundered_core::state::GameState;
#[cfg(target_arch = "wasm32")]
use web_sys::{Document, Element, HtmlElement};

/// Dirty-checked Rust DOM updater running directly inside WASM via `web-sys`.
/// Zero wasted DOM mutations per frame on Android & desktop!
#[cfg(target_arch = "wasm32")]
pub struct CinematicDom {
    doc: Document,
    last_heading: String,
    last_dist: String,
    last_hp_pct: i32,
    last_stm_pct: i32,
    last_wrm_pct: i32,
    last_o2_pct: i32,
    last_shield: bool,
    last_ab_cd: String,
    last_verb: String,
    last_prompt_text: String,
    last_weather: String,
    last_time: String,
    last_fps: i32,
}

#[cfg(target_arch = "wasm32")]
impl CinematicDom {
    pub fn mount(root_id: &str, state: &GameState) -> Result<Self, String> {
        let win = web_sys::window().ok_or("No browser window")?;
        let doc = win.document().ok_or("No document")?;
        let root = doc
            .get_element_by_id(root_id)
            .ok_or_else(|| format!("Element #{} not found", root_id))?;
        root.set_inner_html(&render_ui_shell_html(state));
        Ok(Self {
            doc,
            last_heading: String::new(),
            last_dist: String::new(),
            last_hp_pct: -1,
            last_stm_pct: -1,
            last_wrm_pct: -1,
            last_o2_pct: -1,
            last_shield: false,
            last_ab_cd: String::new(),
            last_verb: String::new(),
            last_prompt_text: String::new(),
            last_weather: String::new(),
            last_time: String::new(),
            last_fps: -1,
        })
    }

    fn el(&self, id: &str) -> Option<Element> {
        self.doc.get_element_by_id(id)
    }

    fn html_el(&self, id: &str) -> Option<HtmlElement> {
        self.el(id)
            .and_then(|e| wasm_bindgen::JsCast::dyn_into::<HtmlElement>(e).ok())
    }

    pub fn sync_wayfarer_selector(&self, state: &GameState) {
        let av = state.avatar();
        if let Some(bar) = self.el("avatar-bottom-bar") {
            bar.set_inner_html(&render_wayfarer_bottom_bar_html(state));
        }
        if let Some(body) = self.el("avatar-customize-body") {
            body.set_inner_html(&render_wayfarer_customize_html(state));
        }
        if let Ok(nodes) = self.doc.query_selector_all(".cine-hero-column") {
            for i in 0..nodes.length() {
                if let Some(node) = nodes.item(i) {
                    if let Ok(el) = wasm_bindgen::JsCast::dyn_into::<Element>(node) {
                        let is_sel = el.get_attribute("data-avatar-id").as_deref() == Some(&av.id);
                        let _ = el.class_list().toggle_with_force("selected", is_sel);
                    }
                }
            }
        }
        // Sync HUD weapon & ability icons immediately when avatar changes
        let short = hero_ability_short_label(&av.id);
        let atk_svg = render_icon(&av.basic_attack.icon, 26, false, "");
        let ab_svg = render_icon(&av.ability.icon, 24, false, "");
        if let Some(e) = self.el("hud-atk-icon") { e.set_inner_html(&atk_svg); }
        if let Some(e) = self.el("touch-atk-icon") { e.set_inner_html(&atk_svg); }
        if let Some(e) = self.el("hud-ab-icon") { e.set_inner_html(&ab_svg); }
        if let Some(e) = self.el("touch-ab-icon") { e.set_inner_html(&ab_svg); }
        if let Some(e) = self.el("hud-ab-short") { e.set_text_content(Some(short)); }
        if let Some(e) = self.el("touch-ab-label") { e.set_text_content(Some(short)); }
    }

    pub fn sync_worldmap_and_journal(&self, state: &GameState) {
        if let Some(grid) = self.el("worldmap-grid") {
            grid.set_inner_html(&render_world_map_cards_html(state));
        }
        if let Some(list) = self.el("quest-list") {
            list.set_inner_html(&render_quest_journal_html(state));
        }
        let map = state.active_map();
        let prog = state.map_progress(&map.id);
        if let Some(sub) = self.el("quest-drawer-map") {
            sub.set_text_content(Some(&format!(
                "{} · {}/{} Completed",
                map.name, prog.completed, prog.total
            )));
        }
        if let Some(q) = state.active_quest() {
            let done = state.data.completed_quest_ids.iter().any(|c| c == &q.id);
            let cur = if done {
                q.target_count
            } else {
                *state.data.active_quest_progress.get(&q.id).unwrap_or(&0)
            };
            if let Some(t) = self.el("hud-quest-title") {
                t.set_text_content(Some(&q.title));
            }
            if let Some(m) = self.el("hud-quest-progress") {
                m.set_text_content(Some(&format!("{}/{} · {}", cur, q.target_count, map.name)));
            }
        }
        if let Some(wf) = self.el("pause-wayfarer-summary") {
            wf.set_inner_html(&render_pause_wayfarer_tab_html(state));
        }
        if let Some(title_sum) = self.el("title-avatar-summary") {
            let av = state.avatar();
            title_sum.set_text_content(Some(&format!(
                "Wayfarer: {} ({}) · Map {}: {}",
                av.name, av.class_title, map.order, map.name
            )));
        }
    }

    #[allow(clippy::too_many_arguments)]
    pub fn update_hud_frame(
        &mut self,
        ribbon: &CompassRibbonState,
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
    ) {
        // 1. Picture-2 Translucent Compass Ribbon (dirty-checked!)
        if ribbon.heading_label != self.last_heading {
            self.last_heading = ribbon.heading_label.clone();
            let (left_c, right_c) = compass_ribbon_neighbors(&ribbon.cardinal);
            if let Some(e) = self.el("hud-compass-heading") {
                e.set_text_content(Some(&ribbon.heading_label));
            }
            if let Some(e) = self.el("hud-compass-left") {
                e.set_text_content(Some(left_c));
            }
            if let Some(e) = self.el("hud-compass-right") {
                e.set_text_content(Some(right_c));
            }
        }
        if let Some(ticks) = self.html_el("hud-compass-ticks") {
            // Smooth pixel scroll along horizontal tick tape
            let px = -((ribbon.heading_deg % 45.0) / 45.0) * 64.0;
            let _ = ticks
                .style()
                .set_property("background-position", &format!("{:.1}px center", px));
        }
        if let Some(marker) = self.html_el("hud-compass-obj-marker") {
            let _ = marker.class_list().toggle_with_force("hidden", !ribbon.has_objective);
            if ribbon.has_objective {
                let pct = format_compass_objective_pct(ribbon);
                let _ = marker.style().set_property("left", &format!("{:.1}%", pct));
            }
        }
        if ribbon.objective_dist_label != self.last_dist {
            self.last_dist = ribbon.objective_dist_label.clone();
            if let Some(dist_el) = self.el("hud-compass-target") {
                let _ = dist_el.class_list().toggle_with_force("hidden", !ribbon.has_objective);
                dist_el.set_text_content(Some(&ribbon.objective_dist_label));
            }
        }

        // 2. Weather & Time micro-chip
        if weather_label != self.last_weather {
            self.last_weather = weather_label.into();
            if let Some(e) = self.el("hud-weather-label") { e.set_text_content(Some(weather_label)); }
            if let Some(e) = self.el("hud-weather-icon") {
                e.set_inner_html(&render_icon(weather_icon, 14, false, ""));
            }
        }
        if time_label != self.last_time {
            self.last_time = time_label.into();
            if let Some(e) = self.el("hud-time-label") { e.set_text_content(Some(time_label)); }
        }

        // 3. Slender Emerald HP & Amber STM bars (+ Warmth & O2)
        let hp_i = hp_pct.clamp(0.0, 100.0).round() as i32;
        if hp_i != self.last_hp_pct {
            self.last_hp_pct = hp_i;
            if let Some(bar) = self.html_el("bar-hp") {
                let _ = bar.style().set_property("width", &format!("{}%", hp_i));
            }
        }
        if shield_active != self.last_shield {
            self.last_shield = shield_active;
            if let Some(b) = self.el("hp-shield-badge") {
                let _ = b.class_list().toggle_with_force("hidden", !shield_active);
            }
            if let Some(g) = self.el("gauge-hp") {
                let _ = g.class_list().toggle_with_force("shielded", shield_active);
            }
        }
        let stm_i = stm_pct.clamp(0.0, 100.0).round() as i32;
        if stm_i != self.last_stm_pct {
            self.last_stm_pct = stm_i;
            if let Some(bar) = self.html_el("bar-stamina") {
                let _ = bar.style().set_property("width", &format!("{}%", stm_i));
            }
        }
        if let Some(gw) = self.el("gauge-warmth") {
            let _ = gw.class_list().toggle_with_force("hidden", !show_warmth);
        }
        if show_warmth {
            let w_i = wrm_pct.clamp(0.0, 100.0).round() as i32;
            if w_i != self.last_wrm_pct {
                self.last_wrm_pct = w_i;
                if let Some(bar) = self.html_el("bar-warmth") {
                    let _ = bar.style().set_property("width", &format!("{}%", w_i));
                }
            }
        }
        if let Some(go) = self.el("gauge-oxygen") {
            let _ = go.class_list().toggle_with_force("hidden", !show_o2);
        }
        if show_o2 {
            let o_i = o2_pct.clamp(0.0, 100.0).round() as i32;
            if o_i != self.last_o2_pct {
                self.last_o2_pct = o_i;
                if let Some(bar) = self.html_el("bar-oxygen") {
                    let _ = bar.style().set_property("width", &format!("{}%", o_i));
                }
            }
        }

        // 4. Ability Cooldown Overlay (Desktop + Android Touch)
        let cd_str = if ability_cd > 0.05 {
            format!("{:.0}s", ability_cd.ceil())
        } else {
            String::new()
        };
        if cd_str != self.last_ab_cd {
            self.last_ab_cd = cd_str.clone();
            let ready = cd_str.is_empty();
            for (btn_id, cd_id) in [("btn-hud-ability", "hud-ab-cd"), ("touch-btn-ability", "touch-ab-cd")] {
                if let Some(btn) = self.el(btn_id) {
                    let _ = btn.class_list().toggle_with_force("ready", ready);
                    let _ = btn.class_list().toggle_with_force("on-cd", !ready);
                }
                if let Some(cd) = self.el(cd_id) {
                    let _ = cd.class_list().toggle_with_force("hidden", ready);
                    cd.set_text_content(Some(&cd_str));
                }
            }
        }

        // 5. Floating Interaction Prompt + Contextual Touch Verb (keyless on Android!)
        let clean_label = if is_touch {
            strip_mobile_key_hints(prompt_label)
        } else {
            prompt_label.to_string()
        };
        if clean_label != self.last_prompt_text {
            self.last_prompt_text = clean_label.clone();
            let has_prompt = !clean_label.is_empty();
            if let Some(pill) = self.el("hud-interact-prompt") {
                let _ = pill.class_list().toggle_with_force("hidden", !has_prompt);
            }
            if let Some(key) = self.el("hud-interact-key") {
                let _ = key.class_list().toggle_with_force("hidden", is_touch);
            }
            if let Some(txt) = self.el("hud-interact-text") {
                txt.set_text_content(Some(&clean_label));
            }
            if let Some(sub) = self.el("hud-interact-sub") {
                let clean_sub = if is_touch { strip_mobile_key_hints(prompt_sub) } else { prompt_sub.to_string() };
                let _ = sub.class_list().toggle_with_force("hidden", clean_sub.is_empty());
                sub.set_text_content(Some(&clean_sub));
            }

            let cv = resolve_contextual_verb(&clean_label);
            if cv.verb != self.last_verb {
                self.last_verb = cv.verb.clone();
                if let Some(lbl) = self.el("touch-interact-label") {
                    lbl.set_text_content(Some(&cv.verb));
                }
                if let Some(ic) = self.el("touch-interact-icon") {
                    ic.set_inner_html(&render_icon(&cv.icon, 20, false, ""));
                }
                if let Some(btn) = self.el("touch-btn-interact") {
                    let _ = btn.class_list().toggle_with_force("verb-active", cv.active);
                }
            }
        }

        // 6. Optional FPS Readout
        if let Some(chip) = self.el("hud-fps-chip") {
            let _ = chip.class_list().toggle_with_force("hidden", !show_fps);
            if show_fps && fps != self.last_fps {
                self.last_fps = fps;
                chip.set_text_content(Some(&format!("{} FPS", fps)));
            }
        }
    }
}
