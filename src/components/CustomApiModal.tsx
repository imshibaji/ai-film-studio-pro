import React, { useState } from "react";
import { parseManifestObject } from "./api/parseManifestObject";
import { CustomApiDiscoveredTable } from "./api/CustomApiDiscoveredTable";
import { CustomApiPresetsTab } from "./api/CustomApiPresetsTab";
import { CustomApiImportTab } from "./api/CustomApiImportTab";
import {
  X,
  Plus,
  RefreshCw,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Upload,
  Globe,
  Sparkles,
  FileJson,
  Layers,
  Trash2,
  Eye,
  EyeOff,
  Download,
} from "lucide-react";
import {
  ApiCategory,
  ApiProviderConfig,
  ApiTier,
  AuthHeaderType,
  BillingModel,
  Currency,
  Language,
  ModelCatalogItem,
} from "../types/studio";
import {
  buildAuthHeaders,
  buildModelsUrl,
  defaultUnitForCategory,
  detectModelCategory,
  parseUnknownModelsPayload,
} from "../utils/llm";
import { CATEGORY_USAGE_MAP } from "../utils/modelCatalog";
import { formatRateLabel } from "../utils/currency";

import { CustomApiModalProps, DiscoveredModelRow, ParsedImportProvider, FREE_LLM_API_REFERENCE_MANIFEST, QuickPreset, QUICK_PRESETS, CATEGORY_OPTIONS, slugify, tierToGroup, categoryLabel } from "./api/customApiPresets";

