import { FolderKanban, Users, BookOpen, Megaphone, Film, PlugZap, Wallet } from "lucide-react";
import { DEFAULT_AUDIENCE, DEFAULT_CARTOON_SCENES, DEFAULT_COMIC_PANELS, DEFAULT_SCENES, DEFAULT_TIMELINE_CLIPS } from "./data/defaultProjectData";
import { buildStarterScenesFromAudience } from "./utils/storyIdeaTemplate";
import { applyThemeForPolarity } from "./utils/themeRegistry";
import { AppMobileNav } from "./components/AppMobileNav";
import { useGlobalHistory } from "./hooks/useGlobalHistory";
import { useIdleProjectPersistence } from "./hooks/useIdleProjectPersistence";
import { useGlobalErrorCapture } from "./hooks/useGlobalErrorCapture";
import { clearProjectViewStateFromStorage, createBlankAudience } from "./utils/blankProject";
import { AppWorkspaceRouter } from "./components/AppWorkspaceRouter";
import { AppModalsHost } from "./components/AppModalsHost";
import { loadLatestScenesFromDiskOrStorage, remapScenesByParentMap } from "./utils/projectSyncHelpers";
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
import { sortScenesByParentGroup } from "./utils/storyboard";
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


export default function App() {
  const VALID_TABS: StudioTab[] = [
    "projects", "references", "audience", "story", "ad", "audio",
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
        const t2 = window.setTimeout(() => {
          if (mainScrollRef.current) mainScrollRef.current.scrollTop = targetTop;
        }, 320);
        return () => {
          cancelAnimationFrame(raf);
          window.clearTimeout(t);
          window.clearTimeout(t2);
        };
      }
    } catch {
      // ignore
    }
  }, [activeTab]);

  useEffect(() => {
    const flushScroll = () => {
      const el = mainScrollRef.current;
      if (!el || activeTab === "projects") return;
      try {
        const raw = localStorage.getItem("afas_last_scroll_v1");
        const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
        map[activeTab] = Math.round(el.scrollTop);
        localStorage.setItem("afas_last_scroll_v1", JSON.stringify(map));
      } catch {
        // ignore
      }
    };
    window.addEventListener("beforeunload", flushScroll);
    return () => {
      flushScroll();
      window.removeEventListener("beforeunload", flushScroll);
    };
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
      message: "AI Film Studio Pro v1.2.123 initialized (27 API providers + multi-model loader + live pricing).",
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
  const orderedScenes = useMemo(() => sortScenesByParentGroup(scenes), [scenes]);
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

  const {
    undoCount,
    redoCount,
    undoToast,
    handleGlobalUndo,
    handleGlobalRedo,
    resetHistoryFlagRef,
    isApplyingHistoryRef,
    committedSnapshotRef,
    committedFingerprintRef,
    pastHistoryRef,
    futureHistoryRef,
    pendingBeforeEditRef,
    pendingTimerRef,
    syncHistoryCounts,
    currentSnapshotObj,
    showUndoToast,
  } = useGlobalHistory({
    language,
    audience,
    scenes,
    shotDivisions,
    adAssets,
    cartoonScenes,
    comicPanels,
    timelineClips,
    spendLedger,
    setAudience,
    setScenes,
    setShotDivisions,
    setAdAssets,
    setCartoonScenes,
    setComicPanels,
    setTimelineClips,
    setSpendLedger,
    addDebugLog,
  });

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
      applyThemeForPolarity(root, resolved);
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

  // Persist tiny prefs immediately; diff-aware idle save (1500ms) for zero typing lag
  useEffect(() => saveToStorage(STORAGE_KEYS.language, language), [language]);
  useEffect(() => saveToStorage(STORAGE_KEYS.currency, currency), [currency]);
  useIdleProjectPersistence(
    { audience, shotDivisions, scenes, adAssets, cartoonScenes, comicPanels, timelineClips },
    1500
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

  useGlobalErrorCapture(addDebugLog);

  const handleProjectActivated = (
    name: string,
    path: string | null,
    loadedManifestJson?: string
  ) => {
    const isDifferentProject = (path || null) !== (activeProjectPath || null);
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
    if (isDifferentProject) {
      clearProjectViewStateFromStorage();
    }
    if (loadedManifestJson) {
      try {
        const parsed = JSON.parse(loadedManifestJson);
        resetHistoryFlagRef.current = true;
        setAudience(parsed.audience ? parsed.audience : createBlankAudience(name));
        setShotDivisions(Array.isArray(parsed.shotDivisions) ? parsed.shotDivisions : []);
        setScenes(Array.isArray(parsed.scenes) ? parsed.scenes : []);
        setAdAssets(Array.isArray(parsed.adAssets) ? parsed.adAssets : []);
        setCartoonScenes(Array.isArray(parsed.cartoonScenes) ? parsed.cartoonScenes : []);
        setComicPanels(Array.isArray(parsed.comicPanels) ? parsed.comicPanels : []);
        setTimelineClips(Array.isArray(parsed.timelineClips) ? parsed.timelineClips : []);
        setSpendLedger(Array.isArray(parsed.spendLedger) ? parsed.spendLedger : []);
      } catch {
        // Ignore malformed manifest fields
      }
    }
  };


  // Keep Story Studio & Master Storyboard shots locked to their TRUE parent Scene
  // whenever Scene Divisions are dragged/reordered, inserted (blank), or deleted.
  // Reload latest scenes, shot divisions & concept data from disk manifest (if Tauri) or localStorage
  const handleReloadLatestScenes = async () => {
    const latest = await loadLatestScenesFromDiskOrStorage(activeProjectPath);
    if (latest) {
      setScenes(latest);
      addDebugLog("success", "Sync", `Reloaded ${latest.length} latest shot(s)`);
    }
  };

  const handleRemapSceneShots = (mapOldToNew: Record<number, number | null>) => {
    setScenes((prev) => remapScenesByParentMap(prev, mapOldToNew));
  };

  const handleGenerateStoryIdeaFromAudience = async () => {
    const { generated, lang, topic } = buildStarterScenesFromAudience(audience, language);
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
        providers={providers}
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

        <AppWorkspaceRouter
          activeTab={activeTab}
          mainScrollRef={mainScrollRef}
          handleMainScroll={handleMainScroll}
          activeProjectName={activeProjectName}
          activeProjectPath={activeProjectPath}
          adAssets={adAssets}
          addDebugLog={addDebugLog}
          audience={audience}
          autoSaveDelayMs={autoSaveDelayMs}
          autoSaveEnabled={autoSaveEnabled}
          cartoonScenes={cartoonScenes}
          comicPanels={comicPanels}
          currency={currency}
          getProjectManifestJson={getProjectManifestJson}
          handleChangeHistoryRetentionLimit={handleChangeHistoryRetentionLimit}
          handleGenerateStoryIdeaFromAudience={handleGenerateStoryIdeaFromAudience}
          handleLogSpend={handleLogSpend}
          handleProjectActivated={handleProjectActivated}
          handleReloadLatestScenes={handleReloadLatestScenes}
          handleRemapSceneShots={handleRemapSceneShots}
          handleRestoreVersionSnapshot={handleRestoreVersionSnapshot}
          handleSaveVersionSnapshot={handleSaveVersionSnapshot}
          historyRetentionLimit={historyRetentionLimit}
          language={language}
          orderedScenes={orderedScenes}
          providers={providers}
          recentProjects={recentProjects}
          setActiveTab={setActiveTab}
          scenes={scenes}
          terminalOpen={terminalOpen}
          setTerminalOpen={setTerminalOpen}
          setUpdateModalOpen={setUpdateModalOpen}
          setAdAssets={setAdAssets}
          setAudience={setAudience}
          setAutoSaveDelayMs={setAutoSaveDelayMs}
          setAutoSaveEnabled={setAutoSaveEnabled}
          setCartoonScenes={setCartoonScenes}
          setComicPanels={setComicPanels}
          setCurrency={setCurrency}
          setLanguage={setLanguage}
          setProviders={setProviders}
          setScenes={setScenes}
          setShotDivisions={setShotDivisions}
          setSpendLedger={setSpendLedger}
          setTheme={setTheme}
          setTimelineClips={setTimelineClips}
          shotDivisions={shotDivisions}
          spendLedger={spendLedger}
          theme={theme}
          timelineClips={timelineClips}
          triggerManualSaveAll={triggerManualSaveAll}
        />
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
      <AppMobileNav activeTab={activeTab} setActiveTab={setActiveTab} />

      <AppModalsHost
        language={language}
        ffmpegModalOpen={ffmpegModalOpen}
        setFfmpegModalOpen={setFfmpegModalOpen}
        ffmpegStatus={ffmpegStatus}
        ffmpegChecking={ffmpegChecking}
        setFfmpegStatus={setFfmpegStatus}
        refreshFfmpegStatus={refreshFfmpegStatus}
        updateModalOpen={updateModalOpen}
        setUpdateModalOpen={setUpdateModalOpen}
        updateResult={updateResult}
        setUpdateResult={setUpdateResult}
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
