import {
  AdAsset,
  AudienceProfile,
  CartoonScene,
  ComicPanel,
  ShotDivision,
  SpendEntry,
  StoryScene,
  TimelineClip,
} from "../types/studio";

export interface AppHistorySnapshot {
  audience: AudienceProfile;
  shotDivisions: ShotDivision[];
  scenes: StoryScene[];
  adAssets: AdAsset[];
  cartoonScenes: CartoonScene[];
  comicPanels: ComicPanel[];
  timelineClips: TimelineClip[];
  spendLedger: SpendEntry[];
}

export const MAX_UNDO_HISTORY = 50;
export const TYPING_COALESCE_MS = 650;

export function cloneHistorySnapshot(snapshot: AppHistorySnapshot): AppHistorySnapshot {
  try {
    return JSON.parse(JSON.stringify(snapshot)) as AppHistorySnapshot;
  } catch {
    return {
      audience: { ...snapshot.audience },
      shotDivisions: [...snapshot.shotDivisions],
      scenes: [...snapshot.scenes],
      adAssets: [...snapshot.adAssets],
      cartoonScenes: [...snapshot.cartoonScenes],
      comicPanels: [...snapshot.comicPanels],
      timelineClips: [...snapshot.timelineClips],
      spendLedger: [...snapshot.spendLedger],
    };
  }
}

export function getSnapshotFingerprint(snapshot: AppHistorySnapshot): string {
  try {
    return JSON.stringify(snapshot);
  } catch {
    return `${Date.now()}-${Math.random()}`;
  }
}

function getIdsSig(items: Array<{ id?: string }>): string {
  return items.map((item) => item.id ?? "").join("|");
}

function getShotDivisionsSig(divs: ShotDivision[]): string {
  return divs.map((d) => `${d.shotNumber}:${d.act}:${d.camera}`).join("|");
}

function getDialogueIdsSig(scenes: StoryScene[]): string {
  return scenes
    .map((sc) => `${sc.id}:${(sc.dialogues ?? []).map((d) => d.id).join(",")}`)
    .join("|");
}

function getComicBubbleIdsSig(panels: ComicPanel[]): string {
  return panels
    .map((p) => `${p.id}:${(p.bubbles ?? []).map((b) => b.id).join(",")}`)
    .join("|");
}

/**
 * Detects instant structural actions (delete, add, reorder, duplicate)
 * so they commit immediately to the Undo stack with 0ms delay.
 */
export function isStructuralChange(
  prev: AppHistorySnapshot,
  next: AppHistorySnapshot
): boolean {
  if (
    prev.scenes.length !== next.scenes.length ||
    prev.shotDivisions.length !== next.shotDivisions.length ||
    prev.adAssets.length !== next.adAssets.length ||
    prev.cartoonScenes.length !== next.cartoonScenes.length ||
    prev.comicPanels.length !== next.comicPanels.length ||
    prev.timelineClips.length !== next.timelineClips.length ||
    prev.spendLedger.length !== next.spendLedger.length
  ) {
    return true;
  }

  if (
    getIdsSig(prev.scenes) !== getIdsSig(next.scenes) ||
    getShotDivisionsSig(prev.shotDivisions) !== getShotDivisionsSig(next.shotDivisions) ||
    getIdsSig(prev.adAssets) !== getIdsSig(next.adAssets) ||
    getIdsSig(prev.cartoonScenes) !== getIdsSig(next.cartoonScenes) ||
    getIdsSig(prev.comicPanels) !== getIdsSig(next.comicPanels) ||
    getIdsSig(prev.timelineClips) !== getIdsSig(next.timelineClips) ||
    getIdsSig(prev.spendLedger) !== getIdsSig(next.spendLedger)
  ) {
    return true;
  }

  if (getDialogueIdsSig(prev.scenes) !== getDialogueIdsSig(next.scenes)) {
    return true;
  }

  if (getComicBubbleIdsSig(prev.comicPanels) !== getComicBubbleIdsSig(next.comicPanels)) {
    return true;
  }

  if (
    getIdsSig(prev.audience.characterCards ?? []) !== getIdsSig(next.audience.characterCards ?? []) ||
    getIdsSig(prev.audience.environmentCards ?? []) !== getIdsSig(next.audience.environmentCards ?? []) ||
    getIdsSig(prev.audience.propCards ?? []) !== getIdsSig(next.audience.propCards ?? []) ||
    getIdsSig(prev.audience.plotBeats ?? []) !== getIdsSig(next.audience.plotBeats ?? []) ||
    prev.audience.productName !== next.audience.productName ||
    prev.audience.storyOverview !== next.audience.storyOverview ||
    prev.audience.tone !== next.audience.tone ||
    prev.audience.environment !== next.audience.environment
  ) {
    return true;
  }

  return false;
}

/**
 * Returns true when Ctrl/Cmd+Z or Ctrl/Cmd+Y should be handled natively
 * by a focused text field or skipped behind an open modal dialog.
 */
export function shouldSkipGlobalUndoKey(target: EventTarget | null): boolean {
  if (typeof document !== "undefined") {
    const activeModal = document.querySelector('[role="dialog"], [aria-modal="true"]');
    if (activeModal) {
      return true;
    }
  }

  if (!(target instanceof HTMLElement)) {
    return false;
  }

  if (target.isContentEditable) {
    return true;
  }

  const tag = target.tagName.toLowerCase();
  if (tag === "textarea" || tag === "select") {
    return true;
  }

  if (tag === "input") {
    const input = target as HTMLInputElement;
    const type = (input.type || "text").toLowerCase();
    const textTypes = new Set([
      "text",
      "search",
      "url",
      "tel",
      "password",
      "email",
      "number",
    ]);
    return textTypes.has(type);
  }

  return false;
}
