import { StoryScene } from "../types/studio";
import { loadFromStorage, STORAGE_KEYS } from "./storage";
import { isTauriRuntime, loadProjectManifest } from "./tauri";

export async function loadLatestScenesFromDiskOrStorage(
  activeProjectPath: string | null
): Promise<StoryScene[] | null> {
  if (isTauriRuntime() && activeProjectPath) {
    try {
      const raw = await loadProjectManifest(activeProjectPath);
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.scenes) && parsed.scenes.length > 0) {
        return parsed.scenes as StoryScene[];
      }
    } catch {
      // Fallback to localStorage below
    }
  }
  const saved = loadFromStorage<StoryScene[]>(STORAGE_KEYS.storyScenes, []);
  return Array.isArray(saved) && saved.length > 0 ? saved : null;
}

export function remapScenesByParentMap(
  prev: StoryScene[],
  mapOldToNew: Record<number, number | null>
): StoryScene[] {
  return prev
    .map((sc, originalIdx) => {
      const oldGroup = sc.shotNumber && sc.shotNumber >= 1 ? sc.shotNumber : 0;
      if (oldGroup >= 1 && Object.prototype.hasOwnProperty.call(mapOldToNew, oldGroup)) {
        const mapped = mapOldToNew[oldGroup];
        if (mapped === null) return null;
        return { sc: { ...sc, shotNumber: mapped }, originalIdx, newGroup: mapped };
      }
      return { sc, originalIdx, newGroup: oldGroup };
    })
    .filter((x): x is { sc: StoryScene; originalIdx: number; newGroup: number } => x !== null)
    .sort((a, b) => {
      const ga = a.newGroup >= 1 ? a.newGroup : 9999;
      const gb = b.newGroup >= 1 ? b.newGroup : 9999;
      if (ga !== gb) return ga - gb;
      return a.originalIdx - b.originalIdx;
    })
    .map((x) => x.sc);
}
