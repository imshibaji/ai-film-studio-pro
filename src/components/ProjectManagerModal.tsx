import { createBlankProjectManifestJson } from "../utils/blankProject";
import React, { useRef, useState } from "react";
import {
  X,
  FolderPlus,
  FolderOpen,
  Save,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  HardDrive,
  RefreshCw,
} from "lucide-react";
import { Language } from "../types/studio";
import {
  DiskResourceFile,
  createProjectWorkspace,
  isTauriRuntime,
  listProjectResources,
  loadProjectManifest,
  saveProjectManifest,
} from "../utils/tauri";

export interface RecentProjectRef {
  name: string;
  path: string;
  updatedAt: string;
}

interface ProjectManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  activeProjectName: string;
  activeProjectPath: string | null;
  recentProjects: RecentProjectRef[];
  getManifestJson: () => string;
  onProjectActivated: (name: string, path: string | null, loadedManifestJson?: string) => void;
}

const FOLDER_STRUCTURE_PREVIEW = [
  "01_concept/",
  "02_story_storyboard/",
  "03_images/characters/",
  "03_images/backgrounds/",
  "03_images/keyframes/",
  "03_images/props/",
  "04_audio/voiceover/",
  "04_audio/music/",
  "04_audio/sfx/",
  "05_video_clips/raw_clips/",
  "05_video_clips/end_frames/",
  "07_exports/subtitles/",
  "07_exports/renders/",
  "08_scripts/",
  "09_references/",
  "project.json",
];

