import React from "react";
import { FolderOpen, Copy, Trash2 } from "lucide-react";
import { VsCodeQuickOpenModal } from ".././VsCodeQuickOpenModal";

export const WorkspaceStatusBar: React.FC<any> = ({
  onLog,
  activeProjectName,
  activeTab,
  contextMenu,
  flattenFiles,
  focusedGroup,
  handleDeleteNode,
  language,
  openFileInGroup,
  openFileNode,
  quickOpenVisible,
  rawTree,
  rightPanelOpen,
  setContextMenu,
  setQuickOpenVisible,
  setRightPanelOpen,
  wordWrapEnabled,
}) => {
  return (
    <>
      {/* Authentic Slim VS Code Bottom Status Bar (fixed h-6) */}
      <div
        className="flex h-6 shrink-0 items-center justify-between border-t px-3 font-mono text-[10.5px]"
        style={{ backgroundColor: "#181818", borderColor: "#2b2b2b", color: "#cccccc" }}
      >
        <div className="flex items-center gap-3 truncate">
          <span className="font-bold">{activeProjectName}</span>
          {activeTab && <span className="truncate opacity-90">{activeTab.node.rel_path}</span>}
          {activeTab && (
            <span className="hidden opacity-85 sm:inline">
              Ln {(activeTab.content ?? "").split("\n").length} · Ch {(activeTab.content ?? "").length}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className="hidden sm:inline">UTF-8</span>
          <span>Wrap: {wordWrapEnabled ? "ON" : "OFF"}</span>
          <button
            type="button"
            onClick={() => setQuickOpenVisible(true)}
            className="hidden underline-offset-2 hover:underline md:inline"
          >
            Ctrl+P Quick Open
          </button>
          <button
            type="button"
            onClick={() => setRightPanelOpen((o: any) => !o)}
            className="underline-offset-2 hover:underline"
          >
            {rightPanelOpen ? "Hide Inspector" : "Inspector"}
          </button>
        </div>
      </div>

      <VsCodeQuickOpenModal
        isOpen={quickOpenVisible}
        files={flattenFiles(rawTree)}
        targetGroup={focusedGroup}
        onClose={() => setQuickOpenVisible(false)}
        onSelectFile={(node, group) => void openFileInGroup(node, group)}
      />

      {/* Explorer Right-Click Context Menu */}
      {contextMenu && (
        <div
          className="fixed z-[100] min-w-[180px] overflow-hidden rounded-lg border py-1 shadow-2xl"
          style={{
            top: contextMenu.y,
            left: contextMenu.x,
            backgroundColor: "#1f242c",
            borderColor: "#3c3c3c",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              const target = contextMenu.node;
              setContextMenu(null);
              void openFileNode(target);
            }}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-slate-200 hover:bg-white/10"
          >
            <FolderOpen className="h-3.5 w-3.5 text-teal-400" />
            {language === "bn" ? "ওপেন করুন" : "Open"}
          </button>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(contextMenu.node.rel_path);
              setContextMenu(null);
              onLog("info", "Project", `Copied path: ${contextMenu.node.rel_path}`);
            }}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-slate-200 hover:bg-white/10"
          >
            <Copy className="h-3.5 w-3.5 text-slate-400" />
            {language === "bn" ? "পাথ কপি করুন" : "Copy Relative Path"}
          </button>
          <div className="my-1 border-t border-white/10" />
          <button
            type="button"
            onClick={() => void handleDeleteNode(contextMenu.node)}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-rose-400 hover:bg-rose-500/15"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {language === "bn" ? "ডিলিট করুন" : "Delete from Disk"}
          </button>
        </div>
      )}
    </>
  );
};
