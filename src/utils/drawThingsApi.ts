import { ApiProviderConfig } from "../types/studio";
import { isLocalhostUrl, isTauriRuntime, localHttpRequest } from "./tauri";

async function dtRequest(
  url: string,
  method: "GET" | "POST",
  body?: string,
  timeoutSecs = 60
): Promise<{ ok: boolean; status: number; body: string }> {
  if (isTauriRuntime() && isLocalhostUrl(url)) {
    const r = await localHttpRequest(url, method, body, timeoutSecs);
    return { ok: r.status >= 200 && r.status < 300, status: r.status, body: r.body };
  }
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body,
  });
  const text = await res.text();
  return { ok: res.ok, status: res.status, body: text };
}

export interface DrawThingsModelInfo {
  id: string;
  label: string;
  details?: string;
}

export interface DrawThingsGenerateParams {
  provider: ApiProviderConfig;
  model?: string;
  prompt: string;
  negativePrompt?: string;
  size?: string;
  steps?: number;
  cfgScale?: number;
  seed?: number;
  genMode?: "txt2img" | "img2img";
  refImageDataUrl?: string;
  refStrength?: number;
}

export const DRAW_THINGS_ACTIVE_SENTINEL = "active";

/**
 * Returns true if the provider targets a local Draw Things macOS HTTP API server.
 */
export function isDrawThingsProvider(
  provider: ApiProviderConfig | null | undefined
): boolean {
  if (!provider) return false;
  if (provider.id === "draw_things_local") return true;
  const ep = (provider.endpoint || "").toLowerCase();
  const name = (provider.name || "").toLowerCase();
  return (
    name.includes("draw things") ||
    ep.includes("/sdapi/v1") ||
    ep.includes("127.0.0.1:7860") ||
    ep.includes("localhost:7860")
  );
}

/**
 * Normalizes a Draw Things endpoint down to its HTTP origin (e.g. http://127.0.0.1:7860).
 */
export function getDrawThingsOrigin(endpoint: string): string {
  const cleaned = endpoint.trim().replace(/\/+$/, "");
  try {
    return new URL(cleaned).origin;
  } catch {
    return cleaned
      .replace(/\/sdapi\/v1.*$/i, "")
      .replace(/\/mcp$/i, "")
      .replace(/\/v1$/i, "");
  }
}

function parseWidthHeight(size?: string): { width: number; height: number } {
  if (size && /^\d+x\d+$/i.test(size.trim())) {
    const [w, h] = size.trim().toLowerCase().split("x").map(Number);
    if (w >= 256 && h >= 256) return { width: w, height: h };
  }
  return { width: 1024, height: 1024 };
}

function stripDataUrlPrefix(dataUrl: string): string {
  const idx = dataUrl.indexOf(",");
  const raw = dataUrl.startsWith("data:") && idx !== -1
    ? dataUrl.slice(idx + 1)
    : dataUrl;
  return raw.replace(/\s+/g, "");
}

/**
 * Resizes/cover-crops a data URL onto an offscreen canvas at exact (targetWidth x targetHeight)
 * so Draw Things /sdapi/v1/img2img never rejects init_images[0] with HTTP 422 dimension mismatch.
 * Uses smart upper-biased vertical crop (0.18) so faces and heads stay framed cleanly.
 */
