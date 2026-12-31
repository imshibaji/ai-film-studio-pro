use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use tauri::{AppHandle, Emitter, Manager};
use crate::project_fs::CommandResult;
use crate::pty_ops::expand_tilde;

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

pub fn binary_file_name(name: &str) -> String {
    #[cfg(target_os = "windows")]
    {
        format!("{}.exe", name)
    }
    #[cfg(not(target_os = "windows"))]
    {
        name.to_string()
    }
}

pub fn managed_ffmpeg_dir() -> PathBuf {
    let home = std::env::var("HOME")
        .or_else(|_| std::env::var("USERPROFILE"))
        .map(PathBuf::from)
        .unwrap_or_else(|_| std::env::temp_dir());
    home.join(".ai-film-studio").join("bin")
}

pub fn bundled_ffmpeg_dir(app: &AppHandle) -> PathBuf {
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

pub fn find_in_path(bin_name: &str) -> Option<PathBuf> {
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
pub fn resolve_media_binary(app: &AppHandle, name: &str) -> Option<(PathBuf, String)> {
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

pub fn get_binary_version(path: &Path) -> Option<String> {
    let out = Command::new(path).arg("-version").output().ok()?;
    if !out.status.success() {
        return None;
    }
    let text = String::from_utf8_lossy(&out.stdout);
    text.lines().next().map(|s| s.trim().to_string())
}

pub fn detect_hw_encoders(ffmpeg_path: &Path) -> Vec<String> {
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

pub fn build_ffmpeg_status(app: &AppHandle) -> FfmpegStatus {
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
pub fn check_ffmpeg_status(app: AppHandle) -> Result<FfmpegStatus, String> {
    Ok(build_ffmpeg_status(&app))
}

/// Probes a video/audio/image file using resolved `ffprobe` and returns structured metadata.
#[tauri::command]
pub fn probe_media_file(app: AppHandle, file_path: String) -> Result<MediaProbeInfo, String> {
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

pub fn emit_ff_progress(app: &AppHandle, stage: &str, percent: u8, message: &str) {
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
pub async fn install_builtin_ffmpeg(app: AppHandle) -> Result<FfmpegStatus, String> {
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
pub fn run_ffmpeg_script(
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
pub fn extract_last_frame(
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
