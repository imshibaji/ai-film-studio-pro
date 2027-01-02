/**
 * Small-LLM-Optimized Prompt Engineering Guidelines (Gemma 4 E4B / Qwen 2.5 / Llama 3.1)
 *
 * Compact local models (3B-8B) produce weak, generic prompts when given vague instructions.
 * These strict, slot-based system prompts enforce concrete visual/motion/audio/subtitle anatomy,
 * exact word counts, zero conversational chatter, and clean negative constraints.
 */

export type ImagePromptCategory =
  | "character_sheet"
  | "background"
  | "prop"
  | "keyframe"
  | "banner";

export interface ImageGenConfig {
  size: string;
  steps: number;
  cfgScale: number;
  seed: string;
  sampler: string;
  quality: "standard" | "hd";
  negativePrompt: string;
}

export interface VideoGenConfig {
  durationSec: number;
  fps: number;
  motionStrength: number;
  resolution: string;
  aspectRatio: string;
  negativePrompt: string;
}

export interface AudioGenConfig {
  sampleRate: "24000" | "44100" | "48000";
  speed: number;
  emotion: string;
  format: "wav" | "mp3" | "flac";
  bgmDuckingDb: number;
  silencePaddingMs: number;
}

export const DEFAULT_IMAGE_NEGATIVE_PROMPT =
  "cartoon, anime, illustration, painting, comic, drawing, 3d render, cgi, plastic skin, blurry face, deformed face, deformed hands, extra fingers, extra leg, extra limb, morphing identity, cropped feet, overlapping bodies, watermark, text, logo";

export const DEFAULT_VIDEO_NEGATIVE_PROMPT =
  "flicker, morphing face, warping limbs, jump cut, camera jitter, watermark, text";

export const DEFAULT_AUDIO_NEGATIVE_PROMPT =
  "hiss, clipping, distortion, robotic voice, echo, background hum, cutoff";

export const DEFAULT_IMAGE_POSITIVE_CUES =
  "sharp focus, natural skin, consistent face identity, clean cinematic lighting";

export const DEFAULT_VIDEO_POSITIVE_CUES =
  "smooth motion, 24fps, consistent face & wardrobe, stable background, natural physics";

export const DEFAULT_AUDIO_POSITIVE_CUES =
  "clean studio audio, natural voice, balanced EQ, subtle ambience";

export const DEFAULT_IMAGE_CONFIG: ImageGenConfig = {
  size: "1024x576",
  steps: 28,
  cfgScale: 5.0,
  seed: "",
  sampler: "euler_a",
  quality: "standard",
  negativePrompt: DEFAULT_IMAGE_NEGATIVE_PROMPT,
};

export const DEFAULT_VIDEO_CONFIG: VideoGenConfig = {
  durationSec: 5,
  fps: 24,
  motionStrength: 6,
  resolution: "1280x720",
  aspectRatio: "16:9",
  negativePrompt: DEFAULT_VIDEO_NEGATIVE_PROMPT,
};

export const DEFAULT_AUDIO_CONFIG: AudioGenConfig = {
  sampleRate: "44100",
  speed: 1.0,
  emotion: "natural",
  format: "wav",
  bgmDuckingDb: -14,
  silencePaddingMs: 250,
};

/**
 * Universal rule for multilingual stories (e.g. Bengali/Hindi story & dialogue -> English visual/audio/video prompt).
 */
export const MULTILINGUAL_TO_ENGLISH_PROMPT_RULE =
  "- Output 100% pure English visual keywords only. Translate any Bengali/non-English terms literally; preserve cultural details (e.g., red bindi, Bengali saree).";

/**
 * Detects whether a prompt string contains non-Latin script characters (Bengali, Devanagari/Hindi, Arabic, CJK, etc.).
 */
export function containsNonLatinScript(text: string): boolean {
  if (!text) return false;
  return /[ঀ-৿ऀ-ॿ؀-ۿ一-鿿぀-ヿ가-힯]/.test(text);
}

