import React from "react";
import { Download, Copy, Eye, EyeOff, Code2 } from "lucide-react";
import { t } from "../../utils/i18n";
import { isTauriRuntime } from "../../utils/tauri";

export const StoryStudioRightPreview: React.FC<any> = React.memo(({
  activeParentSceneNum,
  activeProjectPath,
  getFullStoryboardMd,
  handleRightBoardScroll,
  handleSaveMdToDisk,
  language,
  mdStatus,
  mdViewMode,
  previewSceneCount,
  previewScope,
  rightHtmlScrollRef,
  rightMdScrollRef,
  scenes,
  setMdStatus,
  setMdViewMode,
  setPreviewScope,
  setShowStoryboardMd,
  showStoryboardMd,
  storyboardHtml,
  storyboardMd,
  storyboardPreviewRef,
}) => {
  return (
    <>
        {/* RIGHT: Sticky Live Master Storyboard Preview (HTML / Raw MD Code) */}
        <div className="xl:col-span-6 xl:sticky xl:top-3 xl:self-start">
          {/* Scenes & Dialogue Flow */}
      {/* Master Storyboard Markdown Blueprint Toggle & Live Preview (v1.0.31) */}
      <div className="rounded-2xl border border-teal-500/30 bg-slate-900/75 p-3">
        <div className="flex flex-nowrap items-center justify-between gap-2 overflow-x-auto pb-1">
          <div className="flex shrink-0 items-center gap-1.5">
            <h3 className="text-xs font-bold tracking-wide text-teal-300 sm:text-sm">
              {language === "bn" ? "মাস্টার স্টোরিবোর্ড" : "Master Storyboard"}
            </h3>
            <span
              className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-300"
              title={previewScope === "scene" ? (language === "bn" ? `সিন ${activeParentSceneNum}-এর শট দেখানো হচ্ছে` : `Showing Scene ${activeParentSceneNum} shots`) : (language === "bn" ? "সব শট দেখানো হচ্ছে" : "Showing all shots")}
            >
              {previewScope === "scene" ? `${previewSceneCount}/${scenes.length}` : scenes.length}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <div className="inline-flex rounded-lg border border-slate-700 bg-slate-950 p-0.5" title={language === "bn" ? "ল্যাগ কমাতে শুধু অ্যাক্টিভ সিন অথবা সব সিন প্রিভিউ করুন" : "Preview active scene only (fastest) or all scenes"}>
              <button
                type="button"
                onClick={() => setPreviewScope("scene")}
                className={`rounded px-1.5 py-1 text-[10px] font-bold transition ${
                  previewScope === "scene"
                    ? "bg-amber-500 text-slate-950"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {language === "bn" ? `S${activeParentSceneNum}` : `S${activeParentSceneNum}`}
              </button>
              <button
                type="button"
                onClick={() => setPreviewScope("all")}
                className={`rounded px-1.5 py-1 text-[10px] font-bold transition ${
                  previewScope === "all"
                    ? "bg-amber-500 text-slate-950"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {language === "bn" ? "সব" : "All"}
              </button>
            </div>
            <div className="inline-flex rounded-lg border border-slate-700 bg-slate-950 p-0.5">
              <button
                type="button"
                onClick={() => {
                  setShowStoryboardMd(true);
                  setMdViewMode("html");
                }}
                title="Live HTML Preview"
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[10.5px] font-bold transition ${
                  showStoryboardMd && mdViewMode === "html"
                    ? "bg-teal-500 text-slate-950"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Eye className="h-3 w-3" />
                HTML
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowStoryboardMd(true);
                  setMdViewMode("code");
                }}
                title="Raw Markdown Code (.md)"
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[10.5px] font-bold transition ${
                  showStoryboardMd && mdViewMode === "code"
                    ? "bg-teal-500 text-slate-950"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Code2 className="h-3 w-3" />
                MD
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(getFullStoryboardMd ? getFullStoryboardMd() : storyboardMd).catch(() => {});
                setMdStatus(language === "bn" ? "কপি হয়েছে!" : "Copied!");
              }}
              title="Copy storyboard.md"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-[10.5px] font-semibold text-slate-200 hover:border-teal-500/60"
            >
              <Copy className="h-3 w-3" />
              <span className="hidden sm:inline">{language === "bn" ? "কপি" : "Copy"}</span>
            </button>
            <button
              type="button"
              onClick={() => { void handleSaveMdToDisk(); }}
              title={activeProjectPath && isTauriRuntime() ? "Save storyboard.md to Disk" : "Download storyboard.md"}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1.5 text-[10.5px] font-bold text-white hover:bg-emerald-500"
            >
              <Download className="h-3 w-3" />
              <span className="hidden sm:inline">{activeProjectPath && isTauriRuntime() ? "Save" : ".md"}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowStoryboardMd((v: any) => !v)}
              title={showStoryboardMd ? "Hide Preview" : "Show Preview"}
              className="rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-300 hover:border-teal-500/60"
            >
              {showStoryboardMd ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
        {mdStatus && (
          <p className="mt-1 font-mono text-[10.5px] text-emerald-300">{mdStatus}</p>
        )}
        {showStoryboardMd && (
          <div className="mt-2">
            <div className="border-t border-slate-700/80 pt-2.5">
            {mdViewMode === "html" ? (
              <div
                ref={(el) => {
                  storyboardPreviewRef.current = el;
                  rightHtmlScrollRef.current = el;
                }}
                onScroll={handleRightBoardScroll}
                className="storyboard-html-preview max-h-[calc(100vh-160px)] overflow-auto rounded-xl border border-slate-800 bg-slate-950/95 p-4 text-[13px] leading-relaxed"
                dangerouslySetInnerHTML={storyboardHtml}
              />
            ) : (
              <pre ref={rightMdScrollRef} onScroll={handleRightBoardScroll} className="max-h-[calc(100vh-160px)] overflow-auto whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-200">
                {storyboardMd}
              </pre>
            )}
            </div>
          </div>
        )}
      </div>
      </div>
    </>
  );
});
