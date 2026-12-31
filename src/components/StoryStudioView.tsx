import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Plus,
  Trash2,
  Sparkles,
  Loader2,
  AlertCircle,
  MessageSquare,
  Download,
  RefreshCw,
  Cpu,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Code2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import {
  ApiProviderConfig,
  AudienceProfile,
  Currency,
  Language,
  ShotDivision,
  StoryScene,
} from "../types/studio";
import { t } from "../utils/i18n";
import { confirmOverwrite } from "../utils/contentGuard";
import { buildDetailedStoryboardMarkdown, computeSceneShotLabels, getBibleMatchesForShot, resolveEffectiveCharacter,
  expandAttachedKeywords,
  extractCharacterLookClause,
  estimateShotDurationSec,
  formatMmSs,
  recomputeShotDivisionsTiming, sortScenesByParentGroup } from "../utils/storyboard";
import { useStoryboardPreview } from "../hooks/useStoryboardPreview";
import { isTauriRuntime, writeTextFile } from "../utils/tauri";
import { fetchAvailableModels, generateWithLlm, loadAndActivateModel, LlmModelOption } from "../utils/llm";
import { formatRateLabel } from "../utils/currency";
import { sortProvidersFreeFirst } from "../utils/storage";
import {
  EXTERIOR_LOCATION_PRESETS,
  buildWorldEnvironmentDirective,
} from "../utils/promptGuidelines";

import { CameraMoveCategory, CameraMovePreset, CAMERA_MOVE_GROUPS, CAMERA_MOVE_PRESETS, VISUAL_CUE_PRESETS, CharacterMotionCategory, CharacterMotionPreset, CHARACTER_MOTION_GROUPS, CHARACTER_MOTION_PRESETS, EMOTION_TONE_PRESETS, LOOK_OVERRIDE_PRESETS, StoryStudioViewProps } from "./story/storyStudioPresets";
import { StoryStudioLlmBar } from "./story/StoryStudioLlmBar";
import { StoryStudioRightPreview } from "./story/StoryStudioRightPreview";
import { StoryStudioSyncModal } from "./story/StoryStudioSyncModal";
import { createQuickShotActions } from "./story/createQuickShotActions";
import { createBulkGenerateActions } from "./story/createBulkGenerateActions";
import { createStoryCrudActions } from "./story/createStoryCrudActions";
import { StoryStudioDatalists } from "./story/StoryStudioDatalists";
import { parseLlmOutputToScenes } from "./story/parseLlmOutputToScenes";
import { StoryStudioFloatingLoader } from "./story/StoryStudioFloatingLoader";
import { createStoryGroupActions } from "./story/createStoryGroupActions";
import { StoryStudioSceneGroupHeader } from "./story/StoryStudioSceneGroupHeader";
import { StoryStudioGroupBody } from "./story/StoryStudioGroupBody";

