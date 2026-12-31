import React from "react";
import type { OnMount } from "@monaco-editor/react";
import { WorkspaceEditorGroup } from "./WorkspaceEditorGroup";
import type { OpenEditorTab } from "./workspaceHelpers";
import type { ProjectTreeNode } from "../../utils/tauri";

interface WorkspaceSplitHostProps {
  splitContainerRef: React.RefObject<HTMLDivElement | null>;
  splitDirection: "horizontal" | "vertical";
  splitCompareEnabled: boolean;
  splitPercent: number;
  isDraggingSash: boolean;
  openTabs: OpenEditorTab[];
  leftTabs: OpenEditorTab[];
  rightTabs: OpenEditorTab[];
  activeTab: OpenEditorTab | null;
  compareTab: OpenEditorTab | null;
  compareTabPath: string | null;
  focusedGroup: "left" | "right";
  dragHoverGroup: "left" | "right" | null;
  language: "en" | "bn";
  editorFontSize: number;
  minimapEnabled: boolean;
  wordWrapEnabled: boolean;
  mdViewMode: "edit" | "split" | "preview";
  setFocusedGroup: (g: "left" | "right") => void;
  setActiveTabPath: (p: string) => void;
  setRightActiveTabPath: (p: string) => void;
  setCompareTabPath: (p: string) => void;
  setSplitCompareEnabled: (v: boolean) => void;
  setSplitDirection: React.Dispatch<React.SetStateAction<"horizontal" | "vertical">>;
  setTabGroupMap: React.Dispatch<React.SetStateAction<Record<string, "left" | "right">>>;
  setDragHoverGroup: (g: "left" | "right" | null) => void;
  setMdViewMode: (m: "edit" | "split" | "preview") => void;
  closeTab: (path: string) => void;
  saveTabByPath: (path: string) => Promise<void>;
  updateTabContentByPath: (path: string, val: string) => void;
  moveTabToGroup: (path: string, target: "left" | "right") => void;
  openFileInGroup: (node: ProjectTreeNode, group: "left" | "right") => Promise<void>;
  startDragResize: (kind: "left" | "split" | "right", e: React.MouseEvent) => void;
  swapSplitPanes: () => void;
  handleMonacoMount: OnMount;
}

