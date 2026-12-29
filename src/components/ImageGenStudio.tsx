import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Image as ImageIcon,
  Sparkles,
  Copy,
  Check,
  Trash2,
  Loader2,
  RefreshCw,
  FolderOpen,
  User,
  MapPin,
  Package,
  Film,
  LayoutTemplate,
  Plus,
  Activity,
  CheckCircle2,
  AlertCircle,
  Wifi,
  Sliders,
  Languages,
} from "lucide-react";
import {
  AdAsset,
  ApiProviderConfig,
  AspectRatio,
  AudienceProfile,
  Currency,
  ImageAssetCategory,
  Language,
  StoryScene,
} from "../types/studio";
import { formatMoney } from "../utils/currency";
import {
  buildAuthHeaders,
  fetchAvailableModels,
  generateWithLlm,
  LlmModelOption,
} from "../utils/llm";
import { isTauriRuntime, writeTextFile } from "../utils/tauri";
import {
  buildImageDesignSystemPrompt,
  cleanSmallLlmPrompt,
  DEFAULT_IMAGE_CONFIG,
  ImageGenConfig,
  PROP_EXTRACTION_SYSTEM_PROMPT,
  containsNonLatinScript,
  TRANSLATE_TO_ENGLISH_SYSTEM_PROMPT,
  buildProductionBibleContext,
} from "../utils/promptGuidelines";
import { confirmOverwrite } from "../utils/contentGuard";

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

type ApiRunState = "idle" | "checking" | "generating" | "connected" | "success" | "error";

