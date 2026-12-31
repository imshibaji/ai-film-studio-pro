use portable_pty::{native_pty_system, Child, CommandBuilder, MasterPty, PtySize};
use serde::Serialize;
use std::collections::HashMap;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::Mutex;
use std::thread;
use tauri::{AppHandle, Emitter, State};
use crate::project_fs::CommandResult;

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

pub struct PtySession {
    master: Box<dyn MasterPty + Send>,
    writer: Box<dyn Write + Send>,
    child: Box<dyn Child + Send>,
}

#[derive(Default)]
pub struct PtyManager {
    sessions: Mutex<HashMap<String, PtySession>>,
}

pub const PROJECT_FOLDERS: &[&str] = &[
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
    "07_exports/subtitles",
    "07_exports/renders",
    "08_scripts",
    "09_references/images",
    "09_references/audio",
    "09_references/videos",
    "09_references/texts",
    "09_references/extracted_frames",
    "09_references/analysis_cache",
];

pub fn expand_tilde(raw: &str) -> PathBuf {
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

pub fn default_shell_program() -> String {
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

pub fn resolve_work_dir(work_dir: Option<String>) -> PathBuf {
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


#[tauri::command]
pub fn pty_spawn(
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
pub fn pty_write(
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
pub fn pty_resize(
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
pub fn pty_kill(state: State<'_, PtyManager>, session_id: String) -> Result<(), String> {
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
pub fn open_system_terminal(work_dir: Option<String>) -> Result<String, String> {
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
pub fn run_terminal_command(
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
