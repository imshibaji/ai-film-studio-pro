import { FolderKanban, Users, BookOpen, Megaphone, Film, PlugZap, Wallet } from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { fetchLiveUsdToInrRate, FxRateInfo, getCachedFxRateInfo } from "./utils/currency";
import { Header } from "./components/Header";
import { UpdateModal } from "./components/UpdateModal";
import { FfmpegStatusModal } from "./components/FfmpegStatusModal";
import { ActiveModelBanner } from "./components/ActiveModelBanner";
import {
  checkFfmpegStatus,
  FfmpegStatus,
  isTauriRuntime,
  readTextFile,
  loadGlobalApiProviders,
  saveGlobalApiProviders,
} from "./utils/tauri";
import { checkGitHubForUpdates, UpdateCheckResult } from "./utils/updater";
import { Sidebar } from "./components/Sidebar";
import { AudienceFlowView } from "./components/AudienceFlowView";
import { confirmOverwrite } from "./utils/contentGuard";
import {
  AppHistorySnapshot,
  MAX_UNDO_HISTORY,
  TYPING_COALESCE_MS,
  cloneHistorySnapshot,
  getSnapshotFingerprint,
  isStructuralChange,
  shouldSkipGlobalUndoKey,
} from "./utils/undoHistory";
import { StoryStudioView } from "./components/StoryStudioView";
import { ImageGenStudio } from "./components/ImageGenStudio";
import { BookPublishers } from "./components/BookPublishers";
import { VideoEditorView } from "./components/VideoEditorView";
import { AudioStudioView } from "./components/AudioStudioView";
import { VideoStudioView } from "./components/VideoStudioView";
import { ApiHubView } from "./components/ApiHubView";
import { CostTrackerView } from "./components/CostTrackerView";
import { SettingsView } from "./components/SettingsView";
import { ProjectManagerModal, RecentProjectRef } from "./components/ProjectManagerModal";
import { ProjectWorkspaceView } from "./components/ProjectWorkspaceView";
import { DebugTerminalPanel, DebugLogEntry } from "./components/DebugTerminalPanel";
import {
  AdAsset,
  ApiProviderConfig,
  AudienceProfile,
  CartoonScene,
  ComicPanel,
  Currency,
  Language,
  SpendEntry,
  ShotDivision,
  StoryScene,
  StudioTab,
  ThemeMode,
  TimelineClip,
} from "./types/studio";
import {
  DEFAULT_API_PROVIDERS,
  DEFAULT_SPEND_LEDGER,
  loadFromStorage,
  mergeProviderLists,
  mergeProvidersWithDefaults,
  saveToStorage,
  STORAGE_KEYS,
} from "./utils/storage";
import { syncCoreProjectToDisk } from "./utils/diskSync";
import {
  ProjectVersionMeta,
  createVersionSnapshot,
  getHistoryRetentionLimit,
  loadVersionSnapshot,
  saveHistoryRetentionLimit,
} from "./utils/versionHistory";

const DEFAULT_AUDIENCE: AudienceProfile = {
  brandName: "Studio Nova",
  productName: "Launch Film & Social Ad Pack",
  targetAudience: "Startup founders, creators & SMB owners",
  ageGroup: "25-34",
  region: "India (Kolkata), US, UK, UAE",
  campaignGoal:
    "Deliver a crisp 30-second bilingual promo film and comic explainer using local-first AI tools.",
  tone: "Cinematic & Bold",
  ctaText: "Book a Free Demo",
  format: "youtube_16_9",
  durationSec: 30,
  completedSteps: [1],
};

const DEFAULT_SCENES: StoryScene[] = [
  {
    id: "sc-1",
    sceneNumber: 1,
    title: "The Hook — Late Night Editing Bottleneck",
    location: "Dimly lit creator desk, teal monitor glow",
    visualPrompt:
      "Close-up of exhausted editor facing slow render bar, shallow depth of field, cinematic teal/amber contrast",
    cameraMove: "Slow Dolly In",
    durationSec: 6,
    dialogues: [
      {
        id: "dl-1",
        speaker: "Narrator",
        emotion: "Empathetic",
        text: "Still spending all night stitching scripts, ads, and timelines by hand?",
      },
    ],
  },
  {
    id: "sc-2",
    sceneNumber: 2,
    title: "The Reveal — AI Film Studio Pro",
    location: "Bright futuristic studio workspace",
    visualPrompt:
      "Sleek desktop dashboard glowing softly, multi-track timeline snapping smoothly into place, ultra sharp",
    cameraMove: "Orbit Pan Right",
    durationSec: 8,
    dialogues: [
      {
        id: "dl-2",
        speaker: "Narrator",
        emotion: "Energetic",
        text: "Write with local LLMs, design ads, print comics, and render with native FFmpeg—all in one studio.",
      },
    ],
  },
];

const DEFAULT_CARTOON_SCENES: CartoonScene[] = [
  {
    id: "cs-1",
    title: "Mascot Intro Wave",
    style: "2D Cel-Shaded Anime",
    durationSec: 5,
    voiceActor: "XTTS-v2 (Friendly Bilingual)",
    dialogue: "Hey creators! Ready to turn one idea into a film and comic?",
    motionPrompt: "Vibrant mascot waves energetically at camera with floating teal UI holograms",
  },
];

const DEFAULT_COMIC_PANELS: ComicPanel[] = [
  {
    id: "cp-1",
    panelNumber: 1,
    title: "The Big Idea",
    scenePrompt: "Young indie filmmaker sketching storyboard at night desk with glowing teal lamp",
    characterAction: "Holding stylus with sudden spark of inspiration",
    bgGradient: "from-slate-800 via-teal-950 to-slate-900",
    bubbles: [
      {
        id: "bb-1",
        text: "What if one app handled script, ads, comics & FFmpeg?",
        style: "thought",
        x: 8,
        y: 12,
      },
    ],
  },
  {
    id: "cp-2",
    panelNumber: 2,
    title: "Local First Power",
    scenePrompt: "Desktop screen launching AI Film Studio Pro with LM Studio and Ollama active",
    characterAction: "Clicking Generate with a confident grin",
    bgGradient: "from-indigo-950 via-slate-900 to-cyan-950",
    bubbles: [
      {
        id: "bb-2",
        text: "ZERO API FEES ON LOCAL GPU!",
        style: "shout",
        x: 12,
        y: 16,
      },
    ],
  },
];

const DEFAULT_TIMELINE_CLIPS: TimelineClip[] = [];

