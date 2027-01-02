import {
  AdAsset,
  ApiProviderConfig,
  AspectRatio,
  AudienceProfile,
  CharacterCard,
  CharacterLookVariant,
  Currency,
  ImageAssetCategory,
  Language,
  StoryScene,
} from "../../types/studio";

export interface ImageGenStudioProps {
  assets: AdAsset[];
  onChangeAssets: (assets: AdAsset[]) => void;
  audience: AudienceProfile;
  language: Language;
  currency: Currency;
  scenes: StoryScene[];
  providers: ApiProviderConfig[];
  onLogSpend?: (providerId: string, description: string, units: number) => void;
  activeProjectPath?: string | null;
}

export type ApiRunState = "idle" | "checking" | "generating" | "connected" | "success" | "error";

export const STYLE_PRESETS = [
  "35mm Cinema Photoreal",
  "Anamorphic Film Still",
  "Studio Ghibli Painterly",
  "3D Pixar Stylized",
  "Cyberpunk Neon Noir",
  "Vintage Film Grain (1990s)",
  "Indian Period Drama Cinema",
  "Dark Moody Thriller",
  "Warm Golden Hour Natural",
  "Comic Book Graphic Novel",
  "Clean Concept Art Sheet",
  "Watercolor Storybook",
];

export const LIGHTING_OPTIONS = [
  "Golden Hour Warm",
  "Sodium Vapor Night Fog",
  "High-Contrast Noir",
  "Soft Overcast Natural",
  "Moody Rim Lighting",
  "Vibrant Neon Glow",
  "Studio Neutral Key Light",
];

export const CAMERA_OPTIONS = [
  "35mm Anamorphic",
  "50mm Prime Portrait",
  "24mm Wide Establishing",
  "85mm Shallow DOF",
  "Macro Detail Lens",
  "85mm Portrait Close-Up",
];

export const IDENTITY_LOCK_NEGATIVE_GUARD =
  "different person, altered face, face morphing, inconsistent identity, wrong age, mismatched eyes, changed nose shape, different skin tone";

export const pad2 = (n: number) => String(Math.max(0, n)).padStart(2, "0");

export function slugifyPathPart(input: string, fallback = "item"): string {
  return (
    (input || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "")
      .slice(0, 28) || fallback
  );
}

export function cleanShotTitle(sc: StoryScene, displayShotNum?: number): string {
  const raw = (sc.title || "").trim();
  if (/^Scene\s+\d+\s*[·\-:]/i.test(raw)) {
    return raw;
  }
  const sceneNum = sc.shotNumber || 1;
  const shotNum = displayShotNum ?? sc.sceneNumber;
  return `Scene ${sceneNum} · Shot ${shotNum}${raw ? `: ${raw}` : ""}`;
}

export function sizeForAspectRatio(ratio: AspectRatio): string {
  switch (ratio) {
    case "16:9":
      return "1280x720";
    case "9:16":
      return "720x1280";
    case "4:5":
      return "896x1120";
    case "1:1":
    default:
      return "1024x1024";
  }
}

export function imageSubFolderFor(cat: ImageAssetCategory): string {
  switch (cat) {
    case "character_sheet":
      return "characters";
    case "background":
      return "backgrounds";
    case "prop":
      return "props";
    case "banner":
      return "posters";
    case "keyframe":
    default:
      return "keyframes";
  }
}

