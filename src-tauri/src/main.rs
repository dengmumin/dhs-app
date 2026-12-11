#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use base64::{engine::general_purpose::STANDARD, Engine};
use std::io::Write;
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

#[cfg(windows)]
#[tauri::command]
async fn copy_weekly_workbook(name: String, content: String) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || {
        use clipboard_win::{formats::FileList, Clipboard, Setter};

        let filename = std::path::Path::new(&name);
        if filename.file_name().and_then(|part| part.to_str()) != Some(name.as_str())
            || filename.extension().and_then(|part| part.to_str()) != Some("xlsx")
        {
            return Err(String::from("Invalid workbook filename"));
        }
        let bytes = STANDARD.decode(content).map_err(|error| error.to_string())?;
        let folder = tempfile::Builder::new()
            .prefix("dhs-workbook-")
            .tempdir()
            .map_err(|error| error.to_string())?;
        let path = folder.path().join(filename);
        std::fs::write(&path, bytes).map_err(|error| error.to_string())?;
        let clipboard_path = path.to_str().ok_or("Workbook path is not valid Unicode")?;
        let _clipboard = Clipboard::new_attempts(10).map_err(|error| error.to_string())?;
        FileList.write_clipboard(&[clipboard_path])
            .map_err(|error| error.to_string())?;
        // The receiving app reads the attachment after the clipboard operation returns.
        let _ = folder.keep();
        Ok(true)
    })
    .await
    .map_err(|error| error.to_string())?
}

#[cfg(not(windows))]
#[tauri::command]
fn copy_weekly_workbook() -> Result<bool, String> {
    Err(String::from("Copying files as attachments is available on Windows"))
}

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
        .invoke_handler(tauri::generate_handler![
            save_weekly_workbook,
            copy_weekly_workbook,
            open_app_update
        ])
        .run(tauri::generate_context!())
        .expect("failed to start DHS");
}
