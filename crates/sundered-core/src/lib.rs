pub mod abilities;
pub mod atmosphere;
pub mod combat;
pub mod compass;
pub mod data;
pub mod physics;
pub mod quests;
pub mod state;
pub mod terrain;

#[cfg(test)]
mod tests {
    use crate::abilities::AbilityEngine;
    use crate::atmosphere::{AtmosphereEngine, ALPINE_SNOWLINE_METERS, SPEED_OF_SOUND_MPS};
    use crate::combat::{map_enemy_roster, CombatEngine};
    use crate::compass::{compute_compass_ribbon, resolve_contextual_verb, strip_mobile_key_hints};
    use crate::data::catalog;
    use crate::physics::{PhysicsStepInput, PlayerKinematics};
    use crate::state::GameState;
    use crate::terrain::TerrainGrounder;

    #[test]
    fn catalog_loads_all_4_heroes_5_maps_60_quests_bareheaded_default() {
        let cat = catalog();
        assert_eq!(cat.avatars.avatars.len(), 4);
        assert_eq!(cat.maps.maps.len(), 5);
        assert_eq!(cat.quests.quests.len(), 60);
        for av in &cat.avatars.avatars {
            assert_eq!(av.default_cosmetics.hat_id, "hat_none", "{} must default Bareheaded", av.id);
        }
    }

    #[test]
    fn strict_sequential_map_unlock_and_cosmetic_enforcement() {
        let mut st = GameState::new(false);
        assert!(st.is_map_unlocked("map_01_briarhaven"));
        assert!(!st.is_map_unlocked("map_02_ironpeak"));

        // Locked cosmetic rejected before unlock
        assert!(st.set_cosmetic("hatId", "hat_alpine_beanie").is_err());

        // Complete all 10 quests in Briarhaven
        for q in catalog().quests_for_map("map_01_briarhaven") {
            let res = st.advance_quest_progress(&q.id, q.target_count);
            assert!(res.completed_now);
        }
        assert!(st.is_map_unlocked("map_02_ironpeak"));
        assert!(!st.is_map_unlocked("map_03_solis_cay"));

        // Export & re-import save JSON roundtrip + v1 migration
        let exported = st.export_json();
        let mut st2 = GameState::new(true);
        st2.load_from_json(&exported).expect("valid export roundtrip");
        assert_eq!(st2.data.save_version, 2);
        assert_eq!(st2.data.completed_quest_ids.len(), 10);
        assert!(st2.is_map_unlocked("map_02_ironpeak"));

        // Epilogue unlocks full wardrobe
        st2.unlock_epilogue();
        assert!(st2.set_cosmetic("hatId", "hat_convergence_circlet").is_ok());
    }

    #[test]
    fn terrain_grounder_barycentric_precision_under_2mm() {
        // Sloped plane y = 0.25 * x + 0.5 * z + 1.0 over [-10, 10]^2
        let positions: Vec<f32> = vec![
            -10.0, 0.25 * -10.0 + 0.5 * -10.0 + 1.0, -10.0,
             10.0, 0.25 *  10.0 + 0.5 * -10.0 + 1.0, -10.0,
             10.0, 0.25 *  10.0 + 0.5 *  10.0 + 1.0,  10.0,
            -10.0, 0.25 * -10.0 + 0.5 *  10.0 + 1.0,  10.0,
        ];
        let indices: Vec<u32> = vec![0, 1, 2, 0, 2, 3];
        let g = TerrainGrounder::from_flat_mesh(&positions, &indices, [0.0, 0.0, 0.0], 4.0);
        for (x, z) in [(0.0, 0.0), (3.4, -2.7), (-6.2, 4.1), (8.9, 8.2)] {
            let expected = 0.25 * x + 0.5 * z + 1.0;
            let sample = g.sample(x, z, -99.0);
            assert!(sample.hit);
            assert!((sample.y - expected).abs() < 0.002, "err too high at ({},{})", x, z);
            assert!(sample.normal_y > 0.8 && sample.normal_y < 1.0);
        }
    }

