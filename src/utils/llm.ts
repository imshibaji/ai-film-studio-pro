import { ApiCategory, ApiProviderConfig } from "../types/studio";
import { fetchDrawThingsActiveModel, isDrawThingsProvider } from "./drawThingsApi";
import { fetchVoiceboxProfiles, isVoiceboxProvider } from "./voiceboxApi";
import { isLocalhostUrl, isTauriRuntime, localHttpRequest } from "./tauri";
import { isAutoUnloadEnabled, unloadLocalProviderModel } from "./localModelUnload";
import { loadLlmDefaults } from "./llmDefaults";

export interface LlmGenerationResult {
  text: string;
  providerUsed: string;
  modelUsed: string;
  estimatedTokens: number;
  usedFallback?: boolean;
}

export interface LlmModelOption {
  id: string;
  label: string;
  details?: string;
  costPerUnitUsd?: number;
  unitLabel?: string;
  category?: ApiCategory;
  tier?: "budget" | "balanced" | "flagship";
}

export function detectModelCategory(raw: {
  id?: string;
  name?: string;
  type?: string;
  category?: string;
  modality?: string;
  task?: string;
  architecture?: { modality?: string };
}): ApiCategory {
  const hint = [
    raw.category,
    raw.type,
    raw.modality,
    raw.task,
    raw.architecture?.modality,
    raw.id,
    raw.name,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (/(video|t2v|i2v|veo|kling|sora|runway|seedance|hailuo|luma|pika|wan|ltx|higgsfield)/.test(hint)) {
    return "video";
  }
  if (/(image|flux|sdxl|dall-e|imagen|ideogram|midjourney|stable-diffusion|recraft|kontext|t2i)/.test(hint)) {
    return "image";
  }
  if (/(music|song|suno|udio|musicgen|sfx|sound-effect|audio-gen|lyria)/.test(hint)) {
    return "music";
  }
  if (/(dub|lip-?sync|rask|wav2lip|liveportrait|translate-voice)/.test(hint)) {
    return "dubbing";
  }
  if (/(tts|voice|speech|whisper|kokoro|xtts|elevenlabs|cartesia|bark|audio)/.test(hint)) {
    return "voice";
  }
  if (/(pod|gpu|serverless|infra|worker|comfy-host)/.test(hint)) {
    return "infra";
  }
  return "llm";
}

export function defaultUnitForCategory(category: ApiCategory): string {
  switch (category) {
    case "video": return "5s clip";
    case "image": return "image";
    case "voice":
    case "dubbing": return "minute";
    case "music": return "track";
    case "infra": return "hour";
    default: return "1K tokens";
  }
}

export function parseUnknownModelsPayload(payload: unknown): LlmModelOption[] {
  const anyData = payload as Record<string, unknown> | unknown[];
  let rawList: Array<Record<string, unknown>> = [];
  if (Array.isArray(anyData)) {
    rawList = anyData.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"));
  } else if (anyData && typeof anyData === "object") {
    const candidate = anyData.data || anyData.models || anyData.items || anyData.results;
    if (Array.isArray(candidate)) {
      rawList = candidate.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"));
    }
  }

  return rawList
    .map((m) => {
      const id = String(m.id || m.model || m.slug || m.name || "").trim();
      const rawName = String(m.display_name || m.displayName || m.label || m.name || id).trim();
      const category = detectModelCategory(m as Parameters<typeof detectModelCategory>[0]);

      // Attempt to extract pricing in USD from common schemas (OpenRouter, LiteLLM, custom gateways)
      let cost: number | undefined;
      let unitLabel: string | undefined = typeof m.unitLabel === "string"
        ? m.unitLabel
        : typeof m.unit_label === "string"
        ? m.unit_label
        : undefined;

      const pricing = (m.pricing && typeof m.pricing === "object" ? m.pricing : null) as Record<string, unknown> | null;
      if (typeof m.costPerUnitUsd === "number") {
        cost = m.costPerUnitUsd;
      } else if (typeof m.cost_per_unit_usd === "number") {
        cost = m.cost_per_unit_usd;
      } else if (typeof m.price === "number") {
        cost = m.price;
      } else if (pricing) {
        const pVal = Number(pricing.prompt ?? pricing.input ?? pricing.request ?? pricing.per_unit ?? pricing.price);
        if (!Number.isNaN(pVal) && pVal >= 0) {
          // OpenRouter reports price per 1 token; convert to 1K tokens when tiny
          if (pricing.prompt !== undefined && pVal > 0 && pVal < 0.001 && category === "llm") {
            cost = Number((pVal * 1000).toFixed(6));
            unitLabel = unitLabel || "1K tokens";
          } else {
            cost = pVal;
          }
        }
      }

      const detailsParts: string[] = [];
      if (typeof m.owned_by === "string" && m.owned_by) detailsParts.push(m.owned_by);
      if (typeof m.description === "string" && m.description) detailsParts.push(m.description.slice(0, 72));
      if (typeof m.context_length === "number") detailsParts.push(`${Math.round(m.context_length / 1000)}k ctx`);
      if (typeof m.details === "string" && m.details) detailsParts.push(m.details);

      const rawTier = String(m.tier || "").toLowerCase();
      const tier: "budget" | "balanced" | "flagship" | undefined =
        rawTier === "budget" || rawTier === "balanced" || rawTier === "flagship"
          ? rawTier
          : cost === 0
          ? "budget"
          : undefined;

      return {
        id,
        label: rawName && rawName !== id ? `${rawName}` : id,
        details: detailsParts.join(" · ") || undefined,
        costPerUnitUsd: cost,
        unitLabel: unitLabel || defaultUnitForCategory(category),
        category,
        tier,
      };
    })
    .filter((m) => m.id.length > 0);
}

export function buildAuthHeaders(provider: ApiProviderConfig): Record<string, string> {
  const headers: Record<string, string> = {};
  const key = provider.apiKey.trim();
  const authType = provider.authHeaderType || "bearer";
  if (!key || authType === "none" || authType === "query") return headers;

  if (authType === "x-api-key") {
    headers["x-api-key"] = key;
  } else if (authType === "api-key") {
    headers["api-key"] = key;
  } else if (authType === "custom" && provider.customAuthHeaderName?.trim()) {
    headers[provider.customAuthHeaderName.trim()] = key;
  } else {
    headers["Authorization"] = `Bearer ${key}`;
  }
  return headers;
}

export function buildModelsUrl(provider: ApiProviderConfig): string {
  const cleanEndpoint = provider.endpoint.replace(/\/+$/, "");
  const customPath = provider.modelsEndpoint?.trim();
  let url = "";
  if (customPath) {
    if (/^https?:\/\//i.test(customPath)) {
      url = customPath;
    } else {
      url = `${cleanEndpoint}/${customPath.replace(/^\/+/, "")}`;
    }
  } else {
    url = `${cleanEndpoint}/models`;
  }
  if ((provider.authHeaderType === "query") && provider.apiKey.trim()) {
    const sep = url.includes("?") ? "&" : "?";
    url = `${url}${sep}key=${encodeURIComponent(provider.apiKey.trim())}`;
  }
  return url;
}

export type StatusCallback = (message: string) => void;

function getOrigin(endpoint: string): string {
  try {
    const u = new URL(endpoint);
    return u.origin;
  } catch {
    return endpoint.replace(/\/v1\/?$/, "").replace(/\/+$/, "");
  }
}

/**
 * Fetches all available LLM models from the configured provider endpoint.
 * Supports: LM Studio, Ollama, OpenRouter, any OpenAI-compatible server, and Google Gemini.
 */
export async function fetchAvailableModels(
  provider: ApiProviderConfig,
  onStatus?: StatusCallback
): Promise<LlmModelOption[]> {
  const cleanEndpoint = provider.endpoint.replace(/\/+$/, "");
  onStatus?.(`Connecting to ${provider.name} (${cleanEndpoint})...`);

  // Draw Things (macOS local HTTP API: reports currently active UI model via /sdapi/v1/options)
  if (isDrawThingsProvider(provider)) {
    return fetchDrawThingsActiveModel(provider, onStatus);
  }

  // Voicebox (open-source local voice studio: lists saved voice profiles via GET /profiles)
  if (isVoiceboxProvider(provider)) {
    return fetchVoiceboxProfiles(provider, onStatus);
  }

  // Google Gemini REST API
  if (provider.id === "gemini") {
    if (!provider.apiKey.trim()) {
      throw new Error(
        "Gemini API key is missing. Add your API key first to list Gemini models."
      );
    }
    const url = `${cleanEndpoint}/models?key=${encodeURIComponent(
      provider.apiKey.trim()
    )}`;
    const res = await fetch(url);
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini models error (${res.status}): ${errText.slice(0, 200)}`);
    }
    onStatus?.(`Reading model list from Gemini API...`);
    const data = await res.json();
    const rawList: Array<{
      name?: string;
      displayName?: string;
      supportedGenerationMethods?: string[];
    }> = Array.isArray(data?.models) ? data.models : [];

    const models = rawList
      .filter((m) =>
        Array.isArray(m.supportedGenerationMethods)
          ? m.supportedGenerationMethods.includes("generateContent")
          : true
      )
      .map((m) => {
        const cleanId = (m.name || "").replace(/^models\//, "");
        return {
          id: cleanId,
          label: m.displayName ? `${m.displayName} (${cleanId})` : cleanId,
        };
      })
      .filter((m) => m.id);

    onStatus?.(`Found ${models.length} Gemini model(s) ready at ${cleanEndpoint}`);
    return models;
  }

  // OpenAI-compatible & unknown/custom API endpoints
  const headers: Record<string, string> = buildAuthHeaders(provider);
  if (provider.id === "openrouter") {
    headers["HTTP-Referer"] = "https://ai-film-studio.local";
    headers["X-Title"] = "AI Film Studio Pro";
  }

  const targetModelsUrl = buildModelsUrl(provider);
  try {
    let ok = false;
    let status = 0;
    let rawText = "";
    if (isTauriRuntime() && isLocalhostUrl(targetModelsUrl)) {
      const r = await localHttpRequest(targetModelsUrl, "GET", undefined, 15);
      ok = r.status >= 200 && r.status < 300;
      status = r.status;
      rawText = r.body;
    } else {
      const res = await fetch(targetModelsUrl, { headers });
      ok = res.ok;
      status = res.status;
      rawText = await res.text();
    }
    if (ok) {
      onStatus?.(`Parsing available models from ${provider.name}...`);
      const data = JSON.parse(rawText);
      const models = parseUnknownModelsPayload(data).sort((a, b) => a.id.localeCompare(b.id));

      if (models.length > 0) {
        onStatus?.(`Found ${models.length} model(s) on ${provider.name} @ ${targetModelsUrl}`);
        return models;
      }
    } else if (provider.id !== "ollama") {
      throw new Error(`${provider.name} models error (${status}): ${rawText.slice(0, 200)}`);
    }
  } catch (err) {
    if (provider.id !== "ollama") {
      throw err;
    }
  }

  // Ollama fallback: native `/api/tags`
  if (provider.id === "ollama") {
    const origin = getOrigin(cleanEndpoint);
    onStatus?.(`Trying Ollama native tag registry (${origin}/api/tags)...`);
    const tagsUrl = `${origin}/api/tags`;
    let tagsOk = false;
    let tagsStatus = 0;
    let tagsText = "";
    if (isTauriRuntime() && isLocalhostUrl(tagsUrl)) {
      const r = await localHttpRequest(tagsUrl, "GET", undefined, 15);
      tagsOk = r.status >= 200 && r.status < 300;
      tagsStatus = r.status;
      tagsText = r.body;
    } else {
      const res = await fetch(tagsUrl);
      tagsOk = res.ok;
      tagsStatus = res.status;
      tagsText = await res.text();
    }
    if (!tagsOk) {
      throw new Error(`Ollama unreachable at ${origin} (HTTP ${tagsStatus}). Make sure Ollama is running.`);
    }
    const data = JSON.parse(tagsText);
    const raw: Array<{ name?: string; size?: number }> = Array.isArray(data?.models)
      ? data.models
      : [];
    const models: LlmModelOption[] = raw
      .map((m) => ({
        id: m.name || "",
        label: m.name || "",
        details: m.size ? `${(m.size / (1024 * 1024 * 1024)).toFixed(1)} GB` : undefined,
      }))
      .filter((m) => m.id);
    onStatus?.(`Found ${models.length} local Ollama model(s) @ ${origin}`);
    return models;
  }

  throw new Error(`No models returned from ${provider.name} (${cleanEndpoint}).`);
}

/**
 * Loads / warms up the selected model on the provider where supported (e.g., Ollama pre-load into RAM/VRAM)
 * and confirms the active working endpoint.
 */
export async function loadAndActivateModel(
  provider: ApiProviderConfig,
  modelId: string,
  onStatus?: StatusCallback
): Promise<string> {
  const cleanEndpoint = provider.endpoint.replace(/\/+$/, "");
  const cleanModel = modelId.trim();
  if (!cleanModel) {
    throw new Error("Please select or enter a model ID first.");
  }

  onStatus?.(`Loading model "${cleanModel}" on ${provider.name}...`);

  if (isDrawThingsProvider(provider)) {
    const msg = `Draw Things uses "${cleanModel}" during generation requests (no standalone load-model HTTP endpoint). Switch models anytime in Draw Things UI or leave blank to use active UI model.`;
    onStatus?.(msg);
    return msg;
  }

  if (isVoiceboxProvider(provider)) {
    const msg = `Active Voicebox profile set to "${cleanModel}" @ ${cleanEndpoint} (ready for POST /generate).`;
    onStatus?.(msg);
    return msg;
  }

  if (provider.id === "ollama") {
    const origin = getOrigin(cleanEndpoint);
    try {
      const res = await fetch(`${origin}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: cleanModel,
          prompt: "",
          keep_alive: isAutoUnloadEnabled() ? 0 : "10m",
        }),
      });
      if (!res.ok) {
        throw new Error(`Ollama returned HTTP ${res.status} while loading "${cleanModel}".`);
      }
      const msg = `Loaded "${cleanModel}" into Ollama memory @ ${origin} (ready for prompts)`;
      onStatus?.(msg);
      return msg;
    } catch (err) {
      throw new Error(
        err instanceof Error
          ? err.message
          : `Failed to pre-load "${cleanModel}" in Ollama.`
      );
    }
  }

  const msg = `Active model set to "${cleanModel}" on ${provider.name} @ ${cleanEndpoint} (ready)`;
  onStatus?.(msg);
  return msg;
}

