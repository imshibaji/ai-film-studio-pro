/**
 * Draw Things Live WebSocket + HTTP Fallback Client (v1.2.127)
 *
 * Connects to Draw Things local server over WebSocket (`ws://...`) when
 * available, and gracefully falls back to REST polling (`/sdapi/v1/progress`
 * and `/sdapi/v1/options`) for model discovery and live step preview frames.
 */

export interface DrawThingsProgressSnapshot {
  transport: "websocket" | "http_poll";
  progress: number; // 0..1
  currentStep?: number;
  totalSteps?: number;
  activeModel?: string;
  previewDataUrl?: string;
  rawStatus?: string;
}

export interface DrawThingsModelSyncResult {
  ok: boolean;
  models: string[];
  activeModel?: string;
  message: string;
}

function toWebSocketUrl(httpBase: string): string {
  const clean = (httpBase || "http://localhost:7860").replace(/\/+$/, "");
  if (clean.startsWith("https://")) return clean.replace(/^https:\/\//, "wss://") + "/ws";
  if (clean.startsWith("http://")) return clean.replace(/^http:\/\//, "ws://") + "/ws";
  return `ws://${clean}/ws`;
}

export async function syncDrawThingsModels(
  baseUrl = "http://localhost:7860"
): Promise<DrawThingsModelSyncResult> {
  const root = baseUrl.replace(/\/+$/, "");
  const models: string[] = [];
  let activeModel: string | undefined;

  try {
    const optResp = await fetch(`${root}/sdapi/v1/options`);
    if (optResp.ok) {
      const opt = (await optResp.json()) as any;
      if (opt?.sd_model_checkpoint) activeModel = String(opt.sd_model_checkpoint);
      else if (opt?.model) activeModel = String(opt.model);
    }
  } catch {
    // ignore options failure and still try models list
  }

  try {
    const resp = await fetch(`${root}/sdapi/v1/sd-models`);
    if (resp.ok) {
      const list = (await resp.json()) as any;
      if (Array.isArray(list)) {
        for (const m of list) {
          const title = m?.title || m?.model_name || m?.name;
          if (typeof title === "string" && title.trim()) models.push(title.trim());
        }
      }
    }
  } catch (err) {
    return {
      ok: false,
      models,
      activeModel,
      message: `Draw Things unreachable: ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  if (activeModel && !models.includes(activeModel)) {
    models.unshift(activeModel);
  }

  return {
    ok: models.length > 0 || Boolean(activeModel),
    models,
    activeModel,
    message:
      models.length > 0
        ? `Synced ${models.length} model(s)${activeModel ? ` · Active: ${activeModel}` : ""}`
        : activeModel
        ? `Active model: ${activeModel}`
        : "Connected, no model list returned.",
  };
}

/**
 * Subscribe to live generation progress & preview frames from Draw Things.
 * Tries WebSocket first; automatically switches to HTTP polling if WS fails/closes.
 * Returns an unsubscribe cleanup function.
 */
export function subscribeDrawThingsProgress(
  baseUrl: string,
  onProgress: (snap: DrawThingsProgressSnapshot) => void,
  pollIntervalMs = 900
): () => void {
  const root = (baseUrl || "http://localhost:7860").replace(/\/+$/, "");
  let disposed = false;
  let ws: WebSocket | null = null;
  let pollTimer: number | null = null;

  const startHttpPolling = () => {
    if (disposed || pollTimer !== null) return;
    pollTimer = window.setInterval(async () => {
      if (disposed) return;
      try {
        const resp = await fetch(`${root}/sdapi/v1/progress`);
        if (!resp.ok) return;
        const data = (await resp.json()) as any;
        const prog = typeof data?.progress === "number" ? Math.max(0, Math.min(1, data.progress)) : 0;
        const imgRaw = typeof data?.current_image === "string" ? data.current_image : "";
        const previewDataUrl = imgRaw
          ? imgRaw.startsWith("data:")
            ? imgRaw
            : `data:image/png;base64,${imgRaw}`
          : undefined;
        onProgress({
          transport: "http_poll",
          progress: prog,
          currentStep: data?.state?.sampling_step,
          totalSteps: data?.state?.sampling_steps,
          previewDataUrl,
          rawStatus: data?.state?.job || undefined,
        });
      } catch {
        // silent retry while server is busy
      }
    }, pollIntervalMs);
  };

  try {
    ws = new WebSocket(toWebSocketUrl(root));
    const fallbackTimeout = window.setTimeout(() => {
      if (!disposed && ws && ws.readyState !== WebSocket.OPEN) {
        try {
          ws.close();
        } catch {
          // ignore
        }
        startHttpPolling();
      }
    }, 1500);

    ws.onopen = () => {
      window.clearTimeout(fallbackTimeout);
    };

    ws.onmessage = (evt) => {
      if (disposed) return;
      try {
        const msg = JSON.parse(String(evt.data || "{}")) as any;
        const prog =
          typeof msg?.progress === "number" ? Math.max(0, Math.min(1, msg.progress)) : 0;
        const rawImg = msg?.current_image || msg?.preview || "";
        const previewDataUrl =
          typeof rawImg === "string" && rawImg
            ? rawImg.startsWith("data:")
              ? rawImg
              : `data:image/png;base64,${rawImg}`
            : undefined;
        onProgress({
          transport: "websocket",
          progress: prog,
          currentStep: msg?.step ?? msg?.state?.sampling_step,
          totalSteps: msg?.total_steps ?? msg?.state?.sampling_steps,
          activeModel: msg?.model || undefined,
          previewDataUrl,
          rawStatus: msg?.status || undefined,
        });
      } catch {
        // ignore non-JSON WS keepalives
      }
    };

    ws.onerror = () => {
      window.clearTimeout(fallbackTimeout);
      startHttpPolling();
    };

    ws.onclose = () => {
      window.clearTimeout(fallbackTimeout);
      startHttpPolling();
    };
  } catch {
    startHttpPolling();
  }

  return () => {
    disposed = true;
    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
    if (ws) {
      try {
        ws.close();
      } catch {
        // ignore
      }
      ws = null;
    }
  };
}