async function fitDataUrlToExactSize(
  dataUrl: string,
  targetWidth?: number,
  targetHeight?: number
): Promise<string> {
  if (
    !targetWidth ||
    !targetHeight ||
    targetWidth <= 0 ||
    targetHeight <= 0 ||
    typeof document === "undefined" ||
    typeof Image === "undefined"
  ) {
    return dataUrl;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const sw = img.naturalWidth || img.width;
      const sh = img.naturalHeight || img.height;
      if (!sw || !sh || (sw === targetWidth && sh === targetHeight)) {
        resolve(dataUrl);
        return;
      }
      try {
        const canvas = document.createElement("canvas");
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        const srcRatio = sw / sh;
        const dstRatio = targetWidth / targetHeight;
        let sx = 0;
        let sy = 0;
        let srcW = sw;
        let srcH = sh;
        if (srcRatio > dstRatio) {
          // Source is wider than target -> crop left/right evenly
          srcW = sh * dstRatio;
          sx = Math.max(0, (sw - srcW) / 2);
        } else if (srcRatio < dstRatio) {
          // Source is taller than target (e.g. portrait face ref -> 16:9) -> keep head/face framed
          srcH = sw / dstRatio;
          sy = Math.max(0, (sh - srcH) * 0.18);
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, sx, sy, srcW, srcH, 0, 0, targetWidth, targetHeight);
        resolve(canvas.toDataURL("image/png"));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/**
 * Resolves any img2img reference (data URL, Tauri asset:// URL, local disk path, or http URL),
 * resizes/crops to exact (targetWidth x targetHeight), and returns clean raw base64 bytes
 * so Draw Things never rejects init_images[0] with HTTP 422.
 */
async function resolveRefImageBase64(
  refUrl: string,
  targetWidth?: number,
  targetHeight?: number
): Promise<string> {
  const trimmed = refUrl.trim();
  if (!trimmed) throw new Error("Reference image is empty.");

  let dataUrl = "";
  if (trimmed.startsWith("data:")) {
    dataUrl = trimmed;
  } else if (
    isTauriRuntime() &&
    (trimmed.startsWith("/") ||
      trimmed.startsWith("asset://") ||
      trimmed.includes("asset.localhost"))
  ) {
    let fsPath = trimmed;
    if (trimmed.startsWith("asset://") || trimmed.includes("asset.localhost")) {
      try {
        const u = new URL(trimmed);
        fsPath = decodeURIComponent(u.pathname);
      } catch {
        // leave as-is and let fetch fallback handle it
      }
    }
    if (fsPath.startsWith("/")) {
      const { readMediaAsDataUrl } = await import("./tauri");
      dataUrl = await readMediaAsDataUrl(fsPath);
    }
  }

  if (!dataUrl) {
    // Fallback: fetch blob and convert to data URL
    const res = await fetch(trimmed);
    if (!res.ok) {
      throw new Error(`Could not load reference image for img2img (HTTP ${res.status}).`);
    }
    const blob = await res.blob();
    dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const out = typeof reader.result === "string" ? reader.result : "";
        if (!out) return reject(new Error("Failed to encode reference image as base64."));
        resolve(out);
      };
      reader.onerror = () => reject(new Error("Failed to read reference image bytes."));
      reader.readAsDataURL(blob);
    });
  }

  const fittedDataUrl = await fitDataUrlToExactSize(dataUrl, targetWidth, targetHeight);
  return stripDataUrlPrefix(fittedDataUrl);
}

/**
 * Extracts the active model filename from Draw Things' WelcomeResponse / options JSON.
 * Checks common keys first, then falls back to scanning for any `.ckpt` / `.safetensors` value.
 */
function extractDrawThingsModelName(data: Record<string, unknown>): string {
  const candidateKeys = [
    "model",
    "sd_model_checkpoint",
    "model_file",
    "model_name",
    "checkpoint",
    "active_model",
  ];
  for (const key of candidateKeys) {
    const val = data[key];
    if (typeof val === "string" && val.trim()) return val.trim();
  }
  // Check nested `config` or `parameters` objects if present
  for (const nestedKey of ["config", "parameters", "options"]) {
    const nested = data[nestedKey];
    if (nested && typeof nested === "object") {
      const found = extractDrawThingsModelName(nested as Record<string, unknown>);
      if (found) return found;
    }
  }
  // Fallback: find any string value ending in .ckpt or .safetensors
  for (const val of Object.values(data)) {
    if (
      typeof val === "string" &&
      /\.(ckpt|safetensors)$/i.test(val.trim())
    ) {
      return val.trim();
    }
  }
  return "";
}

