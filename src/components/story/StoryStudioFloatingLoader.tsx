import React from "react";
import { Loader2 } from "lucide-react";

export const StoryStudioFloatingLoader: React.FC<any> = ({
  loading,
  modelBusy,
  aiShotBusyId,
  aiSceneLookBusyKey,
  processStatus,
  language,
}) => {
  return (
    <>
      {/* Always-Visible Floating AI / Sync Loading Indicator (never hidden behind scroll) */}
      {(loading || modelBusy || aiShotBusyId !== null || aiSceneLookBusyKey !== null || processStatus?.phase === "working") && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[9999] flex max-w-sm items-center gap-2.5 rounded-xl border border-amber-400/80 bg-slate-950/95 px-4 py-2.5 text-xs font-bold text-amber-100 shadow-2xl shadow-amber-950/50 backdrop-blur-md"
        >
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-amber-400" />
          <div className="min-w-0">
            <div className="truncate text-[12px] font-bold text-amber-200">
              {aiShotBusyId !== null
                ? language === "bn"
                  ? "AI শট আপডেট চলছে..."
                  : "AI Shot Update Running..."
                : aiSceneLookBusyKey !== null
                ? language === "bn"
                  ? "AI সিন লুক তৈরি হচ্ছে..."
                  : "Generating AI Scene Look..."
                : modelBusy
                ? language === "bn"
                  ? "LLM মডেল লোড হচ্ছে..."
                  : "Loading LLM Model..."
                : language === "bn"
                ? "AI সিঙ্ক / জেনারেশন চলছে..."
                : "AI Generation / Sync Running..."}
            </div>
            {processStatus?.message && (
              <div className="truncate text-[10.5px] font-medium text-slate-300">
                {processStatus?.message}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
