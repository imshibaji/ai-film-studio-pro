import React, { useMemo, useState } from "react";
import { usePersistedState } from "../hooks/usePersistedState";
import {
  CheckCircle2,
  KeyRound,
  RotateCcw,
  Server,
  Cloud,
  Network,
  Eye,
  EyeOff,
  PiggyBank,
  RefreshCw,
  Loader2,
  Cpu,
  AlertCircle,
  Search,
  Plus,
  X,
  Layers,
  Trash2,
  Pencil,
  Sparkles,
} from "lucide-react";
import { ApiCategory, ApiProviderConfig, Currency, Language, ModelCatalogItem } from "../types/studio";
import { t } from "../utils/i18n";
import { formatMoney, formatRateLabel } from "../utils/currency";
import { DEFAULT_API_PROVIDERS } from "../utils/storage";
import { fetchAvailableModels, loadAndActivateModel } from "../utils/llm";
import { isDrawThingsProvider } from "../utils/drawThingsApi";
import { isVoiceboxProvider } from "../utils/voiceboxApi";
import { CATEGORY_USAGE_MAP, findCatalogModel, getCatalogForProvider } from "../utils/modelCatalog";
import { CustomApiModal } from "./CustomApiModal";

interface ApiHubViewProps {
  providers: ApiProviderConfig[];
  onChangeProviders: (providers: ApiProviderConfig[]) => void;
  language: Language;
  currency: Currency;
}

const CATEGORY_FILTERS: { id: "all" | ApiCategory; label: string; bn: string }[] = [
  { id: "all", label: "All", bn: "সব" },
  { id: "llm", label: "LLM", bn: "LLM" },
  { id: "video", label: "Video", bn: "ভিডিও" },
  { id: "voice", label: "Voice / TTS", bn: "ভয়েস" },
  { id: "music", label: "Music / SFX", bn: "মিউজিক" },
  { id: "image", label: "Image", bn: "ইমেজ" },
  { id: "dubbing", label: "Dubbing", bn: "ডাবিং" },
  { id: "infra", label: "Infra / GPU", bn: "সার্ভার" },
];

