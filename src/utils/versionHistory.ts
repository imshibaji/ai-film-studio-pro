import { APP_VERSION } from "../types/studio";
import { normalizeProjectRoot } from "./diskSync";
import {
  deleteDiskPath,
  isTauriRuntime,
  readTextFile,
  writeTextFile,
} from "./tauri";

export const HISTORY_DIR_REL = "08_scripts/history";
export const HISTORY_INDEX_REL = "08_scripts/history/index.json";
export const HISTORY_RETENTION_STORAGE_KEY = "afas_history_retention_v1";
export const HISTORY_BROWSER_INDEX_KEY = "afas_version_history_index_v1";
export const HISTORY_BROWSER_SNAP_PREFIX = "afas_version_snap_";

export type VersionSnapshotKind = "manual" | "auto";

export interface ProjectVersionCounts {
  characters: number;
  environments: number;
  props: number;
  plotBeats: number;
  scenes: number;
  storybookPages: number;
  comicPanels: number;
  timelineClips: number;
}

export interface ProjectSnapshotPayload {
  audience: unknown;
  shotDivisions: unknown;
  scenes: unknown;
  adAssets: unknown;
  cartoonScenes: unknown;
  comicPanels: unknown;
  timelineClips: unknown;
  spendLedger: unknown;
}

export interface ProjectVersionMeta {
  id: string;
  label: string;
  kind: VersionSnapshotKind;
  createdAt: string;
  appVersion: string;
  projectName: string;
  sizeBytes: number;
  counts: ProjectVersionCounts;
}

