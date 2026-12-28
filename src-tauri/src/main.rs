// Prevents additional console window on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use portable_pty::{native_pty_system, Child, CommandBuilder, MasterPty, PtySize};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::Mutex;
use std::thread;
use tauri::{AppHandle, Emitter, Manager, State};

#[derive(Debug, Serialize, Deserialize)]
pub struct CommandResult {
    pub success: bool,
    pub exit_code: i32,
    pub stdout: String,
    pub stderr: String,
    pub output_path: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ProjectWorkspaceInfo {
    pub project_name: String,
    pub project_path: String,
    pub project_file: String,
    pub created_folders: Vec<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ProjectTreeNode {
    pub name: String,
    pub path: String,
    pub rel_path: String,
    pub is_dir: bool,
    pub size_bytes: u64,
    pub ext: String,
    pub children: Vec<ProjectTreeNode>,
}

fn build_tree(root: &Path, current: &Path) -> Vec<ProjectTreeNode> {
    let entries = match fs::read_dir(current) {
        Ok(it) => it,
        Err(_) => return Vec::new(),
    };
    let mut dirs = Vec::new();
    let mut files = Vec::new();

    for entry in entries.flatten() {
        let p = entry.path();
        let name = p
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or("")
            .to_string();
        if name.is_empty() || name == ".DS_Store" || name == "node_modules" || name == "target" || name == ".git" {
            continue;
        }
        let rel_path = p
            .strip_prefix(root)
            .map(|r| r.to_string_lossy().replace('\\', "/"))
            .unwrap_or_else(|_| name.clone());
        let is_dir = p.is_dir();
        if is_dir {
            let children = build_tree(root, &p);
            dirs.push(ProjectTreeNode {
                name,
                path: p.to_string_lossy().to_string(),
                rel_path,
                is_dir: true,
                size_bytes: 0,
                ext: String::new(),
                children,
            });
        } else {
            let ext = p
                .extension()
                .and_then(|s| s.to_str())
                .unwrap_or("")
                .to_lowercase();
            let size_bytes = entry.metadata().map(|m| m.len()).unwrap_or(0);
            files.push(ProjectTreeNode {
                name,
                path: p.to_string_lossy().to_string(),
                rel_path,
                is_dir: false,
                size_bytes,
                ext,
                children: Vec::new(),
            });
        }
    }

    dirs.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    files.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    dirs.extend(files);
    dirs
}

/// Recursively lists the entire project folder tree (folders first, sorted alphabetically) for the VS Code-style explorer.
#[tauri::command]
fn list_project_tree(project_path: String) -> Result<Vec<ProjectTreeNode>, String> {
    let root = expand_tilde(&project_path);
    if project_path.trim().is_empty() || !root.exists() {
        return Err(format!("Project folder does not exist: {}", project_path));
    }
    Ok(build_tree(&root, &root))
}

/// Reads a UTF-8 text/script/JSON/Markdown file from disk for the in-app code/text viewer.
#[tauri::command]
fn read_text_file(file_path: String) -> Result<String, String> {
    let path = expand_tilde(&file_path);
    if !path.is_file() {
        return Err(format!("File does not exist: {}", path.display()));
    }
    let meta = fs::metadata(&path).map_err(|e| format!("Failed to stat '{}': {}", path.display(), e))?;
    if meta.len() > 5 * 1024 * 1024 {
        return Err("File exceeds 5 MB inline editor limit. Open externally instead.".to_string());
    }
    fs::read_to_string(&path).map_err(|e| format!("Failed to read '{}': {}", path.display(), e))
}

/// Saves edited UTF-8 text/script/JSON content directly back to disk.
#[tauri::command]
fn write_text_file(file_path: String, content: String) -> Result<String, String> {
    let path = expand_tilde(&file_path);
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Failed to create parent directory: {}", e))?;
        }
    }
    fs::write(&path, content.as_bytes())
        .map_err(|e| format!("Failed to write '{}': {}", path.display(), e))?;
    Ok(path.to_string_lossy().to_string())
}

fn global_api_config_path() -> PathBuf {
    expand_tilde("~/.ai-film-studio-pro/api_providers.json")
}

/// Persists global API provider settings & keys outside WebView localStorage so they survive every app version update.
#[tauri::command]
fn save_global_api_providers(json: String) -> Result<String, String> {
    let path = global_api_config_path();
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create config dir '{}': {}", parent.display(), e))?;
    }
    fs::write(&path, json.as_bytes())
        .map_err(|e| format!("Failed to write global API config '{}': {}", path.display(), e))?;
    Ok(path.to_string_lossy().to_string())
}

/// Loads global API provider settings & keys from ~/.ai-film-studio-pro/api_providers.json.
#[tauri::command]
fn load_global_api_providers() -> Result<Option<String>, String> {
    let path = global_api_config_path();
    if !path.is_file() {
        return Ok(None);
    }
    let content = fs::read_to_string(&path)
        .map_err(|e| format!("Failed to read global API config '{}': {}", path.display(), e))?;
    Ok(Some(content))
}