/**
 * Sends a prompt to an OpenAI-compatible local/cloud endpoint (LM Studio, Ollama, OpenRouter)
 * or Google Gemini REST API. Throws a clear message on failure so callers can surface it cleanly.
 */
export interface LlmRequestOptions {
  /** Maximum time to wait for completion in ms. Defaults to 10 min (600s) for local LLMs, 3 min (180s) for cloud. */
  timeoutMs?: number;
  /** Maximum output tokens so large scene breakdowns are not truncated mid-JSON. */
  maxTokens?: number;
  /** Optional base64 data URLs (e.g. data:image/jpeg;base64,...) for multimodal vision models. */
  imageDataUrls?: string[];
  /** Skip automatic local model unload after this call (used during batch jobs). */
  skipAutoUnload?: boolean;
}

/**
 * Resiliently extracts and parses a JSON object from LLM text output.
 * Handles <think>...</think> reasoning blocks, markdown code fences, and trailing commas.
 */
function escapeControlCharsInStrings(raw: string): string {
  let out = "";
  let inString = false;
  let escape = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (escape) {
      // Fix invalid JSON backslash escapes (keep only valid escapes)
      if (!'"\\/bfnrtu'.includes(ch)) {
        out += "\\" + ch;
      } else {
        out += ch;
      }
      escape = false;
      continue;
    }
    if (ch === "\\") {
      if (inString) {
        out += ch;
        escape = true;
      }
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      out += ch;
      continue;
    }
    if (inString) {
      if (ch === "\n") {
        out += "\\n";
        continue;
      }
      if (ch === "\r") {
        out += "\\r";
        continue;
      }
      if (ch === "\t") {
        out += "\\t";
        continue;
      }
    }
    out += ch;
  }
  return out;
}