export const TRANSLATE_TO_ENGLISH_SYSTEM_PROMPT =
  "Translate non-English words strictly into pure English image keywords. Zero invention, zero filler, preserve existing English tags and character details. Output ONLY the clean translated prompt.";

/**
 * Strips common small-LLM preamble/markdown wrappers ("Here is your prompt:", code fences, quotes).
 */
export function cleanSmallLlmPrompt(raw: string): string {
  return raw
    .replace(/```[a-zA-Z]*\n?/g, "")
    .replace(/```/g, "")
    .replace(/^\s*(?:here(?:'s| is)\s+(?:the|your|a)\s+[^:\n]*:\s*)/i, "")
    .replace(/^\s*(?:prompt|output|result)\s*:\s*/i, "")
    .replace(/^["'`]+|["'`]+$/g, "")
    .replace(/\n{2,}/g, " ")
    .trim();
}

export function buildImageDesignSystemPrompt(category: ImagePromptCategory): string {
  const baseRules = [
    "Write ONE ultra-concise, semantic AI image prompt (MAX 2–3 short lines / 25–45 words).",
    "Use exact visual keywords only. NO filler (no 'masterpiece', 'stunning', '4k', 'hyperrealistic'), NO intro, NO markdown.",
    MULTILINGUAL_TO_ENGLISH_PROMPT_RULE,
  ];
  if (category === "character_sheet") {
    return [
      ...baseRules,
      "Slot order: 1) Real-life studio photography master character reference sheet on seamless neutral gray cyclorama combining BOTH: a large sharp front-facing head-and-shoulders close-up portrait on the left (for facial ID & reuse) AND a horizontal full-body 3-view lineup on the right (front view, side profile, back view) of the EXACT same real human actor. 2) Identical real face, age, natural skin pores, sharp eyes, hair, exact marks (e.g., single centered red bindi). 3) Complete head-to-toe outfit, footwear & natural human proportions. 4) Even softbox studio lighting, crisp focus. REAL photograph, NOT cartoon or illustration.",
    ].join("\n");
  }
  if (category === "background") {
    return [
      ...baseRules,
      "Slot order: 1) Empty location plate (NO people). 2) Exact architecture & 2-3 key props. 3) Time of day, light direction, lens angle.",
    ].join("\n");
  }
  if (category === "prop") {
    return [
      ...baseRules,
      "Slot order: 1) Macro + 3/4 hero prop on matte gray surface. 2) Exact material, shape, color, wear. 3) Soft rim lighting.",
    ].join("\n");
  }
  if (category === "banner") {
    return [
      ...baseRules,
      "Slot order: 1) Film poster key art, clean top/bottom space (NO text). 2) Central subject matching story conflict. 3) Dramatic warm/cool light contrast.",
    ].join("\n");
  }
  return [
    ...baseRules,
    "Slot order: 1) Shot size & angle. 2) Exact character face/wardrobe continuation + pose/expression. 3) Minimal setting & 1-2 props. 4) Key light & lens.",
  ].join("\n");
}

export const VIDEO_PROMPT_SYSTEM_GUIDELINE = [
  "Write ONE semantic AI video motion prompt (MAX 2 lines / 20–38 words). NO labels, NO markdown.",
  "Order: 1) One camera move. 2) Subject action (present tense, consistent face/wardrobe). 3) One subtle bg motion + lighting continuity.",
  MULTILINGUAL_TO_ENGLISH_PROMPT_RULE,
].join("\n");

export const AUDIO_PROMPT_SYSTEM_GUIDELINE = [
  "Output concise plain-text audio direction (1–2 lines, no chatter).",
  "- Voiceover: tone, register, pace, emotion, [pause] cues.",
  "- Music: genre, BPM, 2–3 instruments, mood. SFX: source, distance, duration (s).",
  MULTILINGUAL_TO_ENGLISH_PROMPT_RULE,
].join("\n");

export const SRT_PROMPT_SYSTEM_GUIDELINE = [
  "Output ONLY valid sequential SRT blocks (max 2 lines/cue, 42 chars/line, no markdown).",
  "Keep dialogue in the EXACT original spoken language. Match timestamps to duration.",
].join("\n");

export const PROP_EXTRACTION_SYSTEM_PROMPT = [
  "Return ONLY a comma-separated list of 4–6 concrete physical hero props (1–3 words each). No numbering or extra text.",
  MULTILINGUAL_TO_ENGLISH_PROMPT_RULE,
].join("\n");

export const STORYBOOK_PAGE_SYSTEM_GUIDELINE = [
  "Write evocative storybook prose (2–3 short paragraphs, 50–85 words) in the EXACT input story language. No labels.",
  "Add separator line '---IMAGE_PROMPT_EN---' then ONE pure English illustration prompt (MAX 2 lines / 25–40 words, exact character/prop/setting keywords).",
].join("\n");

export const COMIC_PANEL_SYSTEM_GUIDELINE = [
  "Return ONLY valid JSON: {\"title\",\"caption\",\"speech\",\"sfx\",\"imagePromptEn\"} (no fences).",
  "Keep title/caption/speech/sfx in the EXACT input story language (caption <= 8w, speech <= 12w, sfx <= 2w).",
  "imagePromptEn: 100% pure English (MAX 2 lines / 25–40 words), 2D comic art, exact framing/pose/props, ending with: 'bold ink outlines'.",
].join("\n");

export function getStoryLanguageName(code?: string): string {
  if (code === "bn") return "Bengali (বাংলা)";
  if (code === "hi") return "Hindi (हिन्दी)";
  if (code === "en") return "English";
  if (code === "multi") return "the exact same language as the original story/dialogue";
  return "the exact same language as the input story";
}

export interface BibleContextInput {
  productName?: string;
  filmGenre?: string;
  storyLanguage?: string;
  storyOverview?: string;
  charactersSummary?: string;
  environment?: string;
  plotFlow?: string;
  characterCards?: Array<{ name: string; ageBuild?: string; wardrobe?: string; personality?: string; visualSignature?: string }>;
  environmentCards?: Array<{ name: string; timeOfDay?: string; weatherMood?: string; lightingDetails?: string }>;
  propCards?: Array<{ name: string; materialColor?: string; conditionEra?: string; usedBy?: string }>;
  plotBeats?: Array<{ type: string; title: string; summary: string }>;
}

/**
 * Formats the structured Production Bible (Characters, Environments, Hero Props, Dynamic Plot Beats)
 * into a crisp, compact context block for Image, Video, Audio, Story Book & Comic Book LLMs.
 */
export function buildProductionBibleContext(audience: BibleContextInput): string {
  const lines: string[] = [];
  if (audience.productName) lines.push(`Title: "${audience.productName}" (${audience.filmGenre || "Drama"})`);
  if (audience.storyOverview) lines.push(`Overview: ${audience.storyOverview}`);

  const chars = (audience.characterCards || []).filter((c) => c.name?.trim());
  if (chars.length > 0) {
    lines.push(
      "Characters: " +
        chars
          .map((c) =>
            [c.name, c.ageBuild, c.wardrobe ? `wardrobe: ${c.wardrobe}` : "", c.visualSignature ? `signature: ${c.visualSignature}` : ""]
              .filter(Boolean)
              .join(", ")
          )
          .join(" | ")
    );
  } else if (audience.charactersSummary) {
    lines.push(`Characters: ${audience.charactersSummary}`);
  }

  const envs = (audience.environmentCards || []).filter((e) => e.name?.trim());
  if (envs.length > 0) {
    lines.push(
      "Environments: " +
        envs
          .map((e) => [e.name, e.timeOfDay, e.weatherMood, e.lightingDetails].filter(Boolean).join(", "))
          .join(" | ")
    );
  } else if (audience.environment) {
    lines.push(`Environment: ${audience.environment}`);
  }

  const props = (audience.propCards || []).filter((p) => p.name?.trim());
  if (props.length > 0) {
    lines.push(
      "Hero Props: " +
        props
          .map((p) => [p.name, p.materialColor, p.conditionEra, p.usedBy ? `used by ${p.usedBy}` : ""].filter(Boolean).join(", "))
          .join(" | ")
    );
  }

  const beats = (audience.plotBeats || []).filter((b) => b.summary?.trim() || b.title?.trim());
  if (beats.length > 0) {
    lines.push("Plot Flow: " + beats.map((b) => `[${b.type.toUpperCase()}] ${b.title}: ${b.summary}`).join(" -> "));
  } else if (audience.plotFlow) {
    lines.push(`Plot Flow: ${audience.plotFlow}`);
  }

  return lines.join("\n");
}


export const EXTERIOR_LOCATION_PRESETS: string[] = [
  "City Skyline — Aerial Golden Hour",
  "Modern Corporate Office Tower (Exterior)",
  "Corporate Glass Lobby & Street Entrance",
  "Open-Plan Office Floor — City Window View",
  "Executive Cabin Overlooking Skyline",
  "Busy Downtown Street — Daylight",
  "Rain-Slicked City Street — Night Neon",
  "Rooftop Terrace Overlooking Metropolis",
  "Highway / Bridge — High-Speed Action",
  "Old Town Alley / Market Crowd (Exterior)",
  "Airport / Railway Station Concourse",
  "Luxury Apartment Building Facade — Night",
];

const WORLD_EXTERIOR_KEYWORDS = [
  "exterior", "outside", "outdoor", "outer", "world", "aerial", "drone",
  "helicopter", "bird's-eye", "birds-eye", "skyline", "facade", "city",
  "metropolis", "downtown", "street", "road", "highway", "bridge", "alley",
  "market", "crowd", "traffic", "rooftop", "building", "tower", "skyscraper",
  "office", "corporate", "hq", "lobby", "campus", "mall", "station", "airport",
  "park", "action", "chase", "pursuit", "battle", "explosion", "establishing",
  "crane", "landscape", "horizon", "wide",
  // Bengali keywords
  "শহর", "নগর", "বিল্ডিং", "ভবন", "অফিস", "রাস্তা", "বাইরে", "বাইরের", "আকাশ",
  "ড্রোন", "ছাদ", "স্কাইলাইন", "ভিড়", "ট্রাফিক", "অ্যাকশন", "ধাওয়া", "বাজার", "স্টেশন",
];

export function detectWorldExteriorContext(contextText: string): boolean {
  const lower = (contextText || "").toLowerCase();
  return WORLD_EXTERIOR_KEYWORDS.some((kw) => lower.includes(kw));
}

/**
 * Defines how the AI should construct exterior, building, office, city,
 * and wide Hollywood action scenarios instead of collapsing into indoor close-ups.
 */
export function buildWorldEnvironmentDirective(contextText: string): string {
  if (!detectWorldExteriorContext(contextText)) {
    return "";
  }
  return [
    "WORLD / BUILDING / OFFICE / CITY EXTERIOR GENERATION PROTOCOL:",
    "1. Scale & Architecture: Explicitly depict the full architectural scale — building facade, glass/concrete/steel materials, floors, street layout, or skyline silhouette. Do NOT collapse into a cramped indoor portrait.",
    "2. Depth Layers: Separate foreground (pedestrians, railings, streetlights, moving vehicles), midground (main building, office block, or active hero action), and background (distant city skyline, clouds, atmospheric haze).",
    "3. World Motion & Action: Include living background energy (passing traffic, subtle crowd movement, waving banners, reflections, wind, or action trajectory matching the scene beat).",
    "4. Camera Perspective Alignment: Match the exact camera move — true aerial/drone/crane elevation for wide establishing shots, tilt-up for towering buildings, low-angle tracking for street/chase action, or glass-window pull-back for office-to-city reveals.",
    "5. Lighting & Atmosphere: Specify time of day (golden hour, crisp daylight, blue hour, or neon night), sky/weather mood, and realistic lens depth (e.g., 24mm/35mm wide anamorphic).",
  ].join("\n");
}