export const ApiHubView: React.FC<ApiHubViewProps> = ({
  providers,
  onChangeProviders,
  language,
  currency,
}) => {
  const dict = t(language);
  const bn = language === "bn";
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [savedBanner, setSavedBanner] = useState(false);
  const [categoryFilter, setCategoryFilter] = usePersistedState<"all" | "custom" | ApiCategory>("afas_api_cat_filter_v1", "all");
  const [searchQuery, setSearchQuery] = useState("");
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [showAllPresets, setShowAllPresets] = useState(false);
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [modelsByProvider, setModelsByProvider] = useState<Record<string, ModelCatalogItem[]>>({});
  const [statusByProvider, setStatusByProvider] = useState<
    Record<string, { phase: "idle" | "fetching" | "loading" | "ready" | "error"; message: string }>
  >({});

  const updateProvider = (id: string, patch: Partial<ApiProviderConfig>) => {
    onChangeProviders(providers.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    setSavedBanner(true);
    window.setTimeout(() => setSavedBanner(false), 1200);
  };

  const addCustomProviders = (newItems: ApiProviderConfig[]) => {
    if (newItems.length === 0) return;
    onChangeProviders([...newItems, ...providers]);
    setSavedBanner(true);
    window.setTimeout(() => setSavedBanner(false), 1600);
  };

  const deleteCustomProvider = (id: string) => {
    onChangeProviders(providers.filter((p) => p.id !== id));
    setSavedBanner(true);
    window.setTimeout(() => setSavedBanner(false), 1200);
  };

  const getMergedCatalog = (provider: ApiProviderConfig): ModelCatalogItem[] => {
    // Strict rule: for LLM providers, NEVER mix hardcoded catalog models.
    // Show only real live-fetched / user-imported customModels.
    if (provider.category === "llm") {
      return provider.customModels || [];
    }
    const base = getCatalogForProvider(provider.id);
    const custom = provider.customModels || [];
    if (custom.length === 0) return base;
    const seen = new Set(custom.map((m) => m.id));
    return [...custom, ...base.filter((b) => !seen.has(b.id))];
  };

  const handleFetchModels = async (provider: ApiProviderConfig) => {
    const catalog = getMergedCatalog(provider);
    if (
      provider.category !== "llm" &&
      !provider.isCustom &&
      !isDrawThingsProvider(provider) &&
      !isVoiceboxProvider(provider)
    ) {
      // Load full priced catalog immediately for Video / Audio / Image / Infra APIs
      setModelsByProvider((prev) => ({ ...prev, [provider.id]: catalog }));
      setStatusByProvider((prev) => ({
        ...prev,
        [provider.id]: {
          phase: "ready",
          message: bn
            ? `${catalog.length}টি প্রাইসড মডেল লোড হয়েছে (${provider.name})। একাধিক মডেল সিলেক্ট করে পুল তৈরি করুন।`
            : `Loaded ${catalog.length} priced model(s) for ${provider.name}. Select and add multiple models below.`,
        },
      }));
      return;
    }

    // Strict check: provider must be enabled before fetching live LLM models
    if (!provider.enabled) {
      setModelsByProvider((prev) => ({ ...prev, [provider.id]: [] }));
      setStatusByProvider((prev) => ({
        ...prev,
        [provider.id]: {
          phase: "error",
          message: bn
            ? `${provider.name} এখন বন্ধ (Disabled) আছে। লাইভ মডেল লোড করতে আগে এটি Enabled করুন।`
            : `${provider.name} is currently disabled. Enable it first to fetch live models from the API.`,
        },
      }));
      return;
    }

    setStatusByProvider((prev) => ({
      ...prev,
      [provider.id]: { phase: "fetching", message: `Connecting to ${provider.name}...` },
    }));
    try {
      const liveList = await fetchAvailableModels(provider, (msg) =>
        setStatusByProvider((prev) => ({
          ...prev,
          [provider.id]: { phase: "fetching", message: msg },
        }))
      );
      if (liveList.length === 0) {
        setModelsByProvider((prev) => ({ ...prev, [provider.id]: [] }));
        setStatusByProvider((prev) => ({
          ...prev,
          [provider.id]: {
            phase: "error",
            message: bn
              ? `${provider.name} API থেকে কোনো লাইভ মডেল পাওয়া যায়নি (০টি মডেল)। কোনো কাল্পনিক মডেল দেখানো হচ্ছে না।`
              : `No live models returned from ${provider.name} API (0 models). No placeholder models shown.`,
          },
        }));
        return;
      }

      // Strict rule: show ONLY the real live models returned by the API
      const knownPriceMap = getCatalogForProvider(provider.id);
      const freshLive: ModelCatalogItem[] = liveList.map((m) => {
        const knownPrice = knownPriceMap.find((c) => c.id === m.id);
        return {
          id: m.id,
          label: m.label || m.id,
          costPerUnitUsd: m.costPerUnitUsd ?? knownPrice?.costPerUnitUsd ?? provider.costPerUnitUsd,
          unitLabel: m.unitLabel || knownPrice?.unitLabel || provider.unitLabel,
          details: m.details || knownPrice?.details,
          tier: m.tier || knownPrice?.tier,
        };
      });
      setModelsByProvider((prev) => ({ ...prev, [provider.id]: freshLive }));
      updateProvider(provider.id, {
        customModels: freshLive,
        loadedModels: freshLive.map((m) => m.id),
        model: freshLive.some((m) => m.id === provider.model) ? provider.model : freshLive[0].id,
      });
      setStatusByProvider((prev) => ({
        ...prev,
        [provider.id]: {
          phase: "ready",
          message: bn
            ? `লাইভ API থেকে ${freshLive.length}টি আসল মডেল লোড হয়েছে (${provider.name})।`
            : `Loaded ${freshLive.length} live model(s) directly from ${provider.name} API.`,
        },
      }));
    } catch (err) {
      // Strict rule: NEVER fall back to fake/hardcoded catalog models on LLM fetch error
      setModelsByProvider((prev) => ({ ...prev, [provider.id]: [] }));
      setStatusByProvider((prev) => ({
        ...prev,
        [provider.id]: {
          phase: "error",
          message: bn
            ? `লাইভ মডেল লোড ব্যর্থ: ${err instanceof Error ? err.message : String(err)} — কোনো কাল্পনিক মডেল দেখানো হচ্ছে না।`
            : `Live fetch failed: ${err instanceof Error ? err.message : String(err)} — no placeholder models shown.`,
        },
      }));
    }
  };

  const applyModelSelection = (provider: ApiProviderConfig, modelId: string, addToPool = true) => {
    const meta =
      (modelsByProvider[provider.id] || []).find((m) => m.id === modelId) ||
      findCatalogModel(provider.id, modelId);
    const currentPool = provider.loadedModels || (provider.model ? [provider.model] : []);
    const nextPool = addToPool && !currentPool.includes(modelId) ? [...currentPool, modelId] : currentPool;
    const patch: Partial<ApiProviderConfig> = {
      model: modelId,
      enabled: true,
      loadedModels: nextPool,
    };
    if (meta) {
      patch.costPerUnitUsd = meta.costPerUnitUsd;
      patch.unitLabel = meta.unitLabel;
    }
    updateProvider(provider.id, patch);
  };

  const removeFromPool = (provider: ApiProviderConfig, modelId: string) => {
    const currentPool = provider.loadedModels || [provider.model];
    const nextPool = currentPool.filter((m) => m !== modelId);
    updateProvider(provider.id, {
      loadedModels: nextPool,
      model: provider.model === modelId ? nextPool[0] || "" : provider.model,
    });
  };

  const handleLoadModel = async (provider: ApiProviderConfig, modelId: string) => {
    if (!modelId.trim()) return;
    if (provider.category !== "llm") {
      applyModelSelection(provider, modelId, true);
      const meta = findCatalogModel(provider.id, modelId);
      setStatusByProvider((prev) => ({
        ...prev,
        [provider.id]: {
          phase: "ready",
          message: meta
            ? `${meta.label} active (${provider.tier === "free_local" ? "$0 local" : formatRateLabel(meta.costPerUnitUsd, meta.unitLabel, currency)}).`
            : `Model "${modelId}" added & activated.`,
        },
      }));
      return;
    }

    setStatusByProvider((prev) => ({
      ...prev,
      [provider.id]: { phase: "loading", message: `Loading "${modelId}" on ${provider.name}...` },
    }));
    try {
      const msg = await loadAndActivateModel(provider, modelId, (step) =>
        setStatusByProvider((prev) => ({
          ...prev,
          [provider.id]: { phase: "loading", message: step },
        }))
      );
      applyModelSelection(provider, modelId, true);
      setStatusByProvider((prev) => ({
        ...prev,
        [provider.id]: { phase: "ready", message: msg },
      }));
    } catch (err) {
      applyModelSelection(provider, modelId, true);
      setStatusByProvider((prev) => ({
        ...prev,
        [provider.id]: {
          phase: "error",
          message: err instanceof Error ? err.message : String(err),
        },
      }));
    }
  };

  const activeCount = useMemo(() => providers.filter((p) => p.enabled).length, [providers]);
  const inactiveProviders = useMemo(() => providers.filter((p) => !p.enabled), [providers]);

  const filteredProviders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return providers.filter((p) => {
      if (!showAllPresets && !p.enabled && !q) return false;
      if (categoryFilter === "custom" && !p.isCustom) return false;
      if (categoryFilter !== "all" && categoryFilter !== "custom" && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.model.toLowerCase().includes(q) ||
        p.notes.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.hubGroupName || "").toLowerCase().includes(q)
      );
    });
  }, [providers, categoryFilter, searchQuery, showAllPresets]);

  const localProviders = filteredProviders.filter((p) => p.tier === "free_local");
  const infraProviders = filteredProviders.filter((p) => p.tier === "third_party_infra");
  const firstPartyProviders = filteredProviders.filter((p) => p.tier === "optional_paid");

  const resetDefaults = () => {
    onChangeProviders(DEFAULT_API_PROVIDERS);
    setSavedBanner(true);
    window.setTimeout(() => setSavedBanner(false), 1500);
  };

  const toggleKeyVisibility = (id: string) => {
    setRevealedKeys((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderCard = (provider: ApiProviderConfig) => {
    const isLocal = provider.tier === "free_local";
    const isInfra = provider.tier === "third_party_infra";
    const isRevealed = Boolean(revealedKeys[provider.id]);
    const list = modelsByProvider[provider.id] || getMergedCatalog(provider);
    const loadedPool = provider.loadedModels?.length
      ? provider.loadedModels
      : provider.model
      ? [provider.model]
      : [];
    const st = statusByProvider[provider.id];
    const busy = st?.phase === "fetching" || st?.phase === "loading";
    const usedTabs = provider.usedInTabs || CATEGORY_USAGE_MAP[provider.category] || [];

    const borderClass = provider.enabled
      ? isLocal
        ? "border-emerald-500/35 bg-slate-900/80"
        : isInfra
        ? "border-cyan-500/35 bg-slate-900/80"
        : "border-amber-500/35 bg-slate-900/80"
      : "border-slate-800 bg-slate-900/40 opacity-85";

    const badgeClass = isLocal
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
      : isInfra
      ? "border-cyan-500/30 bg-cyan-500/10 text-cyan-300"
      : "border-amber-500/30 bg-amber-500/10 text-amber-300";

    const badgeLabel = isLocal
      ? dict.freeLocalBadge
      : isInfra
      ? bn
        ? "৩য় পক্ষ / ইনফ্রা"
        : "3RD-PARTY / INFRA"
      : bn
      ? "১ম পক্ষ ক্লাউড"
      : "1ST-PARTY CLOUD";

    return (
      <div key={provider.id} className={`rounded-2xl border p-4 transition ${borderClass}`}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h4 className="text-sm font-bold text-slate-100">{provider.name}</h4>
              <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase ${badgeClass}`}>
                {badgeLabel}
              </span>
              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-300">
                {provider.category}
              </span>
              {provider.isCustom && (
                <span className="rounded border border-teal-500/40 bg-teal-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-teal-300">
                  CUSTOM
                </span>
              )}
              {provider.hubGroupName && (
                <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] text-cyan-200">
                  {provider.hubGroupName}
                </span>
              )}
              {provider.pricingPlanName && (
                <span className="rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[10px] text-slate-300">
                  {provider.pricingPlanName}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-400">{provider.notes}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {bn ? "ব্যবহৃত হয়:" : "Used in:"}
              </span>
              {usedTabs.map((tabName) => (
                <span
                  key={tabName}
                  className="rounded border border-slate-700/80 bg-slate-950/70 px-1.5 py-0.5 text-[10px] font-medium text-teal-300"
                >
                  {tabName}
                </span>
              ))}
              {isLocal && provider.cloudEquivalentCostPerUnitUsd > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                  <PiggyBank className="h-3 w-3" />
                  {bn
                    ? `ক্লাউডে ~${formatMoney(provider.cloudEquivalentCostPerUnitUsd, currency, 4)}/${provider.unitLabel} → লোকালে $0!`
                    : `Cloud ~${formatMoney(provider.cloudEquivalentCostPerUnitUsd, currency, 4)}/${provider.unitLabel} → $0 local`}
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {provider.isCustom && (
              <button
                type="button"
                onClick={() => deleteCustomProvider(provider.id)}
                className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1 text-rose-300 hover:bg-rose-500/20"
                title={bn ? "কাস্টম প্রোভাইডার মুছে ফেলুন" : "Remove custom provider"}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={provider.enabled}
                onChange={(e) => updateProvider(provider.id, { enabled: e.target.checked })}
                className="h-4 w-4 rounded accent-teal-500"
              />
              <span className={provider.enabled ? "text-teal-300" : "text-slate-500"}>
                {provider.enabled ? (bn ? "সক্রিয়" : "Enabled") : "Off"}
              </span>
            </label>
          </div>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">Endpoint URL</label>
            <input
              type="text"
              value={provider.endpoint}
              onChange={(e) => updateProvider(provider.id, { endpoint: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-[11px] text-teal-200 focus:border-teal-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              {bn ? "সক্রিয় মডেল / ইনস্ট্যান্স" : "Active Model / Instance"}
            </label>
            <input
              type="text"
              value={provider.model}
              onChange={(e) => updateProvider(provider.id, { model: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-[11px] text-slate-100 focus:border-teal-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-12">
          <div className="sm:col-span-8">
            <label className="mb-1 flex items-center gap-1 text-[11px] text-slate-400">
              <KeyRound className="h-3 w-3" />
              API Key {isLocal ? "(Optional locally)" : "(Stored locally)"}
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type={isRevealed ? "text" : "password"}
                value={provider.apiKey}
                onChange={(e) => updateProvider(provider.id, { apiKey: e.target.value })}
                placeholder={isLocal ? "Not required locally" : "sk-... / API token"}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-[11px] text-slate-100 focus:border-teal-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => toggleKeyVisibility(provider.id)}
                className="rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-400 hover:text-slate-200"
                title={isRevealed ? "Hide key" : "Show key"}
              >
                {isRevealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
          <div className="sm:col-span-4">
            <label className="mb-1 flex items-center justify-between text-[11px] text-slate-400">
              <span>{bn ? "সক্রিয় মডেলের প্রাইস" : "Active Model Price"}</span>
              <button
                type="button"
                onClick={() => setEditingPriceId(editingPriceId === provider.id ? null : provider.id)}
                className="inline-flex items-center gap-0.5 text-[10px] text-teal-400 hover:text-teal-200"
                title={bn ? "প্রাইস প্ল্যান এডিট করুন" : "Edit pricing plan"}
              >
                <Pencil className="h-2.5 w-2.5" />
                {bn ? "এডিট" : "Edit"}
              </button>
            </label>
            {editingPriceId === provider.id ? (
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min="0"
                  step="0.0001"
                  value={provider.costPerUnitUsd}
                  onChange={(e) =>
                    updateProvider(provider.id, { costPerUnitUsd: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="w-20 rounded-lg border border-teal-500/50 bg-slate-950 px-2 py-1 font-mono text-[11px] text-teal-200 focus:outline-none"
                />
                <input
                  type="text"
                  value={provider.unitLabel}
                  onChange={(e) => updateProvider(provider.id, { unitLabel: e.target.value })}
                  className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-1 text-[10.5px] text-slate-200 focus:outline-none"
                />
              </div>
            ) : (
              <div className="rounded-lg border border-teal-500/30 bg-slate-950 px-2.5 py-1.5 font-mono text-[11px] font-bold text-teal-300">
                {isLocal && provider.costPerUnitUsd === 0
                  ? bn
                    ? "ফ্রি ($0)"
                    : "FREE ($0)"
                  : formatRateLabel(provider.costPerUnitUsd, provider.unitLabel, currency)}
              </div>
            )}
          </div>
        </div>

        {/* Universal Model Loader & Multi-Model Priced Pool */}
        <div className="mt-3 space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleFetchModels(provider)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-teal-500/40 bg-teal-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-teal-300 hover:bg-teal-500/20 disabled:opacity-50"
            >
              {st?.phase === "fetching" ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <RefreshCw className="h-3 w-3" />
              )}
              {bn ? "মডেল লোড" : "Fetch Models"}
            </button>

            {list.length > 0 && (
              <select
                value={provider.model}
                onChange={(e) => {
                  const chosen = e.target.value;
                  applyModelSelection(provider, chosen, true);
                }}
                className="min-w-[190px] flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-slate-100 focus:border-teal-500 focus:outline-none"
              >
                {!list.some((m) => m.id === provider.model) && provider.model && (
                  <option value={provider.model}>{provider.model}</option>
                )}
                {list.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} —{" "}
                    {isLocal
                      ? "FREE ($0)"
                      : formatRateLabel(m.costPerUnitUsd, m.unitLabel, currency)}
                    {m.tier ? ` [${m.tier}]` : ""}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => handleLoadModel(provider, provider.model)}
              disabled={busy || !provider.model.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-2.5 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-teal-400 disabled:opacity-50"
            >
              {st?.phase === "loading" ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Cpu className="h-3 w-3" />
              )}
              {bn ? "লোড / সক্রিয়" : "Load Model"}
            </button>
          </div>

          {/* Multi-model loaded pool with live price chips */}
          {loadedPool.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <Layers className="h-3 w-3" />
                {bn ? `লোডেড পুল (${loadedPool.length}):` : `Loaded Pool (${loadedPool.length}):`}
              </span>
              {loadedPool.map((mid) => {
                const isActive = mid === provider.model;
                const meta =
                  list.find((m) => m.id === mid) || findCatalogModel(provider.id, mid);
                const priceText = isLocal
                  ? "$0"
                  : formatRateLabel(
                      meta?.costPerUnitUsd ?? provider.costPerUnitUsd,
                      meta?.unitLabel ?? provider.unitLabel,
                      currency
                    );
                return (
                  <span
                    key={mid}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] transition ${
                      isActive
                        ? "border-teal-500 bg-teal-500/20 text-teal-200"
                        : "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => applyModelSelection(provider, mid, false)}
                      className="flex items-center gap-1"
                      title={bn ? "সক্রিয় মডেল হিসেবে সেট করুন" : "Set as active model"}
                    >
                      <span>{meta?.label || mid}</span>
                      <span className="rounded bg-slate-950/70 px-1 text-[9.5px] font-bold text-amber-300">
                        {priceText}
                      </span>
                    </button>
                    {loadedPool.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeFromPool(provider, mid)}
                        className="ml-0.5 text-slate-500 hover:text-rose-400"
                        aria-label="Remove model"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    )}
                  </span>
                );
              })}
              {list.some((m) => !loadedPool.includes(m.id)) && (
                <button
                  type="button"
                  onClick={() => {
                    const next = list.find((m) => !loadedPool.includes(m.id));
                    if (next) applyModelSelection(provider, next.id, true);
                  }}
                  className="inline-flex items-center gap-0.5 rounded-md border border-dashed border-slate-600 px-1.5 py-0.5 text-[10px] text-slate-400 hover:border-teal-500/60 hover:text-teal-300"
                >
                  <Plus className="h-2.5 w-2.5" />
                  {bn ? "আরও মডেল" : "Add Model"}
                </button>
              )}
            </div>
          )}

          {st && (
            <div
              className={`flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[10.5px] ${
                st.phase === "error"
                  ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
                  : st.phase === "ready"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-teal-500/30 bg-teal-500/10 text-teal-200"
              }`}
            >
              {st.phase === "error" ? (
                <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
              ) : st.phase === "ready" ? (
                <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0" />
              ) : (
                <Loader2 className="mt-0.5 h-3 w-3 shrink-0 animate-spin" />
              )}
              <span>{st.message}</span>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 sm:text-2xl">{dict.apiTitle}</h2>
          <p className="mt-1 max-w-3xl text-sm text-slate-400">
            {bn
              ? "সেলফ-হোস্টেড লোকাল ইঞ্জিন, থার্ড-পার্টি ভিডিও/অডিও API (Kling AI, Seedance, Runway Gen-4, Hailuo, Luma Ray 2, Pika, Suno, Cartesia, Rask, Fal, Replicate, RunPod) এবং ফার্স্ট-পার্টি ক্লাউড API (Gemini, Google Veo 3, ElevenLabs, OpenAI Sora/GPT, Claude) — প্রতিটি মডেলের লাইভ প্রাইস ও মাল্টি-মডেল লোডারসহ।"
              : "Manage Self-Hosted Local engines, 3rd-Party Video/Audio APIs (Kling AI, Seedance, Runway Gen-4, Hailuo, Luma Ray 2, Pika, Suno, Cartesia, Rask, Fal, Replicate, RunPod), and 1st-Party Cloud APIs (Gemini, Google Veo 3, ElevenLabs, OpenAI Sora/GPT, Claude) with multi-model loading and live USD/INR pricing."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {savedBanner && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Auto-saved
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowAllPresets((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
              showAllPresets
                ? "border-amber-400/60 bg-amber-500/15 text-amber-200"
                : "border-slate-700 bg-slate-900 text-slate-200 hover:border-teal-500/50"
            }`}
          >
            {showAllPresets
              ? bn
                ? `শুধু অ্যাক্টিভ (${activeCount})`
                : `Active Only (${activeCount})`
              : bn
              ? `+ সব প্রিসেট দেখুন (${inactiveProviders.length})`
              : `+ Add Preset (${inactiveProviders.length})`}
          </button>
          <button
            type="button"
            onClick={() => setCustomModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-teal-400"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {bn ? "+ কাস্টম API যোগ" : "+ Add Custom API"}
          </button>
          <button
            type="button"
            onClick={resetDefaults}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-teal-500/50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORY_FILTERS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                categoryFilter === cat.id
                  ? "border-teal-500 bg-teal-500/20 text-teal-200"
                  : "border-slate-700/80 bg-slate-950 text-slate-400 hover:text-slate-200"
              }`}
            >
              {bn ? cat.bn : cat.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setCategoryFilter("custom")}
            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              categoryFilter === "custom"
                ? "border-cyan-500 bg-cyan-500/20 text-cyan-200"
                : "border-slate-700/80 bg-slate-950 text-cyan-400 hover:text-cyan-200"
            }`}
          >
            {bn ? `কাস্টম (${providers.filter((x) => x.isCustom).length})` : `Custom (${providers.filter((x) => x.isCustom).length})`}
          </button>
        </div>
        <div className="relative min-w-[210px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={bn ? "প্রোভাইডার বা মডেল খুঁজুন..." : "Search provider or model..."}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
          />
        </div>
      </div>

      {/* 1. SELF-HOSTED / LOCAL */}
      {localProviders.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-300">
              1. Self-Hosted / Local Engines ({localProviders.length})
            </h3>
          </div>
          <div className="grid gap-4 xl:grid-cols-2">{localProviders.map(renderCard)}</div>
        </section>
      )}

      {/* 2. THIRD-PARTY GATEWAYS, AUDIO/VIDEO & INFRA */}
      {infraProviders.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Network className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-300">
              2. Third-Party Video, Audio & Cloud Infra APIs ({infraProviders.length})
            </h3>
          </div>
          <div className="grid gap-4 xl:grid-cols-2">{infraProviders.map(renderCard)}</div>
        </section>
      )}

      {/* 3. FIRST-PARTY CLOUD APIs */}
      {firstPartyProviders.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Cloud className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-bold uppercase tracking-wider text-amber-300">
              3. First-Party Cloud APIs ({firstPartyProviders.length})
            </h3>
          </div>
          <div className="grid gap-4 xl:grid-cols-2">{firstPartyProviders.map(renderCard)}</div>
        </section>
      )}

      <CustomApiModal
        isOpen={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        onAddProviders={addCustomProviders}
        language={language}
        currency={currency}
      />
    </div>
  );
};
