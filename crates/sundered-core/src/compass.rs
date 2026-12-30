use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CompassRibbonState {
    pub heading_deg: f32,
    pub cardinal: String,
    pub heading_label: String,
    pub has_objective: bool,
    pub objective_offset_deg: f32,
    pub objective_dist_meters: i32,
    pub objective_dist_label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ContextVerb {
    pub verb: String,
    pub active: bool,
    pub tone: String,
    pub icon: String,
}

const CARDINALS: [&str; 8] = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

pub fn normalize_deg(deg: f32) -> f32 {
    let mut d = deg % 360.0;
    if d < 0.0 {
        d += 360.0;
    }
    d
}

pub fn shortest_angle_diff_deg(target_deg: f32, heading_deg: f32) -> f32 {
    let mut diff = normalize_deg(target_deg) - normalize_deg(heading_deg);
    if diff > 180.0 {
        diff -= 360.0;
    } else if diff < -180.0 {
        diff += 360.0;
    }
    diff
}

pub fn compute_compass_ribbon(
    heading_deg: f32,
    player_x: f32,
    player_z: f32,
    objective: Option<(f32, f32)>,
) -> CompassRibbonState {
    let norm = normalize_deg(heading_deg);
    let idx = (((norm + 22.5) / 45.0).floor() as usize) % 8;
    let cardinal = CARDINALS[idx].to_string();
    let rounded = (norm.round() as i32) % 360;
    let heading_label = format!("{} · {}°", cardinal, rounded);

    if let Some((ox, oz)) = objective {
        let dx = ox - player_x;
        let dz = oz - player_z;
        let dist = (dx * dx + dz * dz).sqrt();
        // World north is -Z, east is +X
        let obj_bearing = normalize_deg(dx.atan2(-dz).to_degrees());
        let offset = shortest_angle_diff_deg(obj_bearing, norm);
        let dist_m = dist.round() as i32;
        CompassRibbonState {
            heading_deg: norm,
            cardinal,
            heading_label,
            has_objective: true,
            objective_offset_deg: offset,
            objective_dist_meters: dist_m,
            objective_dist_label: format!("{}m", dist_m),
        }
    } else {
        CompassRibbonState {
            heading_deg: norm,
            cardinal,
            heading_label,
            has_objective: false,
            objective_offset_deg: 0.0,
            objective_dist_meters: 0,
            objective_dist_label: String::new(),
        }
    }
}

pub fn resolve_contextual_verb(label: &str) -> ContextVerb {
    let raw = label.trim();
    if raw.is_empty() {
        return ContextVerb {
            verb: "USE".into(),
            active: false,
            tone: "idle".into(),
            icon: "use".into(),
        };
    }

    let first_word = raw
        .split_whitespace()
        .next()
        .unwrap_or("")
        .to_ascii_lowercase();

    match first_word.as_str() {
        "talk" | "speak" | "trade" | "greet" | "ask" | "chat" | "hail" => ContextVerb {
            verb: "TALK".into(),
            active: true,
            tone: "talk".into(),
            icon: "talk".into(),
        },
        "pick" | "take" | "gather" | "collect" | "harvest" | "pluck" | "salvage" | "recover"
        | "grab" | "find" | "scoop" => ContextVerb {
            verb: "PICK".into(),
            active: true,
            tone: "pick".into(),
            icon: "pick".into(),
        },
        "repair" | "patch" | "seal" | "bolt" | "fix" | "hammer" | "bleed" | "tune" | "mend"
        | "stabilize" => ContextVerb {
            verb: "REPAIR".into(),
            active: true,
            tone: "repair".into(),
            icon: "repair".into(),
        },
        "read" | "transcribe" | "sketch" | "inspect" | "examine" | "record" | "log" | "survey" => {
            ContextVerb {
                verb: "READ".into(),
                active: true,
                tone: "read".into(),
                icon: "read".into(),
            }
        }
        "board" | "ride" | "descend" | "ascend" | "dive" | "climb" | "sail" | "enter" | "exit" => {
            ContextVerb {
                verb: "BOARD".into(),
                active: true,
                tone: "action".into(),
                icon: "board".into(),
            }
        }
        _ => ContextVerb {
            verb: "USE".into(),
            active: true,
            tone: "action".into(),
            icon: "use".into(),
        },
    }
}

pub fn strip_mobile_key_hints(text: &str) -> String {
    if text.is_empty() {
        return String::new();
    }
    let mut out = text.to_string();
    for (pat, rep) in [
        (" (Press E to disembark)", ""),
        (" (Press L for lamp)", ""),
        ("Press E or ", ""),
        ("press e or ", ""),
        ("Press E", "Tap"),
        ("press e", "Tap"),
        ("L / LAMP", "LAMP"),
        ("SPACE TO LAND", "TAP JUMP TO LAND"),
    ] {
        out = out.replace(pat, rep);
    }
    out.trim().to_string()
}

pub fn hero_ability_short_label(avatar_id: &str) -> &'static str {
    match avatar_id {
        "scout" => "DASH",
        "tinker" => "COIL",
        "mariner" => "SURGE",
        "naturalist" => "SNARE",
        _ => "SKILL",
    }
}
