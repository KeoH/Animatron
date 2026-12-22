use animatron_io::ProjectManifest;

#[cfg(target_os = "linux")]
const APP_ID: &str = "dev.animatron.editor";
#[cfg(target_os = "linux")]
const APP_ICON_PNG: &[u8] = include_bytes!("../icons/icon.png");

#[cfg(target_os = "linux")]
fn resolve_xdg_data_home_from(
    xdg: Option<&str>,
    home: Option<&std::ffi::OsStr>,
) -> Option<std::path::PathBuf> {
    if let Some(xdg) = xdg {
        let trimmed = xdg.trim();
        if !trimmed.is_empty() {
            return Some(std::path::PathBuf::from(trimmed));
        }
    }
    home.map(|h| std::path::PathBuf::from(h).join(".local").join("share"))
}

#[cfg(target_os = "linux")]
fn resolve_xdg_data_home() -> Option<std::path::PathBuf> {
    let xdg = std::env::var("XDG_DATA_HOME").ok();
    let home = std::env::var_os("HOME");
    resolve_xdg_data_home_from(xdg.as_deref(), home.as_deref())
}

#[cfg(target_os = "linux")]
fn resolve_exe_path_from(
    appimage: Option<std::ffi::OsString>,
    current_exe: Option<std::path::PathBuf>,
) -> Option<std::path::PathBuf> {
    appimage.map(std::path::PathBuf::from).or(current_exe)
}

#[cfg(target_os = "linux")]
fn install_linux_desktop_entry_in(
    data_home: &std::path::Path,
    exe_path: &std::path::Path,
) -> std::io::Result<()> {
    let icon_dir = data_home
        .join("icons")
        .join("hicolor")
        .join("512x512")
        .join("apps");
    let apps_dir = data_home.join("applications");

    std::fs::create_dir_all(&icon_dir)?;
    std::fs::create_dir_all(&apps_dir)?;

    let icon_path = icon_dir.join(format!("{APP_ID}.png"));
    let should_write_icon = match std::fs::read(&icon_path) {
        Ok(existing) => existing != APP_ICON_PNG,
        Err(_) => true,
    };
    if should_write_icon {
        std::fs::write(&icon_path, APP_ICON_PNG)?;
    }

    let exe_escaped = exe_path.to_string_lossy().replace('"', "\\\"");
    let icon_str = icon_path.to_string_lossy();
    let desktop_content = format!(
        "[Desktop Entry]\n\
         Type=Application\n\
         Name=Animatron\n\
         Comment=2D Skeletal Animation Editor\n\
         Exec=\"{exe_escaped}\"\n\
         Icon={icon_str}\n\
         Terminal=false\n\
         Categories=Graphics;2DGraphics;\n\
         StartupWMClass={APP_ID}\n"
    );

    let desktop_path = apps_dir.join(format!("{APP_ID}.desktop"));
    let should_write_desktop = match std::fs::read_to_string(&desktop_path) {
        Ok(existing) => existing != desktop_content,
        Err(_) => true,
    };
    if should_write_desktop {
        std::fs::write(&desktop_path, desktop_content)?;
    }

    Ok(())
}

#[cfg(target_os = "linux")]
fn ensure_linux_desktop_entry_with(
    system_apps: &std::path::Path,
    data_home: Option<std::path::PathBuf>,
    exe_path: Option<std::path::PathBuf>,
) {
    if system_apps.join(format!("{APP_ID}.desktop")).exists()
        || system_apps.join("Animatron.desktop").exists()
    {
        return;
    }

    let Some(data_home) = data_home else {
        return;
    };
    let Some(exe_path) = exe_path else {
        return;
    };

    let _ = install_linux_desktop_entry_in(&data_home, &exe_path);
}

