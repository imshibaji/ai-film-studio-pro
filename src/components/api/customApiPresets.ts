import { ApiCategory, ApiProviderConfig, ApiTier, AuthHeaderType, BillingModel, Currency, Language } from "../../types/studio";

export interface CustomApiModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddProviders: (newProviders: ApiProviderConfig[]) => void;
  language: Language;
  currency: Currency;
}

export interface DiscoveredModelRow {
  selected: boolean;
  id: string;
  label: string;
  category: ApiCategory;
  costPerUnitUsd: number;
  unitLabel: string;
  tier: "budget" | "balanced" | "flagship";
  details?: string;
}

export interface ParsedImportProvider {
  selected: boolean;
  config: ApiProviderConfig;
}

export const FREE_LLM_API_REFERENCE_MANIFEST = {
  hubName: "Free LLM API Hub (Reference Gateway)",
  pricingPlan: "Free Tier ($0)",
  authHeaderType: "bearer",
  services: [
    {
      name: "Free LLM API — Text & Script LLM",
      category: "llm",
      tier: "free_local",
      billingModel: "per_1k_tokens",
      endpoint: "http://localhost:3001/v1",
      modelsEndpoint: "/models",
      pricingPlanName: "Free Tier ($0)",
      unitLabel: "1K tokens",
      costPerUnitUsd: 0,
      notes: "Imported from Free LLM API reference hub — Story, Script, Dialogue & Flipbook generation.",
      models: [
        { id: "llama-3.3-70b-free", label: "Llama 3.3 70B (Free)", costPerUnitUsd: 0, unitLabel: "1K tokens", tier: "flagship", details: "Best bilingual creative writing" },
        { id: "qwen-2.5-32b-free", label: "Qwen 2.5 32B (Free)", costPerUnitUsd: 0, unitLabel: "1K tokens", tier: "balanced", details: "Fast EN/BN script & SRT" },
        { id: "gemma-3-12b-free", label: "Gemma 3 12B (Free)", costPerUnitUsd: 0, unitLabel: "1K tokens", tier: "budget", details: "Lightweight dialogue drafting" },
      ],
    },
    {
      name: "Free LLM API — Image Generation",
      category: "image",
      tier: "free_local",
      billingModel: "per_request",
      endpoint: "http://localhost:3001/v1/images",
      modelsEndpoint: "/models",
      pricingPlanName: "Free Tier ($0)",
      unitLabel: "image",
      costPerUnitUsd: 0,
      notes: "Imported from Free LLM API reference hub — Character sheets, backgrounds & comic frames.",
      models: [
        { id: "flux-schnell-free", label: "Flux Schnell (Free)", costPerUnitUsd: 0, unitLabel: "image", tier: "budget", details: "Fast 4-step image gen" },
        { id: "flux-dev-free", label: "Flux Dev (Free)", costPerUnitUsd: 0, unitLabel: "image", tier: "flagship", details: "High-detail keyframes" },
      ],
    },
    {
      name: "Free LLM API — Video Generation",
      category: "video",
      tier: "free_local",
      billingModel: "per_request",
      endpoint: "http://localhost:3001/v1/video",
      modelsEndpoint: "/models",
      pricingPlanName: "Free Tier ($0)",
      unitLabel: "5s clip",
      costPerUnitUsd: 0,
      notes: "Imported from Free LLM API reference hub — Text/Image-to-Video clips.",
      models: [
        { id: "wan-2.1-free", label: "Wan 2.1 I2V (Free)", costPerUnitUsd: 0, unitLabel: "5s clip", tier: "balanced", details: "Smooth image-to-video" },
        { id: "ltx-video-free", label: "LTX Video Fast (Free)", costPerUnitUsd: 0, unitLabel: "5s clip", tier: "budget", details: "Quick preview shots" },
      ],
    },
    {
      name: "Free LLM API — Audio / Voice TTS",
      category: "voice",
      tier: "free_local",
      billingModel: "per_minute",
      endpoint: "http://localhost:3001/v1/audio",
      modelsEndpoint: "/models",
      pricingPlanName: "Free Tier ($0)",
      unitLabel: "minute",
      costPerUnitUsd: 0,
      notes: "Imported from Free LLM API reference hub — Voiceover & dialogue narration.",
      models: [
        { id: "kokoro-tts-free", label: "Kokoro 82M TTS (Free)", costPerUnitUsd: 0, unitLabel: "minute", tier: "budget", details: "Fast narration" },
        { id: "xtts-v2-free", label: "XTTS-v2 Multilingual (Free)", costPerUnitUsd: 0, unitLabel: "minute", tier: "flagship", details: "EN/BN/HI voice cloning" },
      ],
    },
    {
      name: "Free LLM API — Music & SFX",
      category: "music",
      tier: "free_local",
      billingModel: "per_request",
      endpoint: "http://localhost:3001/v1/music",
      modelsEndpoint: "/models",
      pricingPlanName: "Free Tier ($0)",
      unitLabel: "track",
      costPerUnitUsd: 0,
      notes: "Imported from Free LLM API reference hub — Background score & SFX.",
      models: [
        { id: "musicgen-medium-free", label: "MusicGen Medium (Free)", costPerUnitUsd: 0, unitLabel: "track", tier: "balanced", details: "Cinematic BGM" },
      ],
    },
  ],
};

