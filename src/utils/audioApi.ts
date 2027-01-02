/**
 * Unified Live Audio & Music Generation Adapter (v1.2.127)
 *
 * Single entrypoint `generateLiveAudio()` supporting ALL audio providers:
 * - Suno AI Gateway (`suno_audio`): async task submit + status polling
 * - ElevenLabs (`elevenlabs`): synchronous MP3 text-to-speech synthesis
 * - Cartesia Sonic (`cartesia_sonic`): low-latency byte stream TTS
 * - Local Voicebox (`voicebox_local`): local macOS TTS / cloning server
 * - LocalAI / MLX-Audio / XTTS-v2 / MusicGen & OpenAI-compatible audio endpoints
 */

import { ApiProviderConfig } from "../types/studio";

export interface LiveAudioResult {
  audioUrl: string;
  mimeType: string;
  fileExt: "mp3" | "wav";
  title?: string;
  durationSec?: number;
  rawBlob?: Blob;
  taskId?: string;
  providerId?: string;
}

export interface UnifiedAudioRequest {
  provider: ApiProviderConfig;
  prompt: string;
  rawText?: string;
  model?: string;
  title?: string;
  voiceId?: string;
  instrumental?: boolean;
  stability?: number;
  similarityBoost?: number;
  onStatus?: (msg: string) => void;
  signal?: AbortSignal;
}

export function isLiveAudioProvider(provider?: ApiProviderConfig | null): boolean {
  if (!provider) return false;
  return (
    provider.category === "voice" ||
    provider.category === "music" ||
    (provider.category as string) === "sfx"
  );
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function binaryResponseToResult(
  resp: Response,
  title: string,
  providerId: string,
  defaultExt: "mp3" | "wav" = "mp3"
): Promise<LiveAudioResult> {
  const ct = (resp.headers.get("content-type") || "").toLowerCase();
  const isWav = ct.includes("wav") || defaultExt === "wav";
  const mimeType = isWav ? "audio/wav" : "audio/mpeg";
  const fileExt = isWav ? "wav" : "mp3";
  const buf = await resp.arrayBuffer();
  const blob = new Blob([buf], { type: mimeType });
  return {
    audioUrl: `data:${mimeType};base64,${arrayBufferToBase64(buf)}`,
    mimeType,
    fileExt,
    title,
    rawBlob: blob,
    providerId,
  };
}

export async function generateWithElevenLabs(req: UnifiedAudioRequest): Promise<LiveAudioResult> {
  const apiKey = (req.provider.apiKey || "").trim();
  if (!apiKey) throw new Error("Missing ElevenLabs API key. Configure it in API Hub.");
  const text = (req.rawText || req.prompt).trim();
  if (!text) throw new Error("Enter dialogue or narration text first.");

  const baseUrl = (req.provider.endpoint || "https://api.elevenlabs.io/v1").replace(/\/+$/, "");
  const voiceId = (req.voiceId || "21m00Tcm4TlvDq8ikWAM").trim();
  const modelId = (req.model || req.provider.model || "eleven_multilingual_v2").trim();

  req.onStatus?.("Synthesizing voiceover via ElevenLabs...");
  const resp = await fetch(`${baseUrl}/text-to-speech/${encodeURIComponent(voiceId)}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "xi-api-key": apiKey,
      Accept: "audio/mpeg",
    },
    body: JSON.stringify({
      text,
      model_id: modelId,
      voice_settings: {
        stability: req.stability ?? 0.5,
        similarity_boost: req.similarityBoost ?? 0.75,
      },
    }),
    signal: req.signal,
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => "");
    throw new Error(`ElevenLabs HTTP ${resp.status}: ${errText || resp.statusText}`);
  }
  return binaryResponseToResult(resp, text.slice(0, 48), req.provider.id, "mp3");
}

export async function generateWithSuno(req: UnifiedAudioRequest): Promise<LiveAudioResult> {
  const apiKey = (req.provider.apiKey || "").trim();
  if (!apiKey) throw new Error("Missing Suno gateway API key. Configure it in API Hub.");
  const prompt = req.prompt.trim();
  if (!prompt) throw new Error("Enter a music or vocal composition prompt first.");

  const baseUrl = (req.provider.endpoint || "https://api.sunoapi.org/api/v1").replace(/\/+$/, "");
  const model = (req.model || req.provider.model || "suno-v4.5").trim();

  req.onStatus?.("Submitting job to Suno gateway...");
  const createResp = await fetch(`${baseUrl}/generate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      prompt,
      model,
      customMode: false,
      instrumental: Boolean(req.instrumental),
      title: req.title?.trim() || undefined,
    }),
    signal: req.signal,
  });

  if (!createResp.ok) {
    const errText = await createResp.text().catch(() => "");
    throw new Error(`Suno API HTTP ${createResp.status}: ${errText || createResp.statusText}`);
  }

  const createJson = (await createResp.json()) as any;
  const taskId: string | undefined =
    createJson?.data?.taskId || createJson?.taskId || createJson?.id || createJson?.data?.[0]?.id;
  const directUrl: string | undefined =
    createJson?.data?.audio_url ||
    createJson?.data?.audioUrl ||
    createJson?.audio_url ||
    createJson?.data?.[0]?.audio_url;

  if (directUrl) {
    return {
      audioUrl: directUrl,
      mimeType: "audio/mpeg",
      fileExt: "mp3",
      title: req.title?.trim() || "Suno Track",
      taskId,
      providerId: req.provider.id,
    };
  }
  if (!taskId) throw new Error("Suno gateway did not return a taskId or audio_url.");

  for (let attempt = 1; attempt <= 36; attempt++) {
    if (req.signal?.aborted) throw new Error("Generation cancelled.");
    req.onStatus?.(`Waiting for Suno render (poll ${attempt}/36)...`);
    await new Promise((r) => window.setTimeout(r, 5000));

    const pollResp = await fetch(
      `${baseUrl}/generate/record-info?taskId=${encodeURIComponent(taskId)}`,
      { headers: { Authorization: `Bearer ${apiKey}` }, signal: req.signal }
    );
    if (!pollResp.ok) continue;
    const pollJson = (await pollResp.json()) as any;
    const status = String(pollJson?.data?.status || pollJson?.status || "").toUpperCase();
    const tracks: any[] =
      pollJson?.data?.response?.sunoData || pollJson?.data?.data || pollJson?.data?.tracks || [];
    const first = tracks.find((t) => t?.audioUrl || t?.audio_url || t?.streamAudioUrl);
    const readyUrl: string | undefined = first?.audioUrl || first?.audio_url || first?.streamAudioUrl;

    if (readyUrl && (!status || status.includes("SUCCESS") || status.includes("COMPLETE"))) {
      return {
        audioUrl: readyUrl,
        mimeType: "audio/mpeg",
        fileExt: "mp3",
        title: first?.title || req.title?.trim() || "Suno Track",
        durationSec: typeof first?.duration === "number" ? first.duration : undefined,
        taskId,
        providerId: req.provider.id,
      };
    }
    if (status.includes("FAIL") || status.includes("ERROR")) {
      throw new Error(`Suno generation failed (${status}).`);
    }
  }
  throw new Error(`Suno generation timed out for taskId ${taskId}.`);
}

