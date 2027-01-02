import { ApiProviderConfig } from "../types/studio";

export const AUTO_UNLOAD_KEY = "afas_auto_unload_local_v1";

export function isAutoUnloadEnabled(): boolean {
  try {
    const raw = localStorage.getItem(AUTO_UNLOAD_KEY);
    if (raw === null) return true; // default ON for optimal local RAM/VRAM
    return raw === "1" || raw === "true";
  } catch {
    return true;
  }
}

export function setAutoUnloadEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_UNLOAD_KEY, enabled ? "1" : "0");
    window.dispatchEvent(new CustomEvent("afas_auto_unload_updated", { detail: enabled }));
  } catch {
    // ignore storage errors
  }
}

function getOrigin(endpoint: string): string {
  try {
    return new URL(endpoint).origin;
  } catch {
    return endpoint.replace(/\/v1\/?.*$/i, "").replace(/\/+$/, "");
  }
}

async function safePost(url: string, body: unknown, timeoutMs = 4000): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export interface UnloadResult {
  providerId: string;
  providerName: string;
  ok: boolean;
  note: string;
}

/**
 * Best-effort unload for a single local AI server (Ollama, LM Studio, ComfyUI, A1111/Forge, TabbyAPI).
 * Cloud APIs are immediately skipped (they do not consume local RAM/VRAM).
 */
export async function unloadLocalProviderModel(
  provider: ApiProviderConfig,
  modelId?: string
): Promise<UnloadResult> {
  const idLower = (provider.id + " " + provider.name).toLowerCase();
  const isLocal =
    provider.tier === "free_local" ||
    /localhost|127\.0\.0\.1|0\.0\.0\.0|ollama|lmstudio|lm studio|comfy|a1111|forge|tabby/i.test(
      idLower + " " + (provider.endpoint || "")
    );

  if (!isLocal) {
    return {
      providerId: provider.id,
      providerName: provider.name,
      ok: true,
      note: "Cloud API (no local RAM/VRAM used)",
    };
  }

  const origin = getOrigin(provider.endpoint || "");
  const model = (modelId || provider.model || "").trim();

  // 1. Ollama: keep_alive: 0 unloads immediately
  if (idLower.includes("ollama")) {
    const ok = await safePost(`${origin}/api/generate`, {
      model: model || undefined,
      prompt: "",
      keep_alive: 0,
    });
    return {
      providerId: provider.id,
      providerName: provider.name,
      ok,
      note: ok ? "Ollama model unloaded" : "Ollama unload endpoint unreachable",
    };
  }

  // 2. LM Studio: REST API v1 unload accepts strictly { instance_id } (NO 'model' key!)
  if (idLower.includes("lm_studio") || idLower.includes("lmstudio") || idLower.includes("lm studio")) {
    let instanceIds: string[] = [];
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 3000);
      const listRes = await fetch(`${origin}/api/v1/models`, { signal: controller.signal });
      clearTimeout(t);
      if (listRes.ok) {
        const data = (await listRes.json()) as {
          models?: Array<{
            key?: string;
            id?: string;
            loaded_instances?: Array<{ id?: string }>;
          }>;
        };
        const models = Array.isArray(data?.models) ? data.models : [];
        for (const m of models) {
          const loaded = Array.isArray(m.loaded_instances) ? m.loaded_instances : [];
          if (loaded.length === 0) continue;
          const matchesTarget =
            !model ||
            m.key === model ||
            m.id === model ||
            loaded.some((li) => li.id === model || (li.id && li.id.includes(model)));
          if (matchesTarget) {
            for (const li of loaded) {
              if (li.id) instanceIds.push(li.id);
            }
          }
        }
      }
    } catch {
      // ignore discovery error; fall back to model id as instance_id
    }
    if (instanceIds.length === 0 && model) {
      instanceIds = [model];
    }
    if (instanceIds.length === 0) {
      return {
        providerId: provider.id,
        providerName: provider.name,
        ok: true,
        note: "No loaded LM Studio model instances found",
      };
    }
    let anyOk = false;
    for (const instId of Array.from(new Set(instanceIds))) {
      const ok = await safePost(`${origin}/api/v1/models/unload`, { instance_id: instId });
      if (ok) anyOk = true;
    }
    return {
      providerId: provider.id,
      providerName: provider.name,
      ok: anyOk,
      note: anyOk
        ? `LM Studio unloaded ${instanceIds.length} instance(s)`
        : "LM Studio could not unload instance (check LM Studio version/logs)",
    };
  }

  // 3. ComfyUI: POST /free
  if (idLower.includes("comfy")) {
    const ok = await safePost(`${origin}/free`, {
      unload_models: true,
      free_memory: true,
    });
    return {
      providerId: provider.id,
      providerName: provider.name,
      ok,
      note: ok ? "ComfyUI VRAM freed" : "ComfyUI /free unreachable",
    };
  }

  // 4. Automatic1111 / Forge: unload-checkpoint
  if (idLower.includes("a1111") || idLower.includes("forge") || idLower.includes("automatic1111")) {
    const ok = await safePost(`${origin}/sdapi/v1/unload-checkpoint`, {});
    return {
      providerId: provider.id,
      providerName: provider.name,
      ok,
      note: ok ? "SD checkpoint unloaded" : "A1111/Forge unload unreachable",
    };
  }

  // 5. TabbyAPI: /v1/model/unload
  if (idLower.includes("tabby")) {
    const ok = await safePost(`${origin}/v1/model/unload`, {});
    return {
      providerId: provider.id,
      providerName: provider.name,
      ok,
      note: ok ? "TabbyAPI model unloaded" : "TabbyAPI unload unreachable",
    };
  }

  return {
    providerId: provider.id,
    providerName: provider.name,
    ok: false,
    note: "No standard unload endpoint for this server",
  };
}

/**
 * Unloads all enabled local AI providers in parallel (best-effort, zero crashes).
 */
export async function unloadAllLocalModels(
  providers: ApiProviderConfig[]
): Promise<UnloadResult[]> {
  const localEnabled = providers.filter(
    (p) =>
      p.enabled &&
      (p.tier === "free_local" ||
        /localhost|127\.0\.0\.1|0\.0\.0\.0|ollama|lmstudio|lm studio|comfy|a1111|forge|tabby/i.test(
          (p.id + " " + p.name + " " + (p.endpoint || "")).toLowerCase()
        ))
  );
  if (localEnabled.length === 0) return [];
  return Promise.all(localEnabled.map((p) => unloadLocalProviderModel(p)));
}