/**
 * Checks Draw Things HTTP API status and reads the currently active model from
 * GET /sdapi/v1/options (fallback GET /).
 * Always returns a usable entry when Draw Things responds HTTP 200 so Image Generation
 * never fails with "0 models returned by /models".
 */
export async function fetchDrawThingsActiveModel(
  provider: ApiProviderConfig,
  onStatus?: (msg: string) => void
): Promise<DrawThingsModelInfo[]> {
  const origin = getDrawThingsOrigin(provider.endpoint || "http://127.0.0.1:7860");
  onStatus?.(`Checking Draw Things HTTP server @ ${origin}...`);

  let data: Record<string, unknown> | null = null;
  let respondedOk = false;
  let lastErr: Error | null = null;

  for (const path of ["/sdapi/v1/options", "/"]) {
    try {
      const res = await dtRequest(`${origin}${path}`, "GET", undefined, 10);
      if (res.ok) {
        respondedOk = true;
        const json = (() => {
          try { return JSON.parse(res.body); } catch { return null; }
        })();
        if (json && typeof json === "object") {
          data = json as Record<string, unknown>;
          break;
        }
      } else {
        lastErr = new Error(`HTTP ${res.status}`);
      }
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error(String(err));
    }
  }

  if (!respondedOk) {
    throw new Error(
      `Draw Things HTTP API unreachable at ${origin} (${lastErr?.message || "connection failed"}). In Draw Things: Settings → API Server → Server Online: ON, Protocol: HTTP, Port: 7860, Bridge Mode: OFF.`
    );
  }

  const rawModel = data ? extractDrawThingsModelName(data) : "";
  const metaParts: string[] = [];
  if (data) {
    if (typeof data.sampler === "string" && data.sampler.trim()) metaParts.push(data.sampler.trim());
    if (typeof data.steps === "number") metaParts.push(`${data.steps} steps`);
    if (typeof data.width === "number" && typeof data.height === "number") {
      metaParts.push(`${data.width}×${data.height}`);
    }
  }
  const detailSuffix = metaParts.length > 0 ? ` · ${metaParts.join(" · ")}` : "";

  if (!rawModel) {
    const keysHint = data ? Object.keys(data).slice(0, 6).join(", ") : "no JSON body";
    onStatus?.(`Draw Things HTTP API online @ ${origin} — using active UI model.`);
    return [
      {
        id: DRAW_THINGS_ACTIVE_SENTINEL,
        label: `Active Draw Things UI Model${detailSuffix}`,
        details: `Server online @ ${origin} (keys: ${keysHint}). No explicit model filename returned; generates with whichever model is active in Draw Things UI.`,
      },
    ];
  }

  const info: DrawThingsModelInfo = {
    id: rawModel,
    label: `${rawModel} (Active in Draw Things)`,
    details: `Currently active in Draw Things UI${detailSuffix}. HTTP API only reports the active model; switch models inside Draw Things UI or enter an exact .ckpt filename.`,
  };
  onStatus?.(`Draw Things online @ ${origin} — active model: ${rawModel}`);
  return [info];
}

/**
 * Generates an image via Draw Things' free local HTTP API:
 * POST {origin}/sdapi/v1/txt2img or POST {origin}/sdapi/v1/img2img.
 * Omits `model` when blank or set to the "active" sentinel so Draw Things uses
 * whichever model is currently selected in the Draw Things UI.
 */
