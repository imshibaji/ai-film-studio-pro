import React from "react";
import { Layers, Subtitles, Clapperboard } from "lucide-react";

export const EditorTabSwitcher: React.FC<any> = ({
  activeSceneFilter,
  editorTab,
  language,
  scenes,
  setActiveSceneFilter,
  setEditorTab,
  setPlayheadSec,
  setShowShotsGrid,
  showShotsGrid,
  totalTimelineSec,
}) => {
  return (
    <>
      {/* 3-Tab Video Editor Switcher: Multi-Track Editor | Subtitles / SRT | Final Studio */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900 p-1">
          <button
            type="button"
            onClick={() => setEditorTab("multitrack")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              editorTab === "multitrack"
                ? "bg-teal-500 text-slate-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            {language === "bn" ? "মাল্টি-ট্র্যাক এডিটর" : "Multi-Track Editor"}
          </button>
          <button
            type="button"
            onClick={() => setEditorTab("srt")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              editorTab === "srt"
                ? "bg-teal-500 text-slate-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <Subtitles className="h-3.5 w-3.5" />
            {language === "bn" ? "সাবটাইটেল / SRT" : "Subtitles / SRT"}
          </button>
          <button
            type="button"
            onClick={() => setEditorTab("final")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              editorTab === "final"
                ? "bg-teal-500 text-slate-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <Clapperboard className="h-3.5 w-3.5" />
            {language === "bn" ? "ফাইনাল স্টুডিও" : "Final Studio"}
          </button>
        </div>

        {/* Compact Shot / Scene Navigator (single sleek row, expandable scrollable grid) */}
        {editorTab === "multitrack" && scenes.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveSceneFilter("ALL")}
                className={`rounded-md border px-2.5 py-1 font-mono text-[10.5px] font-semibold transition ${
                  activeSceneFilter === "ALL"
                    ? "border-teal-500 bg-teal-500/20 text-teal-200"
                    : "border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200"
                }`}
              >
                {language === "bn" ? `সব (${scenes.length})` : `All (${scenes.length})`}
              </button>

              <select
                value={activeSceneFilter === "ALL" ? "" : activeSceneFilter}
                onChange={(e) => {
                  const id = e.target.value;
                  if (!id) {
                    setActiveSceneFilter("ALL");
                    return;
                  }
                  setActiveSceneFilter(id);
                  const idx = scenes.findIndex((s: any) => s.id === id);
                  if (idx >= 0) {
                    const jumpSec = scenes.slice(0, idx).reduce((acc: number, s: any) => acc + (s.durationSec || 5), 0);
                    setPlayheadSec(Math.min(totalTimelineSec, jumpSec));
                  }
                }}
                className="min-w-[200px] max-w-sm flex-1 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-slate-200 focus:border-teal-400 focus:outline-none"
              >
                <option value="">
                  {language === "bn"
                    ? `শটে জাম্প করুন (${scenes.length}টি শট)...`
                    : `Jump to shot (${scenes.length} total)...`}
                </option>
                {scenes.map((sc: any) => (
                  <option key={sc.id} value={sc.id}>
                    Sc{sc.shotNumber || sc.sceneNumber} · Sh{sc.sceneNumber} — {sc.title} ({sc.durationSec}s)
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowShotsGrid((v: any) => !v)}
                className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[10.5px] font-semibold text-slate-300 transition hover:border-teal-500/50 hover:text-teal-200"
              >
                {showShotsGrid
                  ? language === "bn" ? "গ্রিড লুকান ▲" : "Hide Grid ▲"
                  : language === "bn" ? "সব শট গ্রিড ▼" : "Shots Grid ▼"}
              </button>
            </div>

            {showShotsGrid && (
              <div className="flex max-h-24 flex-wrap items-center gap-1 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950/70 p-1.5">
                {scenes.map((sc: any) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      setActiveSceneFilter(sc.id);
                      const idx = scenes.findIndex((s: any) => s.id === sc.id);
                      const jumpSec = scenes.slice(0, idx).reduce((acc: number, s: any) => acc + (s.durationSec || 5), 0);
                      setPlayheadSec(Math.min(totalTimelineSec, jumpSec));
                    }}
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      activeSceneFilter === sc.id
                        ? "border-teal-500 bg-teal-500/20 text-teal-200"
                        : "border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200"
                    }`}
                    title={sc.title}
                  >
                    Sc{sc.shotNumber || sc.sceneNumber}·Sh{sc.sceneNumber}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
};
