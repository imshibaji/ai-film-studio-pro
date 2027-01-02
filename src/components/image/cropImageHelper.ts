export interface NormalizedCropRect {
  x: number; // 0..1 relative to rendered image width
  y: number; // 0..1 relative to rendered image height
  w: number; // 0..1
  h: number; // 0..1
}

/**
 * Crops the exact normalized rectangle from an HTMLImageElement using an offscreen
 * canvas at full natural resolution and returns a PNG data URL.
 */
export function exportCroppedPngDataUrl(
  imgEl: HTMLImageElement,
  rect: NormalizedCropRect
): { dataUrl: string; width: number; height: number } | null {
  const natW = imgEl.naturalWidth;
  const natH = imgEl.naturalHeight;
  if (!natW || !natH) return null;

  const sx = Math.max(0, Math.min(natW - 1, Math.round(rect.x * natW)));
  const sy = Math.max(0, Math.min(natH - 1, Math.round(rect.y * natH)));
  const sw = Math.max(1, Math.min(natW - sx, Math.round(rect.w * natW)));
  const sh = Math.max(1, Math.min(natH - sy, Math.round(rect.h * natH)));

  const canvas = document.createElement("canvas");
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  try {
    ctx.drawImage(imgEl, sx, sy, sw, sh, 0, 0, sw, sh);
    const dataUrl = canvas.toDataURL("image/png");
    return { dataUrl, width: sw, height: sh };
  } catch {
    return null;
  }
}

export function triggerDataUrlDownload(dataUrl: string, fileName: string): void {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