export async function generateWithDrawThings(
  params: DrawThingsGenerateParams
): Promise<string> {
  const {
    provider,
    model,
    prompt,
    negativePrompt,
    size,
    steps = 20,
    cfgScale = 7,
    seed,
    genMode = "txt2img",
    refImageDataUrl,
    refStrength = 0.65,
  } = params;

  const origin = getDrawThingsOrigin(provider.endpoint || "http://127.0.0.1:7860");
  const isImg2Img = genMode === "img2img" && Boolean(refImageDataUrl);
  const url = `${origin}/sdapi/v1/${isImg2Img ? "img2img" : "txt2img"}`;
  const { width, height } = parseWidthHeight(size);

  const payload: Record<string, unknown> = {
    prompt,
    negative_prompt: negativePrompt?.trim() || "",
    width,
    height,
    steps,
    guidance_scale: cfgScale,
    seed: typeof seed === "number" && Number.isFinite(seed) ? seed : -1,
  };

  const trimmedModel = (model || "").trim();
  if (trimmedModel && trimmedModel !== DRAW_THINGS_ACTIVE_SENTINEL) {
    payload.model = trimmedModel;
  }

  if (isImg2Img && refImageDataUrl) {
    payload.init_images = [await resolveRefImageBase64(refImageDataUrl, width, height)];
    payload.denoising_strength = refStrength;
  }

  const startedAt = Date.now();
  const res = await dtRequest(url, "POST", JSON.stringify(payload), 600);
  if (res.ok) recordDrawThingsDuration(Date.now() - startedAt);

  if (!res.ok) {
    throw new Error(
      `Draw Things HTTP ${res.status}${res.body ? `: ${res.body.slice(0, 180)}` : ""}`
    );
  }

  let data: Record<string, unknown>;
  try {
    data = JSON.parse(res.body) as Record<string, unknown>;
  } catch {
    throw new Error("Draw Things HTTP API returned non-JSON response.");
  }
  const firstImg = Array.isArray(data?.images) ? data.images[0] : null;
  if (typeof firstImg === "string" && firstImg.trim()) {
    return firstImg.startsWith("data:")
      ? firstImg
      : `data:image/png;base64,${firstImg}`;
  }
  throw new Error("Draw Things HTTP API responded but returned no image data.");
}

export const DRAW_THINGS_LAST_MS_KEY = "afas_drawthings_last_ms_v1";

export function recordDrawThingsDuration(ms: number): void {
  try {
    if (ms > 500 && Number.isFinite(ms)) {
      localStorage.setItem(DRAW_THINGS_LAST_MS_KEY, String(Math.round(ms)));
    }
  } catch {}
}

export function getLastDrawThingsDurationMs(): number | null {
  try {
    const raw = Number(localStorage.getItem(DRAW_THINGS_LAST_MS_KEY));
    return Number.isFinite(raw) && raw > 500 ? raw : null;
  } catch {
    return null;
  }
}

export async function checkDrawThingsTransports(
  endpoint = "http://127.0.0.1:7860"
): Promise<{ http7860: boolean; grpc7859: boolean }> {
  const { checkLocalPort } = await import("./tauri");
  const origin = getDrawThingsOrigin(endpoint);
  let httpPort = 7860;
  try {
    const u = new URL(origin);
    if (u.port) httpPort = Number(u.port) || 7860;
  } catch {}
  const [http7860, grpc7859] = await Promise.all([
    checkLocalPort("127.0.0.1", httpPort, 500),
    checkLocalPort("127.0.0.1", 7859, 500),
  ]);
  return { http7860, grpc7859 };
}

/**
 * Best-effort cancel for an active Draw Things generation.
 * Tries POST /sdapi/v1/interrupt, POST /interrupt, and POST /sdapi/v1/skip.
 * Returns true if the server returned 2xx, false otherwise.
 */
export async function interruptDrawThings(provider: ApiProviderConfig): Promise<boolean> {
  const origin = getDrawThingsOrigin(provider.endpoint || "http://127.0.0.1:7860");
  for (const path of ["/sdapi/v1/interrupt", "/interrupt", "/sdapi/v1/skip"]) {
    try {
      const res = await dtRequest(`${origin}${path}`, "POST", "{}", 5);
      if (res.ok) return true;
    } catch {
      // Try next candidate endpoint
    }
  }
  return false;
}