export default function App() {
  const VALID_TABS: StudioTab[] = [
    "projects", "audience", "story", "ad", "audio",
    "video", "cartoon", "editor", "api", "cost", "settings",
  ];
  const [activeTab, setActiveTab] = useState<StudioTab>(() => {
    try {
      const saved = localStorage.getItem("afas_last_active_tab_v1") as StudioTab | null;
      return saved && VALID_TABS.includes(saved) ? saved : "audience";
    } catch {
      return "audience";
    }
  });
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const scrollSaveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem("afas_last_active_tab_v1", activeTab);
    } catch {
      // ignore storage quota errors
    }
  }, [activeTab]);

  useEffect(() => {
    const el = mainScrollRef.current;
    if (!el || activeTab === "projects") return;
    try {
      const raw = localStorage.getItem("afas_last_scroll_v1");
      const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
      const targetTop = Number(map[activeTab]) || 0;
      if (targetTop > 0) {
        const raf = requestAnimationFrame(() => {
          el.scrollTop = targetTop;
        });
        const t = window.setTimeout(() => {
          if (mainScrollRef.current) mainScrollRef.current.scrollTop = targetTop;
        }, 120);
        return () => {
          cancelAnimationFrame(raf);
          window.clearTimeout(t);
        };
      }
    } catch {
      // ignore
    }
  }, [activeTab]);

  const handleMainScroll = () => {
    const el = mainScrollRef.current;
    if (!el || activeTab === "projects") return;
    if (scrollSaveTimerRef.current) window.clearTimeout(scrollSaveTimerRef.current);
    const currentTab = activeTab;
    const top = el.scrollTop;
    scrollSaveTimerRef.current = window.setTimeout(() => {
      try {
        const raw = localStorage.getItem("afas_last_scroll_v1");
        const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
        map[currentTab] = Math.round(top);
        localStorage.setItem("afas_last_scroll_v1", JSON.stringify(map));
      } catch {
        // ignore
      }
    }, 180);
  };
  const [autoSaveEnabled, setAutoSaveEnabled] = useState<boolean>(() =>
    loadFromStorage<boolean>("ai_film_studio_autosave_enabled_v1", true)
  );
  const [autoSaveDelayMs, setAutoSaveDelayMs] = useState<number>(() =>
    loadFromStorage<number>("ai_film_studio_autosave_delay_v1", 400)
  );
  useEffect(() => saveToStorage("ai_film_studio_autosave_enabled_v1", autoSaveEnabled), [autoSaveEnabled]);
  useEffect(() => saveToStorage("ai_film_studio_autosave_delay_v1", autoSaveDelayMs), [autoSaveDelayMs]);
  const [savedFlash, setSavedFlash] = useState(false);
  const [historyRetentionLimit, setHistoryRetentionLimit] = useState<number>(() =>
    getHistoryRetentionLimit()
  );
  const handleChangeHistoryRetentionLimit = (limit: number) => {
    setHistoryRetentionLimit(limit);
    saveHistoryRetentionLimit(limit);
  };
  const [projectModalOpen, setProjectModalOpen] = useState<boolean>(false);
  const [terminalOpen, setTerminalOpen] = useState<boolean>(false);
  const [updateModalOpen, setUpdateModalOpen] = useState<boolean>(false);
  const [ffmpegModalOpen, setFfmpegModalOpen] = useState<boolean>(false);
  const [ffmpegStatus, setFfmpegStatus] = useState<FfmpegStatus | null>(null);
  const [ffmpegChecking, setFfmpegChecking] = useState<boolean>(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);

  useEffect(() => {
    // Non-blocking background check against GitHub Releases
    checkGitHubForUpdates()
      .then((res) => {
        setUpdateResult(res);
        if (res.hasUpdate) {
          addDebugLog("info", "Updater", `New release available on GitHub: v${res.latestVersion}`);
        }
      })
      .catch(() => {
        // Silent when offline or no release published yet
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [debugLogs, setDebugLogs] = useState<DebugLogEntry[]>([
    {
      id: "log-init",
      time: new Date().toLocaleTimeString(),
      level: "info",
      source: "Studio",
      message: "AI Film Studio Pro v1.0.162 initialized (27 API providers + multi-model loader + live pricing).",
    },
  ]);

  const addDebugLog = (
    level: DebugLogEntry["level"],
    source: string,
    message: string
  ) => {
    setDebugLogs((prev) => [
      {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        time: new Date().toLocaleTimeString(),
        level,
        source,
        message,
      },
      ...prev.slice(0, 199),
    ]);
  };
  const [activeProjectName, setActiveProjectName] = useState<string>(() =>
    loadFromStorage<string>(STORAGE_KEYS.activeProjectName, "Default Studio Project")
  );
  const [activeProjectPath, setActiveProjectPath] = useState<string | null>(() =>
    loadFromStorage<string | null>(STORAGE_KEYS.activeProjectPath, null)
  );
  const [recentProjects, setRecentProjects] = useState<RecentProjectRef[]>(() =>
    loadFromStorage<RecentProjectRef[]>(STORAGE_KEYS.recentProjects, [])
  );

  const [theme, setTheme] = useState<ThemeMode>(() =>
    loadFromStorage<ThemeMode>(STORAGE_KEYS.theme, "system")
  );
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    loadFromStorage<boolean>(STORAGE_KEYS.sidebarOpen, true)
  );
  const [language, setLanguage] = useState<Language>(() =>
    loadFromStorage<Language>(STORAGE_KEYS.language, "en")
  );
  const [fxInfo, setFxInfo] = useState<FxRateInfo>(() => getCachedFxRateInfo());
  const [fxLoading, setFxLoading] = useState<boolean>(false);

  const handleRefreshFx = async () => {
    setFxLoading(true);
    try {
      const latest = await fetchLiveUsdToInrRate();
      setFxInfo(latest);
      addDebugLog("success", "FX", `Live rate updated: 1 USD = ₹${latest.rate.toFixed(2)} (${latest.provider})`);
    } catch (err) {
      addDebugLog("warn", "FX", `Live FX fetch failed (using ₹${fxInfo.rate.toFixed(2)}): ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setFxLoading(false);
    }
  };

  useEffect(() => {
    handleRefreshFx();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [currency, setCurrency] = useState<Currency>(() =>
    loadFromStorage<Currency>(STORAGE_KEYS.currency, "USD")
  );
  const [audience, setAudience] = useState<AudienceProfile>(() =>
    loadFromStorage<AudienceProfile>(STORAGE_KEYS.audience, DEFAULT_AUDIENCE)
  );
  const [shotDivisions, setShotDivisions] = useState<ShotDivision[]>(() =>
    loadFromStorage<ShotDivision[]>("ai_film_studio_shot_divisions_v1", [])
  );
  const [scenes, setScenes] = useState<StoryScene[]>(() =>
    loadFromStorage<StoryScene[]>(STORAGE_KEYS.storyScenes, DEFAULT_SCENES)
  );
  const [adAssets, setAdAssets] = useState<AdAsset[]>(() =>
    loadFromStorage<AdAsset[]>(STORAGE_KEYS.adAssets, [])
  );
  const [cartoonScenes, setCartoonScenes] = useState<CartoonScene[]>(() =>
    loadFromStorage<CartoonScene[]>(
      STORAGE_KEYS.cartoonScenes,
      DEFAULT_CARTOON_SCENES
    )
  );
  const [comicPanels, setComicPanels] = useState<ComicPanel[]>(() =>
    loadFromStorage<ComicPanel[]>(STORAGE_KEYS.comicPanels, DEFAULT_COMIC_PANELS)
  );
  const [timelineClips, setTimelineClips] = useState<TimelineClip[]>(() =>
    loadFromStorage<TimelineClip[]>(
      STORAGE_KEYS.timelineClips,
      DEFAULT_TIMELINE_CLIPS
    )
  );
  const [providers, setProviders] = useState<ApiProviderConfig[]>(() =>
    mergeProvidersWithDefaults(
      loadFromStorage<ApiProviderConfig[]>(
        STORAGE_KEYS.apiProviders,
        DEFAULT_API_PROVIDERS
      )
    )
  );
  const [spendLedger, setSpendLedger] = useState<SpendEntry[]>(() =>
    loadFromStorage<SpendEntry[]>(STORAGE_KEYS.spendLedger, DEFAULT_SPEND_LEDGER)
  );

  // Global App-Wide Undo / Redo History (Ctrl+Z / Cmd+Z, Ctrl+Y / Ctrl+Shift+Z)
  const [undoCount, setUndoCount] = useState<number>(0);
  const [redoCount, setRedoCount] = useState<number>(0);
  const [undoToast, setUndoToast] = useState<{ kind: "undo" | "redo"; text: string } | null>(null);
  const undoToastTimerRef = useRef<number | null>(null);
  const pastHistoryRef = useRef<AppHistorySnapshot[]>([]);
  const futureHistoryRef = useRef<AppHistorySnapshot[]>([]);
  const committedSnapshotRef = useRef<AppHistorySnapshot | null>(null);
  const committedFingerprintRef = useRef<string>("");
  const pendingBeforeEditRef = useRef<AppHistorySnapshot | null>(null);
  const pendingTimerRef = useRef<number | null>(null);
  const isApplyingHistoryRef = useRef<boolean>(false);
  const resetHistoryFlagRef = useRef<boolean>(false);

  const showUndoToast = (kind: "undo" | "redo", text: string) => {
    setUndoToast({ kind, text });
    if (undoToastTimerRef.current) {
      window.clearTimeout(undoToastTimerRef.current);
    }
    undoToastTimerRef.current = window.setTimeout(() => {
      setUndoToast(null);
      undoToastTimerRef.current = null;
    }, 2000);
  };

  const syncHistoryCounts = () => {
    setUndoCount(pastHistoryRef.current.length + (pendingBeforeEditRef.current ? 1 : 0));
    setRedoCount(futureHistoryRef.current.length);
  };

  const currentSnapshotObj = (): AppHistorySnapshot => ({
    audience,
    shotDivisions,
    scenes,
    adAssets,
    cartoonScenes,
    comicPanels,
    timelineClips,
    spendLedger,
  });

  const applyHistorySnapshot = (snap: AppHistorySnapshot) => {
    isApplyingHistoryRef.current = true;
    const cloned = cloneHistorySnapshot(snap);
    setAudience(cloned.audience);
    setShotDivisions(cloned.shotDivisions);
    setScenes(cloned.scenes);
    setAdAssets(cloned.adAssets);
    setCartoonScenes(cloned.cartoonScenes);
    setComicPanels(cloned.comicPanels);
    setTimelineClips(cloned.timelineClips);
    setSpendLedger(cloned.spendLedger);
    committedSnapshotRef.current = cloned;
    committedFingerprintRef.current = getSnapshotFingerprint(cloned);
  };

  // Track edits & deletions across the entire app automatically
  useEffect(() => {
    const snap = currentSnapshotObj();
    const fp = getSnapshotFingerprint(snap);

    if (resetHistoryFlagRef.current) {
      resetHistoryFlagRef.current = false;
      if (pendingTimerRef.current) {
        window.clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
      pendingBeforeEditRef.current = null;
      pastHistoryRef.current = [];
      futureHistoryRef.current = [];
      committedSnapshotRef.current = cloneHistorySnapshot(snap);
      committedFingerprintRef.current = fp;
      syncHistoryCounts();
      return;
    }

    if (isApplyingHistoryRef.current) {
      isApplyingHistoryRef.current = false;
      committedSnapshotRef.current = cloneHistorySnapshot(snap);
      committedFingerprintRef.current = fp;
      syncHistoryCounts();
      return;
    }

    if (!committedSnapshotRef.current) {
      committedSnapshotRef.current = cloneHistorySnapshot(snap);
      committedFingerprintRef.current = fp;
      return;
    }

    if (fp === committedFingerprintRef.current) {
      return;
    }

    const prevCommitted = committedSnapshotRef.current;

    if (isStructuralChange(prevCommitted, snap)) {
      if (pendingTimerRef.current) {
        window.clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
      const baseline = pendingBeforeEditRef.current ?? prevCommitted;
      pendingBeforeEditRef.current = null;
      pastHistoryRef.current = [
        ...pastHistoryRef.current.slice(-(MAX_UNDO_HISTORY - 1)),
        cloneHistorySnapshot(baseline),
      ];
      futureHistoryRef.current = [];
      committedSnapshotRef.current = cloneHistorySnapshot(snap);
      committedFingerprintRef.current = fp;
      syncHistoryCounts();
      return;
    }

    // Coalesce rapid typing edits into a single Undo step
    if (!pendingBeforeEditRef.current) {
      pendingBeforeEditRef.current = cloneHistorySnapshot(prevCommitted);
    }
    committedSnapshotRef.current = cloneHistorySnapshot(snap);
    committedFingerprintRef.current = fp;
    syncHistoryCounts();

    if (pendingTimerRef.current) {
      window.clearTimeout(pendingTimerRef.current);
    }
    pendingTimerRef.current = window.setTimeout(() => {
      if (pendingBeforeEditRef.current) {
        pastHistoryRef.current = [
          ...pastHistoryRef.current.slice(-(MAX_UNDO_HISTORY - 1)),
          pendingBeforeEditRef.current,
        ];
        pendingBeforeEditRef.current = null;
        futureHistoryRef.current = [];
        syncHistoryCounts();
      }
      pendingTimerRef.current = null;
    }, TYPING_COALESCE_MS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    audience,
    shotDivisions,
    scenes,
    adAssets,
    cartoonScenes,
    comicPanels,
    timelineClips,
    spendLedger,
  ]);

  const handleGlobalUndo = () => {
    if (pendingTimerRef.current) {
      window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    // If there's an un-flushed typing burst, undo straight back to before that burst
    if (pendingBeforeEditRef.current) {
      const current = cloneHistorySnapshot(currentSnapshotObj());
      const previous = pendingBeforeEditRef.current;
      pendingBeforeEditRef.current = null;
      futureHistoryRef.current = [
        ...futureHistoryRef.current.slice(-(MAX_UNDO_HISTORY - 1)),
        current,
      ];
      applyHistorySnapshot(previous);
      syncHistoryCounts();
      showUndoToast(
        "undo",
        language === "bn" ? "আনডু করা হয়েছে (আগের অবস্থায় ফিরেছে)" : "Undone — restored previous state"
      );
      addDebugLog("info", "Undo", "Reverted recent edit to previous state.");
      return;
    }

    if (pastHistoryRef.current.length === 0) return;
    const current = cloneHistorySnapshot(currentSnapshotObj());
    const previous = pastHistoryRef.current[pastHistoryRef.current.length - 1];
    pastHistoryRef.current = pastHistoryRef.current.slice(0, -1);
    futureHistoryRef.current = [
      ...futureHistoryRef.current.slice(-(MAX_UNDO_HISTORY - 1)),
      current,
    ];
    applyHistorySnapshot(previous);
    syncHistoryCounts();
    showUndoToast(
      "undo",
      language === "bn" ? "আনডু করা হয়েছে (আগের অবস্থায় ফিরেছে)" : "Undone — restored previous state"
    );
    addDebugLog("info", "Undo", `Reverted 1 step (${pastHistoryRef.current.length} left).`);
  };

  const handleGlobalRedo = () => {
    if (pendingTimerRef.current) {
      window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    if (pendingBeforeEditRef.current) {
      pastHistoryRef.current = [
        ...pastHistoryRef.current.slice(-(MAX_UNDO_HISTORY - 1)),
        pendingBeforeEditRef.current,
      ];
      pendingBeforeEditRef.current = null;
    }
    if (futureHistoryRef.current.length === 0) return;
    const current = cloneHistorySnapshot(currentSnapshotObj());
    const nextSnap = futureHistoryRef.current[futureHistoryRef.current.length - 1];
    futureHistoryRef.current = futureHistoryRef.current.slice(0, -1);
    pastHistoryRef.current = [
      ...pastHistoryRef.current.slice(-(MAX_UNDO_HISTORY - 1)),
      current,
    ];
    applyHistorySnapshot(nextSnap);
    syncHistoryCounts();
    showUndoToast(
      "redo",
      language === "bn" ? "রিডু করা হয়েছে (পরের অবস্থায় ফিরেছে)" : "Redone — reapplied change"
    );
    addDebugLog("info", "Redo", `Reapplied 1 step (${futureHistoryRef.current.length} left).`);
  };

  // Apply Auto (System OS) / Day / Night theme class on <html> with live OS change listener
  useEffect(() => {
    const root = document.documentElement;
    const mq =
      typeof window !== "undefined" && window.matchMedia
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;

    const applyResolved = () => {
      const resolved =
        theme === "system" ? (mq?.matches ? "dark" : "light") : theme;
      root.classList.remove("dark", "light");
      root.classList.add(resolved);
    };

    applyResolved();
    saveToStorage(STORAGE_KEYS.theme, theme);

    if (theme === "system" && mq) {
      const listener = () => applyResolved();
      if (typeof mq.addEventListener === "function") {
        mq.addEventListener("change", listener);
        return () => mq.removeEventListener("change", listener);
      }
      mq.addListener(listener);
      return () => mq.removeListener(listener);
    }
    return undefined;
  }, [theme]);

  useEffect(
    () => saveToStorage(STORAGE_KEYS.sidebarOpen, sidebarOpen),
    [sidebarOpen]
  );

  useEffect(
    () => saveToStorage(STORAGE_KEYS.activeProjectName, activeProjectName),
    [activeProjectName]
  );
  useEffect(
    () => saveToStorage(STORAGE_KEYS.activeProjectPath, activeProjectPath),
    [activeProjectPath]
  );
  useEffect(
    () => saveToStorage(STORAGE_KEYS.recentProjects, recentProjects),
    [recentProjects]
  );

  // Persist to localStorage automatically
  useEffect(() => saveToStorage(STORAGE_KEYS.language, language), [language]);
  useEffect(() => saveToStorage(STORAGE_KEYS.currency, currency), [currency]);
  useEffect(() => saveToStorage(STORAGE_KEYS.audience, audience), [audience]);
  useEffect(() => saveToStorage("ai_film_studio_shot_divisions_v1", shotDivisions), [shotDivisions]);
  useEffect(() => saveToStorage(STORAGE_KEYS.storyScenes, scenes), [scenes]);
  useEffect(() => saveToStorage(STORAGE_KEYS.adAssets, adAssets), [adAssets]);
  useEffect(
    () => saveToStorage(STORAGE_KEYS.cartoonScenes, cartoonScenes),
    [cartoonScenes]
  );
  useEffect(
    () => saveToStorage(STORAGE_KEYS.comicPanels, comicPanels),
    [comicPanels]
  );
  useEffect(
    () =>
      saveToStorage(
        STORAGE_KEYS.timelineClips,
        timelineClips.map(({ mediaUrl: _omit, ...rest }) => rest)
      ),
    [timelineClips]
  );
  const globalApiHydratedRef = useRef(false);

  // Hydrate API providers & keys from OS-level persistent file (~/.ai-film-studio-pro/api_providers.json)
  useEffect(() => {
    if (!isTauriRuntime()) {
      globalApiHydratedRef.current = true;
      return;
    }
    let cancelled = false;
    loadGlobalApiProviders()
      .then((raw) => {
        if (cancelled) return;
        if (raw && raw.trim()) {
          try {
            const parsed = JSON.parse(raw) as ApiProviderConfig[];
            if (Array.isArray(parsed) && parsed.length > 0) {
              setProviders((current) => {
                const merged = mergeProviderLists(parsed, current);
                saveToStorage(STORAGE_KEYS.apiProviders, merged);
                return merged;
              });
            }
          } catch {
            // Keep localStorage providers if backup JSON is malformed
          }
        } else {
          // First run after upgrade: back up existing localStorage providers to OS disk file
          const existing = loadFromStorage<ApiProviderConfig[]>(STORAGE_KEYS.apiProviders, []);
          if (Array.isArray(existing) && existing.length > 0) {
            saveGlobalApiProviders(JSON.stringify(mergeProvidersWithDefaults(existing), null, 2)).catch(() => {});
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) globalApiHydratedRef.current = true;
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist API providers to BOTH localStorage and OS-level global disk file (~/.ai-film-studio-pro/api_providers.json)
  useEffect(() => {
    saveToStorage(STORAGE_KEYS.apiProviders, providers);
    if (!isTauriRuntime() || !globalApiHydratedRef.current) return;
    const t = setTimeout(() => {
      saveGlobalApiProviders(JSON.stringify(providers, null, 2)).catch((err) => {
        addDebugLog(
          "warn",
          "ApiPersist",
          `Could not back up global API config: ${err instanceof Error ? err.message : String(err)}`
        );
      });
    }, 250);
    return () => clearTimeout(t);
  }, [providers]);
  useEffect(
    () => saveToStorage(STORAGE_KEYS.spendLedger, spendLedger),
    [spendLedger]
  );

  const buildVersionPayload = () => ({
    audience,
    shotDivisions,
    scenes,
    adAssets,
    cartoonScenes,
    comicPanels,
    timelineClips: timelineClips.map(({ mediaUrl: _omit, ...rest }) => rest),
    spendLedger,
  });

  const handleSaveVersionSnapshot = async (
    label: string,
    kind: "manual" | "auto" = "manual"
  ): Promise<ProjectVersionMeta | null> => {
    try {
      const meta = await createVersionSnapshot({
        projectPath: activeProjectPath,
        projectName: activeProjectName,
        label,
        kind,
        data: buildVersionPayload(),
        maxSnapshots: historyRetentionLimit,
      });
      addDebugLog("success", "History", `Saved ${kind} snapshot: ${meta.label} (${meta.id})`);
      return meta;
    } catch (err) {
      addDebugLog(
        "error",
        "History",
        `Failed saving snapshot: ${err instanceof Error ? err.message : String(err)}`
      );
      return null;
    }
  };

  const handleRestoreVersionSnapshot = async (
    id: string,
    label: string
  ): Promise<boolean> => {
    try {
      // Auto-save safety undo snapshot before restoring
      await handleSaveVersionSnapshot(`Before Restore (${label})`, "auto");
      const snap = await loadVersionSnapshot(id, activeProjectPath);
      if (!snap || !snap.data) return false;
      const d = snap.data;
      if (d.audience) setAudience(d.audience as AudienceProfile);
      if (Array.isArray(d.shotDivisions)) setShotDivisions(d.shotDivisions as ShotDivision[]);
      if (Array.isArray(d.scenes)) setScenes(d.scenes as StoryScene[]);
      if (Array.isArray(d.adAssets)) setAdAssets(d.adAssets as AdAsset[]);
      if (Array.isArray(d.cartoonScenes)) setCartoonScenes(d.cartoonScenes as CartoonScene[]);
      if (Array.isArray(d.comicPanels)) setComicPanels(d.comicPanels as ComicPanel[]);
      if (Array.isArray(d.timelineClips)) setTimelineClips(d.timelineClips as TimelineClip[]);
      if (Array.isArray(d.spendLedger)) setSpendLedger(d.spendLedger as SpendEntry[]);
      addDebugLog("success", "History", `Restored snapshot: ${snap.label}`);
      return true;
    } catch (err) {
      addDebugLog(
        "error",
        "History",
        `Failed restoring snapshot: ${err instanceof Error ? err.message : String(err)}`
      );
      return false;
    }
  };

  const triggerManualSaveAll = () => {
    saveToStorage(STORAGE_KEYS.audience, audience);
    saveToStorage(STORAGE_KEYS.storyScenes, scenes);
    saveToStorage(STORAGE_KEYS.adAssets, adAssets);
    saveToStorage(STORAGE_KEYS.cartoonScenes, cartoonScenes);
    saveToStorage(STORAGE_KEYS.comicPanels, comicPanels);
    saveToStorage(STORAGE_KEYS.spendLedger, spendLedger);
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 2200);
    if (!activeProjectPath) {
      addDebugLog("success", "Save", "Saved all project data to local storage");
      return;
    }
    syncCoreProjectToDisk(
      {
        projectName: activeProjectName,
        projectPath: activeProjectPath,
        audience,
        shotDivisions,
        scenes,
        adAssets,
        cartoonScenes,
        comicPanels,
        timelineClips: timelineClips.map(({ mediaUrl: _omit, ...rest }) => rest),
        spendLedger,
        apiProviders: providers,
      },
      (relPath, err) => {
        addDebugLog(
          "error",
          "DiskSync",
          `Failed writing ${relPath}: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    );
    if (isTauriRuntime()) {
      saveGlobalApiProviders(JSON.stringify(providers, null, 2)).catch(() => {});
    }
    addDebugLog("success", "DiskSync", `Saved all project files & global API config`);
  };

  // Global shortcuts across every screen: Ctrl/Cmd+S (Save), Ctrl/Cmd+Z (Undo), Ctrl/Cmd+Y & Ctrl/Cmd+Shift+Z (Redo)
  const manualSaveRef = React.useRef<() => void>(() => {});
  manualSaveRef.current = triggerManualSaveAll;
  const globalUndoRef = React.useRef<() => void>(() => {});
  globalUndoRef.current = handleGlobalUndo;
  const globalRedoRef = React.useRef<() => void>(() => {});
  globalRedoRef.current = handleGlobalRedo;
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const key = e.key.toLowerCase();

      if (key === "s") {
        e.preventDefault();
        manualSaveRef.current();
        return;
      }

      if (key === "z") {
        if (shouldSkipGlobalUndoKey(e.target)) return;
        e.preventDefault();
        if (e.shiftKey) {
          globalRedoRef.current();
        } else {
          globalUndoRef.current();
        }
        return;
      }

      if (key === "y") {
        if (shouldSkipGlobalUndoKey(e.target)) return;
        e.preventDefault();
        globalRedoRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Auto-sync all project data directly to the active hard-disk folder structure
  useEffect(() => {
    if (!activeProjectPath || !autoSaveEnabled) return;
    syncCoreProjectToDisk(
      {
        projectName: activeProjectName,
        projectPath: activeProjectPath,
        audience,
        shotDivisions,
        scenes,
        adAssets,
        cartoonScenes,
        comicPanels,
        timelineClips: timelineClips.map(({ mediaUrl: _omit, ...rest }) => rest),
        spendLedger,
        apiProviders: providers,
      },
      (relPath, err) => {
        addDebugLog(
          "error",
          "DiskSync",
          `Failed writing ${relPath}: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    );
  }, [
    activeProjectName,
    activeProjectPath,
    audience,
    shotDivisions,
    scenes,
    adAssets,
    cartoonScenes,
    comicPanels,
    timelineClips,
    spendLedger,
    providers,
    autoSaveEnabled,
    autoSaveDelayMs,
  ]);

  const localActiveCount = useMemo(
    () => providers.filter((p) => p.tier === "free_local" && p.enabled).length,
    [providers]
  );
  const paidActiveCount = useMemo(
    () => providers.filter((p) => p.tier !== "free_local" && p.enabled).length,
    [providers]
  );

  const estimatedRunCostUsd = useMemo(() => {
    const unitDefaults: Record<string, number> = {
      llm: 10,
      image: 15,
      video: 6,
      dubbing: 2,
      voice: 2,
      music: 1,
      infra: 2,
    };
    return providers
      .filter((p) => p.enabled)
      .reduce(
        (sum, p) => sum + (unitDefaults[p.category] || 1) * p.costPerUnitUsd,
        0
      );
  }, [providers]);

  const actualSpendUsd = useMemo(
    () => spendLedger.reduce((sum, entry) => sum + entry.amountUsd, 0),
    [spendLedger]
  );

  const handleLogSpend = (
    providerId: string,
    description: string,
    units: number
  ) => {
    const provider = providers.find((p) => p.id === providerId);
    if (!provider || provider.costPerUnitUsd <= 0) return;
    const entry: SpendEntry = {
      id: `sp-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      providerId: provider.id,
      providerName: provider.name,
      description,
      requests: 1,
      runtimeMinutes: 0,
      units,
      amountUsd: Number((units * provider.costPerUnitUsd).toFixed(4)),
    };
    setSpendLedger((prev) => [entry, ...prev]);
  };

  const getProjectManifestJson = (): string => {
    return JSON.stringify(
      {
        schemaVersion: "1.2.0",
        projectName: activeProjectName,
        projectPath: activeProjectPath,
        updatedAt: new Date().toISOString(),
        audience,
        shotDivisions,
        scenes,
        adAssets,
        cartoonScenes,
        comicPanels,
        timelineClips: timelineClips.map(({ mediaUrl: _omit, ...rest }) => rest),
        spendLedger,
      },
      null,
      2
    );
  };

  const handleProjectActivated = (
    name: string,
    path: string | null,
    loadedManifestJson?: string
  ) => {
    setActiveProjectName(name);
    setActiveProjectPath(path);
    if (path) {
      const entry: RecentProjectRef = {
        name,
        path,
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      setRecentProjects((prev) => [entry, ...prev.filter((r) => r.path !== path)].slice(0, 8));
    }
    if (loadedManifestJson) {
      try {
        const parsed = JSON.parse(loadedManifestJson);
        resetHistoryFlagRef.current = true;
        if (parsed.audience) setAudience(parsed.audience);
        if (Array.isArray(parsed.shotDivisions)) setShotDivisions(parsed.shotDivisions);
        if (Array.isArray(parsed.scenes)) setScenes(parsed.scenes);
        if (Array.isArray(parsed.adAssets)) setAdAssets(parsed.adAssets);
        if (Array.isArray(parsed.cartoonScenes)) setCartoonScenes(parsed.cartoonScenes);
        if (Array.isArray(parsed.comicPanels)) setComicPanels(parsed.comicPanels);
        if (Array.isArray(parsed.timelineClips)) setTimelineClips(parsed.timelineClips);
        if (Array.isArray(parsed.spendLedger)) setSpendLedger(parsed.spendLedger);
      } catch {
        // Ignore malformed manifest fields
      }
    }
  };


  // Keep Story Studio & Master Storyboard shots locked to their TRUE parent Scene
  // whenever Scene Divisions are dragged/reordered, inserted (blank), or deleted.
  // Reload latest scenes, shot divisions & concept data from disk manifest (if Tauri) or localStorage
  const handleReloadLatestScenes = async () => {
    try {
      if (isTauriRuntime() && activeProjectPath) {
        const sep = activeProjectPath.includes("\\") ? "\\" : "/";
        const manifestPath = `${activeProjectPath.replace(/[\\/]+$/, "")}${sep}project.json`;
        const raw = await readTextFile(manifestPath);
        if (raw && raw.trim()) {
          const parsed = JSON.parse(raw);
          if (parsed.audience) setAudience(parsed.audience as AudienceProfile);
          if (Array.isArray(parsed.shotDivisions)) setShotDivisions(parsed.shotDivisions as ShotDivision[]);
          if (Array.isArray(parsed.scenes)) setScenes(parsed.scenes as StoryScene[]);
          if (Array.isArray(parsed.adAssets)) setAdAssets(parsed.adAssets as AdAsset[]);
          if (Array.isArray(parsed.cartoonScenes)) setCartoonScenes(parsed.cartoonScenes as CartoonScene[]);
          if (Array.isArray(parsed.comicPanels)) setComicPanels(parsed.comicPanels as ComicPanel[]);
          addDebugLog("success", "Sync", `Reloaded latest project data from disk (${Array.isArray(parsed.scenes) ? parsed.scenes.length : scenes.length} shots).`);
          return;
        }
      }
    } catch {
      // Fallback to localStorage below
    }
    const latestScenes = loadFromStorage<StoryScene[]>(STORAGE_KEYS.storyScenes, scenes);
    const latestDivs = loadFromStorage<ShotDivision[]>("ai_film_studio_shot_divisions_v1", shotDivisions);
    const latestAudience = loadFromStorage<AudienceProfile>(STORAGE_KEYS.audience, audience);
    const latestAssets = loadFromStorage<AdAsset[]>(STORAGE_KEYS.adAssets, adAssets);
    setScenes(latestScenes);
    setShotDivisions(latestDivs);
    setAudience(latestAudience);
    setAdAssets(latestAssets);
    addDebugLog("success", "Sync", `Reloaded latest scenes & shots (${latestScenes.length} shots).`);
  };

  const handleRemapSceneShots = (mapOldToNew: Record<number, number | null>) => {
    setScenes((prev) => {
      const remapped = prev.map((sc) => {
        if (sc.shotNumber === undefined || sc.shotNumber === null) return sc;
        if (!(sc.shotNumber in mapOldToNew)) return sc;
        const mapped = mapOldToNew[sc.shotNumber];
        return {
          ...sc,
          shotNumber: mapped === null ? undefined : mapped,
        };
      });
      // Re-sort stably by parent Scene number so Story Studio & Storyboard match new order
      return remapped
        .map((sc, idx) => ({ sc, idx }))
        .sort((a, b) => {
          const sa = a.sc.shotNumber ?? 99999;
          const sb = b.sc.shotNumber ?? 99999;
          if (sa !== sb) return sa - sb;
          return a.idx - b.idx;
        })
        .map((x) => x.sc);
    });
  };

  const handleGenerateStoryIdeaFromAudience = async () => {
    const lang = audience.storyLanguage || (language === "bn" ? "bn" : "en");
    const topic = audience.productName || audience.brandName || "Untitled AI Film";
    const envHint = audience.environment || "Atmospheric cinematic setting";
    const charHint = audience.charactersSummary || `${audience.characterCount || 2} main characters`;
    const mood = audience.tone || "Cinematic";
    const ctaLine = audience.ctaEnabled && audience.ctaText?.trim() ? ` CTA: ${audience.ctaText.trim()}` : "";

    const generated: StoryScene[] =
      lang === "bn"
        ? [
            {
              id: `sc-auto-1-${Date.now()}`,
              sceneNumber: 1,
              title: `সূচনা: ${topic}`,
              location: "ভোরের শহর / আবছা সিনেম্যাটিক আলো",
              visualPrompt: `Cinematic wide establishing shot for "${topic}" set in ${envHint}, featuring ${charHint}, ${mood} atmosphere, 35mm anamorphic lens`,
              cameraMove: "Slow Aerial Push In",
              durationSec: 6,
              dialogues: [
                {
                  id: `dl-auto-1-${Date.now()}`,
                  speaker: "ন্যারেটর",
                  emotion: "রহস্যময়",
                  text: `এই গল্পের শুরু যেখানে "${topic}" সবার দৃষ্টিভঙ্গি বদলে দিতে চলেছে...`,
                },
              ],
            },
            {
              id: `sc-auto-2-${Date.now()}`,
              sceneNumber: 2,
              title: "মূল দ্বন্দ্ব ও ক্লাইম্যাক্স",
              location: "ড্রামাটিক লাইটিং ইনডোর/আউটডোর",
              visualPrompt: `Expressive close-up character shot matching "${topic}", ${mood} contrast lighting, shallow depth of field`,
              cameraMove: "Orbit Handheld Track",
              durationSec: 8,
              dialogues: [
                {
                  id: `dl-auto-2-${Date.now()}`,
                  speaker: "মুখ্য চরিত্র",
                  emotion: "আবেগপ্রবণ",
                  text: `আমরা যদি এখনই চেষ্টা না করি, তাহলে এই সুযোগ আর কখনো ফিরে আসবে না।${ctaLine}`,
                },
              ],
            },
          ]
        : lang === "hi"
        ? [
            {
              id: `sc-auto-1-${Date.now()}`,
              sceneNumber: 1,
              title: `शुरुआत: ${topic}`,
              location: "सिनेमैटिक शहर का सुबह का दृश्य",
              visualPrompt: `Cinematic wide establishing shot for "${topic}", ${mood} lighting, 35mm film grain`,
              cameraMove: "Slow Dolly In",
              durationSec: 6,
              dialogues: [
                {
                  id: `dl-auto-1-${Date.now()}`,
                  speaker: "सूत्रधार",
                  emotion: "गंभीर",
                  text: `यह कहानी है "${topic}" की, जहाँ हर मोड़ पर एक नया रहस्य इंतज़ार कर रहा है...`,
                },
              ],
            },
            {
              id: `sc-auto-2-${Date.now()}`,
              sceneNumber: 2,
              title: "मुख्य मोड़ और चरम",
              location: "ड्रामैटिक लाइटिंग",
              visualPrompt: `Close-up emotional hero shot for "${topic}", ${mood} mood, anamorphic bokeh`,
              cameraMove: "Orbit Pan",
              durationSec: 8,
              dialogues: [
                {
                  id: `dl-auto-2-${Date.now()}`,
                  speaker: "मुख्य किरदार",
                  emotion: "जोशपूर्ण",
                  text: `अब पीछे हटने का समय नहीं है—हमें यह कहानी पूरी करनी ही होगी।${ctaLine}`,
                },
              ],
            },
          ]
        : [
            {
              id: `sc-auto-1-${Date.now()}`,
              sceneNumber: 1,
              title: `Opening Act: ${topic}`,
              location: "Atmospheric establishing location at golden/blue hour",
              visualPrompt: `Cinematic wide establishing shot for "${topic}", ${mood} tone, 35mm anamorphic lens, rich depth`,
              cameraMove: "Slow Aerial Push In",
              durationSec: 6,
              dialogues: [
                {
                  id: `dl-auto-1-${Date.now()}`,
                  speaker: "Narrator",
                  emotion: "Intriguing",
                  text: `Every unforgettable film starts with a single moment—this is the story of ${topic}.`,
                },
              ],
            },
            {
              id: `sc-auto-2-${Date.now()}`,
              sceneNumber: 2,
              title: "Turning Point & Climax",
              location: "High-contrast dramatic setting",
              visualPrompt: `Expressive close-up character frame for "${topic}", ${mood} color grade, cinematic rim light`,
              cameraMove: "Orbit Track Right",
              durationSec: 8,
              dialogues: [
                {
                  id: `dl-auto-2-${Date.now()}`,
                  speaker: "Lead",
                  emotion: "Determined",
                  text: `If we don't take this leap right now, we'll never know what was possible.${ctaLine}`,
                },
              ],
            },
          ];

    if (scenes.length > 0) {
      const shouldReplace = await confirmOverwrite(true, {
        language,
        bnLabel: `Story Studio-তে থাকা ${scenes.length}টি শট ও ডায়লগ`,
        enLabel: `${scenes.length} existing shot(s) & dialogue in Story Studio`,
        bnHint: "Cancel চাপলে আগের সব শট ও লেখা অপরিবর্তিত রেখে সরাসরি Story Studio ওপেন হবে।",
        enHint: "Click Cancel to keep all existing shots untouched and simply open Story Studio.",
      });
      if (!shouldReplace) {
        addDebugLog("info", "Story Flow", `Kept ${scenes.length} existing shot(s) untouched (overwrite cancelled).`);
        setActiveTab("story");
        return;
      }
    }
    setScenes(generated);
    setAudience((prev) => ({
      ...prev,
      completedSteps: Array.from(new Set([...prev.completedSteps, 1, 2])).sort((a, b) => a - b),
    }));
    addDebugLog("success", "Story Flow", `Generated ${generated.length} scene suggestions (${lang.toUpperCase()}) for "${topic}"`);
    setActiveTab("story");
  };

  const refreshFfmpegStatus = async () => {
    if (!isTauriRuntime()) return;
    setFfmpegChecking(true);
    try {
      const st = await checkFfmpegStatus();
      setFfmpegStatus(st);
    } catch {
      // ignore on non-Tauri preview
    } finally {
      setFfmpegChecking(false);
    }
  };

  useEffect(() => {
    if (isTauriRuntime()) {
      void refreshFfmpegStatus();
    }
  }, []);

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-slate-950 text-slate-100">
      <Header
        language={language}
        currency={currency}
        theme={theme}
        sidebarOpen={sidebarOpen}
        onLanguageChange={setLanguage}
        onCurrencyChange={setCurrency}
        onThemeChange={setTheme}
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        activeProjectName={activeProjectName}
        onOpenProjectManager={() => setProjectModalOpen(true)}
        onManualSave={triggerManualSaveAll}
        savedFlash={savedFlash}
        canUndo={undoCount > 0}
        canRedo={redoCount > 0}
        undoCount={undoCount}
        redoCount={redoCount}
        onUndo={handleGlobalUndo}
        onRedo={handleGlobalRedo}
        terminalOpen={terminalOpen}
        onToggleTerminal={() => setTerminalOpen((prev) => !prev)}
        hasUpdateAvailable={Boolean(updateResult?.hasUpdate)}
        onOpenUpdater={() => setUpdateModalOpen(true)}
        ffmpegReady={Boolean(ffmpegStatus?.ffmpeg_found)}
        ffmpegSource={ffmpegStatus?.ffmpeg_source}
        onOpenFfmpeg={() => {
          setFfmpegModalOpen(true);
          void refreshFfmpegStatus();
        }}
        localActiveCount={localActiveCount}
        paidActiveCount={paidActiveCount}
      />

      <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden lg:flex-row">
        {sidebarOpen && (
          <div className="hidden lg:flex lg:h-full lg:shrink-0">
          <Sidebar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            language={language}
            currency={currency}
            estimatedRunCostUsd={estimatedRunCostUsd}
            actualSpendUsd={actualSpendUsd}
            fxInfo={fxInfo}
            fxLoading={fxLoading}
            onRefreshFx={handleRefreshFx}
          />
          </div>
        )}

        <main ref={mainScrollRef} onScroll={handleMainScroll} className={activeTab === "projects" ? `flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden p-0 ${terminalOpen ? "pb-72" : ""}` : `h-full min-h-0 w-full flex-1 overflow-y-auto overflow-x-hidden px-3 py-4 pb-20 sm:px-6 sm:py-6 lg:px-8 lg:pb-6 ${terminalOpen ? "pb-80 lg:pb-80" : ""}`}>
          {activeTab === "projects" && (
            <ProjectWorkspaceView
              language={language}
              activeProjectName={activeProjectName}
              activeProjectPath={activeProjectPath}
              recentProjects={recentProjects}
              getManifestJson={getProjectManifestJson}
              onProjectActivated={handleProjectActivated}
              onLog={addDebugLog}
              onOpenTerminalDrawer={() => setTerminalOpen(true)}
            />
          )}

          {activeTab === "audience" && (
            <AudienceFlowView
              providers={providers}
              profile={audience}
              shotDivisions={shotDivisions}
              onChangeShotDivisions={setShotDivisions}
              onRemapSceneShots={handleRemapSceneShots}
              onChange={setAudience}
              onNavigate={setActiveTab}
              onGenerateStoryIdea={handleGenerateStoryIdeaFromAudience}
              language={language}
            />
          )}

          {activeTab === "story" && (
            <>
            <ActiveModelBanner
              providers={providers}
              tab="Story"
              language={language}
              currency={currency}
              onOpenApiHub={() => setActiveTab("api")}
            />
            <StoryStudioView
              scenes={scenes}
              shotDivisions={shotDivisions}
              onChangeShotDivisions={setShotDivisions}
              onChangeScenes={setScenes}
              audience={audience}
              providers={providers}
              language={language}
              currency={currency}
              onLogSpend={handleLogSpend}
              onUpdateProviderModel={(providerId, model) =>
                setProviders((prev) =>
                  prev.map((p) => (p.id === providerId ? { ...p, model } : p))
                )
              }
              activeProjectPath={activeProjectPath}
            />
            </>
          )}

          {activeTab === "ad" && (
            <>
            <ActiveModelBanner
              providers={providers}
              tab="Images"
              language={language}
              currency={currency}
              onOpenApiHub={() => setActiveTab("api")}
              scenesCount={scenes.length}
              onReloadScenes={handleReloadLatestScenes}
            />
            <ImageGenStudio
              assets={adAssets}
              onChangeAssets={setAdAssets}
              audience={audience}
              language={language}
              currency={currency}
              scenes={scenes}
              providers={providers}
              onLogSpend={handleLogSpend}
              activeProjectPath={activeProjectPath}
            />
            </>
          )}


          {activeTab === "audio" && (
            <>
            <ActiveModelBanner
              providers={providers}
              tab="Audio"
              language={language}
              currency={currency}
              onOpenApiHub={() => setActiveTab("api")}
              scenesCount={scenes.length}
              onReloadScenes={handleReloadLatestScenes}
            />
            <AudioStudioView
              scenes={scenes}
              providers={providers}
              language={language}
              currency={currency}
              defaultStoryLanguage={audience.storyLanguage || (language === "bn" ? "bn" : "en")}
              onLogSpend={handleLogSpend}
              activeProjectPath={activeProjectPath}
              />
            </>
          )}

          {activeTab === "video" && (
            <>
            <ActiveModelBanner
              providers={providers}
              tab="Video"
              language={language}
              currency={currency}
              onOpenApiHub={() => setActiveTab("api")}
              scenesCount={scenes.length}
              onReloadScenes={handleReloadLatestScenes}
            />
            <VideoStudioView
              scenes={scenes}
              keyframeAssets={adAssets}
              providers={providers}
              language={language}
              currency={currency}
              onLogSpend={handleLogSpend}
              activeProjectPath={activeProjectPath}
              />
            </>
          )}

          {activeTab === "cartoon" && (
            <>
            <ActiveModelBanner
              providers={providers}
              tab="Cartoon"
              language={language}
              currency={currency}
              onOpenApiHub={() => setActiveTab("api")}
              scenesCount={scenes.length}
              onReloadScenes={handleReloadLatestScenes}
            />
            <BookPublishers
              cartoonScenes={cartoonScenes}
              onChangeCartoonScenes={setCartoonScenes}
              comicPanels={comicPanels}
              onChangeComicPanels={setComicPanels}
              language={language}
              scenes={scenes}
              audience={audience}
              keyframeAssets={adAssets}
              providers={providers}
              activeProjectPath={activeProjectPath}
            />
            </>
          )}

          {activeTab === "editor" && (
            <>
            <ActiveModelBanner
              providers={providers}
              tab="Editor"
              language={language}
              currency={currency}
              onOpenApiHub={() => setActiveTab("api")}
              scenesCount={scenes.length}
              onReloadScenes={handleReloadLatestScenes}
            />
            <VideoEditorView
              clips={timelineClips}
              onChangeClips={setTimelineClips}
              adAssets={adAssets}
              projectName={audience.productName || audience.brandName}
              language={language}
              scenes={scenes}
              activeProjectPath={activeProjectPath}
            />
            </>
          )}

          {activeTab === "api" && (
            <ApiHubView
              providers={providers}
              onChangeProviders={setProviders}
              language={language}
              currency={currency}
            />
          )}

          {activeTab === "cost" && (
            <CostTrackerView
              providers={providers}
              ledger={spendLedger}
              onChangeLedger={setSpendLedger}
              language={language}
              currency={currency}
            />
          )}

          {activeTab === "settings" && (
            <SettingsView
              language={language}
              currency={currency}
              theme={theme}
              appVersion="1.0.162"
              activeProjectName={activeProjectName}
              activeProjectPath={activeProjectPath}
              autoSaveEnabled={autoSaveEnabled}
              autoSaveDelayMs={autoSaveDelayMs}
              historyRetentionLimit={historyRetentionLimit}
              onChangeHistoryRetentionLimit={handleChangeHistoryRetentionLimit}
              onSaveVersionSnapshot={(lbl) => handleSaveVersionSnapshot(lbl, "manual")}
              onRestoreVersionSnapshot={handleRestoreVersionSnapshot}
              onChangeLanguage={setLanguage}
              onChangeCurrency={setCurrency}
              onChangeTheme={setTheme}
              onChangeAutoSaveEnabled={setAutoSaveEnabled}
              onChangeAutoSaveDelayMs={setAutoSaveDelayMs}
              onManualSaveAll={triggerManualSaveAll}
              onOpenProjectTab={() => setActiveTab("projects")}
              onCheckUpdates={() => setUpdateModalOpen(true)}
            />
          )}
        </main>
      </div>

      <DebugTerminalPanel
        isOpen={terminalOpen}
        onClose={() => setTerminalOpen(false)}
        language={language}
        activeProjectPath={activeProjectPath}
        logs={debugLogs}
        onClearLogs={() => setDebugLogs([])}
        onAddLog={addDebugLog}
      />

      <ProjectManagerModal
        isOpen={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        language={language}
        activeProjectName={activeProjectName}
        activeProjectPath={activeProjectPath}
        recentProjects={recentProjects}
        getManifestJson={getProjectManifestJson}
        onProjectActivated={handleProjectActivated}
      />
      {/* Mobile Bottom Navigation Bar (phones & small tablets) */}
      <nav
        className="no-print fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-slate-800 bg-slate-950/95 px-1 py-1.5 backdrop-blur lg:hidden"
        aria-label="Mobile navigation"
      >
        {[
          { id: "projects" as StudioTab, label: "Disk", Icon: FolderKanban },
          { id: "audience" as StudioTab, label: "Flow", Icon: Users },
          { id: "story" as StudioTab, label: "Story", Icon: BookOpen },
          { id: "ad" as StudioTab, label: "Ads", Icon: Megaphone },
          { id: "editor" as StudioTab, label: "Edit", Icon: Film },
          { id: "api" as StudioTab, label: "API", Icon: PlugZap },
          { id: "cost" as StudioTab, label: "Cost", Icon: Wallet },
        ].map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1 text-[10px] font-semibold transition ${
                active ? "text-teal-400" : "text-slate-400"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      <FfmpegStatusModal
        open={ffmpegModalOpen}
        onClose={() => setFfmpegModalOpen(false)}
        language={language}
        status={ffmpegStatus}
        checking={ffmpegChecking}
        onRefresh={() => {
          void refreshFfmpegStatus();
        }}
        onStatusChange={(next) => setFfmpegStatus(next)}
      />
      <UpdateModal
        isOpen={updateModalOpen}
        onClose={() => setUpdateModalOpen(false)}
        language={language}
        result={updateResult}
        onResult={setUpdateResult}
      />
      {undoToast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print pointer-events-none fixed bottom-16 left-1/2 z-[120] -translate-x-1/2 rounded-full border border-teal-500/40 bg-slate-900/95 px-4 py-1.5 text-xs font-semibold text-teal-200 shadow-lg backdrop-blur lg:bottom-5"
        >
          {undoToast.kind === "undo" ? "↩ " : "↪ "}
          {undoToast.text}
        </div>
      )}
    </div>
  );
}
