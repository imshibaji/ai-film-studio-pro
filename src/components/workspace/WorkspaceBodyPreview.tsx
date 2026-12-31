import React from "react";
import Editor from "@monaco-editor/react";
import { File as FileIcon, FolderOpen, Folder, Music, Save, X, ArrowLeft } from "lucide-react";
import { getFileKind, getMonacoLanguage, formatBytes, renderFileIcon } from "./workspaceHelpers";
import { renderMarkdownToHtml } from "../../utils/markdown";
import { ProjectTreeNode } from "../../utils/tauri";

export const WorkspaceBodyPreview: React.FC<any> = ({
  activeKind,
  activeMediaUrl,
  activeTab,
  compareTab,
  dragHoverGroup,
  editorFontSize,
  handleMonacoMount,
  handlePickFolder,
  imageZoom,
  language,
  mdViewMode,
  minimapEnabled,
  moveTabToGroup,
  openFileInGroup,
  openFileNode,
  openTabs,
  rightTabs,
  saveTabByPath,
  selectedFolder,
  setCompareTabPath,
  setDragHoverGroup,
  setFocusedGroup,
  setRightActiveTabPath,
  setSplitCompareEnabled,
  splitCompareEnabled,
  splitDirection = "horizontal",
  splitPercent,
  startDragResize,
  theme,
  updateActiveTabContent,
  updateTabContentByPath,
  wordWrapEnabled,
}) => {
  return (
    <>
              {/* Body */}
              <div className={splitCompareEnabled && compareTab ? "flex min-h-0 flex-1 overflow-hidden" : "min-h-0 flex-1 overflow-hidden"}>
                <div
                  className="min-h-0 min-w-0 shrink-0 overflow-hidden"
                  style={{
                    ...(splitCompareEnabled && compareTab
                      ? splitDirection === "vertical"
                        ? { height: `${splitPercent}%`, width: "100%" }
                        : { width: `${splitPercent}%`, height: "100%" }
                      : { width: "100%", height: "100%" }),
                    outline: dragHoverGroup === "left" ? "1px solid #14b8a6" : "none",
                  }}
                  onClick={() => setFocusedGroup("left")}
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
                {activeTab.loading ? (
                  <div
                    className="flex h-full items-center justify-center text-xs"
                    style={{ color: "#9ca3af" }}
                  >
                    Loading file...
                  </div>
                ) : activeTab.error ? (
                  <div className="p-4 text-xs" style={{ color: "#fca5a5" }}>
                    {activeTab.error}
                  </div>
                ) : activeKind === "text" && activeTab.node.ext.toLowerCase() === "md" ? (
                  <div className="flex h-full min-h-0 w-full overflow-hidden">
                    {(mdViewMode === "edit" || mdViewMode === "split") && (
                      <div className={mdViewMode === "split" ? "h-full min-h-0 w-1/2 border-r" : "h-full min-h-0 w-full"} style={{ borderColor: "#2b2b2b" }}>
                        <Editor
                          height="100%"
                          width="100%"
                          theme="vs-dark"
                          path={activeTab.node.path}
                          language="markdown"
                          value={activeTab.content ?? ""}
                          onChange={(val) => updateActiveTabContent(val ?? "")}
                          onMount={handleMonacoMount}
                          options={{
                            fontSize: 13,
                            fontFamily:
                              "'JetBrains Mono', 'Fira Code', Menlo, Monaco, Consolas, monospace",
                            fontLigatures: true,
                            minimap: { enabled: false },
                            wordWrap: "on",
                            smoothScrolling: true,
                            automaticLayout: true,
                            scrollBeyondLastLine: false,
                            tabSize: 2,
                            renderLineHighlight: "all",
                          }}
                        />
                      </div>
                    )}
                    {(mdViewMode === "preview" || mdViewMode === "split") && (
                      <div
                        className={mdViewMode === "split" ? "storyboard-html-preview h-full w-1/2 overflow-y-auto p-6" : "storyboard-html-preview h-full w-full overflow-y-auto p-8"}
                        style={{ backgroundColor: "#14181f" }}
                      >
                        <div
                          className="mx-auto max-w-3xl text-sm"
                          dangerouslySetInnerHTML={{
                            __html: renderMarkdownToHtml(activeTab.content ?? ""),
                          }}
                        />
                      </div>
                    )}
                  </div>
                ) : activeKind === "text" ? (
                  <Editor
                    height="100%"
                    width="100%"
                    theme="vs-dark"
                    path={activeTab.node.path}
                    language={getMonacoLanguage(activeTab.node.ext)}
                    value={activeTab.content ?? ""}
                    onChange={(val) => updateActiveTabContent(val ?? "")}
                    onMount={handleMonacoMount}
                    options={{
                      fontSize: editorFontSize,
                      fontFamily:
                        "'JetBrains Mono', 'Fira Code', Menlo, Monaco, Consolas, monospace",
                      fontLigatures: true,
                      minimap: { enabled: minimapEnabled },
                      wordWrap: wordWrapEnabled ? "on" : "off",
                      smoothScrolling: true,
                      automaticLayout: true,
                      scrollBeyondLastLine: false,
                      tabSize: 2,
                      renderLineHighlight: "all",
                    }}
                  />
                ) : activeKind === "image" ? (
                  <div
                    className="flex h-full items-center justify-center overflow-auto p-6"
                    style={{ backgroundColor: "#141414" }}
                  >
                    <img
                      src={activeMediaUrl}
                      alt={activeTab.node.name}
                      style={{ transform: `scale(${imageZoom})`, transformOrigin: "center" }}
                      className="max-h-full max-w-full rounded border border-white/10 object-contain transition-transform"
                    />
                  </div>
                ) : activeKind === "video" ? (
                  <div className="flex h-full flex-col items-center justify-center bg-black p-4">
                    <video
                      src={activeMediaUrl}
                      controls
                      playsInline
                      className="max-h-full max-w-full rounded border border-white/10"
                    />
                  </div>
                ) : activeKind === "audio" ? (
                  <div
                    className="flex h-full flex-col items-center justify-center gap-4 p-6"
                    style={{ backgroundColor: "#141414" }}
                  >
                    <div
                      className="flex h-20 w-20 items-center justify-center rounded-2xl border"
                      style={{
                        backgroundColor: "rgba(244, 114, 182, 0.12)",
                        borderColor: "rgba(244, 114, 182, 0.35)",
                      }}
                    >
                      <Music className="h-10 w-10" style={{ color: "#f472b6" }} />
                    </div>
                    <p className="font-mono text-sm font-semibold" style={{ color: "#f3f4f6" }}>
                      {activeTab.node.name}
                    </p>
                    <audio src={activeMediaUrl} controls className="w-full max-w-md" />
                  </div>
                ) : activeKind === "pdf" ? (
                  <iframe
                    src={activeMediaUrl}
                    title={activeTab.node.name}
                    className="h-full w-full border-0 bg-white"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-2 p-6">
                    <FileIcon className="h-10 w-10" style={{ color: "#6b7280" }} />
                    <p className="font-mono text-sm" style={{ color: "#f3f4f6" }}>
                      {activeTab.node.name}
                    </p>
                    <p className="text-xs" style={{ color: "#9ca3af" }}>
                      {formatBytes(activeTab.node.size_bytes)} — Binary file
                    </p>
                  </div>
                )}
                </div>
              </div>
    </>
  );
};
