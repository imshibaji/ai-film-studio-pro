export type ReferenceGroup = "image" | "audio" | "video" | "text";

export type ReferenceScope = "global" | "scene" | "shot";

export type ReferenceRole =
  | "style_overall"
  | "face_identity"
  | "wardrobe_look"
  | "lighting_only"
  | "color_palette"
  | "camera_motion"
  | "pacing_rhythm"
  | "voice_tone"
  | "bgm_mood"
  | "sfx_ambience"
  | "script_style"
  | "continuity_rule";

export interface ReferenceMediaMeta {
  width?: number;
  height?: number;
  durationSec?: number;
  fps?: number;
  codec?: string;
  sizeBytes?: number;
  fileExt?: string;
}

export interface ReferenceLookVariantDraft {
  label: string;
  wardrobe: string;
  positiveNotes: string;
  negativeNotes: string;
  poseAction: string;
  voiceStyle: string;
  linkedProps: string;
}

export interface ReferenceEnvironmentDraft {
  name: string;
  timeOfDay: string;
  weatherMood: string;
  lightingDetails: string;
}

export interface ReferencePropDraft {
  name: string;
  materialColor: string;
  conditionEra: string;
  usedBy: string;
}

export interface ReferenceStudioBriefs {
  imageGen: {
    prompt: string;
    negativePrompt: string;
    stylePreset: string;
    lighting: string;
    camera: string;
  };
  audioGen: {
    voiceProfile: string;
    bgmMood: string;
    sfxAmbience: string;
    tempoPace: string;
  };
  videoGen: {
    motionPrompt: string;
    cameraDirection: string;
    shotPacing: string;
    transitionStyle: string;
  };
}

export interface ReferenceAnalysis {
  summary: string;
  detailedReport?: string;
  englishPromptTokens: string;
  keywords?: string[];
  motionStrings?: string[];
  moodTone: string;
  visualStyle?: string;
  lightingSpec?: string;
  colorPalette?: string[];
  cameraMoves?: string[];
  subjectDetails?: string;
  audioCharacteristics?: string;
  pacingNotes?: string;
  scriptNotes?: string;
  continuityRules?: string[];
  characterLookDraft?: ReferenceLookVariantDraft;
  environmentDraft?: ReferenceEnvironmentDraft;
  propDraft?: ReferencePropDraft;
  studioBriefs?: ReferenceStudioBriefs;
  tags: string[];
  analyzedAt: string;
  modelUsed?: string;
}

