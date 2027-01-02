import { invoke, convertFileSrc } from "@tauri-apps/api/core";
import { listen, UnlistenFn } from "@tauri-apps/api/event";
import { TauriCommandResult } from "../types/studio";

export interface ProjectWorkspaceInfo {
  project_name: string;
  project_path: string;
  project_file: string;
  created_folders: string[];
}

export interface DiskResourceFile {
  name: string;
  folder: string;
  full_path: string;
  size_bytes: number;
  ext: string;
}

export interface PtySpawnInfo {
  session_id: string;
  shell: string;
  cwd: string;
}

export interface PtyOutputPayload {
  session_id: string;
  data: string;
}

export interface PtyExitPayload {
  session_id: string;
}

/**
 * Safely detects Tauri v2 runtime without shadowing window.isTauri.
 */
export function isTauriRuntime(): boolean {
  if (typeof window === "undefined") return false;
  return "__TAURI_INTERNALS__" in window || "__TAURI__" in window;
}

export async function ptySpawn(
  sessionId: string,
  cols: number,
  rows: number,
  workDir?: string,
  shell?: string
): Promise<PtySpawnInfo> {
  if (!isTauriRuntime()) {
    throw new Error(
      "Real-time PTY terminal requires the Tauri v2 desktop app (`npm run tauri:dev`)."
    );
  }
  return invoke<PtySpawnInfo>("pty_spawn", {
    sessionId,
    cols,
    rows,
    workDir: workDir && workDir.trim() ? workDir.trim() : null,
    shell: shell && shell.trim() ? shell.trim() : null,
  });
}

export async function ptyWrite(sessionId: string, data: string): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke<void>("pty_write", { sessionId, data });
}

export async function ptyResize(
  sessionId: string,
  cols: number,
  rows: number
): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke<void>("pty_resize", { sessionId, cols, rows });
}

export async function ptyKill(sessionId: string): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke<void>("pty_kill", { sessionId });
}

export async function listenPtyOutput(
  handler: (payload: PtyOutputPayload) => void
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) {
    return () => {};
  }
  return listen<PtyOutputPayload>("pty-output", (event) => {
    handler(event.payload);
  });
}

export async function listenPtyExit(
  handler: (payload: PtyExitPayload) => void
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) {
    return () => {};
  }
  return listen<PtyExitPayload>("pty-exit", (event) => {
    handler(event.payload);
  });
}

export async function createProjectWorkspace(
  baseDir: string,
  projectName: string,
  initialManifestJson: string
): Promise<ProjectWorkspaceInfo> {
  if (!isTauriRuntime()) {
    throw new Error(
      "Disk folder creation requires the Tauri v2 desktop app (`npm run tauri:dev`). In browser preview, use Download project.json instead."
    );
  }
  return invoke<ProjectWorkspaceInfo>("create_project_workspace", {
    baseDir,
    projectName,
    initialManifestJson,
  });
}

export async function saveProjectManifest(
  projectPath: string,
  manifestJson: string
): Promise<string> {
  if (!isTauriRuntime()) {
    throw new Error(
      "Direct disk saving requires the Tauri v2 desktop app. Use Download project.json in browser preview."
    );
  }
  return invoke<string>("save_project_manifest", {
    projectPath,
    manifestJson,
  });
}

export async function loadProjectManifest(
  projectPath: string
): Promise<string> {
  if (!isTauriRuntime()) {
    throw new Error(
      "Direct disk loading requires the Tauri v2 desktop app. Use Import project.json file instead."
    );
  }
  return invoke<string>("load_project_manifest", {
    projectPath,
  });
}

export async function listProjectResources(
  projectPath: string
): Promise<DiskResourceFile[]> {
  if (!isTauriRuntime()) return [];
  return invoke<DiskResourceFile[]>("list_project_resources", {
    projectPath,
  });
}

export async function runFfmpegScript(
  scriptContent: string,
  workDir?: string
): Promise<TauriCommandResult> {
  if (!isTauriRuntime()) {
    return {
      success: false,
      exit_code: -1,
      stdout: "",
      stderr:
        "Browser preview mode detected. Open the desktop app via `npm run tauri:dev` to execute assemble_film.sh natively with FFmpeg.",
      output_path: null,
    };
  }
  return invoke<TauriCommandResult>("run_ffmpeg_script", {
    scriptContent,
    workDir: workDir && workDir.trim() ? workDir.trim() : null,
  });
}

export async function extractLastFrame(
  videoPath: string,
  outputImagePath?: string
): Promise<TauriCommandResult> {
  if (!isTauriRuntime()) {
    return {
      success: false,
      exit_code: -1,
      stdout: "",
      stderr:
        "Browser preview mode detected. Run inside Tauri desktop app (`npm run tauri:dev`) to call FFmpeg extract_last_frame.",
      output_path: null,
    };
  }
  return invoke<TauriCommandResult>("extract_last_frame", {
    videoPath,
    outputImagePath:
      outputImagePath && outputImagePath.trim() ? outputImagePath.trim() : null,
  });
}

