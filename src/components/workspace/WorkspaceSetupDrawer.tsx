import { FolderPlus } from "lucide-react";
import React from "react";
import { FolderOpen, Folder, Film, Download, Upload, X } from "lucide-react";
import { FOLDER_STRUCTURE } from "./workspaceHelpers";

export const WorkspaceSetupDrawer: React.FC<any> = ({
  activeProjectPath,
  baseDir,
  fileInputRef,
  handleBackupJson,
  handleCreate,
  handleLoadFromPath,
  handleOpenOrInitFolder,
  importJsonFile,
  loadPath,
  newName,
  recentProjects,
  setBaseDir,
  setLoadPath,
  setNewName,
  setShowSetupDrawer,
  showSetupDrawer,
}) => {
  return (
    <>
      {showSetupDrawer && (
        <div
          className="grid shrink-0 gap-4 border-b p-3.5 lg:grid-cols-2"
          style={{ backgroundColor: "#252526", borderColor: "#2b2b2b" }}
        >
          <form onSubmit={handleCreate} className="space-y-2">
            <div className="flex items-center justify-between">
              <h3
                className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "#2dd4bf" }}
              >
                <FolderPlus className="h-3.5 w-3.5" />
                Create New Project Folder on Disk
              </h3>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Project Name"
                required
                className="rounded border px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={baseDir}
                onChange={(e) => setBaseDir(e.target.value)}
                placeholder="~/Movies/AI-Film-Studio"
                required
                className="rounded border px-2.5 py-1.5 font-mono text-[11px]"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-mono text-[10px]" style={{ color: "#9ca3af" }}>
                Auto-creates {FOLDER_STRUCTURE.length} folders + project.json
              </span>
              <button
                type="submit"
                className="shrink-0 rounded px-3 py-1 text-xs font-semibold"
                style={{ backgroundColor: "#14b8a6", color: "#0b1118" }}
              >
                Create Folder
              </button>
            </div>
          </form>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3
                className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "#2dd4bf" }}
              >
                <FolderOpen className="h-3.5 w-3.5" />
                Open Existing Project / Drop JSON
              </h3>
              <button
                type="button"
                onClick={() => setShowSetupDrawer(false)}
                className="rounded p-0.5"
                style={{ color: "#9ca3af" }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={loadPath}
                onChange={(e) => setLoadPath(e.target.value)}
                placeholder="~/Movies/AI-Film-Studio/my-project"
                className="flex-1 rounded border px-2.5 py-1.5 font-mono text-[11px]"
              />
              <button
                type="button"
                onClick={() => handleLoadFromPath(loadPath)}
                className="rounded px-3 py-1.5 text-xs font-semibold"
                style={{ backgroundColor: "#14b8a6", color: "#0b1118" }}
              >
                Load
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) importJsonFile(f);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px]"
                style={{
                  backgroundColor: "#2d2d30",
                  borderColor: "#3c3c3c",
                  color: "#5eead4",
                }}
              >
                <Upload className="h-3 w-3" />
                Import project.json
              </button>
              <button
                type="button"
                onClick={handleBackupJson}
                className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px]"
                style={{
                  backgroundColor: "#2d2d30",
                  borderColor: "#3c3c3c",
                  color: "#e5e7eb",
                }}
              >
                <Download className="h-3 w-3" />
                Backup JSON
              </button>
              {recentProjects.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  {recentProjects.slice(0, 6).map((rp: any) => {
                    const isCurrent = rp.path === activeProjectPath;
                    return (
                      <button
                        key={rp.path}
                        type="button"
                        onClick={() => void handleOpenOrInitFolder(rp.path)}
                        title={rp.path}
                        className="rounded border px-2 py-0.5 font-mono text-[10px] transition hover:brightness-110"
                        style={{
                          backgroundColor: isCurrent ? "rgba(20,184,166,0.2)" : "#2d2d30",
                          borderColor: isCurrent ? "rgba(20,184,166,0.5)" : "#3c3c3c",
                          color: isCurrent ? "#5eead4" : "#d4d4d4",
                        }}
                      >
                        {rp.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
