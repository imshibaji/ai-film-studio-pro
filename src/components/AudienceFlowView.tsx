import React, { useState } from "react";
import { usePersistedState } from "../hooks/usePersistedState";
import { ProductionBiblePanel } from "./ProductionBiblePanel";
import { PendingConceptDraftBanner } from "./references/PendingConceptDraftBanner";
import { runBuildStorylineAndScenes } from "./audience/runBuildStorylineAi";
import {
  CheckCircle2,
  Circle,
  ArrowRight,
  Target,
  Tv,
  Smartphone,
  Square,
  LayoutGrid,
  BookOpen,
  Clapperboard,
  Megaphone,
  Users,
  MapPin,
  Copy,
  Check,
  Sparkles,
  Loader2,
  AlertCircle,
  Clock,
  ArrowUp,
  ArrowDown,
  Plus,
  Trash2,
  Pencil,
} from "lucide-react";
import {
  ApiProviderConfig,
  AudienceProfile,
  Language,
  ProductionFormat,
  ShotDivision,
  StudioTab,
} from "../types/studio";
import { t } from "../utils/i18n";
import { confirmOverwrite } from "../utils/contentGuard";
import { sortProvidersFreeFirst } from "../utils/storage";
import { extractJsonObject, extractSceneObjectsFromText, generateWithLlm } from "../utils/llm";

import { getFilmSamples } from "./audience/filmSamples";
import { AudienceFlowViewProps, buildBasicStoryline, buildShotDivisions, CAMERA_MIX_GROUPS, CAMERA_MIX_PRESETS, fmtTc, FORMAT_OPTIONS, getRecommendedSceneCount, PIPELINE_STEPS } from "./audience/audienceFlowHelpers";

