#[tauri::command]
fn greet_app() -> &'static str {
    "Hamyon AI Tauri 2.0 Android bridge faol"
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_http::init())
        .invoke_handler(tauri::generate_handler![greet_app])
        .run(tauri::generate_context!())
        .expect("Hamyon AI Tauri 2.0 ilovasini ishga tushirishda xatolik yuz berdi");
}