export async function openProjectFolder(projectPath: string): Promise<string> {
  if (!isTauriRuntime()) {
    throw new Error(
      "Opening OS file manager requires the Tauri v2 desktop app (`npm run tauri:dev`)."
    );
  }
  return invoke<string>("open_project_folder", { projectPath });
}

export async function openSystemTerminal(workDir?: string): Promise<string> {
  if (!isTauriRuntime()) {
    throw new Error(
      "Launching OS Terminal requires the Tauri v2 desktop app (`npm run tauri:dev`)."
    );
  }
  return invoke<string>("open_system_terminal", {
    workDir: workDir && workDir.trim() ? workDir.trim() : null,
  });
}

export async function runTerminalCommand(
  commandLine: string,
  workDir?: string
): Promise<TauriCommandResult> {
  if (!isTauriRuntime()) {
    return {
      success: false,
      exit_code: -1,
      stdout: "",
      stderr:
        "Browser preview mode detected. Run `npm run tauri:dev` to execute real terminal commands natively.",
      output_path: null,
    };
  }
  return invoke<TauriCommandResult>("run_terminal_command", {
    commandLine,
    workDir: workDir && workDir.trim() ? workDir.trim() : null,
  });
}

export interface ProjectTreeNode {
  name: string;
  path: string;
  rel_path: string;
  is_dir: boolean;
  size_bytes: number;
  ext: string;
  children: ProjectTreeNode[];
}

export async function listProjectTree(
  projectPath: string
): Promise<ProjectTreeNode[]> {
  if (!isTauriRuntime()) return [];
  return invoke<ProjectTreeNode[]>("list_project_tree", { projectPath });
}

export async function readTextFile(filePath: string): Promise<string> {
  if (!isTauriRuntime()) {
    throw new Error("Reading local files requires the Tauri v2 desktop app (`npm run tauri:dev`).");
  }
  return invoke<string>("read_text_file", { filePath });
}

export async function writeTextFile(
  filePath: string,
  content: string
): Promise<string> {
  if (!isTauriRuntime()) {
    throw new Error("Writing local files requires the Tauri v2 desktop app (`npm run tauri:dev`).");
  }
  return invoke<string>("write_text_file", { filePath, content });
}

export function getLocalMediaUrl(filePath: string): string {
  if (!isTauriRuntime()) return filePath;
  return convertFileSrc(filePath);
}

export interface FfmpegStatus {
  ffmpeg_found: boolean;
  ffmpeg_path: string | null;
  ffmpeg_version: string | null;
  ffmpeg_source: "bundled" | "managed" | "system" | "missing" | string;
  ffprobe_found: boolean;
  ffprobe_path: string | null;
  ffprobe_version: string | null;
  hw_encoders: string[];
  managed_bin_dir: string;
  bundled_bin_dir: string;
}

export interface MediaProbeInfo {
  path: string;
  duration_sec: number;
  width: number;
  height: number;
  fps: number;
  video_codec: string | null;
  audio_codec: string | null;
  bit_rate: number;
  size_bytes: number;
  format_name: string;
}

export interface FfmpegInstallProgress {
  stage: string;
  percent: number;
  message: string;
}

export async function checkFfmpegStatus(): Promise<FfmpegStatus> {
  if (!isTauriRuntime()) {
    return {
      ffmpeg_found: false,
      ffmpeg_path: null,
      ffmpeg_version: null,
      ffmpeg_source: "missing",
      ffprobe_found: false,
      ffprobe_path: null,
      ffprobe_version: null,
      hw_encoders: [],
      managed_bin_dir: "~/.ai-film-studio/bin",
      bundled_bin_dir: "src-tauri/binaries",
    };
  }
  return invoke<FfmpegStatus>("check_ffmpeg_status");
}

export async function probeMediaFile(filePath: string): Promise<MediaProbeInfo> {
  if (!isTauriRuntime()) {
    throw new Error(
      "FFprobe media inspection requires the Tauri v2 desktop app (`npm run tauri:dev`)."
    );
  }
  return invoke<MediaProbeInfo>("probe_media_file", { filePath });
}

export async function installBuiltinFfmpeg(): Promise<FfmpegStatus> {
  if (!isTauriRuntime()) {
    throw new Error(
      "Built-in FFmpeg installation requires the Tauri v2 desktop app (`npm run tauri:dev`)."
    );
  }
  return invoke<FfmpegStatus>("install_builtin_ffmpeg");
}

export async function listenFfmpegInstallProgress(
  handler: (payload: FfmpegInstallProgress) => void
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) {
    return () => {};
  }
  return listen<FfmpegInstallProgress>("ffmpeg-install-progress", (event) => {
    handler(event.payload);
  });
}

