#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use base64::{engine::general_purpose::STANDARD, Engine};
use std::io::Write;
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

#[tauri::command]
fn open_app_update(app: tauri::AppHandle) -> Result<bool, String> {
    app.opener()
        .open_url(
            "https://github.com/dengmumin/dhs-app/releases/latest/download/DHS-Windows-Setup.exe",
            None::<&str>,
        )
        .map(|_| true)
        .map_err(|error| error.to_string())
}

#[tauri::command]
async fn save_weekly_workbook(
    app: tauri::AppHandle,
    name: String,
    content: String,
) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let bytes = STANDARD.decode(content).map_err(|error| error.to_string())?;
        let destination = app
            .dialog()
            .file()
            .set_file_name(name)
            .add_filter("Excel", &["xlsx"])
            .blocking_save_file();
        let Some(destination) = destination else {
            return Ok(false);
        };
        let path = destination.into_path().map_err(|error| error.to_string())?;
        let folder = path.parent().ok_or("A save folder is required")?;
        let mut file = tempfile::NamedTempFile::new_in(folder).map_err(|error| error.to_string())?;
        file.write_all(&bytes).map_err(|error| error.to_string())?;
        file.as_file().sync_all().map_err(|error| error.to_string())?;
        file.persist(path).map_err(|error| error.to_string())?;
        Ok(true)
    })
    .await
    .map_err(|error| error.to_string())?
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![save_weekly_workbook, open_app_update])
        .run(tauri::generate_context!())
        .expect("failed to start DHS");
}
