import { useEffect, useRef, useState } from "react";
import {
  AudienceProfile,
  CartoonScene,
  ComicPanel,
  AdAsset,
  Language,
  ShotDivision,
  SpendEntry,
  StoryScene,
  TimelineClip,
} from "../types/studio";
import {
  AppHistorySnapshot,
  MAX_UNDO_HISTORY,
  TYPING_COALESCE_MS,
  cloneHistorySnapshot,
  isStructuralChange,
  getSnapshotFingerprint,
} from "../utils/undoHistory";

export interface UseGlobalHistoryParams {
  language: Language;
  audience: AudienceProfile;
  scenes: StoryScene[];
  shotDivisions: ShotDivision[];
  adAssets: AdAsset[];
  cartoonScenes: CartoonScene[];
  comicPanels: ComicPanel[];
  timelineClips: TimelineClip[];
  spendLedger: SpendEntry[];
  setAudience: React.Dispatch<React.SetStateAction<AudienceProfile>>;
  setScenes: React.Dispatch<React.SetStateAction<StoryScene[]>>;
  setShotDivisions: React.Dispatch<React.SetStateAction<ShotDivision[]>>;
  setAdAssets: React.Dispatch<React.SetStateAction<AdAsset[]>>;
  setCartoonScenes: React.Dispatch<React.SetStateAction<CartoonScene[]>>;
  setComicPanels: React.Dispatch<React.SetStateAction<ComicPanel[]>>;
  setTimelineClips: React.Dispatch<React.SetStateAction<TimelineClip[]>>;
  setSpendLedger: React.Dispatch<React.SetStateAction<SpendEntry[]>>;
  addDebugLog: (level: "info" | "success" | "warn" | "error", source: string, message: string) => void;
}

export function useGlobalHistory(params: UseGlobalHistoryParams) {
  const {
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
  } = params;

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
  const snapshotDebounceTimerRef = useRef<number | null>(null);
  const snapshotIdleIdRef = useRef<number | null>(null);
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

  // Track edits & deletions across the entire app (debounced to prevent typing lag)
  useEffect(() => {
    const snap = currentSnapshotObj();

    if (resetHistoryFlagRef.current) {
      resetHistoryFlagRef.current = false;
      if (snapshotDebounceTimerRef.current) {
        window.clearTimeout(snapshotDebounceTimerRef.current);
        snapshotDebounceTimerRef.current = null;
      }
      if (pendingTimerRef.current) {
        window.clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
      pendingBeforeEditRef.current = null;
      pastHistoryRef.current = [];
      futureHistoryRef.current = [];
      const fp = getSnapshotFingerprint(snap);
      committedSnapshotRef.current = cloneHistorySnapshot(snap);
      committedFingerprintRef.current = fp;
      syncHistoryCounts();
      return;
    }

    if (isApplyingHistoryRef.current) {
      isApplyingHistoryRef.current = false;
      if (snapshotDebounceTimerRef.current) {
        window.clearTimeout(snapshotDebounceTimerRef.current);
        snapshotDebounceTimerRef.current = null;
      }
      const fp = getSnapshotFingerprint(snap);
      committedSnapshotRef.current = cloneHistorySnapshot(snap);
      committedFingerprintRef.current = fp;
      syncHistoryCounts();
      return;
    }

    if (!committedSnapshotRef.current) {
      const fp = getSnapshotFingerprint(snap);
      committedSnapshotRef.current = cloneHistorySnapshot(snap);
      committedFingerprintRef.current = fp;
      return;
    }

    const cancelScheduledIdle = () => {
      if (snapshotIdleIdRef.current !== null) {
        const w = window as unknown as { cancelIdleCallback?: (id: number) => void };
        if (w.cancelIdleCallback) w.cancelIdleCallback(snapshotIdleIdRef.current);
        else window.clearTimeout(snapshotIdleIdRef.current);
        snapshotIdleIdRef.current = null;
      }
    };
    if (snapshotDebounceTimerRef.current) {
      window.clearTimeout(snapshotDebounceTimerRef.current);
    }
    cancelScheduledIdle();
    snapshotDebounceTimerRef.current = window.setTimeout(() => {
      snapshotDebounceTimerRef.current = null;
      const runCommit = () => {
      snapshotIdleIdRef.current = null;
      const latestSnap = currentSnapshotObj();
      const fp = getSnapshotFingerprint(latestSnap);
      if (fp === committedFingerprintRef.current || !committedSnapshotRef.current) {
        return;
      }
      const prevCommitted = committedSnapshotRef.current;

      if (isStructuralChange(prevCommitted, latestSnap)) {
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
        committedSnapshotRef.current = cloneHistorySnapshot(latestSnap);
        committedFingerprintRef.current = fp;
        syncHistoryCounts();
        return;
      }

      // Coalesce rapid typing edits into a single Undo step
      if (!pendingBeforeEditRef.current) {
        pendingBeforeEditRef.current = cloneHistorySnapshot(prevCommitted);
        futureHistoryRef.current = [];
      }
      committedSnapshotRef.current = cloneHistorySnapshot(latestSnap);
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
      };
      const win = window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number };
      if (win.requestIdleCallback) snapshotIdleIdRef.current = win.requestIdleCallback(runCommit, { timeout: 600 });
      else snapshotIdleIdRef.current = window.setTimeout(runCommit, 0);
    }, 1500);

    return () => {
      if (snapshotDebounceTimerRef.current) {
        window.clearTimeout(snapshotDebounceTimerRef.current);
        snapshotDebounceTimerRef.current = null;
      }
      cancelScheduledIdle();
    };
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


  return {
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
  };
}