function sanitizeJsonCandidate(raw: string): string {
  const normalized = raw
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, " ");
  const escaped = escapeControlCharsInStrings(normalized);
  return escaped
    .replace(/}\s*{/g, "},{")
    .replace(/,\s*([}\]])/g, "$1")
    .replace(/,\s*$/g, "")
    .replace(/,\s*"[^"]*"\s*:\s*$/g, "");
}

function autoCloseBrackets(raw: string): string {
  const stack: string[] = [];
  let inString = false;
  let escape = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (ch === "\\") {
      escape = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (ch === "{") stack.push("}");
    else if (ch === "[") stack.push("]");
    else if ((ch === "}" || ch === "]") && stack.length > 0 && stack[stack.length - 1] === ch) {
      stack.pop();
    }
  }
  let out = raw;
  if (inString) out += '"';
  out = out.replace(/,\s*$/, "");
  while (stack.length > 0) out += stack.pop();
  return out;
}

/**
 * Extracts individual top-level/array `{ ... }` JSON objects using brace-depth scanning.
 * Ideal fallback when a small local LLM misses a comma or closing `]` inside a large scenes array.
 */
export function extractSceneObjectsFromText<T = Record<string, unknown>>(rawText: string): T[] {
  const withoutThink = rawText.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const cleaned = sanitizeJsonCandidate(
    withoutThink.replace(/```json\s*/gi, "").replace(/```\s*/g, "")
  );
  const results: T[] = [];
  let depth = 0;
  let start = -1;
  let inString = false;
  let escape = false;
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (ch === "\\") {
      escape = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (ch === "{") {
      if (depth === 0) start = i;
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0 && start !== -1) {
        const slice = cleaned.slice(start, i + 1);
        start = -1;
        try {
          const obj = JSON.parse(slice);
          if (obj && typeof obj === "object" && ("act" in obj || "beat" in obj || "sceneNumber" in obj)) {
            results.push(obj as T);
          } else if (obj && typeof obj === "object" && Array.isArray((obj as { scenes?: unknown }).scenes)) {
            for (const s of (obj as { scenes: unknown[] }).scenes) {
              if (s && typeof s === "object") results.push(s as T);
            }
          }
        } catch {
          // Skip only the single malformed object rather than discarding valid scenes
        }
      }
    }
  }
  return results;
}