#[tauri::command]
fn delete_path(target_path: String) -> Result<String, String> {
    let trimmed = target_path.trim();
    if trimmed.is_empty() {
        return Err("Target path is empty.".to_string());
    }
    let path = expand_tilde(trimmed);
    if !path.exists() {
        return Err(format!("Path does not exist: {}", path.display()));
    }
    if path.is_dir() {
        fs::remove_dir_all(&path)
            .map_err(|e| format!("Failed to delete folder '{}': {}", path.display(), e))?;
    } else {
        fs::remove_file(&path)
            .map_err(|e| format!("Failed to delete file '{}': {}", path.display(), e))?;
    }
    Ok(path.to_string_lossy().to_string())
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DiskResourceFile {
    pub name: String,
    pub folder: String,
    pub full_path: String,
    pub size_bytes: u64,
    pub ext: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct PtySpawnInfo {
    pub session_id: String,
    pub shell: String,
    pub cwd: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct PtyOutputPayload {
    pub session_id: String,
    pub data: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct PtyExitPayload {
    pub session_id: String,
}

struct PtySession {
    master: Box<dyn MasterPty + Send>,
    writer: Box<dyn Write + Send>,
    child: Box<dyn Child + Send>,
}

#[derive(Default)]
struct PtyManager {
    sessions: Mutex<HashMap<String, PtySession>>,
}

const PROJECT_FOLDERS: &[&str] = &[
    "01_concept",
    "02_story_storyboard",
    "03_images/characters",
    "03_images/backgrounds",
    "03_images/keyframes",
    "03_images/props",
    "04_audio/voiceover",
    "04_audio/music",
    "04_audio/sfx",
    "05_video_clips/raw_clips",
    "05_video_clips/end_frames",
    "06_storybook_flipbook/storybook_pdf",
    "06_storybook_flipbook/flipbook_pages",
    "07_exports/subtitles",
    "07_exports/renders",
    "08_scripts",
];

fn expand_tilde(raw: &str) -> PathBuf {
    let trimmed = raw.trim();
    if trimmed == "~" || trimmed.starts_with("~/") || trimmed.starts_with("~\\") {
        let home = std::env::var("HOME")
            .or_else(|_| std::env::var("USERPROFILE"))
            .ok();
        if let Some(h) = home {
            if trimmed == "~" {
                return PathBuf::from(h);
            }
            let rest = &trimmed[2..];
            return PathBuf::from(h).join(rest);
        }
    }
    PathBuf::from(trimmed)
}

fn default_shell_program() -> String {
    #[cfg(target_os = "windows")]
    {
        if let Ok(comspec) = std::env::var("COMSPEC") {
            if !comspec.trim().is_empty() {
                return "powershell.exe".to_string();
            }
        }
        return "cmd.exe".to_string();
    }

    #[cfg(not(target_os = "windows"))]
    {
        if let Ok(shell) = std::env::var("SHELL") {
            if !shell.trim().is_empty() && Path::new(&shell).exists() {
                return shell;
            }
        }
        if Path::new("/bin/zsh").exists() {
            "/bin/zsh".to_string()
        } else if Path::new("/bin/bash").exists() {
            "/bin/bash".to_string()
        } else {
            "/bin/sh".to_string()
        }
    }
}

fn resolve_work_dir(work_dir: Option<String>) -> PathBuf {
    match work_dir {
        Some(d) if !d.trim().is_empty() => {
            let expanded = expand_tilde(d.as_str());
            if expanded.exists() && expanded.is_dir() {
                return expanded;
            }
            std::env::var("HOME")
                .or_else(|_| std::env::var("USERPROFILE"))
                .map(PathBuf::from)
                .unwrap_or_else(|_| std::env::temp_dir())
        }
        _ => std::env::var("HOME")
            .or_else(|_| std::env::var("USERPROFILE"))
            .map(PathBuf::from)
            .unwrap_or_else(|_| std::env::current_dir().unwrap_or_else(|_| std::env::temp_dir())),
    }
}

fn slugify_project_name(name: &str) -> String {
    let slug: String = name
        .trim()
        .to_lowercase()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect();
    let trimmed = slug
        .split('-')
        .filter(|s| !s.is_empty())
        .collect::<Vec<_>>()
        .join("-");
    if trimmed.is_empty() {
        "ai-studio-project".to_string()
    } else {
        trimmed
    }
}

/// Spawns a real interactive OS PTY shell session streamed in real time via `pty-output` events.
#[tauri::command]
fn pty_spawn(
    app: AppHandle,
    state: State<'_, PtyManager>,
    session_id: String,
    cols: u16,
    rows: u16,
    work_dir: Option<String>,
    shell: Option<String>,
) -> Result<PtySpawnInfo, String> {
    let pty_system = native_pty_system();
    let size = PtySize {
        rows: rows.max(10),
        cols: cols.max(20),
        pixel_width: 0,
        pixel_height: 0,
    };

    let pair = pty_system
        .openpty(size)
        .map_err(|e| format!("Failed to open PTY: {}", e))?;

    let shell_program = match shell {
        Some(s) if !s.trim().is_empty() => s.trim().to_string(),
        _ => default_shell_program(),
    };

    let cwd = resolve_work_dir(work_dir);

    let mut cmd = CommandBuilder::new(&shell_program);
    cmd.cwd(&cwd);
    cmd.env("TERM", "xterm-256color");
    cmd.env("COLORTERM", "truecolor");

    let child = pair
        .slave
        .spawn_command(cmd)
        .map_err(|e| format!("Failed to spawn shell '{}': {}", shell_program, e))?;

    // Release slave handle immediately so EOF fires cleanly when child exits.
    drop(pair.slave);

    let mut reader = pair
        .master
        .try_clone_reader()
        .map_err(|e| format!("Failed to clone PTY reader: {}", e))?;
    let writer = pair
        .master
        .take_writer()
        .map_err(|e| format!("Failed to take PTY writer: {}", e))?;

    {
        let mut sessions = state
            .sessions
            .lock()
            .map_err(|_| "PTY session mutex poisoned".to_string())?;
        if let Some(mut old) = sessions.remove(&session_id) {
            let _ = old.child.kill();
        }
        sessions.insert(
            session_id.clone(),
            PtySession {
                master: pair.master,
                writer,
                child,
            },
        );
    }

    let emit_session_id = session_id.clone();
    thread::spawn(move || {
        let mut buf = [0u8; 4096];
        loop {
            match reader.read(&mut buf) {
                Ok(0) => break,
                Ok(n) => {
                    let data = String::from_utf8_lossy(&buf[..n]).to_string();
                    let _ = app.emit(
                        "pty-output",
                        PtyOutputPayload {
                            session_id: emit_session_id.clone(),
                            data,
                        },
                    );
                }
                Err(_) => break,
            }
        }
        let _ = app.emit(
            "pty-exit",
            PtyExitPayload {
                session_id: emit_session_id,
            },
        );
    });

    Ok(PtySpawnInfo {
        session_id,
        shell: shell_program,
        cwd: cwd.to_string_lossy().to_string(),
    })
}

/// Writes raw keystrokes/data directly into an active PTY session.
#[tauri::command]
fn pty_write(
    state: State<'_, PtyManager>,
    session_id: String,
    data: String,
) -> Result<(), String> {
    let mut sessions = state
        .sessions
        .lock()
        .map_err(|_| "PTY session mutex poisoned".to_string())?;
    let session = sessions
        .get_mut(&session_id)
        .ok_or_else(|| format!("PTY session '{}' not found", session_id))?;
    session
        .writer
        .write_all(data.as_bytes())
        .map_err(|e| format!("Failed to write to PTY: {}", e))?;
    session
        .writer
        .flush()
        .map_err(|e| format!("Failed to flush PTY: {}", e))?;
    Ok(())
}

/// Resizes an active PTY session to match the xterm.js viewport columns/rows.
#[tauri::command]
fn pty_resize(
    state: State<'_, PtyManager>,
    session_id: String,
    cols: u16,
    rows: u16,
) -> Result<(), String> {
    let sessions = state
        .sessions
        .lock()
        .map_err(|_| "PTY session mutex poisoned".to_string())?;
    if let Some(session) = sessions.get(&session_id) {
        session
            .master
            .resize(PtySize {
                rows: rows.max(2),
                cols: cols.max(10),
                pixel_width: 0,
                pixel_height: 0,
            })
            .map_err(|e| format!("Failed to resize PTY: {}", e))?;
    }
    Ok(())
}

/// Terminates and cleans up a PTY session.
#[tauri::command]
fn pty_kill(state: State<'_, PtyManager>, session_id: String) -> Result<(), String> {
    let mut sessions = state
        .sessions
        .lock()
        .map_err(|_| "PTY session mutex poisoned".to_string())?;
    if let Some(mut session) = sessions.remove(&session_id) {
        let _ = session.child.kill();
    }
    Ok(())
}

/// Creates a new project workspace folder structure on disk and writes initial `project.json`.
#[tauri::command]
fn create_project_workspace(
    base_dir: String,
    project_name: String,
    initial_manifest_json: String,
) -> Result<ProjectWorkspaceInfo, String> {
    let base = expand_tilde(&base_dir);
    if base_dir.trim().is_empty() {
        return Err("Base directory path is empty.".to_string());
    }
    if project_name.trim().is_empty() {
        return Err("Project name is empty.".to_string());
    }

    let slug = slugify_project_name(&project_name);
    let project_root = base.join(&slug);
    fs::create_dir_all(&project_root).map_err(|e| {
        format!(
            "Failed to create project root '{}': {}",
            project_root.display(),
            e
        )
    })?;

    let mut created_folders = Vec::new();
    for rel in PROJECT_FOLDERS {
        let dir = project_root.join(rel);
        fs::create_dir_all(&dir)
            .map_err(|e| format!("Failed to create folder '{}': {}", dir.display(), e))?;
        created_folders.push((*rel).to_string());
    }

    let manifest_path = project_root.join("project.json");
    fs::write(&manifest_path, initial_manifest_json.as_bytes()).map_err(|e| {
        format!(
            "Failed to write project manifest '{}': {}",
            manifest_path.display(),
            e
        )
    })?;

    Ok(ProjectWorkspaceInfo {
        project_name: project_name.trim().to_string(),
        project_path: project_root.to_string_lossy().to_string(),
        project_file: manifest_path.to_string_lossy().to_string(),
        created_folders,
    })
}

/// Saves the updated `project.json` inside an existing project folder on disk.
#[tauri::command]
fn save_project_manifest(project_path: String, manifest_json: String) -> Result<String, String> {
    let root = expand_tilde(&project_path);
    if project_path.trim().is_empty() {
        return Err("Project path is empty.".to_string());
    }
    fs::create_dir_all(&root)
        .map_err(|e| format!("Failed to access project folder '{}': {}", root.display(), e))?;

    let manifest_path = root.join("project.json");
    fs::write(&manifest_path, manifest_json.as_bytes())
        .map_err(|e| format!("Failed to save '{}': {}", manifest_path.display(), e))?;

    Ok(manifest_path.to_string_lossy().to_string())
}

/// Loads `project.json` from an existing project folder on disk.
#[tauri::command]
fn load_project_manifest(project_path: String) -> Result<String, String> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err("Project path is empty.".to_string());
    }
    let path = expand_tilde(trimmed);
    let manifest_path = if path.is_file() {
        path.to_path_buf()
    } else {
        path.join("project.json")
    };
    if !manifest_path.exists() {
        return Err(format!(
            "project.json not found at '{}'",
            manifest_path.display()
        ));
    }
    fs::read_to_string(&manifest_path)
        .map_err(|e| format!("Failed to read '{}': {}", manifest_path.display(), e))
}


#[derive(Debug, Serialize, Deserialize)]
pub struct OpenedProjectInfo {
    pub project_name: String,
    pub project_path: String,
    pub project_file: String,
    pub manifest_json: String,
    pub initialized: bool,
    pub created_folders: Vec<String>,
}

/// Opens an existing project folder (reading `project.json`) OR initializes a new studio project
/// directly inside the dropped/selected folder (creating `01_concept/`–`08_scripts/` + `project.json`).
#[tauri::command]
fn open_or_init_project_folder(
    folder_path: String,
    initial_manifest_json: String,
) -> Result<OpenedProjectInfo, String> {
    let trimmed = folder_path.trim();
    if trimmed.is_empty() {
        return Err("Folder path is empty.".to_string());
    }
    let raw_path = expand_tilde(trimmed);
    if !raw_path.exists() {
        return Err(format!("Path does not exist: {}", raw_path.display()));
    }

    // If a file (e.g. project.json or any media file) was dropped, use its parent folder.
    let project_root = if raw_path.is_file() {
        raw_path
            .parent()
            .ok_or_else(|| "Could not determine parent folder.".to_string())?
            .to_path_buf()
    } else {
        raw_path
    };

    let folder_name = project_root
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("Studio Project")
        .to_string();

    let manifest_path = project_root.join("project.json");
    if manifest_path.is_file() {
        let manifest_json = fs::read_to_string(&manifest_path)
            .map_err(|e| format!("Failed to read '{}': {}", manifest_path.display(), e))?;
        let parsed_name = serde_json::from_str::<serde_json::Value>(&manifest_json)
            .ok()
            .and_then(|v| {
                v.get("projectName")
                    .and_then(|x| x.as_str())
                    .or_else(|| v.get("audience").and_then(|a| a.get("productName")).and_then(|x| x.as_str()))
                    .map(|s| s.to_string())
            })
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(folder_name);

        return Ok(OpenedProjectInfo {
            project_name: parsed_name,
            project_path: project_root.to_string_lossy().to_string(),
            project_file: manifest_path.to_string_lossy().to_string(),
            manifest_json,
            initialized: false,
            created_folders: Vec::new(),
        });
    }

    // Initialize a new project inside this existing folder without overwriting user files.
    let mut created_folders = Vec::new();
    for rel in PROJECT_FOLDERS {
        let dir = project_root.join(rel);
        if !dir.exists() {
            fs::create_dir_all(&dir)
                .map_err(|e| format!("Failed to create folder '{}': {}", dir.display(), e))?;
            created_folders.push((*rel).to_string());
        }
    }

    // Stamp the dropped folder name & path into the initial manifest JSON if valid.
    let final_manifest = match serde_json::from_str::<serde_json::Value>(&initial_manifest_json) {
        Ok(mut val) => {
            if let Some(obj) = val.as_object_mut() {
                obj.insert("projectName".to_string(), serde_json::Value::String(folder_name.clone()));
                obj.insert(
                    "projectPath".to_string(),
                    serde_json::Value::String(project_root.to_string_lossy().to_string()),
                );
            }
            serde_json::to_string_pretty(&val).unwrap_or(initial_manifest_json)
        }
        Err(_) => initial_manifest_json,
    };

    fs::write(&manifest_path, final_manifest.as_bytes())
        .map_err(|e| format!("Failed to write '{}': {}", manifest_path.display(), e))?;

    Ok(OpenedProjectInfo {
        project_name: folder_name,
        project_path: project_root.to_string_lossy().to_string(),
        project_file: manifest_path.to_string_lossy().to_string(),
        manifest_json: final_manifest,
        initialized: true,
        created_folders,
    })
}

/// Opens a native OS folder picker dialog and returns the selected absolute folder path (or None if cancelled).
#[tauri::command]
fn pick_project_folder() -> Result<Option<String>, String> {
    #[cfg(target_os = "macos")]
    {
        let out = Command::new("osascript")
            .args([
                "-e",
                "POSIX path of (choose folder with prompt \"Select or Open Project Folder\")",
            ])
            .output()
            .map_err(|e| format!("Failed to open macOS folder picker: {}", e))?;
        if !out.status.success() {
            return Ok(None); // user cancelled
        }
        let path = String::from_utf8_lossy(&out.stdout).trim().to_string();
        if path.is_empty() {
            return Ok(None);
        }
        return Ok(Some(path.trim_end_matches('/').to_string()));
    }

    #[cfg(target_os = "windows")]
    {
        let script = "Add-Type -AssemblyName System.Windows.Forms; $f = New-Object System.Windows.Forms.FolderBrowserDialog; $f.Description = 'Select or Open Project Folder'; if ($f.ShowDialog() -eq 'OK') { Write-Output $f.SelectedPath }";
        let out = Command::new("powershell")
            .args(["-NoProfile", "-STA", "-Command", script])
            .output()
            .map_err(|e| format!("Failed to open Windows folder picker: {}", e))?;
        if !out.status.success() {
            return Ok(None);
        }
        let path = String::from_utf8_lossy(&out.stdout).trim().to_string();
        if path.is_empty() {
            return Ok(None);
        }
        return Ok(Some(path));
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        let out = Command::new("zenity")
            .args(["--file-selection", "--directory", "--title=Select or Open Project Folder"])
            .output();
        match out {
            Ok(o) if o.status.success() => {
                let path = String::from_utf8_lossy(&o.stdout).trim().to_string();
                return Ok(if path.is_empty() { None } else { Some(path) });
            }
            Ok(_) => return Ok(None),
            Err(_) => {
                let kd = Command::new("kdialog")
                    .args(["--getexistingdirectory", "."])
                    .output()
                    .map_err(|e| format!("No folder picker available (install zenity or kdialog): {}", e))?;
                if !kd.status.success() {
                    return Ok(None);
                }
                let path = String::from_utf8_lossy(&kd.stdout).trim().to_string();
                return Ok(if path.is_empty() { None } else { Some(path) });
            }
        }
    }
}

/// Lists real files stored inside the project's structured subfolders.
#[tauri::command]
fn list_project_resources(project_path: String) -> Result<Vec<DiskResourceFile>, String> {
    let root = expand_tilde(&project_path);
    if !root.exists() {
        return Err(format!("Project folder does not exist: {}", root.display()));
    }

    let mut files = Vec::new();
    for rel in PROJECT_FOLDERS {
        let dir = root.join(rel);
        if !dir.is_dir() {
            continue;
        }
        let entries = match fs::read_dir(&dir) {
            Ok(it) => it,
            Err(_) => continue,
        };
        for entry in entries.flatten() {
            let p = entry.path();
            if !p.is_file() {
                continue;
            }
            let name = p
                .file_name()
                .and_then(|s| s.to_str())
                .unwrap_or("")
                .to_string();
            let ext = p
                .extension()
                .and_then(|s| s.to_str())
                .unwrap_or("")
                .to_lowercase();
            let size_bytes = entry.metadata().map(|m| m.len()).unwrap_or(0);
            files.push(DiskResourceFile {
                name,
                folder: (*rel).to_string(),
                full_path: p.to_string_lossy().to_string(),
                size_bytes,
                ext,
            });
        }
    }

    Ok(files)
}


#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FfmpegStatus {
    pub ffmpeg_found: bool,
    pub ffmpeg_path: Option<String>,
    pub ffmpeg_version: Option<String>,
    pub ffmpeg_source: String, // "bundled" | "managed" | "system" | "missing"
    pub ffprobe_found: bool,
    pub ffprobe_path: Option<String>,
    pub ffprobe_version: Option<String>,
    pub hw_encoders: Vec<String>,
    pub managed_bin_dir: String,
    pub bundled_bin_dir: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MediaProbeInfo {
    pub path: String,
    pub duration_sec: f64,
    pub width: u32,
    pub height: u32,
    pub fps: f64,
    pub video_codec: Option<String>,
    pub audio_codec: Option<String>,
    pub bit_rate: u64,
    pub size_bytes: u64,
    pub format_name: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct FfmpegInstallProgress {
    pub stage: String,
    pub percent: u8,
    pub message: String,
}

fn binary_file_name(name: &str) -> String {
    #[cfg(target_os = "windows")]
    {
        format!("{}.exe", name)
    }
    #[cfg(not(target_os = "windows"))]
    {
        name.to_string()
    }
}

fn managed_ffmpeg_dir() -> PathBuf {
    let home = std::env::var("HOME")
        .or_else(|_| std::env::var("USERPROFILE"))
        .map(PathBuf::from)
        .unwrap_or_else(|_| std::env::temp_dir());
    home.join(".ai-film-studio").join("bin")
}

fn bundled_ffmpeg_dir(app: &AppHandle) -> PathBuf {
    if let Ok(res_dir) = app.path().resource_dir() {
        let candidate = res_dir.join("binaries");
        if candidate.exists() {
            return candidate;
        }
        return res_dir.join("binaries");
    }
    std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.join("binaries")))
        .unwrap_or_else(|| PathBuf::from("binaries"))
}

fn find_in_path(bin_name: &str) -> Option<PathBuf> {
    if let Some(paths) = std::env::var_os("PATH") {
        for dir in std::env::split_paths(&paths) {
            let candidate = dir.join(bin_name);
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }
    // Common OS install directories (GUI apps on macOS often omit Homebrew PATH)
    #[cfg(target_os = "macos")]
    let extra_dirs: &[&str] = &["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin"];
    #[cfg(all(unix, not(target_os = "macos")))]
    let extra_dirs: &[&str] = &["/usr/local/bin", "/usr/bin", "/snap/bin"];
    #[cfg(target_os = "windows")]
    let extra_dirs: &[&str] = &[
        "C:\\ffmpeg\\bin",
        "C:\\Program Files\\ffmpeg\\bin",
        "C:\\ProgramData\\chocolatey\\bin",
    ];

    for dir in extra_dirs {
        let candidate = Path::new(dir).join(bin_name);
        if candidate.is_file() {
            return Some(candidate);
        }
    }
    None
}

/// Resolves `ffmpeg` or `ffprobe` in priority order: Bundled -> App-Managed -> System PATH.
fn resolve_media_binary(app: &AppHandle, name: &str) -> Option<(PathBuf, String)> {
    let bin = binary_file_name(name);

    // 1. Bundled inside Tauri app resources or beside executable
    if let Ok(res_dir) = app.path().resource_dir() {
        for cand in [res_dir.join("binaries").join(&bin), res_dir.join(&bin)] {
            if cand.is_file() {
                return Some((cand, "bundled".to_string()));
            }
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(exe_dir) = exe.parent() {
            for cand in [exe_dir.join("binaries").join(&bin), exe_dir.join(&bin)] {
                if cand.is_file() {
                    return Some((cand, "bundled".to_string()));
                }
            }
        }
    }

    // 2. App-managed directory (~/.ai-film-studio/bin)
    let managed = managed_ffmpeg_dir().join(&bin);
    if managed.is_file() {
        return Some((managed, "managed".to_string()));
    }

    // 3. System PATH + standard OS directories
    if let Some(sys_path) = find_in_path(&bin) {
        return Some((sys_path, "system".to_string()));
    }

    None
}

fn get_binary_version(path: &Path) -> Option<String> {
    let out = Command::new(path).arg("-version").output().ok()?;
    if !out.status.success() {
        return None;
    }
    let text = String::from_utf8_lossy(&out.stdout);
    text.lines().next().map(|s| s.trim().to_string())
}

fn detect_hw_encoders(ffmpeg_path: &Path) -> Vec<String> {
    let mut found = Vec::new();
    let out = match Command::new(ffmpeg_path)
        .args(["-hide_banner", "-encoders"])
        .output()
    {
        Ok(o) if o.status.success() => o,
        _ => return found,
    };
    let text = String::from_utf8_lossy(&out.stdout);
    for enc in [
        "h264_videotoolbox",
        "hevc_videotoolbox",
        "h264_nvenc",
        "hevc_nvenc",
        "h264_qsv",
        "h264_vaapi",
        "libx264",
        "libx265",
        "prores_ks",
    ] {
        if text.contains(enc) {
            found.push(enc.to_string());
        }
    }
    found
}

fn build_ffmpeg_status(app: &AppHandle) -> FfmpegStatus {
    let ffmpeg_res = resolve_media_binary(app, "ffmpeg");
    let ffprobe_res = resolve_media_binary(app, "ffprobe");

    let (ffmpeg_found, ffmpeg_path, ffmpeg_version, ffmpeg_source, hw_encoders) = match ffmpeg_res {
        Some((p, src)) => {
            let ver = get_binary_version(&p);
            let hw = detect_hw_encoders(&p);
            (true, Some(p.to_string_lossy().to_string()), ver, src, hw)
        }
        None => (false, None, None, "missing".to_string(), Vec::new()),
    };

    let (ffprobe_found, ffprobe_path, ffprobe_version) = match ffprobe_res {
        Some((p, _)) => {
            let ver = get_binary_version(&p);
            (true, Some(p.to_string_lossy().to_string()), ver)
        }
        None => (false, None, None),
    };

    FfmpegStatus {
        ffmpeg_found,
        ffmpeg_path,
        ffmpeg_version,
        ffmpeg_source,
        ffprobe_found,
        ffprobe_path,
        ffprobe_version,
        hw_encoders,
        managed_bin_dir: managed_ffmpeg_dir().to_string_lossy().to_string(),
        bundled_bin_dir: bundled_ffmpeg_dir(app).to_string_lossy().to_string(),
    }
}

/// Inspects bundled, app-managed, and system FFmpeg/FFprobe availability and hardware encoders.
#[tauri::command]
fn check_ffmpeg_status(app: AppHandle) -> Result<FfmpegStatus, String> {
    Ok(build_ffmpeg_status(&app))
}

/// Probes a video/audio/image file using resolved `ffprobe` and returns structured metadata.
#[tauri::command]
fn probe_media_file(app: AppHandle, file_path: String) -> Result<MediaProbeInfo, String> {
    let path = expand_tilde(&file_path);
    if !path.is_file() {
        return Err(format!("Media file not found: {}", path.display()));
    }
    let (ffprobe_path, _) = resolve_media_binary(&app, "ffprobe")
        .ok_or_else(|| "FFprobe is not available. Install built-in FFmpeg from the FFmpeg Status panel.".to_string())?;

    let out = Command::new(&ffprobe_path)
        .args([
            "-v", "quiet",
            "-print_format", "json",
            "-show_format",
            "-show_streams",
            path.to_string_lossy().as_ref(),
        ])
        .output()
        .map_err(|e| format!("Failed to invoke ffprobe: {}", e))?;

    if !out.status.success() {
        return Err(format!(
            "ffprobe failed: {}",
            String::from_utf8_lossy(&out.stderr).trim()
        ));
    }

    let val: serde_json::Value = serde_json::from_slice(&out.stdout)
        .map_err(|e| format!("Failed to parse ffprobe JSON: {}", e))?;

    let format = &val["format"];
    let duration_sec = format["duration"]
        .as_str()
        .and_then(|s| s.parse::<f64>().ok())
        .unwrap_or(0.0);
    let bit_rate = format["bit_rate"]
        .as_str()
        .and_then(|s| s.parse::<u64>().ok())
        .unwrap_or(0);
    let size_bytes = format["size"]
        .as_str()
        .and_then(|s| s.parse::<u64>().ok())
        .unwrap_or_else(|| fs::metadata(&path).map(|m| m.len()).unwrap_or(0));
    let format_name = format["format_name"].as_str().unwrap_or("unknown").to_string();

    let mut width = 0u32;
    let mut height = 0u32;
    let mut fps = 0.0f64;
    let mut video_codec = None;
    let mut audio_codec = None;

    if let Some(streams) = val["streams"].as_array() {
        for s in streams {
            match s["codec_type"].as_str() {
                Some("video") if video_codec.is_none() => {
                    video_codec = s["codec_name"].as_str().map(|x| x.to_string());
                    width = s["width"].as_u64().unwrap_or(0) as u32;
                    height = s["height"].as_u64().unwrap_or(0) as u32;
                    if let Some(r_str) = s["r_frame_rate"].as_str() {
                        let parts: Vec<&str> = r_str.split('/').collect();
                        if parts.len() == 2 {
                            let num = parts[0].parse::<f64>().unwrap_or(0.0);
                            let den = parts[1].parse::<f64>().unwrap_or(1.0);
                            if den > 0.0 {
                                fps = (num / den * 100.0).round() / 100.0;
                            }
                        }
                    }
                }
                Some("audio") if audio_codec.is_none() => {
                    audio_codec = s["codec_name"].as_str().map(|x| x.to_string());
                }
                _ => {}
            }
        }
    }

    Ok(MediaProbeInfo {
        path: path.to_string_lossy().to_string(),
        duration_sec,
        width,
        height,
        fps,
        video_codec,
        audio_codec,
        bit_rate,
        size_bytes,
        format_name,
    })
}

fn emit_ff_progress(app: &AppHandle, stage: &str, percent: u8, message: &str) {
    let _ = app.emit(
        "ffmpeg-install-progress",
        FfmpegInstallProgress {
            stage: stage.to_string(),
            percent,
            message: message.to_string(),
        },
    );
}

/// Downloads and installs static FFmpeg + FFprobe asynchronously so the UI never freezes.
/// Uses timeouts, retries, quarantine removal on macOS, and automatic Homebrew fallback if direct download fails.
#[tauri::command]
async fn install_builtin_ffmpeg(app: AppHandle) -> Result<FfmpegStatus, String> {
    let app_for_task = app.clone();
    tauri::async_runtime::spawn_blocking(move || -> Result<FfmpegStatus, String> {
        let bin_dir = managed_ffmpeg_dir();
        fs::create_dir_all(&bin_dir)
            .map_err(|e| format!("Failed to create managed bin directory '{}': {}", bin_dir.display(), e))?;

        emit_ff_progress(&app_for_task, "prepare", 10, "Preparing built-in FFmpeg installation folder...");

        #[cfg(target_os = "macos")]
        {
            emit_ff_progress(&app_for_task, "download", 30, "Downloading static macOS FFmpeg & FFprobe (GitHub Releases)...");
            let script = format!(
                r#"set -e
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
ARCH=$(uname -m)
if [ "$ARCH" = "arm64" ]; then
  TAR_URL="https://github.com/vanloctech/ffmpeg-macos/releases/latest/download/ffmpeg-macos-arm64.tar.gz"
  GH_FF="https://github.com/descriptinc/ffmpeg-ffprobe-static/releases/download/b6.1.2-rc.1/ffmpeg-darwin-arm64"
  GH_FP="https://github.com/descriptinc/ffmpeg-ffprobe-static/releases/download/b6.1.2-rc.1/ffprobe-darwin-arm64"
else
  TAR_URL="https://github.com/vanloctech/ffmpeg-macos/releases/latest/download/ffmpeg-macos-x64.tar.gz"
  GH_FF="https://github.com/descriptinc/ffmpeg-ffprobe-static/releases/download/b6.1.2-rc.1/ffmpeg-darwin-x64"
  GH_FP="https://github.com/descriptinc/ffmpeg-ffprobe-static/releases/download/b6.1.2-rc.1/ffprobe-darwin-x64"
fi

# Source 1: vanloctech/ffmpeg-macos static archive (includes x264, x265, libass, freetype, harfbuzz)
if curl -fsSL --connect-timeout 15 --max-time 180 --retry 2 "$TAR_URL" -o "$TMP/ffmpeg.tar.gz"; then
  tar -xzf "$TMP/ffmpeg.tar.gz" -C "$TMP"
  FF_BIN=$(find "$TMP" -type f -name ffmpeg | head -n 1)
  FP_BIN=$(find "$TMP" -type f -name ffprobe | head -n 1)
  if [ -n "$FF_BIN" ]; then cp -f "$FF_BIN" '{dir}/ffmpeg'; fi
  if [ -n "$FP_BIN" ]; then cp -f "$FP_BIN" '{dir}/ffprobe'; fi
fi

# Source 2 fallback: descriptinc/ffmpeg-ffprobe-static direct static binaries
if [ ! -s '{dir}/ffmpeg' ] || [ ! -s '{dir}/ffprobe' ]; then
  curl -fsSL --connect-timeout 15 --max-time 180 --retry 2 "$GH_FF" -o '{dir}/ffmpeg'
  curl -fsSL --connect-timeout 15 --max-time 180 --retry 2 "$GH_FP" -o '{dir}/ffprobe'
fi

chmod +x '{dir}/ffmpeg' '{dir}/ffprobe'
xattr -d com.apple.quarantine '{dir}/ffmpeg' 2>/dev/null || true
xattr -d com.apple.quarantine '{dir}/ffprobe' 2>/dev/null || true"#,
                dir = bin_dir.display()
            );
            let out = Command::new("bash")
                .args(["-c", &script])
                .output()
                .map_err(|e| format!("Failed to run installer script: {}", e))?;

            if !out.status.success() {
                let dl_err = String::from_utf8_lossy(&out.stderr).trim().to_string();
                // Automatic Homebrew fallback if brew is installed
                let brew_bin = if Path::new("/opt/homebrew/bin/brew").is_file() {
                    Some("/opt/homebrew/bin/brew")
                } else if Path::new("/usr/local/bin/brew").is_file() {
                    Some("/usr/local/bin/brew")
                } else {
                    None
                };

                if let Some(brew) = brew_bin {
                    emit_ff_progress(
                        &app_for_task,
                        "fallback",
                        60,
                        "Direct download timed out or failed — trying Homebrew (brew install ffmpeg)...",
                    );
                    let brew_out = Command::new(brew)
                        .args(["install", "ffmpeg"])
                        .output()
                        .map_err(|e| format!("Direct download failed ({}) and Homebrew failed: {}", dl_err, e))?;
                    if !brew_out.status.success() {
                        return Err(format!(
                            "Direct download failed: {} | Homebrew fallback failed: {}. Run `brew install ffmpeg` in Terminal.",
                            dl_err,
                            String::from_utf8_lossy(&brew_out.stderr).trim()
                        ));
                    }
                } else {
                    return Err(format!(
                        "macOS FFmpeg download failed or timed out: {}. Tip: run `brew install ffmpeg` in Terminal and click Re-check.",
                        dl_err
                    ));
                }
            }
        }

        #[cfg(all(unix, not(target_os = "macos")))]
        {
            let script = format!(
                "set -e; TMP=$(mktemp -d); trap 'rm -rf \"$TMP\"' EXIT; \
                 curl -fL --connect-timeout 15 --max-time 180 --retry 2 'https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-linux64-gpl.tar.xz' -o \"$TMP/ffmpeg.tar.xz\"; \
                 tar -xf \"$TMP/ffmpeg.tar.xz\" -C \"$TMP\" --strip-components=1; \
                 cp \"$TMP/bin/ffmpeg\" \"$TMP/bin/ffprobe\" '{dir}/'; \
                 chmod +x '{dir}/ffmpeg' '{dir}/ffprobe'",
                dir = bin_dir.display()
            );
            emit_ff_progress(&app_for_task, "download", 40, "Downloading static Linux FFmpeg & FFprobe (timeout 180s)...");
            let out = Command::new("bash")
                .args(["-c", &script])
                .output()
                .map_err(|e| format!("Failed to run installer script: {}", e))?;
            if !out.status.success() {
                return Err(format!(
                    "Linux FFmpeg download failed: {}. Tip: run `sudo apt install -y ffmpeg` and click Re-check.",
                    String::from_utf8_lossy(&out.stderr).trim()
                ));
            }
        }

        #[cfg(target_os = "windows")]
        {
            let ps_script = format!(
                "$ErrorActionPreference = 'Stop'; \
                 $tmp = Join-Path $env:TEMP ('afas_ff_' + [guid]::NewGuid().ToString()); \
                 New-Item -ItemType Directory -Force -Path $tmp | Out-Null; \
                 try {{ \
                   Invoke-WebRequest -TimeoutSec 180 -Uri 'https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip' -OutFile (Join-Path $tmp 'ff.zip'); \
                   Expand-Archive -Path (Join-Path $tmp 'ff.zip') -DestinationPath $tmp -Force; \
                   $bin = Get-ChildItem $tmp -Recurse -Directory -Filter 'bin' | Select-Object -First 1; \
                   Copy-Item (Join-Path $bin.FullName 'ffmpeg.exe') -Destination '{dir}\\ffmpeg.exe' -Force; \
                   Copy-Item (Join-Path $bin.FullName 'ffprobe.exe') -Destination '{dir}\\ffprobe.exe' -Force; \
                 }} finally {{ Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue }}",
                dir = bin_dir.display()
            );
            emit_ff_progress(&app_for_task, "download", 40, "Downloading static Windows FFmpeg & FFprobe (timeout 180s)...");
            let out = Command::new("powershell")
                .args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", &ps_script])
                .output()
                .map_err(|e| format!("Failed to run PowerShell installer: {}", e))?;
            if !out.status.success() {
                return Err(format!(
                    "Windows FFmpeg download failed: {}. Tip: run `winget install Gyan.FFmpeg` and click Re-check.",
                    String::from_utf8_lossy(&out.stderr).trim()
                ));
            }
        }

        emit_ff_progress(&app_for_task, "verify", 88, "Verifying installed FFmpeg & hardware encoders...");
        let status = build_ffmpeg_status(&app_for_task);
        emit_ff_progress(&app_for_task, "done", 100, "Built-in FFmpeg & FFprobe are ready!");
        Ok(status)
    })
    .await
    .map_err(|e| format!("FFmpeg installer worker failed: {}", e))?
}

/// Executes a generated FFmpeg assembly shell script inside `work_dir` (or OS temp dir).
#[tauri::command]
fn run_ffmpeg_script(
    app: AppHandle,
    script_content: String,
    work_dir: Option<String>,
) -> Result<CommandResult, String> {
    if script_content.trim().is_empty() {
        return Err("FFmpeg script content is empty.".to_string());
    }

    let base_dir: PathBuf = match work_dir {
        Some(dir) if !dir.trim().is_empty() => expand_tilde(&dir),
        _ => std::env::temp_dir().join("ai_film_studio_pro"),
    };

    fs::create_dir_all(&base_dir).map_err(|e| {
        format!(
            "Failed to create working directory '{}': {}",
            base_dir.display(),
            e
        )
    })?;

    let script_path = base_dir.join("assemble_film.sh");
    fs::write(&script_path, &script_content)
        .map_err(|e| format!("Failed to write script '{}': {}", script_path.display(), e))?;

    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        if let Ok(metadata) = fs::metadata(&script_path) {
            let mut perms = metadata.permissions();
            perms.set_mode(0o755);
            let _ = fs::set_permissions(&script_path, perms);
        }
    }

    let mut cmd = Command::new("bash");
    cmd.arg(&script_path).current_dir(&base_dir);
    let mut path_prefixes: Vec<String> = Vec::new();
    if let Some((ff_path, _)) = resolve_media_binary(&app, "ffmpeg") {
        cmd.env("FFMPEG_BIN", &ff_path);
        if let Some(parent) = ff_path.parent() {
            path_prefixes.push(parent.to_string_lossy().to_string());
        }
    }
    if let Some((fp_path, _)) = resolve_media_binary(&app, "ffprobe") {
        cmd.env("FFPROBE_BIN", &fp_path);
        if let Some(parent) = fp_path.parent() {
            let p_str = parent.to_string_lossy().to_string();
            if !path_prefixes.contains(&p_str) {
                path_prefixes.push(p_str);
            }
        }
    }
    if !path_prefixes.is_empty() {
        let existing_path = std::env::var("PATH").unwrap_or_default();
        let sep = if cfg!(target_os = "windows") { ";" } else { ":" };
        cmd.env("PATH", format!("{}{}{}", path_prefixes.join(sep), sep, existing_path));
    }
    let output = cmd.output()
        .map_err(|e| {
            format!(
                "Failed to execute bash for '{}'. Ensure bash and ffmpeg are installed and on PATH. Error: {}",
                script_path.display(),
                e
            )
        })?;

    let exit_code = output.status.code().unwrap_or(-1);
    let stdout = String::from_utf8_lossy(&output.stdout).to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).to_string();

    Ok(CommandResult {
        success: output.status.success(),
        exit_code,
        stdout,
        stderr,
        output_path: Some(script_path.to_string_lossy().to_string()),
    })
}

/// Extracts the final frame of a video file as a PNG image using FFmpeg (`-sseof -0.1 -update 1`).
#[tauri::command]
fn extract_last_frame(
    app: AppHandle,
    video_path: String,
    output_image_path: Option<String>,
) -> Result<CommandResult, String> {
    let input = Path::new(video_path.trim());
    if video_path.trim().is_empty() {
        return Err("Video path is empty.".to_string());
    }
    if !input.exists() {
        return Err(format!(
            "Input video file does not exist: {}",
            input.display()
        ));
    }

    let out_path: PathBuf = match output_image_path {
        Some(p) if !p.trim().is_empty() => PathBuf::from(p.trim()),
        _ => {
            let stem = input
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or("clip");
            let parent = input.parent().unwrap_or_else(|| Path::new("."));
            parent.join(format!("{}_last_frame.png", stem))
        }
    };

    if let Some(parent) = out_path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent).map_err(|e| {
                format!(
                    "Failed to create output directory '{}': {}",
                    parent.display(),
                    e
                )
            })?;
        }
    }

    let ffmpeg_bin = resolve_media_binary(&app, "ffmpeg")
        .map(|(p, _)| p)
        .unwrap_or_else(|| PathBuf::from("ffmpeg"));
    let output = Command::new(&ffmpeg_bin)
        .args([
            "-y",
            "-sseof",
            "-0.1",
            "-i",
            input.to_string_lossy().as_ref(),
            "-update",
            "1",
            "-q:v",
            "1",
            out_path.to_string_lossy().as_ref(),
        ])
        .output()
        .map_err(|e| {
            format!(
                "Failed to invoke ffmpeg. Ensure ffmpeg is installed and available in PATH. Error: {}",
                e
            )
        })?;

    let exit_code = output.status.code().unwrap_or(-1);
    let stdout = String::from_utf8_lossy(&output.stdout).to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).to_string();

    Ok(CommandResult {
        success: output.status.success(),
        exit_code,
        stdout,
        stderr,
        output_path: Some(out_path.to_string_lossy().to_string()),
    })
}

