import { Map as MapIcon } from "lucide-react";
import React from "react";
import { Search, X, PanelRight, WrapText, ArrowRight } from "lucide-react";
import { renderFileIcon } from "./workspaceHelpers";
import { ProjectTreeNode } from "../../utils/tauri";

export const WorkspaceTabBar: React.FC<any> = ({
  activeTabPath,
  closeTab,
  dragHoverGroup,
  leftTabs,
  minimapEnabled,
  moveTabToGroup,
  openFileInGroup,
  openTabs,
  rightPanelOpen,
  setActiveTabPath,
  setDragHoverGroup,
  setEditorFontSize,
  setFocusedGroup,
  setMinimapEnabled,
  setQuickOpenVisible,
  setRightPanelOpen,
  setSelectedFolder,
  setWordWrapEnabled,
  wordWrapEnabled,
}) => {
  return (
    <>
          {/* VS Code Top Controls + Left Group Tab Bar (Drop Target) */}
          <div
            className="flex shrink-0 items-center justify-between border-b"
            style={{
              backgroundColor: dragHoverGroup === "left" ? "rgba(20,184,166,0.12)" : "#252526",
              borderColor: dragHoverGroup === "left" ? "#14b8a6" : "#2b2b2b",
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragHoverGroup("left");
            }}
            onDragLeave={() => setDragHoverGroup(null)}
            onDrop={(e) => {
              e.preventDefault();
              setDragHoverGroup(null);
              const tabPath = e.dataTransfer.getData("application/x-afas-tab");
              const fileJson = e.dataTransfer.getData("application/x-afas-file");
              if (tabPath) moveTabToGroup(tabPath, "left");
              else if (fileJson) {
                try {
                  void openFileInGroup(JSON.parse(fileJson) as ProjectTreeNode, "left");
                } catch {}
              }
            }}
          >
            <div className="flex min-w-0 flex-1 items-center overflow-x-auto">
              {(leftTabs.length > 0 ? leftTabs : openTabs).map((t: any) => {
                const isActive = t.node.path === activeTabPath;
                const dirty = t.content !== t.originalContent;
                return (
                  <div
                    key={t.node.path}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("application/x-afas-tab", t.node.path);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onClick={() => {
                      setSelectedFolder(null);
                      setActiveTabPath(t.node.path);
                      setFocusedGroup("left");
                    }}
                    className="group flex shrink-0 cursor-pointer items-center gap-1.5 border-r px-3 py-2 text-[11.5px]"
                    style={{
                      backgroundColor: isActive ? "#1e1e1e" : "#2d2d2d",
                      borderRightColor: "#252526",
                      borderTop: isActive ? "2px solid #14b8a6" : "2px solid transparent",
                      color: isActive ? "#ffffff" : "#b3b3b3",
                    }}
                  >
                    {renderFileIcon(t.node)}
                    <span className="font-mono">{t.node.name}</span>
                    {dirty && (
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: "#fbbf24" }}
                      />
                    )}
                    <button
                      type="button"
                      onClick={(e) => closeTab(t.node.path, e)}
                      className="ml-1 rounded p-0.5 hover:bg-white/15"
                      style={{ color: "#9ca3af" }}
                    >
                      <X className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveTabToGroup(t.node.path, "right");
                      }}
                      title="Move tab to Right Split Group"
                      className="hidden rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-teal-300 group-hover:inline-flex"
                    >
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="flex shrink-0 items-center gap-1 px-2">
              <button
                type="button"
                onClick={() => setQuickOpenVisible(true)}
                title="Quick Open File (Ctrl+P)"
                className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-slate-100"
              >
                <Search className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setWordWrapEnabled((w: any) => !w)}
                title="Toggle Word Wrap"
                className={`rounded p-1 hover:bg-white/10 ${wordWrapEnabled ? "text-teal-300" : "text-slate-400"}`}
              >
                <WrapText className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setMinimapEnabled((m: any) => !m)}
                title="Toggle Minimap"
                className={`rounded p-1 hover:bg-white/10 ${minimapEnabled ? "text-teal-300" : "text-slate-400"}`}
              >
                <MapIcon className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setEditorFontSize((s: any) => Math.max(11, s - 1))}
                title="Decrease Font Size"
                className="rounded px-1 text-[10px] font-bold text-slate-400 hover:bg-white/10 hover:text-slate-100"
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => setEditorFontSize((s: any) => Math.min(20, s + 1))}
                title="Increase Font Size"
                className="rounded px-1 text-[10px] font-bold text-slate-400 hover:bg-white/10 hover:text-slate-100"
              >
                A+
              </button>
              <button
                type="button"
                onClick={() => setRightPanelOpen((o: any) => !o)}
                title="Toggle Right Inspector / Live Preview Panel"
                className={`rounded p-1 hover:bg-white/10 ${rightPanelOpen ? "text-teal-300" : "text-slate-400"}`}
              >
                <PanelRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

    </>
  );
};