export const AudienceFlowView: React.FC<AudienceFlowViewProps> = ({
  profile,
  providers = [],
  shotDivisions: savedShots = [],
  onChangeShotDivisions,
  onRemapSceneShots,
  onChange,
  onNavigate,
  onGenerateStoryIdea,
  activeProjectPath,
  language,
}) => {
  const dict = t(language);
  const [flowMode, setFlowMode] = usePersistedState<"film" | "ad">("afas_af_flow_mode_v1", "film");
  const [copiedBrief, setCopiedBrief] = useState(false);
  const llmProviders = sortProvidersFreeFirst(providers.filter((p) => p.category === "llm" && p.enabled));
  const [selectedLlmId, setSelectedLlmId] = useState<string>(
    llmProviders.find((p) => p.tier === "free_local" && p.enabled)?.id || llmProviders.find((p) => p.tier === "free_local")?.id || llmProviders.find((p) => p.enabled)?.id || llmProviders[0]?.id || "lm_studio"
  );
  const selectedLlm = llmProviders.find((p) => p.id === selectedLlmId) || llmProviders[0];
  const availableModelsForProvider = (prov?: ApiProviderConfig): string[] => {
    if (!prov) return [];
    const set = new Set<string>();
    if (prov.model?.trim()) set.add(prov.model.trim());
    (prov.loadedModels || []).forEach((m) => m && set.add(m));
    (prov.customModels || []).forEach((m) => m.id && set.add(m.id));
    return Array.from(set);
  };
  const modelOptions = availableModelsForProvider(selectedLlm);
  const [selectedModelId, setSelectedModelId] = useState<string>(
    selectedLlm?.model || modelOptions[0] || ""
  );
  const activeModelId = modelOptions.includes(selectedModelId)
    ? selectedModelId
    : selectedLlm?.model || modelOptions[0] || "";

  const [aiStoryline, setAiStoryline] = useState<string>("");
  const [buildingPlan, setBuildingPlan] = useState(false);
  const [customSceneCount, setCustomSceneCount] = useState<string>("");
  const [editingDivIndex, setEditingDivIndex] = useState<number | null>(null);
  const [activeDivIndex, setActiveDivIndex] = usePersistedState<number | null>("afas_af_active_div_v1", null);

  const formatMmSs = (sec: number): string => {
    const safe = Math.max(0, Math.round(sec));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const recalcShotDivisions = (list: ShotDivision[]): ShotDivision[] => {
    let cursor = 0;
    return list.map((item, idx) => {
      const dur = Math.max(2, Math.round(Number(item.durationSec) || 10));
      const start = cursor;
      const end = cursor + dur;
      cursor = end;
      return {
        ...item,
        shotNumber: idx + 1,
        durationSec: dur,
        timecode: `${formatMmSs(start)}-${formatMmSs(end)}`,
        suggestedScenes: Math.max(1, Math.round(Number(item.suggestedScenes) || 2)),
      };
    });
  };

  const handleUpdateDivision = (idx: number, patch: Partial<ShotDivision>) => {
    const next = shotDivisions.map((d, i) => (i === idx ? { ...d, ...patch } : d));
    setShotDivisions(recalcShotDivisions(next));
  };

  const handleReorderDivision = (fromIdx: number, toIdx: number) => {
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= shotDivisions.length ||
      toIdx >= shotDivisions.length
    ) {
      return;
    }
    const next = [...shotDivisions];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    const recalced = recalcShotDivisions(next);

    // Remap every existing Story Studio shot to follow its true parent Scene!
    const remap: Record<number, number | null> = {};
    next.forEach((origItem, newIdx) => {
      remap[origItem.shotNumber] = recalced[newIdx].shotNumber;
    });

    setShotDivisions(recalced);
    if (onRemapSceneShots) onRemapSceneShots(remap);
    setActiveDivIndex(toIdx);
    if (editingDivIndex === fromIdx) setEditingDivIndex(toIdx);
    else if (editingDivIndex !== null) {
      if (fromIdx < editingDivIndex && toIdx >= editingDivIndex) setEditingDivIndex(editingDivIndex - 1);
      else if (fromIdx > editingDivIndex && toIdx <= editingDivIndex) setEditingDivIndex(editingDivIndex + 1);
    }
  };

  const handleMoveDivision = (idx: number, delta: -1 | 1) => {
    handleReorderDivision(idx, idx + delta);
  };

  const handleInsertDivisionAfter = (afterIdx: number | null) => {
    const insertAt = afterIdx !== null ? afterIdx + 1 : shotDivisions.length;
    // Brand-new inserted scene starts COMPLETELY BLANK so new shots are added cleanly here
    // and existing shots from old scenes NEVER merge into this new scene.
    const newItem: ShotDivision = {
      shotNumber: insertAt + 1,
      act: "",
      beat: "",
      camera: "",
      durationSec: 20,
      timecode: "00:00-00:20",
      suggestedScenes: 1,
    };

    const next = [...shotDivisions];
    next.splice(insertAt, 0, newItem);
    const recalced = recalcShotDivisions(next);

    // Shift existing Story Studio shotNumbers so the brand-new blank scene has 0 old shots attached
    const remap: Record<number, number | null> = {};
    shotDivisions.forEach((origItem, origIdx) => {
      const targetPos = origIdx >= insertAt ? origIdx + 1 : origIdx;
      remap[origItem.shotNumber] = recalced[targetPos].shotNumber;
    });

    setShotDivisions(recalced);
    if (onRemapSceneShots) onRemapSceneShots(remap);
    setCustomSceneCount(String(recalced.length));
    setActiveDivIndex(insertAt);
    setEditingDivIndex(insertAt);
  };

  const handleDeleteDivision = async (idx: number) => {
    const target = shotDivisions[idx];
    if (!target) return;
    const label = target.act?.trim() ? `SCENE ${target.shotNumber} (${target.act})` : `SCENE ${target.shotNumber} (Blank)`;
    const ok = await confirmOverwrite(true, {
      language,
      bnLabel: label,
      enLabel: label,
      bnHint: "Cancel চাপলে এই সিন কার্ডটি ডিলিট হবে না।",
      enHint: "Click Cancel to keep this scene card.",
      danger: true,
    });
    if (!ok) return;

    const remaining = shotDivisions.filter((_, i) => i !== idx);
    const next = recalcShotDivisions(remaining);

    const remap: Record<number, number | null> = {};
    remap[target.shotNumber] = null;
    remaining.forEach((origItem, newIdx) => {
      remap[origItem.shotNumber] = next[newIdx].shotNumber;
    });

    setShotDivisions(next);
    if (onRemapSceneShots) onRemapSceneShots(remap);
    setCustomSceneCount(next.length > 0 ? String(next.length) : "");
    if (editingDivIndex === idx) setEditingDivIndex(null);
    else if (editingDivIndex !== null && editingDivIndex > idx) setEditingDivIndex(editingDivIndex - 1);
    if (activeDivIndex === idx) setActiveDivIndex(next.length > 0 ? Math.min(idx, next.length - 1) : null);
    else if (activeDivIndex !== null && activeDivIndex > idx) setActiveDivIndex(activeDivIndex - 1);
  };
  const [planStatus, setPlanStatus] = useState<{
    phase: "idle" | "working" | "ready" | "fallback";
    message: string;
  }>({ phase: "idle", message: "" });

  const [localShots, setLocalShots] = useState<ShotDivision[]>(savedShots);
  const shotDivisions = onChangeShotDivisions ? savedShots : localShots;
  const setShotDivisions = (next: ShotDivision[]) => {
    setLocalShots(next);
    if (onChangeShotDivisions) onChangeShotDivisions(next);
  };

  const bn = language === "bn";

  const handleBuildStorylineAndScenes = (overrideSceneCount?: number) =>
    runBuildStorylineAndScenes({
      overrideSceneCount,
      language,
      bn,
      profile,
      shotDivisions,
      customSceneCount,
      selectedLlm,
      activeModelId,
      setShotDivisions,
      setAiStoryline,
      setBuildingPlan,
      setPlanStatus,
    });

  const FILM_SAMPLES = getFilmSamples(bn);

  const filmPromptSummary = [
    `Title: ${profile.productName || "Untitled AI Film"}`,
    `Genre: ${profile.filmGenre || "Cinematic Drama"}`,
    `Language: ${(profile.storyLanguage || language).toUpperCase()}`,
    `Characters (${profile.characterCount || 2}): ${profile.charactersSummary || "Lead & Supporting"}`,
    `Environment: ${profile.environment || "Atmospheric cinematic setting"}`,
    `Overview: ${profile.storyOverview || profile.campaignGoal || ""}`,
    `Plot Flow: ${profile.plotFlow || "Act 1 Setup -> Act 2 Conflict -> Act 3 Climax -> Ending"}`,
  ].join("\n");

  const handleCopyFilmBrief = () => {
    navigator.clipboard.writeText(filmPromptSummary).catch(() => {});
    setCopiedBrief(true);
    window.setTimeout(() => setCopiedBrief(false), 1500);
  };

  const updateField = <K extends keyof AudienceProfile>(
    key: K,
    value: AudienceProfile[K]
  ) => {
    onChange({ ...profile, [key]: value });
  };

  const toggleStep = (step: number) => {
    const exists = profile.completedSteps.includes(step);
    const completedSteps = exists
      ? profile.completedSteps.filter((s) => s !== step)
      : [...profile.completedSteps, step].sort((a, b) => a - b);
    onChange({ ...profile, completedSteps });
  };

  const completionPct = Math.round(
    (profile.completedSteps.length / PIPELINE_STEPS.length) * 100
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 sm:text-2xl">
            {dict.audienceTitle}
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-slate-400">
            {dict.audienceSubtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2">
          <Sparkles className="h-4 w-4 shrink-0 text-teal-400" />
          <div className="flex items-center gap-1.5">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
              {language === "bn" ? "প্রোভাইডার:" : "Provider:"}
            </span>
            <select
              value={selectedLlmId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedLlmId(nextId);
                const nextProv = llmProviders.find((x) => x.id === nextId);
                const nextModels = availableModelsForProvider(nextProv);
                setSelectedModelId(nextProv?.model || nextModels[0] || "");
              }}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs font-semibold text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              {llmProviders.length > 0 ? (
                llmProviders.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name.split(" (")[0]} {p.tier === "free_local" ? "(FREE)" : ""}
                  </option>
                ))
              ) : (
                <option value="lm_studio">LM Studio (FREE)</option>
              )}
            </select>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
              {language === "bn" ? "মডেল:" : "Model:"}
            </span>
            <select
              value={activeModelId}
              onChange={(e) => setSelectedModelId(e.target.value)}
              className="max-w-[210px] rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[11px] font-semibold text-teal-200 focus:border-teal-500 focus:outline-none"
            >
              {modelOptions.length > 0 ? (
                modelOptions.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))
              ) : (
                <option value="">{language === "bn" ? "— মডেল নেই —" : "— No model —"}</option>
              )}
            </select>
          </div>
        </div>
      </div>

        <PendingConceptDraftBanner language={language} activeProjectPath={activeProjectPath} currentAudience={profile} onChangeAudience={onChange} />
        <div className="space-y-4 rounded-2xl border border-teal-500/30 bg-slate-900/75 p-5">
          {/* 1-Click Sample Film Concepts */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-400">
              {language === "bn"
                ? "স্যাম্পল ফিল্ম কনসেপ্ট (১-ক্লিকে লোড করুন)"
                : "Sample Film Concepts (1-Click Fill)"}
            </span>
            <button
              type="button"
              onClick={handleCopyFilmBrief}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-teal-500/60"
            >
              {copiedBrief ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              {language === "bn" ? "কনসেপ্ট কপি করুন" : "Copy Brief"}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {FILM_SAMPLES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() =>
                  onChange({
                    ...profile,
                    productName: s.title,
                    filmGenre: s.genre,
                    characterCount: s.characterCount,
                    charactersSummary: s.charactersSummary,
                    environment: s.environment,
                    storyOverview: s.storyOverview,
                    plotFlow: s.plotFlow,
                    campaignGoal: s.storyOverview,
                    storyLanguage: s.lang,
                    durationSec: s.durationSec,
                  })
                }
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-teal-500/60 hover:text-teal-200"
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                {language === "bn" ? "ফিল্মের নাম / শিরোনাম" : "Film Title"}
              </label>
              <input
                type="text"
                value={profile.productName}
                onChange={(e) => updateField("productName", e.target.value)}
                placeholder="e.g. Midnight Tram 29"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                {language === "bn" ? "জনরা (Genre)" : "Genre"}
              </label>
              <input
                type="text"
                value={profile.filmGenre || "Cinematic Drama"}
                onChange={(e) => updateField("filmGenre", e.target.value)}
                placeholder="Thriller / Drama / Sci-Fi / Fantasy"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1 text-[11px] text-slate-400">
                <Users className="h-3 w-3 text-teal-400" />
                {language === "bn" ? "ক্যারেক্টার সংখ্যা" : "Character Count"}
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={profile.characterCount || 2}
                onChange={(e) =>
                  updateField("characterCount", Math.max(1, Number(e.target.value) || 1))
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
              />
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1 text-[11px] text-slate-400">
                <Users className="h-3 w-3 text-teal-400" />
                {language === "bn" ? "ক্যারেক্টার তালিকা ও ভূমিকা" : "Characters & Roles"}
              </label>
              <textarea
                rows={4}
                value={profile.charactersSummary || ""}
                onChange={(e) => updateField("charactersSummary", e.target.value)}
                placeholder="e.g. Arjun (hero journalist), Mira (archivist), Sen (mentor)"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1 text-[11px] text-slate-400">
                <MapPin className="h-3 w-3 text-teal-400" />
                {language === "bn" ? "এনভায়রনমেন্ট / লোকেশন / মুড" : "Environment & Setting"}
              </label>
              <textarea
                rows={4}
                value={profile.environment || ""}
                onChange={(e) => updateField("environment", e.target.value)}
                placeholder="e.g. Foggy monsoon Kolkata streets, vintage tram depot, warm streetlamps"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-xs text-slate-100"
              />
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                {language === "bn" ? "গল্পের ওভারভিউ / মূল আইডিয়া" : "Story Overview / Logline"}
              </label>
              <textarea
                rows={5}
                value={profile.storyOverview || profile.campaignGoal || ""}
                onChange={(e) => {
                  onChange({ ...profile, storyOverview: e.target.value, campaignGoal: e.target.value });
                }}
                placeholder="What is the core hook and emotional journey of your film?"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                {language === "bn" ? "গল্পের বেসিক ফ্লো (শুরু → দ্বন্দ্ব → ক্লাইম্যাক্স → শেষ)" : "Basic Plot Flow (Beginning → Conflict → Climax → Ending)"}
              </label>
              <textarea
                rows={4}
                value={profile.plotFlow || ""}
                onChange={(e) => updateField("plotFlow", e.target.value)}
                placeholder="Opening -> Turning Point -> Climax -> Resolution"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-xs text-slate-100"
              />
            </div>
          </div>

          {/* Production Bible: Characters, Environments, Hero Props & Dynamic Plot Flow Tabs */}
          <ProductionBiblePanel
            profile={profile}
            language={language}
            onChange={onChange}
            providers={providers}
          />

          {/* Total Duration Time + Action Buttons (Single Line) */}
          <div className="flex flex-nowrap items-center justify-between gap-2 overflow-x-auto whitespace-nowrap rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2">
            <div className="flex shrink-0 flex-nowrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-300">
                <Clock className="h-3.5 w-3.5" />
                {language === "bn" ? "মোট সময় (Duration):" : "Total Duration:"}
              </span>
              {[60, 120, 180, 300, 600, 900, 1200, 1800].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => updateField("durationSec", sec)}
                  className={`shrink-0 rounded-md border px-1.5 py-1 text-[10.5px] font-semibold transition ${
                    profile.durationSec === sec
                      ? "border-teal-500/70 bg-teal-500/20 text-teal-200"
                      : "border-slate-700 bg-slate-900 text-slate-300 hover:border-teal-500/50"
                  }`}
                >
                  {sec >= 60 ? `${sec / 60}m` : `${sec}s`}
                </button>
              ))}
              <input
                type="number"
                min={15}
                max={3600}
                value={profile.durationSec || 60}
                onChange={(e) =>
                  updateField("durationSec", Math.max(15, Number(e.target.value) || 60))
                }
                className="w-16 shrink-0 rounded-md border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] font-mono text-slate-100"
                title="Duration in seconds"
              />
              <span className="text-[11px] text-slate-400">
                sec ({((profile.durationSec || 60) / 60).toFixed(1)}m)
              </span>
              {(() => {
                const dur = Math.max(15, profile.durationSec || 60);
                const parsed = Number(customSceneCount);
                const sc = Number.isFinite(parsed) && parsed >= 1 ? Math.min(60, Math.round(parsed)) : getRecommendedSceneCount(dur);
                const chunks = Math.ceil(sc / 3);
                const avg = Math.round(dur / sc);
                return (
                  <span className="rounded-md border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-teal-200">
                    {sc} {language === "bn" ? "সিন" : "scenes"} · ~{avg}s/sc · {chunks} {language === "bn" ? "চাঙ্ক" : "chunks"}
                  </span>
                );
              })()}
            </div>

            <div className="flex shrink-0 flex-nowrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleBuildStorylineAndScenes()}
                disabled={buildingPlan}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-teal-500/60 bg-teal-500/15 px-3 py-1.5 text-[11px] font-bold text-teal-200 transition hover:bg-teal-500/25 disabled:opacity-60"
              >
                {buildingPlan ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {buildingPlan
                  ? language === "bn"
                    ? "স্টোরিলাইন তৈরি হচ্ছে..."
                    : "Building Storyline..."
                  : language === "bn"
                  ? "স্টোরিলাইন ও সিন প্ল্যান তৈরি"
                  : "Build Storyline & Scene Plan"}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (shotDivisions.length === 0) {
                    const divs = buildShotDivisions(
                      profile.durationSec || 60,
                      profile.plotFlow || "",
                      profile.productName || "AI Film",
                      profile.environment || ""
                    );
                    setShotDivisions(divs);
                  }
                  if (onGenerateStoryIdea) onGenerateStoryIdea();
                  else onNavigate("story");
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-teal-400"
              >
                <BookOpen className="h-4 w-4" />
                {language === "bn"
                  ? "স্টোরি স্টুডিওতে শট তৈরি করুন →"
                  : "Expand into Shots in Story Studio →"}
              </button>
            </div>
          </div>

          {planStatus.phase !== "idle" && (
            <div
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                planStatus.phase === "ready"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : planStatus.phase === "fallback"
                  ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
                  : "border-teal-500/30 bg-teal-500/10 text-teal-200"
              }`}
            >
              {planStatus.phase === "working" ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
              ) : planStatus.phase === "ready" ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{planStatus.message}</span>
            </div>
          )}

          {/* Storyline -> Scene -> Shot Blueprint Preview (2-Column) */}
          {shotDivisions.length > 0 && (
            <div className="grid gap-4 rounded-xl border border-teal-500/30 bg-slate-950/70 p-4 lg:grid-cols-12">
              {/* Left: Generated Scenes Breakdown */}
              <div className="space-y-3 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-teal-300">
                      {language === "bn"
                        ? `সিন ডিভিশন প্ল্যান (${shotDivisions.length} সিন · মোট ${profile.durationSec || 60}s)`
                        : `Scene Division Plan (${shotDivisions.length} Scenes · ${profile.durationSec || 60}s Total)`}
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      {language === "bn"
                        ? "ফ্লো: Storyline → Scene → Shot (প্যান/ফেস/ক্লোজ-আপ) → Frame"
                        : "Flow: Storyline → Scene → Shot (pan/face/close-up) → Frame"}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-nowrap items-center gap-1.5 whitespace-nowrap text-[10px] text-slate-400">
                    <span>{language === "bn" ? "সিন সংখ্যা:" : "Scenes:"}</span>
                    {[1, 2].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => {
                          setCustomSceneCount(String(cnt));
                          setShotDivisions(
                            buildShotDivisions(
                              profile.durationSec || 60,
                              profile.plotFlow || "",
                              profile.productName || "AI Film",
                              profile.environment || "",
                              cnt
                            )
                          );
                        }}
                        className={`rounded border px-1.5 py-0.5 font-mono font-bold transition ${
                          shotDivisions.length === cnt
                            ? "border-teal-500 bg-teal-500/20 text-teal-200"
                            : "border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        {cnt}
                      </button>
                    ))}
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={customSceneCount === "" ? shotDivisions.length : customSceneCount}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setCustomSceneCount(raw);
                        const num = Math.round(Number(raw));
                        if (Number.isFinite(num) && num >= 1 && num <= 60) {
                          setShotDivisions(
                            buildShotDivisions(
                              profile.durationSec || 60,
                              profile.plotFlow || "",
                              profile.productName || "AI Film",
                              profile.environment || "",
                              num
                            )
                          );
                        }
                      }}
                      placeholder="10"
                      className="w-16 rounded border border-teal-500/40 bg-slate-900 px-1.5 py-0.5 text-center font-mono text-[11px] font-bold text-teal-200 focus:border-teal-400 focus:outline-none"
                      title={language === "bn" ? "যেকোনো সিন সংখ্যা লিখুন (১–৬০)" : "Enter any scene count (1–60)"}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const rec = getRecommendedSceneCount(profile.durationSec || 60);
                        setCustomSceneCount("");
                        setShotDivisions(
                          buildShotDivisions(
                            profile.durationSec || 60,
                            profile.plotFlow || "",
                            profile.productName || "AI Film",
                            profile.environment || "",
                            rec
                          )
                        );
                      }}
                      className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-semibold text-slate-300 hover:border-teal-500/50 hover:text-teal-200"
                      title={language === "bn" ? "ডিউরেশন অনুযায়ী অটো সিন সংখ্যা" : "Auto-calculate scenes from duration"}
                    >
                      Auto
                    </button>
                    <button
                      type="button"
                      disabled={buildingPlan}
                      onClick={() => {
                        const num = Math.round(Number(customSceneCount) || shotDivisions.length || getRecommendedSceneCount(profile.durationSec || 60));
                        void handleBuildStorylineAndScenes(Math.max(1, Math.min(60, num)));
                      }}
                      className="rounded border border-teal-500/50 bg-teal-500/15 px-2 py-0.5 font-bold text-teal-200 hover:bg-teal-500/25 disabled:opacity-50"
                      title={language === "bn" ? "এই সিন সংখ্যা দিয়ে চাঙ্ক আকারে AI প্ল্যান তৈরি করুন" : "Rebuild AI scene plan in chunks with this scene count"}
                    >
                      {language === "bn" ? "AI চাঙ্ক রান" : "Run AI Chunks"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleInsertDivisionAfter(activeDivIndex)}
                      className="inline-flex items-center gap-1 rounded border border-emerald-500/60 bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-200 hover:bg-emerald-500/25"
                      title={language === "bn" ? "নতুন সিন কার্ড যোগ করুন" : "Add a new scene card"}
                    >
                      <Plus className="h-3 w-3" />
                      {language === "bn" ? "সিন যোগ" : "Add Scene"}
                    </button>
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {shotDivisions.map((sh, idx) => {
                    const isEditing = editingDivIndex === idx;
                    const isActive = activeDivIndex === idx || isEditing;
                    return (
                    <div
                      key={`scene-div-${idx}-${sh.shotNumber}`}
                      onClick={() => setActiveDivIndex(idx)}
                      className={`rounded-xl border p-3 text-xs transition ${
                        isActive
                          ? "border-teal-400/90 bg-slate-900/95 ring-1 ring-teal-500/40"
                          : "border-slate-800 bg-slate-900/70 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                              isActive
                                ? "bg-teal-500 text-slate-950"
                                : "bg-teal-500/15 text-teal-300"
                            }`}
                          >
                            SCENE {sh.shotNumber}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">
                            {sh.timecode} ({sh.durationSec}s)
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMoveDivision(idx, -1);
                            }}
                            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-teal-300 disabled:opacity-25"
                            title={language === "bn" ? "সিন উপরে নিন" : "Move scene up"}
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === shotDivisions.length - 1}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMoveDivision(idx, 1);
                            }}
                            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-teal-300 disabled:opacity-25"
                            title={language === "bn" ? "সিন নিচে নিন" : "Move scene down"}
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleInsertDivisionAfter(idx);
                            }}
                            className="rounded p-1 text-emerald-300 hover:bg-emerald-500/15"
                            title={language === "bn" ? "এই সিনের পরেই নতুন সিন যোগ করুন" : "Insert new scene right after"}
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveDivIndex(idx);
                              setEditingDivIndex(isEditing ? null : idx);
                            }}
                            className={`rounded p-1 transition ${
                              isEditing
                                ? "bg-teal-500 text-slate-950"
                                : "text-slate-300 hover:bg-slate-800 hover:text-teal-300"
                            }`}
                            title={isEditing ? (language === "bn" ? "সম্পন্ন" : "Done editing") : (language === "bn" ? "সিন এডিট করুন" : "Edit scene")}
                          >
                            {isEditing ? <Check className="h-3 w-3" /> : <Pencil className="h-3 w-3" />}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleDeleteDivision(idx);
                            }}
                            className="rounded p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                            title={language === "bn" ? "সিন ডিলিট করুন" : "Delete scene"}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      {isEditing ? (
                        <div className="mt-2 space-y-2 border-t border-slate-800 pt-2">
                          <input
                            type="text"
                            value={sh.act}
                            onChange={(e) => handleUpdateDivision(idx, { act: e.target.value })}
                            placeholder={language === "bn" ? "সিন টাইটেল" : "Scene title"}
                            className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs font-semibold text-slate-100 focus:border-teal-400 focus:outline-none"
                          />
                          <textarea
                            rows={2}
                            value={sh.beat}
                            onChange={(e) => handleUpdateDivision(idx, { beat: e.target.value })}
                            placeholder={language === "bn" ? "সিনের ঘটনা..." : "Scene beat / description..."}
                            className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-200 focus:border-teal-400 focus:outline-none"
                          />
                          <div className="space-y-1">
                            <input
                              type="text"
                              value={sh.camera}
                              onChange={(e) => handleUpdateDivision(idx, { camera: e.target.value })}
                              placeholder={
                                language === "bn"
                                  ? "যেমন: Wide Establishing → Slow Pan → Close-Up"
                                  : "e.g. Wide Establishing → Slow Pan → Close-Up"
                              }
                              className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[10.5px] text-slate-200 focus:border-teal-400 focus:outline-none"
                            />
                            <select
                              value={
                                CAMERA_MIX_PRESETS.some((p) => p.value === sh.camera)
                                  ? sh.camera
                                  : ""
                              }
                              onChange={(e) => {
                                if (!e.target.value) return;
                                handleUpdateDivision(idx, { camera: e.target.value });
                              }}
                              className="w-full rounded-md border border-teal-500/35 bg-slate-900 px-2 py-1 text-[10.5px] font-medium text-teal-200 focus:border-teal-400 focus:outline-none"
                            >
                              <option value="">
                                {language === "bn"
                                  ? "ক্যামেরা মিক্স সাজেশন বেছে নিন..."
                                  : "Pick a Camera Mix suggestion..."}
                              </option>
                              {CAMERA_MIX_GROUPS.map((grp) => (
                                <optgroup
                                  key={grp.id}
                                  label={language === "bn" ? grp.labelBn : grp.labelEn}
                                >
                                  {CAMERA_MIX_PRESETS.filter((p) => p.category === grp.id).map((p) => (
                                    <option key={p.value} value={p.value}>
                                      {p.value} — {p.bn}
                                    </option>
                                  ))}
                                </optgroup>
                              ))}
                            </select>
                          </div>
                          <div className="flex items-center gap-2 text-[10.5px] text-slate-400">
                            <label className="flex items-center gap-1">
                              <span>{language === "bn" ? "সময়(s):" : "Dur(s):"}</span>
                              <input
                                type="number"
                                min={2}
                                max={600}
                                value={sh.durationSec}
                                onChange={(e) =>
                                  handleUpdateDivision(idx, { durationSec: Math.max(2, Number(e.target.value) || 10) })
                                }
                                className="w-14 rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-center font-mono text-slate-100 focus:border-teal-400 focus:outline-none"
                              />
                            </label>
                            <label className="flex items-center gap-1">
                              <span>{language === "bn" ? "শট সংখ্যা:" : "Shots:"}</span>
                              <input
                                type="number"
                                min={1}
                                max={30}
                                value={sh.suggestedScenes}
                                onChange={(e) =>
                                  handleUpdateDivision(idx, { suggestedScenes: Math.max(1, Number(e.target.value) || 2) })
                                }
                                className="w-12 rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-center font-mono text-amber-200 focus:border-teal-400 focus:outline-none"
                              />
                            </label>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingDivIndex(null);
                              }}
                              className="ml-auto rounded bg-teal-500 px-2 py-0.5 text-[10px] font-bold text-slate-950 hover:bg-teal-400"
                            >
                              {language === "bn" ? "সেভ / Done" : "Done"}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <p className="mt-1.5 font-semibold text-slate-100">{sh.act}</p>
                          <p className="mt-1 line-clamp-2 text-[11px] text-slate-300">
                            {sh.beat}
                          </p>
                          <p className="mt-1 text-[10.5px] text-slate-400">{sh.camera}</p>
                          <p className="mt-1.5 text-[10px] font-semibold text-amber-300">
                            ~{sh.suggestedScenes} {language === "bn" ? "টি শট (ক্যামেরা অ্যাঙ্গেল)" : "planned shots"}
                          </p>
                        </>
                      )}
                    </div>
                    );
                  })}
                </div>
              </div>

              {/* Right: Live Basic Storyline Preview */}
              <div className="flex flex-col rounded-xl border border-cyan-500/30 bg-slate-900/70 p-3.5 lg:col-span-5">
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                    {language === "bn" ? "স্টোরিলাইন প্রিভিউ" : "Basic Storyline Preview"}
                  </h4>
                  {(() => {
                    const totalDivSec = Math.round(
                      shotDivisions.reduce((sum, x) => sum + (Number(x.durationSec) || 0), 0)
                    );
                    const mm = String(Math.floor(totalDivSec / 60)).padStart(2, "0");
                    const ss = String(totalDivSec % 60).padStart(2, "0");
                    return (
                      <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-cyan-200">
                        {shotDivisions.length} SCENES · ~{shotDivisions.reduce((sum, x) => sum + x.suggestedScenes, 0)} SHOTS · {mm}:{ss} ({totalDivSec}s)
                      </span>
                    );
                  })()}
                </div>
                <pre className="whitespace-pre-wrap rounded-lg border border-slate-800 bg-slate-950/80 p-3 font-sans text-xs leading-relaxed text-slate-200">
                  {aiStoryline || buildBasicStoryline(profile, language === "bn")}
                </pre>
                <div className="mt-3 space-y-1.5 text-[11px] text-slate-300">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {language === "bn" ? "সিন → শট রোডম্যাপ" : "Scene → Shot Roadmap"}
                  </div>
                  {shotDivisions.map((sh) => (
                    <div
                      key={`preview-${sh.shotNumber}`}
                      className="flex items-start justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-950/60 px-2.5 py-1.5"
                    >
                      <span className="font-semibold text-teal-300">Sc {sh.shotNumber}:</span>
                      <span className="min-w-0 flex-1 truncate text-slate-300">{sh.beat}</span>
                      <span className="shrink-0 font-mono text-[10px] text-amber-300">
                        {sh.suggestedScenes} shots · {sh.durationSec}s
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
    </div>
  );
};
