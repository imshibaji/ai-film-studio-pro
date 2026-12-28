import { isTauriRuntime, writeTextFile } from "./tauri";

const pendingTimers = new Map<string, ReturnType<typeof setTimeout>>();

/**
 * Normalizes a project directory path (strips trailing slashes).
 */
export function normalizeProjectRoot(projectPath: string): string {
  return projectPath.trim().replace(/[\\/]+$/, "");
}

/**
 * Debounced hard-disk JSON writer for Tauri native mode.
 * Writes directly into the active project folder structure on disk.
 */
export function scheduleDiskJsonWrite(
  projectPath: string | null | undefined,
  relPath: string,
  data: unknown,
  delayMs = 350,
  onError?: (err: unknown) => void
): void {
  if (!isTauriRuntime() || !projectPath || !projectPath.trim()) return;
  const cleanRoot = normalizeProjectRoot(projectPath);
  const cleanRel = relPath.replace(/^\/+/, "");
  const fullPath = `${cleanRoot}/${cleanRel}`;
  const key = fullPath;

  const existing = pendingTimers.get(key);
  if (existing) clearTimeout(existing);

  const timer = setTimeout(() => {
    pendingTimers.delete(key);
    const json = JSON.stringify(data, null, 2);
    writeTextFile(fullPath, json).catch((err) => {
      if (onError) onError(err);
    });
  }, delayMs);

  pendingTimers.set(key, timer);
}

/**
 * Syncs all core project state slices into their corresponding folders on disk.
 */
export interface CoreProjectDiskSnapshot {
  projectName: string;
  projectPath: string;
  audience: unknown;
  shotDivisions: unknown;
  scenes: unknown;
  adAssets: unknown;
  cartoonScenes: unknown;
  comicPanels: unknown;
  timelineClips: unknown;
  spendLedger: unknown;
  apiProviders?: unknown;
}

export function syncCoreProjectToDisk(
  snapshot: CoreProjectDiskSnapshot,
  onError?: (relPath: string, err: unknown) => void
): void {
  if (!isTauriRuntime() || !snapshot.projectPath || !snapshot.projectPath.trim()) return;
  const now = new Date().toISOString();
  const manifest = {
    schemaVersion: "1.2.0",
    projectName: snapshot.projectName,
    projectPath: snapshot.projectPath,
    updatedAt: now,
    audience: snapshot.audience,
    shotDivisions: snapshot.shotDivisions,
    scenes: snapshot.scenes,
    adAssets: snapshot.adAssets,
    cartoonScenes: snapshot.cartoonScenes,
    comicPanels: snapshot.comicPanels,
    timelineClips: snapshot.timelineClips,
    spendLedger: snapshot.spendLedger,
  };

  const sanitizedApiSnapshot = Array.isArray(snapshot.apiProviders)
    ? snapshot.apiProviders
        .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === "object" && (p as Record<string, unknown>).enabled))
        .map((p) => ({
          id: p.id,
          name: p.name,
          category: p.category,
          tier: p.tier,
          endpoint: p.endpoint,
          model: p.model,
          enabled: p.enabled,
          isCustom: Boolean(p.isCustom),
          usedInTabs: p.usedInTabs ?? [],
          customModels: p.customModels ?? [],
          liveModels: p.liveModels ?? [],
          hasApiKey: typeof p.apiKey === "string" && p.apiKey.trim().length > 0,
        }))
    : undefined;

  const files: Array<[string, unknown]> = [
    ["project.json", manifest],
    ["01_concept/film_concept.json", { updatedAt: now, concept: snapshot.audience, sceneDivisions: snapshot.shotDivisions }],
    ["01_concept/characters_bible.json", { updatedAt: now, characters: (snapshot.audience && typeof snapshot.audience === "object" ? (snapshot.audience as Record<string, unknown>).characterCards ?? [] : []) }],
    ["01_concept/environments.json", { updatedAt: now, environments: (snapshot.audience && typeof snapshot.audience === "object" ? (snapshot.audience as Record<string, unknown>).environmentCards ?? [] : []) }],
    ["01_concept/hero_props.json", { updatedAt: now, props: (snapshot.audience && typeof snapshot.audience === "object" ? (snapshot.audience as Record<string, unknown>).propCards ?? [] : []) }],
    ["01_concept/plot_flow.json", { updatedAt: now, plotBeats: (snapshot.audience && typeof snapshot.audience === "object" ? (snapshot.audience as Record<string, unknown>).plotBeats ?? [] : []) }],
    ["02_story_storyboard/shots_dialogue.json", snapshot.scenes],
    ["03_images/image_assets.json", snapshot.adAssets],
    ["06_storybook_flipbook/storybook_scenes.json", snapshot.cartoonScenes],
    ["06_storybook_flipbook/flipbook_pages.json", snapshot.comicPanels],
    ["07_exports/timeline_clips.json", snapshot.timelineClips],
    ["08_scripts/spend_ledger.json", snapshot.spendLedger],
  ];

  if (sanitizedApiSnapshot) {
    files.push([
      "08_scripts/api_config.json",
      {
        updatedAt: now,
        note: "Active API providers used by this project (raw API keys are stored safely in ~/.ai-film-studio-pro/api_providers.json so they survive app updates).",
        activeProviders: sanitizedApiSnapshot,
      },
    ]);
  }

  for (const [relPath, payload] of files) {
    scheduleDiskJsonWrite(snapshot.projectPath, relPath, payload, 400, (err) => {
      if (onError) onError(relPath, err);
    });
  }
}
