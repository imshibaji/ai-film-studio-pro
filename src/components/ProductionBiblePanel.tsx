import { BEAT_META, PresetGroup } from "./bible/biblePresets";
import { confirmOverwrite } from "../utils/contentGuard";
import { buildLookAiPrompts, cleanLlmLookOutput, parseLookPayload } from "./bible/lookPayloadParser";
import React, { useEffect, useState } from "react";
import { usePersistedState } from "../hooks/usePersistedState";
import {
  Users,
  MapPin,
  Package,
  GitBranch,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Sparkles,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  Loader2,
} from "lucide-react";
import {
  ApiProviderConfig,
  AudienceProfile,
  CharacterCard,
  CharacterLookVariant,
  EnvironmentCard,
  Language,
  PlotBeat,
  PlotBeatType,
  PropCard,
} from "../types/studio";
import { generateWithLlm } from "../utils/llm";

import {
  BACKUP_STORAGE_KEY,
  buildSampleBible,
  CHAR_AGE_BUILD_GROUPS,
  CHAR_PERSONALITY_GROUPS,
  CHAR_VISUAL_SIG_GROUPS,
  CHAR_WARDROBE_GROUPS,
  ensureInitialBeats,
} from "./bible/biblePresets";
import { ComboPresetField } from "./bible/ComboPresetField";
import { BibleSecondaryTabs } from "./bible/BibleSecondaryTabs";
export interface ProductionBiblePanelProps {
  profile: AudienceProfile;
  language: Language;
  onChange: (next: AudienceProfile) => void;
  providers?: ApiProviderConfig[];
}

type BibleTab = "characters" | "environments" | "props" | "plot";