/// Opens the active project folder directly in the OS file manager (Finder / Explorer / xdg-open).
#[tauri::command]
fn open_project_folder(project_path: String) -> Result<String, String> {
    let root = expand_tilde(&project_path);
    if project_path.trim().is_empty() || !root.exists() {
        return Err(format!("Project folder does not exist: {}", project_path));
    }

    #[cfg(target_os = "macos")]
    let status = Command::new("open").arg(&root).status();

    #[cfg(target_os = "windows")]
    let status = Command::new("explorer").arg(&root).status();

    #[cfg(all(unix, not(target_os = "macos")))]
    let status = Command::new("xdg-open").arg(&root).status();

    match status {
        Ok(s) if s.success() => Ok(format!("Opened folder: {}", root.display())),
        Ok(s) => Err(format!("OS file manager exited with status: {}", s)),
        Err(e) => Err(format!(
            "Failed to open folder '{}': {}",
            root.display(),
            e
        )),
    }
}

/// Opens the native OS Terminal application pointed at the active project folder.
#[tauri::command]
fn open_system_terminal(work_dir: Option<String>) -> Result<String, String> {
    let dir: PathBuf = resolve_work_dir(work_dir);

    #[cfg(target_os = "macos")]
    let status = Command::new("open")
        .args(["-a", "Terminal", dir.to_string_lossy().as_ref()])
        .status();

    #[cfg(target_os = "windows")]
    let status = Command::new("cmd")
        .args([
            "/C",
            "start",
            "cmd",
            "/K",
            &format!("cd /d \"{}\"", dir.display()),
        ])
        .status();

    #[cfg(all(unix, not(target_os = "macos")))]
    let status = Command::new("x-terminal-emulator")
        .current_dir(&dir)
        .status();

    match status {
        Ok(_) => Ok(format!("Opened system terminal at: {}", dir.display())),
        Err(e) => Err(format!("Failed to launch system terminal: {}", e)),
    }
}

