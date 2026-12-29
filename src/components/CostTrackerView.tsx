import React, { useMemo, useState } from "react";
import {
  Plus,
  Trash2,
  TrendingUp,
  Wallet,
  PiggyBank,
  Clock,
  Activity,
} from "lucide-react";
import {
  ApiProviderConfig,
  Currency,
  Language,
  SpendEntry,
} from "../types/studio";
import { t } from "../utils/i18n";
import { confirmOverwrite } from "../utils/contentGuard";
import { formatMoney, formatRateLabel } from "../utils/currency";

interface CostTrackerViewProps {
  providers: ApiProviderConfig[];
  ledger: SpendEntry[];
  onChangeLedger: (ledger: SpendEntry[]) => void;
  language: Language;
  currency: Currency;
}

export const CostTrackerView: React.FC<CostTrackerViewProps> = ({
  providers,
  ledger,
  onChangeLedger,
  language,
  currency,
}) => {
  const dict = t(language);
  const [llmKTokens, setLlmKTokens] = useState<number>(10);
  const [imageRequests, setImageRequests] = useState<number>(15);
  const [videoClips, setVideoClips] = useState<number>(6);
  const [dubbingMinutes, setDubbingMinutes] = useState<number>(2);
  const [voiceMinutes, setVoiceMinutes] = useState<number>(2);
  const [musicTracks, setMusicTracks] = useState<number>(1);
  const [infraHours, setInfraHours] = useState<number>(2);

  const [entryProviderId, setEntryProviderId] = useState<string>(
    providers.find((p) => p.tier === "free_local")?.id || providers[0]?.id || ""
  );
  const [entryDesc, setEntryDesc] = useState<string>("");
  const [entryRequests, setEntryRequests] = useState<number>(1);
  const [entryRuntimeMin, setEntryRuntimeMin] = useState<number>(5);
  const [entryUsdOverride, setEntryUsdOverride] = useState<string>("");

  const enabledProviders = providers.filter((p) => p.enabled);

  const getUnitsForProvider = (p: ApiProviderConfig): number => {
    if (p.category === "llm") return llmKTokens;
    if (p.category === "image") return imageRequests;
    if (p.category === "video") return videoClips;
    if (p.category === "dubbing") return dubbingMinutes;
    if (p.category === "voice") return voiceMinutes;
    if (p.category === "music") return musicTracks;
    return infraHours;
  };

  const estimates = useMemo(() => {
    return enabledProviders.map((p) => {
      const units = getUnitsForProvider(p);
      const projectedCostUsd = units * p.costPerUnitUsd;
      const cloudEquivalentUsd = units * p.cloudEquivalentCostPerUnitUsd;
      const savingsUsd = Math.max(0, cloudEquivalentUsd - projectedCostUsd);
      return {
        provider: p,
        units,
        projectedCostUsd,
        cloudEquivalentUsd,
        savingsUsd,
      };
    });
  }, [
    enabledProviders,
    llmKTokens,
    imageRequests,
    videoClips,
    dubbingMinutes,
    voiceMinutes,
    musicTracks,
    infraHours,
  ]);

  const totalProjectedUsd = estimates.reduce(
    (sum, r) => sum + r.projectedCostUsd,
    0
  );
  const totalCloudEquivalentUsd = estimates.reduce(
    (sum, r) => sum + r.cloudEquivalentUsd,
    0
  );
  const totalLocalSavingsUsd = estimates.reduce(
    (sum, r) => sum + r.savingsUsd,
    0
  );

  const totalLedgerUsd = ledger.reduce((sum, item) => sum + item.amountUsd, 0);
  const totalLoggedRequests = ledger.reduce(
    (sum, item) => sum + (item.requests || 0),
    0
  );
  const totalLoggedMinutes = ledger.reduce(
    (sum, item) => sum + (item.runtimeMinutes || 0),
    0
  );

  const handleAddLedger = (e: React.FormEvent) => {
    e.preventDefault();
    const provider = providers.find((p) => p.id === entryProviderId);
    let computedUnits = entryRequests;
    if (provider?.billingModel === "per_minute") {
      computedUnits = entryRuntimeMin;
    } else if (provider?.billingModel === "per_hour") {
      computedUnits = Number((entryRuntimeMin / 60).toFixed(2));
    }

    const computedUsd =
      entryUsdOverride.trim() !== ""
        ? Math.max(0, Number(entryUsdOverride) || 0)
        : (provider?.costPerUnitUsd || 0) * Math.max(0, computedUnits);

    const newEntry: SpendEntry = {
      id: `sp-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      providerId: provider?.id || "custom",
      providerName: provider?.name || "Custom Tool",
      description:
        entryDesc.trim() ||
        `${entryRequests} req · ${entryRuntimeMin}m runtime`,
      requests: Math.max(0, entryRequests),
      runtimeMinutes: Math.max(0, entryRuntimeMin),
      units: computedUnits,
      amountUsd: Number(computedUsd.toFixed(4)),
    };

    onChangeLedger([newEntry, ...ledger]);
    setEntryDesc("");
    setEntryUsdOverride("");
  };

  const removeLedger = async (id: string) => {
    const target = ledger.find((item) => item.id === id);
    const ok = await confirmOverwrite(true, {
      language,
      bnLabel: `খরচের এন্ট্রি "${target?.description || id}"`,
      enLabel: `ledger entry "${target?.description || id}"`,
      bnHint: "না/বাতিল চাপলে এই এন্ট্রিটি ডিলিট হবে না।",
      enHint: "Click Cancel to keep this entry.",
      danger: true,
    });
    if (!ok) return;
    onChangeLedger(ledger.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-100 sm:text-2xl">
          {dict.costTitle}
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-slate-400">
          {language === "bn"
            ? "সক্রিয় লোকাল ও ক্লাউড API-এর রিকোয়েস্ট সংখ্যা ও রানটাইম অনুযায়ী রিয়েল-টাইম খরচ, লোকাল সাশ্রয় (Savings) এবং আসল ব্যয়ের সম্পূর্ণ বাজেট অ্যানালিসিস।"
            : "Analyze enabled local, third-party gateway/infra, and first-party cloud APIs by request count and runtime duration — including exact savings from running locally."}
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <TrendingUp className="h-4 w-4 text-teal-400" />
            {language === "bn" ? "আনুমানিক খরচ (এনাবলড API)" : "Projected Cost (Enabled)"}
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-teal-300">
            {formatMoney(totalProjectedUsd, currency)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {enabledProviders.length} active service(s) · 1 USD ≈ ₹84
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
          <div className="flex items-center gap-2 text-xs text-emerald-300">
            <PiggyBank className="h-4 w-4" />
            {language === "bn" ? "লোকাল ব্যবহারে সাশ্রয়" : "Local Self-Host Savings"}
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-300">
            {formatMoney(totalLocalSavingsUsd, currency)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Cloud value: {formatMoney(totalCloudEquivalentUsd, currency)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Wallet className="h-4 w-4 text-amber-400" />
            {language === "bn" ? "মোট লগড খরচ" : "Actual Spend Ledger"}
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-100">
            {formatMoney(totalLedgerUsd, currency)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {ledger.length} transaction(s) saved locally
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Activity className="h-4 w-4 text-cyan-400" />
            {language === "bn" ? "মোট রিকোয়েস্ট ও রানটাইম" : "Requests & Runtime"}
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-cyan-300">
            {totalLoggedRequests} req · {totalLoggedMinutes.toFixed(1)}m
          </p>
          <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-500">
            <Clock className="h-3 w-3" />
            Tracked across local & cloud logs
          </p>
        </div>
      </div>

      {/* Workload Estimators + Analysis Table */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 xl:col-span-4">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-teal-300">
            {language === "bn" ? "ব্যবহারের হিসাব (স্লাইডার)" : "Workload & Runtime Inputs"}
          </h3>

          <div className="space-y-3 text-xs">
            <label className="block">
              <span className="mb-1 flex justify-between text-slate-300">
                <span>LLM Tokens (1K units)</span>
                <span className="font-mono text-teal-300">{llmKTokens}K</span>
              </span>
              <input
                type="range"
                min={1}
                max={200}
                value={llmKTokens}
                onChange={(e) => setLlmKTokens(Number(e.target.value))}
                className="w-full accent-teal-400"
              />
            </label>

            <label className="block">
              <span className="mb-1 flex justify-between text-slate-300">
                <span>Image / Banner Requests</span>
                <span className="font-mono text-teal-300">{imageRequests} req</span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={imageRequests}
                onChange={(e) => setImageRequests(Number(e.target.value))}
                className="w-full accent-teal-400"
              />
            </label>

            <label className="block">
              <span className="mb-1 flex justify-between text-slate-300">
                <span>Video Clips (Higgsfield/LTX/RunPod/Veo)</span>
                <span className="font-mono text-teal-300">{videoClips} clips</span>
              </span>
              <input
                type="range"
                min={0}
                max={50}
                value={videoClips}
                onChange={(e) => setVideoClips(Number(e.target.value))}
                className="w-full accent-teal-400"
              />
            </label>

            <label className="block">
              <span className="mb-1 flex justify-between text-slate-300">
                <span>Dubbing Runtime (Rask AI)</span>
                <span className="font-mono text-teal-300">{dubbingMinutes}m</span>
              </span>
              <input
                type="range"
                min={0}
                max={30}
                step={0.5}
                value={dubbingMinutes}
                onChange={(e) => setDubbingMinutes(Number(e.target.value))}
                className="w-full accent-teal-400"
              />
            </label>

            <label className="block">
              <span className="mb-1 flex justify-between text-slate-300">
                <span>Voiceover Audio (XTTS / ElevenLabs)</span>
                <span className="font-mono text-teal-300">{voiceMinutes}m</span>
              </span>
              <input
                type="range"
                min={0}
                max={30}
                step={0.5}
                value={voiceMinutes}
                onChange={(e) => setVoiceMinutes(Number(e.target.value))}
                className="w-full accent-teal-400"
              />
            </label>

            <label className="block">
              <span className="mb-1 flex justify-between text-slate-300">
                <span>MusicGen Tracks</span>
                <span className="font-mono text-teal-300">{musicTracks}</span>
              </span>
              <input
                type="range"
                min={0}
                max={10}
                value={musicTracks}
                onChange={(e) => setMusicTracks(Number(e.target.value))}
                className="w-full accent-teal-400"
              />
            </label>

            <label className="block">
              <span className="mb-1 flex justify-between text-slate-300">
                <span>Server Runtime (RunPod Pods / Railway)</span>
                <span className="font-mono text-teal-300">{infraHours} hr</span>
              </span>
              <input
                type="range"
                min={0}
                max={48}
                step={0.5}
                value={infraHours}
                onChange={(e) => setInfraHours(Number(e.target.value))}
                className="w-full accent-teal-400"
              />
            </label>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 xl:col-span-8">
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-teal-300">
            {language === "bn"
              ? "এনাবলড API কস্ট ও সেভিংস অ্যানালিসিস"
              : "Enabled API Cost vs. Cloud-Equivalent Savings"}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="pb-2 pr-3 font-semibold">Provider</th>
                  <th className="pb-2 pr-3 font-semibold">Group</th>
                  <th className="pb-2 pr-3 font-semibold">Rate</th>
                  <th className="pb-2 pr-3 text-right font-semibold">Units</th>
                  <th className="pb-2 pr-3 text-right font-semibold">Cloud Equiv.</th>
                  <th className="pb-2 pr-3 text-right font-semibold">Your Cost</th>
                  <th className="pb-2 text-right font-semibold">Saved</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {estimates.map((row) => (
                  <tr key={row.provider.id}>
                    <td className="py-2.5 pr-3 font-medium text-slate-200">
                      {row.provider.name}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                          row.provider.tier === "free_local"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : row.provider.tier === "third_party_infra"
                            ? "bg-cyan-500/15 text-cyan-300"
                            : "bg-amber-500/15 text-amber-300"
                        }`}
                      >
                        {row.provider.tier === "free_local"
                          ? "LOCAL"
                          : row.provider.tier === "third_party_infra"
                          ? "3RD-PARTY"
                          : "1ST-PARTY"}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-400">
                      {formatRateLabel(
                        row.provider.costPerUnitUsd,
                        row.provider.unitLabel,
                        currency
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-slate-300">
                      {row.units}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-slate-400">
                      {formatMoney(row.cloudEquivalentUsd, currency)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono font-semibold text-teal-300">
                      {formatMoney(row.projectedCostUsd, currency)}
                    </td>
                    <td className="py-2.5 text-right font-mono font-semibold text-emerald-300">
                      {row.savingsUsd > 0
                        ? formatMoney(row.savingsUsd, currency)
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Actual Spend & Usage Ledger */}
      <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-teal-300">
          {language === "bn"
            ? "আসল ব্যবহার ও খরচের লেজার (localStorage)"
            : "Actual Usage & Spend Ledger (localStorage)"}
        </h3>

        <form
          onSubmit={handleAddLedger}
          className="grid gap-3 rounded-xl border border-slate-800 bg-slate-950 p-3 md:grid-cols-12"
        >
          <select
            value={entryProviderId}
            onChange={(e) => setEntryProviderId(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-slate-100 md:col-span-3"
          >
            {providers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={entryDesc}
            onChange={(e) => setEntryDesc(e.target.value)}
            placeholder="Note (e.g. 6x LTX shots or 45m RunPod)"
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-slate-100 md:col-span-3"
          />
          <input
            type="number"
            min={0}
            value={entryRequests}
            onChange={(e) => setEntryRequests(Number(e.target.value) || 0)}
            placeholder="Requests"
            title="Number of requests"
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-slate-100 md:col-span-1"
          />
          <input
            type="number"
            min={0}
            step={0.5}
            value={entryRuntimeMin}
            onChange={(e) => setEntryRuntimeMin(Number(e.target.value) || 0)}
            placeholder="Min"
            title="Runtime minutes"
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-slate-100 md:col-span-1"
          />
          <input
            type="number"
            min={0}
            step={0.01}
            value={entryUsdOverride}
            onChange={(e) => setEntryUsdOverride(e.target.value)}
            placeholder="USD (auto)"
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-slate-100 md:col-span-2"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-teal-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-teal-400 md:col-span-2"
          >
            <Plus className="h-3.5 w-3.5" />
            Log Usage
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="pb-2 pr-3 font-semibold">Date</th>
                <th className="pb-2 pr-3 font-semibold">Provider</th>
                <th className="pb-2 pr-3 font-semibold">Description</th>
                <th className="pb-2 pr-3 text-right font-semibold">Requests</th>
                <th className="pb-2 pr-3 text-right font-semibold">Runtime (m)</th>
                <th className="pb-2 pr-3 text-right font-semibold">Amount</th>
                <th className="pb-2 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {ledger.map((item) => (
                <tr key={item.id}>
                  <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-400">
                    {item.date}
                  </td>
                  <td className="py-2.5 pr-3 font-medium text-slate-200">
                    {item.providerName}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-300">
                    {item.description}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono text-slate-300">
                    {item.requests ?? item.units}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono text-slate-300">
                    {(item.runtimeMinutes ?? 0).toFixed(1)}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono font-semibold text-teal-300">
                    {item.amountUsd <= 0 ? (
                      <span className="text-emerald-300">
                        {formatMoney(0, currency)} (Local)
                      </span>
                    ) : (
                      formatMoney(item.amountUsd, currency)
                    )}
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => void removeLedger(item.id)}
                      className="text-slate-500 hover:text-rose-400"
                      title="Delete entry"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
