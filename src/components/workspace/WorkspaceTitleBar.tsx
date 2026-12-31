import { openProjectFolder, openSystemTerminal } from "../../utils/tauri";
import { FolderPlus, FolderSync,
} from "lucide-react";
import React from "react";
import { FolderOpen, Folder, Save, HardDrive, ExternalLink, Terminal, Maximize2, Minimize2 } from "lucide-react";

export const WorkspaceTitleBar: React.FC<any> = ({
  onOpenTerminalDrawer,
  activeProjectName,
  activeProjectPath,
  handleNewProject,
  handlePickFolder,
  handleSaveManifest,
  isDropActive,
  isFullscreen,
  language,
  setErrorMsg,
  setIsFullscreen,
  onOpenFolderRename,
  setShowSetupDrawer,
}) => {
  return (
    <>
      {/* Integrated VS Code Title / Action Bar */}
      <div
        className="vscode-titlebar flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5"
        style={{ backgroundColor: "#252526", borderColor: "#2b2b2b" }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <HardDrive className="h-4 w-4 shrink-0" style={{ color: "#2dd4bf" }} />
          <span className="truncate text-xs font-semibold" style={{ color: "#f3f4f6" }}>
            {activeProjectName}
          </span>
          <span
            className="hidden truncate font-mono text-[10.5px] md:inline"
            style={{ color: "#9ca3af" }}
          >
            {activeProjectPath || (language === "bn" ? "ওয়েব প্রিভিউ মোড" : "Preview Mode")}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              void (handleNewProject ? handleNewProject() : setShowSetupDrawer((s: any) => !s));
            }}
            className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold transition"
            style={{ backgroundColor: "#0d9488", color: "#ffffff" }}
            title={
              language === "bn"
                ? "ফাইল এক্সপ্লোরার খুলে নতুন ফাঁকা ফোল্ডার তৈরি বা সিলেক্ট করে ফ্রেশ প্রজেক্ট শুরু করুন"
                : "Open OS file explorer to create/select a fresh empty folder for a new project"
            }
          >
            <FolderPlus className="h-3.5 w-3.5" />
            {language === "bn" ? "নতুন প্রজেক্ট" : "New Project"}
          </button>
          <button
            type="button"
            onClick={() => {
              void handlePickFolder();
            }}
            className="inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-semibold transition"
            style={{
              backgroundColor: "#0f766e",
              borderColor: "#14b8a6",
              color: "#ffffff",
            }}
            title={
              language === "bn"
                ? "কম্পিউটার থেকে পুরনো প্রজেক্ট ফোল্ডার ওপেন করুন"
                : "Open an existing project folder from disk"
            }
          >
            <FolderOpen className="h-3.5 w-3.5" />
            {language === "bn" ? "ওপেন প্রজেক্ট" : "Open Project"}
          </button>
          <button
            type="button"
            onClick={handleSaveManifest}
            className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold transition"
            style={{ backgroundColor: "#059669", color: "#ffffff" }}
          >
            <Save className="h-3.5 w-3.5" />
            {language === "bn" ? "সেভ স্টেট" : "Save State"}
          </button>
          {activeProjectPath && (
            <button
              type="button"
              onClick={() =>
                openProjectFolder(activeProjectPath).catch((e: any) => setErrorMsg(String(e)))
              }
              className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium"
              style={{
                backgroundColor: "#2d2d30",
                borderColor: "#3c3c3c",
                color: "#5eead4",
              }}
            >
              <ExternalLink className="h-3 w-3" />
              Finder
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              openSystemTerminal(activeProjectPath || undefined).catch((e: any) =>
                setErrorMsg(String(e))
              )
            }
            className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium"
            style={{
              backgroundColor: "#2d2d30",
              borderColor: "#3c3c3c",
              color: "#e5e7eb",
            }}
          >
            <Terminal className="h-3 w-3" />
            OS Shell
          </button>
          <button
            type="button"
            onClick={onOpenTerminalDrawer}
            className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium"
            style={{
              backgroundColor: "#2d2d30",
              borderColor: "#3c3c3c",
              color: "#e5e7eb",
            }}
          >
            <Terminal className="h-3 w-3" style={{ color: "#2dd4bf" }} />
            Terminal
          </button>
          {onOpenFolderRename && (
            <button
              type="button"
              onClick={onOpenFolderRename}
              className="rounded border p-1"
              style={{ backgroundColor: "#2d2d30", borderColor: "#3c3c3c", color: "#5eead4" }}
              title="Safe Folder Rename & Legacy Migration"
            >
              <FolderSync className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsFullscreen((f: any) => !f)}
            className="rounded border p-1"
            style={{
              backgroundColor: "#2d2d30",
              borderColor: "#3c3c3c",
              color: "#e5e7eb",
            }}
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Editor"}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Drag & Drop Banner */}
      {isDropActive && (
        <div
          className="px-4 py-2 text-center text-xs font-semibold"
          style={{ backgroundColor: "#0d9488", color: "#ffffff" }}
        >
          {language === "bn"
            ? "যেকোনো ফোল্ডার বা project.json এখানে ছাড়ুন — প্রজেক্ট ওপেন হবে অথবা নতুন প্রজেক্ট তৈরি হবে!"
            : "Drop any folder (or project.json) here — opens existing project or initializes a new one automatically!"}
        </div>
      )}

    </>
  );
};