/// Runs a one-shot diagnostic shell command inside the active project directory.
#[tauri::command]
fn run_terminal_command(
    command_line: String,
    work_dir: Option<String>,
) -> Result<CommandResult, String> {
    let cmd_str = command_line.trim();
    if cmd_str.is_empty() {
        return Err("Command is empty.".to_string());
    }

    let dir: PathBuf = resolve_work_dir(work_dir);

    #[cfg(target_os = "windows")]
    let output = Command::new("cmd")
        .args(["/C", cmd_str])
        .current_dir(&dir)
        .output();

    #[cfg(not(target_os = "windows"))]
    let output = Command::new("sh")
        .args(["-c", cmd_str])
        .current_dir(&dir)
        .output();

    match output {
        Ok(out) => Ok(CommandResult {
            success: out.status.success(),
            exit_code: out.status.code().unwrap_or(-1),
            stdout: String::from_utf8_lossy(&out.stdout).to_string(),
            stderr: String::from_utf8_lossy(&out.stderr).to_string(),
            output_path: Some(dir.to_string_lossy().to_string()),
        }),
        Err(e) => Err(format!("Failed to execute command '{}': {}", cmd_str, e)),
    }
}

fn main() {
    tauri::Builder::default()
        .manage(PtyManager::default())
        .invoke_handler(tauri::generate_handler![
            pty_spawn,
            pty_write,
            pty_resize,
            pty_kill,
            create_project_workspace,
            open_or_init_project_folder,
            pick_project_folder,
            save_project_manifest,
            load_project_manifest,
            list_project_resources,
            list_project_tree,
            read_text_file,
            write_text_file,
            save_global_api_providers,
            load_global_api_providers,
            delete_path,
            open_project_folder,
            open_system_terminal,
            run_terminal_command,
            check_ffmpeg_status,
            probe_media_file,
            install_builtin_ffmpeg,
            run_ffmpeg_script,
            extract_last_frame
        ])
        .run(tauri::generate_context!())
        .expect("error while running AI Film Studio Pro");
}
