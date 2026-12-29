import React, { useState } from "react";
import { ProductionBiblePanel } from "./ProductionBiblePanel";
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

interface AudienceFlowViewProps {
  profile: AudienceProfile;
  providers?: ApiProviderConfig[];
  shotDivisions?: ShotDivision[];
  onChangeShotDivisions?: (shots: ShotDivision[]) => void;
  onRemapSceneShots?: (mapOldToNew: Record<number, number | null>) => void;
  onChange: (updated: AudienceProfile) => void;
  onNavigate: (tab: StudioTab) => void;
  onGenerateStoryIdea?: () => void;
  language: Language;
}

const FORMAT_OPTIONS: {
  id: ProductionFormat;
  label: string;
  ratio: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "youtube_16_9",
    label: "YouTube Film / Ad",
    ratio: "16:9",
    hint: "Widescreen cinema, explainer & brand film",
    icon: Tv,
  },
  {
    id: "reels_9_16",
    label: "Reels / Shorts / TikTok",
    ratio: "9:16",
    hint: "Vertical mobile hooks & fast-paced ads",
    icon: Smartphone,
  },
  {
    id: "square_ad_1_1",
    label: "Square Social Ad",
    ratio: "1:1",
    hint: "Instagram, LinkedIn & Facebook feed posts",
    icon: Square,
  },
  {
    id: "feed_ad_4_5",
    label: "Portrait Feed Ad",
    ratio: "4:5",
    hint: "High-retention mobile feed creatives",
    icon: LayoutGrid,
  },
  {
    id: "comic_book",
    label: "Comic / Cartoon Book",
    ratio: "A4 PDF",
    hint: "Multi-panel illustrated pages with bubbles",
    icon: BookOpen,
  },
];

const PIPELINE_STEPS: {
  step: number;
  title: string;
  desc: string;
  targetTab: StudioTab;
  actionLabel: string;
}[] = [
  {
    step: 1,
    title: "1. Audience & Brief",
    desc: "Lock audience segment, core pain point, campaign goal, CTA, and output format.",
    targetTab: "audience",
    actionLabel: "Active Step",
  },
  {
    step: 2,
    title: "2. Story & Dialogue",
    desc: "Draft multi-scene script and dialogue flow using LM Studio, Ollama, OpenRouter, or Gemini.",
    targetTab: "story",
    actionLabel: "Open Story Studio",
  },
  {
    step: 3,
    title: "3. Visuals, Ads & Cartoons",
    desc: "Generate ad banners, video prompts, cartoon shots, and print-ready comic panels.",
    targetTab: "ad",
    actionLabel: "Open Ad Studio",
  },
  {
    step: 4,
    title: "4. NLE Edit & FFmpeg Render",
    desc: "Arrange V2/V1/A1/A2/A3/T1 tracks and execute assemble_film.sh natively via Tauri v2.",
    targetTab: "editor",
    actionLabel: "Open Video Editor",
  },
];