export interface QuickPreset {
  id: string;
  title: string;
  subtitle: string;
  hubGroupName: string;
  category: ApiCategory;
  tier: ApiTier;
  pricingPlanName: string;
  endpoint: string;
  modelsEndpoint: string;
  authHeaderType: AuthHeaderType;
  billingModel: BillingModel;
  unitLabel: string;
  costPerUnitUsd: number;
  notes: string;
  sampleModels: DiscoveredModelRow[];
}

export const QUICK_PRESETS: QuickPreset[] = [
  {
    id: "preset_cloudflare_workers_ai",
    title: "Cloudflare Workers AI (FREE Daily Image)",
    subtitle: "10,000 Neurons/day free (~230 FLUX.1 Schnell images/day)",
    hubGroupName: "Cloudflare Workers AI",
    category: "image",
    tier: "third_party_infra",
    pricingPlanName: "Free Daily (10K Neurons)",
    endpoint: "https://api.cloudflare.com/client/v4/accounts/YOUR_ACCOUNT_ID/ai/run/@cf/black-forest-labs/flux-1-schnell",
    modelsEndpoint: "",
    authHeaderType: "bearer",
    billingModel: "per_request",
    unitLabel: "image",
    costPerUnitUsd: 0,
    notes: "Replace YOUR_ACCOUNT_ID in endpoint and paste your Cloudflare Workers AI API token.",
    sampleModels: [
      { selected: true, id: "@cf/black-forest-labs/flux-1-schnell", label: "FLUX.1 Schnell (Free ~230/day)", category: "image", costPerUnitUsd: 0, unitLabel: "image", tier: "budget" },
    ],
  },
  {
    id: "preset_nvidia_nim_image",
    title: "NVIDIA Build API (FREE Test Image)",
    subtitle: "FLUX.1 Schnell · Free dev testing (build.nvidia.com)",
    hubGroupName: "NVIDIA Build API",
    category: "image",
    tier: "third_party_infra",
    pricingPlanName: "Free Trial Testing",
    endpoint: "https://integrate.api.nvidia.com/v1",
    modelsEndpoint: "https://integrate.api.nvidia.com/v1/models",
    authHeaderType: "bearer",
    billingModel: "per_request",
    unitLabel: "image",
    costPerUnitUsd: 0,
    notes: "Up to 40 req/min for testing & evaluation under NVIDIA API Trial Terms.",
    sampleModels: [
      { selected: true, id: "black-forest-labs/flux.1-schnell", label: "FLUX.1 Schnell (Free Test)", category: "image", costPerUnitUsd: 0, unitLabel: "image", tier: "budget" },
    ],
  },
  {
    id: "preset_modelslab_video",
    title: "ModelsLab (Low-Cost Video API)",
    subtitle: "CogVideoX $0.05 · Wan 2.2 $0.075 · LTX 2.3 $0.075 per clip",
    hubGroupName: "ModelsLab Video",
    category: "video",
    tier: "third_party_infra",
    pricingPlanName: "Pay-Per-Clip",
    endpoint: "https://modelslab.com/api/v6/video",
    modelsEndpoint: "",
    authHeaderType: "bearer",
    billingModel: "per_request",
    unitLabel: "5s clip",
    costPerUnitUsd: 0.05,
    notes: "Ultra-cheap video generation for testing without monthly subscription.",
    sampleModels: [
      { selected: true, id: "cogvideox", label: "CogVideoX ($0.05/clip)", category: "video", costPerUnitUsd: 0.05, unitLabel: "5s clip", tier: "budget" },
      { selected: true, id: "wan2.2", label: "Wan 2.2 ($0.075/clip)", category: "video", costPerUnitUsd: 0.075, unitLabel: "5s clip", tier: "balanced" },
      { selected: true, id: "ltx-2.3", label: "LTX 2.3 ($0.075/clip)", category: "video", costPerUnitUsd: 0.075, unitLabel: "5s clip", tier: "balanced" },
    ],
  },
  {
    id: "preset_mlx_audio_mac",
    title: "MLX-Audio (macOS Apple Silicon)",
    subtitle: "Best free local audio server on M1/M2/M3/M4 Mac ($0)",
    hubGroupName: "MLX-Audio Local",
    category: "voice",
    tier: "free_local",
    pricingPlanName: "Free Local ($0)",
    endpoint: "http://127.0.0.1:8000/v1",
    modelsEndpoint: "http://127.0.0.1:8000/v1/models",
    authHeaderType: "none",
    billingModel: "per_minute",
    unitLabel: "minute",
    costPerUnitUsd: 0,
    notes: "Start via: mlx_audio.server --host 127.0.0.1 --port 8000",
    sampleModels: [
      { selected: true, id: "mlx-community/Kokoro-82M-bf16", label: "Kokoro 82M (Local Mac TTS)", category: "voice", costPerUnitUsd: 0, unitLabel: "minute", tier: "budget" },
    ],
  },
  {
    id: "preset_localai_all_in_one",
    title: "LocalAI (All-in-One Local)",
    subtitle: "Text + Image + Video + Audio via http://localhost:8080/v1 ($0)",
    hubGroupName: "LocalAI (All-in-One)",
    category: "llm",
    tier: "free_local",
    pricingPlanName: "Free Local ($0)",
    endpoint: "http://localhost:8080/v1",
    modelsEndpoint: "http://localhost:8080/v1/models",
    authHeaderType: "none",
    billingModel: "per_1k_tokens",
    unitLabel: "1K tokens",
    costPerUnitUsd: 0,
    notes: "Unified OpenAI/Anthropic/ElevenLabs-compatible local server. Install backends from LocalAI Model Gallery.",
    sampleModels: [
      { selected: true, id: "llama-3.2-3b-instruct", label: "Llama 3.2 3B (Text)", category: "llm", costPerUnitUsd: 0, unitLabel: "1K tokens", tier: "balanced" },
      { selected: true, id: "flux.1-schnell", label: "Flux.1 Schnell (Image)", category: "image", costPerUnitUsd: 0, unitLabel: "image", tier: "budget" },
      { selected: true, id: "wan-2.1", label: "Wan 2.1 (Video)", category: "video", costPerUnitUsd: 0, unitLabel: "5s clip", tier: "balanced" },
      { selected: true, id: "kokoro-tts", label: "Kokoro TTS / Whisper (Audio)", category: "voice", costPerUnitUsd: 0, unitLabel: "minute", tier: "budget" },
    ],
  },
  {
    id: "preset_free_llm_api",
    title: "Free LLM API (Gateway App)",
    subtitle: "Text + Image + Video + Audio multi-modal free hub",
    hubGroupName: "Free LLM API Hub",
    category: "llm",
    tier: "free_local",
    pricingPlanName: "Free Tier ($0)",
    endpoint: "http://localhost:3001/v1",
    modelsEndpoint: "/models",
    authHeaderType: "bearer",
    billingModel: "per_1k_tokens",
    unitLabel: "1K tokens",
    costPerUnitUsd: 0,
    notes: "Reference multi-service Free LLM API gateway supporting auto-loaded models.",
    sampleModels: [
      { selected: true, id: "llama-3.3-70b-free", label: "Llama 3.3 70B (Free)", category: "llm", costPerUnitUsd: 0, unitLabel: "1K tokens", tier: "flagship" },
      { selected: true, id: "flux-schnell-free", label: "Flux Schnell (Free)", category: "image", costPerUnitUsd: 0, unitLabel: "image", tier: "budget" },
      { selected: true, id: "wan-2.1-free", label: "Wan 2.1 I2V (Free)", category: "video", costPerUnitUsd: 0, unitLabel: "5s clip", tier: "balanced" },
      { selected: true, id: "kokoro-tts-free", label: "Kokoro TTS (Free)", category: "voice", costPerUnitUsd: 0, unitLabel: "minute", tier: "budget" },
    ],
  },
  {
    id: "preset_groq",
    title: "Groq Cloud (Free Tier LLM)",
    subtitle: "OpenAI-compatible ultra-fast inference",
    hubGroupName: "Groq Cloud",
    category: "llm",
    tier: "third_party_infra",
    pricingPlanName: "Free Tier / Pay-as-you-go",
    endpoint: "https://api.groq.com/openai/v1",
    modelsEndpoint: "/models",
    authHeaderType: "bearer",
    billingModel: "per_1k_tokens",
    unitLabel: "1K tokens",
    costPerUnitUsd: 0,
    notes: "Ultra-fast Groq LLM API — click Auto-Fetch Models with your API key.",
    sampleModels: [
      { selected: true, id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B Versatile", category: "llm", costPerUnitUsd: 0, unitLabel: "1K tokens", tier: "flagship" },
      { selected: true, id: "llama-3.1-8b-instant", label: "Llama 3.1 8B Instant", category: "llm", costPerUnitUsd: 0, unitLabel: "1K tokens", tier: "budget" },
    ],
  },
  {
    id: "preset_siliconflow",
    title: "SiliconFlow (Multi-Modal)",
    subtitle: "LLM + Image + Video + Audio in one endpoint",
    hubGroupName: "SiliconFlow Hub",
    category: "llm",
    tier: "third_party_infra",
    pricingPlanName: "Free Credits + Paid",
    endpoint: "https://api.siliconflow.cn/v1",
    modelsEndpoint: "/models",
    authHeaderType: "bearer",
    billingModel: "per_1k_tokens",
    unitLabel: "1K tokens",
    costPerUnitUsd: 0.0002,
    notes: "Unified OpenAI-compatible hub for Text, Flux Images, Wan Video & Voice.",
    sampleModels: [
      { selected: true, id: "deepseek-ai/DeepSeek-V3", label: "DeepSeek V3", category: "llm", costPerUnitUsd: 0.0002, unitLabel: "1K tokens", tier: "balanced" },
      { selected: true, id: "black-forest-labs/FLUX.1-schnell", label: "FLUX.1 Schnell", category: "image", costPerUnitUsd: 0, unitLabel: "image", tier: "budget" },
      { selected: true, id: "Wan-AI/Wan2.1-T2V-14B", label: "Wan 2.1 T2V 14B", category: "video", costPerUnitUsd: 0.12, unitLabel: "5s clip", tier: "flagship" },
    ],
  },
  {
    id: "preset_together",
    title: "Together AI (LLM + Image)",
    subtitle: "Open-weight LLMs & Flux image models",
    hubGroupName: "Together AI",
    category: "llm",
    tier: "third_party_infra",
    pricingPlanName: "Pay-as-you-go",
    endpoint: "https://api.together.xyz/v1",
    modelsEndpoint: "/models",
    authHeaderType: "bearer",
    billingModel: "per_1k_tokens",
    unitLabel: "1K tokens",
    costPerUnitUsd: 0.0006,
    notes: "Together AI OpenAI-compatible endpoint for script LLMs & Flux images.",
    sampleModels: [
      { selected: true, id: "meta-llama/Llama-3.3-70B-Instruct-Turbo", label: "Llama 3.3 70B Turbo", category: "llm", costPerUnitUsd: 0.0008, unitLabel: "1K tokens", tier: "flagship" },
      { selected: true, id: "black-forest-labs/FLUX.1-schnell-Free", label: "FLUX.1 Schnell Free", category: "image", costPerUnitUsd: 0, unitLabel: "image", tier: "budget" },
    ],
  },
  {
    id: "preset_cerebras",
    title: "Cerebras Inference",
    subtitle: "Ultra-fast free tier LLM API",
    hubGroupName: "Cerebras",
    category: "llm",
    tier: "third_party_infra",
    pricingPlanName: "Free Tier ($0)",
    endpoint: "https://api.cerebras.ai/v1",
    modelsEndpoint: "/models",
    authHeaderType: "bearer",
    billingModel: "per_1k_tokens",
    unitLabel: "1K tokens",
    costPerUnitUsd: 0,
    notes: "High-speed Cerebras OpenAI-compatible API.",
    sampleModels: [
      { selected: true, id: "llama3.1-8b", label: "Llama 3.1 8B", category: "llm", costPerUnitUsd: 0, unitLabel: "1K tokens", tier: "budget" },
      { selected: true, id: "llama-3.3-70b", label: "Llama 3.3 70B", category: "llm", costPerUnitUsd: 0, unitLabel: "1K tokens", tier: "flagship" },
    ],
  },
  {
    id: "preset_litellm",
    title: "LiteLLM / One-API / vLLM Local",
    subtitle: "Self-hosted universal multi-provider proxy",
    hubGroupName: "Local Universal Proxy",
    category: "llm",
    tier: "free_local",
    pricingPlanName: "Self-Hosted ($0)",
    endpoint: "http://localhost:4000/v1",
    modelsEndpoint: "/models",
    authHeaderType: "bearer",
    billingModel: "per_1k_tokens",
    unitLabel: "1K tokens",
    costPerUnitUsd: 0,
    notes: "Self-hosted proxy aggregating local + cloud LLMs, image, audio & video APIs.",
    sampleModels: [],
  },
];

export const CATEGORY_OPTIONS: { id: ApiCategory; label: string; bn: string }[] = [
  { id: "llm", label: "Text / LLM Generation", bn: "টেক্সট / LLM জেনারেশন" },
  { id: "image", label: "Image Generation", bn: "ইমেজ জেনারেশন" },
  { id: "video", label: "Video Generation", bn: "ভিডিও জেনারেশন" },
  { id: "voice", label: "Voice / Audio TTS", bn: "ভয়েস / অডিও TTS" },
  { id: "music", label: "Music / SFX", bn: "মিউজিক / SFX" },
  { id: "dubbing", label: "Dubbing / Lip-Sync", bn: "ডাবিং / লিপ-সিঙ্ক" },
  { id: "infra", label: "Infra / GPU Server", bn: "ইনফ্রা / GPU সার্ভার" },
];

export function slugify(str: string): string {
  return (
    str
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "")
      .slice(0, 32) || "custom"
  );
}

export function tierToGroup(tier: ApiTier): ApiProviderConfig["providerGroup"] {
  if (tier === "free_local") return "Self-Hosted / Local";
  if (tier === "optional_paid") return "1st-Party Cloud API";
  return "3rd-Party Gateway / Infra";
}

export function categoryLabel(cat: ApiCategory, bn: boolean): string {
  const found = CATEGORY_OPTIONS.find((c) => c.id === cat);
  return found ? (bn ? found.bn : found.label) : cat;
}