const STYLE_PRESETS = [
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

const LIGHTING_OPTIONS = [
  "Golden Hour Warm",
  "Sodium Vapor Night Fog",
  "High-Contrast Noir",
  "Soft Overcast Natural",
  "Moody Rim Lighting",
  "Vibrant Neon Glow",
  "Studio Neutral Key Light",
];

const CAMERA_OPTIONS = [
  "35mm Anamorphic",
  "50mm Prime Portrait",
  "24mm Wide Establishing",
  "85mm Shallow DOF",
  "Macro Detail Lens",
  "Orthographic Turnaround",
];

const pad2 = (n: number) => String(Math.max(0, n)).padStart(2, "0");

function cleanShotTitle(sc: StoryScene): string {
  const raw = (sc.title || "").trim();
  if (/^Scene\s+\d+\s*[·\-:]/i.test(raw)) {
    return raw;
  }
  const sceneNum = sc.shotNumber || 1;
  return `Scene ${sceneNum} · Shot ${sc.sceneNumber}${raw ? `: ${raw}` : ""}`;
}

function sizeForAspectRatio(ratio: AspectRatio): string {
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

function imageSubFolderFor(cat: ImageAssetCategory): string {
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

function parseCharacters(audience: AudienceProfile, scenes: StoryScene[]): string[] {
  const set = new Set<string>();
  // Priority 1: Use clean Production Bible Character Cards strictly (no comma-splitting pollution!)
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

  // Fallback (only when no Character Cards exist): extract clean names before '(' or '—'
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

function parseLocations(audience: AudienceProfile, scenes: StoryScene[]): string[] {
  // Priority 1: Use clean Production Bible Environment Cards strictly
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

  // Fallback when no Environment Cards exist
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

export const ImageGenStudio: React.FC<ImageGenStudioProps> = ({
  assets,
  onChangeAssets,
  audience,
  language,
  currency,
  scenes,
  providers,
  onLogSpend,
  activeProjectPath = null,
}) => {
  const bn = language === "bn";

  // Strictly show ONLY active (enabled) Image providers + active Custom API services (FREE/local first)
  const imageProviders = useMemo(() => {
    return providers
      .filter(
        (p) =>
          p.enabled &&
          (p.category === "image" ||
            p.isCustom === true ||
            (p.usedInTabs || []).some((tab) => /image|img/i.test(tab)))
      )
      .sort((a, b) => {
        const aFree = a.tier === "free_local" || a.costPerUnitUsd === 0 ? 0 : 1;
        const bFree = b.tier === "free_local" || b.costPerUnitUsd === 0 ? 0 : 1;
        if (aFree !== bFree) return aFree - bFree;
        if (a.enabled !== b.enabled) return a.enabled ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  }, [providers]);

  const enabledLlmProviders = useMemo(() => {
    return providers
      .filter((p) => p.category === "llm" && p.enabled)
      .sort((a, b) => {
        const aFree = a.tier === "free_local" || a.costPerUnitUsd === 0 ? 0 : 1;
        const bFree = b.tier === "free_local" || b.costPerUnitUsd === 0 ? 0 : 1;
        return aFree - bFree;
      });
  }, [providers]);

  const [selectedProviderId, setSelectedProviderId] = useState<string>(
    imageProviders[0]?.id || ""
  );
  const activeProvider = useMemo(
    () => imageProviders.find((p) => p.id === selectedProviderId) || imageProviders[0],
    [imageProviders, selectedProviderId]
  );

  const [liveModels, setLiveModels] = useState<LlmModelOption[]>([]);
  const availableModels = useMemo(() => {
    const map = new Map<string, string>();
    liveModels.forEach((m) => map.set(m.id, m.label || m.id));
    (activeProvider?.loadedModels || []).forEach((id) => {
      if (id && !map.has(id)) map.set(id, id);
    });
    (activeProvider?.customModels || []).forEach((m) => {
      if (m.id && !map.has(m.id)) map.set(m.id, m.label || m.id);
    });
    if (activeProvider?.model && !map.has(activeProvider.model)) {
      map.set(activeProvider.model, activeProvider.model);
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [liveModels, activeProvider]);

  const [selectedModelId, setSelectedModelId] = useState<string>(
    activeProvider?.model || ""
  );
  useEffect(() => {
    if (activeProvider) {
      setLiveModels([]);
      const firstKnown =
        activeProvider.model ||
        activeProvider.loadedModels?.[0] ||
        activeProvider.customModels?.[0]?.id ||
        "";
      setSelectedModelId(firstKnown);
    }
  }, [activeProvider?.id]);

  // API telemetry state
  const [apiState, setApiState] = useState<ApiRunState>("idle");
  const [apiMessage, setApiMessage] = useState<string>("");
  const [apiLatencyMs, setApiLatencyMs] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startTimer = () => {
    const start = Date.now();
    setElapsedSec(0);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setElapsedSec(Number(((Date.now() - start) / 1000).toFixed(1)));
    }, 100);
    return start;
  };
  const stopTimer = (start: number) => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const ms = Date.now() - start;
    setApiLatencyMs(ms);
    return ms;
  };
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // Production categories & story-derived entities
  const [assetCategory, setAssetCategory] =
    useState<ImageAssetCategory>("character_sheet");
  const [customCharacters, setCustomCharacters] = useState<string[]>([]);
  const [newCharacterInput, setNewCharacterInput] = useState("");
  const [customProps, setCustomProps] = useState<string[]>([]);
  const [newPropInput, setNewPropInput] = useState("");

  const characters = useMemo(
    () => Array.from(new Set([...parseCharacters(audience, scenes), ...customCharacters])),
    [audience, scenes, customCharacters]
  );
  const locations = useMemo(() => parseLocations(audience, scenes), [audience, scenes]);
  useEffect(() => {
    const bibleProps = (audience.propCards || []).map((p) => p.name.trim()).filter(Boolean);
    if (bibleProps.length > 0) {
      setCustomProps((prev) => Array.from(new Set([...bibleProps, ...prev])));
    }
  }, [audience.propCards]);

  const [showImageConfig, setShowImageConfig] = useState(false);
  const [imgConfig, setImgConfig] = useState<ImageGenConfig>(DEFAULT_IMAGE_CONFIG);
  const [autoTranslateToEn, setAutoTranslateToEn] = useState(true);
  const [selectedCharacter, setSelectedCharacter] = useState<string>("");
  const [selectedLocation, setSelectedLocation] = useState<string>("");
  const [selectedProp, setSelectedProp] = useState<string>("");

  useEffect(() => {
    if (!selectedCharacter && characters.length > 0) setSelectedCharacter(characters[0]);
  }, [characters, selectedCharacter]);
  useEffect(() => {
    if (!selectedLocation && locations.length > 0) setSelectedLocation(locations[0]);
  }, [locations, selectedLocation]);
  useEffect(() => {
    if (!selectedProp && customProps.length > 0) setSelectedProp(customProps[0]);
  }, [customProps, selectedProp]);

  // Scene -> Shot cascade
  const sceneNumbers = useMemo(() => {
    const set = new Set<number>();
    scenes.forEach((sc) => set.add(sc.shotNumber || 1));
    return Array.from(set).sort((a, b) => a - b);
  }, [scenes]);

  const [selectedSceneNum, setSelectedSceneNum] = useState<number | "all">("all");
  const filteredShots = useMemo(
    () =>
      selectedSceneNum === "all"
        ? scenes
        : scenes.filter((sc) => (sc.shotNumber || 1) === selectedSceneNum),
    [scenes, selectedSceneNum]
  );
  const [selectedShotId, setSelectedShotId] = useState<string>("");
  const activeShot = useMemo(
    () => filteredShots.find((s) => s.id === selectedShotId) || filteredShots[0] || null,
    [filteredShots, selectedShotId]
  );

  // Style & visual controls
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("16:9");
  const [stylePreset, setStylePreset] = useState<string>(STYLE_PRESETS[0]);
  const [lighting, setLighting] = useState<string>(LIGHTING_OPTIONS[0]);
  const [camera, setCamera] = useState<string>(CAMERA_OPTIONS[0]);
  const [customPrompt, setCustomPrompt] = useState<string>("");
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [llmLoading, setLlmLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [folderFilter, setFolderFilter] = useState<string>("all");

  // Auto-fill contextual prompt whenever entity/category changes (user can edit freely)
  useEffect(() => {
    if (assetCategory === "character_sheet" && selectedCharacter) {
      const card = (audience.characterCards || []).find(
        (c) => (c.name || "").trim().toLowerCase() === selectedCharacter.trim().toLowerCase()
      );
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
      setCustomPrompt(
        `Character Design Turnaround Sheet for "${selectedCharacter}" from "${audience.productName || "the film"}" (${audience.filmGenre || "Cinematic Drama"}).${sheetDetails ? ` ${sheetDetails}.` : ""} Full-body front view, side profile, 3/4 view, and 3 facial expressions on clean neutral studio background. Consistent face structure, hairstyle, age, wardrobe silhouette, and fabric textures.`
      );
    } else if (assetCategory === "background" && selectedLocation) {
      const envCard = (audience.environmentCards || []).find(
        (e) => (e.name || "").trim().toLowerCase() === selectedLocation.trim().toLowerCase()
      );
      const envDetails = envCard
        ? [
            envCard.timeOfDay && `Time of Day: ${envCard.timeOfDay}`,
            envCard.weatherMood && `Weather/Mood: ${envCard.weatherMood}`,
            envCard.lightingDetails && `Lighting: ${envCard.lightingDetails}`,
          ]
            .filter(Boolean)
            .join(". ")
        : "";
      setCustomPrompt(
        `Empty establishing environment / set plate of "${selectedLocation}".${envDetails ? ` ${envDetails}.` : ""} No characters in frame. Rich architectural and atmospheric storytelling details, depth layers (foreground, midground, background), ready for compositing and video generation.`
      );
    } else if (assetCategory === "prop" && selectedProp) {
      const propCard = (audience.propCards || []).find(
        (p) => (p.name || "").trim().toLowerCase() === selectedProp.trim().toLowerCase()
      );
      const propDetails = propCard
        ? [
            propCard.materialColor && `Material/Color: ${propCard.materialColor}`,
            propCard.conditionEra && `Condition/Era: ${propCard.conditionEra}`,
            propCard.usedBy && `Used by: ${propCard.usedBy}`,
          ]
            .filter(Boolean)
            .join(". ")
        : "";
      setCustomPrompt(
        `Hero Prop Design Sheet for "${selectedProp}" from "${audience.productName || "the film"}".${propDetails ? ` ${propDetails}.` : ""} Multi-angle product/object view (front, angled, close-up detail texture) on clean neutral surface. Physically accurate materials, wear & patina matching story era.`
      );
    } else if (assetCategory === "keyframe" && activeShot) {
      const castNote =
        characters.length > 0
          ? ` Characters reference: ${characters.join(", ")}.`
          : "";
      setCustomPrompt(`${activeShot.visualPrompt}${castNote}`);
    } else if (assetCategory === "banner") {
      setCustomPrompt(
        `Official cinematic film poster key art for "${audience.productName || "Untitled Film"}". Logline mood: ${audience.storyOverview || audience.filmGenre || "dramatic cinema"}. Dramatic composition with negative space for title typography.`
      );
    }
  }, [
    assetCategory,
    selectedCharacter,
    selectedLocation,
    selectedProp,
    activeShot?.id,
    audience.productName,
    audience.filmGenre,
    audience.storyOverview,
    characters,
    audience.characterCards,
    audience.environmentCards,
    audience.propCards,
  ]);

  const assembledPrompt = useMemo(() => {
    const label =
      assetCategory === "character_sheet"
        ? `CHARACTER SHEET | ${selectedCharacter || "LEAD CHARACTER"}`
        : assetCategory === "background"
        ? `BACKGROUND PLATE | ${selectedLocation || "SET"}`
        : assetCategory === "prop"
        ? `HERO PROP | ${selectedProp || "OBJECT"}`
        : assetCategory === "banner"
        ? `POSTER KEY ART`
        : activeShot
        ? `KEYFRAME | ${cleanShotTitle(activeShot)}`
        : `KEYFRAME`;

    return [
      `[${label} | ${aspectRatio}]`,
      customPrompt.trim(),
      `Style: ${stylePreset}. Lighting: ${lighting}. Camera / Lens: ${camera}.`,
      `Consistency: Maintain exact character face, outfit, lighting, and color grade across all shots.`,
      `Negative: blurry, distorted hands, extra limbs, duplicate face, watermark, text artifacts, low resolution.`,
    ]
      .filter(Boolean)
      .join("\n");
  }, [
    assetCategory,
    selectedCharacter,
    selectedLocation,
    selectedProp,
    activeShot,
    aspectRatio,
    customPrompt,
    stylePreset,
    lighting,
    camera,
  ]);

  const handleLoadLiveModels = async () => {
    if (!activeProvider) return;
    const t0 = startTimer();
    setApiState("checking");
    setApiMessage(
      bn
        ? `${activeProvider.name} এন্ডপয়েন্ট চেক করা হচ্ছে...`
        : `Checking ${activeProvider.name} (${activeProvider.endpoint})...`
    );
    try {
      const models = await fetchAvailableModels(activeProvider, (msg) =>
        setApiMessage(msg)
      );
      const ms = stopTimer(t0);
      setLiveModels(models);
      if (models.length > 0) {
        if (!models.some((m) => m.id === selectedModelId)) {
          setSelectedModelId(models[0].id);
        }
        setApiState("connected");
        setApiMessage(
          bn
            ? `কানেক্টেড! ${models.length}টি লাইভ মডেল পাওয়া গেছে (${ms}ms)`
            : `Connected! Found ${models.length} live model(s) in ${ms}ms`
        );
      } else {
        setApiState("error");
        setApiMessage(
          bn
            ? `কানেক্ট হয়েছে (${ms}ms) কিন্তু কোনো মডেল পাওয়া যায়নি`
            : `Connected (${ms}ms), but 0 models returned by /models`
        );
      }
    } catch (err) {
      const ms = stopTimer(t0);
      setApiState("error");
      setApiMessage(
        `${err instanceof Error ? err.message : String(err)} (${ms}ms)`
      );
    }
  };

  const handleAiDesignPrompt = async () => {
    const llm = enabledLlmProviders[0];
    if (!llm) {
      setApiState("error");
      setApiMessage(
        bn
          ? "কোনো LLM প্রোভাইডার চালু নেই। API Hub থেকে LM Studio / Ollama চালু করুন।"
          : "No enabled LLM provider found. Enable LM Studio or Ollama in API Hub."
      );
      return;
    }
    setLlmLoading(true);
    const t0 = startTimer();
    setApiState("checking");
    setApiMessage(
      bn
        ? `${llm.name} দিয়ে ডিজাইন প্রম্পট তৈরি হচ্ছে...`
        : `Generating design prompt via ${llm.name} [${llm.model}]...`
    );
    try {
      const roleAsk =
        assetCategory === "character_sheet"
          ? `Write a detailed, reusable Character Turnaround Design Prompt for character "${selectedCharacter || "Lead Character"}" (age, face structure, eyes, skin tone, hair, exact outfit & colors, accessories, posture, front/side/3/4 views + neutral background).`
          : assetCategory === "prop"
          ? `Extract 1 concise Hero Prop Design Prompt for "${selectedProp || "key story object"}" (shape, material, era patina, close-up details, studio angles).`
          : assetCategory === "background"
          ? `Write an atmospheric Empty Set / Background Plate prompt for "${selectedLocation || audience.environment || "main location"}" (architecture, textures, mood lighting, depth, no characters).`
          : `Refine this shot keyframe visual prompt for cinema consistency: "${customPrompt}"`;

      const res = await generateWithLlm(
        llm,
        buildImageDesignSystemPrompt(assetCategory),
        `${buildProductionBibleContext(audience)}\nStyle: ${stylePreset} | Lighting: ${lighting} | Camera: ${camera}\nTask: ${roleAsk}`
      );
      const ms = stopTimer(t0);
      const nextPrompt = cleanSmallLlmPrompt(res.text);
      const shouldApply =
        customPrompt.trim().length <= 25 ||
        (await confirmOverwrite(true, {
          language,
          bnLabel: "Image Generation-এ আপনার বর্তমান প্রম্পট",
          enLabel: "current Image Generation prompt",
          bnHint: "Cancel চাপলে আপনার আগের প্রম্পট অপরিবর্তিত থাকবে।",
          enHint: "Click Cancel to keep your current prompt untouched.",
        }));
      if (shouldApply) {
        setCustomPrompt(nextPrompt);
      }
      setApiState("success");
      setApiMessage(
        bn
          ? `LLM ডিজাইন প্রম্পট তৈরি হয়েছে (${(ms / 1000).toFixed(1)}s)`
          : `AI design prompt ready via ${llm.name} (${(ms / 1000).toFixed(1)}s)`
      );
    } catch (err) {
      const ms = stopTimer(t0);
      setApiState("error");
      setApiMessage(
        `${err instanceof Error ? err.message : String(err)} (${ms}ms)`
      );
    } finally {
      setLlmLoading(false);
    }
  };

  const handleExtractPropsWithLlm = async () => {
    const llm = enabledLlmProviders[0];
    if (!llm) {
      setApiState("error");
      setApiMessage(
        bn
          ? "প্রপস বের করতে API Hub-এ একটি LLM চালু করুন।"
          : "Enable an LLM in API Hub to auto-extract story props."
      );
      return;
    }
    setLlmLoading(true);
    const t0 = startTimer();
    setApiState("checking");
    try {
      const res = await generateWithLlm(
        llm,
        PROP_EXTRACTION_SYSTEM_PROMPT,
        `Film: "${audience.productName || ""}" | Story: ${audience.storyOverview || ""} | Plot: ${audience.plotFlow || ""} | Shots: ${scenes
          .slice(0, 8)
          .map((s) => s.visualPrompt)
          .join(" ; ")}`
      );
      const parsed = res.text
        .split(/[,\n]+/)
        .map((s) => s.replace(/^[-*\d.)\s]+/, "").trim())
        .filter((s) => s.length > 1 && s.length < 48);
      if (parsed.length > 0) {
        setCustomProps((prev) => Array.from(new Set([...prev, ...parsed])));
        setSelectedProp(parsed[0]);
      }
      const ms = stopTimer(t0);
      setApiState("success");
      setApiMessage(
        bn
          ? `${parsed.length}টি হিরো প্রপ পাওয়া গেছে (${(ms / 1000).toFixed(1)}s)`
          : `Extracted ${parsed.length} hero props (${(ms / 1000).toFixed(1)}s)`
      );
    } catch (err) {
      stopTimer(t0);
      setApiState("error");
      setApiMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setLlmLoading(false);
    }
  };

  const saveAssetRecord = (imageUrl?: string) => {
    const sub = imageSubFolderFor(assetCategory);
    const sceneNum = activeShot?.shotNumber || (selectedSceneNum === "all" ? 0 : selectedSceneNum);
    const shotNum = activeShot?.sceneNumber || 0;
    const folderPath =
      assetCategory === "keyframe"
        ? `03_images/${sub}/scene_${pad2(sceneNum)}/shot_${pad2(shotNum)}/`
        : `03_images/${sub}/`;
    const frameNumber = assets.filter((a) => a.folderPath === folderPath).length + 1;
    const slugSource =
      assetCategory === "character_sheet"
        ? selectedCharacter || "character"
        : assetCategory === "background"
        ? selectedLocation || "background"
        : assetCategory === "prop"
        ? selectedProp || "prop"
        : `frame_${pad2(frameNumber)}`;
    const slug = slugSource
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "")
      .slice(0, 28) || `asset_${frameNumber}`;
    const savedFileName = `${slug}_${pad2(frameNumber)}.prompt.txt`;

    const headline =
      assetCategory === "character_sheet"
        ? `Character: ${selectedCharacter || "Lead"}`
        : assetCategory === "background"
        ? `Set: ${selectedLocation || "Environment"}`
        : assetCategory === "prop"
        ? `Prop: ${selectedProp || "Hero Prop"}`
        : assetCategory === "banner"
        ? audience.productName || "Film Poster"
        : activeShot
        ? cleanShotTitle(activeShot)
        : "Shot Keyframe";

    const newAsset: AdAsset = {
      id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      type: assetCategory === "banner" ? "banner" : "picture",
      assetCategory,
      aspectRatio,
      headline,
      subheadline: stylePreset,
      cta: "",
      platform: audience.format,
      stylePreset,
      visualPrompt: assembledPrompt,
      accentColor: "#14b8a6",
      createdAt: new Date().toISOString().slice(0, 10),
      shotNumber: sceneNum || undefined,
      sceneNumber: shotNum || undefined,
      frameNumber,
      folderPath,
      savedFileName,
      imageUrl: imageUrl || undefined,
      providerName: activeProvider?.name,
      modelId: selectedModelId || activeProvider?.model,
    };

    onChangeAssets([newAsset, ...assets]);
    if (isTauriRuntime() && activeProjectPath) {
      const target = `${activeProjectPath.replace(/\/+$/, "")}/${folderPath}${savedFileName}`;
      writeTextFile(target, assembledPrompt).catch(() => {});
    }
    return newAsset;
  };

  const handleTranslatePromptToEnglish = async () => {
    const llm = enabledLlmProviders[0];
    if (!llm) {
      setApiState("error");
      setApiMessage(
        bn
          ? "ইংরেজিতে অনুবাদ করতে API Hub-এ একটি LLM চালু করুন।"
          : "Enable an LLM in API Hub to translate prompts to English."
      );
      return;
    }
    const sourceText = customPrompt.trim() || assembledPrompt.trim();
    if (!sourceText) return;
    setLlmLoading(true);
    const t0 = startTimer();
    setApiState("checking");
    setApiMessage(
      bn
        ? `${llm.name} দিয়ে প্রম্পট বাংলা থেকে ইংরেজিতে অনুবাদ হচ্ছে...`
        : `Translating prompt to English via ${llm.name}...`
    );
    try {
      const res = await generateWithLlm(
        llm,
        TRANSLATE_TO_ENGLISH_SYSTEM_PROMPT,
        `Category: ${assetCategory} | Style: ${stylePreset} | Lighting: ${lighting} | Camera: ${camera}\nSource Prompt:\n${sourceText}`
      );
      const ms = stopTimer(t0);
      const cleaned = cleanSmallLlmPrompt(res.text);
      if (cleaned) setCustomPrompt(cleaned);
      setApiState("success");
      setApiMessage(
        bn
          ? `প্রম্পট ইংরেজিতে অনুবাদ সম্পন্ন (${(ms / 1000).toFixed(1)}s)`
          : `Prompt translated to English (${(ms / 1000).toFixed(1)}s)`
      );
    } catch (err) {
      stopTimer(t0);
      setApiState("error");
      setApiMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setLlmLoading(false);
    }
  };

  const handleGenerateImage = async () => {
    if (!activeProvider) {
      setApiState("error");
      setApiMessage(
        bn
          ? "কোনো ইমেজ প্রোভাইডার সিলেক্ট করা নেই।"
          : "No image provider selected."
      );
      return;
    }

    const endpoint = activeProvider.endpoint.replace(/\/+$/, "");
    const url = endpoint.endsWith("/images/generations")
      ? endpoint
      : `${endpoint}/images/generations`;
    const model = selectedModelId || activeProvider.model;

    const t0 = startTimer();
    setApiState("generating");
    setApiMessage(
      bn
        ? `${activeProvider.name} [${model || "default"}] এ ইমেজ রিকোয়েস্ট পাঠানো হয়েছে...`
        : `Sending POST ${url} · model: ${model || "default"}...`
    );

    try {
      let promptToSend = assembledPrompt;
      if (autoTranslateToEn && containsNonLatinScript(promptToSend) && enabledLlmProviders[0]) {
        setApiMessage(
          bn
            ? `বাংলা প্রম্পট সনাক্ত হয়েছে — ${enabledLlmProviders[0].name} দিয়ে ইংরেজিতে রূপান্তর হচ্ছে...`
            : `Non-English script detected — auto-translating to English via ${enabledLlmProviders[0].name}...`
        );
        try {
          const tr = await generateWithLlm(
            enabledLlmProviders[0],
            TRANSLATE_TO_ENGLISH_SYSTEM_PROMPT,
            `Category: ${assetCategory} | Style: ${stylePreset} | Lighting: ${lighting} | Camera: ${camera}\nSource Prompt:\n${promptToSend}`
          );
          const cleanedTr = cleanSmallLlmPrompt(tr.text);
          if (cleanedTr) promptToSend = cleanedTr;
        } catch {
          // Fall back to assembledPrompt if auto-translation fails
        }
      }

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        ...buildAuthHeaders(activeProvider),
      };
      const res = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model,
          prompt: promptToSend,
          negative_prompt: imgConfig.negativePrompt.trim() || undefined,
          n: 1,
          size: imgConfig.size || sizeForAspectRatio(aspectRatio),
          steps: imgConfig.steps,
          cfg_scale: imgConfig.cfgScale,
          seed: imgConfig.seed.trim() ? Number(imgConfig.seed.trim()) : undefined,
          quality: imgConfig.quality,
          response_format: "b64_json",
        }),
      });

      const ms = stopTimer(t0);
      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        throw new Error(`HTTP ${res.status} ${res.statusText}${errBody ? `: ${errBody.slice(0, 180)}` : ""}`);
      }

      const data = await res.json();
      const first = data?.data?.[0] || data?.images?.[0] || {};
      const imgUrl = first?.b64_json
        ? `data:image/png;base64,${first.b64_json}`
        : typeof first?.url === "string"
        ? first.url
        : typeof first === "string"
        ? first
        : null;

      if (!imgUrl) {
        throw new Error(`API responded (${ms}ms) but returned no image URL or base64 data.`);
      }

      setPreviewImageUrl(imgUrl);
      saveAssetRecord(imgUrl);
      onLogSpend?.(activeProvider.id, `Image: ${assetCategory} (${model})`, 1);
      setApiState("success");
      setApiMessage(
        bn
          ? `ইমেজ জেনারেট সম্পন্ন (${(ms / 1000).toFixed(1)}s) — লাইব্রেরিতে সেভ হয়েছে!`
          : `Image generated in ${(ms / 1000).toFixed(1)}s & saved to library!`
      );
    } catch (err) {
      const ms = stopTimer(t0);
      setApiState("error");
      setApiMessage(
        bn
          ? `ইমেজ API এরর (${(ms / 1000).toFixed(1)}s): ${err instanceof Error ? err.message : String(err)} — চাইলে "Save Prompt Only" দিয়ে প্রম্পট সেভ রাখুন।`
          : `Image API error (${(ms / 1000).toFixed(1)}s): ${err instanceof Error ? err.message : String(err)} — use "Save Prompt Only" to keep the prompt.`
      );
    }
  };

  const folderOptions = useMemo(() => {
    const set = new Set<string>();
    assets.forEach((a) => {
      if (a.folderPath) set.add(a.folderPath);
    });
    return Array.from(set).sort();
  }, [assets]);

  const visibleAssets = useMemo(
    () =>
      folderFilter === "all"
        ? assets
        : assets.filter((a) => a.folderPath === folderFilter),
    [assets, folderFilter]
  );

  const badgeStyles: Record<ApiRunState, string> = {
    idle: "border-slate-700 bg-slate-900 text-slate-400",
    checking: "border-amber-500/40 bg-amber-500/10 text-amber-300",
    generating: "border-teal-500/50 bg-teal-500/15 text-teal-200",
    connected: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
    success: "border-emerald-500/50 bg-emerald-500/15 text-emerald-200",
    error: "border-rose-500/50 bg-rose-500/15 text-rose-300",
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-100">
            <ImageIcon className="h-6 w-6 text-teal-400" />
            {bn ? "ইমেজ জেনারেশন স্টুডিও" : "ImageGenStudio"}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {bn
              ? "ক্যারেক্টার ডিজাইন শিট, ব্যাকগ্রাউন্ড প্লেট, হিরো প্রপস ও সিন কীফ্রেম তৈরি করুন — লাইভ API স্ট্যাটাস ও পারফরম্যান্সসহ।"
              : "Design consistent characters, backgrounds, hero props, and shot keyframes with live API performance telemetry."}
          </p>
        </div>
      </div>

      {/* Top Cascade: Scene -> Shot -> Provider -> Model -> Test / Generate */}
      <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4 md:grid-cols-12">
        <div className="md:col-span-2">
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-teal-300">
            1. {bn ? "সিন" : "Scene"}
          </label>
          <select
            value={selectedSceneNum === "all" ? "all" : String(selectedSceneNum)}
            onChange={(e) =>
              setSelectedSceneNum(e.target.value === "all" ? "all" : Number(e.target.value))
            }
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100"
          >
            <option value="all">{bn ? "সব সিন" : "All Scenes"}</option>
            {sceneNumbers.map((sn) => (
              <option key={sn} value={String(sn)}>
                {bn ? `সিন ${sn}` : `SCENE ${sn}`}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-teal-300">
            2. {bn ? "শট" : "Shot"}
          </label>
          <select
            value={activeShot?.id || ""}
            onChange={(e) => setSelectedShotId(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100"
          >
            {filteredShots.length === 0 ? (
              <option value="">{bn ? "কোনো শট নেই" : "No shots yet"}</option>
            ) : (
              filteredShots.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {cleanShotTitle(sc)}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="md:col-span-3">
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-teal-300">
            3. {bn ? "প্রোভাইডার" : "Provider"}
          </label>
          <select
            value={activeProvider?.id || ""}
            onChange={(e) => setSelectedProviderId(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100"
          >
            {imageProviders.map((p) => (
              <option key={p.id} value={p.id}>
                {p.isCustom ? "[Custom] " : ""}{p.name} {p.tier === "free_local" ? "(FREE)" : `(${formatMoney(p.costPerUnitUsd, currency)})`}{!p.enabled ? " [Off]" : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-teal-300">
            4. {bn ? "মডেল" : "Model"}
          </label>
          {availableModels.length > 0 ? (
            <select
              value={selectedModelId}
              onChange={(e) => setSelectedModelId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100"
            >
              {availableModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              value={selectedModelId}
              onChange={(e) => setSelectedModelId(e.target.value)}
              placeholder={bn ? "Load Models ক্লিক করুন..." : "Click Load Models..."}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100"
            />
          )}
        </div>

        <div className="flex items-end gap-2 md:col-span-2">
          <button
            type="button"
            onClick={() => void handleLoadLiveModels()}
            disabled={apiState === "checking" || apiState === "generating"}
            title={bn ? "API থেকে লাইভ মডেল লোড করুন" : "Load live models from API"}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-[11px] font-semibold text-slate-200 hover:border-teal-500/60"
          >
            {apiState === "checking" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-300" />
            ) : (
              <Wifi className="h-3.5 w-3.5 text-teal-400" />
            )}
            {bn ? "মডেল লোড" : "Load"}
          </button>
          <button
            type="button"
            onClick={() => void handleGenerateImage()}
            disabled={apiState === "generating"}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-teal-500 px-2.5 py-2 text-[11px] font-bold text-slate-950 hover:bg-teal-400 disabled:opacity-60"
          >
            {apiState === "generating" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            Run
          </button>
        </div>
      </div>

      {/* Live API Telemetry Strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-xs ${badgeStyles[apiState]}`}
      >
        <div className="flex items-center gap-2">
          {apiState === "generating" || apiState === "checking" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : apiState === "success" || apiState === "connected" ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : apiState === "error" ? (
            <AlertCircle className="h-3.5 w-3.5" />
          ) : (
            <Activity className="h-3.5 w-3.5" />
          )}
          <span className="font-bold uppercase tracking-wider">{apiState}</span>
          <span className="opacity-90">
            {apiMessage ||
              `${activeProvider?.endpoint || "No endpoint"} · ${
                bn
                  ? "API যাচাই করতে Test বা ইমেজ বানাতে Run ক্লিক করুন"
                  : 'Click "Test" to verify live models or "Run" to generate'
              }`}
          </span>
        </div>
        <div className="font-mono text-[11px] opacity-85">
          {apiState === "generating" || apiState === "checking"
            ? `${elapsedSec.toFixed(1)}s...`
            : apiLatencyMs !== null
            ? `${apiLatencyMs}ms`
            : "—"}
        </div>
      </div>

      {/* Main Split Builder */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Controls */}
        <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4 lg:col-span-6">
          {/* Category Tabs */}
          <div>
            <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {bn ? "ডিজাইন ক্যাটাগরি" : "Production Design Category"}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "character_sheet", label: bn ? "ক্যারেক্টার ডিজাইন" : "Character Design", Icon: User },
                  { id: "background", label: bn ? "ব্যাকগ্রাউন্ড / সেট" : "Background / Set", Icon: MapPin },
                  { id: "prop", label: bn ? "হিরো প্রপস" : "Hero Props", Icon: Package },
                  { id: "keyframe", label: bn ? "শট কীফ্রেম" : "Shot Keyframe", Icon: Film },
                  { id: "banner", label: bn ? "পোস্টার" : "Poster / Key Art", Icon: LayoutTemplate },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setAssetCategory(id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                    assetCategory === id
                      ? "border-amber-400/70 bg-amber-500/15 text-amber-200"
                      : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Per-Character Design Picker */}
          {assetCategory === "character_sheet" && (
            <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-teal-300">
                  {bn ? `স্টোরির ক্যারেক্টার (${characters.length})` : `Story Characters (${characters.length})`}
                </span>
                <button
                  type="button"
                  onClick={() => void handleAiDesignPrompt()}
                  disabled={llmLoading}
                  className="inline-flex items-center gap-1 rounded-md bg-indigo-500/20 px-2 py-1 text-[10.5px] font-semibold text-indigo-200 hover:bg-indigo-500/30"
                >
                  {llmLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                  {bn ? "LLM দিয়ে ডিজাইন প্রম্পট" : "AI Design Prompt"}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {characters.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setSelectedCharacter(ch)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                      selectedCharacter === ch
                        ? "border-teal-400 bg-teal-500/20 text-teal-200"
                        : "border-slate-700 bg-slate-900 text-slate-300"
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
              <div className="flex gap-1.5 pt-1">
                <input
                  type="text"
                  value={newCharacterInput}
                  onChange={(e) => setNewCharacterInput(e.target.value)}
                  placeholder={bn ? "নতুন চরিত্র যোগ করুন (যেমন: রীতা - সাংবাদিক)" : "Add character (e.g., Arjun - Journalist)"}
                  className="flex-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => {
                    const v = newCharacterInput.trim();
                    if (!v) return;
                    setCustomCharacters((p) => Array.from(new Set([...p, v])));
                    setSelectedCharacter(v);
                    setNewCharacterInput("");
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200"
                >
                  <Plus className="h-3 w-3" /> Add
                </button>
              </div>
            </div>
          )}

          {/* Background / Set Picker */}
          {assetCategory === "background" && (
            <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-teal-300">
                  {bn ? `স্টোরির লোকেশন / সেট (${locations.length})` : `Story Locations / Sets (${locations.length})`}
                </span>
                <button
                  type="button"
                  onClick={() => void handleAiDesignPrompt()}
                  disabled={llmLoading}
                  className="inline-flex items-center gap-1 rounded-md bg-indigo-500/20 px-2 py-1 text-[10.5px] font-semibold text-indigo-200 hover:bg-indigo-500/30"
                >
                  {llmLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                  {bn ? "LLM দিয়ে সেট প্রম্পট" : "AI Set Prompt"}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {locations.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => setSelectedLocation(loc)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                      selectedLocation === loc
                        ? "border-teal-400 bg-teal-500/20 text-teal-200"
                        : "border-slate-700 bg-slate-900 text-slate-300"
                    }`}
                  >
                    {loc}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Hero Props Picker */}
          {assetCategory === "prop" && (
            <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-teal-300">
                  {bn ? `হিরো প্রপস (${customProps.length})` : `Hero Props (${customProps.length})`}
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleExtractPropsWithLlm()}
                    disabled={llmLoading}
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-1 text-[10.5px] font-semibold text-emerald-200 hover:bg-emerald-500/30"
                  >
                    {llmLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                    {bn ? "গল্প থেকে প্রপস বের করুন" : "Extract Props (LLM)"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleAiDesignPrompt()}
                    disabled={llmLoading || !selectedProp}
                    className="inline-flex items-center gap-1 rounded-md bg-indigo-500/20 px-2 py-1 text-[10.5px] font-semibold text-indigo-200 hover:bg-indigo-500/30 disabled:opacity-50"
                  >
                    <Sparkles className="h-3 w-3" />
                    {bn ? "প্রম্পট বানান" : "AI Prop Prompt"}
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {customProps.length === 0 ? (
                  <p className="text-[11px] text-slate-400">
                    {bn
                      ? 'প্রপস যোগ করুন অথবা "Extract Props (LLM)" ক্লিক করুন।'
                      : 'Add a prop below or click "Extract Props (LLM)".'}
                  </p>
                ) : (
                  customProps.map((pr) => (
                    <button
                      key={pr}
                      type="button"
                      onClick={() => setSelectedProp(pr)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                        selectedProp === pr
                          ? "border-teal-400 bg-teal-500/20 text-teal-200"
                          : "border-slate-700 bg-slate-900 text-slate-300"
                      }`}
                    >
                      {pr}
                    </button>
                  ))
                )}
              </div>
              <div className="flex gap-1.5 pt-1">
                <input
                  type="text"
                  value={newPropInput}
                  onChange={(e) => setNewPropInput(e.target.value)}
                  placeholder={bn ? "নতুন প্রপ (যেমন: পুরোনো ডায়েরি, ট্রাম টিকেট)" : "Add prop (e.g., Old Diary, Tram Ticket)"}
                  className="flex-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => {
                    const v = newPropInput.trim();
                    if (!v) return;
                    setCustomProps((p) => Array.from(new Set([...p, v])));
                    setSelectedProp(v);
                    setNewPropInput("");
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200"
                >
                  <Plus className="h-3 w-3" /> Add
                </button>
              </div>
            </div>
          )}

          {/* Aspect Ratio */}
          <div className="grid grid-cols-4 gap-1.5">
            {(["16:9", "9:16", "1:1", "4:5"] as AspectRatio[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setAspectRatio(r)}
                className={`rounded-lg border py-1.5 text-xs font-semibold ${
                  aspectRatio === r
                    ? "border-teal-400 bg-teal-500/15 text-teal-200"
                    : "border-slate-700 bg-slate-950 text-slate-400"
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          {/* Style / Lighting / Camera */}
          <div className="grid gap-2.5 sm:grid-cols-3">
            <select
              value={stylePreset}
              onChange={(e) => setStylePreset(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
            >
              {STYLE_PRESETS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select
              value={lighting}
              onChange={(e) => setLighting(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
            >
              {LIGHTING_OPTIONS.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
            <select
              value={camera}
              onChange={(e) => setCamera(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
            >
              {CAMERA_OPTIONS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {/* Collapsible Image Generation Configuration */}
          <div className="rounded-lg border border-slate-800 bg-slate-950/60">
            <button
              type="button"
              onClick={() => setShowImageConfig((v) => !v)}
              className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-semibold text-slate-300 hover:text-teal-300"
            >
              <span className="inline-flex items-center gap-1.5">
                <Sliders className="h-3.5 w-3.5 text-teal-400" />
                {bn ? "ইমেজ জেনারেশন কনফিগারেশন" : "Image Generation Config"}
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                {imgConfig.size} · {imgConfig.steps} steps · CFG {imgConfig.cfgScale} {showImageConfig ? "▲" : "▼"}
              </span>
            </button>
            {showImageConfig && (
              <div className="space-y-2.5 border-t border-slate-800 p-3">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <label className="text-[10px] text-slate-400">
                    {bn ? "সাইজ" : "Resolution"}
                    <select
                      value={imgConfig.size}
                      onChange={(e) => setImgConfig((c) => ({ ...c, size: e.target.value }))}
                      className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px] text-slate-100"
                    >
                      <option value="1024x576">1024x576 (16:9)</option>
                      <option value="1280x720">1280x720 (HD)</option>
                      <option value="1024x1024">1024x1024 (1:1)</option>
                      <option value="720x1280">720x1280 (9:16)</option>
                      <option value="512x512">512x512 (Fast)</option>
                    </select>
                  </label>
                  <label className="text-[10px] text-slate-400">
                    Steps
                    <input
                      type="number"
                      min={1}
                      max={80}
                      value={imgConfig.steps}
                      onChange={(e) => setImgConfig((c) => ({ ...c, steps: Math.max(1, Number(e.target.value) || 20) }))}
                      className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px] text-slate-100"
                    />
                  </label>
                  <label className="text-[10px] text-slate-400">
                    CFG Scale
                    <input
                      type="number"
                      min={1}
                      max={20}
                      step={0.5}
                      value={imgConfig.cfgScale}
                      onChange={(e) => setImgConfig((c) => ({ ...c, cfgScale: Math.max(1, Number(e.target.value) || 6.5) }))}
                      className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px] text-slate-100"
                    />
                  </label>
                  <label className="text-[10px] text-slate-400">
                    Seed
                    <input
                      type="text"
                      placeholder="random"
                      value={imgConfig.seed}
                      onChange={(e) => setImgConfig((c) => ({ ...c, seed: e.target.value.replace(/[^0-9]/g, "") }))}
                      className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px] text-slate-100"
                    />
                  </label>
                </div>
                <label className="block text-[10px] text-slate-400">
                  {bn ? "নেগেটিভ প্রম্পট (কী বাদ দেবেন)" : "Negative Prompt (Exclude Artifacts)"}
                  <input
                    type="text"
                    value={imgConfig.negativePrompt}
                    onChange={(e) => setImgConfig((c) => ({ ...c, negativePrompt: e.target.value }))}
                    className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-200"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Editable Prompt */}
          <div>
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <span>{bn ? "ডিজাইন / শট প্রম্পট" : "Visual Design / Shot Prompt"}</span>
                {containsNonLatinScript(customPrompt) && (
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-semibold normal-case text-amber-300">
                    {bn ? "বাংলা → ইংরেজি বেটার" : "Non-EN detected"}
                  </span>
                )}
              </label>
              <div className="flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1 text-[10px] text-slate-400">
                  <input
                    type="checkbox"
                    checked={autoTranslateToEn}
                    onChange={(e) => setAutoTranslateToEn(e.target.checked)}
                    className="h-3 w-3 accent-teal-400"
                  />
                  {bn ? "অটো EN অনুবাদ" : "Auto EN"}
                </label>
                <button
                  type="button"
                  onClick={() => void handleTranslatePromptToEnglish()}
                  disabled={llmLoading}
                  className="inline-flex items-center gap-1 rounded border border-teal-500/40 bg-teal-500/10 px-2 py-0.5 text-[10px] font-semibold text-teal-300 hover:bg-teal-500/20 disabled:opacity-50"
                >
                  <Languages className="h-3 w-3" />
                  {bn ? "ইংরেজিতে অনুবাদ" : "Translate → EN"}
                </button>
              </div>
            </div>
            <textarea
              rows={4}
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleGenerateImage()}
              disabled={apiState === "generating"}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-teal-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-teal-400 disabled:opacity-60"
            >
              {apiState === "generating" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {bn ? "লাইভ ইমেজ জেনারেট করুন" : "Generate Live Image"}
            </button>
            <button
              type="button"
              onClick={() => {
                saveAssetRecord(previewImageUrl || undefined);
                setApiState("connected");
                setApiMessage(
                  bn ? "প্রম্পট লাইব্রেরি ও ডিস্কে সেভ হয়েছে।" : "Prompt saved to library & disk."
                );
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-teal-500/50"
            >
              <Plus className="h-3.5 w-3.5" />
              {bn ? "শুধু প্রম্পট সেভ" : "Save Prompt Only"}
            </button>
          </div>
        </div>

        {/* Right Preview + Assembled Output */}
        <div className="space-y-4 lg:col-span-6">
          <div className="flex min-h-[260px] flex-col items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-4">
            {previewImageUrl ? (
              <img
                src={previewImageUrl}
                alt="Generated output"
                className="max-h-[360px] w-full rounded-lg object-contain"
              />
            ) : (
              <div className="space-y-2 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-slate-800 bg-slate-900">
                  <ImageIcon className="h-6 w-6 text-teal-400" />
                </div>
                <p className="text-sm font-bold text-slate-200">
                  {assetCategory === "character_sheet"
                    ? selectedCharacter || (bn ? "ক্যারেক্টার সিলেক্ট করুন" : "Select a Character")
                    : assetCategory === "background"
                    ? selectedLocation || (bn ? "লোকেশন সিলেক্ট করুন" : "Select a Location")
                    : assetCategory === "prop"
                    ? selectedProp || (bn ? "প্রপ সিলেক্ট করুন" : "Select a Prop")
                    : activeShot
                    ? cleanShotTitle(activeShot)
                    : audience.productName || "ImageGenStudio"}
                </p>
                <p className="text-[11px] text-slate-400">
                  {activeProvider?.name} · {selectedModelId || "default"} · {aspectRatio}
                </p>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-teal-300">
                {bn ? "অ্যাসেম্বল্ড প্রম্পট আউটপুট" : "Assembled Prompt Output"}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(assembledPrompt);
                  setCopiedId("current");
                  setTimeout(() => setCopiedId(null), 1500);
                }}
                className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10.5px] text-slate-200"
              >
                {copiedId === "current" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                Copy
              </button>
            </div>
            <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-slate-300">
              {assembledPrompt}
            </pre>
          </div>
        </div>
      </div>

      {/* Saved Design & Frame Library */}
      <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-4 w-4 text-teal-400" />
            <h2 className="text-sm font-bold text-slate-100">
              {bn ? `সেভ করা ডিজাইন ও ফ্রেম (${assets.length})` : `Saved Designs & Frames (${assets.length})`}
            </h2>
          </div>
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setFolderFilter("all")}
              className={`rounded-md border px-2 py-0.5 text-[10.5px] font-semibold ${
                folderFilter === "all"
                  ? "border-teal-500 bg-teal-500/20 text-teal-200"
                  : "border-slate-700 bg-slate-950 text-slate-400"
              }`}
            >
              All ({assets.length})
            </button>
            {folderOptions.map((fp) => (
              <button
                key={fp}
                type="button"
                onClick={() => setFolderFilter(fp)}
                className={`rounded-md border px-2 py-0.5 font-mono text-[10px] ${
                  folderFilter === fp
                    ? "border-teal-500 bg-teal-500/20 text-teal-200"
                    : "border-slate-700 bg-slate-950 text-slate-400"
                }`}
              >
                {fp.replace("03_images/", "").replace(/\/$/, "")}
              </button>
            ))}
          </div>
        </div>

        {visibleAssets.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            {bn
              ? "এখনো কোনো ডিজাইন বা কীফ্রেম সেভ হয়নি। উপরে ক্যারেক্টার, ব্যাকগ্রাউন্ড, প্রপ বা শট বেছে জেনারেট করুন।"
              : "No designs saved yet. Pick a Character, Background, Prop, or Shot Keyframe above."}
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleAssets.map((asset) => (
              <div
                key={asset.id}
                className="flex flex-col justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/80 p-3"
              >
                {asset.imageUrl && (
                  <img
                    src={asset.imageUrl}
                    alt={asset.headline}
                    className="h-32 w-full rounded object-cover"
                  />
                )}
                <div>
                  <p className="font-mono text-[10px] text-teal-300">
                    {(asset.folderPath || "03_images/").replace("03_images/", "")}
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-slate-100">{asset.headline}</p>
                  <p className="mt-1 line-clamp-3 font-mono text-[10px] text-slate-400">
                    {asset.visualPrompt}
                  </p>
                </div>
                <div className="flex items-center justify-between border-t border-slate-800 pt-2">
                  <span className="text-[10px] text-slate-500">
                    {asset.providerName || ""} · {asset.aspectRatio}
                  </span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(asset.visualPrompt);
                        setCopiedId(asset.id);
                        setTimeout(() => setCopiedId(null), 1500);
                      }}
                      className="rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-white/10"
                    >
                      {copiedId === asset.id ? "Copied" : "Copy"}
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeAssets(assets.filter((a) => a.id !== asset.id))}
                      className="rounded border border-rose-500/30 p-0.5 text-rose-400 hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
