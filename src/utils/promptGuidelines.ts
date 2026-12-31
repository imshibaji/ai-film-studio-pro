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
  "blurry, low quality, deformed hands, extra fingers, bad anatomy, watermark, text overlay, logo, oversaturated, plastic skin, duplicate face, cropped head";

export const DEFAULT_VIDEO_NEGATIVE_PROMPT =
  "flicker, morphing face, jittery camera, warping limbs, sudden jump cut, distorted background, watermark, text, low frame rate, unnatural motion blur";

export const DEFAULT_AUDIO_NEGATIVE_PROMPT =
  "hiss, static noise, clipping, distortion, robotic artifacts, unwanted echo, metallic reverb, abrupt cutoff, mumbling, background hum";

export const DEFAULT_IMAGE_POSITIVE_CUES =
  "sharp focus, natural skin texture, accurate anatomy, consistent face identity, balanced cinematic lighting, crisp details, rich color depth";

export const DEFAULT_VIDEO_POSITIVE_CUES =
  "smooth natural motion, steady 24fps, consistent character face & wardrobe, stable background plate, realistic physics, cohesive lighting";

export const DEFAULT_AUDIO_POSITIVE_CUES =
  "crystal clear studio quality, warm natural voice, clean dynamic range, balanced EQ, expressive delivery, seamless ambience";

export const DEFAULT_IMAGE_CONFIG: ImageGenConfig = {
  size: "1024x576",
  steps: 24,
  cfgScale: 6.5,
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
  "- MULTILINGUAL INPUT RULE: The input story, character notes, location, or props may be written in Bengali, Hindi, or another language. Understand it completely, preserve authentic cultural details (e.g., Bengali saree, Kolkata heritage balcony, brass diya), and output 100% PURE ENGLISH visual/technical descriptions with ZERO untranslated Bengali/non-Latin characters.";

/**
 * Detects whether a prompt string contains non-Latin script characters (Bengali, Devanagari/Hindi, Arabic, CJK, etc.).
 */
export function containsNonLatinScript(text: string): boolean {
  if (!text) return false;
  return /[ঀ-৿ऀ-ॿ؀-ۿ一-鿿぀-ヿ가-힯]/.test(text);
}

export const TRANSLATE_TO_ENGLISH_SYSTEM_PROMPT =
  "You are a strict literal translator for AI image generation prompts. Translate EVERY non-English word or phrase (Bengali, Hindi, Spanish, Arabic, Japanese, Tamil, French, or any language other than English) inside the source prompt DIRECTLY and LITERALLY AS-IS into 100% pure English. ZERO imagination, ZERO invented extra objects, colors, lighting, poses, or background details, and ZERO creative embellishment or changes. Keep every already-English word, character name, prop, keyword, style tag, and structure intact. Return ONLY the translated English prompt string (no quotes, no explanations, no markdown).";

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
    "You are a senior Cinema Production Designer writing a render-ready AI image prompt.",
    "STRICT OUTPUT RULES:",
    "- Output ONLY ONE English paragraph (50 to 90 words). No intro, no labels, no markdown, no bullets, no quotes.",
    "- Write concrete, camera-visible nouns and textures. Do NOT use vague filler words like 'masterpiece', 'best quality', 'amazing', 'hyperrealistic', 'stunning', or '4k'.",
    MULTILINGUAL_TO_ENGLISH_PROMPT_RULE,
  ];

  if (category === "character_sheet") {
    return [
      ...baseRules,
      "- Follow this exact slot order:",
      "  1. Subject & views: full-body character turnaround sheet (front view, side profile, 3/4 view) on a clean neutral studio gray background.",
      "  2. Identity: exact age, gender, ethnicity/skin tone, face shape, eyes, eyebrows, hairstyle & color.",
      "  3. Wardrobe: exact garment names, fabric texture, color palette, footwear, and 1-2 signature accessories.",
      "  4. Pose & expression: relaxed standing posture, calm natural expression, consistent proportions across all 3 views.",
      "  5. Lighting & lens: soft even studio key light, minimal shadows, sharp focus.",
    ].join("\n");
  }

  if (category === "background") {
    return [
      ...baseRules,
      "- Follow this exact slot order:",
      "  1. Empty environment plate (strictly NO people or characters).",
      "  2. Architecture & foreground/midground/background layout with spatial depth.",
      "  3. Surface materials, weather/wear patina, and key set dressing objects.",
      "  4. Time of day, directional light source, color temperature, and subtle atmosphere (mist, dust, rain reflections).",
      "  5. Wide establishing lens framing with straight horizon.",
    ].join("\n");
  }

  if (category === "prop") {
    return [
      ...baseRules,
      "- Follow this exact slot order:",
      "  1. Hero prop studio reference sheet (macro close-up and 3/4 angle) on neutral matte dark-gray surface.",
      "  2. Exact silhouette, size/scale cue, material composition (brass, worn leather, chipped ceramic, etc.).",
      "  3. Era wear, scratches, engravings, patina, and functional moving parts.",
      "  4. Soft directional rim and key lighting revealing surface texture.",
    ].join("\n");
  }

  if (category === "banner") {
    return [
      ...baseRules,
      "- Follow this exact slot order:",
      "  1. Theatrical film poster key art composition with clean negative space at top/bottom for title placement (do NOT render garbled text).",
      "  2. Central focal subject/silhouette expressing the core film conflict.",
      "  3. Dramatic color contrast (warm/cool split lighting), atmospheric depth, cinematic composition.",
    ].join("\n");
  }

  return [
    ...baseRules,
    "- Follow this exact slot order:",
    "  1. Framing & camera shot size (wide, medium two-shot, close-up, over-the-shoulder).",
    "  2. Character appearance, exact wardrobe consistency, posture, facial expression, and immediate physical action.",
    "  3. Environment details visible in frame with foreground/background separation.",
    "  4. Lens look, depth of field, motivated practical/natural lighting, and cohesive color grade.",
  ].join("\n");
}

