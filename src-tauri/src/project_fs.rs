use crate::pty_ops::PROJECT_FOLDERS;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use crate::pty_ops::expand_tilde;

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

pub fn build_tree(root: &Path, current: &Path) -> Vec<ProjectTreeNode> {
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
pub fn list_project_tree(project_path: String) -> Result<Vec<ProjectTreeNode>, String> {
    let root = expand_tilde(&project_path);
    if project_path.trim().is_empty() || !root.exists() {
        return Err(format!("Project folder does not exist: {}", project_path));
    }
    Ok(build_tree(&root, &root))
}

/// Reads a UTF-8 text/script/JSON/Markdown file from disk for the in-app code/text viewer.
#[tauri::command]
pub fn read_text_file(file_path: String) -> Result<String, String> {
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
pub fn write_text_file(file_path: String, content: String) -> Result<String, String> {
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

pub fn global_api_config_path() -> PathBuf {
    expand_tilde("~/.ai-film-studio-pro/api_providers.json")
}

/// Persists global API provider settings & keys outside WebView localStorage so they survive every app version update.
#[tauri::command]
pub fn save_global_api_providers(json: String) -> Result<String, String> {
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
pub fn load_global_api_providers() -> Result<Option<String>, String> {
    let path = global_api_config_path();
    if !path.is_file() {
        return Ok(None);
    }
    let content = fs::read_to_string(&path)
        .map_err(|e| format!("Failed to read global API config '{}': {}", path.display(), e))?;
    Ok(Some(content))
}

#[tauri::command]
pub fn delete_path(target_path: String) -> Result<String, String> {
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

pub fn slugify_project_name(name: &str) -> String {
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
pub fn create_project_workspace(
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
pub fn save_project_manifest(project_path: String, manifest_json: String) -> Result<String, String> {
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
pub fn load_project_manifest(project_path: String) -> Result<String, String> {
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
pub fn open_or_init_project_folder(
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

    // Only accept project folders OR an explicit `project.json` file.
    // Never turn a dropped media/design file's parent folder (e.g. ~/Downloads) into a project!
    let project_root = if raw_path.is_file() {
        let fname = raw_path
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or("")
            .to_lowercase();
        if fname != "project.json" {
            return Err(
                "Only project folders or project.json can be opened as a project. Drop individual files inside Reference Analyzer instead."
                    .to_string(),
            );
        }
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
pub fn pick_project_folder() -> Result<Option<String>, String> {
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
pub fn list_project_resources(project_path: String) -> Result<Vec<DiskResourceFile>, String> {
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



#[tauri::command]
pub fn open_project_folder(project_path: String) -> Result<String, String> {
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

/// Copies a local reference asset into a target directory (e.g. `09_references/images`) and returns the destination path.
#[tauri::command]
pub fn copy_file_to_dir(
    source_path: String,
    dest_dir: String,
    new_name: Option<String>,
) -> Result<String, String> {
    let src = expand_tilde(&source_path);
    if !src.is_file() {
        return Err(format!("Source file does not exist: {}", src.display()));
    }
    let dir = expand_tilde(&dest_dir);
    fs::create_dir_all(&dir)
        .map_err(|e| format!("Failed to create destination directory '{}': {}", dir.display(), e))?;
    let file_name = match new_name {
        Some(n) if !n.trim().is_empty() => n.trim().to_string(),
        _ => src
            .file_name()
            .and_then(|s| s.to_str())
            .ok_or_else(|| "Invalid source filename".to_string())?
            .to_string(),
    };
    let dest = dir.join(file_name);
    fs::copy(&src, &dest)
        .map_err(|e| format!("Failed to copy '{}' to '{}': {}", src.display(), dest.display(), e))?;
    Ok(dest.to_string_lossy().to_string())
}

#[derive(Debug, Serialize, Deserialize)]
pub struct FolderMergeReport {
    pub status: String,
    pub moved_files: u64,
    pub skipped_conflicts: u64,
    pub message: String,
}

fn move_dir_contents_no_overwrite(
    src: &Path,
    dst: &Path,
    moved: &mut u64,
    skipped: &mut u64,
) -> Result<(), String> {
    fs::create_dir_all(dst)
        .map_err(|e| format!("Failed to create destination '{}': {}", dst.display(), e))?;
    let entries = fs::read_dir(src)
        .map_err(|e| format!("Failed to read source '{}': {}", src.display(), e))?;
    for entry in entries.flatten() {
        let from = entry.path();
        let to = dst.join(entry.file_name());
        if from.is_dir() {
            move_dir_contents_no_overwrite(&from, &to, moved, skipped)?;
            // Only remove source dir if completely empty (never deletes remaining files)
            let _ = fs::remove_dir(&from);
        } else if to.exists() {
            // Never overwrite or delete an existing destination file
            *skipped += 1;
        } else {
            if fs::rename(&from, &to).is_err() {
                fs::copy(&from, &to).map_err(|e| {
                    format!("Failed to copy '{}' to '{}': {}", from.display(), to.display(), e)
                })?;
                fs::remove_file(&from)
                    .map_err(|e| format!("Failed to remove migrated source '{}': {}", from.display(), e))?;
            }
            *moved += 1;
        }
    }
    Ok(())
}

/// Safely renames a folder or non-destructively merges it into an existing destination folder.
/// Never overwrites or deletes existing files; conflicting files remain untouched at the source.
#[tauri::command]
pub fn safe_rename_or_merge_dir(
    old_path: String,
    new_path: String,
) -> Result<FolderMergeReport, String> {
    let src = expand_tilde(&old_path);
    let dst = expand_tilde(&new_path);

    if old_path.trim().is_empty() || new_path.trim().is_empty() {
        return Err("Source or destination path is empty.".to_string());
    }
    if src == dst {
        return Ok(FolderMergeReport {
            status: "unchanged".to_string(),
            moved_files: 0,
            skipped_conflicts: 0,
            message: "Source and destination paths are identical.".to_string(),
        });
    }
    if !src.exists() {
        return Ok(FolderMergeReport {
            status: "skipped_missing".to_string(),
            moved_files: 0,
            skipped_conflicts: 0,
            message: format!("Source folder does not exist: {}", src.display()),
        });
    }
    if !src.is_dir() {
        return Err(format!("Source path is not a directory: {}", src.display()));
    }

    if !dst.exists() {
        if let Some(parent) = dst.parent() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Failed to create parent '{}': {}", parent.display(), e))?;
        }
        fs::rename(&src, &dst)
            .map_err(|e| format!("Failed to rename '{}' -> '{}': {}", src.display(), dst.display(), e))?;
        return Ok(FolderMergeReport {
            status: "renamed".to_string(),
            moved_files: 0,
            skipped_conflicts: 0,
            message: format!("Renamed '{}' to '{}'.", src.display(), dst.display()),
        });
    }

    let mut moved: u64 = 0;
    let mut skipped: u64 = 0;
    move_dir_contents_no_overwrite(&src, &dst, &mut moved, &mut skipped)?;
    if skipped == 0 {
        let _ = fs::remove_dir(&src);
    }

    Ok(FolderMergeReport {
        status: if skipped > 0 { "merged_with_conflicts" } else { "merged" }.to_string(),
        moved_files: moved,
        skipped_conflicts: skipped,
        message: if skipped > 0 {
            format!(
                "Merged {} file(s); kept {} conflicting file(s) safely in '{}'.",
                moved,
                skipped,
                src.display()
            )
        } else {
            format!("Merged {} file(s) safely into '{}'.", moved, dst.display())
        },
    })
}

/// Returns true if the given path exists on disk and is a directory.
#[tauri::command]
pub fn is_directory_path(path: String) -> bool {
    let p = expand_tilde(&path);
    p.is_dir()
}

/// Extracts plain text from a local PDF file using installed CLI tools (pdftotext or python3 pypdf/pymupdf).
/// Zero extra Rust crate dependencies required.
#[tauri::command]
pub fn extract_pdf_text(file_path: String) -> Result<String, String> {
    let path = expand_tilde(&file_path);
    if !path.is_file() {
        return Err(format!("PDF file does not exist: {}", path.display()));
    }
    let path_str = path.to_string_lossy().to_string();

    // 1) Try poppler `pdftotext -layout`
    if let Ok(out) = Command::new("pdftotext").args(["-layout", &path_str, "-"]).output() {
        if out.status.success() {
            let txt = String::from_utf8_lossy(&out.stdout).trim().to_string();
            if !txt.is_empty() {
                return Ok(txt);
            }
        }
    }

    // 2) Fallback: Python3 (pypdf / PyPDF2 / fitz)
    let py_script = r#"
import sys
p = sys.argv[1]
txt = ""
try:
    from pypdf import PdfReader
    r = PdfReader(p)
    txt = "

".join((pg.extract_text() or "") for pg in r.pages)
except Exception:
    try:
        from PyPDF2 import PdfReader
        r = PdfReader(p)
        txt = "

".join((pg.extract_text() or "") for pg in r.pages)
    except Exception:
        try:
            import fitz
            d = fitz.open(p)
            txt = "

".join(pg.get_text() for pg in d)
        except Exception as e:
            print(f"__NO_PDF_LIB__:{e}", file=sys.stderr)
            sys.exit(2)
print(txt.strip())
"#;
    if let Ok(out) = Command::new("python3").args(["-c", py_script, &path_str]).output() {
        if out.status.success() {
            let txt = String::from_utf8_lossy(&out.stdout).trim().to_string();
            if !txt.is_empty() {
                return Ok(txt);
            }
        }
    }

    // 3) macOS Spotlight `mdimport` / fallback message
    Err("Could not extract PDF text automatically. Install poppler (`brew install poppler`) or `pip3 install pypdf` to enable automatic PDF-to-Text extraction, or paste key text in the Extracted Text tab.".to_string())
}
