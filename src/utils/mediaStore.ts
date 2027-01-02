import { isTauriRuntime, saveDataUrlAsset, readMediaAsDataUrl, getLocalMediaUrl } from "./tauri";

/**
 * Returns the proper file extension (with leading dot) for a MIME type or data URL.
 */
export function extensionForDataUrl(dataUrl: string, fallback = ".png"): string {
  const match = dataUrl.match(/^data:([^;,]+)/i);
  const mime = (match?.[1] || "").toLowerCase();
  if (mime === "image/png") return ".png";
  if (mime === "image/jpeg" || mime === "image/jpg") return ".jpg";
  if (mime === "image/webp") return ".webp";
  if (mime === "image/gif") return ".gif";
  if (mime === "audio/wav" || mime === "audio/x-wav") return ".wav";
  if (mime === "audio/mpeg" || mime === "audio/mp3") return ".mp3";
  if (mime === "audio/mp4" || mime === "audio/m4a") return ".m4a";
  if (mime === "audio/ogg") return ".ogg";
  if (mime === "video/mp4") return ".mp4";
  if (mime === "video/quicktime") return ".mov";
  if (mime === "video/webm") return ".webm";
  return fallback;
}

/**
 * Normalizes path separators cleanly for joining a root directory with a relative path.
 */
function joinProjectPath(root: string, rel: string): string {
  const cleanRoot = root.trim().replace(/[\\/]+$/, "");
  const cleanRel = rel.trim().replace(/^[\\/]+/, "");
  const sep = cleanRoot.includes("\\") ? "\\" : "/";
  return `${cleanRoot}${sep}${cleanRel.replace(/[\\/]/g, sep)}`;
}

/**
 * Saves a base64 data URL (image, audio, or video) as a real binary file with its
 * proper extension inside `<projectPath>/<folderPath>/<baseName>.<ext>`.
 * Returns the saved absolute file path and relative filename, or `null` when not in Tauri.
 */
export async function saveDataUrlToProjectDisk(
  projectPath: string,
  folderPath: string,
  baseName: string,
  dataUrl: string,
  fallbackExt = ".png"
): Promise<{ filePath: string; fileName: string; relativePath: string } | null> {
  if (!isTauriRuntime() || !projectPath.trim() || !dataUrl.startsWith("data:")) {
    return null;
  }
  const ext = extensionForDataUrl(dataUrl, fallbackExt);
  const cleanFolder = folderPath.replace(/^[\\/]+/, "").replace(/[\\/]+$/, "");
  const cleanBase = baseName.replace(/\.prompt\.txt$/i, "").replace(/\.[a-z0-9]{2,5}$/i, "");
  const fileName = `${cleanBase}${ext}`;
  const relativePath = cleanFolder ? `${cleanFolder}/${fileName}` : fileName;
  const filePath = joinProjectPath(projectPath, relativePath);
  await saveDataUrlAsset(filePath, dataUrl);
  return { filePath, fileName, relativePath };
}

/**
 * Converts a remote HTTP(S) image URL into a data URL via fetch + FileReader.
 */
async function fetchUrlAsDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/**
 * Persists either a `data:` URL or a remote `http(s)://` image URL as a real local
 * file in `<projectPath>/<folderPath>/<baseName>.<ext>`.
 */
export async function persistImageToProjectDisk(
  projectPath: string,
  folderPath: string,
  baseName: string,
  imageUrl: string,
  fallbackExt = ".png"
): Promise<{ filePath: string; fileName: string; relativePath: string; dataUrl: string } | null> {
  if (!isTauriRuntime() || !projectPath.trim() || !imageUrl.trim()) {
    return null;
  }
  let dataUrl: string | null = null;
  if (imageUrl.startsWith("data:")) {
    dataUrl = imageUrl;
  } else if (/^https?:\/\//i.test(imageUrl)) {
    dataUrl = await fetchUrlAsDataUrl(imageUrl);
  }
  if (!dataUrl) return null;
  const saved = await saveDataUrlToProjectDisk(projectPath, folderPath, baseName, dataUrl, fallbackExt);
  if (!saved) return null;
  return { ...saved, dataUrl };
}

/**
 * Resolves the exact local disk path belonging ONLY to this asset record.
 * Never scans folders or substitutes unrelated images.
 */
export function resolveExactAssetDiskPath(
  activeProjectPath: string | null | undefined,
  asset: { imageFilePath?: string; mediaRelativePath?: string } | null | undefined
): string | null {
  if (!asset) return null;
  if (typeof asset.imageFilePath === "string" && asset.imageFilePath.trim()) {
    return asset.imageFilePath.trim();
  }
  if (
    typeof activeProjectPath === "string" &&
    activeProjectPath.trim() &&
    typeof asset.mediaRelativePath === "string" &&
    asset.mediaRelativePath.trim()
  ) {
    return joinProjectPath(activeProjectPath, asset.mediaRelativePath);
  }
  return null;
}

/**
 * Reads an exact saved local asset back as a `data:` URI (fallback when `asset://` fails).
 */
export async function loadLocalAssetDataUrl(
  activeProjectPath: string | null | undefined,
  asset: { imageFilePath?: string; mediaRelativePath?: string } | null | undefined
): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  const diskPath = resolveExactAssetDiskPath(activeProjectPath, asset);
  if (!diskPath) return null;
  try {
    const dataUrl = await readMediaAsDataUrl(diskPath);
    return dataUrl && dataUrl.startsWith("data:") ? dataUrl : null;
  } catch {
    return null;
  }
}

/**
 * Resolves a display URL for an asset stored on disk (via Tauri asset protocol)
 * or falls back directly to an existing data/http URL.
 */
export function resolveMediaDisplayUrl(
  filePath?: string,
  fallbackUrl?: string
): string | undefined {
  if (filePath && isTauriRuntime()) {
    return getLocalMediaUrl(filePath);
  }
  return fallbackUrl;
}