    #[test]
    fn escalating_5_map_enemy_counts_and_all_4_abilities() {
        let expected = [
            ("map_01_briarhaven", 2),
            ("map_02_ironpeak", 4),
            ("map_03_solis_cay", 6),
            ("map_04_abyssal_shelf", 7),
            ("map_05_convergent_reach", 9),
        ];
        for (map_id, count) in expected {
            assert_eq!(map_enemy_roster(map_id).len(), count, "wrong enemy count on {}", map_id);
        }

        let grounder = TerrainGrounder::default();
        let mut combat = CombatEngine::default();
        combat.load_map("map_01_briarhaven", &grounder);
        let mut player = PlayerKinematics::default();
        let mut abilities = AbilityEngine::default();

        // Position player right in front of first Drift Stalker
        player.x = combat.enemies[0].x - 3.0;
        player.z = combat.enemies[0].z;

        // 1. Kael Tempest Dash
        abilities.reset_for_avatar("scout");
        let hits = abilities.trigger_signature_ability("scout", &mut player, &mut combat, 1.0, 0.0, false).unwrap();
        assert!(hits >= 1);
        assert!(player.invuln_timer > 0.0);
        // Cooldown enforcement
        assert!(abilities.trigger_signature_ability("scout", &mut player, &mut combat, 1.0, 0.0, false).is_err());

        // 2. Bram Arc Coil
        abilities.reset_for_avatar("tinker");
        player.stamina = 100.0;
        abilities.trigger_signature_ability("tinker", &mut player, &mut combat, 1.0, 0.0, false).unwrap();
        abilities.step(0.1, &mut player, &mut combat);
        assert!(combat.enemies[0].stun_timer > 0.0);

        // 3. Sera Riptide Surge (Shield + Water O2 boost)
        abilities.reset_for_avatar("mariner");
        player.stamina = 100.0;
        player.oxygen = 20.0;
        player.max_oxygen = 65.0;
        abilities.trigger_signature_ability("mariner", &mut player, &mut combat, 1.0, 0.0, true).unwrap();
        assert!(combat.water_shield_timer > 0.0);
        assert!(player.oxygen > 30.0);

        // 4. Lyra Bramble Snare (Root + HP/Stamina Siphon)
        abilities.reset_for_avatar("naturalist");
        combat.player_hp = 70.0;
        player.stamina = 50.0;
        player.x = combat.enemies[1].x - 4.5;
        player.z = combat.enemies[1].z;
        let snare_hits = abilities.trigger_signature_ability("naturalist", &mut player, &mut combat, 1.0, 0.0, false).unwrap();
        assert!(snare_hits >= 1);
        assert!(combat.enemies[1].root_timer > 0.0);
        assert!(combat.player_hp > 70.0);
    }

    #[test]
    fn atmosphere_snowline_and_speed_of_sound_thunder() {
        let mut atmo = AtmosphereEngine::default();
        let ev = atmo.trigger_lightning(686.0, 0.5);
        assert!((ev.delay_sec - (686.0 / SPEED_OF_SOUND_MPS)).abs() < 0.001);

        atmo.set_mode("storm");
        let low = atmo.step(0.016, "map_01_briarhaven", 2.0, false);
        assert!(!low.is_snow);
        let high = atmo.step(0.016, "map_01_briarhaven", ALPINE_SNOWLINE_METERS + 2.0, false);
        assert!(high.is_snow);
    }

    #[test]
    fn compass_ribbon_and_context_verbs_match_picture_2() {
        // Player facing NE (57 deg), objective directly ahead -> offset ~ 0 deg
        let r = compute_compass_ribbon(57.0, 0.0, 0.0, Some((24.3, -15.8)));
        assert_eq!(r.cardinal, "NE");
        assert_eq!(r.heading_label, "NE · 57°");
        assert!(r.objective_offset_deg.abs() < 2.0);
        assert_eq!(r.objective_dist_label, "29m");

        assert_eq!(resolve_contextual_verb("Talk to Baker Tomas").verb, "TALK");
        assert_eq!(resolve_contextual_verb("Pick up Millstone").verb, "PICK");
        assert_eq!(resolve_contextual_verb("Repair Bridge").verb, "REPAIR");
        assert_eq!(strip_mobile_key_hints("Board Skiff (Press E to disembark)"), "Board Skiff");
    }

    #[test]
    fn physics_jump_and_slope_kinematics() {
        let mut p = PlayerKinematics::default();
        p.y = 2.0;
        let inp = PhysicsStepInput {
            dt: 0.016,
            move_x: 1.0,
            move_z: 0.0,
            sprinting: true,
            jump_pressed: true,
            swim_up: false,
            swim_down: false,
            is_underwater: false,
            ground_y: 2.0,
            ground_normal_y: 0.95,
            walk_speed: 4.8,
            sprint_speed: 8.2,
            sprint_stamina_mult: 0.75,
            o2_drain_mult: 1.0,
            near_watchfire: false,
            in_cold_zone: false,
            in_air_pocket: false,
        };
        p.step(&inp);
        assert!(!p.is_grounded);
        assert!(p.y > 2.0);
        assert!(p.stamina < p.max_stamina);
    }
}
