use serde::Serialize;
use std::fs;
use sundered_core::state::GameState;
use tauri::Manager;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SystemProfile {
    engine: &'static str,
    version: &'static str,
    os: &'static str,
    arch: &'static str,
    recommended_graphics: &'static str,
}

#[tauri::command]
fn toggle_fullscreen(window: tauri::Window) -> Result<bool, String> {
    let current = window.is_fullscreen().map_err(|e| e.to_string())?;
    let next = !current;
    window.set_fullscreen(next).map_err(|e| e.to_string())?;
    Ok(next)
}

#[tauri::command]
fn get_system_profile() -> SystemProfile {
    SystemProfile {
        engine: "sundered-core (Rust)",
        version: env!("CARGO_PKG_VERSION"),
        os: std::env::consts::OS,
        arch: std::env::consts::ARCH,
        recommended_graphics: "high",
    }
}

/// Validates save JSON natively using `sundered-core::state::GameState` and stores
/// a clean backup file under the OS app-data directory.
#[tauri::command]
fn validate_and_backup_save(app: tauri::AppHandle, save_json: String) -> Result<String, String> {
    let mut state = GameState::new(false);
    state.load_from_json(&save_json)?;
    let normalized = state.export_json();

    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("App data dir unavailable: {}", e))?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let path = dir.join("sundered_compass_backup_v2.json");
    fs::write(&path, &normalized).map_err(|e| e.to_string())?;
    Ok(path.to_string_lossy().into_owned())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            toggle_fullscreen,
            get_system_profile,
            validate_and_backup_save
        ])
        .run(tauri::generate_context!())
        .expect("error while running The Sundered Compass desktop shell");
}