export const CustomApiModal: React.FC<CustomApiModalProps> = ({
  isOpen,
  onClose,
  onAddProviders,
  language,
  currency,
}) => {
  const bn = language === "bn";
  const [activeTab, setActiveTab] = useState<"single" | "import" | "presets">("single");

  // Tab 1: Single / Unknown Provider state
  const [name, setName] = useState("");
  const [hubGroupName, setHubGroupName] = useState("");
  const [category, setCategory] = useState<ApiCategory>("llm");
  const [tier, setTier] = useState<ApiTier>("free_local");
  const [pricingPlanName, setPricingPlanName] = useState("Free Tier ($0)");
  const [endpoint, setEndpoint] = useState("http://localhost:3001/v1");
  const [modelsEndpoint, setModelsEndpoint] = useState("/models");
  const [authHeaderType, setAuthHeaderType] = useState<AuthHeaderType>("bearer");
  const [customAuthHeaderName, setCustomAuthHeaderName] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [billingModel, setBillingModel] = useState<BillingModel>("per_1k_tokens");
  const [unitLabel, setUnitLabel] = useState("1K tokens");
  const [costPerUnitUsd, setCostPerUnitUsd] = useState(0);
  const [notes, setNotes] = useState("");
  const [autoSplitByCategory, setAutoSplitByCategory] = useState(true);
  const [discoveredModels, setDiscoveredModels] = useState<DiscoveredModelRow[]>([]);
  const [fetchStatus, setFetchStatus] = useState<{
    phase: "idle" | "fetching" | "ready" | "error";
    message: string;
  }>({ phase: "idle", message: "" });

  // Manual model inline input
  const [manualModelId, setManualModelId] = useState("");
  const [manualModelCost, setManualModelCost] = useState("0");
  const [manualModelCat, setManualModelCat] = useState<ApiCategory>("llm");

  // Tab 2: Multi-Service JSON Import state
  const [manifestUrl, setManifestUrl] = useState("");
  const [manifestText, setManifestText] = useState("");
  const [importApiKey, setImportApiKey] = useState("");
  const [parsedImports, setParsedImports] = useState<ParsedImportProvider[]>([]);
  const [importStatus, setImportStatus] = useState<{
    phase: "idle" | "loading" | "ready" | "error";
    message: string;
  }>({ phase: "idle", message: "" });

  if (!isOpen) return null;

  const handleCategoryChange = (next: ApiCategory) => {
    setCategory(next);
    setUnitLabel(defaultUnitForCategory(next));
    setManualModelCat(next);
    if (next === "llm") setBillingModel("per_1k_tokens");
    else if (next === "voice" || next === "dubbing") setBillingModel("per_minute");
    else if (next === "infra") setBillingModel("per_hour");
    else setBillingModel("per_request");
  };

  const handleAutoFetchModels = async () => {
    if (!endpoint.trim()) {
      setFetchStatus({
        phase: "error",
        message: bn ? "আগে Base Endpoint URL দিন।" : "Please enter a Base Endpoint URL first.",
      });
      return;
    }
    const tempProvider: ApiProviderConfig = {
      id: "temp_probe",
      name: name.trim() || "Custom API",
      providerGroup: tierToGroup(tier),
      category,
      tier,
      billingModel,
      enabled: true,
      endpoint: endpoint.trim(),
      model: "",
      apiKey: apiKey.trim(),
      costPerUnitUsd,
      cloudEquivalentCostPerUnitUsd: 0,
      unitLabel,
      notes,
      authHeaderType,
      customAuthHeaderName: customAuthHeaderName.trim(),
      modelsEndpoint: modelsEndpoint.trim() || "/models",
    };

    const url = buildModelsUrl(tempProvider);
    const headers = buildAuthHeaders(tempProvider);
    setFetchStatus({
      phase: "fetching",
      message: bn ? `সংযোগ হচ্ছে: ${url}...` : `Fetching models from ${url}...`,
    });

    try {
      const res = await fetch(url, { headers });
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`HTTP ${res.status}: ${txt.slice(0, 180)}`);
      }
      const data = await res.json();
      const parsed = parseUnknownModelsPayload(data);
      if (parsed.length === 0) {
        throw new Error(
          bn
            ? "রেসপন্স পাওয়া গেছে কিন্তু কোনো মডেল লিস্ট খুঁজে পাওয়া যায়নি। নিচে ম্যানুয়ালি মডেল যোগ করুন বা JSON Import ব্যবহার করুন।"
            : "Endpoint responded, but no models array was detected. Add models manually below or use JSON Import."
        );
      }

      const rows: DiscoveredModelRow[] = parsed.map((m) => {
        const cat = m.category || category;
        return {
          selected: true,
          id: m.id,
          label: m.label || m.id,
          category: cat,
          costPerUnitUsd: m.costPerUnitUsd ?? (tier === "free_local" ? 0 : costPerUnitUsd),
          unitLabel: m.unitLabel || defaultUnitForCategory(cat),
          tier: m.tier || (m.costPerUnitUsd === 0 ? "budget" : "balanced"),
          details: m.details,
        };
      });
      setDiscoveredModels(rows);
      const uniqueCats = Array.from(new Set(rows.map((r) => r.category)));
      setFetchStatus({
        phase: "ready",
        message: bn
          ? `${rows.length}টি মডেল অটো-লোড হয়েছে (${uniqueCats.length}টি ক্যাটাগরি: ${uniqueCats.join(", ")})।`
          : `Auto-loaded ${rows.length} model(s) across ${uniqueCats.length} category(s): ${uniqueCats.join(", ")}.`,
      });
    } catch (err) {
      setFetchStatus({
        phase: "error",
        message: bn
          ? `অটো-ফেচ ব্যর্থ: ${err instanceof Error ? err.message : String(err)} (CORS ব্লক বা সার্ভার অফলাইন হলে নিচে ম্যানুয়ালি মডেল যোগ করুন অথবা JSON Import ট্যাব ব্যবহার করুন)`
          : `Auto-fetch failed: ${err instanceof Error ? err.message : String(err)} (If server is offline or CORS-blocked, add models manually below or use JSON Import.)`,
      });
    }
  };

  const handleAddManualModel = () => {
    const id = manualModelId.trim();
    if (!id) return;
    const costNum = Math.max(0, Number(manualModelCost) || 0);
    setDiscoveredModels((prev) => [
      ...prev,
      {
        selected: true,
        id,
        label: id,
        category: manualModelCat,
        costPerUnitUsd: costNum,
        unitLabel: defaultUnitForCategory(manualModelCat),
        tier: costNum === 0 ? "budget" : "balanced",
      },
    ]);
    setManualModelId("");
  };

  const handleSaveSingle = () => {
    const baseName = name.trim() || "Custom API Provider";
    const cleanEndpoint = endpoint.trim().replace(/\/+$/, "");
    if (!cleanEndpoint) return;

    const selectedModels = discoveredModels.filter((m) => m.selected);
    const stamp = Date.now().toString(36);

    // If auto-split is enabled and multiple categories were discovered, create one provider card per category!
    if (autoSplitByCategory && selectedModels.length > 0) {
      const grouped = new Map<ApiCategory, DiscoveredModelRow[]>();
      for (const m of selectedModels) {
        const list = grouped.get(m.category) || [];
        list.push(m);
        grouped.set(m.category, list);
      }

      if (grouped.size > 1) {
        const created: ApiProviderConfig[] = [];
        grouped.forEach((rows, cat) => {
          const catalogItems: ModelCatalogItem[] = rows.map((r) => ({
            id: r.id,
            label: r.label,
            costPerUnitUsd: r.costPerUnitUsd,
            unitLabel: r.unitLabel,
            tier: r.tier,
            details: r.details,
          }));
          const first = catalogItems[0];
          created.push({
            id: `custom_${slugify(baseName)}_${cat}_${stamp}`,
            name: `${baseName} (${cat.toUpperCase()})`,
            providerGroup: tierToGroup(tier),
            category: cat,
            tier,
            billingModel:
              cat === "llm"
                ? "per_1k_tokens"
                : cat === "voice" || cat === "dubbing"
                ? "per_minute"
                : cat === "infra"
                ? "per_hour"
                : "per_request",
            enabled: true,
            endpoint: cleanEndpoint,
            model: first.id,
            loadedModels: catalogItems.map((c) => c.id),
            usedInTabs: CATEGORY_USAGE_MAP[cat] || [],
            apiKey: apiKey.trim(),
            costPerUnitUsd: tier === "free_local" ? 0 : first.costPerUnitUsd,
            cloudEquivalentCostPerUnitUsd: 0,
            unitLabel: first.unitLabel,
            notes: notes.trim() || `Custom ${cat} provider imported via API Hub.`,
            isCustom: true,
            hubGroupName: hubGroupName.trim() || baseName,
            pricingPlanName: pricingPlanName.trim() || (tier === "free_local" ? "Free Tier ($0)" : "Custom Plan"),
            authHeaderType,
            customAuthHeaderName: customAuthHeaderName.trim() || undefined,
            modelsEndpoint: modelsEndpoint.trim() || "/models",
            customModels: catalogItems,
          });
        });
        onAddProviders(created);
        onClose();
        return;
      }
    }

    const catalogItems: ModelCatalogItem[] = selectedModels.map((r) => ({
      id: r.id,
      label: r.label,
      costPerUnitUsd: r.costPerUnitUsd,
      unitLabel: r.unitLabel,
      tier: r.tier,
      details: r.details,
    }));

    const activeCat =
      catalogItems.length > 0 && selectedModels.every((m) => m.category === selectedModels[0].category)
        ? selectedModels[0].category
        : category;

    const first = catalogItems[0];
    const provider: ApiProviderConfig = {
      id: `custom_${slugify(baseName)}_${stamp}`,
      name: baseName,
      providerGroup: tierToGroup(tier),
      category: activeCat,
      tier,
      billingModel,
      enabled: true,
      endpoint: cleanEndpoint,
      model: first ? first.id : "default-model",
      loadedModels: catalogItems.length > 0 ? catalogItems.map((c) => c.id) : [],
      usedInTabs: CATEGORY_USAGE_MAP[activeCat] || [],
      apiKey: apiKey.trim(),
      costPerUnitUsd: tier === "free_local" ? 0 : first ? first.costPerUnitUsd : costPerUnitUsd,
      cloudEquivalentCostPerUnitUsd: 0,
      unitLabel: first ? first.unitLabel : unitLabel,
      notes: notes.trim() || `Custom ${activeCat} provider added via API Hub.`,
      isCustom: true,
      hubGroupName: hubGroupName.trim() || undefined,
      pricingPlanName: pricingPlanName.trim() || (tier === "free_local" ? "Free Tier ($0)" : "Custom Plan"),
      authHeaderType,
      customAuthHeaderName: customAuthHeaderName.trim() || undefined,
      modelsEndpoint: modelsEndpoint.trim() || "/models",
      customModels: catalogItems.length > 0 ? catalogItems : undefined,
    };

    onAddProviders([provider]);
    onClose();
  };

  // === Tab 2: JSON / Manifest Import Logic ===

  const handleParseManifestText = () => {
    if (!manifestText.trim()) {
      setImportStatus({
        phase: "error",
        message: bn ? "JSON টেক্সট পেস্ট করুন অথবা রেফারেন্স টেমপ্লেট লোড করুন।" : "Paste JSON text or load the reference template first.",
      });
      return;
    }
    try {
      const parsed = JSON.parse(manifestText);
      const results = parseManifestObject(parsed, importApiKey.trim());
      if (results.length === 0) {
        throw new Error(bn ? "JSON থেকে কোনো প্রোভাইডার বা মডেল পাওয়া যায়নি।" : "No providers or models found in this JSON.");
      }
      setParsedImports(results);
      setImportStatus({
        phase: "ready",
        message: bn
          ? `${results.length}টি ক্যাটাগরি সার্ভিস সফলভাবে শনাক্ত হয়েছে। নিচে দেখে Import করুন।`
          : `Detected ${results.length} service provider(s) ready to import.`,
      });
    } catch (err) {
      setImportStatus({
        phase: "error",
        message: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const handleFetchManifestUrl = async () => {
    if (!manifestUrl.trim()) return;
    setImportStatus({
      phase: "loading",
      message: bn ? `লোড হচ্ছে: ${manifestUrl}...` : `Fetching ${manifestUrl}...`,
    });
    try {
      const headers: Record<string, string> = {};
      if (importApiKey.trim()) headers["Authorization"] = `Bearer ${importApiKey.trim()}`;
      const res = await fetch(manifestUrl.trim(), { headers });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setManifestText(JSON.stringify(json, null, 2));
      const results = parseManifestObject(json, importApiKey.trim());
      setParsedImports(results);
      setImportStatus({
        phase: "ready",
        message: bn
          ? `URL থেকে ${results.length}টি সার্ভিস লোড হয়েছে!`
          : `Loaded ${results.length} service(s) from URL!`,
      });
    } catch (err) {
      setImportStatus({
        phase: "error",
        message: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const handleUploadJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      setManifestText(text);
      try {
        const parsed = JSON.parse(text);
        const results = parseManifestObject(parsed, importApiKey.trim());
        setParsedImports(results);
        setImportStatus({
          phase: "ready",
          message: bn
            ? `${file.name} থেকে ${results.length}টি সার্ভিস পার্স হয়েছে।`
            : `Parsed ${results.length} service(s) from ${file.name}.`,
        });
      } catch (err) {
        setImportStatus({
          phase: "error",
          message: err instanceof Error ? err.message : String(err),
        });
      }
    };
    reader.readAsText(file);
  };

  const handleLoadReferenceTemplate = () => {
    const text = JSON.stringify(FREE_LLM_API_REFERENCE_MANIFEST, null, 2);
    setManifestText(text);
    const results = parseManifestObject(FREE_LLM_API_REFERENCE_MANIFEST, importApiKey.trim());
    setParsedImports(results);
    setImportStatus({
      phase: "ready",
      message: bn
        ? "Free LLM API রেফারেন্স হাব লোড হয়েছে (Text, Image, Video, Voice, Music) — চাইলে এডিট করে Import করুন।"
        : "Loaded Free LLM API reference hub (Text, Image, Video, Voice, Music). Customize and import below.",
    });
  };

  const handleImportSelected = () => {
    const chosen = parsedImports.filter((p) => p.selected).map((p) => p.config);
    if (chosen.length === 0) return;
    onAddProviders(chosen);
    onClose();
  };

  const applyQuickPreset = (p: QuickPreset) => {
    setName(p.title);
    setHubGroupName(p.hubGroupName);
    setCategory(p.category);
    setTier(p.tier);
    setPricingPlanName(p.pricingPlanName);
    setEndpoint(p.endpoint);
    setModelsEndpoint(p.modelsEndpoint);
    setAuthHeaderType(p.authHeaderType);
    setBillingModel(p.billingModel);
    setUnitLabel(p.unitLabel);
    setCostPerUnitUsd(p.costPerUnitUsd);
    setNotes(p.notes);
    setDiscoveredModels(p.sampleModels);
    setFetchStatus({
      phase: "ready",
      message: bn
        ? `${p.title} প্রিসেট লোড হয়েছে। API Key দিয়ে Auto-Fetch Models চাপলে লাইভ মডেল লোড হবে।`
        : `Loaded ${p.title} preset. Add your API key (if required) and click Auto-Fetch Models for live discovery.`,
    });
    setActiveTab("single");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-100">
              <Sparkles className="h-4 w-4 text-teal-400" />
              {bn
                ? "কাস্টম API হাব ও ইউনিভার্সাল প্রোভাইডার ইমপোর্টার"
                : "Custom API Hub & Universal Provider Importer"}
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              {bn
                ? "যেকোনো আননোন বা থার্ড-পার্টি API (Text/LLM, Image, Video, Voice, Music) যুক্ত করুন, মডেল অটো-লোড করুন এবং প্রাইস প্ল্যান সেটআপ করুন।"
                : "Attach any unknown or third-party API (Text/LLM, Image, Video, Voice, Music), auto-load models, and configure pricing plans."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-400 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800 bg-slate-950/60 px-5 py-2.5">
          <button
            type="button"
            onClick={() => setActiveTab("single")}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === "single"
                ? "border-teal-500 bg-teal-500/20 text-teal-200"
                : "border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200"
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            {bn ? "১. আননোন API ও অটো মডেল লোড" : "1. Unknown API & Auto-Load Models"}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("import")}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === "import"
                ? "border-cyan-500 bg-cyan-500/20 text-cyan-200"
                : "border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200"
            }`}
          >
            <FileJson className="h-3.5 w-3.5" />
            {bn ? "২. মাল্টি-সার্ভিস হাব ইমপোর্ট (JSON / Free LLM API)" : "2. Multi-Service Hub Import (JSON / Free LLM API)"}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("presets")}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === "presets"
                ? "border-amber-500 bg-amber-500/20 text-amber-200"
                : "border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            {bn ? "৩. কুইক প্রিসেটস" : "3. Quick Presets"}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {activeTab === "single" && (
            <div className="space-y-4">
              {/* Row 1: Identity */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    {bn ? "প্রোভাইডারের নাম *" : "Provider Name *"}
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={bn ? "যেমন: Free LLM API / My Gateway" : "e.g., Free LLM API / My Gateway"}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    {bn ? "হাব / গ্রুপ নাম (ঐচ্ছিক)" : "Hub / Group Name (Optional)"}
                  </label>
                  <input
                    type="text"
                    value={hubGroupName}
                    onChange={(e) => setHubGroupName(e.target.value)}
                    placeholder={bn ? "যেমন: Free LLM API Hub" : "e.g., Free LLM API Hub"}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    {bn ? "প্রাইমারি ক্যাটাগরি" : "Primary Category"}
                  </label>
                  <select
                    value={category}
                    onChange={(e) => handleCategoryChange(e.target.value as ApiCategory)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                  >
                    {CATEGORY_OPTIONS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {bn ? c.bn : c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 2: Endpoints */}
              <div className="grid gap-3 sm:grid-cols-12">
                <div className="sm:col-span-8">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    {bn ? "Base Endpoint URL *" : "Base Endpoint URL *"}
                  </label>
                  <input
                    type="text"
                    value={endpoint}
                    onChange={(e) => setEndpoint(e.target.value)}
                    placeholder="https://api.example.com/v1 or http://localhost:3001/v1"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-teal-200 focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    {bn ? "মডেল ডিসকভারি পাথ" : "Models Discovery Path"}
                  </label>
                  <input
                    type="text"
                    value={modelsEndpoint}
                    onChange={(e) => setModelsEndpoint(e.target.value)}
                    placeholder="/models"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Row 3: Auth */}
              <div className="grid gap-3 sm:grid-cols-12">
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    {bn ? "Auth Header টাইপ" : "Auth Header Type"}
                  </label>
                  <select
                    value={authHeaderType}
                    onChange={(e) => setAuthHeaderType(e.target.value as AuthHeaderType)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                  >
                    <option value="bearer">Authorization: Bearer</option>
                    <option value="x-api-key">x-api-key</option>
                    <option value="api-key">api-key</option>
                    <option value="query">Query Param (?key=...)</option>
                    <option value="none">None (No Key)</option>
                    <option value="custom">Custom Header</option>
                  </select>
                </div>
                {authHeaderType === "custom" && (
                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      {bn ? "কাস্টম হেডার নাম" : "Custom Header Name"}
                    </label>
                    <input
                      type="text"
                      value={customAuthHeaderName}
                      onChange={(e) => setCustomAuthHeaderName(e.target.value)}
                      placeholder="X-Custom-Auth"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                )}
                <div className={authHeaderType === "custom" ? "sm:col-span-6" : "sm:col-span-9"}>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    {bn ? "API Key (ফ্রি/লোকালে খালি রাখতে পারেন)" : "API Key (Optional for Free/Local APIs)"}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type={showKey ? "text" : "password"}
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder="sk-... / gateway token"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((s) => !s)}
                      className="rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-400 hover:text-slate-200"
                    >
                      {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Row 4: Pricing Plan Setup */}
              <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 sm:grid-cols-5">
                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold text-slate-400">
                    {bn ? "টিয়ার / গ্রুপ" : "Tier / Group"}
                  </label>
                  <select
                    value={tier}
                    onChange={(e) => {
                      const next = e.target.value as ApiTier;
                      setTier(next);
                      if (next === "free_local") {
                        setCostPerUnitUsd(0);
                        setPricingPlanName("Free Tier ($0)");
                      }
                    }}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                  >
                    <option value="free_local">{bn ? "ফ্রি / লোকাল ($0)" : "Free / Local ($0)"}</option>
                    <option value="third_party_infra">{bn ? "৩য় পক্ষ গেটওয়ে" : "3rd-Party Gateway"}</option>
                    <option value="optional_paid">{bn ? "পেইড ক্লাউড" : "Paid Cloud"}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold text-slate-400">
                    {bn ? "প্রাইস প্ল্যানের নাম" : "Pricing Plan Name"}
                  </label>
                  <input
                    type="text"
                    value={pricingPlanName}
                    onChange={(e) => setPricingPlanName(e.target.value)}
                    placeholder="Free Tier / Pro"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold text-slate-400">
                    {bn ? "বিলিং মডেল" : "Billing Model"}
                  </label>
                  <select
                    value={billingModel}
                    onChange={(e) => setBillingModel(e.target.value as BillingModel)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                  >
                    <option value="per_1k_tokens">Per 1K tokens</option>
                    <option value="per_request">Per request / clip / image</option>
                    <option value="per_minute">Per minute</option>
                    <option value="per_hour">Per hour</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold text-slate-400">
                    {bn ? "ডিফল্ট ইউনিট" : "Default Unit"}
                  </label>
                  <input
                    type="text"
                    value={unitLabel}
                    onChange={(e) => setUnitLabel(e.target.value)}
                    placeholder="1K tokens / image / 5s clip"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold text-slate-400">
                    {bn ? "ডিফল্ট খরচ (USD)" : "Default Cost (USD)"}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.0001"
                    value={costPerUnitUsd}
                    onChange={(e) => setCostPerUnitUsd(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-xs text-emerald-300 focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Auto-Fetch Models Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-500/30 bg-teal-500/5 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAutoFetchModels}
                    disabled={fetchStatus.phase === "fetching"}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-teal-400 disabled:opacity-50"
                  >
                    {fetchStatus.phase === "fetching" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    {bn ? "মডেল অটো-লোড করুন" : "Auto-Fetch Models"}
                  </button>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={autoSplitByCategory}
                      onChange={(e) => setAutoSplitByCategory(e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-teal-500"
                    />
                    {bn
                      ? "একাধিক ক্যাটাগরি (Text/Image/Video/Audio) থাকলে অটো আলাদা কার্ড তৈরি করো"
                      : "Auto-split multi-category models into separate cards (Text/Image/Video/Audio)"}
                  </label>
                </div>
                <span className="font-mono text-[11px] text-teal-300">
                  {discoveredModels.filter((m) => m.selected).length} / {discoveredModels.length}{" "}
                  {bn ? "সিলেক্টেড" : "selected"}
                </span>
              </div>

              {fetchStatus.phase !== "idle" && (
                <div
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                    fetchStatus.phase === "error"
                      ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
                      : fetchStatus.phase === "ready"
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                      : "border-teal-500/30 bg-teal-500/10 text-teal-200"
                  }`}
                >
                  {fetchStatus.phase === "error" ? (
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  ) : fetchStatus.phase === "ready" ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin" />
                  )}
                  <span>{fetchStatus.message}</span>
                </div>
              )}

              {/* Add Manual Model Row */}
              <div className="flex flex-wrap items-end gap-2 rounded-xl border border-slate-800 bg-slate-950/40 p-3">
                <div className="min-w-[180px] flex-1">
                  <label className="mb-1 block text-[10.5px] text-slate-400">
                    {bn ? "ম্যানুয়ালি মডেল আইডি যোগ করুন" : "Add Model Manually (ID)"}
                  </label>
                  <input
                    type="text"
                    value={manualModelId}
                    onChange={(e) => setManualModelId(e.target.value)}
                    placeholder="e.g., my-custom-llm-v1 / flux-free"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div className="w-36">
                  <label className="mb-1 block text-[10.5px] text-slate-400">
                    {bn ? "ক্যাটাগরি" : "Category"}
                  </label>
                  <select
                    value={manualModelCat}
                    onChange={(e) => setManualModelCat(e.target.value as ApiCategory)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                  >
                    {CATEGORY_OPTIONS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.id.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="w-28">
                  <label className="mb-1 block text-[10.5px] text-slate-400">
                    {bn ? "খরচ (USD)" : "Cost (USD)"}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.0001"
                    value={manualModelCost}
                    onChange={(e) => setManualModelCost(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-xs text-emerald-300 focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddManualModel}
                  className="inline-flex items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-500/15 px-3 py-1.5 text-xs font-semibold text-teal-200 hover:bg-teal-500/25"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {bn ? "মডেল যোগ" : "Add Model"}
                </button>
              </div>

              {/* Editable Discovered Models Table */}
              <CustomApiDiscoveredTable
                bn={bn}
                currency={currency}
                discoveredModels={discoveredModels}
                setDiscoveredModels={setDiscoveredModels}
              />

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  {bn ? "নোট / বিবরণ" : "Notes / Description"}
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={bn ? "এই প্রোভাইডারটি কোন কাজে ব্যবহৃত হবে..." : "What workflows use this API..."}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 focus:border-teal-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          {activeTab === "import" && (
            <CustomApiImportTab
              bn={bn}
              currency={currency}
              manifestUrl={manifestUrl}
              setManifestUrl={setManifestUrl}
              manifestText={manifestText}
              setManifestText={setManifestText}
              importApiKey={importApiKey}
              setImportApiKey={setImportApiKey}
              importStatus={importStatus}
              parsedImports={parsedImports}
              setParsedImports={setParsedImports}
              handleLoadReferenceTemplate={handleLoadReferenceTemplate}
              handleUploadJsonFile={handleUploadJsonFile}
              handleFetchManifestUrl={handleFetchManifestUrl}
              handleParseManifestText={handleParseManifestText}
            />
          )}

          {activeTab === "presets" && <CustomApiPresetsTab applyQuickPreset={applyQuickPreset} />}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950/80 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-slate-100"
          >
            {bn ? "বাতিল" : "Cancel"}
          </button>

          {activeTab === "single" && (
            <button
              type="button"
              onClick={handleSaveSingle}
              disabled={!endpoint.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-teal-400 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {bn ? "API হাবে যুক্ত করুন" : "Save Provider to Hub"}
            </button>
          )}

          {activeTab === "import" && (
            <button
              type="button"
              onClick={handleImportSelected}
              disabled={parsedImports.filter((p) => p.selected).length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              {bn
                ? `সিলেক্টেড (${parsedImports.filter((p) => p.selected).length}) ইমপোর্ট করুন`
                : `Import Selected (${parsedImports.filter((p) => p.selected).length})`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