/// Ensures GNOME/Wayland can resolve Animatron's dock icon when launched via `tauri dev`
/// or a portable binary/AppImage without a system-wide `/usr/share/applications/` entry.
#[cfg(target_os = "linux")]
fn ensure_linux_desktop_entry() {
    let system_apps = std::path::Path::new("/usr/share/applications");
    let data_home = resolve_xdg_data_home();
    let exe_path = resolve_exe_path_from(
        std::env::var_os("APPIMAGE"),
        std::env::current_exe().ok(),
    );
    ensure_linux_desktop_entry_with(system_apps, data_home, exe_path);
}

#[tauri::command]
fn host_info() -> Result<String, String> {
    let manifest = ProjectManifest::new("Animatron M0 Sandbox");
    manifest.to_canonical_json().map_err(|e| e.to_string())
}

#[tauri::command]
fn read_project_file(path: String) -> Result<String, String> {
    std::fs::read_to_string(&path)
        .map_err(|err| format!("No se pudo leer el archivo '{}': {}", path, err))
}

#[tauri::command]
fn write_project_file(path: String, content: String) -> Result<(), String> {
    std::fs::write(&path, content)
        .map_err(|err| format!("No se pudo guardar el archivo '{}': {}", path, err))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[cfg(target_os = "linux")]
    ensure_linux_desktop_entry();

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            host_info,
            read_project_file,
            write_project_file
        ])
        .setup(|app| {
            #[cfg(target_os = "linux")]
            {
                use tauri::Manager;
                if let (Some(window), Some(icon)) = (
                    app.get_webview_window("main"),
                    app.default_window_icon().cloned(),
                ) {
                    let _ = window.set_icon(icon);
                }
            }
            let _ = app;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Animatron Tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU64, Ordering};
    use std::time::{SystemTime, UNIX_EPOCH};

    static TEMP_COUNTER: AtomicU64 = AtomicU64::new(0);

    #[cfg(target_os = "linux")]
    fn temp_test_dir(name: &str) -> std::path::PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let seq = TEMP_COUNTER.fetch_add(1, Ordering::Relaxed);
        let pid = std::process::id();
        std::env::temp_dir().join(format!("animatron_dir_{name}_{pid}_{nanos}_{seq}"))
    }

    #[test]
    fn host_info_returns_canonical_manifest_json() {
        let json = host_info().expect("host_info should succeed");
        let parsed: serde_json::Value = serde_json::from_str(&json).expect("valid JSON");
        assert_eq!(parsed["name"], "Animatron M0 Sandbox");
        assert!(parsed["schemaVersion"].is_string());
    }

    fn temp_test_path(name: &str) -> String {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let seq = TEMP_COUNTER.fetch_add(1, Ordering::Relaxed);
        let pid = std::process::id();
        std::env::temp_dir()
            .join(format!("animatron_test_{name}_{pid}_{nanos}_{seq}.animproj"))
            .to_string_lossy()
            .into_owned()
    }

    #[test]
    fn writes_and_reads_project_file_round_trip() {
        let path = temp_test_path("round_trip");
        let payload = r#"{"format":"animatron-project","version":1}"#.to_string();

        write_project_file(path.clone(), payload.clone()).expect("write should succeed");
        let loaded = read_project_file(path.clone()).expect("read should succeed");
        assert_eq!(loaded, payload);

        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn overwrites_project_file_with_utf8() {
        let path = temp_test_path("utf8");
        let payload = r#"{"name":"Héroe_Animación","note":"áéíóú 🎮"}"#.to_string();

        write_project_file(path.clone(), payload.clone()).expect("write should succeed");
        assert_eq!(read_project_file(path.clone()).unwrap(), payload);

        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn project_file_errors_on_missing_paths() {
        let missing_file = temp_test_path("missing");
        let err = read_project_file(missing_file.clone()).expect_err("missing read should fail");
        assert!(err.contains("No se pudo leer el archivo"));
        assert!(err.contains(&missing_file));

        let missing_dir = std::path::PathBuf::from(temp_test_path("no_parent"));
        let bad_target = missing_dir
            .join("project.animproj")
            .to_string_lossy()
            .into_owned();
        let werr =
            write_project_file(bad_target.clone(), "{}".to_string()).expect_err("write should fail");
        assert!(werr.contains("No se pudo guardar el archivo"));
        assert!(werr.contains(&bad_target));
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn resolves_xdg_data_home_from_env_values() {
        use std::ffi::OsStr;
        use std::path::PathBuf;

        assert_eq!(
            resolve_xdg_data_home_from(Some("/custom/data"), Some(OsStr::new("/home/u"))),
            Some(PathBuf::from("/custom/data"))
        );
        assert_eq!(
            resolve_xdg_data_home_from(Some("  /trimmed/data  "), Some(OsStr::new("/home/u"))),
            Some(PathBuf::from("/trimmed/data"))
        );
        assert_eq!(
            resolve_xdg_data_home_from(Some("   "), Some(OsStr::new("/home/u"))),
            Some(PathBuf::from("/home/u/.local/share"))
        );
        assert_eq!(
            resolve_xdg_data_home_from(None, Some(OsStr::new("/home/u"))),
            Some(PathBuf::from("/home/u/.local/share"))
        );
        assert_eq!(resolve_xdg_data_home_from(Some(""), None), None);
        assert_eq!(resolve_xdg_data_home_from(None, None), None);

        // Smoke call to ensure the live env wrapper runs cleanly
        let _ = resolve_xdg_data_home();
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn resolves_exe_path_preferring_appimage() {
        use std::ffi::OsString;
        use std::path::PathBuf;

        assert_eq!(
            resolve_exe_path_from(
                Some(OsString::from("/opt/Animatron.AppImage")),
                Some(PathBuf::from("/tmp/bin/animatron"))
            ),
            Some(PathBuf::from("/opt/Animatron.AppImage"))
        );
        assert_eq!(
            resolve_exe_path_from(None, Some(PathBuf::from("/tmp/bin/animatron"))),
            Some(PathBuf::from("/tmp/bin/animatron"))
        );
        assert_eq!(resolve_exe_path_from(None, None), None);
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn installs_linux_desktop_entry_and_icon_with_matching_app_id() {
        let root = temp_test_dir("xdg_install");
        let fake_exe = root.join("animatron");

        install_linux_desktop_entry_in(&root, &fake_exe).expect("install should succeed");

        let icon_path = root
            .join("icons")
            .join("hicolor")
            .join("512x512")
            .join("apps")
            .join(format!("{APP_ID}.png"));
        let desktop_path = root.join("applications").join(format!("{APP_ID}.desktop"));

        assert!(icon_path.exists());
        assert_eq!(std::fs::read(&icon_path).unwrap(), APP_ICON_PNG);
        let desktop = std::fs::read_to_string(&desktop_path).expect("desktop file should exist");
        assert!(desktop.contains("Name=Animatron"));
        assert!(desktop.contains(&format!("StartupWMClass={APP_ID}")));
        assert!(desktop.contains(&icon_path.to_string_lossy().into_owned()));

        // Second run with identical contents is idempotent
        install_linux_desktop_entry_in(&root, &fake_exe)
            .expect("idempotent reinstall should succeed");
        assert_eq!(std::fs::read(&icon_path).unwrap(), APP_ICON_PNG);
        assert_eq!(std::fs::read_to_string(&desktop_path).unwrap(), desktop);

        // Overwrites stale icon and desktop entry when contents differ
        std::fs::write(&icon_path, b"stale-icon").unwrap();
        std::fs::write(&desktop_path, "stale-desktop").unwrap();
        let quoted_exe = root.join("my\"animatron");
        install_linux_desktop_entry_in(&root, &quoted_exe).expect("overwrite should succeed");
        assert_eq!(std::fs::read(&icon_path).unwrap(), APP_ICON_PNG);
        let updated = std::fs::read_to_string(&desktop_path).unwrap();
        assert!(updated.contains(r#"Exec=""#));
        assert!(updated.contains(r#"my\"animatron"#));

        let _ = std::fs::remove_dir_all(&root);
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn install_linux_desktop_entry_propagates_io_errors() {
        let root = temp_test_dir("xdg_errors");
        let blocker_file = root.join("file_not_dir");
        std::fs::create_dir_all(&root).unwrap();
        std::fs::write(&blocker_file, b"not a directory").unwrap();

        assert!(
            install_linux_desktop_entry_in(&blocker_file, std::path::Path::new("/bin/app"))
                .is_err()
        );

        let icon_root = temp_test_dir("xdg_icon_dir");
        let icon_as_dir = icon_root
            .join("icons")
            .join("hicolor")
            .join("512x512")
            .join("apps")
            .join(format!("{APP_ID}.png"));
        std::fs::create_dir_all(&icon_as_dir).unwrap();
        assert!(
            install_linux_desktop_entry_in(&icon_root, std::path::Path::new("/bin/app")).is_err()
        );

        let desk_root = temp_test_dir("xdg_desk_dir");
        let desk_as_dir = desk_root
            .join("applications")
            .join(format!("{APP_ID}.desktop"));
        std::fs::create_dir_all(&desk_as_dir).unwrap();
        assert!(
            install_linux_desktop_entry_in(&desk_root, std::path::Path::new("/bin/app")).is_err()
        );

        let apps_root = temp_test_dir("xdg_apps_file");
        std::fs::create_dir_all(&apps_root).unwrap();
        std::fs::write(apps_root.join("applications"), b"not a dir").unwrap();
        assert!(
            install_linux_desktop_entry_in(&apps_root, std::path::Path::new("/bin/app")).is_err()
        );

        let _ = std::fs::remove_dir_all(&root);
        let _ = std::fs::remove_dir_all(&icon_root);
        let _ = std::fs::remove_dir_all(&desk_root);
        let _ = std::fs::remove_dir_all(&apps_root);
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn ensure_linux_desktop_entry_respects_system_entries_and_missing_inputs() {
        let sys_apps = temp_test_dir("sys_apps");
        let data_home = temp_test_dir("ensure_data");
        std::fs::create_dir_all(&sys_apps).unwrap();
        let exe = std::path::PathBuf::from("/opt/animatron");
        let desktop_out = data_home
            .join("applications")
            .join(format!("{APP_ID}.desktop"));

        // Skips when {APP_ID}.desktop exists in system_apps
        let sys_id_file = sys_apps.join(format!("{APP_ID}.desktop"));
        std::fs::write(&sys_id_file, "").unwrap();
        ensure_linux_desktop_entry_with(&sys_apps, Some(data_home.clone()), Some(exe.clone()));
        assert!(!desktop_out.exists());
        std::fs::remove_file(&sys_id_file).unwrap();

        // Skips when Animatron.desktop exists in system_apps
        let sys_name_file = sys_apps.join("Animatron.desktop");
        std::fs::write(&sys_name_file, "").unwrap();
        ensure_linux_desktop_entry_with(&sys_apps, Some(data_home.clone()), Some(exe.clone()));
        assert!(!desktop_out.exists());
        std::fs::remove_file(&sys_name_file).unwrap();

        // No-op when data_home is None
        ensure_linux_desktop_entry_with(&sys_apps, None, Some(exe.clone()));
        assert!(!desktop_out.exists());

        // No-op when exe_path is None
        ensure_linux_desktop_entry_with(&sys_apps, Some(data_home.clone()), None);
        assert!(!desktop_out.exists());

        // Installs when no system entry exists and both paths are present
        ensure_linux_desktop_entry_with(&sys_apps, Some(data_home.clone()), Some(exe));
        assert!(desktop_out.exists());

        let _ = std::fs::remove_dir_all(&sys_apps);
        let _ = std::fs::remove_dir_all(&data_home);
    }
}
