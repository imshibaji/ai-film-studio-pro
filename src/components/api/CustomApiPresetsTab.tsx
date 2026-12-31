import React from "react";
import { QUICK_PRESETS, QuickPreset } from "./customApiPresets";

export interface CustomApiPresetsTabProps {
  applyQuickPreset: (p: QuickPreset) => void;
}

export const CustomApiPresetsTab: React.FC<CustomApiPresetsTabProps> = ({
  applyQuickPreset,
}) => {
  return (
    <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {QUICK_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyQuickPreset(p)}
                  className="flex flex-col items-start rounded-xl border border-slate-700 bg-slate-950/70 p-4 text-left transition hover:border-teal-500/60 hover:bg-slate-800/70"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-100">{p.title}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase ${
                        p.tier === "free_local"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-cyan-500/15 text-cyan-300"
                      }`}
                    >
                      {p.tier === "free_local" ? "FREE" : "GATEWAY"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{p.subtitle}</p>
                  <span className="mt-2 truncate font-mono text-[10px] text-teal-300">{p.endpoint}</span>
                  <span className="mt-2 text-[10px] text-amber-300">
                    {p.pricingPlanName} · {p.sampleModels.length > 0 ? `${p.sampleModels.length} sample models` : "Auto-fetch ready"}
                  </span>
                </button>
              ))}
            </div>

    </>
  );
};