async function generateWithCartesia(req: UnifiedAudioRequest): Promise<LiveAudioResult> {
  const apiKey = (req.provider.apiKey || "").trim();
  if (!apiKey) throw new Error("Missing Cartesia API key. Configure it in API Hub.");
  const text = (req.rawText || req.prompt).trim();
  if (!text) throw new Error("Enter dialogue or narration text first.");

  const endpoint = (req.provider.endpoint || "https://api.cartesia.ai/tts/bytes").replace(/\/+$/, "");
  req.onStatus?.("Synthesizing low-latency voice via Cartesia...");
  const resp = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-API-Key": apiKey,
      "Cartesia-Version": "2024-06-10",
    },
    body: JSON.stringify({
      model_id: req.model || req.provider.model || "sonic-2",
      transcript: text,
      voice: { mode: "id", id: (req.voiceId || "a0e99841-438c-4a64-b679-ae501e7d6091").trim() },
      output_format: { container: "wav", encoding: "pcm_f32le", sample_rate: 44100 },
    }),
    signal: req.signal,
  });
  if (!resp.ok) {
    const errText = await resp.text().catch(() => "");
    throw new Error(`Cartesia HTTP ${resp.status}: ${errText || resp.statusText}`);
  }
  return binaryResponseToResult(resp, text.slice(0, 48), req.provider.id, "wav");
}

async function generateWithOpenAiCompatibleAudio(req: UnifiedAudioRequest): Promise<LiveAudioResult> {
  const baseUrl = (req.provider.endpoint || "").replace(/\/+$/, "");
  if (!baseUrl) throw new Error(`No endpoint configured for ${req.provider.name}.`);
  const inputText = (req.rawText || req.prompt).trim();
  if (!inputText) throw new Error("Enter script/prompt text first.");

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (req.provider.apiKey?.trim()) {
    headers["Authorization"] = `Bearer ${req.provider.apiKey.trim()}`;
  }

  const candidatePaths =
    req.provider.id === "voicebox_local"
      ? ["/generate", "/v1/audio/speech", "/audio/speech"]
      : req.provider.id === "musicgen"
      ? ["/generate", "/v1/audio/generations"]
      : ["/audio/speech", "/v1/audio/speech", "/generate"];

  let lastErr = "";
  for (const path of candidatePaths) {
    const target = baseUrl.endsWith(path) ? baseUrl : `${baseUrl}${path}`;
    req.onStatus?.(`Calling ${req.provider.name} (${path})...`);
    try {
      const resp = await fetch(target, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: req.model || req.provider.model || "tts-1",
          input: inputText,
          text: inputText,
          prompt: req.prompt,
          voice: req.voiceId?.trim() || "alloy",
          response_format: "wav",
        }),
        signal: req.signal,
      });

      if (!resp.ok) {
        lastErr = `HTTP ${resp.status}`;
        continue;
      }

      const ct = (resp.headers.get("content-type") || "").toLowerCase();
      if (ct.includes("application/json")) {
        const json = (await resp.json()) as any;
        const url = json?.audio_url || json?.audioUrl || json?.url;
        if (typeof url === "string" && url) {
          return {
            audioUrl: url,
            mimeType: url.endsWith(".wav") ? "audio/wav" : "audio/mpeg",
            fileExt: url.endsWith(".wav") ? "wav" : "mp3",
            title: req.title?.trim() || req.provider.name,
            providerId: req.provider.id,
          };
        }
        lastErr = "JSON response did not contain audio_url.";
        continue;
      }

      return binaryResponseToResult(resp, req.title?.trim() || inputText.slice(0, 48), req.provider.id, "wav");
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
    }
  }
  throw new Error(`${req.provider.name} generation failed: ${lastErr || "Endpoint unreachable"}`);
}

/**
 * Unified entrypoint for ALL enabled audio providers (local & cloud).
 */
export async function generateLiveAudio(req: UnifiedAudioRequest): Promise<LiveAudioResult> {
  switch (req.provider.id) {
    case "suno_audio":
      return generateWithSuno(req);
    case "elevenlabs":
      return generateWithElevenLabs(req);
    case "cartesia_sonic":
      return generateWithCartesia(req);
    default:
      return generateWithOpenAiCompatibleAudio(req);
  }
}