export function extractJsonObject<T = unknown>(rawText: string): T {
  const withoutThink = rawText.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const cleaned = withoutThink
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace === -1) {
    throw new Error("Response did not contain a JSON object.");
  }
  const candidate =
    lastBrace > firstBrace
      ? cleaned.slice(firstBrace, lastBrace + 1)
      : cleaned.slice(firstBrace);
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const repaired = sanitizeJsonCandidate(candidate);
    try {
      return JSON.parse(repaired) as T;
    } catch {
      const closed = autoCloseBrackets(repaired);
      try {
        return JSON.parse(closed) as T;
      } catch {
        // Fallback: close dangling string quote if truncated mid-value, then auto-close brackets
        const rawTail = sanitizeJsonCandidate(cleaned.slice(firstBrace));
        let inStr = false;
        let esc = false;
        for (let i = 0; i < rawTail.length; i++) {
          const c = rawTail[i];
          if (esc) { esc = false; continue; }
          if (c === "\\") { esc = true; continue; }
          if (c === '"') inStr = !inStr;
        }
        const quoteFixed = inStr ? rawTail + '"' : rawTail;
        const tailClosed = autoCloseBrackets(quoteFixed.replace(/,\s*$/, ""));
        try {
          return JSON.parse(tailClosed) as T;
        } catch (finalErr) {
          throw new Error(
            finalErr instanceof Error
              ? `Model returned malformed JSON (${finalErr.message}).`
              : "Model returned malformed JSON."
          );
        }
      }
    }
  }
}

