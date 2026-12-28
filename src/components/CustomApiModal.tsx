import React, { useState } from "react";
import {
  X,
  Plus,
  RefreshCw,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Upload,
  Globe,
  Sparkles,
  FileJson,
  Layers,
  Trash2,
  Eye,
  EyeOff,
  Download,
} from "lucide-react";
import {
  ApiCategory,
  ApiProviderConfig,
  ApiTier,
  AuthHeaderType,
  BillingModel,
  Currency,
  Language,
  ModelCatalogItem,
} from "../types/studio";
import {
  buildAuthHeaders,
  buildModelsUrl,
  defaultUnitForCategory,
  detectModelCategory,
  parseUnknownModelsPayload,
} from "../utils/llm";
import { CATEGORY_USAGE_MAP } from "../utils/modelCatalog";
import { formatRateLabel } from "../utils/currency";

interface CustomApiModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddProviders: (newProviders: ApiProviderConfig[]) => void;
  language: Language;
  currency: Currency;
}

interface DiscoveredModelRow {
  selected: boolean;
  id: string;
  label: string;
  category: ApiCategory;
  costPerUnitUsd: number;
  unitLabel: string;
  tier: "budget" | "balanced" | "flagship";
  details?: string;
}

interface ParsedImportProvider {
  selected: boolean;
  config: ApiProviderConfig;
}

