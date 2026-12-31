import React from "react";
import { X, ListTree, Eye } from "lucide-react";
import { renderMarkdownToHtml } from "../../utils/markdown";

export const WorkspaceInspector: React.FC<any> = ({
  activeTab,
  rightPanelOpen,
  rightPanelTab,
  rightPanelWidth,
  setRightPanelOpen,
  setRightPanelTab,
  startDragResize,
}) => {
  return (
    <>
        {/* Right Inspector Panel (Resizable Live Preview & Outline) — correctly inside flex row! */}
        {rightPanelOpen && (
          <>
            <div
              role="separator"
              aria-orientation="vertical"
              onMouseDown={(e) => startDragResize("right", e)}
              className="w-1 shrink-0 cursor-col-resize bg-[#2b2b2b] transition hover:bg-teal-500"
              title="Drag to resize Right Inspector"
            />
            <div
              className="flex shrink-0 flex-col border-l"
              style={{ width: `${rightPanelWidth}px`, backgroundColor: "#1b1e24", borderColor: "#2b2b2b" }}
            >
              <div className="flex shrink-0 items-center justify-between border-b px-2.5 py-1.5" style={{ borderColor: "#2b2b2b" }}>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setRightPanelTab("preview")}
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10.5px] font-semibold ${
                      rightPanelTab === "preview" ? "bg-teal-500/20 text-teal-300" : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Eye className="h-3 w-3" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setRightPanelTab("outline")}
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10.5px] font-semibold ${
                      rightPanelTab === "outline" ? "bg-teal-500/20 text-teal-300" : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <ListTree className="h-3 w-3" />
                    Outline
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setRightPanelOpen(false)}
                  className="rounded p-0.5 text-slate-400 hover:bg-white/10"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-3 text-xs text-slate-300">
                {!activeTab ? (
                  <p className="text-[11px] text-slate-500">Select a file to inspect or preview it here.</p>
                ) : rightPanelTab === "preview" ? (
                  activeTab.node.ext.toLowerCase() === "md" ? (
                    <div
                      className="storyboard-html-preview max-w-none rounded-md p-2 text-xs"
                      dangerouslySetInnerHTML={{ __html: renderMarkdownToHtml(activeTab.content ?? "") }}
                    />
                  ) : activeTab.node.ext.toLowerCase() === "json" ? (
                    <pre className="whitespace-pre-wrap break-words font-mono text-[10.5px] text-emerald-200/90">
                      {(() => {
                        try {
                          return JSON.stringify(JSON.parse(activeTab.content ?? "{}"), null, 2);
                        } catch {
                          return activeTab.content ?? "";
                        }
                      })()}
                    </pre>
                  ) : (
                    <pre className="whitespace-pre-wrap break-words font-mono text-[10.5px] text-slate-300">
                      {activeTab.content ?? ""}
                    </pre>
                  )
                ) : (
                  <div className="space-y-3">
                    <div className="rounded border border-slate-800 bg-slate-950/60 p-2.5 font-mono text-[10.5px]">
                      <p className="font-bold text-teal-300">{activeTab.node.name}</p>
                      <p className="mt-0.5 break-all text-slate-400">{activeTab.node.rel_path}</p>
                      <p className="mt-2 text-slate-300">
                        Lines: {(activeTab.content ?? "").split("\n").length} · Chars: {(activeTab.content ?? "").length}
                      </p>
                    </div>
                    {activeTab.node.ext.toLowerCase() === "json" && (
                      <div className="space-y-1">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">JSON Top Keys</p>
                        {(() => {
                          try {
                            const obj = JSON.parse(activeTab.content ?? "{}");
                            const keys = obj && typeof obj === "object" ? Object.keys(obj) : [];
                            return keys.map((k) => (
                              <div key={k} className="truncate rounded bg-slate-900/70 px-2 py-1 font-mono text-[10.5px] text-slate-300">
                                {k}
                              </div>
                            ));
                          } catch {
                            return <p className="text-[10.5px] text-amber-400">Invalid JSON</p>;
                          }
                        })()}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
    </>
  );
};