export interface ReferenceItem {
  id: string;
  name: string;
  group: ReferenceGroup;
  role: ReferenceRole;
  scope: ReferenceScope;
  /** Optional scene or shot ID when scope is "scene" or "shot". */
  targetId?: string;
  /** Influence weight from 0.0 to 1.0 used when injecting into prompts/APIs. */
  weight: number;
  /** Relative project path inside 09_references/... when saved on disk. */
  relPath?: string;
  /** Absolute local disk path inside Tauri desktop mode. */
  diskPath?: string;
  /** Browser object URL / data URL fallback for previewing in web mode. */
  previewUrl?: string;
  /** Inline text content for text references. */
  textContent?: string;
  /** Extracted video keyframe disk paths or preview URLs. */
  extractedFrames?: string[];
  meta?: ReferenceMediaMeta;
  userNotes?: string;
  analysis?: ReferenceAnalysis;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ReferencesIndex {
  version: number;
  updatedAt: string;
  items: ReferenceItem[];
}

export interface FilmConceptFromRefs {
  title: string;
  logline: string;
  visualStyleGuide: string;
  moodAndTone: string;
  colorPalette: string[];
  characters: Array<{ name: string; role: string; visualNotes: string }>;
  environments: Array<{ name: string; lightingAndMood: string }>;
  props: Array<{ name: string; details: string }>;
  resourceChecklist: string[];
  audioDirection: string;
  pacingAndCameraPlan: string;
  generatedAt: string;
}

export const REFERENCE_ROLE_OPTIONS: Record<
  ReferenceGroup,
  Array<{ value: ReferenceRole; labelEn: string; labelBn: string }>
> = {
  image: [
    { value: "style_overall", labelEn: "Overall Visual Style", labelBn: "সামগ্রিক ভিজ্যুয়াল স্টাইল" },
    { value: "face_identity", labelEn: "Face / Character Identity", labelBn: "মুখ / ক্যারেক্টার আইডেন্টিটি" },
    { value: "wardrobe_look", labelEn: "Wardrobe / Look", labelBn: "পোশাক / লুক" },
    { value: "lighting_only", labelEn: "Lighting Only", labelBn: "শুধু লাইটিং" },
    { value: "color_palette", labelEn: "Color Palette", labelBn: "কালার প্যালেট" },
    { value: "continuity_rule", labelEn: "Composition / Continuity", labelBn: "কম্পোজিশন / কন্টিনিউটি" },
  ],
  video: [
    { value: "camera_motion", labelEn: "Camera Movement", labelBn: "ক্যামেরা মুভমেন্ট" },
    { value: "pacing_rhythm", labelEn: "Pacing & Cut Rhythm", labelBn: "পেসিং ও কাট রিদম" },
    { value: "style_overall", labelEn: "Overall Visual Style", labelBn: "সামগ্রিক ভিজ্যুয়াল স্টাইল" },
    { value: "lighting_only", labelEn: "Lighting & Mood", labelBn: "লাইটিং ও মুড" },
    { value: "continuity_rule", labelEn: "Shot Transition / Continuity", labelBn: "ট্রানজিশন / কন্টিনিউটি" },
  ],
  audio: [
    { value: "voice_tone", labelEn: "Voice Tone & Pace", labelBn: "ভয়েস টোন ও স্পিড" },
    { value: "bgm_mood", labelEn: "BGM Mood & Tempo", labelBn: "BGM মুড ও টেম্পো" },
    { value: "sfx_ambience", labelEn: "SFX & Ambience", labelBn: "SFX ও অ্যাম্বিয়েন্স" },
  ],
  text: [
    { value: "script_style", labelEn: "Script & Dialogue Tone", labelBn: "স্ক্রিপ্ট ও ডায়ালগ টোন" },
    { value: "continuity_rule", labelEn: "Lore & Continuity Rules", labelBn: "লোর ও কন্টিনিউটি রুলস" },
    { value: "style_overall", labelEn: "Creative Direction / Brief", labelBn: "ক্রিয়েটিভ ডিরেকশন / ব্রিফ" },
  ],
};

export function isRasterPreviewableImage(fileName: string): boolean {
  return /\.(png|jpe?g|webp|gif|bmp|svg|avif)$/i.test(fileName);
}

export function isSupportedTextFile(fileName: string): boolean {
  return /\.(txt|md|markdown|json|csv|srt|vtt|xml|yaml|yml|log)$/i.test(fileName);
}

export function inferReferenceGroupFromFile(fileName: string, mimeType = ""): ReferenceGroup {
  const lower = fileName.toLowerCase();
  if (
    mimeType.startsWith("image/") ||
    /\.(png|jpe?g|webp|gif|bmp|svg|avif|psd|ai|eps|tiff?|raw|heic|heif)$/.test(lower)
  ) {
    return "image";
  }
  if (mimeType.startsWith("video/") || /\.(mp4|mov|mkv|webm|avi|m4v)$/.test(lower)) {
    return "video";
  }
  if (mimeType.startsWith("audio/") || /\.(mp3|wav|m4a|aac|flac|ogg|opus)$/.test(lower)) {
    return "audio";
  }
  return "text";
}

export function defaultRoleForGroup(group: ReferenceGroup): ReferenceRole {
  if (group === "image") return "style_overall";
  if (group === "video") return "camera_motion";
  if (group === "audio") return "voice_tone";
  return "script_style";
}
