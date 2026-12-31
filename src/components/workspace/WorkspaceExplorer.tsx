import React from "react";
import { RefreshCw, Search, RotateCcw } from "lucide-react";
import { collectAllDirPaths } from "./workspaceHelpers";

export const WorkspaceExplorer: React.FC<any> = ({
  explorerOpen,
  handleResetProjectStructure,
  language,
  leftSidebarWidth,
  rawTree,
  refreshTree,
  renderTreeNodes,
  searchQuery,
  setExpandedDirs,
  setSearchQuery,
  visibleTree,
}) => {
  return (
    <>
        {/* Left Explorer Sidebar (Resizable & Collapsible) */}
        {explorerOpen && (
        <div
          className="vscode-sidebar flex shrink-0 flex-col border-r"
          style={{ width: `${leftSidebarWidth}px` }}
        >
          <div
            className="flex items-center justify-between border-b px-3 py-2"
            style={{ borderColor: "#2b2b2b" }}
          >
            <span
              className="text-[10.5px] font-bold uppercase tracking-widest"
              style={{ color: "#bbbbbb" }}
            >
              Explorer
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void handleResetProjectStructure()}
                title={language === "bn" ? "ফোল্ডার স্ট্রাকচার রিসেট / মিসিং ফোল্ডার তৈরি" : "Reset / repair folder structure"}
                className="rounded p-1 hover:bg-white/10"
                style={{ color: "#cccccc" }}
              >
                <RotateCcw className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => refreshTree()}
                className="rounded p-1 hover:bg-white/10"
                style={{ color: "#cccccc" }}
                title="Refresh folder tree"
              >
                <RefreshCw className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setExpandedDirs(new Set(collectAllDirPaths(rawTree)))}
                className="rounded px-1.5 text-xs hover:bg-white/10"
                style={{ color: "#cccccc" }}
                title="Expand all"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => setExpandedDirs(new Set())}
                className="rounded px-1.5 text-xs hover:bg-white/10"
                style={{ color: "#cccccc" }}
                title="Collapse all"
              >
                −
              </button>
            </div>
          </div>

          <div className="border-b px-2 py-2" style={{ borderColor: "#2b2b2b" }}>
            <div
              className="flex items-center gap-1.5 rounded border px-2 py-1"
              style={{ backgroundColor: "#2d2d30", borderColor: "#3c3c3c" }}
            >
              <Search className="h-3 w-3 shrink-0" style={{ color: "#9ca3af" }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter files..."
                className="w-full border-0 bg-transparent p-0 font-mono text-[11px] focus:outline-none"
                style={{ border: "none", backgroundColor: "transparent" }}
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto py-1">
            {visibleTree.length === 0 ? (
              <p className="px-3 py-4 text-[11px]" style={{ color: "#9ca3af" }}>
                No matching files.
              </p>
            ) : (
              renderTreeNodes(visibleTree)
            )}
          </div>
        </div>

        )}
    </>
  );
};
