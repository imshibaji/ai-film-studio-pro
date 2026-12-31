import React from "react";
import { Save, Copy, Check, ZoomIn, ZoomOut, RotateCcw, Columns2 } from "lucide-react";

export const WorkspaceBreadcrumb: React.FC<any> = ({
  activeKind,
  activeProjectName,
  activeTab,
  activeTabPath,
  compareTabPath,
  copied,
  copyActiveContent,
  imageZoom,
  isDirty,
  language,
  mdViewMode,
  openTabs,
  saveActiveTab,
  setCompareTabPath,
  setImageZoom,
  setMdViewMode,
  setSplitCompareEnabled,
  splitCompareEnabled,
}) => {
  return (
    <>
              {/* Breadcrumb */}
              <div
                className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5"
                style={{ backgroundColor: "#1e1e1e", borderColor: "#2b2b2b" }}
              >
                <span className="truncate font-mono text-[11px]" style={{ color: "#9ca3af" }}>
                  {activeProjectName} / {activeTab.node.rel_path}
                </span>
                <div className="flex items-center gap-1.5">
                  {activeKind === "text" && (
                    <>
                      <button
                        type="button"
                        onClick={copyActiveContent}
                        className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10.5px]"
                        style={{
                          backgroundColor: "#2d2d30",
                          borderColor: "#3c3c3c",
                          color: "#e5e7eb",
                        }}
                      >
                        {copied ? (
                          <Check className="h-3 w-3" style={{ color: "#34d399" }} />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        Copy
                      </button>
                      <button
                        type="button"
                        onClick={() => saveActiveTab()}
                        className="inline-flex items-center gap-1 rounded px-2.5 py-0.5 text-[10.5px] font-semibold"
                        style={{
                          backgroundColor: isDirty ? "#14b8a6" : "#2d2d30",
                          color: isDirty ? "#0b1118" : "#e5e7eb",
                          border: isDirty ? "none" : "1px solid #3c3c3c",
                        }}
                      >
                        <Save className="h-3 w-3" />
                        Save
                      </button>
                    </>
                  )}
                  {openTabs.length >= 2 && (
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
                      className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10.5px] font-semibold transition"
                      style={{
                        backgroundColor: splitCompareEnabled ? "#14b8a6" : "#2d2d30",
                        borderColor: splitCompareEnabled ? "#14b8a6" : "#3c3c3c",
                        color: splitCompareEnabled ? "#0b1118" : "#e5e7eb",
                      }}
                      title={
                        language === "bn"
                          ? "পাশাপাশি দুটি ফাইল খুলে তুলনা ও এডিট করুন"
                          : "Open two files side-by-side to compare & edit"
                      }
                    >
                      <Columns2 className="h-3 w-3" />
                      {language === "bn" ? "তুলনা (Split)" : "Compare"}
                    </button>
                  )}
                  {activeKind === "text" && activeTab.node.ext.toLowerCase() === "md" && (
                    <div
                      className="flex items-center overflow-hidden rounded border"
                      style={{ borderColor: "#3c3c3c", backgroundColor: "#1e1e1e" }}
                    >
                      {(["edit", "split", "preview"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setMdViewMode(mode)}
                          className="px-2 py-0.5 text-[10.5px] font-semibold capitalize transition"
                          style={{
                            backgroundColor: mdViewMode === mode ? "#14b8a6" : "transparent",
                            color: mdViewMode === mode ? "#0b1118" : "#cbd5e1",
                          }}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  )}
                  {activeKind === "image" && (
                    <>
                      <button
                        type="button"
                        onClick={() => setImageZoom((z: any) => Math.max(0.25, z - 0.25))}
                        className="rounded border p-1"
                        style={{ backgroundColor: "#2d2d30", borderColor: "#3c3c3c", color: "#e5e7eb" }}
                      >
                        <ZoomOut className="h-3 w-3" />
                      </button>
                      <span className="font-mono text-[10.5px]" style={{ color: "#d4d4d4" }}>
                        {Math.round(imageZoom * 100)}%
                      </span>
                      <button
                        type="button"
                        onClick={() => setImageZoom((z: any) => Math.min(3, z + 0.25))}
                        className="rounded border p-1"
                        style={{ backgroundColor: "#2d2d30", borderColor: "#3c3c3c", color: "#e5e7eb" }}
                      >
                        <ZoomIn className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setImageZoom(1)}
                        className="rounded border p-1"
                        style={{ backgroundColor: "#2d2d30", borderColor: "#3c3c3c", color: "#e5e7eb" }}
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    </>
                  )}
                </div>
              </div>

    </>
  );
};
