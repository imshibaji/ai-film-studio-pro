import React from "react";
import { FolderOpen, Search, Columns2, PanelRight } from "lucide-react";

export const WorkspaceActivityBar: React.FC<any> = ({
  activeTabPath,
  compareTabPath,
  explorerOpen,
  openTabs,
  rightPanelOpen,
  setCompareTabPath,
  setExplorerOpen,
  setQuickOpenVisible,
  setRightPanelOpen,
  setSplitCompareEnabled,
  splitCompareEnabled,
}) => {
  return (
    <>
      {/* Authentic VS Code Activity Bar (42px vertical icon rail — protected in BOTH Day & Night mode) */}
      <div
        className="vscode-activity-bar flex w-[42px] shrink-0 flex-col items-center gap-1 border-r py-2"
        style={{ backgroundColor: "#181818", borderColor: "#2b2b2b" }}
      >
        <button
          type="button"
          onClick={() => setExplorerOpen((o: any) => !o)}
          title="Toggle Explorer Sidebar"
          className={`vscode-ab-btn relative flex h-9 w-full items-center justify-center transition ${explorerOpen ? "is-active" : ""}`}
          style={{ color: explorerOpen ? "#2dd4bf" : "#a1a1aa" }}
        >
          {explorerOpen && (
            <span className="absolute left-0 top-1 bottom-1 w-0.5 bg-teal-400" />
          )}
          <FolderOpen className="h-[18px] w-[18px]" />
        </button>
        <button
          type="button"
          onClick={() => setQuickOpenVisible(true)}
          title="Quick Open File (Ctrl+P)"
          className="vscode-ab-btn flex h-9 w-full items-center justify-center transition"
          style={{ color: "#a1a1aa" }}
        >
          <Search className="h-[18px] w-[18px]" />
        </button>
        <button
          type="button"
          onClick={() => {
            setSplitCompareEnabled((prev: any) => {
              const next = !prev;
              if (next && !compareTabPath) {
                const other = openTabs.find((t: any) => t.node.path !== activeTabPath);
                if (other) setCompareTabPath(other.node.path);
              }
              return next;
            });
          }}
          title="Split Editor Right"
          className={`vscode-ab-btn relative flex h-9 w-full items-center justify-center transition ${splitCompareEnabled ? "is-active" : ""}`}
          style={{ color: splitCompareEnabled ? "#2dd4bf" : "#a1a1aa" }}
        >
          {splitCompareEnabled && (
            <span className="absolute left-0 top-1 bottom-1 w-0.5 bg-teal-400" />
          )}
          <Columns2 className="h-[18px] w-[18px]" />
        </button>
        <button
          type="button"
          onClick={() => setRightPanelOpen((o: any) => !o)}
          title="Toggle Right Inspector / Live Preview"
          className={`vscode-ab-btn relative flex h-9 w-full items-center justify-center transition ${rightPanelOpen ? "is-active" : ""}`}
          style={{ color: rightPanelOpen ? "#2dd4bf" : "#a1a1aa" }}
        >
          {rightPanelOpen && (
            <span className="absolute left-0 top-1 bottom-1 w-0.5 bg-teal-400" />
          )}
          <PanelRight className="h-[18px] w-[18px]" />
        </button>
      </div>
    </>
  );
};
