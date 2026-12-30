pub mod dom;
pub mod icons;
pub mod templates;

#[cfg(test)]
mod tests {
    use crate::icons::{render_icon, ALL_ICON_NAMES};
    use crate::templates::{
        compass_ribbon_neighbors, format_compass_objective_pct, render_ui_shell_html,
    };
    use sundered_core::compass::compute_compass_ribbon;
    use sundered_core::state::GameState;

    #[test]
    fn all_52_rust_faceted_icons_render_clean_svg() {
        assert!(ALL_ICON_NAMES.len() >= 52);
        for name in ALL_ICON_NAMES {
            let svg = render_icon(name, 24, true, "test-cls");
            assert!(svg.starts_with("<svg "), "icon {} missing svg tag", name);
            assert!(svg.contains("</svg>"), "icon {} unclosed", name);
        }
    }

    #[test]
    fn cinematic_shell_contains_picture_1_and_picture_2_elements_and_strict_save_quit() {
        let state = GameState::new(false);
        let html = render_ui_shell_html(&state);

        // Picture 1: 4-Hero Hex-Pedestal Wayfarer Selector
        assert!(html.contains("CHOOSE YOUR WAYFARER"));
        assert!(html.contains("KAEL"));
        assert!(html.contains("BRAM"));
        assert!(html.contains("SERA"));
        assert!(html.contains("LYRA"));
        assert!(html.contains("avatar-customize-drawer"));
        assert!(html.contains("btn-preview-voice"));

        // Picture 2: Cinematic HUD elements
        assert!(html.contains("ACTIVE QUEST"));
        assert!(html.contains("hud-compass-box"));
        assert!(html.contains("hud-compass-ticks"));
        assert!(html.contains("bar-hp"));
        assert!(html.contains("bar-stamina"));
        assert!(html.contains("touch-btn-attack"));
        assert!(html.contains("touch-btn-ability"));
        assert!(html.contains("touch-btn-interact"));
        assert!(html.contains("cine-letterbox-top"));

        // 5-Tab Settings Menu & Strict Save / Quit -> Save and Quit? (Yes/No)
        for tab in ["display", "audio", "controls", "wayfarer", "system"] {
            assert!(html.contains(&format!(r#"data-settings-tab="{}""#, tab)));
        }
        assert!(html.contains("btn-pause-save"));
        assert!(html.contains("btn-pause-quit"));
        assert!(html.contains("Save and Quit?"));
        assert!(html.contains("btn-quit-yes"));
        assert!(html.contains("btn-quit-no"));
    }

    #[test]
    fn compass_ribbon_neighbors_and_marker_clamping() {
        assert_eq!(compass_ribbon_neighbors("NE"), ("N", "E"));
        let r = compute_compass_ribbon(57.0, 0.0, 0.0, Some((24.3, -15.8)));
        let pct = format_compass_objective_pct(&r);
        assert!((pct - 50.0).abs() < 2.0);
    }
}