export interface OpenedProjectInfo {
  project_name: string;
  project_path: string;
  project_file: string;
  manifest_json: string;
  initialized: boolean;
  created_folders: string[];
}

export async function openOrInitProjectFolder(
  folderPath: string,
  initialManifestJson: string
): Promise<OpenedProjectInfo> {
  if (!isTauriRuntime()) {
    throw new Error(
      "Opening or initializing local folders requires the Tauri v2 desktop app (`npm run tauri:dev`)."
    );
  }
  return invoke<OpenedProjectInfo>("open_or_init_project_folder", {
    folderPath,
    initialManifestJson,
  });
}

export async function pickProjectFolder(): Promise<string | null> {
  if (!isTauriRuntime()) {
    throw new Error(
      "Native OS folder picker requires the Tauri v2 desktop app (`npm run tauri:dev`)."
    );
  }
  return invoke<string | null>("pick_project_folder");
}

/** Persists global API provider settings & keys outside WebView localStorage (survives version upgrades). */
export async function saveGlobalApiProviders(json: string): Promise<string> {
  if (!isTauriRuntime()) return "";
  return invoke<string>("save_global_api_providers", { json });
}

/** Loads persisted global API provider settings & keys from ~/.ai-film-studio-pro/api_providers.json. */
export async function loadGlobalApiProviders(): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  return invoke<string | null>("load_global_api_providers");
}

/** Deletes a file or directory on disk inside Tauri native mode. */
export async function deleteDiskPath(targetPath: string): Promise<string> {
  return invoke<string>("delete_path", { targetPath });
}

export async function copyFileToDir(
  sourcePath: string,
  destDir: string,
  newName?: string
): Promise<string> {
  if (!isTauriRuntime()) {
    throw new Error("Desktop file copy requires Tauri runtime.");
  }
  return invoke<string>("copy_file_to_dir", {
    sourcePath,
    destDir,
    newName: newName ?? null,
  });
}

export interface FolderMergeReport {
  status: string;
  moved_files: number;
  skipped_conflicts: number;
  message: string;
}

export async function safeRenameOrMergeDir(
  oldPath: string,
  newPath: string
): Promise<FolderMergeReport> {
  if (!isTauriRuntime()) {
    throw new Error("Safe folder rename/merge requires Tauri desktop runtime.");
  }
  return invoke<FolderMergeReport>("safe_rename_or_merge_dir", {
    oldPath,
    newPath,
  });
}

export async function isDirectoryPath(targetPath: string): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  return invoke<boolean>("is_directory_path", { path: targetPath });
}

export async function extractPdfText(filePath: string): Promise<string> {
  if (!isTauriRuntime()) {
    throw new Error("PDF text extraction requires the desktop Tauri app.");
  }
  return invoke<string>("extract_pdf_text", { filePath });
}

export interface SystemMetrics {
  cpu_percent: number | null;
  ram_used_gb: number | null;
  ram_total_gb: number | null;
  ram_percent: number | null;
  disk_free_gb: number | null;
  disk_total_gb: number | null;
}

export async function getSystemMetrics(): Promise<SystemMetrics | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await invoke<SystemMetrics>("get_system_metrics");
  } catch {
    return null;
  }
}

export interface LocalHttpResponse {
  status: number;
  body: string;
}

export function isLocalhostUrl(url: string): boolean {
  const lower = url.trim().toLowerCase();
  return (
    lower.startsWith("http://127.0.0.1:") ||
    lower.startsWith("http://127.0.0.1/") ||
    lower.startsWith("http://localhost:") ||
    lower.startsWith("http://localhost/") ||
    lower.startsWith("http://[::1]:") ||
    lower.startsWith("http://[::1]/")
  );
}

export async function localHttpRequest(
  url: string,
  method: "GET" | "POST",
  body?: string,
  timeoutSecs = 60
): Promise<LocalHttpResponse> {
  return invoke<LocalHttpResponse>("local_http_request", {
    url,
    method,
    body: body ?? null,
    timeoutSecs,
  });
}

export async function saveDataUrlAsset(
  filePath: string,
  dataUrl: string
): Promise<string> {
  if (!isTauriRuntime()) {
    throw new Error("Saving binary media requires the desktop Tauri app.");
  }
  return invoke<string>("save_data_url_asset", { filePath, dataUrl });
}

export async function readMediaAsDataUrl(filePath: string): Promise<string> {
  if (!isTauriRuntime()) {
    throw new Error("Reading binary media requires the desktop Tauri app.");
  }
  return invoke<string>("read_media_as_data_url", { filePath });
}

export async function checkLocalPort(
  host = "127.0.0.1",
  port = 7859,
  timeoutMs = 600
): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  try {
    return await invoke<boolean>("check_local_port", { host, port, timeoutMs });
  } catch {
    return false;
  }
}