export const StoryStudioView: React.FC<StoryStudioViewProps> = ({
  scenes,
  onChangeScenes,
  audience,
  providers,
  language,
  currency,
  onLogSpend,
  onUpdateProviderModel,
  activeProjectPath,
  shotDivisions = [],
  onChangeShotDivisions,
}) => {
  const [showStoryboardMd, setShowStoryboardMd] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem("afas_ss_preview_v1");
      if (raw) {
        const parsed = JSON.parse(raw) as { show?: boolean };
        if (typeof parsed.show === "boolean") return parsed.show;
      }
    } catch {
      // ignore
    }
    return true;
  });
  const [mdViewMode, setMdViewMode] = useState<"html" | "code">(() => {
    try {
      const raw = localStorage.getItem("afas_ss_preview_v1");
      if (raw) {
        const parsed = JSON.parse(raw) as { mode?: string };
        if (parsed.mode === "html" || parsed.mode === "code") return parsed.mode;
      }
    } catch {
      // ignore
    }
    return "html";
  });
  useEffect(() => {
    try {
      localStorage.setItem(
        "afas_ss_preview_v1",
        JSON.stringify({ show: showStoryboardMd, mode: mdViewMode })
      );
    } catch {
      // ignore
    }
  }, [showStoryboardMd, mdViewMode]);
  const STORY_LANG_OPTIONS: { code: string; label: string; name: string }[] = [
    { code: "bn", label: "বাংলা (Bengali)", name: "Bengali (বাংলা)" },
    { code: "en", label: "English", name: "English" },
    { code: "hi", label: "हिन्दी (Hindi)", name: "Hindi (हिन्दी)" },
    { code: "multi", label: "Multilingual (Multi)", name: "Multilingual (keep natural per-character language)" },
    { code: "es", label: "Español (Spanish)", name: "Spanish (Español)" },
    { code: "fr", label: "Français (French)", name: "French (Français)" },
    { code: "de", label: "Deutsch (German)", name: "German (Deutsch)" },
    { code: "ar", label: "العربية (Arabic)", name: "Arabic (العربية)" },
    { code: "pt", label: "Português (Portuguese)", name: "Portuguese (Português)" },
    { code: "ja", label: "日本語 (Japanese)", name: "Japanese (日本語)" },
    { code: "ko", label: "한국어 (Korean)", name: "Korean (한국어)" },
    { code: "zh", label: "中文 (Chinese)", name: "Chinese (中文)" },
    { code: "ta", label: "தமிழ் (Tamil)", name: "Tamil (தமிழ்)" },
    { code: "te", label: "తెలుగు (Telugu)", name: "Telugu (తెలుగు)" },
    { code: "mr", label: "मराठी (Marathi)", name: "Marathi (मराठी)" },
    { code: "gu", label: "ગુજરાતી (Gujarati)", name: "Gujarati (ગુજરાતી)" },
    { code: "kn", label: "ಕನ್ನಡ (Kannada)", name: "Kannada (ಕನ್ನಡ)" },
    { code: "ml", label: "മലയാളം (Malayalam)", name: "Malayalam (മലയാളം)" },
    { code: "pa", label: "ਪੰਜਾਬੀ (Punjabi)", name: "Punjabi (ਪੰਜਾਬੀ)" },
    { code: "ur", label: "اردو (Urdu)", name: "Urdu (اردو)" },
    { code: "ru", label: "Русский (Russian)", name: "Russian (Русский)" },
    { code: "it", label: "Italiano (Italian)", name: "Italian (Italiano)" },
    { code: "tr", label: "Türkçe (Turkish)", name: "Turkish (Türkçe)" },
    { code: "id", label: "Bahasa Indonesia", name: "Indonesian (Bahasa Indonesia)" },
    { code: "vi", label: "Tiếng Việt (Vietnamese)", name: "Vietnamese (Tiếng Việt)" },
    { code: "th", label: "ไทย (Thai)", name: "Thai (ไทย)" },
    { code: "custom", label: "Custom Language...", name: "Custom" },
  ];
  const [defaultDialogueLang, setDefaultDialogueLang] = useState<"en" | "bn" | "hi" | "multi">(
    (audience.storyLanguage as "en" | "bn" | "hi" | "multi") || "en"
  );
  const [storyLangCode, setStoryLangCode] = useState<string>(() => {
    try {
      return localStorage.getItem("afas_story_lang_v1") || (audience.storyLanguage || "en");
    } catch {
      return audience.storyLanguage || "en";
    }
  });
  const [customStoryLang, setCustomStoryLang] = useState<string>(() => {
    try {
      return localStorage.getItem("afas_story_lang_custom_v1") || "";
    } catch {
      return "";
    }
  });
  const resolvedStoryLangName =
    storyLangCode === "custom"
      ? customStoryLang.trim() || "English"
      : STORY_LANG_OPTIONS.find((o) => o.code === storyLangCode)?.name || "English";
  const handleSelectStoryLang = (code: string) => {
    setStoryLangCode(code);
    if (code === "bn" || code === "hi" || code === "en" || code === "multi") {
      setDefaultDialogueLang(code);
    } else {
      setDefaultDialogueLang("multi");
    }
    try {
      localStorage.setItem("afas_story_lang_v1", code);
    } catch {
      // ignore
    }
  };
  const handleChangeCustomStoryLang = (val: string) => {
    setCustomStoryLang(val);
    try {
      localStorage.setItem("afas_story_lang_custom_v1", val);
    } catch {
      // ignore
    }
  };
  const [selectedShotNumber, setSelectedShotNumber] = useState<number>(
    shotDivisions[0]?.shotNumber || 0
  );
  const activeShot = shotDivisions.find((s) => s.shotNumber === selectedShotNumber);
  const [activeSceneId, setActiveSceneId] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem("afas_ss_active_shot_v1");
      if (saved && scenes.some((s) => s.id === saved)) return saved;
    } catch {
      // ignore
    }
    return scenes[0]?.id || null;
  });
  useEffect(() => {
    try {
      if (activeSceneId) localStorage.setItem("afas_ss_active_shot_v1", activeSceneId);
    } catch {
      // ignore
    }
  }, [activeSceneId]);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const storyboardPreviewRef = useRef<HTMLDivElement | null>(null);
  const hasSavedCollapsedScenesRef = useRef(false);
  const [collapsedSceneKeys, setCollapsedSceneKeys] = useState<Record<number, boolean>>(() => {
    try {
      const raw = localStorage.getItem("afas_ss_collapsed_scenes_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          hasSavedCollapsedScenesRef.current = true;
          const clean: Record<number, boolean> = {};
          Object.entries(parsed).forEach(([k, v]) => {
            const numKey = Number(k);
            if (!Number.isNaN(numKey) && v === true) clean[numKey] = true;
          });
          return clean;
        }
      }
    } catch {
      // ignore
    }
    return {};
  });
  const [collapsedShotIds, setCollapsedShotIds] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem("afas_ss_collapsed_shots_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          const clean: Record<string, boolean> = {};
          Object.entries(parsed).forEach(([k, v]) => {
            if (v === true) clean[k] = true;
          });
          return clean;
        }
      }
    } catch {
      // ignore
    }
    return {};
  });
  useEffect(() => {
    try {
      localStorage.setItem("afas_ss_collapsed_scenes_v1", JSON.stringify(collapsedSceneKeys));
    } catch {
      // ignore
    }
  }, [collapsedSceneKeys]);
  useEffect(() => {
    try {
      localStorage.setItem("afas_ss_collapsed_shots_v1", JSON.stringify(collapsedShotIds));
    } catch {
      // ignore
    }
  }, [collapsedShotIds]);

  // Persist exact inner scroll positions across tab switches & app restarts
  const leftListScrollRef = useRef<HTMLDivElement | null>(null);
  const rightHtmlScrollRef = useRef<HTMLDivElement | null>(null);
  const rightMdScrollRef = useRef<HTMLPreElement | null>(null);
  const leftScrollTimerRef = useRef<number | null>(null);
  const rightScrollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const restore = () => {
      try {
        const lTop = Number(localStorage.getItem("afas_ss_left_scroll_v1")) || 0;
        if (lTop > 0 && leftListScrollRef.current) leftListScrollRef.current.scrollTop = lTop;
        const rTop = Number(localStorage.getItem("afas_ss_right_scroll_v1")) || 0;
        if (rTop > 0) {
          if (rightHtmlScrollRef.current) rightHtmlScrollRef.current.scrollTop = rTop;
          if (rightMdScrollRef.current) rightMdScrollRef.current.scrollTop = rTop;
        }
      } catch {
        // ignore
      }
    };
    const raf = requestAnimationFrame(restore);
    const t1 = window.setTimeout(restore, 140);
    const t2 = window.setTimeout(restore, 320);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [mdViewMode, showStoryboardMd]);

  const handleLeftListScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const top = Math.round(e.currentTarget.scrollTop);
    if (leftScrollTimerRef.current) window.clearTimeout(leftScrollTimerRef.current);
    leftScrollTimerRef.current = window.setTimeout(() => {
      try {
        localStorage.setItem("afas_ss_left_scroll_v1", String(top));
      } catch {
        // ignore
      }
    }, 100);
  };

  const handleRightBoardScroll = (e: React.UIEvent<HTMLElement>) => {
    const top = Math.round(e.currentTarget.scrollTop);
    if (rightScrollTimerRef.current) window.clearTimeout(rightScrollTimerRef.current);
    rightScrollTimerRef.current = window.setTimeout(() => {
      try {
        localStorage.setItem("afas_ss_right_scroll_v1", String(top));
      } catch {
        // ignore
      }
    }, 100);
  };
  const toggleShotCollapsed = (id: string) => {
    setCollapsedShotIds((prev) => {
      const next = { ...prev };
      if (next[id]) {
        delete next[id];
      } else {
        next[id] = true;
      }
      return next;
    });
  };
  const setGroupShotsCollapsed = (groupKey: number, itemIds: string[], collapsed: boolean) => {
    if (!collapsed) {
      setCollapsedSceneKeys((prev) => ({ ...prev, [groupKey]: false }));
    }
    setCollapsedShotIds((prev) => {
      const next = { ...prev };
      itemIds.forEach((id) => {
        if (collapsed) {
          next[id] = true;
        } else {
          delete next[id];
        }
      });
      return next;
    });
  };
  const [aiShotBusyId, setAiShotBusyId] = useState<string | null>(null);

  const bibleCharacterNames = useMemo(() => {
    const names = new Set<string>();
    (audience.characterCards || []).forEach((c) => {
      if (c.name?.trim()) names.add(c.name.trim());
    });
    scenes.forEach((sc) =>
      sc.dialogues.forEach((d) => {
        if (d.speaker?.trim()) names.add(d.speaker.trim());
      })
    );
    names.add("Narrator");
    return Array.from(names);
  }, [audience.characterCards, scenes]);

  const bibleEnvironmentNames = useMemo(() => {
    const names = new Set<string>();
    (audience.environmentCards || []).forEach((e) => {
      if (e.name?.trim()) names.add(e.name.trim());
    });
    if (audience.environment?.trim()) names.add(audience.environment.trim());
    scenes.forEach((sc) => {
      if (sc.location?.trim()) names.add(sc.location.trim());
    });
    return Array.from(names);
  }, [audience.environmentCards, audience.environment, scenes]);

  const groupedScenes = useMemo(() => {
    const map = new Map<number, { key: number; title: string; items: { scene: StoryScene; idx: number }[]; totalDur: number }>();
    scenes.forEach((scene, idx) => {
      const key = scene.shotNumber && scene.shotNumber >= 1 ? scene.shotNumber : 0;
      let group = map.get(key);
      if (!group) {
        const div = key > 0 ? shotDivisions.find((d) => d.shotNumber === key) : undefined;
        group = {
          key,
          title:
            key === 0
              ? language === "bn"
                ? "সাধারণ / অ্যাসাইনহীন শট"
                : "General / Unassigned Shots"
              : div?.act || (language === "bn" ? `সিন ${key}` : `Scene ${key}`),
          items: [],
          totalDur: 0,
        };
        map.set(key, group);
      }
      group.items.push({ scene, idx });
      group.totalDur += Number(scene.durationSec) || 0;
    });
    return Array.from(map.values()).sort((a, b) => {
      if (a.key === 0) return 1;
      if (b.key === 0) return -1;
      return a.key - b.key;
    });
  }, [scenes, shotDivisions, language]);

  // Default collapse all except the first scene when there are many scenes
  const initCollapsedRef = useRef(false);
  useEffect(() => {
    if (initCollapsedRef.current || hasSavedCollapsedScenesRef.current || groupedScenes.length <= 1) return;
    initCollapsedRef.current = true;
    const next: Record<number, boolean> = {};
    groupedScenes.forEach((g, i) => {
      if (i > 0) next[g.key] = true;
    });
    setCollapsedSceneKeys(next);
  }, [groupedScenes]);

  // Display-only scene-wise sequential shot numbering (preserves DB sceneNumber ID)
  const shotLabelMap = useMemo(() => computeSceneShotLabels(scenes), [scenes]);
  const formatShotLabel = (sc: StoryScene) =>
    shotLabelMap[sc.id]?.label || `Scene ${sc.shotNumber || 1} · Shot ${sc.sceneNumber}`;

  // Non-destructive Production Bible -> Existing Shots sync state
  const [openSceneLookKey, setOpenSceneLookKey] = useState<number | null>(null);
  const [aiSceneLookBusyKey, setAiSceneLookBusyKey] = useState<number | null>(null);
  const updateSceneLookOverride = (sceneNum: number, val: string) => {
    if (!onChangeShotDivisions) return;
    onChangeShotDivisions(
      shotDivisions.map((d) =>
        d.shotNumber === sceneNum ? { ...d, lookOverride: val.trim() ? val : undefined } : d
      )
    );
  };
  const updateSceneDetails = (sceneNum: number, val: string) => {
    if (!onChangeShotDivisions) return;
    onChangeShotDivisions(
      shotDivisions.map((d) =>
        d.shotNumber === sceneNum ? { ...d, sceneDetails: val.trim() ? val : undefined } : d
      )
    );
  };
  const updateSceneKeywords = (sceneNum: number, nextList: string[]) => {
    if (!onChangeShotDivisions) return;
    const cleaned = Array.from(new Set(nextList.map((k) => k.trim()).filter(Boolean)));
    onChangeShotDivisions(
      shotDivisions.map((d) =>
        d.shotNumber === sceneNum ? { ...d, attachedKeywords: cleaned.length > 0 ? cleaned : undefined } : d
      )
    );
  };
  const resetSceneDetailsAndLook = async (sceneNum: number) => {
    if (!onChangeShotDivisions) return;
    const curDiv = shotDivisions.find((d) => d.shotNumber === sceneNum);
    const hasExisting = Boolean(
      (curDiv?.sceneDetails || "").trim() ||
      (curDiv?.lookOverride || "").trim() ||
      (curDiv?.attachedKeywords || []).length > 0
    );
    if (hasExisting) {
      const ok = await confirmOverwrite(true, {
        language,
        bnLabel: `Scene ${sceneNum}-এর Scene Details, Look ও Keywords`,
        enLabel: `Scene ${sceneNum} Details, Look & Keywords`,
        bnHint: "Reset চাপলে এই সিনের সব ডিটেইলস, লুক ও কীওয়ার্ড ফাঁকা হয়ে যাবে (পরে Undo দিয়ে ফেরানো যাবে)।",
        enHint: "Reset will clear all details, look, and keywords for this scene (you can Undo anytime).",
        confirmText: language === "bn" ? "হ্যাঁ, রিসেট করুন" : "Yes, Reset",
        danger: true,
      });
      if (!ok) return;
    }
    onChangeShotDivisions(
      shotDivisions.map((d) =>
        d.shotNumber === sceneNum
          ? {
              ...d,
              sceneDetails: undefined,
              lookOverride: undefined,
              attachedKeywords: undefined,
            }
          : d
      )
    );
  };
  const copyPrevSceneLastShot = async (sceneNum: number) => {
    if (!onChangeShotDivisions) return;
    const prevDivs = shotDivisions
      .filter((d) => d.shotNumber < sceneNum)
      .sort((a, b) => a.shotNumber - b.shotNumber);
    const prevDiv = prevDivs[prevDivs.length - 1];
    if (!prevDiv) return;
    const curDiv = shotDivisions.find((d) => d.shotNumber === sceneNum);
    const hasExisting = Boolean(
      (curDiv?.sceneDetails || "").trim() ||
      (curDiv?.lookOverride || "").trim()
    );
    if (hasExisting) {
      const ok = await confirmOverwrite(true, {
        language,
        bnLabel: `Scene ${sceneNum}-এর বর্তমান Details / Look`,
        enLabel: `existing Scene ${sceneNum} Details / Look`,
        bnHint: `আগের সিন (Scene ${prevDiv.shotNumber})-এর শেষ শট থেকে কপি করে রিপ্লেস করা হবে (Undo করে ফেরানো যাবে)।`,
        enHint: `Will replace with values copied from Scene ${prevDiv.shotNumber}'s last shot (Undo anytime).`,
      });
      if (!ok) return;
    }
    const prevShots = sortScenesByParentGroup(scenes).filter(
      (s) => (s.shotNumber || 1) === prevDiv.shotNumber
    );
    const lastShot = prevShots.length > 0 ? prevShots[prevShots.length - 1] : undefined;
    const nextDetails = (
      (lastShot?.location ? `Location: ${lastShot.location}` : "") +
      (lastShot?.shotDetails?.trim()
        ? `${lastShot?.location ? " | " : ""}${lastShot.shotDetails.trim()}`
        : "")
    ).trim() || prevDiv.sceneDetails;
    const nextLook = (lastShot?.lookOverride || "").trim() || prevDiv.lookOverride;
    const nextKeywords = Array.from(
      new Set([
        ...(prevDiv.attachedKeywords || []),
        ...(lastShot?.attachedKeywords || []),
      ].filter(Boolean))
    );
    onChangeShotDivisions(
      shotDivisions.map((d) =>
        d.shotNumber === sceneNum
          ? {
              ...d,
              sceneDetails: nextDetails || undefined,
              lookOverride: nextLook || undefined,
              attachedKeywords: nextKeywords.length > 0 ? nextKeywords : undefined,
            }
          : d
      )
    );
  };
  const bibleAttachOptions = useMemo(() => {
    const chars: { label: string; token: string }[] = [];
    const looks: { label: string; token: string }[] = [];
    const envs: { label: string; token: string }[] = [];
    const props: { label: string; token: string }[] = [];
    (audience.characterCards || []).forEach((c) => {
      const nm = (c.name || "").trim();
      if (!nm) return;
      chars.push({ label: nm, token: `Char: ${nm}` });
      (c.looks || []).forEach((lk) => {
        const lbl = (lk.label || "").trim();
        if (!lbl) return;
        looks.push({ label: `${nm} — ${lbl}`, token: `Look: ${nm} (${lbl})` });
      });
    });
    (audience.environmentCards || []).forEach((ev) => {
      const nm = (ev.name || "").trim();
      if (!nm) return;
      envs.push({ label: nm, token: `Env: ${nm}` });
    });
    (audience.propCards || []).forEach((pr) => {
      const nm = (pr.name || "").trim();
      if (!nm) return;
      props.push({ label: nm, token: `Prop: ${nm}` });
    });
    return { chars, looks, envs, props };
  }, [audience.characterCards, audience.environmentCards, audience.propCards]);
  // Flatten all character look variants / personas (e.g. Gangadhar vs Shaktimaan, Bridal, Office...) from Production Bible
  const bibleCharacterLookOptions = useMemo(() => {
    const opts: {
      label: string;
      value: string;
      charName: string;
      lookName: string;
      poseAction?: string;
      voiceStyle?: string;
      linkedProps?: string;
    }[] = [];
    (audience.characterCards || []).forEach((c) => {
      const nm = (c.name || "").trim();
      if (!nm) return;
      const baseIdentity = [c.ageBuild, c.visualSignature].map((x) => (x || "").trim()).filter(Boolean).join(", ");
      (c.looks || []).forEach((lk) => {
        const lbl = (lk.label || "Look").trim();
        const parts: string[] = [];
        if ((lk.wardrobe || "").trim()) parts.push(`[${lbl}] ${lk.wardrobe.trim()}`);
        if (baseIdentity) parts.push(`KEEP EXACT SAME FACE/IDENTITY: ${baseIdentity}`);
        if ((lk.positiveNotes || "").trim()) parts.push(`Positive traits: ${lk.positiveNotes!.trim()}`);
        if ((lk.negativeNotes || "").trim()) parts.push(`Negative traits/drawbacks (HIGHLIGHT in story & acting): ${lk.negativeNotes!.trim()}`);
        if ((lk.poseAction || "").trim()) parts.push(`Signature pose/action: ${lk.poseAction!.trim()}`);
        if ((lk.voiceStyle || "").trim()) parts.push(`Voice/demeanor: ${lk.voiceStyle!.trim()}`);
        if ((lk.linkedProps || "").trim()) parts.push(`Linked props: ${lk.linkedProps!.trim()}`);
        if (parts.length === 0) return;
        opts.push({
          label: `${nm} — ${lbl}`,
          value: `${nm}: ${parts.join(" | ")}`,
          charName: nm,
          lookName: lbl,
          poseAction: (lk.poseAction || "").trim() || undefined,
          voiceStyle: (lk.voiceStyle || "").trim() || undefined,
          linkedProps: (lk.linkedProps || "").trim() || undefined,
        });
      });
    });
    return opts;
  }, [audience.characterCards]);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [selectedSyncIds, setSelectedSyncIds] = useState<Record<string, boolean>>({});
  const [debouncedPreview, setDebouncedPreview] = useState({ scenes, audience, shotDivisions });
  useEffect(() => {
    const tmr = window.setTimeout(() => setDebouncedPreview({ scenes, audience, shotDivisions }), 650);
    return () => window.clearTimeout(tmr);
  }, [scenes, audience, shotDivisions]);
  const bibleSyncCandidates = useMemo(() => {
    return sortScenesByParentGroup(debouncedPreview.scenes)
      .map((sc) => ({
        scene: sc,
        label: shotLabelMap[sc.id]?.label || `Scene ${sc.shotNumber || 1} · Shot ${sc.sceneNumber}`,
        match: getBibleMatchesForShot(sc, debouncedPreview.audience, debouncedPreview.shotDivisions),
      }))
      .filter((item) => item.match.lockClause.length > 0);
  }, [debouncedPreview, shotLabelMap]);

  const openBibleSyncModal = () => {
    const initial: Record<string, boolean> = {};
    bibleSyncCandidates.forEach((item) => {
      initial[item.scene.id] = item.match.overrideSource === "none";
    });
    setSelectedSyncIds(initial);
    setSyncModalOpen(true);
  };

  const applyBibleSync = () => {
    const chosenIds = Object.keys(selectedSyncIds).filter((id) => selectedSyncIds[id]);
    if (chosenIds.length === 0) {
      setSyncModalOpen(false);
      return;
    }
    const candidateMap = new Map(bibleSyncCandidates.map((c) => [c.scene.id, c.match.lockClause]));
    const updated = scenes.map((sc) => {
      if (!selectedSyncIds[sc.id]) return sc;
      const clause = candidateMap.get(sc.id);
      if (!clause) return sc;
      const basePrompt = (sc.visualPrompt || "")
        .replace(/\s*\[Bible Lock:[\s\S]*?\]/gi, "")
        .trim();
      return {
        ...sc,
        visualPrompt: basePrompt ? `${basePrompt} ${clause}` : clause,
      };
    });
    onChangeScenes(updated);
    setSyncModalOpen(false);
    setProcessStatus({
      phase: "ready",
      message:
        language === "bn"
          ? `সম্পন্ন! ${chosenIds.length}টি শটে নতুন Production Bible ডিটেইলস নন-ডেস্ট্রাক্টিভভাবে সিঙ্ক হয়েছে (Ctrl+Z দিয়ে আনডু করা যাবে)।`
          : `Synced latest Production Bible details into ${chosenIds.length} shot(s) non-destructively (Undo via Ctrl+Z).`,
    });
  };

  // Sync active shot highlight & smooth scroll in right-hand Master Storyboard HTML preview
  useEffect(() => {
    if (!showStoryboardMd || mdViewMode !== "html" || !storyboardPreviewRef.current) return;
    const container = storyboardPreviewRef.current;
    container.querySelectorAll(".storyboard-active-shot").forEach((el) => {
      el.classList.remove("storyboard-active-shot");
    });
    const activeSc = scenes.find((x) => x.id === activeSceneId);
    if (!activeSc) return;
    const targetToken = `${shotLabelMap[activeSc.id]?.label || `Shot ${activeSc.sceneNumber}`}:`;
    const headings = Array.from(container.querySelectorAll("h3"));
    const match = headings.find((h) => (h.textContent || "").includes(targetToken));
    if (match) {
      match.classList.add("storyboard-active-shot");
      const activeCardEl = cardRefs.current[activeSc.id];
      const alignToCard = () => {
        const containerRect = container.getBoundingClientRect();
        const matchRect = match.getBoundingClientRect();
        let desiredOffset = 14;
        if (activeCardEl) {
          const cardRect = activeCardEl.getBoundingClientRect();
          const cardOffset = cardRect.top - containerRect.top;
          if (cardOffset >= 8 && cardOffset <= containerRect.height - 56) {
            desiredOffset = cardOffset;
          } else if (cardOffset > containerRect.height - 56) {
            desiredOffset = Math.max(14, containerRect.height - 96);
          }
        }
        const currentMatchOffset = matchRect.top - containerRect.top;
        const rawTarget = container.scrollTop + currentMatchOffset - desiredOffset;
        const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
        container.scrollTo({
          top: Math.max(0, Math.min(maxScroll, rawTarget)),
          behavior: "smooth",
        });
      };
      const raf = requestAnimationFrame(alignToCard);
      return () => cancelAnimationFrame(raf);
    }
  }, [activeSceneId, scenes, mdViewMode, showStoryboardMd]);

  const toggleSceneGroup = (key: number) => {
    setCollapsedSceneKeys((prev) => {
      const next = { ...prev };
      if (next[key]) {
        delete next[key];
      } else {
        next[key] = true;
      }
      return next;
    });
  };

  const setAllGroupsCollapsed = (collapsed: boolean) => {
    const next: Record<number, boolean> = {};
    groupedScenes.forEach((g) => {
      next[g.key] = collapsed;
    });
    setCollapsedSceneKeys(next);
    if (!collapsed) {
      setCollapsedShotIds({});
    } else {
      const nextShots: Record<string, boolean> = {};
      scenes.forEach((sc) => {
        nextShots[sc.id] = true;
      });
      setCollapsedShotIds(nextShots);
    }
  };


  useEffect(() => {
    if (scenes.length === 0) {
      if (activeSceneId !== null) setActiveSceneId(null);
      return;
    }
    if (!activeSceneId || !scenes.some((s) => s.id === activeSceneId)) {
      setActiveSceneId(scenes[0].id);
    }
  }, [scenes, activeSceneId]);

  const scrollToScene = (id: string) => {
    setTimeout(() => {
      cardRefs.current[id]?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 60);
  };

  const reindexScenes = (list: StoryScene[]): StoryScene[] =>
    list.map((s, idx) => ({ ...s, sceneNumber: idx + 1 }));

  const insertSceneAfter = (targetId: string | null, newScene: StoryScene) => {
    const idx = targetId ? scenes.findIndex((s) => s.id === targetId) : -1;
    const next = [...scenes];
    const insertAt = idx >= 0 ? idx + 1 : next.length;
    next.splice(insertAt, 0, newScene);
    onChangeScenes(reindexScenes(next));
    setActiveSceneId(newScene.id);
    scrollToScene(newScene.id);
  };

  const [mdStatus, setMdStatus] = useState<string | null>(null);
  const { previewScope, setPreviewScope, activeParentSceneNum, previewSceneCount, storyboardMd, storyboardHtml, getFullStoryboardMd } = useStoryboardPreview({ debouncedPreview, scenes, audience, shotDivisions, activeSceneId, showStoryboardMd, mdViewMode });
  const handleDownloadMd = () => {
    const blob = new Blob([getFullStoryboardMd()], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "storyboard.md";
    a.click();
    URL.revokeObjectURL(url);
    setMdStatus("Downloaded storyboard.md");
  };
  const handleSaveMdToDisk = async () => {
    if (!isTauriRuntime() || !activeProjectPath) {
      handleDownloadMd();
      return;
    }
    try {
      const target = `${activeProjectPath.replace(/\/+$/, "")}/02_story_storyboard/storyboard.md`;
      await writeTextFile(target, getFullStoryboardMd());
      setMdStatus(`Saved to ${target}`);
    } catch (e) {
      setMdStatus(e instanceof Error ? e.message : String(e));
    }
  };
  const dict = t(language);
  const llmProviders = sortProvidersFreeFirst(providers.filter((p) => p.category === "llm" && p.enabled));
  const [selectedProviderId, setSelectedProviderId] = useState<string>(
    llmProviders.find((p) => p.tier === "free_local" && p.enabled)?.id || llmProviders.find((p) => p.tier === "free_local")?.id || llmProviders.find((p) => p.enabled)?.id || llmProviders[0]?.id || "lm_studio"
  );
  const [promptInput, setPromptInput] = useState<string>(
    `[SCENE BREAKDOWN COMMAND] Film: "${audience.productName || "Untitled AI Film"}" (${audience.durationSec || 60}s total · ${audience.filmGenre || audience.tone || "cinematic"}). Divide each Scene into 3–4 camera shots (Wide Establishing → Medium Action → Close-Up Reaction) summing exactly to that Scene's duration. Include active Characters (${(audience.characterCards?.map((c) => c.name).filter(Boolean).join(", ")) || audience.charactersSummary || "Lead & Supporting"}), Sets (${(audience.environmentCards?.map((e) => e.name).filter(Boolean).join(", ")) || audience.environment || "Main location"}), and Hero Props (${(audience.propCards?.map((p) => p.name).filter(Boolean).join(", ")) || "Story props"}). Return a clean Shot Table with visual prompts (English), dialogues, and SFX.`
  );
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [availableModels, setAvailableModels] = useState<Record<string, LlmModelOption[]>>({});
  const [modelBusy, setModelBusy] = useState(false);
  const [processStatus, setProcessStatus] = useState<{
    phase: "idle" | "working" | "ready" | "error";
    message: string;
  } | null>(null);

  const activeProvider =
    llmProviders.find((p) => p.id === selectedProviderId) || llmProviders[0];



  const { addSceneAfter, addScene, removeScene, updateScene, addDialogue, updateDialogue, removeDialogue, moveDialogue, syncDivisionsTiming, autoCalcShotDuration, autoCalcSceneDuration, autoCalcAllDurations } = createStoryCrudActions({ activeSceneId, audience, defaultDialogueLang, formatShotLabel, insertSceneAfter, language, onChangeScenes, onChangeShotDivisions, reindexScenes, scenes, setActiveSceneId, setProcessStatus, shotDivisions });
  const { handleQuickAiShotAction } = createQuickShotActions({ activeProvider, audience, defaultDialogueLang, formatShotLabel, language, onChangeScenes, reindexScenes, resolvedStoryLangName, scenes, setActiveSceneId, setAiShotBusyId, setErrorMsg, setProcessStatus, shotDivisions, syncDivisionsTiming, updateScene });
  const { addSceneToGroup, moveSceneByDelta, handleCreateSceneForShot, SAMPLE_CREATIVE_PROMPTS, makeDialogueForLang } = createStoryGroupActions({ activeSceneId, audience, bibleCharacterNames, defaultDialogueLang, insertSceneAfter, language, onChangeScenes, promptInput, reindexScenes, scenes, scrollToScene, setActiveSceneId, setCollapsedSceneKeys });
  const { handleGenerateAllShotsToScenes, handleGenerate, handleGenerateSceneLook } = createBulkGenerateActions({ activeProvider, activeShot, audience, defaultDialogueLang, formatShotLabel, language, makeDialogueForLang, onChangeScenes, onChangeShotDivisions, onLogSpend, parseLlmOutputToScenes, promptInput, scenes, setAiSceneLookBusyKey, setErrorMsg, setLoading, setProcessStatus, shotDivisions, updateSceneLookOverride });

  const exportMarkdownScript = () => {
    const lines = [
      `# ${audience.productName || "Untitled Film"} — Script`,
      `Brand: ${audience.brandName || "N/A"} | Audience: ${audience.targetAudience || "N/A"} | Tone: ${audience.tone}`,
      "",
      ...sortScenesByParentGroup(scenes).flatMap((s) => [
        `## ${formatShotLabel(s)}: ${s.title} (${s.durationSec}s)`,
        `- **Location:** ${s.location}`,
        `- **Camera:** ${s.cameraMove}`,
        `- **Visual Prompt:** ${s.visualPrompt}`,
        "",
        ...s.dialogues.map(
          (d) => `**${d.speaker}** (${d.emotion}): ${d.text}`
        ),
        "",
      ]),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "story-script.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 sm:text-2xl">
            {dict.storyTitle}
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-slate-400">
            {dict.storySubtitle}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportMarkdownScript}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-teal-500/50 hover:text-teal-200"
          >
            <Download className="h-3.5 w-3.5" />
            Export .md
          </button>
          <button
            type="button"
            onClick={addScene}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-teal-400"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Shot
          </button>
        </div>
      </div>

      <StoryStudioLlmBar currency={currency} onUpdateProviderModel={onUpdateProviderModel} SAMPLE_CREATIVE_PROMPTS={SAMPLE_CREATIVE_PROMPTS} activeProvider={activeProvider} activeShot={activeShot} availableModels={availableModels} dict={dict} errorMsg={errorMsg} handleCreateSceneForShot={handleCreateSceneForShot} handleGenerate={handleGenerate} handleGenerateAllShotsToScenes={handleGenerateAllShotsToScenes} language={language} llmProviders={llmProviders} loading={loading} modelBusy={modelBusy} processStatus={processStatus} promptInput={promptInput} scenes={scenes} selectedProviderId={selectedProviderId} selectedShotNumber={selectedShotNumber} setAvailableModels={setAvailableModels} setErrorMsg={setErrorMsg} setModelBusy={setModelBusy} setProcessStatus={setProcessStatus} setPromptInput={setPromptInput} setSelectedProviderId={setSelectedProviderId} setSelectedShotNumber={setSelectedShotNumber} shotDivisions={shotDivisions} />

      {/* Split-Screen: Scenes & Dialogue (LEFT) | Sticky Master Storyboard Live Preview (RIGHT) */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* LEFT: Editable Scenes & Multi-Language Dialogue (Fixed Card matching Master Storyboard) */}
        <div className="xl:col-span-6 xl:sticky xl:top-3 xl:self-start">
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-3">
          <div className="flex flex-nowrap items-center justify-between gap-1.5 overflow-x-auto rounded-xl border border-slate-800/90 bg-slate-950/60 px-2.5 py-1.5">
            <div className="flex flex-nowrap items-center gap-1.5">
              <span
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px] font-bold uppercase tracking-wider text-teal-300"
                title={language === "bn" ? "শট ও ডায়লগ এডিটর" : "Shots & Dialogue Editor"}
              >
                {language === "bn" ? "শট এডিটর" : "Shots"}
                {(aiShotBusyId !== null || aiSceneLookBusyKey !== null || loading || processStatus?.phase === "working") && (
                  <span className="inline-flex items-center gap-0.5 rounded-full border border-amber-400/60 bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold normal-case tracking-normal text-amber-200">
                    <Loader2 className="h-2.5 w-2.5 animate-spin text-amber-300" />
                    {language === "bn" ? "চলছে" : "Busy"}
                  </span>
                )}
              </span>
              {groupedScenes.length > 1 && (
                <div className="inline-flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setAllGroupsCollapsed(false)}
                    title={language === "bn" ? "সব সিন খুলুন" : "Expand All Scenes"}
                    className="whitespace-nowrap rounded-md border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300 hover:border-teal-500/50 hover:text-teal-200"
                  >
                    {language === "bn" ? "খুলুন" : "Expand"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllGroupsCollapsed(true)}
                    title={language === "bn" ? "সব সিন গোটান" : "Collapse All Scenes"}
                    className="whitespace-nowrap rounded-md border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300 hover:border-teal-500/50 hover:text-teal-200"
                  >
                    {language === "bn" ? "গোটান" : "Collapse"}
                  </button>
                  <button
                    type="button"
                    disabled={scenes.length === 0}
                    onClick={autoCalcAllDurations}
                    className="whitespace-nowrap rounded-md border border-cyan-500/45 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                    title={
                      language === "bn"
                        ? "সব শটের ডায়লগ ও ভিজ্যুয়াল দেখে টাইম ক্যালকুলেট করুন এবং Scene Division প্ল্যানে টোটাল সিঙ্ক করুন"
                        : "Calc All Time — Calculate realistic durations for all shots & sync totals back to Scene Division Plan"
                    }
                  >
                    {`⏱ ${formatMmSs(scenes.reduce((s, x) => s + (Number(x.durationSec) || 0), 0))}`}
                  </button>
                  <button
                    type="button"
                    disabled={bibleSyncCandidates.length === 0}
                    onClick={openBibleSyncModal}
                    className="whitespace-nowrap rounded-md border border-amber-500/45 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                    title={
                      language === "bn"
                        ? "Production Bible-এর নতুন ড্রেস/জুয়েলারি/প্রপস/লাইটিং আগের শটে নন-ডেস্ট্রাক্টিভভাবে সিঙ্ক করুন"
                        : "Sync Bible → Shots — Sync updated Production Bible details into matching shots non-destructively"
                    }
                  >
                    {`Bible (${bibleSyncCandidates.length})`}
                  </button>
                </div>
              )}
            </div>
            <div className="flex shrink-0 flex-nowrap items-center gap-1 text-[10.5px]">
              <select
                value={storyLangCode}
                onChange={(e) => handleSelectStoryLang(e.target.value)}
                className="max-w-[130px] truncate rounded-md border border-amber-500/45 bg-slate-950 px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-200 focus:border-amber-400 focus:outline-none"
                title={
                  language === "bn"
                    ? "গল্প/ডায়লগ ভাষা: টাইটেল ও ডায়লগ এই ভাষায় তৈরি হবে; ক্যামেরা/ভিজ্যুয়াল/ইমেজ/ভিডিও প্রম্পট ইংরেজিতেই থাকবে"
                    : "Story / Dialogue Lang: Title & Dialogue generate in this language; Camera, Visual, Image & Video prompts stay 100% English"
                }
              >
                {STORY_LANG_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {storyLangCode === "custom" && (
                <input
                  type="text"
                  value={customStoryLang}
                  onChange={(e) => handleChangeCustomStoryLang(e.target.value)}
                  placeholder={language === "bn" ? "ভাষা..." : "Language..."}
                  className="w-20 rounded-md border border-amber-500/45 bg-slate-950 px-1.5 py-0.5 text-[10.5px] text-amber-100 focus:border-amber-400 focus:outline-none"
                />
              )}
            </div>
          </div>

          <StoryStudioDatalists bibleCharacterNames={bibleCharacterNames} bibleEnvironmentNames={bibleEnvironmentNames} />
          {/* Scene-wise Collapsible Grouping (scrolls smoothly inside fixed card) */}
          <div ref={leftListScrollRef} onScroll={handleLeftListScroll} className="max-h-[calc(100vh-205px)] space-y-3 overflow-y-auto border-t border-slate-700/80 pt-3 pr-1.5">
            {groupedScenes.map((group) => {
              const isCollapsed = Boolean(collapsedSceneKeys[group.key]);
              const hasActiveChild = group.items.some((it) => it.scene.id === activeSceneId);
              return (
                <div
                  key={`scene-grp-${group.key}`}
                  className={`overflow-hidden rounded-2xl border transition ${
                    hasActiveChild
                      ? "border-teal-500/50 bg-slate-900/40"
                      : "border-slate-800 bg-slate-900/30"
                  }`}
                >
                  <StoryStudioSceneGroupHeader addSceneToGroup={addSceneToGroup} aiSceneLookBusyKey={aiSceneLookBusyKey} audience={audience} autoCalcSceneDuration={autoCalcSceneDuration} bibleAttachOptions={bibleAttachOptions} bibleCharacterLookOptions={bibleCharacterLookOptions} collapsedShotIds={collapsedShotIds} copyPrevSceneLastShot={copyPrevSceneLastShot} group={group} handleGenerateSceneLook={handleGenerateSceneLook} hasActiveChild={hasActiveChild} isCollapsed={isCollapsed} language={language} onChangeShotDivisions={onChangeShotDivisions} openSceneLookKey={openSceneLookKey} resetSceneDetailsAndLook={resetSceneDetailsAndLook} scenes={scenes} setGroupShotsCollapsed={setGroupShotsCollapsed} setOpenSceneLookKey={setOpenSceneLookKey} shotDivisions={shotDivisions} toggleSceneGroup={toggleSceneGroup} updateSceneDetails={updateSceneDetails} updateSceneKeywords={updateSceneKeywords} updateSceneLookOverride={updateSceneLookOverride} />
                  <StoryStudioGroupBody activeSceneId={activeSceneId} addDialogue={addDialogue} addSceneAfter={addSceneAfter} aiShotBusyId={aiShotBusyId} audience={audience} autoCalcShotDuration={autoCalcShotDuration} bibleAttachOptions={bibleAttachOptions} bibleCharacterLookOptions={bibleCharacterLookOptions} cardRefs={cardRefs} collapsedShotIds={collapsedShotIds} defaultDialogueLang={defaultDialogueLang} formatShotLabel={formatShotLabel} group={group} handleQuickAiShotAction={handleQuickAiShotAction} isCollapsed={isCollapsed} language={language} moveDialogue={moveDialogue} moveSceneByDelta={moveSceneByDelta} removeDialogue={removeDialogue} removeScene={removeScene} scenes={scenes} setActiveSceneId={setActiveSceneId} shotLabelMap={shotLabelMap} toggleShotCollapsed={toggleShotCollapsed} updateDialogue={updateDialogue} updateScene={updateScene} />
                </div>
              );
            })}
          </div>
          </div>
        </div>

      <StoryStudioRightPreview activeParentSceneNum={activeParentSceneNum} activeProjectPath={activeProjectPath} getFullStoryboardMd={getFullStoryboardMd} handleRightBoardScroll={handleRightBoardScroll} handleSaveMdToDisk={handleSaveMdToDisk} language={language} mdStatus={mdStatus} mdViewMode={mdViewMode} previewSceneCount={previewSceneCount} previewScope={previewScope} rightHtmlScrollRef={rightHtmlScrollRef} rightMdScrollRef={rightMdScrollRef} scenes={scenes} setMdStatus={setMdStatus} setMdViewMode={setMdViewMode} setPreviewScope={setPreviewScope} setShowStoryboardMd={setShowStoryboardMd} showStoryboardMd={showStoryboardMd} storyboardHtml={storyboardHtml} storyboardMd={storyboardMd} storyboardPreviewRef={storyboardPreviewRef} />
        </div>
      <StoryStudioFloatingLoader loading={loading} modelBusy={modelBusy} aiShotBusyId={aiShotBusyId} aiSceneLookBusyKey={aiSceneLookBusyKey} processStatus={processStatus} language={language} />

      <StoryStudioSyncModal applyBibleSync={applyBibleSync} bibleSyncCandidates={bibleSyncCandidates} language={language} selectedSyncIds={selectedSyncIds} setSelectedSyncIds={setSelectedSyncIds} setSyncModalOpen={setSyncModalOpen} syncModalOpen={syncModalOpen} />

    </div>
  );
};
