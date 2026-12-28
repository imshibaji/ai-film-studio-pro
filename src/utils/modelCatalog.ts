import { ApiCategory, ApiProviderConfig, ModelCatalogItem } from "../types/studio";

export const PROVIDER_MODEL_CATALOG: Record<string, ModelCatalogItem[]> = {
  // === SELF-HOSTED / LOCAL ===
  lm_studio: [
    { id: "qwen2.5-7b-instruct", label: "Qwen 2.5 7B Instruct", costPerUnitUsd: 0, unitLabel: "1K tokens", details: "Fast bilingual local LLM", tier: "balanced" },
    { id: "qwen2.5-14b-instruct", label: "Qwen 2.5 14B Instruct", costPerUnitUsd: 0, unitLabel: "1K tokens", details: "High-quality script writing", tier: "flagship" },
    { id: "llama-3.2-3b-instruct", label: "Llama 3.2 3B Instruct", costPerUnitUsd: 0, unitLabel: "1K tokens", details: "Ultra-fast lightweight draft", tier: "budget" },
    { id: "deepseek-r1-distill-qwen-7b", label: "DeepSeek R1 Distill 7B", costPerUnitUsd: 0, unitLabel: "1K tokens", details: "Reasoning & plot planning", tier: "balanced" },
  ],
  ollama: [
    { id: "llama3.1:8b", label: "Llama 3.1 8B", costPerUnitUsd: 0, unitLabel: "1K tokens", details: "Balanced local Ollama model", tier: "balanced" },
    { id: "qwen2.5:14b", label: "Qwen 2.5 14B", costPerUnitUsd: 0, unitLabel: "1K tokens", details: "Strong EN/BN creative scripts", tier: "flagship" },
    { id: "gemma3:12b", label: "Gemma 3 12B", costPerUnitUsd: 0, unitLabel: "1K tokens", details: "Google open-weight local LLM", tier: "balanced" },
    { id: "mistral:7b", label: "Mistral 7B", costPerUnitUsd: 0, unitLabel: "1K tokens", details: "Fast ad copywriting", tier: "budget" },
  ],
  comfyui_flux: [
    { id: "flux1-schnell-fp8", label: "Flux.1 Schnell (FP8)", costPerUnitUsd: 0, unitLabel: "image", details: "4-step fast keyframes", tier: "budget" },
    { id: "flux1-dev-fp8", label: "Flux.1 Dev (FP8)", costPerUnitUsd: 0, unitLabel: "image", details: "High-detail comic & ads", tier: "flagship" },
    { id: "sdxl-turbo", label: "SDXL Turbo", costPerUnitUsd: 0, unitLabel: "image", details: "Real-time storyboard preview", tier: "budget" },
  ],
  xtts_v2: [
    { id: "xtts_v2_multilingual", label: "XTTS-v2 Multilingual", costPerUnitUsd: 0, unitLabel: "minute", details: "Voice clone EN/BN/HI", tier: "flagship" },
    { id: "kokoro_82m_local", label: "Kokoro 82M (Fast TTS)", costPerUnitUsd: 0, unitLabel: "minute", details: "Ultra-fast local narration", tier: "budget" },
  ],
  musicgen: [
    { id: "facebook/musicgen-medium", label: "MusicGen Medium", costPerUnitUsd: 0, unitLabel: "track", details: "Balanced BGM generation", tier: "balanced" },
    { id: "facebook/musicgen-large", label: "MusicGen Large", costPerUnitUsd: 0, unitLabel: "track", details: "Cinematic background score", tier: "flagship" },
    { id: "facebook/musicgen-small", label: "MusicGen Small", costPerUnitUsd: 0, unitLabel: "track", details: "Quick jingle drafts", tier: "budget" },
  ],

  // === 3RD-PARTY GATEWAYS, AUDIO, VIDEO & INFRA ===
  openrouter: [
    { id: "anthropic/claude-sonnet-4", label: "Claude Sonnet 4", costPerUnitUsd: 0.003, unitLabel: "1K tokens", details: "Top script & ad copywriting", tier: "flagship" },
    { id: "google/gemini-2.5-flash", label: "Gemini 2.5 Flash", costPerUnitUsd: 0.0003, unitLabel: "1K tokens", details: "Very cheap fast reasoning", tier: "budget" },
    { id: "openai/gpt-4.1-mini", label: "GPT-4.1 Mini", costPerUnitUsd: 0.0004, unitLabel: "1K tokens", details: "Balanced bilingual output", tier: "balanced" },
    { id: "deepseek/deepseek-chat", label: "DeepSeek V3", costPerUnitUsd: 0.00027, unitLabel: "1K tokens", details: "Budget creative drafting", tier: "budget" },
  ],
  kling_ai: [
    { id: "kling-v2-master", label: "Kling v2 Master (1080p)", costPerUnitUsd: 0.45, unitLabel: "5s clip", details: "Cinema motion & physics", tier: "flagship" },
    { id: "kling-v1.6-pro", label: "Kling v1.6 Pro", costPerUnitUsd: 0.28, unitLabel: "5s clip", details: "High-detail I2V / T2V", tier: "balanced" },
    { id: "kling-v1.6-std", label: "Kling v1.6 Standard", costPerUnitUsd: 0.14, unitLabel: "5s clip", details: "Fast budget ad shots", tier: "budget" },
  ],
  seedance: [
    { id: "seedance-1.0-pro", label: "Seedance 1.0 Pro (1080p)", costPerUnitUsd: 0.30, unitLabel: "5s clip", details: "Multi-shot narrative consistency", tier: "flagship" },
    { id: "seedance-1.0-lite", label: "Seedance 1.0 Lite (720p)", costPerUnitUsd: 0.10, unitLabel: "5s clip", details: "Fast social & comic animation", tier: "budget" },
  ],
  runway_gen4: [
    { id: "gen4_turbo", label: "Runway Gen-4 Turbo", costPerUnitUsd: 0.25, unitLabel: "5s clip", details: "Fast stylized video generation", tier: "balanced" },
    { id: "gen4_aleph", label: "Runway Gen-4 Pro", costPerUnitUsd: 0.50, unitLabel: "5s clip", details: "Film-grade visual fidelity", tier: "flagship" },
  ],
  hailuo_minimax: [
    { id: "hailuo-02", label: "Hailuo 02 (1080p)", costPerUnitUsd: 0.28, unitLabel: "6s clip", details: "Expressive character motion", tier: "flagship" },
    { id: "video-01-live2d", label: "MiniMax Live2D / Anime", costPerUnitUsd: 0.18, unitLabel: "6s clip", details: "Optimized for cartoons & anime", tier: "balanced" },
  ],
  luma_ray2: [
    { id: "ray-2", label: "Luma Ray 2", costPerUnitUsd: 0.32, unitLabel: "5s clip", details: "Natural camera choreography", tier: "flagship" },
    { id: "ray-flash-2", label: "Luma Ray Flash 2", costPerUnitUsd: 0.12, unitLabel: "5s clip", details: "Rapid iteration previews", tier: "budget" },
  ],
  pika_art: [
    { id: "pika-2.2", label: "Pika 2.2 (Pikaffects)", costPerUnitUsd: 0.20, unitLabel: "5s clip", details: "Viral ad effects & transitions", tier: "balanced" },
    { id: "pika-2.1", label: "Pika 2.1", costPerUnitUsd: 0.14, unitLabel: "5s clip", details: "Budget social loops", tier: "budget" },
  ],
  higgsfield_api: [
    { id: "higgsfield-dop-v1", label: "Higgsfield DoP v1", costPerUnitUsd: 0.20, unitLabel: "clip", details: "Dynamic cinema camera presets", tier: "balanced" },
    { id: "higgsfield-dop-pro", label: "Higgsfield DoP Pro", costPerUnitUsd: 0.38, unitLabel: "clip", details: "Director-grade camera control", tier: "flagship" },
  ],
  ltx_api: [
    { id: "ltx-video-2b-fast", label: "LTX Video 2B Fast", costPerUnitUsd: 0.08, unitLabel: "clip", details: "Ultra-budget rapid draft shots", tier: "budget" },
    { id: "ltx-video-13b-pro", label: "LTX Video 13B Pro", costPerUnitUsd: 0.18, unitLabel: "clip", details: "Sharper motion & lighting", tier: "balanced" },
  ],
  fal_ai: [
    { id: "flux/dev", label: "Fal Flux Dev", costPerUnitUsd: 0.025, unitLabel: "image", details: "Sharp commercial visuals", tier: "balanced" },
    { id: "flux/schnell", label: "Fal Flux Schnell", costPerUnitUsd: 0.003, unitLabel: "image", details: "Cheapest fast drafts", tier: "budget" },
    { id: "kling-video/v1.6/pro", label: "Fal Kling v1.6 Pro", costPerUnitUsd: 0.28, unitLabel: "5s clip", details: "Via Fal serverless queue", tier: "flagship" },
    { id: "wan-i2v", label: "Fal Wan 2.1 I2V", costPerUnitUsd: 0.12, unitLabel: "5s clip", details: "Affordable image-to-video", tier: "budget" },
  ],
  replicate: [
    { id: "wan-2.1-i2v-480p", label: "Wan 2.1 I2V 480p", costPerUnitUsd: 0.09, unitLabel: "5s clip", details: "Low-cost motion tests", tier: "budget" },
    { id: "black-forest-labs/flux-1.1-pro", label: "Flux 1.1 Pro", costPerUnitUsd: 0.04, unitLabel: "image", details: "Flagship photoreal image", tier: "flagship" },
  ],
  rask_ai: [
    { id: "rask-dub-lip-sync", label: "Rask Dub + Lip-Sync", costPerUnitUsd: 1.5, unitLabel: "minute", details: "130+ language auto-dub", tier: "flagship" },
    { id: "rask-translate-voice", label: "Rask Voice Translate", costPerUnitUsd: 0.9, unitLabel: "minute", details: "Voice translation without lip-sync", tier: "balanced" },
  ],
  suno_audio: [
    { id: "suno-v4.5", label: "Suno v4.5 Full Song", costPerUnitUsd: 0.10, unitLabel: "track", details: "Vocal jingles & soundtracks", tier: "flagship" },
    { id: "suno-v4", label: "Suno v4 Instrumental", costPerUnitUsd: 0.06, unitLabel: "track", details: "Clean background score", tier: "balanced" },
  ],
  cartesia_sonic: [
    { id: "sonic-2", label: "Cartesia Sonic 2", costPerUnitUsd: 0.09, unitLabel: "minute", details: "Sub-100ms low-latency voice", tier: "flagship" },
    { id: "sonic-english", label: "Cartesia Sonic Lite", costPerUnitUsd: 0.05, unitLabel: "minute", details: "Budget ad narration", tier: "budget" },
  ],
  runpod_serverless: [
    { id: "wan-2.1-i2v-14b", label: "Wan 2.1 I2V 14B", costPerUnitUsd: 0.12, unitLabel: "5s clip", details: "Dedicated serverless worker", tier: "balanced" },
    { id: "ltx-comfy-worker", label: "LTX ComfyUI Worker", costPerUnitUsd: 0.07, unitLabel: "5s clip", details: "Custom JSON workflow", tier: "budget" },
  ],
  runpod_pods: [
    { id: "NVIDIA RTX 4090 Pod", label: "RTX 4090 (24GB VRAM)", costPerUnitUsd: 0.69, unitLabel: "hour", details: "Great for Flux & Wan", tier: "balanced" },
    { id: "NVIDIA A40 / RTX 4090 Pod", label: "NVIDIA A40 (48GB VRAM)", costPerUnitUsd: 0.79, unitLabel: "hour", details: "Heavy training & batch video", tier: "flagship" },
    { id: "NVIDIA L4 Pod", label: "NVIDIA L4 (24GB VRAM)", costPerUnitUsd: 0.39, unitLabel: "hour", details: "Budget inference pod", tier: "budget" },
  ],
  railway: [
    { id: "App + Worker + Redis", label: "Hobby App + Redis", costPerUnitUsd: 0.03, unitLabel: "hour", details: "API proxy & webhooks", tier: "budget" },
    { id: "Pro Cluster (8vCPU)", label: "Pro Queue Cluster", costPerUnitUsd: 0.12, unitLabel: "hour", details: "High-concurrency jobs", tier: "flagship" },
  ],

  // === 1ST-PARTY CLOUD APIs ===
  gemini: [
    { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro", costPerUnitUsd: 0.0025, unitLabel: "1K tokens", details: "Deep story & architecture", tier: "flagship" },
    { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash", costPerUnitUsd: 0.0003, unitLabel: "1K tokens", details: "Fast multimodal scripting", tier: "balanced" },
    { id: "gemini-2.0-flash", label: "Gemini 2.0 Flash", costPerUnitUsd: 0.0004, unitLabel: "1K tokens", details: "Bilingual EN/BN workhorse", tier: "budget" },
    { id: "imagen-3.0-generate-002", label: "Imagen 3.0", costPerUnitUsd: 0.03, unitLabel: "image", details: "Google native image gen", tier: "flagship" },
  ],
  veo_3: [
    { id: "veo-3.0-generate", label: "Google Veo 3 (With Audio)", costPerUnitUsd: 0.75, unitLabel: "second", details: "Flagship video + native audio", tier: "flagship" },
    { id: "veo-3.0-fast-generate", label: "Google Veo 3 Fast", costPerUnitUsd: 0.40, unitLabel: "second", details: "Faster Veo 3 ad rendering", tier: "balanced" },
    { id: "veo-2.0-generate", label: "Google Veo 2", costPerUnitUsd: 0.35, unitLabel: "second", details: "Video-only budget option", tier: "budget" },
  ],
  elevenlabs: [
    { id: "eleven_multilingual_v2", label: "Eleven Multilingual v2", costPerUnitUsd: 0.18, unitLabel: "minute", details: "Expressive EN/BN/HI voices", tier: "flagship" },
    { id: "eleven_flash_v2_5", label: "Eleven Flash v2.5", costPerUnitUsd: 0.09, unitLabel: "minute", details: "50% cheaper ultra-fast TTS", tier: "budget" },
    { id: "eleven_turbo_v2_5", label: "Eleven Turbo v2.5", costPerUnitUsd: 0.11, unitLabel: "minute", details: "Balanced speed & emotion", tier: "balanced" },
    { id: "sound_effects_v1", label: "Eleven SFX Generator", costPerUnitUsd: 0.05, unitLabel: "clip", details: "Custom foley & cinema SFX", tier: "balanced" },
  ],
  openai_api: [
    { id: "gpt-4.1", label: "GPT-4.1", costPerUnitUsd: 0.002, unitLabel: "1K tokens", details: "Flagship script & coding", tier: "flagship" },
    { id: "gpt-4.1-mini", label: "GPT-4.1 Mini", costPerUnitUsd: 0.0004, unitLabel: "1K tokens", details: "Fast low-cost prompting", tier: "budget" },
    { id: "sora-2", label: "OpenAI Sora 2", costPerUnitUsd: 0.50, unitLabel: "second", details: "High-coherence cinema video", tier: "flagship" },
    { id: "gpt-4o-mini-tts", label: "GPT-4o Mini TTS", costPerUnitUsd: 0.015, unitLabel: "minute", details: "Affordable natural voice", tier: "budget" },
    { id: "whisper-1", label: "Whisper v1 STT", costPerUnitUsd: 0.006, unitLabel: "minute", details: "Auto-subtitles & transcription", tier: "budget" },
  ],
  anthropic_claude: [
    { id: "claude-sonnet-4", label: "Claude Sonnet 4", costPerUnitUsd: 0.003, unitLabel: "1K tokens", details: "Nuanced dialogue & drama", tier: "flagship" },
    { id: "claude-3.5-haiku", label: "Claude 3.5 Haiku", costPerUnitUsd: 0.0008, unitLabel: "1K tokens", details: "Fast ad hooks & variants", tier: "budget" },
  ],
};

export const CATEGORY_USAGE_MAP: Record<ApiCategory, string[]> = {
  llm: ["Story", "Images", "Ads", "Cartoon"],
  image: ["Images", "Ads", "Cartoon", "Story"],
  video: ["Video", "Editor", "Images", "Ads", "Cartoon"],
  voice: ["Audio", "Story", "Cartoon", "Editor"],
  dubbing: ["Audio", "Story", "Editor"],
  music: ["Audio", "Editor", "Cartoon"],
  infra: ["All Modules"],
};

export function getCatalogForProvider(providerId: string): ModelCatalogItem[] {
  return PROVIDER_MODEL_CATALOG[providerId] || [];
}

export function findCatalogModel(
  providerId: string,
  modelId: string
): ModelCatalogItem | undefined {
  return getCatalogForProvider(providerId).find((m) => m.id === modelId);
}

export function getActiveProvidersForTab(
  providers: ApiProviderConfig[],
  tab: "Story" | "Images" | "Ads" | "Audio" | "Video" | "Cartoon" | "Editor"
): ApiProviderConfig[] {
  return providers.filter((p) => {
    if (!p.enabled) return false;
    const tabs = p.usedInTabs || CATEGORY_USAGE_MAP[p.category] || [];
    if (tabs.includes("All Modules")) return true;
    if (tab === "Images" && tabs.includes("Ads")) return true;
    return tabs.includes(tab);
  });
}
