export interface LlmGenerationDefaults {
  customInstructionsEnabled: boolean;
  customInstructions: string;
  temperature: number;
  topP: number;
  maxTokens: number;
  frequencyPenalty: number;
  presencePenalty: number;
  seed: string;
  stopSequences: string;
}

export const LLM_DEFAULTS_KEY = "afas_llm_generation_defaults_v1";

export const DEFAULT_LLM_DEFAULTS: LlmGenerationDefaults = {
  customInstructionsEnabled: true,
  customInstructions: "",
  temperature: 0.7,
  topP: 0.9,
  maxTokens: 4096,
  frequencyPenalty: 0.0,
  presencePenalty: 0.0,
  seed: "",
  stopSequences: "",
};

export const LLM_PARAM_PRESETS: Record<
  "balanced" | "precise" | "creative",
  Partial<LlmGenerationDefaults>
> = {
  balanced: {
    temperature: 0.7,
    topP: 0.9,
    maxTokens: 4096,
    frequencyPenalty: 0.0,
    presencePenalty: 0.0,
  },
  precise: {
    temperature: 0.25,
    topP: 0.85,
    maxTokens: 4096,
    frequencyPenalty: 0.0,
    presencePenalty: 0.0,
  },
  creative: {
    temperature: 0.9,
    topP: 0.95,
    maxTokens: 8192,
    frequencyPenalty: 0.2,
    presencePenalty: 0.15,
  },
};

export function loadLlmDefaults(): LlmGenerationDefaults {
  try {
    const raw = localStorage.getItem(LLM_DEFAULTS_KEY);
    if (!raw) return { ...DEFAULT_LLM_DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<LlmGenerationDefaults>;
    return {
      ...DEFAULT_LLM_DEFAULTS,
      ...parsed,
      temperature: Number.isFinite(Number(parsed.temperature))
        ? Math.min(2, Math.max(0, Number(parsed.temperature)))
        : DEFAULT_LLM_DEFAULTS.temperature,
      topP: Number.isFinite(Number(parsed.topP))
        ? Math.min(1, Math.max(0.1, Number(parsed.topP)))
        : DEFAULT_LLM_DEFAULTS.topP,
      maxTokens: Number.isFinite(Number(parsed.maxTokens))
        ? Math.min(16384, Math.max(256, Math.round(Number(parsed.maxTokens))))
        : DEFAULT_LLM_DEFAULTS.maxTokens,
      frequencyPenalty: Number.isFinite(Number(parsed.frequencyPenalty))
        ? Math.min(2, Math.max(0, Number(parsed.frequencyPenalty)))
        : DEFAULT_LLM_DEFAULTS.frequencyPenalty,
      presencePenalty: Number.isFinite(Number(parsed.presencePenalty))
        ? Math.min(2, Math.max(0, Number(parsed.presencePenalty)))
        : DEFAULT_LLM_DEFAULTS.presencePenalty,
      seed: typeof parsed.seed === "string" ? parsed.seed : "",
      stopSequences: typeof parsed.stopSequences === "string" ? parsed.stopSequences : "",
    };
  } catch {
    return { ...DEFAULT_LLM_DEFAULTS };
  }
}

export function saveLlmDefaults(next: LlmGenerationDefaults): void {
  try {
    localStorage.setItem(LLM_DEFAULTS_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("afas_llm_defaults_updated"));
  } catch {
    // ignore storage errors
  }
}

export function resetLlmDefaults(): LlmGenerationDefaults {
  const fresh = { ...DEFAULT_LLM_DEFAULTS };
  saveLlmDefaults(fresh);
  return fresh;
}

export interface CustomInstructionSample {
  id: string;
  labelEn: string;
  labelBn: string;
  text: string;
}

export const CUSTOM_INSTRUCTION_SAMPLES: CustomInstructionSample[] = [
  {
    id: "cinematic_real",
    labelEn: "Cinematic Realistic",
    labelBn: "সিনেমাটিক রিয়েলিস্টিক",
    text: "Write concrete, cinematic descriptions anchored in lighting direction, lens framing (35mm, 50mm, 85mm), natural body posture, and realistic textures. Avoid vague adjectives. Keep character wardrobe, hair, age, and hero props consistent across consecutive shots.",
  },
  {
    id: "bn_dialogue_en_visual",
    labelEn: "BN Dialogue + EN Visuals",
    labelBn: "বাংলা সংলাপ + ইংরেজি প্রম্পট",
    text: "Keep all spoken dialogue and emotional voiceover lines in natural, conversational Bengali. Keep all visual descriptions, image prompts, video motion prompts, camera moves, lighting specs, and wardrobe details strictly in clear, literal English.",
  },
  {
    id: "strict_json_continuity",
    labelEn: "Strict JSON & Continuity",
    labelBn: "নির্ভুল JSON ও কন্টিনিউটি",
    text: "Output concise, strictly valid JSON with no extra commentary before or after. Never invent unrequested characters, locations, or props. Preserve exact names from the Production Bible and keep every shot's timecode and transition logically connected.",
  },
  {
    id: "fast_reels_pacing",
    labelEn: "Fast Reels / Shorts",
    labelBn: "রিলস / শর্ট ফিল্ম পেসিং",
    text: "Favor tight pacing with 3–5 second visual beats, crisp opening hooks in the first shot, and short punchy dialogue (under 12 words per line). Describe clear action verbs and motivated camera transitions (whip pan, match cut, quick push-in).",
  },
  {
    id: "storybook_prose",
    labelEn: "Story Book Prose",
    labelBn: "বইয়ের গল্প (ক্যামেরা ছাড়া)",
    text: "Write vivid, emotionally resonant literary prose suitable for a printed storybook. Do not include camera angles, lens sizes, FPS, or technical production jargon inside the story text; keep visual prompts strictly in separate prompt fields.",
  },
];
