/**
 * Unified Provider Adapter & Capabilities Registry (v1.2.127)
 *
 * Single source of truth across Image, Audio, and Video studios describing:
 * - Transport / Execution mode ("sync" | "async_poll" | "socket_http" | "prompt_only")
 * - Feature capabilities (LoRA, negative prompt, live preview, voice ID, instrumental, model discovery)
 * - 1-click live connection & health test (`testProviderConnection`)
 */

import { ApiProviderConfig } from "../types/studio";

export type AdapterExecutionMode = "sync" | "async_poll" | "socket_http" | "prompt_only";

export interface ProviderCapabilities {
  adapterId: string;
  mode: AdapterExecutionMode;
  requiresApiKey: boolean;
  supportsLivePreview: boolean;
  supportsModelDiscovery: boolean;
  supportsNegativePrompt: boolean;
  supportsLora: boolean;
  supportsVoiceId: boolean;
  supportsInstrumental: boolean;
  supportsTrackTitle: boolean;
  supportsRefImage: boolean;
  modeBadge: string;
  noteEn: string;
  noteBn: string;
}

export interface ProviderTestResult {
  ok: boolean;
  latencyMs: number;
  statusCode?: number;
  modelsFound: string[];
  message: string;
}

export function getProviderCapabilities(provider?: ApiProviderConfig | null): ProviderCapabilities {
  if (!provider) {
    return {
      adapterId: "none",
      mode: "prompt_only",
      requiresApiKey: false,
      supportsLivePreview: false,
      supportsModelDiscovery: false,
      supportsNegativePrompt: false,
      supportsLora: false,
      supportsVoiceId: false,
      supportsInstrumental: false,
      supportsTrackTitle: false,
      supportsRefImage: false,
      modeBadge: "NONE",
      noteEn: "No active provider selected.",
      noteBn: "কোনো প্রোভাইডার সিলেক্ট করা হয়নি।",
    };
  }

  const id = (provider.id || "").toLowerCase();
  const cat = provider.category;
  const isLocal = provider.tier === "free_local" || /localhost|127\.0\.0\.1/.test(provider.endpoint || "");

  // Image: Draw Things (Socket + HTTP progress fallback)
  if (id.includes("draw_things") || id.includes("drawthings")) {
    return {
      adapterId: "draw_things_socket_http",
      mode: "socket_http",
      requiresApiKey: false,
      supportsLivePreview: true,
      supportsModelDiscovery: true,
      supportsNegativePrompt: true,
      supportsLora: true,
      supportsVoiceId: false,
      supportsInstrumental: false,
      supportsTrackTitle: false,
      supportsRefImage: true,
      modeBadge: "SOCKET + HTTP",
      noteEn: "Supports WebSocket live stream with automatic HTTP /sdapi/v1/progress fallback & model sync.",
      noteBn: "WebSocket লাইভ স্ট্রিম + HTTP /sdapi/v1/progress ফ্যালব্যাক ও মডেল সিঙ্ক সাপোর্ট করে।",
    };
  }

  // Image: Local A1111 / Forge / ComfyUI
  if (cat === "image" && isLocal) {
    return {
      adapterId: "local_sd_http",
      mode: "sync",
      requiresApiKey: false,
      supportsLivePreview: true,
      supportsModelDiscovery: true,
      supportsNegativePrompt: true,
      supportsLora: true,
      supportsVoiceId: false,
      supportsInstrumental: false,
      supportsTrackTitle: false,
      supportsRefImage: true,
      modeBadge: "LOCAL SYNC",
      noteEn: "Local image engine — supports LoRA, negative prompt, and model discovery.",
      noteBn: "লোকাল ইমেজ ইঞ্জিন — LoRA, নেগেটিভ প্রম্পট ও মডেল সিঙ্ক সাপোর্ট করে।",
    };
  }

  // Audio: Suno AI Gateway (async poll)
  if (id === "suno_audio") {
    return {
      adapterId: "suno_async_poll",
      mode: "async_poll",
      requiresApiKey: true,
      supportsLivePreview: true,
      supportsModelDiscovery: false,
      supportsNegativePrompt: false,
      supportsLora: false,
      supportsVoiceId: false,
      supportsInstrumental: true,
      supportsTrackTitle: true,
      supportsRefImage: false,
      modeBadge: "ASYNC POLL",
      noteEn: "Submits song/score job & polls gateway until MP3 audio is ready.",
      noteBn: "গান/মিউজিক জব সাবমিট করে MP3 রেডি না হওয়া পর্যন্ত পোলিং করে।",
    };
  }

  // Audio: ElevenLabs (sync MP3)
  if (id === "elevenlabs") {
    return {
      adapterId: "elevenlabs_sync",
      mode: "sync",
      requiresApiKey: true,
      supportsLivePreview: true,
      supportsModelDiscovery: true,
      supportsNegativePrompt: false,
      supportsLora: false,
      supportsVoiceId: true,
      supportsInstrumental: false,
      supportsTrackTitle: false,
      supportsRefImage: false,
      modeBadge: "CLOUD SYNC",
      noteEn: "Direct MP3 voiceover synthesis with customizable Voice ID.",
      noteBn: "কাস্টম Voice ID দিয়ে সরাসরি MP3 ভয়েসওভার সিন্থেসিস করে।",
    };
  }

  // Audio: Cartesia Sonic (sync bytes)
  if (id === "cartesia_sonic") {
    return {
      adapterId: "cartesia_sync",
      mode: "sync",
      requiresApiKey: true,
      supportsLivePreview: true,
      supportsModelDiscovery: false,
      supportsNegativePrompt: false,
      supportsLora: false,
      supportsVoiceId: true,
      supportsInstrumental: false,
      supportsTrackTitle: false,
      supportsRefImage: false,
      modeBadge: "LOW-LATENCY SYNC",
      noteEn: "Low-latency expressive TTS audio stream.",
      noteBn: "লো-লেটেন্সি এক্সপ্রেসিভ ভয়েসওভার স্ট্রিম।",
    };
  }

  // Audio: Local Voicebox / LocalAI / XTTS / MLX-Audio / MusicGen
  if (cat === "voice" || cat === "music" || (cat as string) === "sfx") {
    return {
      adapterId: isLocal ? "local_audio_http" : "openai_audio_compat",
      mode: "sync",
      requiresApiKey: !isLocal,
      supportsLivePreview: true,
      supportsModelDiscovery: isLocal,
      supportsNegativePrompt: false,
      supportsLora: false,
      supportsVoiceId: cat === "voice",
      supportsInstrumental: cat === "music",
      supportsTrackTitle: cat === "music",
      supportsRefImage: false,
      modeBadge: isLocal ? "LOCAL HTTP" : "SYNC API",
      noteEn: isLocal
        ? "Local audio endpoint (Voicebox / LocalAI / XTTS / MLX-Audio / MusicGen)."
        : "OpenAI-compatible audio speech/generation endpoint.",
      noteBn: isLocal
        ? "লোকাল অডিও সার্ভার (Voicebox / LocalAI / XTTS / MLX-Audio / MusicGen)।"
        : "OpenAI-কম্প্যাটিবল অডিও জেনারেশন এন্ডপয়েন্ট।",
    };
  }

  // Video: Cloud / Local async polling
  if (cat === "video") {
    return {
      adapterId: isLocal ? "local_video_http" : "video_async_poll",
      mode: "async_poll",
      requiresApiKey: !isLocal,
      supportsLivePreview: true,
      supportsModelDiscovery: isLocal,
      supportsNegativePrompt: true,
      supportsLora: isLocal,
      supportsVoiceId: false,
      supportsInstrumental: false,
      supportsTrackTitle: false,
      supportsRefImage: true,
      modeBadge: isLocal ? "LOCAL ASYNC" : "ASYNC POLL",
      noteEn: "Video generation with start-frame conditioning & async status polling.",
      noteBn: "স্টার্ট-ফ্রেম কন্ডিশনিং ও অ্যাসিঙ্ক স্ট্যাটাস পোলিংসহ ভিডিও জেনারেশন।",
    };
  }

  // Cloud Image / LLM default
  return {
    adapterId: cat === "image" ? "cloud_image_sync" : "llm_chat",
    mode: "sync",
    requiresApiKey: !isLocal,
    supportsLivePreview: cat === "image",
    supportsModelDiscovery: true,
    supportsNegativePrompt: false,
    supportsLora: false,
    supportsVoiceId: false,
    supportsInstrumental: false,
    supportsTrackTitle: false,
    supportsRefImage: cat === "image",
    modeBadge: isLocal ? "LOCAL SYNC" : "CLOUD SYNC",
    noteEn: "Standard REST API adapter.",
    noteBn: "স্ট্যান্ডার্ড REST API অ্যাডাপ্টার।",
  };
}

