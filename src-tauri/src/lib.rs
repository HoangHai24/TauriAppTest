use tauri::{
    command, AppHandle, Manager, Runtime, WebviewUrl, WebviewWindowBuilder,
};

/// Mở URL trong một cửa sổ webview nhúng mới
#[command]
async fn open_url_in_webview<R: Runtime>(
    app: AppHandle<R>,
    url: String,
    title: String,
) -> Result<String, String> {
    let label = "content-view";

    // Đóng webview cũ nếu tồn tại
    if let Some(existing) = app.get_webview_window(label) {
        let _ = existing.close();
        // Chờ 1 chút để webview cũ đóng hoàn toàn
        std::thread::sleep(std::time::Duration::from_millis(100));
    }

    let webview_url = WebviewUrl::External(url.parse().map_err(|e| format!("URL không hợp lệ: {}", e))?);

    WebviewWindowBuilder::new(&app, label, webview_url)
        .title(&title)
        .inner_size(1200.0, 800.0)
        .resizable(true)
        .build()
        .map_err(|e| format!("Không thể mở webview: {}", e))?;

    Ok(format!("Đã mở: {}", url))
}

/// Lấy thông tin hệ điều hành hiện tại
#[command]
fn get_platform_info() -> serde_json::Value {
    serde_json::json!({
        "os": std::env::consts::OS,
        "arch": std::env::consts::ARCH,
        "family": std::env::consts::FAMILY,
    })
}

/// Kiểm tra URL có hợp lệ không
#[command]
fn validate_url(url: String) -> Result<String, String> {
    let parsed = url.parse::<url::Url>().map_err(|_| "URL không hợp lệ".to_string())?;
    Ok(parsed.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_http::init())
        .setup(|app| {
            #[cfg(debug_assertions)]
            {
                if let Some(window) = app.get_webview_window("main") {
                    window.open_devtools();
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            open_url_in_webview,
            get_platform_info,
            validate_url,
        ])
        .run(tauri::generate_context!())
        .expect("Lỗi khi chạy ứng dụng Tauri");
}
