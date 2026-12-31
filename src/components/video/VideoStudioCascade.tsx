import React from "react";
import { formatRateLabel } from "../../utils/currency";

export const VideoStudioCascade: React.FC<any> = ({
  currency,
  bn,
  durationSec,
  modelCatalog,
  scenesForShot,
  selectedModelMeta,
  selectedProvider,
  selectedProviderId,
  selectedScene,
  selectedShotNumber,
  setChainedFromClipId,
  setSelectedModelId,
  setSelectedProviderId,
  setSelectedSceneId,
  setSelectedShotNumber,
  shotOptions,
  videoProviders,
}) => {
  return (
    <>
      {/* Step 1: Compact 1-Row Cascade — Scene → Shot → Provider → Model (with API Cost) */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3.5">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {/* 1. Scene */}
          <div>
            <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-teal-400">
              {bn ? "১. সিন সিলেক্ট" : "1. Select Scene"}
            </label>
            <select
              value={selectedShotNumber}
              onChange={(e) => {
                setSelectedShotNumber(Number(e.target.value));
                setChainedFromClipId("");
              }}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              {shotOptions.map(([sh, cnt]: any) => (
                <option key={sh} value={sh}>
                  {bn ? `সিন ${sh}` : `Scene ${sh}`} ({cnt} {bn ? "শট" : cnt === 1 ? "shot" : "shots"})
                </option>
              ))}
            </select>
          </div>

          {/* 2. Shot */}
          <div>
            <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-teal-400">
              {bn ? "২. শট সিলেক্ট" : "2. Select Shot"}
            </label>
            <select
              value={selectedScene?.id || ""}
              onChange={(e) => setSelectedSceneId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              {scenesForShot.length === 0 ? (
                <option value="">{bn ? "— কাস্টম শট —" : "— Custom Shot —"}</option>
              ) : (
                (() => {
                  const counters = new Map<number, number>();
                  return scenesForShot.map((sc: any) => {
                    const scNum = sc.shotNumber || 1;
                    const seq = (counters.get(scNum) || 0) + 1;
                    counters.set(scNum, seq);
                    return (
                      <option key={sc.id} value={sc.id}>
                        Scene {scNum} · Shot {seq}: {sc.title} ({sc.durationSec}s)
                      </option>
                    );
                  });
                })()
              )}
            </select>
          </div>

          {/* 3. Provider */}
          <div>
            <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-teal-400">
              {bn ? "৩. প্রোভাইডার" : "3. Provider"}
            </label>
            <select
              value={selectedProviderId}
              onChange={(e) => setSelectedProviderId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              {videoProviders.map((p: any) => (
                <option key={p.id} value={p.id}>
                  {p.name.split(" (")[0]} {p.tier === "free_local" ? "(Local FREE)" : "(API)"}
                </option>
              ))}
            </select>
          </div>

          {/* 4. Model (with live cost) */}
          <div>
            <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-teal-400">
              {bn ? "৪. মডেল (API কস্টসহ)" : "4. Model (API Cost)"}
            </label>
            <select
              value={selectedModelMeta.id}
              onChange={(e) => setSelectedModelId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              {modelCatalog.map((m: any) => (
                <option key={m.id} value={m.id}>
                  {m.id} —{" "}
                  {selectedProvider?.tier === "free_local"
                    ? "FREE ($0)"
                    : formatRateLabel(m.costPerUnitUsd, m.unitLabel, currency)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

    </>
  );
};