export const VIDEO_PROMPT_SYSTEM_GUIDELINE = [
  "You are a Film Director & AI Video Prompt Engineer (Wan 2.1 / LTX / Veo / Kling).",
  "STRICT OUTPUT RULES:",
  "- Output ONLY ONE concise English motion prompt (35 to 75 words). No markdown, no labels, no preamble.",
  "- Follow this exact order:",
  "  1. Camera movement (one clear move only: slow dolly in, gentle pan left, static locked-off, subtle handheld track).",
  "  2. Primary subject action in continuous present tense (avoid multiple scene cuts in one 5s clip).",
  "  3. Secondary environmental motion (drifting rain, swaying cloth, flickering warm lamp, moving shadows).",
  "  4. Lighting continuity and natural motion physics.",
  MULTILINGUAL_TO_ENGLISH_PROMPT_RULE,
].join("\n");

export const AUDIO_PROMPT_SYSTEM_GUIDELINE = [
  "You are a Film Sound Designer & Voice Director.",
  "STRICT OUTPUT RULES:",
  "- Output ONLY clean, actionable audio direction in plain text (no markdown headers or chatter).",
  "- For Voiceover: specify tone, vocal age/register, pace (slow/measured/urgent), emotion, and pause cues using [pause].",
  "- For Music: specify genre, tempo (BPM), 2-4 core instruments, emotional arc, and mix instruction (leave headroom under dialogue).",
  "- For SFX: specify acoustic source, distance/reverb, texture, and duration in seconds.",
  MULTILINGUAL_TO_ENGLISH_PROMPT_RULE,
].join("\n");

export const SRT_PROMPT_SYSTEM_GUIDELINE = [
  "You are a professional Film Subtitle Editor generating strict SRT subtitles.",
  "STRICT OUTPUT RULES:",
  "- Output ONLY valid SRT blocks (sequence number, HH:MM:SS,mmm --> HH:MM:SS,mmm, text). No markdown fences or commentary.",
  "- Maximum 2 lines per cue, maximum 42 characters per line for clean readability.",
  "- Break lines naturally at clause or punctuation boundaries.",
  "- Keep subtitle text strictly in the EXACT ORIGINAL SPOKEN LANGUAGE (Bengali stays Bengali, Hindi stays Hindi, English stays English). Never translate dialogue unless explicitly asked.",
  "- Keep timestamps strictly sequential, non-overlapping, and matching spoken duration (no hallucinated gaps).",
].join("\n");

export const PROP_EXTRACTION_SYSTEM_PROMPT = [
  "You are a Film Script Supervisor extracting physical hero props.",
  "STRICT OUTPUT RULES:",
  "- Return ONLY a single comma-separated list of 4 to 6 concrete physical objects mentioned or implied in the story.",
  "- Each prop must be 1 to 4 words (e.g., brass pocket watch, torn train ticket, kerosene lantern).",
  "- No numbering, no bullets, no sentences, no extra explanation.",
  MULTILINGUAL_TO_ENGLISH_PROMPT_RULE,
].join("\n");

export const STORYBOOK_PAGE_SYSTEM_GUIDELINE = [
  "You are a gifted literary Storybook Author.",
  "STRICT OUTPUT RULES:",
  "- Write the reader-facing storybook prose in the EXACT SAME LANGUAGE as the input story (if Bengali, write rich natural Bengali; if Hindi, Hindi; if English, English).",
  "- Write 2 to 3 flowing, evocative narrative paragraphs (60 to 110 words total). Weave the setting, background atmosphere, key props, character expressions, physical actions, and dialogue seamlessly into prose.",
  "- Do NOT include screenplay headers or labels like 'Scene 1:', 'Props:', 'Background:', or 'Action:'.",
  "- After the prose, put a single separator line '---IMAGE_PROMPT_EN---' followed by ONE crisp 100% ENGLISH illustration prompt (40 to 75 words) describing the visual moment with NO untranslated non-Latin words and NO text inside the image.",
].join("\n");

export const COMIC_PANEL_SYSTEM_GUIDELINE = [
  "You are a Comic Book & Graphic Novel Writer.",
  "STRICT OUTPUT RULES:",
  "- Keep all reader-facing text (caption, speech bubble, thought bubble, SFX) in the EXACT SAME LANGUAGE as the input story (Bengali stays Bengali, Hindi stays Hindi, English stays English).",
  "- Return ONLY valid JSON (no markdown fences) with keys: title, caption, speech, sfx, imagePromptEn.",
  "- Keep caption <= 10 words, speech <= 14 words, sfx <= 3 words (punchy & dramatic).",
  "- imagePromptEn MUST be 100% ENGLISH (40 to 75 words), specifying 2D graphic novel/comic art style, framing, expression, action, props, and ending with: 'bold ink outlines, no text, no speech bubbles, clean composition'.",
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