export const ProjectManagerModal: React.FC<ProjectManagerModalProps> = ({
  isOpen,
  onClose,
  language,
  activeProjectName,
  activeProjectPath,
  recentProjects,
  getManifestJson,
  onProjectActivated,
}) => {
  const nativeMode = isTauriRuntime();
  const [newName, setNewName] = useState("My AI Film Project");
  const [baseDir, setBaseDir] = useState("~/Movies/AI-Film-Studio");
  const [loadPath, setLoadPath] = useState(activeProjectPath || "");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [diskFiles, setDiskFiles] = useState<DiskResourceFile[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      if (nativeMode) {
        const freshManifest = createBlankProjectManifestJson(newName.trim() || "Untitled Project");
        const info = await createProjectWorkspace(
          baseDir,
          newName,
          freshManifest
        );
        onProjectActivated(info.project_name, info.project_path, freshManifest);
        setLoadPath(info.project_path);
        setStatusMsg(
          `Created "${info.project_name}" with ${info.created_folders.length} folders at ${info.project_path}`
        );
      } else {
        const cleanTitle = newName.trim() || "Untitled Project";
        onProjectActivated(cleanTitle, null, createBlankProjectManifestJson(cleanTitle));
        setStatusMsg(
          language === "bn"
            ? "ওয়েব প্রিভিউ মোডে নতুন প্রজেক্ট নাম সেট হয়েছে। হার্ডডিস্কে ফোল্ডার তৈরি করতে Tauri ডেস্কটপ অ্যাপ (`npm run tauri:dev`) ব্যবহার করুন অথবা `project.json` ডাউনলোড করুন।"
            : "Project initialized in web preview. Run `npm run tauri:dev` to create real folders on your hard disk, or download project.json."
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleSaveToDisk = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (!activeProjectPath) {
      handleDownloadJson();
      return;
    }
    try {
      const savedPath = await saveProjectManifest(
        activeProjectPath,
        getManifestJson()
      );
      setStatusMsg(`Saved project manifest to: ${savedPath}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleLoadFromPath = async (targetPath: string) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const rawJson = await loadProjectManifest(targetPath);
      const parsed = JSON.parse(rawJson);
      const name = parsed?.audience?.productName || parsed?.projectName || "Loaded Project";
      onProjectActivated(name, targetPath, rawJson);
      setLoadPath(targetPath);
      const files = await listProjectResources(targetPath);
      setDiskFiles(files);
      setStatusMsg(`Loaded project "${name}" (${files.length} disk file(s) found).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleScanResources = async () => {
    if (!activeProjectPath) return;
    setErrorMsg(null);
    try {
      const files = await listProjectResources(activeProjectPath);
      setDiskFiles(files);
      setStatusMsg(`Scanned ${files.length} real file(s) inside project folders.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDownloadJson = () => {
    const slug = activeProjectName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "ai-studio-project";
    const blob = new Blob([getManifestJson()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}-project.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(`Downloaded ${slug}-project.json backup.`);
  };

  const handleImportJsonFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = String(reader.result || "");
        const parsed = JSON.parse(raw);
        const name = parsed?.projectName || parsed?.audience?.productName || file.name.replace(/\.json$/i, "");
        onProjectActivated(name, activeProjectPath, raw);
        setStatusMsg(`Imported project "${name}" successfully.`);
        setErrorMsg(null);
      } catch {
        setErrorMsg("Selected file is not a valid project.json archive.");
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <HardDrive className="h-5 w-5 text-teal-400" />
            <div>
              <h2 className="text-lg font-bold text-slate-100">
                {language === "bn"
                  ? "প্রজেক্ট ওয়ার্কস্পেস ম্যানেজার (হার্ডডিস্ক)"
                  : "Project Workspace Manager (Disk Storage)"}
              </h2>
              <p className="text-xs text-slate-400">
                Active: <strong className="text-teal-300">{activeProjectName}</strong>
                {activeProjectPath ? ` · ${activeProjectPath}` : " (Unsaved / Browser)"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {statusMsg && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid gap-5 md:grid-cols-2">
          {/* Create New Project Folder on Hard Disk */}
          <form
            onSubmit={handleCreate}
            className="space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4"
          >
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-300">
              <FolderPlus className="h-4 w-4" />
              {language === "bn" ? "নতুন প্রজেক্ট তৈরি করুন" : "Create New Project Folder"}
            </h3>

            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                Project Name
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                placeholder="e.g. Durga Puja Brand Film"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                Hard Disk Base Folder Path
              </label>
              <input
                type="text"
                value={baseDir}
                onChange={(e) => setBaseDir(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-[11px] text-slate-100 focus:border-teal-500 focus:outline-none"
                placeholder="/Users/you/Movies/AI-Film-Studio or D:\\Projects"
              />
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
              <p className="mb-1 text-[10px] font-semibold uppercase text-slate-400">
                Auto-Created Folder Structure
              </p>
              <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono text-[10px] text-slate-300">
                {FOLDER_STRUCTURE_PREVIEW.map((f) => (
                  <span key={f} className="truncate">
                    {f}
                  </span>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-teal-400"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              {nativeMode ? "Create Folder Structure on Disk" : "Initialize Project"}
            </button>
          </form>

          {/* Save / Load / Import Existing Project */}
          <div className="space-y-4">
            <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-300">
                <FolderOpen className="h-4 w-4" />
                {language === "bn" ? "পুরনো প্রজেক্ট লোড / সেভ" : "Open, Save & Reload Project"}
              </h3>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleSaveToDisk}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  <Save className="h-3.5 w-3.5" />
                  {activeProjectPath ? "Save to Disk" : "Save project.json"}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-teal-500/50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Backup JSON
                </button>
              </div>

              {nativeMode && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={loadPath}
                    onChange={(e) => setLoadPath(e.target.value)}
                    placeholder="Full project folder path..."
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => handleLoadFromPath(loadPath)}
                    className="rounded-lg border border-teal-500/50 bg-teal-500/15 px-3 py-1.5 text-xs font-semibold text-teal-300 hover:bg-teal-500/25"
                  >
                    Open
                  </button>
                </div>
              )}

              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImportJsonFile(f);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-teal-500/50"
                >
                  <Upload className="h-3.5 w-3.5 text-teal-400" />
                  Import project.json File
                </button>
              </div>
            </div>

            {/* Recent Projects */}
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Recent Projects ({recentProjects.length})
                </span>
                {nativeMode && activeProjectPath && (
                  <button
                    type="button"
                    onClick={handleScanResources}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-300 hover:text-teal-200"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Scan Folder
                  </button>
                )}
              </div>
              {recentProjects.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No recent disk projects yet. Create one to get started.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {recentProjects.map((rp) => (
                    <button
                      key={rp.path}
                      type="button"
                      onClick={() => handleLoadFromPath(rp.path)}
                      className="flex w-full items-center justify-between rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-left text-xs transition hover:border-teal-500/50"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-200">
                          {rp.name}
                        </p>
                        <p className="truncate font-mono text-[10px] text-slate-500">
                          {rp.path}
                        </p>
                      </div>
                      <span className="ml-2 shrink-0 text-[10px] text-slate-500">
                        {rp.updatedAt}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {diskFiles.length > 0 && (
          <div className="mt-5 rounded-xl border border-slate-800 bg-slate-950 p-4">
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-teal-300">
              Real Files Found on Disk ({diskFiles.length})
            </h4>
            <div className="max-h-40 space-y-1 overflow-y-auto font-mono text-[11px]">
              {diskFiles.map((df) => (
                <div
                  key={df.full_path}
                  className="flex items-center justify-between rounded bg-slate-900 px-2.5 py-1 text-slate-300"
                >
                  <span className="truncate">
                    <span className="text-teal-400">{df.folder}/</span>
                    {df.name}
                  </span>
                  <span className="ml-2 shrink-0 text-slate-500">
                    {(df.size_bytes / 1024).toFixed(0)} KB
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
