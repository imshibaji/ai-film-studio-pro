import { ApiProviderConfig } from "../types/studio";
import { isLocalhostUrl, isTauriRuntime, localHttpRequest } from "./tauri";

export interface VoiceboxProfileOption {
  id: string;
  label: string;
  details?: string;
}

export interface VoiceboxGenerateParams {
  provider: ApiProviderConfig;
  profileId: string;
  text: string;
  engine?: string;
  instruct?: string;
  language?: string;
}

/**
 * Returns true if the provider targets a local Voicebox server (default http://127.0.0.1:17493).
 */
export function isVoiceboxProvider(
  provider: ApiProviderConfig | null | undefined
): boolean {
  if (!provider) return false;
  if (provider.id === "voicebox_local") return true;
  const ep = (provider.endpoint || "").toLowerCase();
  const name = (provider.name || "").toLowerCase();
  return name.includes("voicebox") || ep.includes(":17493");
}

/**
 * Normalizes a Voicebox endpoint down to its HTTP origin (e.g. http://127.0.0.1:17493).
 */
export function getVoiceboxOrigin(endpoint: string): string {
  const cleaned = endpoint.trim().replace(/\/+$/, "");
  try {
    return new URL(cleaned).origin;
  } catch {
    return cleaned
      .replace(/\/(profiles|generate|speak|transcribe|docs|mcp).*$/i, "")
      .replace(/\/v1$/i, "");
  }
}

/**
 * Lists saved Voicebox voice profiles from GET {origin}/profiles.
 * Voicebox automatically starts this FastAPI backend when the desktop app is open.
 */
export async function fetchVoiceboxProfiles(
  provider: ApiProviderConfig,
  onStatus?: (msg: string) => void
): Promise<VoiceboxProfileOption[]> {
  const origin = getVoiceboxOrigin(provider.endpoint || "http://127.0.0.1:17493");
  onStatus?.(`Checking Voicebox local server @ ${origin}/profiles...`);

  const targetUrl = `${origin}/profiles`;
  let rawBody = "";
  if (isTauriRuntime() && isLocalhostUrl(targetUrl)) {
    const r = await localHttpRequest(targetUrl, "GET", undefined, 10);
    if (r.status < 200 || r.status >= 300) {
      throw new Error(
        `Voicebox unreachable at ${origin} (HTTP ${r.status})${r.body ? `: ${r.body.slice(0, 140)}` : ""}. Make sure Voicebox is running.`
      );
    }
    rawBody = r.body;
  } else {
    const res = await fetch(targetUrl, { method: "GET" });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(
        `Voicebox unreachable at ${origin} (HTTP ${res.status})${errText ? `: ${errText.slice(0, 140)}` : ""}. Make sure Voicebox is running.`
      );
    }
    rawBody = await res.text();
  }

  const data = JSON.parse(rawBody);
  const rawList: Array<Record<string, unknown>> = Array.isArray(data)
    ? data
    : Array.isArray((data as Record<string, unknown>)?.profiles)
    ? ((data as Record<string, unknown>).profiles as Array<Record<string, unknown>>)
    : [];

  const profiles: VoiceboxProfileOption[] = rawList
    .map((p) => {
      const id = typeof p.id === "string" ? p.id.trim() : "";
      const name = typeof p.name === "string" ? p.name.trim() : id;
      const meta: string[] = [];
      if (typeof p.preset_engine === "string" && p.preset_engine.trim()) {
        meta.push(p.preset_engine.trim());
      } else if (typeof p.voice_type === "string" && p.voice_type.trim()) {
        meta.push(p.voice_type.trim());
      }
      if (typeof p.language === "string" && p.language.trim()) {
        meta.push(p.language.trim().toUpperCase());
      }
      return {
        id,
        label: meta.length > 0 ? `${name} (${meta.join(" · ")})` : name,
        details: id ? `Profile ID: ${id}` : undefined,
      };
    })
    .filter((p) => p.id);

  onStatus?.(
    profiles.length > 0
      ? `Found ${profiles.length} Voicebox profile(s) @ ${origin}`
      : `Voicebox is online @ ${origin}, but no voice profiles are saved yet.`
  );
  return profiles;
}

/**
 * Generates speech audio via POST {origin}/generate using a Voicebox profile UUID.
 * Handles both raw audio/* responses and JSON responses containing base64 audio.
 */
export async function generateWithVoicebox(
  params: VoiceboxGenerateParams
): Promise<{ blob: Blob; mimeType: string }> {
  const { provider, profileId, text, engine, instruct, language } = params;
  const origin = getVoiceboxOrigin(provider.endpoint || "http://127.0.0.1:17493");
  if (!profileId.trim()) {
    throw new Error("Voicebox profile ID is required. Click Fetch Models in API Hub to pick a profile.");
  }

  const body: Record<string, unknown> = {
    text,
    profile_id: profileId.trim(),
  };
  if (engine && engine.trim()) body.engine = engine.trim();
  if (instruct && instruct.trim()) body.instruct = instruct.trim();
  if (language && language.trim()) body.language = language.trim();

  const res = await fetch(`${origin}/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `Voicebox HTTP ${res.status} ${res.statusText}${errText ? `: ${errText.slice(0, 180)}` : ""}`
    );
  }

  const ct = (res.headers.get("content-type") || "").toLowerCase();
  if (ct.includes("audio/") || ct.includes("application/octet-stream")) {
    const blob = await res.blob();
    return { blob, mimeType: blob.type || "audio/wav" };
  }

  const json = await res.json();
  const b64 =
    (typeof json?.audio_base64 === "string" && json.audio_base64) ||
    (typeof json?.audio === "string" && json.audio) ||
    (typeof json?.wav_base64 === "string" && json.wav_base64) ||
    "";
  if (b64) {
    const clean = b64.includes(",") ? b64.split(",")[1] : b64;
    const bin = atob(clean);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { blob: new Blob([bytes], { type: "audio/wav" }), mimeType: "audio/wav" };
  }

  throw new Error("Voicebox responded but returned no audio bytes or base64 WAV data.");
}

/**
 * Triggers immediate local playback via POST {origin}/speak (uses profile name).
 */
export async function speakWithVoicebox(
  provider: ApiProviderConfig,
  text: string,
  profileName?: string,
  clientId = "ai-film-studio-pro"
): Promise<void> {
  const origin = getVoiceboxOrigin(provider.endpoint || "http://127.0.0.1:17493");
  const body: Record<string, unknown> = { text };
  if (profileName && profileName.trim()) body.profile = profileName.trim();

  const res = await fetch(`${origin}/speak`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Voicebox-Client-Id": clientId,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Voicebox /speak HTTP ${res.status}${errText ? `: ${errText.slice(0, 140)}` : ""}`);
  }
}