/** Zero-RegExp JSON string field extractor (safe on WKWebView / truncated LLM outputs). */
export function grabJsonStringField(text: string, key: string): string {
  const needle = '"' + key + '"';
  let idx = text.indexOf(needle);
  while (idx !== -1) {
    let p = idx + needle.length;
    while (p < text.length && (text[p] === " " || text[p] === "\t" || text[p] === "\n" || text[p] === "\r")) p++;
    if (text[p] === ":") {
      p++;
      while (p < text.length && (text[p] === " " || text[p] === "\t" || text[p] === "\n" || text[p] === "\r")) p++;
      if (text[p] === '"') {
        p++;
        let out = "";
        let esc = false;
        for (; p < text.length; p++) {
          const ch = text[p];
          if (esc) {
            if (ch === "n") out += "\n";
            else if (ch === "t") out += "\t";
            else if (ch === "r") out += "";
            else out += ch;
            esc = false;
            continue;
          }
          if (ch === "\\") { esc = true; continue; }
          if (ch === '"') break;
          out += ch;
        }
        return out.trim();
      }
    }
    idx = text.indexOf(needle, idx + needle.length);
  }
  return "";
}

/** Zero-RegExp JSON string array extractor for fallback recovery. */
export function grabJsonStringArray(text: string, key: string): string[] {
  const needle = '"' + key + '"';
  const idx = text.indexOf(needle);
  if (idx === -1) return [];
  const bracketStart = text.indexOf("[", idx + needle.length);
  if (bracketStart === -1) return [];
  const bracketEnd = text.indexOf("]", bracketStart + 1);
  const slice = text.slice(bracketStart + 1, bracketEnd === -1 ? text.length : bracketEnd);
  const items: string[] = [];
  let inStr = false;
  let esc = false;
  let cur = "";
  for (let i = 0; i < slice.length; i++) {
    const ch = slice[i];
    if (esc) { cur += ch; esc = false; continue; }
    if (ch === "\\" && inStr) { esc = true; continue; }
    if (ch === '"') {
      if (inStr) {
        if (cur.trim()) items.push(cur.trim());
        cur = "";
      }
      inStr = !inStr;
      continue;
    }
    if (inStr) cur += ch;
  }
  return items;
}

