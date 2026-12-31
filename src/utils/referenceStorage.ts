import {
  FilmConceptFromRefs,
  ReferenceGroup,
  ReferenceItem,
  ReferenceScope,
  ReferencesIndex,
} from "../types/references";
import { isTauriRuntime, readTextFile, writeTextFile } from "./tauri";

const INDEX_REL_PATH = "09_references/references_index.json";
const CONCEPT_REL_PATH = "09_references/film_concept_from_refs.json";

function storageKey(projectPath?: string): string {
  const suffix = (projectPath || "browser_default").replace(/[^a-zA-Z0-9_-]/g, "_").slice(-60);
  return `afas_references_index_v1_${suffix}`;
}

function conceptStorageKey(projectPath?: string): string {
  const suffix = (projectPath || "browser_default").replace(/[^a-zA-Z0-9_-]/g, "_").slice(-60);
  return `afas_references_concept_v1_${suffix}`;
}

export function joinPath(base: string, rel: string): string {
  const sep = base.includes("\\") ? "\\" : "/";
  const cleanBase = base.replace(/[\\/]+$/, "");
  const cleanRel = rel.replace(/^[\\/]+/, "").replace(/\//g, sep);
  return `${cleanBase}${sep}${cleanRel}`;
}

export function createEmptyReferencesIndex(): ReferencesIndex {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    items: [],
  };
}

export async function loadReferencesIndex(projectPath?: string): Promise<ReferencesIndex> {
  if (isTauriRuntime() && projectPath?.trim()) {
    try {
      const raw = await readTextFile(joinPath(projectPath, INDEX_REL_PATH));
      const parsed = JSON.parse(raw) as ReferencesIndex;
      if (parsed && Array.isArray(parsed.items)) {
        return parsed;
      }
    } catch {
      // Index file does not exist yet — fall back to localStorage or empty
    }
  }
  try {
    const raw = localStorage.getItem(storageKey(projectPath));
    if (raw) {
      const parsed = JSON.parse(raw) as ReferencesIndex;
      if (parsed && Array.isArray(parsed.items)) return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return createEmptyReferencesIndex();
}

export async function saveReferencesIndex(
  index: ReferencesIndex,
  projectPath?: string
): Promise<void> {
  const payload: ReferencesIndex = {
    ...index,
    updatedAt: new Date().toISOString(),
  };
  const json = JSON.stringify(payload, null, 2);

  try {
    localStorage.setItem(storageKey(projectPath), json);
  } catch {
    // Ignore quota errors in browser mode
  }

  if (isTauriRuntime() && projectPath?.trim()) {
    try {
      await writeTextFile(joinPath(projectPath, INDEX_REL_PATH), json);
    } catch {
      // Ignore write error if folder is read-only
    }
  }
}

export async function saveAnalysisCache(
  item: ReferenceItem,
  projectPath?: string
): Promise<void> {
  if (!item.analysis) return;
  if (isTauriRuntime() && projectPath?.trim()) {
    try {
      const cachePath = joinPath(projectPath, `09_references/analysis_cache/${item.id}.json`);
      await writeTextFile(cachePath, JSON.stringify(item.analysis, null, 2));
    } catch {
      // Ignore cache write errors
    }
  }
}

export async function saveConceptFromRefs(
  concept: FilmConceptFromRefs,
  projectPath?: string
): Promise<void> {
  const json = JSON.stringify(concept, null, 2);
  try {
    localStorage.setItem(conceptStorageKey(projectPath), json);
  } catch {
    // Ignore quota errors
  }
  if (isTauriRuntime() && projectPath?.trim()) {
    try {
      await writeTextFile(joinPath(projectPath, CONCEPT_REL_PATH), json);
    } catch {
      // Ignore write errors
    }
  }
}

export async function loadConceptFromRefs(
  projectPath?: string
): Promise<FilmConceptFromRefs | null> {
  if (isTauriRuntime() && projectPath?.trim()) {
    try {
      const raw = await readTextFile(joinPath(projectPath, CONCEPT_REL_PATH));
      return JSON.parse(raw) as FilmConceptFromRefs;
    } catch {
      // Not created yet
    }
  }
  try {
    const raw = localStorage.getItem(conceptStorageKey(projectPath));
    return raw ? (JSON.parse(raw) as FilmConceptFromRefs) : null;
  } catch {
    return null;
  }
}

/**
 * Returns enabled references matching a requested scope (plus global references).
 */
export function filterActiveReferences(
  items: ReferenceItem[],
  opts?: {
    groups?: ReferenceGroup[];
    scope?: ReferenceScope;
    targetId?: string;
  }
): ReferenceItem[] {
  return items.filter((item) => {
    if (!item.enabled) return false;
    if (opts?.groups && !opts.groups.includes(item.group)) return false;
    if (!opts?.scope || item.scope === "global") return true;
    if (opts.scope === "scene") {
      return item.scope === "scene" && (!opts.targetId || item.targetId === opts.targetId);
    }
    return (
      (item.scope === "shot" && (!opts.targetId || item.targetId === opts.targetId)) ||
      (item.scope === "scene" && Boolean(item.targetId) && opts.targetId?.startsWith(item.targetId || ""))
    );
  });
}

/**
 * Builds a pure English prompt conditioning block from active references
 * following the Direct Literal Translation Lock (visual tokens only).
 */
export function buildReferencePromptBlock(
  items: ReferenceItem[],
  opts?: {
    groups?: ReferenceGroup[];
    scope?: ReferenceScope;
    targetId?: string;
  }
): string {
  const active = filterActiveReferences(items, opts).filter(
    (r) => r.analysis?.englishPromptTokens?.trim() || r.userNotes?.trim()
  );
  if (active.length === 0) return "";
  const lines = active.map((ref) => {
    const token = (ref.analysis?.englishPromptTokens || ref.userNotes || "").trim();
    const w = Math.round(ref.weight * 100);
    return `- [${ref.group.toUpperCase()} | ${ref.role} | weight ${w}%]: ${token}`;
  });
  return `REFERENCE CONDITIONING (follow weights & roles strictly):\n${lines.join("\n")}`;
}

/**
 * Returns direct disk/preview paths for image/video frame attachments to send to Image/Video APIs.
 */
export function getAttachedReferenceMediaPaths(
  items: ReferenceItem[],
  groups: ReferenceGroup[] = ["image", "video"]
): string[] {
  const paths: string[] = [];
  for (const item of items) {
    if (!item.enabled || !groups.includes(item.group)) continue;
    if (item.group === "image") {
      const p = item.diskPath || item.previewUrl;
      if (p) paths.push(p);
    } else if (item.group === "video" && item.extractedFrames && item.extractedFrames.length > 0) {
      paths.push(item.extractedFrames[0]);
    }
  }
  return paths;
}
