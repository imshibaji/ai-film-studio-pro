import { useEffect, useRef } from "react";
import { STORAGE_KEYS, saveToStorage } from "../utils/storage";
import type {
  AudienceProfile,
  ShotDivision,
  StoryScene,
  AdAsset,
  CartoonScene,
  ComicPanel,
  TimelineClip,
} from "../types/studio";

export interface ProjectPersistState {
  audience: AudienceProfile;
  shotDivisions: ShotDivision[];
  scenes: StoryScene[];
  adAssets: AdAsset[];
  cartoonScenes: CartoonScene[];
  comicPanels: ComicPanel[];
  timelineClips: TimelineClip[];
}

export function useIdleProjectPersistence(state: ProjectPersistState, delayMs = 1500) {
  const lastSavedRef = useRef<ProjectPersistState>(state);
  const flushRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const flushDirty = () => {
      flushRef.current = null;
      const prev = lastSavedRef.current;
      if (prev.audience !== state.audience) {
        saveToStorage(STORAGE_KEYS.audience, state.audience);
      }
      if (prev.shotDivisions !== state.shotDivisions) {
        saveToStorage("ai_film_studio_shot_divisions_v1", state.shotDivisions);
      }
      if (prev.scenes !== state.scenes) {
        saveToStorage(STORAGE_KEYS.storyScenes, state.scenes);
      }
      if (prev.adAssets !== state.adAssets) {
        saveToStorage(STORAGE_KEYS.adAssets, state.adAssets);
      }
      if (prev.cartoonScenes !== state.cartoonScenes) {
        saveToStorage(STORAGE_KEYS.cartoonScenes, state.cartoonScenes);
      }
      if (prev.comicPanels !== state.comicPanels) {
        saveToStorage(STORAGE_KEYS.comicPanels, state.comicPanels);
      }
      if (prev.timelineClips !== state.timelineClips) {
        saveToStorage(
          STORAGE_KEYS.timelineClips,
          state.timelineClips.map(({ mediaUrl: _omit, ...rest }) => rest)
        );
      }
      lastSavedRef.current = state;
    };

    flushRef.current = flushDirty;
    let idleId: number | null = null;
    const win = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const timerId = window.setTimeout(() => {
      if (win.requestIdleCallback) {
        idleId = win.requestIdleCallback(flushDirty, { timeout: 600 });
      } else {
        flushDirty();
      }
    }, delayMs);

    return () => {
      window.clearTimeout(timerId);
      if (idleId !== null && win.cancelIdleCallback) {
        win.cancelIdleCallback(idleId);
      }
    };
  }, [
    state.audience,
    state.shotDivisions,
    state.scenes,
    state.adAssets,
    state.cartoonScenes,
    state.comicPanels,
    state.timelineClips,
    delayMs,
  ]);

  useEffect(() => {
    const onUnload = () => flushRef.current?.();
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, []);
}
