// Prevents additional console window on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod ffmpeg_ops;
mod project_fs;
mod pty_ops;
mod local_http;
mod media_store;
mod sys_metrics;

fn main() {
    tauri::Builder::default()
        .manage(pty_ops::PtyManager::default())
        .invoke_handler(tauri::generate_handler![
            pty_ops::pty_spawn,
            pty_ops::pty_write,
            pty_ops::pty_resize,
            pty_ops::pty_kill,
            project_fs::create_project_workspace,
            project_fs::open_or_init_project_folder,
            project_fs::pick_project_folder,
            project_fs::save_project_manifest,
            project_fs::load_project_manifest,
            project_fs::list_project_resources,
            project_fs::list_project_tree,
            project_fs::read_text_file,
            project_fs::write_text_file,
            project_fs::save_global_api_providers,
            project_fs::load_global_api_providers,
            project_fs::delete_path,
            project_fs::copy_file_to_dir,
            project_fs::safe_rename_or_merge_dir,
            project_fs::is_directory_path,
            project_fs::extract_pdf_text,
            project_fs::open_project_folder,
            pty_ops::open_system_terminal,
            pty_ops::run_terminal_command,
            ffmpeg_ops::check_ffmpeg_status,
            ffmpeg_ops::probe_media_file,
            ffmpeg_ops::install_builtin_ffmpeg,
            ffmpeg_ops::run_ffmpeg_script,
            ffmpeg_ops::extract_last_frame,
            sys_metrics::get_system_metrics,
            local_http::local_http_request,
            local_http::check_local_port,
            media_store::save_data_url_asset,
            media_store::read_media_as_data_url
        ])
        .run(tauri::generate_context!())
        .expect("error while running AI Film Studio Pro");
}