export const WorkspaceSplitHost: React.FC<WorkspaceSplitHostProps> = ({
  splitContainerRef,
  splitDirection,
  splitCompareEnabled,
  splitPercent,
  isDraggingSash,
  openTabs,
  leftTabs,
  rightTabs,
  activeTab,
  compareTab,
  compareTabPath,
  focusedGroup,
  dragHoverGroup,
  language,
  editorFontSize,
  minimapEnabled,
  wordWrapEnabled,
  mdViewMode,
  setFocusedGroup,
  setActiveTabPath,
  setRightActiveTabPath,
  setCompareTabPath,
  setSplitCompareEnabled,
  setSplitDirection,
  setTabGroupMap,
  setDragHoverGroup,
  setMdViewMode,
  closeTab,
  saveTabByPath,
  updateTabContentByPath,
  moveTabToGroup,
  openFileInGroup,
  startDragResize,
  swapSplitPanes,
  handleMonacoMount,
}) => {
  return (
    <div
      ref={splitContainerRef}
      className={`relative flex min-h-0 flex-1 overflow-hidden ${
        splitDirection === "vertical" ? "flex-col" : "flex-row"
      }`}
    >
      {isDraggingSash && (
        <div
          className="fixed inset-0 z-50"
          style={{
            cursor: splitDirection === "vertical" ? "row-resize" : "col-resize",
          }}
        />
      )}
      <WorkspaceEditorGroup
        groupId="left"
        tabs={leftTabs}
        activeTab={activeTab}
        isFocused={focusedGroup === "left"}
        isDragOver={dragHoverGroup === "left"}
        showSplitControls={true}
        splitCompareEnabled={splitCompareEnabled}
        splitDirection={splitDirection}
        language={language}
        editorFontSize={editorFontSize}
        minimapEnabled={minimapEnabled}
        wordWrapEnabled={wordWrapEnabled}
        mdViewMode={mdViewMode}
        style={
          splitCompareEnabled
            ? splitDirection === "vertical"
              ? { height: `${splitPercent}%`, width: "100%", flexShrink: 0 }
              : { width: `${splitPercent}%`, height: "100%", flexShrink: 0 }
            : { width: "100%", height: "100%", flex: 1 }
        }
        onFocus={() => setFocusedGroup("left")}
        onSelectTab={(path) => {
          setFocusedGroup("left");
          setActiveTabPath(path);
        }}
        onCloseTab={closeTab}
        onSaveTab={(path) => void saveTabByPath(path)}
        onChangeContent={updateTabContentByPath}
        onMoveTab={moveTabToGroup}
        onDropExplorerFile={(node, target) => void openFileInGroup(node, target)}
        onDragHoverChange={setDragHoverGroup}
        onToggleSplit={(dir) => {
          if (dir) setSplitDirection(dir);
          setSplitCompareEnabled(true);
          if (!compareTabPath) {
            const other = openTabs.find((t) => t.node.path !== activeTab?.node.path);
            if (other) {
              setCompareTabPath(other.node.path);
              setRightActiveTabPath(other.node.path);
              setTabGroupMap((prev) => ({ ...prev, [other.node.path]: "right" }));
            }
          }
        }}
        onMonacoMount={handleMonacoMount}
        onToggleMdMode={setMdViewMode}
      />
      {splitCompareEnabled && (
        <>
          <div
            role="separator"
            aria-orientation={splitDirection === "vertical" ? "horizontal" : "vertical"}
            onMouseDown={(e) => startDragResize("split", e)}
            className={
              splitDirection === "vertical"
                ? "h-[5px] w-full shrink-0 cursor-row-resize transition hover:bg-teal-500"
                : "h-full w-[5px] shrink-0 cursor-col-resize transition hover:bg-teal-500"
            }
            style={{ backgroundColor: isDraggingSash ? "#14b8a6" : "#2b2b2b" }}
            title={
              language === "bn"
                ? "টেনে ছোট-বড় করুন; একদম প্রান্তে টানলে পেনটি বন্ধ হবে"
                : "Drag to resize; drag to either edge to close that pane"
            }
          />
          <WorkspaceEditorGroup
            groupId="right"
            tabs={rightTabs}
            activeTab={compareTab}
            isFocused={focusedGroup === "right"}
            isDragOver={dragHoverGroup === "right"}
            showSplitControls={false}
            splitCompareEnabled={splitCompareEnabled}
            splitDirection={splitDirection}
            language={language}
            editorFontSize={editorFontSize}
            minimapEnabled={minimapEnabled}
            wordWrapEnabled={wordWrapEnabled}
            mdViewMode={mdViewMode}
            style={{ flex: 1 }}
            onFocus={() => setFocusedGroup("right")}
            onSelectTab={(path) => {
              setFocusedGroup("right");
              setRightActiveTabPath(path);
              setCompareTabPath(path);
            }}
            onCloseTab={closeTab}
            onSaveTab={(path) => void saveTabByPath(path)}
            onChangeContent={updateTabContentByPath}
            onMoveTab={moveTabToGroup}
            onDropExplorerFile={(node, target) => void openFileInGroup(node, target)}
            onDragHoverChange={setDragHoverGroup}
            onToggleSplitDirection={() =>
              setSplitDirection((d) => (d === "horizontal" ? "vertical" : "horizontal"))
            }
            onSwapPanes={swapSplitPanes}
            onCloseGroup={() => setSplitCompareEnabled(false)}
            onMonacoMount={handleMonacoMount}
            onToggleMdMode={setMdViewMode}
          />
        </>
      )}
    </div>
  );
};
