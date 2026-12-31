import Editor from "@monaco-editor/react";
import React from "react";
import { Save, X, ArrowLeft } from "lucide-react";
import { getFileKind, getMonacoLanguage } from "./workspaceHelpers";
import { ProjectTreeNode } from "../../utils/tauri";

export const WorkspaceSplitCompare: React.FC<any> = ({
  compareTab,
  dragHoverGroup,
  language,
  moveTabToGroup,
  openFileInGroup,
  openTabs,
  rightTabs,
  saveTabByPath,
  setCompareTabPath,
  setDragHoverGroup,
  setFocusedGroup,
  setRightActiveTabPath,
  setSplitCompareEnabled,
  setSplitDirection,
  splitCompareEnabled,
  splitDirection = "horizontal",
  startDragResize,
  swapSplitPanes,
  theme,
  updateTabContentByPath,
}) => {
  return (
    <>
                {splitCompareEnabled && compareTab && (
                  <div
                    role="separator"
                    aria-orientation={splitDirection === "vertical" ? "horizontal" : "vertical"}
                    onMouseDown={(e) => startDragResize("split", e)}
                    className={
                      splitDirection === "vertical"
                        ? "h-1.5 w-full shrink-0 cursor-row-resize bg-[#2b2b2b] transition hover:bg-teal-500"
                        : "h-full w-1.5 shrink-0 cursor-col-resize bg-[#2b2b2b] transition hover:bg-teal-500"
                    }
                    title={
                      language === "bn"
                        ? "টেনে ছোট-বড় করুন; একদম প্রান্তে টানলে পেনটি বন্ধ হয়ে যাবে"
                        : "Drag to resize; drag to either edge to close that pane"
                    }
                  />
                )}
                {splitCompareEnabled && compareTab && (
                  <div
                    className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
                    style={{
                      backgroundColor: dragHoverGroup === "right" ? "rgba(20,184,166,0.08)" : "#1a1a1a",
                      outline: dragHoverGroup === "right" ? "1px solid #14b8a6" : "none",
                    }}
                    onClick={() => setFocusedGroup("right")}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragHoverGroup("right");
                    }}
                    onDragLeave={() => setDragHoverGroup(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragHoverGroup(null);
                      const tabPath = e.dataTransfer.getData("application/x-afas-tab");
                      const fileJson = e.dataTransfer.getData("application/x-afas-file");
                      if (tabPath) moveTabToGroup(tabPath, "right");
                      else if (fileJson) {
                        try {
                          void openFileInGroup(JSON.parse(fileJson) as ProjectTreeNode, "right");
                        } catch {}
                      }
                    }}
                  >
                    {rightTabs.length > 0 && (
                      <div className="flex shrink-0 items-center overflow-x-auto border-b" style={{ backgroundColor: "#252526", borderColor: "#2b2b2b" }}>
                        {rightTabs.map((rt: any) => (
                          <div
                            key={rt.node.path}
                            draggable
                            onDragStart={(e) => e.dataTransfer.setData("application/x-afas-tab", rt.node.path)}
                            onClick={() => {
                              setRightActiveTabPath(rt.node.path);
                              setCompareTabPath(rt.node.path);
                            }}
                            className="group flex shrink-0 cursor-pointer items-center gap-1.5 border-r px-2.5 py-1 text-[11px]"
                            style={{
                              backgroundColor: compareTab.node.path === rt.node.path ? "#1e1e1e" : "#2d2d30",
                              borderColor: "#2b2b2b",
                              color: compareTab.node.path === rt.node.path ? "#ffffff" : "#9ca3af",
                            }}
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                moveTabToGroup(rt.node.path, "left");
                              }}
                              title="Move tab back to Left Group"
                              className="rounded p-0.5 hover:bg-white/10 hover:text-teal-300"
                            >
                              <ArrowLeft className="h-3 w-3" />
                            </button>
                            <span className="truncate font-mono">{rt.node.name}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div
                      className="flex shrink-0 items-center justify-between gap-2 border-b px-2.5 py-1"
                      style={{ backgroundColor: "#202022", borderColor: "#2b2b2b" }}
                    >
                      <div className="flex shrink-0 items-center gap-1">
                        {setSplitDirection && (
                          <button
                            type="button"
                            onClick={() => setSplitDirection((d: "horizontal" | "vertical") => (d === "horizontal" ? "vertical" : "horizontal"))}
                            className="rounded px-1.5 py-0.5 text-[10px] font-semibold transition hover:brightness-125"
                            style={{ backgroundColor: "#2d2d30", border: "1px solid #3e3e42", color: "#e5e7eb" }}
                            title={splitDirection === "horizontal" ? (language === "bn" ? "ওপর-নিচে স্প্লিট করুন" : "Switch to Top / Bottom split") : (language === "bn" ? "ডানে-বাঁয়ে স্প্লিট করুন" : "Switch to Left / Right split")}
                          >
                            {splitDirection === "horizontal" ? "⇅" : "⇄"}
                          </button>
                        )}
                        {swapSplitPanes && (
                          <button
                            type="button"
                            onClick={() => swapSplitPanes()}
                            className="rounded px-1.5 py-0.5 text-[10px] font-semibold transition hover:brightness-125"
                            style={{ backgroundColor: "#2d2d30", border: "1px solid #3e3e42", color: "#e5e7eb" }}
                            title={language === "bn" ? "পেন দুটি অদলবদল করুন" : "Swap Split Panes"}
                          >
                            {splitDirection === "horizontal" ? "⇄ Swap" : "⇅ Swap"}
                          </button>
                        )}
                      </div>
                      <select
                        value={compareTab.node.path}
                        onChange={(e) => setCompareTabPath(e.target.value)}
                        className="max-w-[70%] truncate rounded border px-2 py-0.5 font-mono text-[10.5px]"
                        style={{ backgroundColor: "#161618", borderColor: "#3c3c3c", color: "#e5e7eb" }}
                      >
                        {openTabs.map((t: any) => (
                          <option key={t.node.path} value={t.node.path}>
                            {t.node.rel_path}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1">
                        {getFileKind(compareTab.node.ext) === "text" && (
                          <button
                            type="button"
                            onClick={() => saveTabByPath(compareTab.node.path)}
                            className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor:
                                compareTab.content !== compareTab.originalContent ? "#14b8a6" : "#2d2d30",
                              color:
                                compareTab.content !== compareTab.originalContent ? "#0b1118" : "#e5e7eb",
                              border:
                                compareTab.content !== compareTab.originalContent ? "none" : "1px solid #3c3c3c",
                            }}
                          >
                            <Save className="h-2.5 w-2.5" />
                            Save
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSplitCompareEnabled(false)}
                          className="rounded p-0.5 hover:bg-white/10"
                          style={{ color: "#9ca3af" }}
                          title="Close Compare Pane"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <div className="min-h-0 flex-1 overflow-hidden">
                      {compareTab.loading ? (
                        <div className="flex h-full items-center justify-center text-xs" style={{ color: "#9ca3af" }}>
                          Loading file...
                        </div>
                      ) : getFileKind(compareTab.node.ext) === "text" ? (
                        <Editor
                          height="100%"
                          width="100%"
                          theme="vs-dark"
                          path={`compare::${compareTab.node.path}`}
                          language={getMonacoLanguage(compareTab.node.ext)}
                          value={compareTab.content ?? ""}
                          onChange={(val: any) => updateTabContentByPath(compareTab.node.path, val ?? "")}
                          options={{
                            fontSize: 12.5,
                            fontFamily: "'JetBrains Mono', 'Fira Code', Menlo, Monaco, Consolas, monospace",
                            minimap: { enabled: false },
                            wordWrap: "on",
                            automaticLayout: true,
                            scrollBeyondLastLine: false,
                            tabSize: 2,
                          }}
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center p-4 text-xs" style={{ color: "#9ca3af" }}>
                          Side-by-side editing is available for text/JSON/Markdown files.
                        </div>
                      )}
                    </div>
                  </div>
                )}
    </>
  );
};
