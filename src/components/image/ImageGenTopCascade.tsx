import React from "react";
import { Sparkles, Loader2, Activity, CheckCircle2, AlertCircle, Wifi } from "lucide-react";
import { cleanShotTitle } from "./imageGenHelpers";
import { formatMoney } from "../../utils/currency";

export const ImageGenTopCascade: React.FC<any> = ({
  badgeStyles,
    activeProvider,
    activeShot,
    apiLatencyMs,
    apiMessage,
    apiState,
    availableModels,
    bn,
    currency,
    elapsedSec,
    filteredShots,
    handleGenerateImage,
    handleLoadLiveModels,
    imageProviders,
    sceneNumbers,
    selectedModelId,
    selectedSceneNum,
    setSelectedModelId,
    setSelectedProviderId,
    setSelectedSceneNum,
    setSelectedShotId,
}) => {
  return (
    <>
      {/* Top Cascade: Scene -> Shot -> Provider -> Model -> Test / Generate */}
      <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4 md:grid-cols-12">
        <div className="md:col-span-2">
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-teal-300">
            1. {bn ? "সিন" : "Scene"}
          </label>
          <select
            value={selectedSceneNum === "all" ? "all" : String(selectedSceneNum)}
            onChange={(e) =>
              setSelectedSceneNum(e.target.value === "all" ? "all" : Number(e.target.value))
            }
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100"
          >
            <option value="all">{bn ? "সব সিন" : "All Scenes"}</option>
            {sceneNumbers.map((sn: any) => (
              <option key={sn} value={String(sn)}>
                {bn ? `সিন ${sn}` : `SCENE ${sn}`}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-teal-300">
            2. {bn ? "শট" : "Shot"}
          </label>
          <select
            value={activeShot?.id || ""}
            onChange={(e) => setSelectedShotId(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100"
          >
            {filteredShots.length === 0 ? (
              <option value="">{bn ? "কোনো শট নেই" : "No shots yet"}</option>
            ) : (
              (() => {
                const counters = new Map<number, number>();
                return filteredShots.map((sc: any) => {
                  const scNum = sc.shotNumber || 1;
                  const seq = (counters.get(scNum) || 0) + 1;
                  counters.set(scNum, seq);
                  return (
                    <option key={sc.id} value={sc.id}>
                      {cleanShotTitle(sc, seq)}
                    </option>
                  );
                });
              })()
            )}
          </select>
        </div>

        <div className="md:col-span-3">
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-teal-300">
            3. {bn ? "প্রোভাইডার" : "Provider"}
          </label>
          <select
            value={activeProvider?.id || ""}
            onChange={(e) => setSelectedProviderId(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100"
          >
            {imageProviders.map((p: any) => (
              <option key={p.id} value={p.id}>
                {p.isCustom ? "[Custom] " : ""}{p.name} {p.tier === "free_local" ? "(FREE)" : `(${formatMoney(p.costPerUnitUsd, currency)})`}{!p.enabled ? " [Off]" : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-teal-300">
            4. {bn ? "মডেল" : "Model"}
          </label>
          {availableModels.length > 0 ? (
            <select
              value={selectedModelId}
              onChange={(e) => setSelectedModelId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100"
            >
              {availableModels.map((m: any) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              value={selectedModelId}
              onChange={(e) => setSelectedModelId(e.target.value)}
              placeholder={bn ? "Load Models ক্লিক করুন..." : "Click Load Models..."}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100"
            />
          )}
        </div>

        <div className="flex items-end gap-2 md:col-span-2">
          <button
            type="button"
            onClick={() => void handleLoadLiveModels()}
            disabled={apiState === "checking" || apiState === "generating"}
            title={bn ? "API থেকে লাইভ মডেল লোড করুন" : "Load live models from API"}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-[11px] font-semibold text-slate-200 hover:border-teal-500/60"
          >
            {apiState === "checking" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-300" />
            ) : (
              <Wifi className="h-3.5 w-3.5 text-teal-400" />
            )}
            {bn ? "মডেল লোড" : "Load"}
          </button>
          <button
            type="button"
            onClick={() => void handleGenerateImage()}
            disabled={apiState === "generating"}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-teal-500 px-2.5 py-2 text-[11px] font-bold text-slate-950 hover:bg-teal-400 disabled:opacity-60"
          >
            {apiState === "generating" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            Run
          </button>
        </div>
      </div>

      {/* Live API Telemetry Strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-xs ${badgeStyles[apiState]}`}
      >
        <div className="flex items-center gap-2">
          {apiState === "generating" || apiState === "checking" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : apiState === "success" || apiState === "connected" ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : apiState === "error" ? (
            <AlertCircle className="h-3.5 w-3.5" />
          ) : (
            <Activity className="h-3.5 w-3.5" />
          )}
          <span className="font-bold uppercase tracking-wider">{apiState}</span>
          <span className="opacity-90">
            {apiMessage ||
              `${activeProvider?.endpoint || "No endpoint"} · ${
                bn
                  ? "API যাচাই করতে Test বা ইমেজ বানাতে Run ক্লিক করুন"
                  : 'Click "Test" to verify live models or "Run" to generate'
              }`}
          </span>
        </div>
        <div className="font-mono text-[11px] opacity-85">
          {apiState === "generating" || apiState === "checking"
            ? `${elapsedSec.toFixed(1)}s...`
            : apiLatencyMs !== null
            ? `${apiLatencyMs}ms`
            : "—"}
        </div>
      </div>

    </>
  );
};