export interface ProjectVersionSnapshot extends ProjectVersionMeta {
  data: ProjectSnapshotPayload;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function getHistoryRetentionLimit(): number {
  try {
    const raw = window.localStorage.getItem(HISTORY_RETENTION_STORAGE_KEY);
    if (!raw) return 25;
    const n = Number(raw);
    if (Number.isFinite(n) && n >= 0) return Math.floor(n);
    return 25;
  } catch {
    return 25;
  }
}

export function saveHistoryRetentionLimit(limit: number): void {
  try {
    const safe = Number.isFinite(limit) && limit >= 0 ? Math.floor(limit) : 25;
    window.localStorage.setItem(HISTORY_RETENTION_STORAGE_KEY, String(safe));
  } catch {
    // ignore storage errors
  }
}

function arrLen(val: unknown): number {
  return Array.isArray(val) ? val.length : 0;
}

function computeCounts(data: ProjectSnapshotPayload): ProjectVersionCounts {
  const aud =
    data.audience && typeof data.audience === "object"
      ? (data.audience as Record<string, unknown>)
      : {};
  return {
    characters: arrLen(aud.characterCards),
    environments: arrLen(aud.environmentCards),
    props: arrLen(aud.propCards),
    plotBeats: arrLen(aud.plotBeats),
    scenes: arrLen(data.scenes),
    storybookPages: arrLen(data.cartoonScenes),
    comicPanels: arrLen(data.comicPanels),
    timelineClips: arrLen(data.timelineClips),
  };
}

function generateVersionId(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const ts = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(
    now.getUTCDate()
  )}_${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(
    now.getUTCSeconds()
  )}`;
  const rand = Math.random().toString(36).slice(2, 7);
  return `v_${ts}_${rand}`;
}

function utf8ByteLength(text: string): number {
  try {
    return new TextEncoder().encode(text).length;
  } catch {
    return text.length;
  }
}

function useDiskHistory(projectPath?: string | null): boolean {
  return Boolean(isTauriRuntime() && projectPath && projectPath.trim());
}

function getDiskPath(projectPath: string, rel: string): string {
  return `${normalizeProjectRoot(projectPath)}/${rel.replace(/^\/+/, "")}`;
}

function readBrowserIndex(): ProjectVersionMeta[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_BROWSER_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ProjectVersionMeta[]) : [];
  } catch {
    return [];
  }
}

function writeBrowserIndex(items: ProjectVersionMeta[]): void {
  try {
    window.localStorage.setItem(
      HISTORY_BROWSER_INDEX_KEY,
      JSON.stringify(items)
    );
  } catch {
    // ignore quota errors
  }
}

/**
 * Lists lightweight version metadata only (never loads full snapshot payloads into RAM).
 */
export async function listVersionHistory(
  projectPath?: string | null
): Promise<ProjectVersionMeta[]> {
  if (useDiskHistory(projectPath)) {
    try {
      const raw = await readTextFile(
        getDiskPath(projectPath!, HISTORY_INDEX_REL)
      );
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as ProjectVersionMeta[]) : [];
    } catch {
      return [];
    }
  }
  return readBrowserIndex();
}

async function saveVersionIndex(
  items: ProjectVersionMeta[],
  projectPath?: string | null
): Promise<void> {
  if (useDiskHistory(projectPath)) {
    await writeTextFile(
      getDiskPath(projectPath!, HISTORY_INDEX_REL),
      JSON.stringify(items, null, 2)
    );
  } else {
    writeBrowserIndex(items);
  }
}

async function deleteSnapshotBlob(
  id: string,
  projectPath?: string | null
): Promise<void> {
  if (useDiskHistory(projectPath)) {
    try {
      await deleteDiskPath(
        getDiskPath(projectPath!, `${HISTORY_DIR_REL}/${id}.json`)
      );
    } catch {
      // ignore missing file
    }
  } else {
    try {
      window.localStorage.removeItem(`${HISTORY_BROWSER_SNAP_PREFIX}${id}`);
    } catch {
      // ignore
    }
  }
}

export interface CreateVersionSnapshotOptions {
  projectPath?: string | null;
  projectName: string;
  label: string;
  kind: VersionSnapshotKind;
  data: ProjectSnapshotPayload;
  maxSnapshots?: number;
}

/**
 * Saves a lightweight JSON-only snapshot (text/structure/paths — zero media binaries)
 * into `08_scripts/history/<id>.json` (Tauri desktop) or localStorage (browser preview),
 * and prunes oldest entries beyond `maxSnapshots` (0 = unlimited).
 */
export async function createVersionSnapshot(
  opts: CreateVersionSnapshotOptions
): Promise<ProjectVersionMeta> {
  const now = new Date();
  const id = generateVersionId(now);
  const cleanLabel =
    opts.label.trim() ||
    (opts.kind === "auto" ? "Auto Snapshot" : "Manual Version");

  const metaDraft: Omit<ProjectVersionMeta, "sizeBytes"> = {
    id,
    label: cleanLabel,
    kind: opts.kind,
    createdAt: now.toISOString(),
    appVersion: APP_VERSION,
    projectName: opts.projectName,
    counts: computeCounts(opts.data),
  };

  const fullSnapshot: ProjectVersionSnapshot = {
    ...metaDraft,
    sizeBytes: 0,
    data: opts.data,
  };

  const serialized = JSON.stringify(fullSnapshot);
  const sizeBytes = utf8ByteLength(serialized);
  const meta: ProjectVersionMeta = { ...metaDraft, sizeBytes };
  const finalJson = JSON.stringify({ ...fullSnapshot, sizeBytes }, null, 2);

  if (useDiskHistory(opts.projectPath)) {
    await writeTextFile(
      getDiskPath(opts.projectPath!, `${HISTORY_DIR_REL}/${id}.json`),
      finalJson
    );
  } else {
    try {
      window.localStorage.setItem(
        `${HISTORY_BROWSER_SNAP_PREFIX}${id}`,
        finalJson
      );
    } catch {
      // ignore quota errors
    }
  }

  const existing = await listVersionHistory(opts.projectPath);
  let updated = [meta, ...existing];

  const limit =
    typeof opts.maxSnapshots === "number"
      ? opts.maxSnapshots
      : getHistoryRetentionLimit();

  if (limit > 0 && updated.length > limit) {
    const removed = updated.slice(limit);
    updated = updated.slice(0, limit);
    for (const old of removed) {
      await deleteSnapshotBlob(old.id, opts.projectPath);
    }
  }

  await saveVersionIndex(updated, opts.projectPath);
  return meta;
}

/**
 * Loads a single full snapshot JSON from disk (or browser fallback) on demand for restore.
 */
export async function loadVersionSnapshot(
  id: string,
  projectPath?: string | null
): Promise<ProjectVersionSnapshot | null> {
  if (useDiskHistory(projectPath)) {
    try {
      const raw = await readTextFile(
        getDiskPath(projectPath!, `${HISTORY_DIR_REL}/${id}.json`)
      );
      return JSON.parse(raw) as ProjectVersionSnapshot;
    } catch {
      return null;
    }
  }
  try {
    const raw = window.localStorage.getItem(
      `${HISTORY_BROWSER_SNAP_PREFIX}${id}`
    );
    if (!raw) return null;
    return JSON.parse(raw) as ProjectVersionSnapshot;
  } catch {
    return null;
  }
}

export async function deleteVersionSnapshot(
  id: string,
  projectPath?: string | null
): Promise<ProjectVersionMeta[]> {
  await deleteSnapshotBlob(id, projectPath);
  const existing = await listVersionHistory(projectPath);
  const updated = existing.filter((item) => item.id !== id);
  await saveVersionIndex(updated, projectPath);
  return updated;
}

export async function clearAllVersionHistory(
  projectPath?: string | null
): Promise<void> {
  const existing = await listVersionHistory(projectPath);
  for (const item of existing) {
    await deleteSnapshotBlob(item.id, projectPath);
  }
  await saveVersionIndex([], projectPath);
}