export async function generateWithLlm(
  provider: ApiProviderConfig,
  systemPrompt: string,
  userPrompt: string,
  onStatus?: StatusCallback,
  options?: LlmRequestOptions
): Promise<LlmGenerationResult> {
  const cleanEndpoint = provider.endpoint.replace(/\/+$/, "");
  const defaultTimeout = provider.tier === "free_local" ? 600_000 : 180_000;
  const timeoutMs = options?.timeoutMs ?? defaultTimeout;
  const llmDefaults = loadLlmDefaults();
  const effectiveSystemPrompt =
    llmDefaults.customInstructionsEnabled && llmDefaults.customInstructions.trim()
      ? `${systemPrompt}\n\nUser Custom Instructions:\n${llmDefaults.customInstructions.trim()}`
      : systemPrompt;
  const maxTokens = options?.maxTokens ?? llmDefaults.maxTokens;
  const stopList = llmDefaults.stopSequences
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const parsedSeed = llmDefaults.seed.trim() ? Number(llmDefaults.seed.trim()) : NaN;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  onStatus?.(`Sending prompt to ${provider.name} [${provider.model}] @ ${cleanEndpoint} (timeout ${Math.round(timeoutMs / 1000)}s)...`);

  if (provider.id === "gemini") {
    if (!provider.apiKey.trim()) {
      throw new Error(
        "Gemini API key is missing. Add your key in API Hub or switch to a Local LLM (LM Studio / Ollama)."
      );
    }
    const url = `${cleanEndpoint}/models/${encodeURIComponent(
      provider.model || "gemini-2.0-flash"
    )}:generateContent?key=${encodeURIComponent(provider.apiKey.trim())}`;

    let res: Response;
    try {
      res = await fetch(url, {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: effectiveSystemPrompt }],
        },
        contents: [
          {
            role: "user",
            parts: [
              { text: userPrompt },
              ...(options?.imageDataUrls || [])
                .map((url) => {
                  const m = url.match(/^data:([^;]+);base64,(.+)$/);
                  return m ? { inline_data: { mime_type: m[1], data: m[2] } } : null;
                })
                .filter(Boolean),
            ],
          },
        ],
        generationConfig: {
          temperature: llmDefaults.temperature,
          topP: llmDefaults.topP,
          maxOutputTokens: maxTokens,
          ...(stopList.length > 0 ? { stopSequences: stopList } : {}),
        },
      }),
      });
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof Error && err.name === "AbortError") {
        throw new Error(`Gemini request timed out after ${Math.round(timeoutMs / 1000)}s.`);
      }
      throw err;
    }
    clearTimeout(timer);

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 240)}`);
    }

    onStatus?.(`Receiving response from Gemini [${provider.model}]...`);
    const data = await res.json();
    const text: string =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ??
      "No text returned from Gemini.";

    const estimatedTokens =
      data?.usageMetadata?.totalTokenCount ??
      Math.max(120, Math.round((systemPrompt.length + userPrompt.length + text.length) / 4));

    onStatus?.(`Completed on Gemini [${provider.model}] (~${estimatedTokens} tokens)`);
    return {
      text,
      providerUsed: provider.name,
      modelUsed: provider.model,
      estimatedTokens,
    };
  }

  // OpenAI-compatible: LM Studio (localhost:1234/v1), Ollama (localhost:11434/v1), OpenRouter
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (provider.apiKey.trim()) {
    headers["Authorization"] = `Bearer ${provider.apiKey.trim()}`;
  }
  if (provider.id === "openrouter") {
    if (!provider.apiKey.trim()) {
      throw new Error(
        "OpenRouter API key is missing. Add it in API Hub or choose LM Studio / Ollama."
      );
    }
    headers["HTTP-Referer"] = "https://ai-film-studio.local";
    headers["X-Title"] = "AI Film Studio Pro";
  }

  const imgUrls = (options?.imageDataUrls || []).filter((u) => u.startsWith("data:image/"));
  const userContent =
    imgUrls.length > 0
      ? [
          { type: "text", text: userPrompt },
          ...imgUrls.map((url) => ({ type: "image_url", image_url: { url } })),
        ]
      : userPrompt;

  const postChat = (contentPayload: unknown) =>
    fetch(`${cleanEndpoint}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers,
      body: JSON.stringify({
        model: provider.model,
        messages: [
          { role: "system", content: effectiveSystemPrompt },
          { role: "user", content: contentPayload },
        ],
        temperature: llmDefaults.temperature,
        top_p: llmDefaults.topP,
        max_tokens: maxTokens,
        ...(llmDefaults.frequencyPenalty > 0 ? { frequency_penalty: llmDefaults.frequencyPenalty } : {}),
        ...(llmDefaults.presencePenalty > 0 ? { presence_penalty: llmDefaults.presencePenalty } : {}),
        ...(Number.isInteger(parsedSeed) && parsedSeed >= 0 ? { seed: parsedSeed } : {}),
        ...(stopList.length > 0 ? { stop: stopList } : {}),
      }),
    });

  let res: Response;
  try {
    res = await postChat(userContent);
    if (!res.ok && imgUrls.length > 0 && (res.status === 400 || res.status === 415 || res.status === 422)) {
      onStatus?.(`${provider.name} model rejected image payload (HTTP ${res.status}); retrying text-only...`);
      res = await postChat(userPrompt);
    }
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(
        `${provider.name} timed out after ${Math.round(timeoutMs / 1000)}s. For very large scripts, try fewer scenes or a faster model.`
      );
    }
    throw err;
  }
  clearTimeout(timer);

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`${provider.name} error (${res.status}): ${errText.slice(0, 240)}`);
  }

  onStatus?.(`Receiving completion from ${provider.name} [${provider.model}]...`);
  const data = await res.json();
  const text: string =
    data?.choices?.[0]?.message?.content ?? "No completion text returned.";
  const estimatedTokens =
    data?.usage?.total_tokens ??
    Math.max(120, Math.round((systemPrompt.length + userPrompt.length + text.length) / 4));

  onStatus?.(`Completed on ${provider.name} [${provider.model}] (~${estimatedTokens} tokens)`);
  if (isAutoUnloadEnabled() && !options?.skipAutoUnload) {
    void unloadLocalProviderModel(provider, provider.model);
  }
  return {
    text,
    providerUsed: provider.name,
    modelUsed: provider.model,
    estimatedTokens,
  };
}
