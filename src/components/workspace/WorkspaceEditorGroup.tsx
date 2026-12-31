import React from "react";
import Editor, { type OnMount } from "@monaco-editor/react";
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  File as FileIcon,
  Music,
  Save,
  SplitSquareHorizontal,
  SplitSquareVertical,
  X,
} from "lucide-react";
import {
  getFileKind,
  getMonacoLanguage,
  renderFileIcon,
  type OpenEditorTab,
} from "./workspaceHelpers";
import { renderMarkdownToHtml } from "../../utils/markdown";
import { getLocalMediaUrl, type ProjectTreeNode } from "../../utils/tauri";

interface WorkspaceEditorGroupProps {
  groupId: "left" | "right";
  tabs: OpenEditorTab[];
  activeTab: OpenEditorTab | null;
  isFocused: boolean;
  isDragOver: boolean;
  showSplitControls: boolean;
  splitCompareEnabled: boolean;
  splitDirection: "horizontal" | "vertical";
  language: "en" | "bn";
  editorFontSize: number;
  minimapEnabled: boolean;
  wordWrapEnabled: boolean;
  mdViewMode: "edit" | "split" | "preview";
  style?: React.CSSProperties;
  onFocus: () => void;
  onSelectTab: (path: string) => void;
  onCloseTab: (path: string) => void;
  onSaveTab: (path: string) => void;
  onChangeContent: (path: string, value: string) => void;
  onMoveTab: (path: string, target: "left" | "right") => void;
  onDropExplorerFile: (node: ProjectTreeNode, target: "left" | "right") => void;
  onDragHoverChange: (group: "left" | "right" | null) => void;
  onToggleSplit?: (dir?: "horizontal" | "vertical") => void;
  onToggleSplitDirection?: () => void;
  onSwapPanes?: () => void;
  onCloseGroup?: () => void;
  onMonacoMount?: OnMount;
  onToggleMdMode?: (mode: "edit" | "split" | "preview") => void;
}