export const ProductionBiblePanel: React.FC<ProductionBiblePanelProps> = ({
  profile,
  language,
  onChange,
  providers = [],
}) => {
  const bn = language === "bn";
  const [tab, setTab] = usePersistedState<BibleTab>("afas_pb_active_tab_v1", "characters");
  const [hasBackup, setHasBackup] = useState<boolean>(() => {
    try {
      return Boolean(window.localStorage.getItem(BACKUP_STORAGE_KEY));
    } catch {
      return false;
    }
  });
  const [sampleBanner, setSampleBanner] = useState<string | null>(null);

  const handleLoadSample = () => {
    try {
      window.localStorage.setItem(BACKUP_STORAGE_KEY, JSON.stringify(profile));
      setHasBackup(true);
    } catch {
      // Ignore storage quota issues
    }
    const sample = buildSampleBible(bn);
    const charSummary = (sample.characterCards || [])
      .map((c) => `${c.name} (${c.ageBuild}) — ${c.wardrobe}`)
      .join(", ");
    const envSummary = (sample.environmentCards || [])
      .map((e) => `${e.name} · ${e.timeOfDay}`)
      .join(" | ");
    const flowStr = (sample.plotBeats || [])
      .map((b) => `${b.title}: ${b.summary}`)
      .join(" -> ");
    onChange({
      ...profile,
      ...sample,
      charactersSummary: charSummary,
      environment: envSummary,
      plotFlow: flowStr,
      campaignGoal: sample.storyOverview || profile.campaignGoal,
    });
    setSampleBanner(
      bn
        ? "স্যাম্পল ডেটা লোড হয়েছে। আপনার আগের গল্প ব্যাকআপ রাখা হয়েছে — যেকোনো সময় 'আগের গল্প ফিরিয়ে আনুন' ক্লিক করুন।"
        : "Sample Production Bible loaded. Your previous story is backed up — click 'Restore My Story' anytime."
    );
  };

  const handleRestoreBackup = () => {
    try {
      const raw = window.localStorage.getItem(BACKUP_STORAGE_KEY);
      if (!raw) return;
      const restored = JSON.parse(raw) as AudienceProfile;
      onChange(restored);
      window.localStorage.removeItem(BACKUP_STORAGE_KEY);
      setHasBackup(false);
      setSampleBanner(
        bn
          ? "আপনার আগের গল্প ও ফিল্ম কনসেপ্ট সফলভাবে ফিরিয়ে আনা হয়েছে।"
          : "Your original Film Concept & story have been restored."
      );
      setTimeout(() => setSampleBanner(null), 3500);
    } catch {
      // Ignore malformed backup
    }
  };

  const characters = profile.characterCards || [];
  const [collapsedCharIds, setCollapsedCharIds] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem("afas_pb_collapsed_chars_v1");
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });
  const [collapsedLookIds, setCollapsedLookIds] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem("afas_pb_collapsed_looks_v1");
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("afas_pb_collapsed_chars_v1", JSON.stringify(collapsedCharIds));
    } catch {
      // ignore storage quota errors
    }
  }, [collapsedCharIds]);
  useEffect(() => {
    try {
      localStorage.setItem("afas_pb_collapsed_looks_v1", JSON.stringify(collapsedLookIds));
    } catch {
      // ignore storage quota errors
    }
  }, [collapsedLookIds]);
  const toggleCharCollapse = (id: string) =>
    setCollapsedCharIds((prev) => ({ ...prev, [id]: !prev[id] }));
  const [collapsedLookGroupIds, setCollapsedLookGroupIds] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem("afas_pb_collapsed_look_groups_v1");
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("afas_pb_collapsed_look_groups_v1", JSON.stringify(collapsedLookGroupIds));
    } catch {
      // ignore storage quota errors
    }
  }, [collapsedLookGroupIds]);
  const toggleLookGroupCollapse = (charId: string) =>
    setCollapsedLookGroupIds((prev) => ({ ...prev, [charId]: !prev[charId] }));
  const toggleLookCollapse = (id: string) =>
    setCollapsedLookIds((prev) => ({ ...prev, [id]: !prev[id] }));
  const [aiLookBusyId, setAiLookBusyId] = useState<string | null>(null);
  const [aiLookError, setAiLookError] = useState<string | null>(null);

  const pickActiveLlmProvider = (): ApiProviderConfig | undefined => {
    const enabled = (providers || []).filter((p) => p.category === "llm" && p.enabled);
    const localFree = enabled.find((p) => p.tier === "free_local");
    if (localFree) return localFree;
    return enabled.find((p) => Boolean((p.apiKey || "").trim()));
  };

  const handleAiFillLook = async (charCard: CharacterCard, lk: CharacterLookVariant) => {
    const llm = pickActiveLlmProvider();
    if (!llm) {
      setAiLookError(
        language === "bn"
          ? "কোনো চালু LLM প্রোভাইডার নেই। API Hub থেকে LM Studio / Ollama বা একটি API Key চালু করুন।"
          : "No enabled LLM provider found. Enable LM Studio / Ollama or configure an API key in API Hub."
      );
      return;
    }
    const lookTitle = (lk.label || "").trim();
    const wardrobeHint = (lk.wardrobe || "").trim();
    if (!lookTitle && !wardrobeHint) {
      setAiLookError(
        language === "bn"
          ? "আগে Look Type অথবা ড্রেস/শর্ট ডিটেইলসে অন্তত কিছু লিখুন, তারপর AI Fill ক্লিক করুন।"
          : "Enter a Look Type or a short dress/look hint first, then click AI Fill."
      );
      return;
    }
    const hasExistingLookContent = Boolean(
      (lk.wardrobe || "").trim() ||
      (lk.positiveNotes || "").trim() ||
      (lk.negativeNotes || "").trim() ||
      (lk.poseAction || "").trim() ||
      (lk.voiceStyle || "").trim() ||
      (lk.linkedProps || "").trim()
    );
    if (hasExistingLookContent) {
      const ok = await confirmOverwrite(true, {
        language,
        bnLabel: `${charCard.name || "Character"} — ${lookTitle || "Look"}-এর বর্তমান তথ্য`,
        enLabel: `existing fields for ${charCard.name || "Character"} — ${lookTitle || "Look"}`,
        bnHint: "AI Fill চালালে বর্তমান ড্রেস, ট্রেইট, পোজ, ভয়েস ও প্রপস রিপ্লেস হবে (Cancel চাপলে আগের সব তথ্য সুরক্ষিত থাকবে, আর বদলের পরও Undo করতে পারবেন)।",
        enHint: "AI Fill will replace existing outfit, traits, pose, voice, and props (Cancel keeps current data, and you can Undo anytime).",
      });
      if (!ok) return;
    }
    setAiLookError(null);
    setAiLookBusyId(lk.id);
    // Ensure the look card is expanded so the user immediately sees the generated fields
    setCollapsedLookIds((prev) => ({ ...prev, [lk.id]: false }));
    setCollapsedLookGroupIds((prev) => ({ ...prev, [charCard.id]: false }));
    try {
      const { systemPrompt, userPrompt } = buildLookAiPrompts(charCard, lookTitle, wardrobeHint);
      const res = await generateWithLlm(llm, systemPrompt, userPrompt, undefined, {
        maxTokens: 1200,
      });
      const cleanedText = cleanLlmLookOutput(res.text || "");
      const parsed = parseLookPayload(cleanedText);
      if (!parsed) {
        const preview = cleanedText.replace(/\s+/g, " ").slice(0, 120);
        throw new Error(
          language === "bn"
            ? `AI বৈধ JSON দেয়নি। আবার চেষ্টা করুন বা অন্য মডেল বেছে নিন। (${preview || "empty"})`
            : `AI did not return valid JSON. Try again or pick a stronger model. (${preview || "empty"})`
        );
      }
      updateCharacters(
        characters.map((x) =>
          x.id === charCard.id
            ? {
                ...x,
                looks: (x.looks || []).map((l) =>
                  l.id === lk.id
                    ? {
                        ...l,
                        wardrobe: String(parsed.wardrobe || l.wardrobe || "").trim(),
                        positiveNotes: String(parsed.positiveNotes || l.positiveNotes || "").trim(),
                        negativeNotes: String(parsed.negativeNotes || l.negativeNotes || "").trim(),
                        poseAction: String(parsed.poseAction || l.poseAction || "").trim(),
                        voiceStyle: String(parsed.voiceStyle || l.voiceStyle || "").trim(),
                        linkedProps: String(parsed.linkedProps || l.linkedProps || "").trim(),
                      }
                    : l
                ),
              }
            : x
        )
      );
    } catch (err) {
      setAiLookError(
        err instanceof Error ? err.message : language === "bn" ? "AI Fill ব্যর্থ হয়েছে।" : "AI Fill failed."
      );
    } finally {
      setAiLookBusyId(null);
    }
  };
  const setAllCharsCollapsed = (collapsed: boolean) => {
    const nextChars: Record<string, boolean> = {};
    const nextGroups: Record<string, boolean> = {};
    const nextLooks: Record<string, boolean> = {};
    characters.forEach((ch) => {
      nextChars[ch.id] = collapsed;
      nextGroups[ch.id] = collapsed;
      (ch.looks || []).forEach((lk) => {
        nextLooks[lk.id] = collapsed;
      });
    });
    setCollapsedCharIds(nextChars);
    setCollapsedLookGroupIds(nextGroups);
    setCollapsedLookIds(nextLooks);
  };
  const environments = profile.environmentCards || [];
  const propsList = profile.propCards || [];
  const beats = ensureInitialBeats(profile);

  // Sync character cards back to charactersSummary so all studios stay aligned
  const updateCharacters = (next: CharacterCard[]) => {
    const summary = next
      .filter((c) => c.name.trim())
      .map((c) =>
        [
          c.name.trim(),
          c.ageBuild ? `(${c.ageBuild.trim()})` : "",
          c.wardrobe ? `— ${c.wardrobe.trim()}` : "",
        ]
          .filter(Boolean)
          .join(" ")
      )
      .join(", ");
    onChange({
      ...profile,
      characterCards: next,
      characterCount: Math.max(next.length, 1),
      charactersSummary: summary || profile.charactersSummary,
    });
  };

  const updateEnvironments = (next: EnvironmentCard[]) => {
    const envSummary = next
      .filter((e) => e.name.trim())
      .map((e) =>
        [e.name.trim(), e.timeOfDay, e.weatherMood].filter(Boolean).join(" · ")
      )
      .join(" | ");
    onChange({
      ...profile,
      environmentCards: next,
      environment: envSummary || profile.environment,
    });
  };

  const updateProps = (next: PropCard[]) => {
    onChange({ ...profile, propCards: next });
  };

  const updateBeats = (next: PlotBeat[]) => {
    const flowStr = next
      .map((b) => `${b.title || BEAT_META[b.type].labelEn}: ${b.summary}`.trim())
      .join(" -> ");
    onChange({
      ...profile,
      plotBeats: next,
      plotFlow: flowStr,
    });
  };

  const addMiddleBeat = (type: Exclude<PlotBeatType, "beginning" | "ending">) => {
    const endingIdx = beats.findIndex((b) => b.type === "ending");
    const countOfType = beats.filter((b) => b.type === type).length + 1;
    const newBeat: PlotBeat = {
      id: `beat-${type}-${Date.now()}`,
      type,
      title: `${BEAT_META[type].labelEn} ${countOfType}`,
      summary: "",
    };
    const next = [...beats];
    if (endingIdx >= 0) next.splice(endingIdx, 0, newBeat);
    else next.push(newBeat);
    updateBeats(next);
  };

  const moveMiddleBeat = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (idx <= 0 || idx >= beats.length - 1) return;
    if (target <= 0 || target >= beats.length - 1) return;
    const next = [...beats];
    const tmp = next[idx];
    next[idx] = next[target];
    next[target] = tmp;
    updateBeats(next);
  };

  function moveItem<T>(arr: T[], idx: number, delta: -1 | 1): T[] {
    const target = idx + delta;
    if (target < 0 || target >= arr.length) return arr;
    const next = [...arr];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    return next;
  }

  const charNameGroups: PresetGroup[] = [
    ...(characters.some((c) => c.name.trim())
      ? [
          {
            labelEn: "Your Characters",
            labelBn: "আপনার তৈরি চরিত্রসমূহ",
            options: characters
              .map((c) => c.name.trim())
              .filter(Boolean)
              .map((name) => ({ value: name, bn: name })),
          },
        ]
      : []),
    {
      labelEn: "Story Role Presets",
      labelBn: "গল্পের ভূমিকা",
      options: [
        { value: "Lead Hero / Protagonist", bn: "প্রধান চরিত্র / নায়ক" },
        { value: "Co-Lead / Partner", bn: "সহ-প্রধান চরিত্র / সঙ্গী" },
        { value: "Shared by Both Leads", bn: "দুজন প্রধান চরিত্রেরই" },
        { value: "Supporting Character", bn: "পার্শ্ব চরিত্র" },
        { value: "Antagonist / Villain", bn: "খলনায়ক / প্রতিপক্ষ" },
        { value: "Background / Set Dressing", bn: "ব্যাকগ্রাউন্ড / সেটের অংশ" },
      ],
    },
  ];

  return (
    <div className="space-y-4 rounded-2xl border border-teal-500/25 bg-slate-900/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-teal-300">
            {bn ? "প্রোডাকশন বাইবেল (ক্যারেক্টার · পরিবেশ · প্রপস · ডাইনামিক প্লট ফ্লো)" : "Production Bible (Characters · Environments · Hero Props · Plot Flow)"}
          </h3>
          <p className="text-[11px] text-slate-400">
            {bn
              ? "একবার এখানে ডিটেইল দিলে Image, Story, Video ও Book Publishers সব জায়গায় অটোমেটিক্যালি সিঙ্ক হবে এবং 01_concept/ ফোল্ডারে সেভ থাকবে।"
              : "Structured details auto-save to 01_concept/*.json and flow directly into Story Studio, Image Gen Studio & Book Publishers."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {bn ? "স্যাম্পল ডেটা লোড" : "Load Sample Bible"}
          </button>
          {hasBackup && (
            <button
              type="button"
              onClick={handleRestoreBackup}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/25"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {bn ? "আগের গল্প ফিরিয়ে আনুন" : "Restore My Story"}
            </button>
          )}
        </div>
      </div>

      {sampleBanner && (
        <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] font-medium text-amber-200">
          {sampleBanner}
        </div>
      )}

      {/* Tab Bar */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-800 pb-2">
        {(
          [
            { id: "characters", icon: Users, label: bn ? `ক্যারেক্টার (${characters.length})` : `Characters (${characters.length})` },
            { id: "environments", icon: MapPin, label: bn ? `পরিবেশ / সেট (${environments.length})` : `Environments (${environments.length})` },
            { id: "props", icon: Package, label: bn ? `হিরো প্রপস (${propsList.length})` : `Hero Props (${propsList.length})` },
            { id: "plot", icon: GitBranch, label: bn ? `প্লট ফ্লো (${beats.length})` : `Plot Flow (${beats.length})` },
          ] as const
        ).map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              tab === id
                ? "border-teal-500 bg-teal-500/20 text-teal-200"
                : "border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* 1. CHARACTERS BIBLE */}
      {tab === "characters" && (
        <div className="space-y-2.5">
          {characters.length > 0 && (
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setAllCharsCollapsed(false)}
                className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10px] font-semibold text-slate-300 hover:border-teal-500/50 hover:text-teal-200"
              >
                {bn ? "সব খুলুন" : "Expand All"}
              </button>
              <button
                type="button"
                onClick={() => setAllCharsCollapsed(true)}
                className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10px] font-semibold text-slate-300 hover:border-teal-500/50 hover:text-teal-200"
              >
                {bn ? "সব গোটান" : "Collapse All"}
              </button>
            </div>
          )}
          {characters.map((c, idx) => {
            const isCharCollapsed = Boolean(collapsedCharIds[c.id]);
            const lookCount = (c.looks || []).length;
            return (
            <div key={c.id} className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => toggleCharCollapse(c.id)}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                >
                  {isCharCollapsed ? (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-teal-400" />
                  )}
                  <span className="shrink-0 text-[11px] font-bold text-teal-400">
                    {bn ? `ক্যারেক্টার #${idx + 1}` : `Character #${idx + 1}`}
                  </span>
                  {c.name && (
                    <span className="truncate text-xs font-bold text-slate-100">
                      — {c.name}
                    </span>
                  )}
                  {lookCount > 0 && (
                    <span className="shrink-0 rounded-full border border-fuchsia-500/35 bg-fuchsia-500/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-fuchsia-200">
                      {lookCount} {lookCount === 1 ? "look" : "looks"}
                    </span>
                  )}
                </button>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => updateCharacters(moveItem(characters, idx, -1))}
                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-teal-300 disabled:opacity-25"
                    title={bn ? "উপরে নিন" : "Move up"}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === characters.length - 1}
                    onClick={() => updateCharacters(moveItem(characters, idx, 1))}
                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-teal-300 disabled:opacity-25"
                    title={bn ? "নিচে নিন" : "Move down"}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirmOverwrite(true, {
                        language: bn ? "bn" : "en",
                        bnLabel: `ক্যারেক্টার #${idx + 1}${c.name ? ` (${c.name})` : ""}`,
                        enLabel: `Character #${idx + 1}${c.name ? ` (${c.name})` : ""}`,
                        danger: true,
                      });
                      if (ok) updateCharacters(characters.filter((x) => x.id !== c.id));
                    }}
                    className="rounded p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400"
                    title={bn ? "ডিলিট করুন" : "Delete"}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              {!isCharCollapsed && (
              <>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                <div className="min-w-0">
                  <input
                    type="text"
                    placeholder={bn ? "নাম (যেমন: অনন্যা)" : "Name (e.g. Ananya)"}
                    value={c.name}
                    onChange={(e) =>
                      updateCharacters(characters.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)))
                    }
                    className="w-full min-w-0 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-100 focus:border-teal-400 focus:outline-none"
                  />
                </div>
                <ComboPresetField
                  value={c.ageBuild}
                  onChange={(val) =>
                    updateCharacters(characters.map((x) => (x.id === c.id ? { ...x, ageBuild: val } : x)))
                  }
                  placeholder={bn ? "বয়স ও গড়ন (26, slim...)" : "Age & Build"}
                  selectLabel={bn ? "বয়স ও গড়ন বেছে নিন..." : "Pick Age & Build..."}
                  groups={CHAR_AGE_BUILD_GROUPS}
                  bn={bn}
                />
                <ComboPresetField
                  value={c.wardrobe}
                  onChange={(val) =>
                    updateCharacters(characters.map((x) => (x.id === c.id ? { ...x, wardrobe: val } : x)))
                  }
                  placeholder={bn ? "পোশাক ও রঙ (cotton saree...)" : "Wardrobe & Colors"}
                  selectLabel={bn ? "পোশাক বেছে নিন..." : "Pick Wardrobe..."}
                  groups={CHAR_WARDROBE_GROUPS}
                  bn={bn}
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <ComboPresetField
                  value={c.personality}
                  onChange={(val) =>
                    updateCharacters(characters.map((x) => (x.id === c.id ? { ...x, personality: val } : x)))
                  }
                  placeholder={bn ? "স্বভাব / অভিনয় স্টাইল" : "Personality & Acting Style"}
                  selectLabel={bn ? "স্বভাব / ভায়ব বেছে নিন..." : "Pick Personality / Vibe..."}
                  groups={CHAR_PERSONALITY_GROUPS}
                  bn={bn}
                />
                <ComboPresetField
                  value={c.visualSignature}
                  onChange={(val) =>
                    updateCharacters(characters.map((x) => (x.id === c.id ? { ...x, visualSignature: val } : x)))
                  }
                  placeholder={bn ? "ভিজ্যুয়াল সিগনেচার (glasses, hair...)" : "Visual Signature (for consistency)"}
                  selectLabel={bn ? "ভিজ্যুয়াল সিগনেচার বেছে নিন..." : "Pick Visual Signature..."}
                  groups={CHAR_VISUAL_SIG_GROUPS}
                  bn={bn}
                />
              </div>
              {/* Multi-Look Variants (Party, Bridal, Office, Social, etc.) with Positive & Negative */}
              <div className="mt-2 space-y-2 rounded-lg border border-fuchsia-500/25 bg-fuchsia-950/10 p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleLookGroupCollapse(c.id)}
                    className="inline-flex items-center gap-1.5 text-left text-[11px] font-bold text-fuchsia-300 hover:text-fuchsia-200"
                    title={
                      collapsedLookGroupIds[c.id]
                        ? bn ? "লুক ভ্যারিয়েন্টস খুলুন" : "Expand Look Variants"
                        : bn ? "লুক ভ্যারিয়েন্টস গোটান" : "Collapse Look Variants"
                    }
                  >
                    {collapsedLookGroupIds[c.id] ? (
                      <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>
                      {bn
                        ? `লুক ভ্যারিয়েন্টস (${(c.looks || []).length}) — ফেস লক রেখে শুধু ড্রেস/মুড/ট্রেইট বদল`
                        : `Look Variants (${(c.looks || []).length}) — Face Locked, Outfit & Traits Only`}
                    </span>
                  </button>
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCollapsedLookGroupIds((prev) => ({ ...prev, [c.id]: false }));
                        const existing = c.looks || [];
                        const newLook = {
                          id: `look-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                          label: "",
                          wardrobe: "",
                          positiveNotes: "",
                          negativeNotes: "",
                        };
                        updateCharacters(
                          characters.map((x) =>
                            x.id === c.id ? { ...x, looks: [...existing, newLook] } : x
                          )
                        );
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-fuchsia-400/50 bg-fuchsia-500/20 px-2.5 py-1 text-[10.5px] font-bold text-fuchsia-100 hover:bg-fuchsia-500/30"
                    >
                      <Plus className="h-3 w-3" />
                      {bn ? "অ্যাড লুক" : "Add Look"}
                    </button>
                  </div>
                </div>
                {aiLookError && !collapsedLookGroupIds[c.id] && (
                  <div className="flex items-center justify-between gap-2 rounded-md border border-rose-500/35 bg-rose-950/40 px-2 py-1 text-[10.5px] text-rose-200">
                    <span>{aiLookError}</span>
                    <button
                      type="button"
                      onClick={() => setAiLookError(null)}
                      className="shrink-0 text-rose-300 hover:text-white"
                    >
                      ×
                    </button>
                  </div>
                )}
                {!collapsedLookGroupIds[c.id] && ((c.looks || []).length === 0 ? (
                  <div className="text-[10.5px] text-slate-500">
                    {bn
                      ? "উপরের বাটনে ক্লিক করে লুক যোগ করুন। ক্যারেক্টারের আসল ফেস, বয়স ও সিগনেচার লক থাকবে; Negative ফিচারগুলো গল্প ও অভিনয়ে হাইলাইট করা হবে (বাদ দেওয়া হবে না)।"
                      : "Click above to add a look. Base face, age & visual signature stay LOCKED across all looks; Negative features are highlighted in story writing & acting (never omitted)."}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {(c.looks || []).map((lk) => {
                      const isLookCollapsed = Boolean(collapsedLookIds[lk.id]);
                      return (
                      <div
                        key={lk.id}
                        className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/80 p-2"
                      >
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => toggleLookCollapse(lk.id)}
                            title={isLookCollapsed ? (bn ? "লুক খুলুন" : "Expand look") : (bn ? "লুক গোটান" : "Collapse look")}
                            className="shrink-0 rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-fuchsia-200"
                          >
                            {isLookCollapsed ? (
                              <ChevronRight className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5 text-fuchsia-300" />
                            )}
                          </button>
                          <input
                            type="text"
                            value={lk.label}
                            onChange={(e) =>
                              updateCharacters(
                                characters.map((x) =>
                                  x.id === c.id
                                    ? {
                                        ...x,
                                        looks: (x.looks || []).map((l) =>
                                          l.id === lk.id ? { ...l, label: e.target.value } : l
                                        ),
                                      }
                                    : x
                                )
                              )
                            }
                            placeholder={bn ? "লুকের নাম লিখুন..." : "Look Type..."}
                            className="w-44 shrink-0 rounded-md border border-fuchsia-500/35 bg-slate-900 px-2 py-1 text-[11px] font-bold text-fuchsia-200 focus:border-fuchsia-400 focus:outline-none"
                          />
                          <input
                            type="text"
                            value={lk.wardrobe}
                            onChange={(e) =>
                              updateCharacters(
                                characters.map((x) =>
                                  x.id === c.id
                                    ? {
                                        ...x,
                                        looks: (x.looks || []).map((l) =>
                                          l.id === lk.id ? { ...l, wardrobe: e.target.value } : l
                                        ),
                                      }
                                    : x
                                )
                              )
                            }
                            placeholder={
                              bn
                                ? "ড্রেস, সাজ, পজিশন (যেমন: Red Banarasi saree, gold jewelry, confident pose...)"
                                : "Dress, styling & position (e.g. Red Banarasi saree, gold jewelry, confident pose...)"
                            }
                            className="min-w-0 flex-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-100 focus:border-teal-400 focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={aiLookBusyId === lk.id}
                            onClick={() => void handleAiFillLook(c, lk)}
                            title={
                              bn
                                ? "Look Type ও শর্ট ডিটেইলস দেখে AI দিয়ে এই লুকের সব ফিল্ড ভরে দিন (পরে এডিট করা যাবে)"
                                : "Auto-fill all fields of this look with AI from Look Type & short notes (editable before saving)"
                            }
                            className="inline-flex min-w-[78px] shrink-0 items-center justify-center gap-1.5 overflow-hidden whitespace-nowrap rounded-md border border-teal-400/55 bg-teal-500/20 px-2.5 py-1 text-[10px] font-bold text-teal-100 hover:bg-teal-500/30 disabled:cursor-wait disabled:border-amber-400/70 disabled:bg-amber-500/25 disabled:text-amber-100 disabled:opacity-100"
                          >
                            {aiLookBusyId === lk.id ? (
                              <span key="busy" className="inline-flex items-center gap-1.5">
                                <Loader2 className="h-3 w-3 shrink-0 animate-spin text-amber-300" />
                                <span>{bn ? "কাজ চলছে..." : "Filling..."}</span>
                              </span>
                            ) : (
                              <span key="idle" className="inline-flex items-center gap-1">
                                <Sparkles className="h-3 w-3 shrink-0" />
                                <span>{bn ? "AI ফিল" : "AI Fill"}</span>
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const hasData = Boolean(
                                (lk.label || "").trim() ||
                                (lk.wardrobe || "").trim() ||
                                (lk.positiveNotes || "").trim() ||
                                (lk.negativeNotes || "").trim() ||
                                (lk.poseAction || "").trim() ||
                                (lk.voiceStyle || "").trim() ||
                                (lk.linkedProps || "").trim()
                              );
                              if (hasData) {
                                const ok = await confirmOverwrite(true, {
                                  language,
                                  bnLabel: `${c.name || "Character"} — ${(lk.label || "Look").trim()}`,
                                  enLabel: `${c.name || "Character"} — ${(lk.label || "Look").trim()}`,
                                  danger: true,
                                });
                                if (!ok) return;
                              }
                              updateCharacters(
                                characters.map((x) =>
                                  x.id === c.id
                                    ? { ...x, looks: (x.looks || []).filter((l) => l.id !== lk.id) }
                                    : x
                                )
                              );
                            }}
                            title={bn ? "এই লুক মুছুন" : "Remove look"}
                            className="shrink-0 rounded p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        {!isLookCollapsed && (
                        <div className="grid gap-1.5 sm:grid-cols-2">
                          <input
                            type="text"
                            value={lk.positiveNotes || ""}
                            onChange={(e) =>
                              updateCharacters(
                                characters.map((x) =>
                                  x.id === c.id
                                    ? {
                                        ...x,
                                        looks: (x.looks || []).map((l) =>
                                          l.id === lk.id ? { ...l, positiveNotes: e.target.value } : l
                                        ),
                                      }
                                    : x
                                )
                              )
                            }
                            placeholder={
                              bn
                                ? "+ পজিটিভ / অ্যাডভান্টেজ (গল্পে ও লুকে ফুটে উঠবে...)"
                                : "+ Positive / Advantages (highlight in story & look...)"
                            }
                            className="w-full rounded-md border border-emerald-500/30 bg-slate-900 px-2 py-1 text-[10.5px] text-emerald-200 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                          />
                          <input
                            type="text"
                            value={lk.negativeNotes || ""}
                            onChange={(e) =>
                              updateCharacters(
                                characters.map((x) =>
                                  x.id === c.id
                                    ? {
                                        ...x,
                                        looks: (x.looks || []).map((l) =>
                                          l.id === lk.id ? { ...l, negativeNotes: e.target.value } : l
                                        ),
                                      }
                                    : x
                                )
                              )
                            }
                            placeholder={
                              bn
                                ? "− লুকের নেগেটিভ / ডিসঅ্যাডভান্টেজ (স্টোরি, ইমেজ ও ভিডিওতে হাইলাইট হবে)"
                                : "− Look Disadvantages / Negative Traits (kept & highlighted in Story, Image & Video)"
                            }
                            className="w-full rounded-md border border-rose-500/30 bg-slate-900 px-2 py-1 text-[10.5px] text-rose-200 placeholder:text-slate-500 focus:border-rose-400 focus:outline-none"
                          />
                          <div className="grid gap-1.5 sm:col-span-2 sm:grid-cols-3">
                            <input
                              type="text"
                              value={lk.poseAction || ""}
                              onChange={(e) =>
                                updateCharacters(
                                  characters.map((x) =>
                                    x.id === c.id
                                      ? {
                                          ...x,
                                          looks: (x.looks || []).map((l) =>
                                            l.id === lk.id ? { ...l, poseAction: e.target.value } : l
                                          ),
                                        }
                                      : x
                                  )
                                )
                              }
                              placeholder={
                                bn
                                  ? "অ্যাকশন / পোজ / বডি ল্যাঙ্গুয়েজ..."
                                  : "Default pose / behavior / action..."
                              }
                              className="w-full rounded-md border border-cyan-500/30 bg-slate-900 px-2 py-1 text-[10.5px] text-cyan-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                            />
                            <input
                              type="text"
                              value={lk.voiceStyle || ""}
                              onChange={(e) =>
                                updateCharacters(
                                  characters.map((x) =>
                                    x.id === c.id
                                      ? {
                                          ...x,
                                          looks: (x.looks || []).map((l) =>
                                            l.id === lk.id ? { ...l, voiceStyle: e.target.value } : l
                                          ),
                                        }
                                      : x
                                  )
                                )
                              }
                              placeholder={
                                bn
                                  ? "ভয়েস টোন (মিহি / গভীর / গম্ভীর)..."
                                  : "Voice tone (soft / deep / commanding)..."
                              }
                              className="w-full rounded-md border border-amber-500/30 bg-slate-900 px-2 py-1 text-[10.5px] text-amber-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                            />
                            <input
                              type="text"
                              value={lk.linkedProps || ""}
                              onChange={(e) =>
                                updateCharacters(
                                  characters.map((x) =>
                                    x.id === c.id
                                      ? {
                                          ...x,
                                          looks: (x.looks || []).map((l) =>
                                            l.id === lk.id ? { ...l, linkedProps: e.target.value } : l
                                          ),
                                        }
                                      : x
                                  )
                                )
                              }
                              placeholder={
                                bn
                                  ? "প্রপস (চশমা, নোটবুক, বেল্ট...)"
                                  : "Linked props (glasses, belt, bag...)"
                              }
                              className="w-full rounded-md border border-teal-500/30 bg-slate-900 px-2 py-1 text-[10.5px] text-teal-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
                            />
                          </div>
                        </div>
                        )}
                      </div>
                      );
                    })}
                  </div>
                ))}
              </div>
              </>
              )}
            </div>
            );
          })}
          <button
            type="button"
            onClick={() =>
              updateCharacters([
                ...characters,
                {
                  id: `char-${Date.now()}`,
                  name: "",
                  ageBuild: "",
                  wardrobe: "",
                  personality: "",
                  visualSignature: "",
                },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500/15 px-3 py-1.5 text-xs font-semibold text-teal-300 hover:bg-teal-500/25"
          >
            <Plus className="h-3.5 w-3.5" />
            {bn ? "নতুন ক্যারেক্টার যোগ করুন" : "Add Character Card"}
          </button>
        </div>
      )}


      {(tab === "environments" || tab === "props" || tab === "plot") && (
        <BibleSecondaryTabs
          tab={tab}
          bn={bn}
          environments={environments}
          propsList={propsList}
          beats={beats}
          moveItem={moveItem}
          updateEnvironments={updateEnvironments}
          updateProps={updateProps}
          updateBeats={updateBeats}
          addMiddleBeat={addMiddleBeat}
          moveMiddleBeat={moveMiddleBeat}
        />
      )}
    </div>
  );
};