export function buildCharacterLookPrompt(
  characterName: string,
  card: CharacterCard | undefined,
  look: CharacterLookVariant | null,
  filmName: string,
  filmGenre: string
): string {
  const title = filmName || "the film";
  const genre = filmGenre || "Cinematic Drama";
  if (!look) {
    const sheetDetails = card
      ? [
          card.ageBuild && `Age/Build: ${card.ageBuild}`,
          card.wardrobe && `Wardrobe/Appearance: ${card.wardrobe}`,
          card.personality && `Expression/Personality: ${card.personality}`,
          card.visualSignature && `Visual Signature: ${card.visualSignature}`,
        ]
          .filter(Boolean)
          .join(". ")
      : "";
    return `Real-life studio photography master character reference sheet of ${characterName} (${genre}).${sheetDetails ? ` ${sheetDetails}.` : ""} Seamless neutral gray studio cyclorama combining BOTH: a large crisp front-facing head-and-shoulders close-up portrait on the left (for face identification & reuse) AND a horizontal full-body 3-view lineup on the right (front view, side profile view, and back view) of the exact same real human actor. Head-to-toe framing including outfit and footwear, natural human proportions, realistic skin pores, sharp focused eyes, exact hair and marks consistent across every view, even softbox studio lighting.`;
  }

  const identityParts = card
    ? [
        card.ageBuild && `Age/Build: ${card.ageBuild}`,
        card.visualSignature && `Visual Signature: ${card.visualSignature}`,
        card.personality && `Core Demeanor: ${card.personality}`,
      ]
        .filter(Boolean)
        .join(". ")
    : "";

  const lookParts = [
    look.wardrobe?.trim() && `Outfit/Look [${look.label}]: ${look.wardrobe.trim()}`,
    look.linkedProps?.trim() && `Linked Props/Accessories: ${look.linkedProps.trim()}`,
    look.poseAction?.trim() && `Pose/Body Language: ${look.poseAction.trim()}`,
    look.positiveNotes?.trim() && `Look Positive Notes: ${look.positiveNotes.trim()}`,
    look.negativeNotes?.trim() &&
      `Look Disadvantages / Emotional Constraints (express in pose/mood/story — NOT graphical negative_prompt): ${look.negativeNotes.trim()}`,
  ]
    .filter(Boolean)
    .join(". ");

  return `Real-life studio photography master character reference sheet — KEEP EXACT SAME REAL HUMAN IDENTITY for "${characterName}" as the locked base reference image: exact same face shape, eyes, nose, lips, jawline, eyebrows, skin tone, hair texture, and age. Film: "${title}" (${genre}).${identityParts ? ` ${identityParts}.` : ""} ${lookParts ? `${lookParts}. ` : ""}Seamless neutral gray studio cyclorama combining BOTH: a large crisp front-facing head-and-shoulders close-up portrait on the left (for face identification & reuse) AND a horizontal full-body 3-view lineup on the right (front view, side profile view, and back view), head-to-toe including footwear, natural human proportions, even softbox studio lighting. ONLY change wardrobe, styling, props, and pose — DO NOT change the face or identity.`;
}

export function parseCharacters(audience: AudienceProfile, scenes: StoryScene[]): string[] {
  const set = new Set<string>();
  const bibleChars = (audience.characterCards || [])
    .map((c) => (c.name || "").trim())
    .filter(Boolean);

  if (bibleChars.length > 0) {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const name of bibleChars) {
      const key = name.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(name);
      }
    }
    return out;
  }

  const raw = audience.charactersSummary || "";
  raw
    .split(/[\n;|]+|,(?![^()]*\))/)
    .map((s) => s.split(/[—–(]/)[0].trim())
    .filter((s) => s.length > 0 && s.length <= 40)
    .forEach((c) => {
      if (!Array.from(set).some((x) => x.toLowerCase() === c.toLowerCase())) {
        set.add(c);
      }
    });
  scenes.forEach((sc) =>
    sc.dialogues.forEach((d) => {
      const sp = (d.speaker || "").trim();
      if (sp && sp.toLowerCase() !== "supporting" && sp.toLowerCase() !== "narrator") {
        const exists = Array.from(set).some(
          (item) => item.toLowerCase() === sp.toLowerCase() || item.toLowerCase().startsWith(sp.toLowerCase())
        );
        if (!exists) set.add(sp);
      }
    })
  );
  return Array.from(set);
}

export function parseLocations(audience: AudienceProfile, scenes: StoryScene[]): string[] {
  const bibleEnvs = (audience.environmentCards || [])
    .map((e) => (e.name || "").trim())
    .filter(Boolean);

  if (bibleEnvs.length > 0) {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const name of bibleEnvs) {
      const key = name.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(name);
      }
    }
    return out;
  }

  const set = new Set<string>();
  const addClean = (val?: string) => {
    const clean = (val || "").trim();
    if (!clean) return;
    if (!Array.from(set).some((x) => x.toLowerCase() === clean.toLowerCase())) {
      set.add(clean);
    }
  };
  addClean(audience.environment);
  scenes.forEach((sc) => addClean(sc.location));
  return Array.from(set);
}