/**
 * Unified 1-click connection probe usable from API Hub, Image, Audio, and Video studios.
 */
export async function testProviderConnection(
  provider: ApiProviderConfig,
  timeoutMs = 6000
): Promise<ProviderTestResult> {
  const start = performance.now();
  const baseUrl = (provider.endpoint || "").replace(/\/+$/, "");
  if (!baseUrl) {
    return { ok: false, latencyMs: 0, modelsFound: [], message: "Endpoint URL is empty." };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const probePaths =
    provider.id.includes("draw_things") || provider.id.includes("drawthings")
      ? ["/sdapi/v1/sd-models", "/sdapi/v1/options", "/"]
      : provider.id === "elevenlabs"
      ? ["/models", "/voices"]
      : provider.id === "voicebox_local"
      ? ["/health", "/profiles", "/v1/models", "/"]
      : ["/models", "/v1/models", "/health", "/"];

  const headers: Record<string, string> = {};
  if (provider.apiKey?.trim()) {
    if (provider.id === "elevenlabs") {
      headers["xi-api-key"] = provider.apiKey.trim();
    } else if (provider.id === "cartesia_sonic") {
      headers["X-API-Key"] = provider.apiKey.trim();
    } else {
      headers["Authorization"] = `Bearer ${provider.apiKey.trim()}`;
    }
  }

  try {
    let lastStatus: number | undefined;
    for (const path of probePaths) {
      const target = path === "/" ? baseUrl : `${baseUrl}${path}`;
      try {
        const resp = await fetch(target, { method: "GET", headers, signal: controller.signal });
        lastStatus = resp.status;
        if (resp.ok) {
          const latencyMs = Math.round(performance.now() - start);
          const modelsFound: string[] = [];
          try {
            const data = await resp.json();
            if (Array.isArray(data)) {
              for (const item of data.slice(0, 12)) {
                const name = item?.title || item?.model_name || item?.name || item?.id;
                if (typeof name === "string" && name.trim()) modelsFound.push(name.trim());
              }
            } else if (Array.isArray(data?.data)) {
              for (const item of data.data.slice(0, 12)) {
                const name = item?.id || item?.name;
                if (typeof name === "string" && name.trim()) modelsFound.push(name.trim());
              }
            } else if (data?.sd_model_checkpoint) {
              modelsFound.push(String(data.sd_model_checkpoint));
            }
          } catch {
            // Non-JSON health OK response
          }
          return {
            ok: true,
            latencyMs,
            statusCode: resp.status,
            modelsFound,
            message: modelsFound.length
              ? `Connected (${latencyMs}ms) · ${modelsFound.length} model(s) detected`
              : `Connected (${latencyMs}ms · HTTP ${resp.status})`,
          };
        }
        // Auth error still proves endpoint is reachable
        if (resp.status === 401 || resp.status === 403) {
          return {
            ok: false,
            latencyMs: Math.round(performance.now() - start),
            statusCode: resp.status,
            modelsFound: [],
            message: `Endpoint reachable, but API key rejected (HTTP ${resp.status}).`,
          };
        }
      } catch {
        // try next probe path
      }
    }

    return {
      ok: false,
      latencyMs: Math.round(performance.now() - start),
      statusCode: lastStatus,
      modelsFound: [],
      message: lastStatus
        ? `Server responded with HTTP ${lastStatus}.`
        : "Could not reach endpoint (check server running / CORS / URL).",
    };
  } finally {
    window.clearTimeout(timer);
  }
}
