import { APP_VERSION } from "../types/studio";

export interface GitHubReleaseAsset {
  name: string;
  size: number;
  browser_download_url: string;
}

export interface UpdateCheckResult {
  repo: string;
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  releaseName: string;
  releaseUrl: string;
  publishedAt: string;
  notes: string;
  assets: GitHubReleaseAsset[];
}

const REPO_STORAGE_KEY = "afas_github_repo_v1";
export const DEFAULT_GITHUB_REPO = "imshibaji/ai-film-studio-pro";

export function getSavedGitHubRepo(): string {
  if (typeof window === "undefined") return DEFAULT_GITHUB_REPO;
  try {
    const val = window.localStorage.getItem(REPO_STORAGE_KEY);
    const trimmed = val ? val.trim() : "";
    if (!trimmed || !trimmed.includes("/") || trimmed === "shibajidebnath/ai-film-studio") {
      return DEFAULT_GITHUB_REPO;
    }
    return trimmed;
  } catch {
    return DEFAULT_GITHUB_REPO;
  }
}

export function saveGitHubRepo(repo: string): string {
  const cleaned = repo
    .trim()
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/^\/+|\/+$/g, "");
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(REPO_STORAGE_KEY, cleaned);
    } catch {
      // ignore storage errors
    }
  }
  return cleaned;
}

function normalizeVer(v: string): number[] {
  return v
    .trim()
    .replace(/^v/i, "")
    .split("-")[0]
    .split(".")
    .map((n) => parseInt(n, 10) || 0);
}

export function isNewerVersion(latest: string, current: string): boolean {
  const a = normalizeVer(latest);
  const b = normalizeVer(current);
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i += 1) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    if (av > bv) return true;
    if (av < bv) return false;
  }
  return false;
}

export async function checkGitHubForUpdates(
  repoOverride?: string
): Promise<UpdateCheckResult> {
  const repo = saveGitHubRepo(repoOverride ?? getSavedGitHubRepo());
  if (!repo || !repo.includes("/")) {
    throw new Error("Please enter a valid GitHub repository (owner/repo).");
  }

  const res = await fetch(
    `https://api.github.com/repos/${repo}/releases/latest`,
    {
      headers: {
        Accept: "application/vnd.github+json",
      },
    }
  );

  if (res.status === 404) {
    throw new Error(
      `No published release found on github.com/${repo} yet. Push a tag (e.g. v${APP_VERSION}) to trigger GitHub Actions.`
    );
  }
  if (!res.ok) {
    throw new Error(`GitHub API error (HTTP ${res.status}).`);
  }

  const data = await res.json();
  const tagName = String(data?.tag_name || "").replace(/^v/i, "");
  const assets: GitHubReleaseAsset[] = Array.isArray(data?.assets)
    ? data.assets.map((a: Record<string, unknown>) => ({
        name: String(a.name || ""),
        size: Number(a.size || 0),
        browser_download_url: String(a.browser_download_url || ""),
      }))
    : [];

  return {
    repo,
    currentVersion: APP_VERSION,
    latestVersion: tagName || APP_VERSION,
    hasUpdate: Boolean(tagName) && isNewerVersion(tagName, APP_VERSION),
    releaseName: String(data?.name || `v${tagName}`),
    releaseUrl: String(data?.html_url || `https://github.com/${repo}/releases`),
    publishedAt: data?.published_at
      ? String(data.published_at).slice(0, 10)
      : "",
    notes: String(data?.body || ""),
    assets,
  };
}