const FREE_LLM_API_REFERENCE_MANIFEST = {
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

interface QuickPreset {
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

const QUICK_PRESETS: QuickPreset[] = [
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

const CATEGORY_OPTIONS: { id: ApiCategory; label: string; bn: string }[] = [
  { id: "llm", label: "Text / LLM Generation", bn: "টেক্সট / LLM জেনারেশন" },
  { id: "image", label: "Image Generation", bn: "ইমেজ জেনারেশন" },
  { id: "video", label: "Video Generation", bn: "ভিডিও জেনারেশন" },
  { id: "voice", label: "Voice / Audio TTS", bn: "ভয়েস / অডিও TTS" },
  { id: "music", label: "Music / SFX", bn: "মিউজিক / SFX" },
  { id: "dubbing", label: "Dubbing / Lip-Sync", bn: "ডাবিং / লিপ-সিঙ্ক" },
  { id: "infra", label: "Infra / GPU Server", bn: "ইনফ্রা / GPU সার্ভার" },
];

function slugify(str: string): string {
  return (
    str
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "")
      .slice(0, 32) || "custom"
  );
}

function tierToGroup(tier: ApiTier): ApiProviderConfig["providerGroup"] {
  if (tier === "free_local") return "Self-Hosted / Local";
  if (tier === "optional_paid") return "1st-Party Cloud API";
  return "3rd-Party Gateway / Infra";
}

function categoryLabel(cat: ApiCategory, bn: boolean): string {
  const found = CATEGORY_OPTIONS.find((c) => c.id === cat);
  return found ? (bn ? found.bn : found.label) : cat;
}

export const CustomApiModal: React.FC<CustomApiModalProps> = ({
  isOpen,
  onClose,
  onAddProviders,
  language,
  currency,
}) => {
  const bn = language === "bn";
  const [activeTab, setActiveTab] = useState<"single" | "import" | "presets">("single");

  // Tab 1: Single / Unknown Provider state
  const [name, setName] = useState("");
  const [hubGroupName, setHubGroupName] = useState("");
  const [category, setCategory] = useState<ApiCategory>("llm");
  const [tier, setTier] = useState<ApiTier>("free_local");
  const [pricingPlanName, setPricingPlanName] = useState("Free Tier ($0)");
  const [endpoint, setEndpoint] = useState("http://localhost:3001/v1");
  const [modelsEndpoint, setModelsEndpoint] = useState("/models");
  const [authHeaderType, setAuthHeaderType] = useState<AuthHeaderType>("bearer");
  const [customAuthHeaderName, setCustomAuthHeaderName] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [billingModel, setBillingModel] = useState<BillingModel>("per_1k_tokens");
  const [unitLabel, setUnitLabel] = useState("1K tokens");
  const [costPerUnitUsd, setCostPerUnitUsd] = useState(0);
  const [notes, setNotes] = useState("");
  const [autoSplitByCategory, setAutoSplitByCategory] = useState(true);
  const [discoveredModels, setDiscoveredModels] = useState<DiscoveredModelRow[]>([]);
  const [fetchStatus, setFetchStatus] = useState<{
    phase: "idle" | "fetching" | "ready" | "error";
    message: string;
  }>({ phase: "idle", message: "" });

  // Manual model inline input
  const [manualModelId, setManualModelId] = useState("");
  const [manualModelCost, setManualModelCost] = useState("0");
  const [manualModelCat, setManualModelCat] = useState<ApiCategory>("llm");

  // Tab 2: Multi-Service JSON Import state
  const [manifestUrl, setManifestUrl] = useState("");
  const [manifestText, setManifestText] = useState("");
  const [importApiKey, setImportApiKey] = useState("");
  const [parsedImports, setParsedImports] = useState<ParsedImportProvider[]>([]);
  const [importStatus, setImportStatus] = useState<{
    phase: "idle" | "loading" | "ready" | "error";
    message: string;
  }>({ phase: "idle", message: "" });

  if (!isOpen) return null;

  const handleCategoryChange = (next: ApiCategory) => {
    setCategory(next);
    setUnitLabel(defaultUnitForCategory(next));
    setManualModelCat(next);
    if (next === "llm") setBillingModel("per_1k_tokens");
    else if (next === "voice" || next === "dubbing") setBillingModel("per_minute");
    else if (next === "infra") setBillingModel("per_hour");
    else setBillingModel("per_request");
  };

  const handleAutoFetchModels = async () => {
    if (!endpoint.trim()) {
      setFetchStatus({
        phase: "error",
        message: bn ? "আগে Base Endpoint URL দিন।" : "Please enter a Base Endpoint URL first.",
      });
      return;
    }
    const tempProvider: ApiProviderConfig = {
      id: "temp_probe",
      name: name.trim() || "Custom API",
      providerGroup: tierToGroup(tier),
      category,
      tier,
      billingModel,
      enabled: true,
      endpoint: endpoint.trim(),
      model: "",
      apiKey: apiKey.trim(),
      costPerUnitUsd,
      cloudEquivalentCostPerUnitUsd: 0,
      unitLabel,
      notes,
      authHeaderType,
      customAuthHeaderName: customAuthHeaderName.trim(),
      modelsEndpoint: modelsEndpoint.trim() || "/models",
    };

    const url = buildModelsUrl(tempProvider);
    const headers = buildAuthHeaders(tempProvider);
    setFetchStatus({
      phase: "fetching",
      message: bn ? `সংযোগ হচ্ছে: ${url}...` : `Fetching models from ${url}...`,
    });

    try {
      const res = await fetch(url, { headers });
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`HTTP ${res.status}: ${txt.slice(0, 180)}`);
      }
      const data = await res.json();
      const parsed = parseUnknownModelsPayload(data);
      if (parsed.length === 0) {
        throw new Error(
          bn
            ? "রেসপন্স পাওয়া গেছে কিন্তু কোনো মডেল লিস্ট খুঁজে পাওয়া যায়নি। নিচে ম্যানুয়ালি মডেল যোগ করুন বা JSON Import ব্যবহার করুন।"
            : "Endpoint responded, but no models array was detected. Add models manually below or use JSON Import."
        );
      }

      const rows: DiscoveredModelRow[] = parsed.map((m) => {
        const cat = m.category || category;
        return {
          selected: true,
          id: m.id,
          label: m.label || m.id,
          category: cat,
          costPerUnitUsd: m.costPerUnitUsd ?? (tier === "free_local" ? 0 : costPerUnitUsd),
          unitLabel: m.unitLabel || defaultUnitForCategory(cat),
          tier: m.tier || (m.costPerUnitUsd === 0 ? "budget" : "balanced"),
          details: m.details,
        };
      });
      setDiscoveredModels(rows);
      const uniqueCats = Array.from(new Set(rows.map((r) => r.category)));
      setFetchStatus({
        phase: "ready",
        message: bn
          ? `${rows.length}টি মডেল অটো-লোড হয়েছে (${uniqueCats.length}টি ক্যাটাগরি: ${uniqueCats.join(", ")})।`
          : `Auto-loaded ${rows.length} model(s) across ${uniqueCats.length} category(s): ${uniqueCats.join(", ")}.`,
      });
    } catch (err) {
      setFetchStatus({
        phase: "error",
        message: bn
          ? `অটো-ফেচ ব্যর্থ: ${err instanceof Error ? err.message : String(err)} (CORS ব্লক বা সার্ভার অফলাইন হলে নিচে ম্যানুয়ালি মডেল যোগ করুন অথবা JSON Import ট্যাব ব্যবহার করুন)`
          : `Auto-fetch failed: ${err instanceof Error ? err.message : String(err)} (If server is offline or CORS-blocked, add models manually below or use JSON Import.)`,
      });
    }
  };

  const handleAddManualModel = () => {
    const id = manualModelId.trim();
    if (!id) return;
    const costNum = Math.max(0, Number(manualModelCost) || 0);
    setDiscoveredModels((prev) => [
      ...prev,
      {
        selected: true,
        id,
        label: id,
        category: manualModelCat,
        costPerUnitUsd: costNum,
        unitLabel: defaultUnitForCategory(manualModelCat),
        tier: costNum === 0 ? "budget" : "balanced",
      },
    ]);
    setManualModelId("");
  };

  const handleSaveSingle = () => {
    const baseName = name.trim() || "Custom API Provider";
    const cleanEndpoint = endpoint.trim().replace(/\/+$/, "");
    if (!cleanEndpoint) return;

    const selectedModels = discoveredModels.filter((m) => m.selected);
    const stamp = Date.now().toString(36);

    // If auto-split is enabled and multiple categories were discovered, create one provider card per category!
    if (autoSplitByCategory && selectedModels.length > 0) {
      const grouped = new Map<ApiCategory, DiscoveredModelRow[]>();
      for (const m of selectedModels) {
        const list = grouped.get(m.category) || [];
        list.push(m);
        grouped.set(m.category, list);
      }

      if (grouped.size > 1) {
        const created: ApiProviderConfig[] = [];
        grouped.forEach((rows, cat) => {
          const catalogItems: ModelCatalogItem[] = rows.map((r) => ({
            id: r.id,
            label: r.label,
            costPerUnitUsd: r.costPerUnitUsd,
            unitLabel: r.unitLabel,
            tier: r.tier,
            details: r.details,
          }));
          const first = catalogItems[0];
          created.push({
            id: `custom_${slugify(baseName)}_${cat}_${stamp}`,
            name: `${baseName} (${cat.toUpperCase()})`,
            providerGroup: tierToGroup(tier),
            category: cat,
            tier,
            billingModel:
              cat === "llm"
                ? "per_1k_tokens"
                : cat === "voice" || cat === "dubbing"
                ? "per_minute"
                : cat === "infra"
                ? "per_hour"
                : "per_request",
            enabled: true,
            endpoint: cleanEndpoint,
            model: first.id,
            loadedModels: catalogItems.map((c) => c.id),
            usedInTabs: CATEGORY_USAGE_MAP[cat] || [],
            apiKey: apiKey.trim(),
            costPerUnitUsd: tier === "free_local" ? 0 : first.costPerUnitUsd,
            cloudEquivalentCostPerUnitUsd: 0,
            unitLabel: first.unitLabel,
            notes: notes.trim() || `Custom ${cat} provider imported via API Hub.`,
            isCustom: true,
            hubGroupName: hubGroupName.trim() || baseName,
            pricingPlanName: pricingPlanName.trim() || (tier === "free_local" ? "Free Tier ($0)" : "Custom Plan"),
            authHeaderType,
            customAuthHeaderName: customAuthHeaderName.trim() || undefined,
            modelsEndpoint: modelsEndpoint.trim() || "/models",
            customModels: catalogItems,
          });
        });
        onAddProviders(created);
        onClose();
        return;
      }
    }

    const catalogItems: ModelCatalogItem[] = selectedModels.map((r) => ({
      id: r.id,
      label: r.label,
      costPerUnitUsd: r.costPerUnitUsd,
      unitLabel: r.unitLabel,
      tier: r.tier,
      details: r.details,
    }));

    const activeCat =
      catalogItems.length > 0 && selectedModels.every((m) => m.category === selectedModels[0].category)
        ? selectedModels[0].category
        : category;

    const first = catalogItems[0];
    const provider: ApiProviderConfig = {
      id: `custom_${slugify(baseName)}_${stamp}`,
      name: baseName,
      providerGroup: tierToGroup(tier),
      category: activeCat,
      tier,
      billingModel,
      enabled: true,
      endpoint: cleanEndpoint,
      model: first ? first.id : "default-model",
      loadedModels: catalogItems.length > 0 ? catalogItems.map((c) => c.id) : [],
      usedInTabs: CATEGORY_USAGE_MAP[activeCat] || [],
      apiKey: apiKey.trim(),
      costPerUnitUsd: tier === "free_local" ? 0 : first ? first.costPerUnitUsd : costPerUnitUsd,
      cloudEquivalentCostPerUnitUsd: 0,
      unitLabel: first ? first.unitLabel : unitLabel,
      notes: notes.trim() || `Custom ${activeCat} provider added via API Hub.`,
      isCustom: true,
      hubGroupName: hubGroupName.trim() || undefined,
      pricingPlanName: pricingPlanName.trim() || (tier === "free_local" ? "Free Tier ($0)" : "Custom Plan"),
      authHeaderType,
      customAuthHeaderName: customAuthHeaderName.trim() || undefined,
      modelsEndpoint: modelsEndpoint.trim() || "/models",
      customModels: catalogItems.length > 0 ? catalogItems : undefined,
    };

    onAddProviders([provider]);
    onClose();
  };

  // === Tab 2: JSON / Manifest Import Logic ===
  const parseManifestObject = (parsed: unknown, fallbackKey: string) => {
    const stamp = Date.now().toString(36);
    const out: ParsedImportProvider[] = [];
    const obj = parsed as Record<string, unknown>;

    // Format A: Multi-service hub manifest `{ hubName, services: [...] }`
    if (obj && typeof obj === "object" && Array.isArray(obj.services)) {
      const hubName = String(obj.hubName || obj.name || "Imported API Hub");
      const defaultPlan = String(obj.pricingPlan || obj.pricingPlanName || "Free Tier ($0)");
      const defaultAuth = (String(obj.authHeaderType || "bearer") as AuthHeaderType) || "bearer";

      obj.services.forEach((svcRaw, idx) => {
        if (!svcRaw || typeof svcRaw !== "object") return;
        const svc = svcRaw as Record<string, unknown>;
        const catRaw = String(svc.category || "llm").toLowerCase();
        const cat: ApiCategory = CATEGORY_OPTIONS.some((c) => c.id === catRaw)
          ? (catRaw as ApiCategory)
          : detectModelCategory({ id: String(svc.name || ""), type: catRaw });
        const svcTier: ApiTier =
          svc.tier === "free_local" || svc.tier === "third_party_infra" || svc.tier === "optional_paid"
            ? svc.tier
            : Number(svc.costPerUnitUsd ?? 0) === 0
            ? "free_local"
            : "third_party_infra";
        const modelsRaw = Array.isArray(svc.models) ? svc.models : [];
        const customModels: ModelCatalogItem[] = modelsRaw
          .map((m): ModelCatalogItem => {
            if (typeof m === "string") {
              return {
                id: m,
                label: m,
                costPerUnitUsd: Number(svc.costPerUnitUsd ?? 0),
                unitLabel: String(svc.unitLabel || defaultUnitForCategory(cat)),
                tier: "balanced",
              };
            }
            const mm = m as Record<string, unknown>;
            const rawTier = mm.tier;
            const resolvedTier: ModelCatalogItem["tier"] =
              rawTier === "budget" || rawTier === "balanced" || rawTier === "flagship"
                ? rawTier
                : "balanced";
            return {
              id: String(mm.id || mm.name || ""),
              label: String(mm.label || mm.name || mm.id || ""),
              costPerUnitUsd: Number(mm.costPerUnitUsd ?? mm.price ?? svc.costPerUnitUsd ?? 0),
              unitLabel: String(mm.unitLabel || svc.unitLabel || defaultUnitForCategory(cat)),
              tier: resolvedTier,
              details: typeof mm.details === "string" ? mm.details : undefined,
            };
          })
          .filter((m) => m.id);

        const svcName = String(svc.name || `${hubName} — ${cat.toUpperCase()}`);
        const first = customModels[0];
        out.push({
          selected: true,
          config: {
            id: `custom_${slugify(svcName)}_${idx}_${stamp}`,
            name: svcName,
            providerGroup: tierToGroup(svcTier),
            category: cat,
            tier: svcTier,
            billingModel:
              (svc.billingModel as BillingModel) ||
              (cat === "llm" ? "per_1k_tokens" : cat === "voice" || cat === "dubbing" ? "per_minute" : "per_request"),
            enabled: true,
            endpoint: String(svc.endpoint || obj.baseUrl || "http://localhost:3001/v1"),
            model: first ? first.id : String(svc.model || ""),
            loadedModels: customModels.map((m) => m.id),
            usedInTabs: CATEGORY_USAGE_MAP[cat] || [],
            apiKey: String(svc.apiKey || fallbackKey || ""),
            costPerUnitUsd: first ? first.costPerUnitUsd : Number(svc.costPerUnitUsd ?? 0),
            cloudEquivalentCostPerUnitUsd: 0,
            unitLabel: first ? first.unitLabel : String(svc.unitLabel || defaultUnitForCategory(cat)),
            notes: String(svc.notes || `Imported from ${hubName}`),
            isCustom: true,
            hubGroupName: hubName,
            pricingPlanName: String(svc.pricingPlanName || defaultPlan),
            authHeaderType: (svc.authHeaderType as AuthHeaderType) || defaultAuth,
            modelsEndpoint: String(svc.modelsEndpoint || "/models"),
            customModels,
          },
        });
      });
      return out;
    }

    // Format B: OpenAI / OpenRouter `/models` JSON dump → auto-split by category!
    const models = parseUnknownModelsPayload(parsed);
    if (models.length > 0) {
      const grouped = new Map<ApiCategory, ModelCatalogItem[]>();
      for (const m of models) {
        const cat = m.category || "llm";
        const arr = grouped.get(cat) || [];
        arr.push({
          id: m.id,
          label: m.label,
          costPerUnitUsd: m.costPerUnitUsd ?? 0,
          unitLabel: m.unitLabel || defaultUnitForCategory(cat),
          tier: m.tier || "balanced",
          details: m.details,
        });
        grouped.set(cat, arr);
      }
      grouped.forEach((items, cat) => {
        const first = items[0];
        const isFree = items.every((i) => i.costPerUnitUsd === 0);
        out.push({
          selected: true,
          config: {
            id: `custom_import_${cat}_${stamp}`,
            name: `Imported API (${cat.toUpperCase()})`,
            providerGroup: isFree ? "Self-Hosted / Local" : "3rd-Party Gateway / Infra",
            category: cat,
            tier: isFree ? "free_local" : "third_party_infra",
            billingModel: cat === "llm" ? "per_1k_tokens" : cat === "voice" ? "per_minute" : "per_request",
            enabled: true,
            endpoint: manifestUrl.trim() ? manifestUrl.trim().replace(/\/models.*$/, "") : "https://api.example.com/v1",
            model: first.id,
            loadedModels: items.map((i) => i.id),
            usedInTabs: CATEGORY_USAGE_MAP[cat] || [],
            apiKey: fallbackKey,
            costPerUnitUsd: first.costPerUnitUsd,
            cloudEquivalentCostPerUnitUsd: 0,
            unitLabel: first.unitLabel,
            notes: `Auto-imported ${items.length} ${cat} model(s) from JSON payload.`,
            isCustom: true,
            hubGroupName: "Imported JSON Hub",
            pricingPlanName: isFree ? "Free Tier ($0)" : "Custom Imported Pricing",
            authHeaderType: "bearer",
            modelsEndpoint: "/models",
            customModels: items,
          },
        });
      });
    }

    return out;
  };

  const handleParseManifestText = () => {
    if (!manifestText.trim()) {
      setImportStatus({
        phase: "error",
        message: bn ? "JSON টেক্সট পেস্ট করুন অথবা রেফারেন্স টেমপ্লেট লোড করুন।" : "Paste JSON text or load the reference template first.",
      });
      return;
    }
    try {
      const parsed = JSON.parse(manifestText);
      const results = parseManifestObject(parsed, importApiKey.trim());
      if (results.length === 0) {
        throw new Error(bn ? "JSON থেকে কোনো প্রোভাইডার বা মডেল পাওয়া যায়নি।" : "No providers or models found in this JSON.");
      }
      setParsedImports(results);
      setImportStatus({
        phase: "ready",
        message: bn
          ? `${results.length}টি ক্যাটাগরি সার্ভিস সফলভাবে শনাক্ত হয়েছে। নিচে দেখে Import করুন।`
          : `Detected ${results.length} service provider(s) ready to import.`,
      });
    } catch (err) {
      setImportStatus({
        phase: "error",
        message: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const handleFetchManifestUrl = async () => {
    if (!manifestUrl.trim()) return;
    setImportStatus({
      phase: "loading",
      message: bn ? `লোড হচ্ছে: ${manifestUrl}...` : `Fetching ${manifestUrl}...`,
    });
    try {
      const headers: Record<string, string> = {};
      if (importApiKey.trim()) headers["Authorization"] = `Bearer ${importApiKey.trim()}`;
      const res = await fetch(manifestUrl.trim(), { headers });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setManifestText(JSON.stringify(json, null, 2));
      const results = parseManifestObject(json, importApiKey.trim());
      setParsedImports(results);
      setImportStatus({
        phase: "ready",
        message: bn
          ? `URL থেকে ${results.length}টি সার্ভিস লোড হয়েছে!`
          : `Loaded ${results.length} service(s) from URL!`,
      });
    } catch (err) {
      setImportStatus({
        phase: "error",
        message: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const handleUploadJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      setManifestText(text);
      try {
        const parsed = JSON.parse(text);
        const results = parseManifestObject(parsed, importApiKey.trim());
        setParsedImports(results);
        setImportStatus({
          phase: "ready",
          message: bn
            ? `${file.name} থেকে ${results.length}টি সার্ভিস পার্স হয়েছে।`
            : `Parsed ${results.length} service(s) from ${file.name}.`,
        });
      } catch (err) {
        setImportStatus({
          phase: "error",
          message: err instanceof Error ? err.message : String(err),
        });
      }
    };
    reader.readAsText(file);
  };

  const handleLoadReferenceTemplate = () => {
    const text = JSON.stringify(FREE_LLM_API_REFERENCE_MANIFEST, null, 2);
    setManifestText(text);
    const results = parseManifestObject(FREE_LLM_API_REFERENCE_MANIFEST, importApiKey.trim());
    setParsedImports(results);
    setImportStatus({
      phase: "ready",
      message: bn
        ? "Free LLM API রেফারেন্স হাব লোড হয়েছে (Text, Image, Video, Voice, Music) — চাইলে এডিট করে Import করুন।"
        : "Loaded Free LLM API reference hub (Text, Image, Video, Voice, Music). Customize and import below.",
    });
  };

  const handleImportSelected = () => {
    const chosen = parsedImports.filter((p) => p.selected).map((p) => p.config);
    if (chosen.length === 0) return;
    onAddProviders(chosen);
    onClose();
  };

  const applyQuickPreset = (p: QuickPreset) => {
    setName(p.title);
    setHubGroupName(p.hubGroupName);
    setCategory(p.category);
    setTier(p.tier);
    setPricingPlanName(p.pricingPlanName);
    setEndpoint(p.endpoint);
    setModelsEndpoint(p.modelsEndpoint);
    setAuthHeaderType(p.authHeaderType);
    setBillingModel(p.billingModel);
    setUnitLabel(p.unitLabel);
    setCostPerUnitUsd(p.costPerUnitUsd);
    setNotes(p.notes);
    setDiscoveredModels(p.sampleModels);
    setFetchStatus({
      phase: "ready",
      message: bn
        ? `${p.title} প্রিসেট লোড হয়েছে। API Key দিয়ে Auto-Fetch Models চাপলে লাইভ মডেল লোড হবে।`
        : `Loaded ${p.title} preset. Add your API key (if required) and click Auto-Fetch Models for live discovery.`,
    });
    setActiveTab("single");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-100">
              <Sparkles className="h-4 w-4 text-teal-400" />
              {bn
                ? "কাস্টম API হাব ও ইউনিভার্সাল প্রোভাইডার ইমপোর্টার"
                : "Custom API Hub & Universal Provider Importer"}
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              {bn
                ? "যেকোনো আননোন বা থার্ড-পার্টি API (Text/LLM, Image, Video, Voice, Music) যুক্ত করুন, মডেল অটো-লোড করুন এবং প্রাইস প্ল্যান সেটআপ করুন।"
                : "Attach any unknown or third-party API (Text/LLM, Image, Video, Voice, Music), auto-load models, and configure pricing plans."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-400 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800 bg-slate-950/60 px-5 py-2.5">
          <button
            type="button"
            onClick={() => setActiveTab("single")}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === "single"
                ? "border-teal-500 bg-teal-500/20 text-teal-200"
                : "border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200"
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            {bn ? "১. আননোন API ও অটো মডেল লোড" : "1. Unknown API & Auto-Load Models"}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("import")}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === "import"
                ? "border-cyan-500 bg-cyan-500/20 text-cyan-200"
                : "border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200"
            }`}
          >
            <FileJson className="h-3.5 w-3.5" />
            {bn ? "২. মাল্টি-সার্ভিস হাব ইমপোর্ট (JSON / Free LLM API)" : "2. Multi-Service Hub Import (JSON / Free LLM API)"}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("presets")}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === "presets"
                ? "border-amber-500 bg-amber-500/20 text-amber-200"
                : "border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            {bn ? "৩. কুইক প্রিসেটস" : "3. Quick Presets"}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {activeTab === "single" && (
            <div className="space-y-4">
              {/* Row 1: Identity */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    {bn ? "প্রোভাইডারের নাম *" : "Provider Name *"}
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={bn ? "যেমন: Free LLM API / My Gateway" : "e.g., Free LLM API / My Gateway"}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    {bn ? "হাব / গ্রুপ নাম (ঐচ্ছিক)" : "Hub / Group Name (Optional)"}
                  </label>
                  <input
                    type="text"
                    value={hubGroupName}
                    onChange={(e) => setHubGroupName(e.target.value)}
                    placeholder={bn ? "যেমন: Free LLM API Hub" : "e.g., Free LLM API Hub"}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    {bn ? "প্রাইমারি ক্যাটাগরি" : "Primary Category"}
                  </label>
                  <select
                    value={category}
                    onChange={(e) => handleCategoryChange(e.target.value as ApiCategory)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                  >
                    {CATEGORY_OPTIONS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {bn ? c.bn : c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 2: Endpoints */}
              <div className="grid gap-3 sm:grid-cols-12">
                <div className="sm:col-span-8">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    {bn ? "Base Endpoint URL *" : "Base Endpoint URL *"}
                  </label>
                  <input
                    type="text"
                    value={endpoint}
                    onChange={(e) => setEndpoint(e.target.value)}
                    placeholder="https://api.example.com/v1 or http://localhost:3001/v1"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-teal-200 focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    {bn ? "মডেল ডিসকভারি পাথ" : "Models Discovery Path"}
                  </label>
                  <input
                    type="text"
                    value={modelsEndpoint}
                    onChange={(e) => setModelsEndpoint(e.target.value)}
                    placeholder="/models"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Row 3: Auth */}
              <div className="grid gap-3 sm:grid-cols-12">
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    {bn ? "Auth Header টাইপ" : "Auth Header Type"}
                  </label>
                  <select
                    value={authHeaderType}
                    onChange={(e) => setAuthHeaderType(e.target.value as AuthHeaderType)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                  >
                    <option value="bearer">Authorization: Bearer</option>
                    <option value="x-api-key">x-api-key</option>
                    <option value="api-key">api-key</option>
                    <option value="query">Query Param (?key=...)</option>
                    <option value="none">None (No Key)</option>
                    <option value="custom">Custom Header</option>
                  </select>
                </div>
                {authHeaderType === "custom" && (
                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      {bn ? "কাস্টম হেডার নাম" : "Custom Header Name"}
                    </label>
                    <input
                      type="text"
                      value={customAuthHeaderName}
                      onChange={(e) => setCustomAuthHeaderName(e.target.value)}
                      placeholder="X-Custom-Auth"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                )}
                <div className={authHeaderType === "custom" ? "sm:col-span-6" : "sm:col-span-9"}>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    {bn ? "API Key (ফ্রি/লোকালে খালি রাখতে পারেন)" : "API Key (Optional for Free/Local APIs)"}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type={showKey ? "text" : "password"}
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder="sk-... / gateway token"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((s) => !s)}
                      className="rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-400 hover:text-slate-200"
                    >
                      {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Row 4: Pricing Plan Setup */}
              <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 sm:grid-cols-5">
                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold text-slate-400">
                    {bn ? "টিয়ার / গ্রুপ" : "Tier / Group"}
                  </label>
                  <select
                    value={tier}
                    onChange={(e) => {
                      const next = e.target.value as ApiTier;
                      setTier(next);
                      if (next === "free_local") {
                        setCostPerUnitUsd(0);
                        setPricingPlanName("Free Tier ($0)");
                      }
                    }}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                  >
                    <option value="free_local">{bn ? "ফ্রি / লোকাল ($0)" : "Free / Local ($0)"}</option>
                    <option value="third_party_infra">{bn ? "৩য় পক্ষ গেটওয়ে" : "3rd-Party Gateway"}</option>
                    <option value="optional_paid">{bn ? "পেইড ক্লাউড" : "Paid Cloud"}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold text-slate-400">
                    {bn ? "প্রাইস প্ল্যানের নাম" : "Pricing Plan Name"}
                  </label>
                  <input
                    type="text"
                    value={pricingPlanName}
                    onChange={(e) => setPricingPlanName(e.target.value)}
                    placeholder="Free Tier / Pro"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold text-slate-400">
                    {bn ? "বিলিং মডেল" : "Billing Model"}
                  </label>
                  <select
                    value={billingModel}
                    onChange={(e) => setBillingModel(e.target.value as BillingModel)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                  >
                    <option value="per_1k_tokens">Per 1K tokens</option>
                    <option value="per_request">Per request / clip / image</option>
                    <option value="per_minute">Per minute</option>
                    <option value="per_hour">Per hour</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold text-slate-400">
                    {bn ? "ডিফল্ট ইউনিট" : "Default Unit"}
                  </label>
                  <input
                    type="text"
                    value={unitLabel}
                    onChange={(e) => setUnitLabel(e.target.value)}
                    placeholder="1K tokens / image / 5s clip"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold text-slate-400">
                    {bn ? "ডিফল্ট খরচ (USD)" : "Default Cost (USD)"}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.0001"
                    value={costPerUnitUsd}
                    onChange={(e) => setCostPerUnitUsd(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-xs text-emerald-300 focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Auto-Fetch Models Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-500/30 bg-teal-500/5 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAutoFetchModels}
                    disabled={fetchStatus.phase === "fetching"}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-teal-400 disabled:opacity-50"
                  >
                    {fetchStatus.phase === "fetching" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    {bn ? "মডেল অটো-লোড করুন" : "Auto-Fetch Models"}
                  </button>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={autoSplitByCategory}
                      onChange={(e) => setAutoSplitByCategory(e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-teal-500"
                    />
                    {bn
                      ? "একাধিক ক্যাটাগরি (Text/Image/Video/Audio) থাকলে অটো আলাদা কার্ড তৈরি করো"
                      : "Auto-split multi-category models into separate cards (Text/Image/Video/Audio)"}
                  </label>
                </div>
                <span className="font-mono text-[11px] text-teal-300">
                  {discoveredModels.filter((m) => m.selected).length} / {discoveredModels.length}{" "}
                  {bn ? "সিলেক্টেড" : "selected"}
                </span>
              </div>

              {fetchStatus.phase !== "idle" && (
                <div
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                    fetchStatus.phase === "error"
                      ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
                      : fetchStatus.phase === "ready"
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                      : "border-teal-500/30 bg-teal-500/10 text-teal-200"
                  }`}
                >
                  {fetchStatus.phase === "error" ? (
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  ) : fetchStatus.phase === "ready" ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin" />
                  )}
                  <span>{fetchStatus.message}</span>
                </div>
              )}

              {/* Add Manual Model Row */}
              <div className="flex flex-wrap items-end gap-2 rounded-xl border border-slate-800 bg-slate-950/40 p-3">
                <div className="min-w-[180px] flex-1">
                  <label className="mb-1 block text-[10.5px] text-slate-400">
                    {bn ? "ম্যানুয়ালি মডেল আইডি যোগ করুন" : "Add Model Manually (ID)"}
                  </label>
                  <input
                    type="text"
                    value={manualModelId}
                    onChange={(e) => setManualModelId(e.target.value)}
                    placeholder="e.g., my-custom-llm-v1 / flux-free"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div className="w-36">
                  <label className="mb-1 block text-[10.5px] text-slate-400">
                    {bn ? "ক্যাটাগরি" : "Category"}
                  </label>
                  <select
                    value={manualModelCat}
                    onChange={(e) => setManualModelCat(e.target.value as ApiCategory)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                  >
                    {CATEGORY_OPTIONS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.id.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="w-28">
                  <label className="mb-1 block text-[10.5px] text-slate-400">
                    {bn ? "খরচ (USD)" : "Cost (USD)"}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.0001"
                    value={manualModelCost}
                    onChange={(e) => setManualModelCost(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-xs text-emerald-300 focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddManualModel}
                  className="inline-flex items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-500/15 px-3 py-1.5 text-xs font-semibold text-teal-200 hover:bg-teal-500/25"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {bn ? "মডেল যোগ" : "Add Model"}
                </button>
              </div>

              {/* Editable Discovered Models Table */}
              {discoveredModels.length > 0 && (
                <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950/70">
                  <div className="max-h-56 overflow-y-auto">
                    <table className="w-full text-left text-[11px]">
                      <thead className="sticky top-0 bg-slate-900 text-slate-400">
                        <tr>
                          <th className="w-8 px-2.5 py-2">
                            <input
                              type="checkbox"
                              checked={discoveredModels.every((m) => m.selected)}
                              onChange={(e) =>
                                setDiscoveredModels((prev) =>
                                  prev.map((m) => ({ ...m, selected: e.target.checked }))
                                )
                              }
                              className="h-3.5 w-3.5 rounded accent-teal-500"
                            />
                          </th>
                          <th className="px-2 py-2">{bn ? "মডেল আইডি / নাম" : "Model ID / Name"}</th>
                          <th className="px-2 py-2">{bn ? "ক্যাটাগরি" : "Category"}</th>
                          <th className="px-2 py-2">{bn ? "প্রাইস (USD)" : "Price (USD)"}</th>
                          <th className="px-2 py-2">{bn ? "ইউনিট" : "Unit"}</th>
                          <th className="px-2 py-2">{bn ? "টিয়ার" : "Tier"}</th>
                          <th className="w-8 px-2 py-2"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {discoveredModels.map((m, idx) => (
                          <tr key={`${m.id}-${idx}`} className="hover:bg-slate-900/50">
                            <td className="px-2.5 py-1.5">
                              <input
                                type="checkbox"
                                checked={m.selected}
                                onChange={(e) =>
                                  setDiscoveredModels((prev) =>
                                    prev.map((r, i) =>
                                      i === idx ? { ...r, selected: e.target.checked } : r
                                    )
                                  )
                                }
                                className="h-3.5 w-3.5 rounded accent-teal-500"
                              />
                            </td>
                            <td className="px-2 py-1.5 font-mono text-slate-100">
                              <div>{m.id}</div>
                              {m.details && (
                                <div className="text-[10px] text-slate-500">{m.details}</div>
                              )}
                            </td>
                            <td className="px-2 py-1.5">
                              <select
                                value={m.category}
                                onChange={(e) =>
                                  setDiscoveredModels((prev) =>
                                    prev.map((r, i) =>
                                      i === idx
                                        ? {
                                            ...r,
                                            category: e.target.value as ApiCategory,
                                            unitLabel: defaultUnitForCategory(e.target.value as ApiCategory),
                                          }
                                        : r
                                    )
                                  )
                                }
                                className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10.5px] text-teal-200"
                              >
                                {CATEGORY_OPTIONS.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.id}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-2 py-1.5">
                              <input
                                type="number"
                                min="0"
                                step="0.0001"
                                value={m.costPerUnitUsd}
                                onChange={(e) =>
                                  setDiscoveredModels((prev) =>
                                    prev.map((r, i) =>
                                      i === idx
                                        ? { ...r, costPerUnitUsd: Math.max(0, Number(e.target.value) || 0) }
                                        : r
                                    )
                                  )
                                }
                                className="w-20 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10.5px] text-emerald-300"
                              />
                            </td>
                            <td className="px-2 py-1.5">
                              <input
                                type="text"
                                value={m.unitLabel}
                                onChange={(e) =>
                                  setDiscoveredModels((prev) =>
                                    prev.map((r, i) =>
                                      i === idx ? { ...r, unitLabel: e.target.value } : r
                                    )
                                  )
                                }
                                className="w-20 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10.5px] text-slate-200"
                              />
                            </td>
                            <td className="px-2 py-1.5">
                              <select
                                value={m.tier}
                                onChange={(e) =>
                                  setDiscoveredModels((prev) =>
                                    prev.map((r, i) =>
                                      i === idx
                                        ? { ...r, tier: e.target.value as DiscoveredModelRow["tier"] }
                                        : r
                                    )
                                  )
                                }
                                className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10.5px] text-slate-200"
                              >
                                <option value="budget">budget</option>
                                <option value="balanced">balanced</option>
                                <option value="flagship">flagship</option>
                              </select>
                            </td>
                            <td className="px-2 py-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setDiscoveredModels((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="text-slate-500 hover:text-rose-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  {bn ? "নোট / বিবরণ" : "Notes / Description"}
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={bn ? "এই প্রোভাইডারটি কোন কাজে ব্যবহৃত হবে..." : "What workflows use this API..."}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 focus:border-teal-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          {activeTab === "import" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3">
                <p className="max-w-xl text-xs text-slate-300">
                  {bn
                    ? "যেকোনো মাল্টি-সার্ভিস হাব (যেমন Free LLM API অ্যাপ) থেকে Text, Image, Video, Voice ও Music প্রোভাইডার, মডেল এবং প্রাইস প্ল্যান এক ক্লিকে ইমপোর্ট করুন।"
                    : "Import Text, Image, Video, Voice & Music providers, models, and pricing plans from any multi-service hub (e.g., Free LLM API app) or /models JSON dump in one click."}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleLoadReferenceTemplate}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {bn ? "Free LLM API রেফারেন্স লোড" : "Load Free LLM API Reference"}
                  </button>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/60">
                    <Upload className="h-3.5 w-3.5" />
                    {bn ? ".JSON আপলোড" : "Upload .JSON"}
                    <input type="file" accept=".json,application/json" onChange={handleUploadJsonFile} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-12">
                <div className="sm:col-span-6">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    {bn ? "রিমোট JSON / Manifest URL (ঐচ্ছিক)" : "Remote JSON / Manifest URL (Optional)"}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={manifestUrl}
                      onChange={(e) => setManifestUrl(e.target.value)}
                      placeholder="https://api.example.com/v1/models"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-cyan-200 focus:border-cyan-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleFetchManifestUrl}
                      disabled={importStatus.phase === "loading"}
                      className="shrink-0 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
                    >
                      {bn ? "ফেচ" : "Fetch"}
                    </button>
                  </div>
                </div>
                <div className="sm:col-span-6">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    {bn ? "শেয়ার্ড API Key (ঐচ্ছিক)" : "Shared API Key (Optional)"}
                  </label>
                  <input
                    type="password"
                    value={importApiKey}
                    onChange={(e) => setImportApiKey(e.target.value)}
                    placeholder="Applied to all imported services"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-slate-300">
                    {bn ? "JSON ম্যানিফেস্ট বা /models রেসপন্স পেস্ট করুন" : "Paste Hub Manifest JSON or /models Response"}
                  </label>
                  <button
                    type="button"
                    onClick={handleParseManifestText}
                    className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-slate-700"
                  >
                    {bn ? "পার্স ও প্রিভিউ" : "Parse & Preview"}
                  </button>
                </div>
                <textarea
                  value={manifestText}
                  onChange={(e) => setManifestText(e.target.value)}
                  rows={7}
                  placeholder='{"hubName": "Free LLM API Hub", "services": [ ... ]}  OR  {"data": [{"id": "...", "type": "image", ...}]}'
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-[11px] text-slate-200 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              {importStatus.phase !== "idle" && (
                <div
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                    importStatus.phase === "error"
                      ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
                      : importStatus.phase === "ready"
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                      : "border-cyan-500/30 bg-cyan-500/10 text-cyan-200"
                  }`}
                >
                  {importStatus.phase === "error" ? (
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  ) : importStatus.phase === "ready" ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin" />
                  )}
                  <span>{importStatus.message}</span>
                </div>
              )}

              {parsedImports.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    {bn ? `ইমপোর্টের জন্য প্রস্তুত সার্ভিস (${parsedImports.filter((p) => p.selected).length}/${parsedImports.length})` : `Services Ready to Import (${parsedImports.filter((p) => p.selected).length}/${parsedImports.length})`}
                  </h4>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {parsedImports.map((item, idx) => (
                      <label
                        key={item.config.id}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition ${
                          item.selected
                            ? "border-cyan-500/50 bg-cyan-500/10"
                            : "border-slate-800 bg-slate-950/60 opacity-70"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={item.selected}
                          onChange={(e) =>
                            setParsedImports((prev) =>
                              prev.map((p, i) =>
                                i === idx ? { ...p, selected: e.target.checked } : p
                              )
                            )
                          }
                          className="mt-0.5 h-4 w-4 rounded accent-cyan-500"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-100">{item.config.name}</span>
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-cyan-300">
                              {categoryLabel(item.config.category, bn)}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate font-mono text-[10px] text-slate-400">
                            {item.config.endpoint}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                            <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-emerald-300">
                              {item.config.pricingPlanName || "Free"}
                            </span>
                            <span className="text-slate-400">
                              {item.config.customModels?.length || 0} {bn ? "টি মডেল" : "model(s)"}
                            </span>
                            <span className="font-mono text-amber-300">
                              {item.config.costPerUnitUsd === 0
                                ? "$0"
                                : formatRateLabel(item.config.costPerUnitUsd, item.config.unitLabel, currency)}
                            </span>
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === "presets" && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {QUICK_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyQuickPreset(p)}
                  className="flex flex-col items-start rounded-xl border border-slate-700 bg-slate-950/70 p-4 text-left transition hover:border-teal-500/60 hover:bg-slate-800/70"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-100">{p.title}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase ${
                        p.tier === "free_local"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-cyan-500/15 text-cyan-300"
                      }`}
                    >
                      {p.tier === "free_local" ? "FREE" : "GATEWAY"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{p.subtitle}</p>
                  <span className="mt-2 truncate font-mono text-[10px] text-teal-300">{p.endpoint}</span>
                  <span className="mt-2 text-[10px] text-amber-300">
                    {p.pricingPlanName} · {p.sampleModels.length > 0 ? `${p.sampleModels.length} sample models` : "Auto-fetch ready"}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-slate-800 bg-slate-950/80 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-slate-100"
          >
            {bn ? "বাতিল" : "Cancel"}
          </button>

          {activeTab === "single" && (
            <button
              type="button"
              onClick={handleSaveSingle}
              disabled={!endpoint.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-teal-400 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {bn ? "API হাবে যুক্ত করুন" : "Save Provider to Hub"}
            </button>
          )}

          {activeTab === "import" && (
            <button
              type="button"
              onClick={handleImportSelected}
              disabled={parsedImports.filter((p) => p.selected).length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              {bn
                ? `সিলেক্টেড (${parsedImports.filter((p) => p.selected).length}) ইমপোর্ট করুন`
                : `Import Selected (${parsedImports.filter((p) => p.selected).length})`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
