import React from "react";
import { t } from "../../utils/i18n";

export const StoryStudioSyncModal: React.FC<any> = ({
  applyBibleSync,
  bibleSyncCandidates,
  language,
  selectedSyncIds,
  setSelectedSyncIds,
  setSyncModalOpen,
  syncModalOpen,
}) => {
  return (
    <>
      {/* Non-Destructive Production Bible -> Shots Sync Modal */}
      {syncModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => setSyncModalOpen(false)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-amber-500/40 bg-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-amber-200">
                  {language === "bn"
                    ? "Production Bible → আগের শট সিঙ্ক (প্রিভিউ)"
                    : "Sync Production Bible → Existing Shots"}
                </h3>
                <p className="mt-1 text-[11px] text-slate-400">
                  {language === "bn"
                    ? "আপনার আগের Visual Prompt, ডায়লগ বা ক্যামেরা মুভ ডিলিট হবে না—শুধু নিচের টিক দেওয়া শটগুলোতে নতুন [Bible Lock: ...] ক্লজ নিরাপদভাবে আপডেট হবে (Ctrl+Z দিয়ে আনডু করা যাবে)।"
                    : "Existing visual prompts, dialogues, and camera moves stay untouched—only the [Bible Lock: ...] tag is cleanly updated on checked shots (Undo via Ctrl+Z)."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSyncModalOpen(false)}
                className="rounded-lg border border-slate-700 px-2 py-1 text-xs text-slate-300 hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            <div className="flex items-center justify-between border-b border-slate-800/80 bg-slate-950/60 px-5 py-2 text-[11px]">
              <span className="text-slate-300">
                {language === "bn"
                  ? `সিলেক্টেড: ${Object.values(selectedSyncIds).filter(Boolean).length} / ${bibleSyncCandidates.length}`
                  : `Selected: ${Object.values(selectedSyncIds).filter(Boolean).length} / ${bibleSyncCandidates.length}`}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next: Record<string, boolean> = {};
                    bibleSyncCandidates.forEach((c: any) => (next[c.scene.id] = true));
                    setSelectedSyncIds(next);
                  }}
                  className="font-semibold text-teal-300 hover:underline"
                >
                  {language === "bn" ? "সব সিলেক্ট" : "Select All"}
                </button>
                <span className="text-slate-600">|</span>
                <button
                  type="button"
                  onClick={() => setSelectedSyncIds({})}
                  className="font-semibold text-slate-400 hover:underline"
                >
                  {language === "bn" ? "সব বাদ" : "Clear All"}
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto px-5 py-3">
              {bibleSyncCandidates.map(({ scene: sc, label, match }: any) => {
                const checked = Boolean(selectedSyncIds[sc.id]);
                return (
                  <label
                    key={sc.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-xs transition-colors ${
                      checked
                        ? "border-amber-500/45 bg-amber-500/5"
                        : "border-slate-800 bg-slate-950/50 opacity-75"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setSelectedSyncIds((prev: any) => ({
                          ...prev,
                          [sc.id]: e.target.checked,
                        }))
                      }
                      className="mt-0.5 h-4 w-4 shrink-0 accent-amber-400"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-teal-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-teal-300">
                          {label}
                        </span>
                        <span className="truncate font-semibold text-slate-100">
                          {sc.title}
                        </span>
                        {match.overrideSource !== "none" && (
                          <span className="rounded border border-fuchsia-500/40 bg-fuchsia-500/15 px-1.5 py-0.5 text-[9.5px] font-bold text-fuchsia-200">
                            ⚡ {match.overrideSource === "shot" ? "Shot Override" : "Scene Override"}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {match.characters.map((ch: any) => (
                          <span
                            key={`c-${ch}`}
                            className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-200"
                          >
                            👤 {ch}
                          </span>
                        ))}
                        {match.environments.map((ev: any) => (
                          <span
                            key={`e-${ev}`}
                            className="rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[10px] text-sky-200"
                          >
                            📍 {ev}
                          </span>
                        ))}
                        {match.props.map((pr: any) => (
                          <span
                            key={`p-${pr}`}
                            className="rounded border border-purple-500/30 bg-purple-500/10 px-1.5 py-0.5 text-[10px] text-purple-200"
                          >
                            🎯 {pr}
                          </span>
                        ))}
                      </div>
                      <p className="line-clamp-2 text-[10.5px] leading-relaxed text-slate-400">
                        {match.lockClause}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-800 px-5 py-3">
              <button
                type="button"
                onClick={() => setSyncModalOpen(false)}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800"
              >
                {language === "bn" ? "বাতিল" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={applyBibleSync}
                className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
              >
                {language === "bn"
                  ? `সিঙ্ক করুন (${Object.values(selectedSyncIds).filter(Boolean).length})`
                  : `Apply Sync (${Object.values(selectedSyncIds).filter(Boolean).length})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
