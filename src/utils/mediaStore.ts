import { isTauriRuntime, saveDataUrlAsset, getLocalMediaUrl } from "./tauri";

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
  const cleanRoot = projectPath.replace(/\/+$/, "");
  const cleanFolder = folderPath.replace(/^\/+/, "").replace(/\/+$/, "");
  const cleanBase = baseName.replace(/\.prompt\.txt$/i, "").replace(/\.[a-z0-9]{2,5}$/i, "");
  const fileName = `${cleanBase}${ext}`;
  const relativePath = cleanFolder ? `${cleanFolder}/${fileName}` : fileName;
  const filePath = `${cleanRoot}/${relativePath}`;
  await saveDataUrlAsset(filePath, dataUrl);
  return { filePath, fileName, relativePath };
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