export const WorkspaceEditorGroup: React.FC<WorkspaceEditorGroupProps> = ({
  groupId,
  tabs,
  activeTab,
  isFocused,
  isDragOver,
  showSplitControls,
  splitCompareEnabled,
  splitDirection,
  language,
  editorFontSize,
  minimapEnabled,
  wordWrapEnabled,
  mdViewMode,
  style,
  onFocus,
  onSelectTab,
  onCloseTab,
  onSaveTab,
  onChangeContent,
  onMoveTab,
  onDropExplorerFile,
  onDragHoverChange,
  onToggleSplit,
  onToggleSplitDirection,
  onSwapPanes,
  onCloseGroup,
  onMonacoMount,
  onToggleMdMode,
}) => {
  const kind = activeTab ? getFileKind(activeTab.node.ext) : null;
  const isDirty = activeTab ? activeTab.content !== activeTab.originalContent : false;
  const mediaUrl =
    activeTab && !activeTab.node.path.startsWith("virtual://")
      ? getLocalMediaUrl(activeTab.node.path)
      : "";

  const handleCopy = () => {
    if (!activeTab?.content) return;
    navigator.clipboard.writeText(activeTab.content).catch(() => {});
  };

  return (
    <div
      className="flex min-h-0 min-w-0 flex-col overflow-hidden"
      style={{
        backgroundColor: isDragOver ? "rgba(20, 184, 166, 0.08)" : "#1e1e1e",
        outline: isDragOver ? "1px solid #14b8a6" : "none",
        ...style,
      }}
      onMouseDown={onFocus}
      onDragOver={(e) => {
        e.preventDefault();
        onDragHoverChange(groupId);
      }}
      onDragLeave={() => onDragHoverChange(null)}
      onDrop={(e) => {
        e.preventDefault();
        onDragHoverChange(null);
        const tabPath = e.dataTransfer.getData("application/x-afas-tab");
        const fileJson = e.dataTransfer.getData("application/x-afas-file");
        if (tabPath) {
          onMoveTab(tabPath, groupId);
        } else if (fileJson) {
          try {
            onDropExplorerFile(JSON.parse(fileJson) as ProjectTreeNode, groupId);
          } catch {
            // ignore invalid drag payload
          }
        }
      }}
    >
      {/* Group Tab Bar (exact VS Code chrome) */}
      <div
        className="flex h-[35px] shrink-0 items-stretch justify-between overflow-hidden border-b"
        style={{ backgroundColor: "#252526", borderColor: "#2b2b2b" }}
      >
        <div className="flex min-w-0 flex-1 items-stretch overflow-x-auto">
          {tabs.map((tab) => {
            const selected = activeTab?.node.path === tab.node.path;
            const dirty = tab.content !== tab.originalContent;
            return (
              <div
                key={tab.node.path}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("application/x-afas-tab", tab.node.path);
                }}
                onClick={() => onSelectTab(tab.node.path)}
                className="group flex shrink-0 cursor-pointer items-center gap-1.5 border-r px-3 text-[12px] select-none"
                style={{
                  backgroundColor: selected ? "#1e1e1e" : "#2d2d30",
                  borderColor: "#252526",
                  borderTop: selected
                    ? `2px solid ${isFocused ? "#14b8a6" : "#52525b"}`
                    : "2px solid transparent",
                  color: selected ? "#f3f4f6" : "#9ca3af",
                }}
              >
                <span className="flex shrink-0 items-center">
                  {renderFileIcon(tab.node)}
                </span>
                <span className="max-w-[160px] truncate font-mono text-[11.5px]">
                  {tab.node.name}
                </span>
                {dirty && (
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: "#2dd4bf" }}
                    title="Unsaved changes"
                  />
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.node.path);
                  }}
                  className="ml-0.5 rounded p-0.5 opacity-60 transition hover:opacity-100"
                  style={{
                    backgroundColor: "transparent",
                    color: selected ? "#e5e7eb" : "#9ca3af",
                  }}
                  title="Close tab"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Right-aligned VS Code Editor Group Actions */}
        <div
          className="flex shrink-0 items-center gap-1 border-l px-2"
          style={{ backgroundColor: "#252526", borderColor: "#2b2b2b" }}
        >
          {showSplitControls && onToggleSplit && !splitCompareEnabled && (
            <>
              <button
                type="button"
                onClick={() => onToggleSplit("horizontal")}
                className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[10.5px] font-medium transition hover:brightness-125"
                style={{
                  backgroundColor: "#2d2d30",
                  border: "1px solid #3c3c3c",
                  color: "#e5e7eb",
                }}
                title={language === "bn" ? "ডানে-বাঁয়ে স্প্লিট করুন (Split Right)" : "Split Editor Right (Left | Right)"}
              >
                <SplitSquareHorizontal className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onToggleSplit("vertical")}
                className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[10.5px] font-medium transition hover:brightness-125"
                style={{
                  backgroundColor: "#2d2d30",
                  border: "1px solid #3c3c3c",
                  color: "#e5e7eb",
                }}
                title={language === "bn" ? "ওপর-নিচে স্প্লিট করুন (Split Down)" : "Split Editor Down (Top / Bottom)"}
              >
                <SplitSquareVertical className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          {splitCompareEnabled && groupId === "right" && (
            <>
              {onToggleSplitDirection && (
                <button
                  type="button"
                  onClick={onToggleSplitDirection}
                  className="inline-flex items-center rounded px-1.5 py-1 text-[10.5px] font-medium transition hover:brightness-125"
                  style={{
                    backgroundColor: "#2d2d30",
                    border: "1px solid #3c3c3c",
                    color: "#e5e7eb",
                  }}
                  title={
                    splitDirection === "horizontal"
                      ? language === "bn"
                        ? "ওপর-নিচে স্প্লিট করুন"
                        : "Split Top / Bottom"
                      : language === "bn"
                        ? "ডানে-বাঁয়ে স্প্লিট করুন"
                        : "Split Left / Right"
                  }
                >
                  {splitDirection === "horizontal" ? (
                    <SplitSquareVertical className="h-3.5 w-3.5" />
                  ) : (
                    <SplitSquareHorizontal className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
              {onSwapPanes && (
                <button
                  type="button"
                  onClick={onSwapPanes}
                  className="inline-flex items-center gap-0.5 rounded px-1.5 py-1 text-[10px] font-medium transition hover:brightness-125"
                  style={{
                    backgroundColor: "#2d2d30",
                    border: "1px solid #3c3c3c",
                    color: "#e5e7eb",
                  }}
                  title={language === "bn" ? "পেন দুটি অদলবদল করুন" : "Swap Panes"}
                >
                  <ArrowLeft className="h-2.5 w-2.5" />
                  <ArrowRight className="h-2.5 w-2.5" />
                </button>
              )}
              {onCloseGroup && (
                <button
                  type="button"
                  onClick={onCloseGroup}
                  className="rounded p-1 transition hover:brightness-125"
                  style={{
                    backgroundColor: "#2d2d30",
                    border: "1px solid #3c3c3c",
                    color: "#e5e7eb",
                  }}
                  title={language === "bn" ? "স্প্লিট পেন বন্ধ করুন" : "Close Editor Group"}
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Group Breadcrumb Bar */}
      {activeTab && (
        <div
          className="flex h-[26px] shrink-0 items-center justify-between gap-2 border-b px-3 text-[11px]"
          style={{ backgroundColor: "#1e1e1e", borderColor: "#2b2b2b", color: "#9ca3af" }}
        >
          <div className="flex min-w-0 items-center gap-1 truncate font-mono">
            {activeTab.node.rel_path.split("/").map((part, idx, arr) => (
              <React.Fragment key={`${part}-${idx}`}>
                <span
                  style={{
                    color: idx === arr.length - 1 ? "#e5e7eb" : "#9ca3af",
                    fontWeight: idx === arr.length - 1 ? 500 : 400,
                  }}
                >
                  {part}
                </span>
                {idx < arr.length - 1 && <span style={{ color: "#6b7280" }}>›</span>}
              </React.Fragment>
            ))}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {kind === "text" &&
              activeTab.node.ext.toLowerCase() === "md" &&
              onToggleMdMode && (
                <div className="mr-1 inline-flex overflow-hidden rounded border" style={{ borderColor: "#3c3c3c" }}>
                  {(["edit", "split", "preview"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onToggleMdMode(m)}
                      className="px-1.5 py-0.5 text-[9.5px] font-semibold uppercase"
                      style={{
                        backgroundColor: mdViewMode === m ? "#0f766e" : "#2d2d30",
                        color: mdViewMode === m ? "#ffffff" : "#d1d5db",
                      }}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            {kind === "text" && (
              <>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium transition hover:brightness-125"
                  style={{
                    backgroundColor: "#2d2d30",
                    border: "1px solid #3c3c3c",
                    color: "#e5e7eb",
                  }}
                >
                  <Copy className="h-2.5 w-2.5" />
                  Copy
                </button>
                <button
                  type="button"
                  onClick={() => onSaveTab(activeTab.node.path)}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold transition hover:brightness-110"
                  style={{
                    backgroundColor: isDirty ? "#14b8a6" : "#2d2d30",
                    border: isDirty ? "1px solid #14b8a6" : "1px solid #3c3c3c",
                    color: isDirty ? "#0b1118" : "#e5e7eb",
                  }}
                >
                  <Save className="h-2.5 w-2.5" />
                  Save
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Group Content Body (supports ALL file kinds identically in BOTH panes!) */}
      <div className="min-h-0 flex-1 overflow-hidden">
        {!activeTab ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
            <FileIcon className="h-10 w-10" style={{ color: "#4b5563" }} />
            <p className="text-xs font-medium" style={{ color: "#9ca3af" }}>
              {language === "bn"
                ? "বাম Explorer থেকে যেকোনো ফাইল এখানে ড্র্যাগ করে ড্রপ করুন"
                : "Drag & drop any file from Explorer here, or Shift+Click a file"}
            </p>
          </div>
        ) : activeTab.loading ? (
          <div className="flex h-full items-center justify-center text-xs" style={{ color: "#9ca3af" }}>
            Loading file...
          </div>
        ) : activeTab.error ? (
          <div className="p-4 text-xs" style={{ color: "#fca5a5" }}>
            {activeTab.error}
          </div>
        ) : kind === "text" && activeTab.node.ext.toLowerCase() === "md" && mdViewMode !== "edit" ? (
          <div className="flex h-full min-h-0 w-full overflow-hidden">
            {mdViewMode === "split" && (
              <div className="h-full min-h-0 w-1/2 border-r" style={{ borderColor: "#2b2b2b" }}>
                <Editor
                  height="100%"
                  width="100%"
                  theme="vs-dark"
                  path={`${groupId}::${activeTab.node.path}`}
                  language="markdown"
                  value={activeTab.content ?? ""}
                  onChange={(val) => onChangeContent(activeTab.node.path, val ?? "")}
                  onMount={onMonacoMount}
                  options={{
                    fontSize: editorFontSize,
                    minimap: { enabled: false },
                    wordWrap: wordWrapEnabled ? "on" : "off",
                    automaticLayout: true,
                    scrollBeyondLastLine: false,
                  }}
                />
              </div>
            )}
            <div
              className={
                mdViewMode === "split"
                  ? "storyboard-html-preview h-full w-1/2 overflow-auto p-4 text-[13px] leading-relaxed"
                  : "storyboard-html-preview h-full w-full overflow-auto p-5 text-[13px] leading-relaxed"
              }
              style={{ backgroundColor: "#141416", color: "#e5e7eb" }}
              dangerouslySetInnerHTML={{
                __html: renderMarkdownToHtml(activeTab.content ?? ""),
              }}
            />
          </div>
        ) : kind === "text" ? (
          <Editor
            height="100%"
            width="100%"
            theme="vs-dark"
            path={`${groupId}::${activeTab.node.path}`}
            language={getMonacoLanguage(activeTab.node.ext)}
            value={activeTab.content ?? ""}
            onChange={(val) => onChangeContent(activeTab.node.path, val ?? "")}
            onMount={onMonacoMount}
            options={{
              fontSize: editorFontSize,
              minimap: { enabled: minimapEnabled },
              wordWrap: wordWrapEnabled ? "on" : "off",
              automaticLayout: true,
              scrollBeyondLastLine: false,
            }}
          />
        ) : kind === "image" ? (
          <div className="flex h-full items-center justify-center overflow-auto bg-[#141416] p-4">
            <img
              src={mediaUrl}
              alt={activeTab.node.name}
              className="max-h-full max-w-full rounded border border-[#2b2b2b] object-contain"
            />
          </div>
        ) : kind === "video" ? (
          <div className="flex h-full items-center justify-center bg-[#0f0f10] p-4">
            <video src={mediaUrl} controls className="max-h-full max-w-full rounded" />
          </div>
        ) : kind === "audio" ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 bg-[#141416] p-6">
            <Music className="h-10 w-10" style={{ color: "#2dd4bf" }} />
            <p className="font-mono text-xs" style={{ color: "#e5e7eb" }}>
              {activeTab.node.name}
            </p>
            <audio src={mediaUrl} controls className="w-full max-w-md" />
          </div>
        ) : kind === "pdf" ? (
          <iframe
            src={mediaUrl}
            title={activeTab.node.name}
            className="h-full w-full border-0 bg-white"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs" style={{ color: "#9ca3af" }}>
            Preview unavailable for .{activeTab.node.ext || "file"}
          </div>
        )}
      </div>
    </div>
  );
};
