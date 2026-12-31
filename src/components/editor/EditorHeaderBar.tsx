import React from "react";
import { Terminal, Download, Film, Loader2 } from "lucide-react";

export const EditorHeaderBar: React.FC<any> = ({
  clips,
  dict,
  downloadAssembleScript,
  fps,
  handleRunFfmpeg,
  height,
  runningFfmpeg,
  setShowScriptModal,
  showScriptModal,
  width,
}) => {
  return (
    <>
      {/* Compact 1-Line Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <Film className="h-4 w-4 shrink-0 text-teal-400" />
          <h2 className="truncate text-sm font-bold text-slate-100 sm:text-base">
            {dict.editorTitle}
          </h2>
          <span className="hidden rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 sm:inline">
            {width}x{height} · {fps}fps
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowScriptModal(!showScriptModal)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-teal-500/50"
          >
            <Terminal className="h-3.5 w-3.5 text-teal-400" />
            {showScriptModal ? "Hide Script" : "assemble_film.sh"}
          </button>
          <button
            type="button"
            onClick={downloadAssembleScript}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-teal-500/50"
          >
            <Download className="h-3.5 w-3.5" />
            Download .sh
          </button>
          <button
            type="button"
            onClick={handleRunFfmpeg}
            disabled={runningFfmpeg || clips.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-teal-400 disabled:opacity-50"
          >
            {runningFfmpeg ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Film className="h-3.5 w-3.5" />
            )}
            Render with FFmpeg
          </button>
        </div>
      </div>
    </>
  );
};
