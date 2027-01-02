export interface ImageGenDefaults {
  autoApplyToStudio: boolean;
  positiveSuffix: string;
  negativePrompt: string;
  size: string;
  steps: number;
  cfgScale: number;
  seed: string;
  quality: "standard" | "hd";
}

export const IMAGE_DEFAULTS_STORAGE_KEY = "afas_image_gen_defaults_v1";

export const CLEAN_DEFAULT_NEGATIVE_PROMPT =
  "(disfigured:1.3), (deformed:1.3), (extra limbs:1.3), (extra fingers:1.3), (mutated hands:1.3), (poorly drawn hands:1.3), (poorly drawn face:1.3), (bad anatomy:1.3), (bad proportions:1.3), (cloned face:1.3), (fused fingers:1.2), (long neck:1.2), blurry, out of focus, low quality, lowres, jpeg artifacts, watermark, text, logo, signature, duplicate, out of frame, cropped, cross-eye, plastic skin, cartoon, 3d render";

export const DEFAULT_IMAGE_GEN_DEFAULTS: ImageGenDefaults = {
  autoApplyToStudio: false,
  positiveSuffix:
    "sharp focus, natural skin texture, detailed lighting, cinematic depth of field, high resolution",
  negativePrompt: CLEAN_DEFAULT_NEGATIVE_PROMPT,
  size: "768x1024",
  steps: 22,
  cfgScale: 6.0,
  seed: "",
  quality: "standard",
};

export interface ImageDefaultPreset {
  id: string;
  labelEn: string;
  labelBn: string;
  descEn: string;
  descBn: string;
  values: Partial<ImageGenDefaults>;
}

export const IMAGE_DEFAULT_PRESETS: ImageDefaultPreset[] = [
  {
    id: "sdxl_cinematic",
    labelEn: "SDXL Cinematic (Ragnarok)",
    labelBn: "SDXL সিনেম্যাটিক (Ragnarok)",
    descEn: "768×1024 · 22 steps · CFG 6.0",
    descBn: "768×1024 · 22 steps · CFG 6.0",
    values: {
      size: "768x1024",
      steps: 22,
      cfgScale: 6.0,
      positiveSuffix:
        "35mm film photorealism, natural skin texture, volumetric cinematic lighting, sharp focus, intricate detail",
      negativePrompt: CLEAN_DEFAULT_NEGATIVE_PROMPT,
    },
  },
  {
    id: "m1_lightning",
    labelEn: "M1 Fast Lightning (4–6 steps)",
    labelBn: "M1 ফাস্ট Lightning (৪–৬ steps)",
    descEn: "768×1024 · 5 steps · CFG 1.8",
    descBn: "768×1024 · 5 steps · CFG 1.8",
    values: {
      size: "768x1024",
      steps: 5,
      cfgScale: 1.8,
      positiveSuffix:
        "sharp focus, clean lighting, natural proportions, high detail",
      negativePrompt:
        "blurry, deformed, extra fingers, mutated hands, bad anatomy, low quality, watermark, text, logo, duplicate",
    },
  },
  {
    id: "portrait_lock",
    labelEn: "Photoreal Portrait Lock",
    labelBn: "ফটোরিয়্যাল পোর্ট্রেট লক",
    descEn: "832×1216 · 25 steps · CFG 5.8",
    descBn: "832×1216 · 25 steps · CFG 5.8",
    values: {
      size: "832x1216",
      steps: 25,
      cfgScale: 5.8,
      positiveSuffix:
        "85mm portrait lens, shallow depth of field, natural skin pores, realistic eyes, balanced key light",
      negativePrompt: CLEAN_DEFAULT_NEGATIVE_PROMPT + ", harsh flash, asymmetrical eyes, uncanny valley",
    },
  },
  {
    id: "widescreen_film",
    labelEn: "Widescreen Film Frame (16:9)",
    labelBn: "ওয়াইডস্ক্রিন ফিল্ম ফ্রেম (16:9)",
    descEn: "1216×704 · 24 steps · CFG 6.0",
    descBn: "1216×704 · 24 steps · CFG 6.0",
    values: {
      size: "1216x704",
      steps: 24,
      cfgScale: 6.0,
      positiveSuffix:
        "anamorphic cinema frame, natural film grain, dramatic lighting, balanced composition, sharp focus",
      negativePrompt: CLEAN_DEFAULT_NEGATIVE_PROMPT + ", letterbox bars, black borders, subtitles, split screen",
    },
  },
];

export function loadImageDefaults(): ImageGenDefaults {
  try {
    const raw = localStorage.getItem(IMAGE_DEFAULTS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_IMAGE_GEN_DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<ImageGenDefaults>;
    return {
      autoApplyToStudio:
        typeof parsed.autoApplyToStudio === "boolean"
          ? parsed.autoApplyToStudio
          : DEFAULT_IMAGE_GEN_DEFAULTS.autoApplyToStudio,
      positiveSuffix:
        typeof parsed.positiveSuffix === "string"
          ? parsed.positiveSuffix
          : DEFAULT_IMAGE_GEN_DEFAULTS.positiveSuffix,
      negativePrompt:
        typeof parsed.negativePrompt === "string"
          ? parsed.negativePrompt
          : DEFAULT_IMAGE_GEN_DEFAULTS.negativePrompt,
      size:
        typeof parsed.size === "string" && parsed.size.trim()
          ? parsed.size.trim()
          : DEFAULT_IMAGE_GEN_DEFAULTS.size,
      steps:
        typeof parsed.steps === "number" && Number.isFinite(parsed.steps)
          ? Math.max(1, Math.min(100, Math.round(parsed.steps)))
          : DEFAULT_IMAGE_GEN_DEFAULTS.steps,
      cfgScale:
        typeof parsed.cfgScale === "number" && Number.isFinite(parsed.cfgScale)
          ? Math.max(1, Math.min(20, parsed.cfgScale))
          : DEFAULT_IMAGE_GEN_DEFAULTS.cfgScale,
      seed: typeof parsed.seed === "string" ? parsed.seed : "",
      quality: parsed.quality === "hd" ? "hd" : "standard",
    };
  } catch {
    return { ...DEFAULT_IMAGE_GEN_DEFAULTS };
  }
}

export function saveImageDefaults(next: ImageGenDefaults): void {
  try {
    localStorage.setItem(IMAGE_DEFAULTS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("afas-image-defaults-updated"));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetImageDefaults(): ImageGenDefaults {
  const fresh = { ...DEFAULT_IMAGE_GEN_DEFAULTS };
  saveImageDefaults(fresh);
  return fresh;
}