function fmtTc(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function getRecommendedSceneCount(totalDurationSec: number): number {
  const total = Math.max(15, totalDurationSec || 60);
  if (total <= 20) return 1;
  if (total <= 35) return 2; // 30s -> 1-2 scenes (default 2)
  if (total <= 70) return 3; // 60s -> 2-3 scenes (default 3)
  if (total <= 110) return 4; // 90s -> 3-5 scenes (default 4)
  if (total <= 150) return 5;
  if (total <= 210) return 6;
  return Math.min(60, Math.max(6, Math.round(total / 42)));
}

function buildShotDivisions(
  totalDurationSec: number,
  plotFlow: string,
  title: string,
  env: string,
  overrideSceneCount?: number
): ShotDivision[] {
  const total = Math.max(15, totalDurationSec || 60);
  const sceneCount =
    overrideSceneCount && overrideSceneCount >= 1
      ? Math.min(16, Math.round(overrideSceneCount))
      : getRecommendedSceneCount(total);
  const baseDur = Math.floor(total / sceneCount);
  const remainder = total - baseDur * sceneCount;

  const shotMixPlans = [
    "Wide Establishing → Slow Pan → Character Close-Up",
    "Medium Two-Shot → Over-the-Shoulder → Face Reaction",
    "Tracking Follow → Detail Insert → Tight Close-Up",
    "Low-Angle Reveal → Reaction Pan → Wide Resolution",
  ];

  const beats = plotFlow
    .split(/->|→|\n/)
    .map((x) => x.trim())
    .filter(Boolean);

  const acts = ["Opening & World", "Conflict / Discovery", "Climax", "Resolution"];
  const divisions: ShotDivision[] = [];
  let cursor = 0;

  for (let i = 0; i < sceneCount; i++) {
    const dur = baseDur + (i < remainder ? 1 : 0);
    const start = cursor;
    cursor += dur;
    const pct = sceneCount === 1 ? 0 : i / (sceneCount - 1);
    const act =
      sceneCount === 1
        ? "Complete Short Scene"
        : i === 0
        ? acts[0]
        : i === sceneCount - 1
        ? acts[3]
        : pct < 0.65
        ? acts[1]
        : acts[2];
    const beatText =
      beats.length > 0
        ? beats[Math.min(beats.length - 1, Math.floor((i / sceneCount) * beats.length))]
        : `${title || "Story"} — ${act} unfolding in ${env || "primary location"}`;
    const recommendedShots = Math.max(2, Math.min(8, Math.round(dur / 4.5)));
    divisions.push({
      shotNumber: i + 1,
      act,
      timecode: `${fmtTc(start)}–${fmtTc(cursor)}`,
      durationSec: dur,
      suggestedScenes: recommendedShots, // represents recommended camera Shots per Scene
      camera: shotMixPlans[i % shotMixPlans.length],
      beat: beatText,
    });
  }
  return divisions;
}

function buildBasicStoryline(profile: AudienceProfile, bn: boolean): string {
  const title = profile.productName || (bn ? "নতুন শর্ট ফিল্ম" : "Untitled Short Film");
  const chars = profile.charactersSummary || (bn ? "প্রধান চরিত্রসমূহ" : "Lead characters");
  const setting = profile.environment || (bn ? "সিনেমাটিক লোকেশন" : "Cinematic location");
  const overview = profile.storyOverview || "";
  const plot = profile.plotFlow || "";
  if (bn) {
    return [
      `শিরোনাম: "${title}" (${profile.filmGenre || "Drama"}, ${profile.durationSec || 60}s)।`,
      `পটভূমি ও চরিত্র: ${setting}-এর পরিবেশে ${chars}।`,
      overview ? `মূল গল্প: ${overview}` : "",
      plot ? `গল্পের ধারা: ${plot}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }
  return [
    `Title: "${title}" (${profile.filmGenre || "Drama"}, ${profile.durationSec || 60}s).`,
    `Setting & Cast: ${chars} in ${setting}.`,
    overview ? `Core Story: ${overview}` : "",
    plot ? `Story Arc: ${plot}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}


type CameraMixCategory = "opening" | "dialogue" | "action" | "ending";

const CAMERA_MIX_GROUPS: { id: CameraMixCategory; labelEn: string; labelBn: string }[] = [
  { id: "opening", labelEn: "Opening, World & Exterior", labelBn: "শুরু, শহর ও বিল্ডিং শট" },
  { id: "dialogue", labelEn: "Dialogue & Drama", labelBn: "কথোপকথন ও আবেগঘন দৃশ্য" },
  { id: "action", labelEn: "Action, Chase & Thriller", labelBn: "অ্যাকশন, ধাওয়া ও থ্রিলার" },
  { id: "ending", labelEn: "Intimate, Calm & Ending", labelBn: "শান্ত, রোমান্টিক ও সমাপ্তি" },
];

const CAMERA_MIX_PRESETS: { value: string; bn: string; category: CameraMixCategory }[] = [
  { value: "Aerial Drone Flyover → City Skyline Reveal → Building Facade Tilt-Up", bn: "শহর ও বিল্ডিং দিয়ে শুরু", category: "opening" },
  { value: "Wide Establishing → Slow Pan → Character Close-Up", bn: "পুরো পরিবেশ থেকে চরিত্রে ফোকাস", category: "opening" },
  { value: "Exterior-to-Interior Push-In → Medium Action → Face Reaction", bn: "বাইরে থেকে ঘরে ঢোকা", category: "opening" },
  { value: "Window-to-Exterior Pull-Back → Bird's-Eye Top-Down → Slow Fade", bn: "ঘর থেকে বাইরে পুরো শহর", category: "opening" },

  { value: "Medium Two-Shot → Over-the-Shoulder → Face Reaction", bn: "দুজন চরিত্রের কথোপকথন", category: "dialogue" },
  { value: "Slow Dolly Push-In → Extreme Close-Up → Detail Insert", bn: "গভীর আবেগ ও টানটান মুহূর্ত", category: "dialogue" },
  { value: "Rack Focus → Over-the-Shoulder → Slow Pull-Back", bn: "ফোকাস বদলিয়ে নাটকীয় সংলাপ", category: "dialogue" },
  { value: "Low-Angle Reveal → Reaction Pan → Wide Resolution", bn: "রহস্য প্রকাশ ও বড় দৃশ্য", category: "dialogue" },

  { value: "Tracking Follow → Detail Insert → Tight Close-Up", bn: "গতিশীল ফলো ও সূক্ষ্ম অ্যাকশন", category: "action" },
  { value: "Car Chase Low-Angle Track → Action Whip Pan → Crash Zoom", bn: "গাড়ি ধাওয়া ও দ্রুত অ্যাকশন", category: "action" },
  { value: "Handheld Chaos → Dutch Angle → Hero Slow-Motion Walk", bn: "লড়াই ও উত্তেজনাপূর্ণ মুহূর্ত", category: "action" },
  { value: "Crane Sweep Descent → Steadicam Long Follow → 360° Dynamic Orbit", bn: "বড় হলিউড অ্যাকশন সিকোয়েন্স", category: "action" },

  { value: "Soft Wide Frame → Handheld Intimate → Close-Up Reaction", bn: "ঘরোয়া ও আবেগঘন দৃশ্য", category: "ending" },
  { value: "Slow Pan Left to Right → Medium Two-Shot → Warm Close-Up", bn: "শান্ত ও রোমান্টিক প্রবাহ", category: "ending" },
  { value: "Silhouette Backlit Wide → Slow Dolly Pull-Back → Aerial Rise", bn: "নাটকীয় শেষ দৃশ্য", category: "ending" },
  { value: "Detail Insert → Slow Dolly Push-In → High-Angle Wide Exit", bn: "প্রপস থেকে বিদায়ী দৃশ্য", category: "ending" },
];

export const AudienceFlowView: React.FC<AudienceFlowViewProps> = ({
  profile,
  providers = [],
  shotDivisions: savedShots = [],
  onChangeShotDivisions,
  onRemapSceneShots,
  onChange,
  onNavigate,
  onGenerateStoryIdea,
  language,
}) => {
  const dict = t(language);
  const [flowMode, setFlowMode] = useState<"film" | "ad">("film");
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
  const [activeDivIndex, setActiveDivIndex] = useState<number | null>(null);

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

  const handleBuildStorylineAndScenes = async (overrideSceneCount?: number) => {
    const hasExistingPlan = shotDivisions.length > 0;
    if (hasExistingPlan) {
      const ok = await confirmOverwrite(true, {
        language,
        bnLabel: `${shotDivisions.length}টি সিনের বর্তমান Scene Division Plan`,
        enLabel: `current Scene Division Plan (${shotDivisions.length} scenes)`,
        bnHint: "Cancel চাপলে আপনার বর্তমান সিন প্ল্যান ও স্টোরিলাইন অক্ষত থাকবে।",
        enHint: "Click Cancel to keep your current scene plan and storyline unchanged.",
      });
      if (!ok) return;
    }
    const total = Math.max(15, profile.durationSec || 60);
    const parsedCustom = Number(customSceneCount);
    const targetScenes = Math.max(1, Math.min(60, overrideSceneCount || (Number.isFinite(parsedCustom) && parsedCustom >= 1 ? Math.round(parsedCustom) : getRecommendedSceneCount(total))));
    const fallbackDivs = buildShotDivisions(
      total,
      profile.plotFlow || "",
      profile.productName || "AI Film",
      profile.environment || "",
      targetScenes
    );
    const fallbackStory = buildBasicStoryline(profile, language === "bn");

    if (!selectedLlm) {
      setAiStoryline(fallbackStory);
      setShotDivisions(fallbackDivs);
      setPlanStatus({
        phase: "fallback",
        message:
          language === "bn"
            ? "কোনো LLM প্রোভাইডার পাওয়া যায়নি — স্মার্ট লোকাল প্ল্যানার দিয়ে সিন প্ল্যান তৈরি হয়েছে।"
            : "No LLM provider configured — generated plan with local narrative divider.",
      });
      return;
    }

    setBuildingPlan(true);
    setPlanStatus({
      phase: "working",
      message:
        language === "bn"
          ? `${selectedLlm.name.split(" (")[0]} [${activeModelId}] দিয়ে গল্প বিশ্লেষণ ও সিন প্ল্যান তৈরি হচ্ছে...`
          : `Analyzing concept & building storyline + ${targetScenes} scene(s) via ${selectedLlm.name.split(" (")[0]} [${activeModelId}]...`,
    });

    try {
      const effectiveProvider: ApiProviderConfig = {
        ...selectedLlm,
        model: activeModelId || selectedLlm.model,
      };
      const baseContext = [
        `Title: ${profile.productName || "Untitled Film"}`,
        `Genre: ${profile.filmGenre || "Drama"}`,
        `Total Duration: ${total}s across ${targetScenes} scenes`,
        `Characters (${profile.characterCount || 2}): ${profile.charactersSummary || "Lead characters"}`,
        `Environment: ${profile.environment || "Cinematic setting"}`,
        `Logline: ${profile.storyOverview || ""}`,
        `Plot Flow: ${profile.plotFlow || ""}`,
        `Output Language: ${language === "bn" ? "Bengali (বাংলা)" : "English"}`,
      ].join("\n");

      const providerShort = selectedLlm.name.split(" (")[0];
      let totalTokens = 0;
      let providerUsed = selectedLlm.name;
      let modelUsed = activeModelId || selectedLlm.model;

      const runWithTimer = async (labelBn: string, labelEn: string, sys: string, usr: string, maxTokens = 4096) => {
        const startedAt = Date.now();
        const t = setInterval(() => {
          const secs = Math.round((Date.now() - startedAt) / 1000);
          setPlanStatus({
            phase: "working",
            message: language === "bn" ? `${labelBn} (${secs}s)...` : `${labelEn} (${secs}s)...`,
          });
        }, 1500);
        try {
          setPlanStatus({
            phase: "working",
            message: language === "bn" ? `${labelBn}...` : `${labelEn}...`,
          });
          const out = await generateWithLlm(effectiveProvider, sys, usr, undefined, {
            timeoutMs: 600_000,
            maxTokens,
          });
          totalTokens += out.estimatedTokens;
          providerUsed = out.providerUsed;
          modelUsed = out.modelUsed;
          return out.text;
        } finally {
          clearInterval(t);
        }
      };

      // Step 1: Compact Storyline request (no giant JSON risk)
      let finalStoryline = fallbackStory;
      try {
        const storyText = await runWithTimer(
          `${providerShort} স্টোরিলাইন তৈরি করছে (ধাপ ১)`,
          `${providerShort} drafting storyline (Step 1)`,
          "You are a film director. Write ONLY a concise 3-4 sentence story arc from Opening to Ending. No JSON, no headings, no commentary.",
          baseContext,
          1024
        );
        const cleanedStory = storyText.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
        if (cleanedStory.length > 20) finalStoryline = cleanedStory;
      } catch {
        // Keep fallback storyline and continue with scene chunks
      }

      // Step 2: Break scenes into small reliable chunks (max 3 scenes per request)
      const CHUNK_SIZE = 3;
      type RawScene = {
        sceneNumber?: number;
        act?: string;
        durationSec?: number;
        plannedShots?: number;
        camera?: string;
        beat?: string;
      };
      const collectedScenes: RawScene[] = [];
      let fallbackChunks = 0;

      for (let startIdx = 0; startIdx < targetScenes; startIdx += CHUNK_SIZE) {
        const endIdx = Math.min(targetScenes, startIdx + CHUNK_SIZE);
        const count = endIdx - startIdx;
        const chunkNo = Math.floor(startIdx / CHUNK_SIZE) + 1;
        const totalChunks = Math.ceil(targetScenes / CHUNK_SIZE);
        const avgDur = Math.max(8, Math.round(total / targetScenes));
        const prevScene = collectedScenes[collectedScenes.length - 1];
        const continuityNote = prevScene
          ? `Previous Scene #${startIdx}: "${prevScene.act || ""}" — ${prevScene.beat || ""}. Continue smoothly from there.`
          : "These are the opening scenes of the film.";

        const chunkSys = [
          "You are a film director returning STRICT JSON ONLY (no markdown fences, no commentary, no trailing commas).",
          `Return EXACTLY ${count} scene objects (sceneNumber ${startIdx + 1} to ${endIdx}).`,
          'Exact JSON format: {"scenes":[{"sceneNumber":1,"act":"Short Title","durationSec":20,"plannedShots":4,"camera":"Wide -> Pan -> Close-Up","beat":"One clear sentence"}]}',
        ].join(" ");

        const chunkUser = [
          baseContext,
          `Storyline: ${finalStoryline}`,
          continuityNote,
          `Generate ONLY Scenes ${startIdx + 1} through ${endIdx} (each ~${avgDur}s).`,
        ].join("\n");

        let chunkScenes: RawScene[] = [];
        try {
          const chunkText = await runWithTimer(
            `${providerShort} সিন ${startIdx + 1}–${endIdx} তৈরি করছে (চাঙ্ক ${chunkNo}/${totalChunks})`,
            `${providerShort} building scenes ${startIdx + 1}–${endIdx} (chunk ${chunkNo}/${totalChunks})`,
            chunkSys,
            chunkUser,
            3072
          );
          try {
            const parsedChunk = extractJsonObject<{ scenes?: RawScene[] }>(chunkText);
            if (Array.isArray(parsedChunk.scenes) && parsedChunk.scenes.length > 0) {
              chunkScenes = parsedChunk.scenes;
            }
          } catch {
            // Resilient per-object recovery even if one bracket or comma is broken
            chunkScenes = extractSceneObjectsFromText<RawScene>(chunkText);
          }
          if (chunkScenes.length === 0) {
            chunkScenes = extractSceneObjectsFromText<RawScene>(chunkText);
          }
        } catch {
          chunkScenes = [];
        }

        if (chunkScenes.length === 0) {
          fallbackChunks++;
          for (let j = startIdx; j < endIdx; j++) {
            const fb = fallbackDivs[j % fallbackDivs.length];
            collectedScenes.push({
              sceneNumber: j + 1,
              act: fb?.act || `Scene ${j + 1}`,
              durationSec: fb?.durationSec || avgDur,
              plannedShots: fb?.suggestedScenes || 3,
              camera: fb?.camera || "Wide Establishing → Slow Pan → Close-Up",
              beat: fb?.beat || "",
            });
          }
        } else {
          for (let k = 0; k < count; k++) {
            const sc = chunkScenes[k];
            const fb = fallbackDivs[(startIdx + k) % fallbackDivs.length];
            if (sc) {
              collectedScenes.push(sc);
            } else {
              collectedScenes.push({
                sceneNumber: startIdx + k + 1,
                act: fb?.act || `Scene ${startIdx + k + 1}`,
                durationSec: fb?.durationSec || avgDur,
                plannedShots: fb?.suggestedScenes || 3,
                camera: fb?.camera || "Wide Establishing → Slow Pan → Close-Up",
                beat: fb?.beat || "",
              });
            }
          }
        }
      }

      if (fallbackChunks === Math.ceil(targetScenes / CHUNK_SIZE)) {
        throw new Error("All scene chunks failed to return valid JSON");
      }

      let cursor = 0;
      const aiDivs: ShotDivision[] = collectedScenes.map((sc, i) => {
        const dur = Math.max(8, Math.round(Number(sc.durationSec) || total / collectedScenes.length));
        const start = cursor;
        cursor += dur;
        return {
          shotNumber: i + 1,
          act: String(sc.act || `Scene ${i + 1}`).trim(),
          timecode: `${fmtTc(start)}–${fmtTc(cursor)}`,
          durationSec: dur,
          suggestedScenes: Math.max(2, Math.min(8, Number(sc.plannedShots) || Math.round(dur / 4.5))),
          camera: String(sc.camera || "Wide Establishing → Slow Pan → Close-Up").trim(),
          beat: String(sc.beat || "").trim() || fallbackDivs[i % fallbackDivs.length]?.beat || "",
        };
      });

      setAiStoryline(finalStoryline);
      setShotDivisions(aiDivs);
      setPlanStatus({
        phase: "ready",
        message:
          language === "bn"
            ? fallbackChunks > 0
              ? `সম্পন্ন! ${providerUsed} [${modelUsed}] দিয়ে চাঙ্ক আকারে ${aiDivs.length}টি সিন তৈরি হয়েছে (${fallbackChunks}টি চাঙ্ক লোকাল প্ল্যানার থেকে পূরণ, ~${totalTokens} tokens)।`
              : `সম্পন্ন! ${providerUsed} [${modelUsed}] দিয়ে চাঙ্ক আকারে স্টোরিলাইন ও ${aiDivs.length}টি সিন প্ল্যান তৈরি হয়েছে (~${totalTokens} tokens)।`
            : fallbackChunks > 0
            ? `Done! Built ${aiDivs.length} scene(s) in chunks with ${providerUsed} [${modelUsed}] (${fallbackChunks} chunk filled by smart fallback, ~${totalTokens} tokens).`
            : `Done! Built storyline & ${aiDivs.length} scene(s) in chunks with ${providerUsed} [${modelUsed}] (~${totalTokens} tokens).`,
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      setAiStoryline(fallbackStory);
      setShotDivisions(fallbackDivs);
      setPlanStatus({
        phase: "fallback",
        message:
          language === "bn"
            ? `${selectedLlm.name.split(" (")[0]} সমস্যা (${reason.slice(0, 120)}) — স্মার্ট লোকাল প্ল্যানার দিয়ে ${fallbackDivs.length}টি সিন তৈরি হয়েছে।`
            : `${selectedLlm.name.split(" (")[0]} issue (${reason.slice(0, 120)}) — built ${fallbackDivs.length} scene(s) with smart local planner.`,
      });
    } finally {
      setBuildingPlan(false);
    }
  };

  const FILM_SAMPLES = [
    {
      id: "kolkata_noir",
      label: "EN · Kolkata Mystery Thriller",
      lang: "en" as const,
      durationSec: 90,
      title: "Midnight Tram 29",
      genre: "Mystery Thriller",
      characterCount: 3,
      charactersSummary: "Arjun (investigative journalist), Mira (archivist), Sen (retired tram driver)",
      environment: "Foggy monsoon Kolkata streets, vintage tram depot, warm sodium streetlamps",
      storyOverview: "A late-night journalist discovers a hidden passenger manifest inside an abandoned tram that predicts tomorrow's headlines.",
      plotFlow: "Opening: Foggy tram arrives empty -> Conflict: Cryptic journal found -> Climax: Confrontation at old depot -> Ending: Truth broadcast at dawn",
    },
    {
      id: "bengali_drama",
      label: "EN · Heritage Family Drama",
      lang: "en" as const,
      durationSec: 120,
      title: "The Last Letter Home",
      genre: "Family Drama",
      characterCount: 4,
      charactersSummary: "Rima (young architect), Dadu (grandfather), Baba (father), Tanmay (childhood friend)",
      environment: "Old North Kolkata courtyard house with terracotta walls, golden afternoon light",
      storyOverview: "Before selling their ancestral home, a young architect uncovers decades-old letters that reconnect three generations.",
      plotFlow: "Opening: Packing dusty attic -> Conflict: Family argument over selling -> Climax: Reading grandfather's final letter -> Ending: Restoring the home together",
    },
    {
      id: "scifi_short",
      label: "EN · Sci-Fi Short Film",
      lang: "en" as const,
      durationSec: 60,
      title: "Echoes of Europa",
      genre: "Sci-Fi",
      characterCount: 2,
      charactersSummary: "Cmdr. Kabir (astronaut), ARIA (ship AI voice)",
      environment: "Frozen lunar outpost, glowing teal console monitors, deep starfield",
      storyOverview: "Isolated beneath Europa's ice shelf, a lone astronaut receives a radio melody from Earth that shouldn't exist.",
      plotFlow: "Opening: Routine ice scan -> Conflict: Impossible signal interrupts comms -> Climax: Breaking silence protocol -> Ending: Hope returns across light-years",
    },
    {
      id: "mytho_epic",
      label: "EN · Mythological Fantasy",
      lang: "en" as const,
      durationSec: 120,
      title: "Dawn of the River Kingdom",
      genre: "Fantasy Epic",
      characterCount: 4,
      charactersSummary: "Dev (young guardian), Tara (mystic healer), Vikram (warlord), Rishi (sage)",
      environment: "Ancient river citadel, floating brass diyas, misty mountain temple",
      storyOverview: "When the sacred river dries mysteriously, two unlikely heroes journey through ancient ruins to restore the lost light.",
      plotFlow: "Opening: Dying lanterns on river -> Conflict: Citadel falls into shadow -> Climax: Awakening the ancient seal -> Ending: Golden dawn floods the valley",
    },
    {
      id: "cyberpunk_noir",
      label: "EN · Cyberpunk Neo-Noir",
      lang: "en" as const,
      durationSec: 90,
      title: "Neon Rain 2099",
      genre: "Cyberpunk Thriller",
      characterCount: 3,
      charactersSummary: "Kaya (memory courier), Vance (rogue detective), Zero (street hacker)",
      environment: "Rain-soaked neon rooftop market, holographic billboards, dark wet alleys",
      storyOverview: "A courier carrying erased memories discovers the target she is hiding belongs to her own lost past.",
      plotFlow: "Opening: Neon rooftop chase -> Conflict: Memory chip decrypts -> Climax: Corporate tower standoff -> Ending: Choosing truth over erasure",
    },
    {
      id: "survival_mountain",
      label: "EN · Himalayan Survival",
      lang: "en" as const,
      durationSec: 90,
      title: "Above the Snowline",
      genre: "Survival Drama",
      characterCount: 2,
      charactersSummary: "Rohan (mountaineer), Tenzin (veteran guide)",
      environment: "Blizzard-swept Himalayan ridge, fluttering prayer flags, blue twilight ice",
      storyOverview: "Trapped at 6,000 meters during a sudden whiteout, two climbers must trust each other to reach base camp alive.",
      plotFlow: "Opening: Summit sunrise turns dark -> Conflict: Radio fails in blizzard -> Climax: Rescue flare on narrow ledge -> Ending: First dawn light over camp",
    },
    {
      id: "bn_tram",
      label: "বাংলা · রাতের ট্রাম ২৯ (রহস্য)",
      lang: "bn" as const,
      durationSec: 90,
      title: "রাতের ট্রাম ২৯",
      genre: "মিস্ট্রি থ্রিলার",
      characterCount: 3,
      charactersSummary: "অর্জুন (সাংবাদিক), মীরা (ইতিহাসবিদ), সেনবাবু (অবসরপ্রাপ্ত চালক)",
      environment: "কুয়াশাচ্ছন্ন বর্ষার কলকাতা, পুরোনো ট্রাম ডিপো, হলুদ সোডিয়াম আলো",
      storyOverview: "গভীর রাতে একটি পরিত্যক্ত ট্রামের ভেতর অর্জুন এমন এক যাত্রী-তালিকা খুঁজে পায়, যাতে আগামীকালের ঘটনার ইঙ্গিত লেখা আছে।",
      plotFlow: "শুরু: ফাঁকা ট্রাম ডিপোতে থামে -> দ্বন্দ্ব: রহস্যময় ডায়েরির সন্ধান -> ক্লাইম্যাক্স: পুরোনো ডিপোতে মুখোমুখি সত্য -> শেষ: ভোরের আলোয় সত্য প্রকাশ",
    },
    {
      id: "bn_letter",
      label: "বাংলা · বৃষ্টিভেজা চিঠি (ড্রামা)",
      lang: "bn" as const,
      durationSec: 120,
      title: "বৃষ্টিভেজা চিঠি",
      genre: "পারিবারিক ড্রামা",
      characterCount: 3,
      charactersSummary: "রিমা (স্থপতি), দাদু (গৃহকর্তা), তন্ময় (ছোটবেলার বন্ধু)",
      environment: "উত্তর কলকাতার পুরোনো উঠোনওয়ালা বাড়ি, টানা বারান্দা, বিকেলের নরম রোদ",
      storyOverview: "পৈতৃক বাড়ি বিক্রির আগে চিলেকোঠা পরিষ্কার করতে গিয়ে রিমা এমন কিছু পুরোনো চিঠি পায়, যা পরিবারের তিন প্রজন্মকে আবার জোড়া লাগায়।",
      plotFlow: "শুরু: পুরোনো বাক্স গোছানো -> দ্বন্দ্ব: বাড়ি বিক্রির সিদ্ধান্ত -> ক্লাইম্যাক্স: দাদুর শেষ চিঠি পড়া -> শেষ: নতুন করে বাড়ি সাজানো",
    },
    {
      id: "hi_station",
      label: "हिन्दी · आख़िरी स्टेशन (थ्रिलर)",
      lang: "hi" as const,
      durationSec: 90,
      title: "आख़िरी स्टेशन",
      genre: "सस्पेंस थ्रिलर",
      characterCount: 3,
      charactersSummary: "कबीर (रिपोर्टर), अनन्या (फ़ोटोग्राफ़र), शर्मा जी (स्टेशन मास्टर)",
      environment: "सुनसान पहाड़ी रेलवे स्टेशन, घना कोहरा, पुरानी पीली बत्तियाँ",
      storyOverview: "रात के आख़िरी स्टेशन पर रुकी एक अनजान ट्रेन कबीर को एक ऐसे राज़ तक ले जाती है जो शहर की तस्वीर बदल सकता है।",
      plotFlow: "शुरुआत: कोहरे में आख़िरी सीटी -> टकराव: बंद कमरे में पुराना कैमरा -> चरम: सच से सामना -> अंत: सुबह की पहली किरण और न्याय",
    },
    {
      id: "hi_chandni",
      label: "हिन्दी · चाँदनी चौक की दास्तान",
      lang: "hi" as const,
      durationSec: 120,
      title: "चाँदनी चौक की दास्तान",
      genre: "भावनात्मक ड्रामा",
      characterCount: 3,
      charactersSummary: "आरव (संगीतकार), दादी (उस्ताद गायिका), ज़ोया (कफ़े मालिक)",
      environment: "पुरानी दिल्ली की गलियाँ, शाम की रोशनी, तानपुरा और गर्म चाय की भाप",
      storyOverview: "अपनी खोई हुई धुन खोजते हुए आरव को पुरानी दिल्ली की गलियों में संगीत और दोस्ती का नया अर्थ मिलता है।",
      plotFlow: "शुरुआत: खामोश संगीत कक्ष -> टकराव: परिवार की उम्मीदें -> चरम: शाम की महफ़िल में आख़िरी प्रस्तुति -> अंत: नई शुरुआत",
    },
  ];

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
