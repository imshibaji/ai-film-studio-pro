import React, { useEffect, useMemo, useRef, useState } from "react";
import { usePersistedState } from "../hooks/usePersistedState";
import { Image as ImageIcon, Sparkles, Loader2, Plus, Languages, Square } from "lucide-react";
import { AdAsset, ApiProviderConfig, AspectRatio, AudienceProfile, Currency, ImageAssetCategory, Language, StoryScene } from "../types/studio";
import { formatMoney } from "../utils/currency";
import { buildAuthHeaders, fetchAvailableModels, generateWithLlm, LlmModelOption } from "../utils/llm";
import { generateWithDrawThings, interruptDrawThings, isDrawThingsProvider } from "../utils/drawThingsApi";
import { loadImageDefaults } from "../utils/imageDefaults"; import { persistImageToProjectDisk, resolveMediaDisplayUrl } from "../utils/mediaStore";
import { isTauriRuntime, writeTextFile } from "../utils/tauri";
import {
  buildImageDesignSystemPrompt,
  cleanSmallLlmPrompt,
  DEFAULT_IMAGE_CONFIG,
  DEFAULT_IMAGE_POSITIVE_CUES,
  ImageGenConfig,
  PROP_EXTRACTION_SYSTEM_PROMPT,
  containsNonLatinScript,
  TRANSLATE_TO_ENGLISH_SYSTEM_PROMPT,
  buildProductionBibleContext,
} from "../utils/promptGuidelines";
import { confirmOverwrite } from "../utils/contentGuard";
import { expandInlineKeywordTokens } from "../utils/storyboard"; import { buildShotConsistencyClause } from "../utils/shotConsistency";

import { ImageGenStudioProps, ApiRunState, STYLE_PRESETS, LIGHTING_OPTIONS, CAMERA_OPTIONS, pad2, slugifyPathPart, cleanShotTitle, sizeForAspectRatio, imageSubFolderFor, buildCharacterLookPrompt, parseCharacters, parseLocations } from "./image/imageGenHelpers";
import { CharacterLookVariantPanel } from "./image/CharacterLookVariantPanel";
import { useCharacterLookLock } from "./image/useCharacterLookLock";
import { ImageGenTopCascade } from "./image/ImageGenTopCascade";
import { ImageGenPickers } from "./image/ImageGenPickers";
import { ImageGenConfigPanel } from "./image/ImageGenConfigPanel";
import { PromptLearningTemplatesPanel } from "./image/PromptLearningTemplatesPanel";
import { ImageGenPreviewPane } from "./image/ImageGenPreviewPane";
import { ImageGenLibrarySection } from "./image/ImageGenLibrarySection";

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
  const [imgConfig, setImgConfig] = useState<ImageGenConfig>(() => { const d = loadImageDefaults(); return { ...DEFAULT_IMAGE_CONFIG, negativePrompt: d.autoApplyToStudio && d.negativePrompt.trim() ? d.negativePrompt : DEFAULT_IMAGE_CONFIG.negativePrompt }; });
  const [autoTranslateToEn, setAutoTranslateToEn] = useState(true);
  const [selectedCharacter, setSelectedCharacter] = usePersistedState<string>("afas_img_char_v1", "");
  const [selectedLocation, setSelectedLocation] = usePersistedState<string>("afas_img_loc_v1", "");
  const [selectedProp, setSelectedProp] = usePersistedState<string>("afas_img_prop_v1", "");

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

  const [selectedSceneNum, setSelectedSceneNum] = usePersistedState<number | "all">("afas_img_scene_num_v1", "all");
  const filteredShots = useMemo(
    () =>
      selectedSceneNum === "all"
        ? scenes
        : scenes.filter((sc) => (sc.shotNumber || 1) === selectedSceneNum),
    [scenes, selectedSceneNum]
  );
  const [selectedShotId, setSelectedShotId] = usePersistedState<string>("afas_img_shot_id_v1", "");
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
  const [folderFilter, setFolderFilter] = usePersistedState<string>("afas_img_folder_filter_v1", "all");
  // Optional Image Reference (Text-to-Image vs Image-to-Image with Prompt)
  const [genMode, setGenMode] = usePersistedState<"txt2img" | "img2img">("afas_img_gen_mode_v1", "txt2img");
  const [refImageDataUrl, setRefImageDataUrl] = useState<string>("");
  const [refImageLabel, setRefImageLabel] = useState<string>("");
  const [refStrength, setRefStrength] = useState<number>(0.6);
  const [imgPositiveCues, setImgPositiveCues] = useState<string>(() => { const d = loadImageDefaults(); return d.autoApplyToStudio && d.positiveSuffix.trim() ? d.positiveSuffix : DEFAULT_IMAGE_POSITIVE_CUES; });
  const {
    selectedLookId,
    activeCharCard,
    activeCharLook,
    lockedBaseFaceUrl,
    handleUploadBaseFace,
    handleClearBaseFace,
    handleReapplyBaseFaceToRef,
    handleSelectLook,
    handleLockBaseFaceFromAsset,
  } = useCharacterLookLock({
    audience, selectedCharacter, setSelectedCharacter, characters, bn,
    refStrength, setRefStrength, setRefImageDataUrl, setRefImageLabel,
    setGenMode, setImgConfig, setApiState, setApiMessage,
  });

  const bibleCharLookOptions = useMemo(() => {
    const out: { label: string; promptText: string }[] = [];
    (audience.characterCards || []).forEach((c) => {
      const nm = (c.name || "").trim();
      if (!nm) return;
      const idParts = [c.ageBuild, c.visualSignature].map((x) => (x || "").trim()).filter(Boolean).join(", ");
      // Base character option
      if (idParts || c.wardrobe) {
        out.push({
          label: `${nm} — Base Identity`,
          promptText: `Character "${nm}" (KEEP EXACT SAME FACE/IDENTITY: ${idParts || "consistent face & build"}). Base wardrobe: ${c.wardrobe || "default"}.`,
        });
      }
      // Look variants
      (c.looks || []).forEach((lk) => {
        const lbl = (lk.label || "Look").trim();
        const segs: string[] = [];
        if (idParts) segs.push(`KEEP EXACT SAME FACE/IDENTITY: ${idParts}`);
        if ((lk.wardrobe || "").trim()) segs.push(`Outfit/Look [${lbl}]: ${lk.wardrobe.trim()}`);
        if ((lk.positiveNotes || "").trim()) segs.push(`Positive traits: ${lk.positiveNotes!.trim()}`);
        if ((lk.negativeNotes || "").trim()) segs.push(`Look Disadvantages / Negative Traits (MUST express in pose/mood/story — NOT graphical negative_prompt): ${lk.negativeNotes!.trim()}`);
        if (segs.length > 0) {
          out.push({
            label: `${nm} — ${lbl}`,
            promptText: `Character "${nm}": ${segs.join(" | ")}.`,
          });
        }
      });
    });
    return out;
  }, [audience.characterCards]);

  const handleRefImageUpload = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setRefImageDataUrl(reader.result);
        setRefImageLabel(file.name);
        setGenMode("img2img");
      }
    };
    reader.readAsDataURL(file);
  };

  // Auto-fill contextual prompt whenever entity/category changes (user can edit freely)
  useEffect(() => {
    if (assetCategory === "character_sheet" && selectedCharacter) {
      setCustomPrompt(
        buildCharacterLookPrompt(
          selectedCharacter,
          activeCharCard,
          activeCharLook,
          audience.productName || "the film",
          audience.filmGenre || "Cinematic Drama"
        )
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
      const lock = buildShotConsistencyClause(activeShot, audience);
      setCustomPrompt(lock ? `${activeShot.visualPrompt} ${lock}` : activeShot.visualPrompt);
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
    activeCharCard,
    activeCharLook,
    audience.characterCards,
    audience.environmentCards,
    audience.propCards,
  ]);

  const assembledPrompt = useMemo(() => {
    const label =
      assetCategory === "character_sheet"
        ? `CHARACTER SHEET | ${selectedCharacter || "LEAD CHARACTER"}${activeCharLook ? ` — ${activeCharLook.label}` : " (Base)"}`
        : assetCategory === "background"
        ? `BACKGROUND PLATE | ${selectedLocation || "SET"}`
        : assetCategory === "prop"
        ? `HERO PROP | ${selectedProp || "OBJECT"}`
        : assetCategory === "banner"
        ? `POSTER KEY ART`
        : activeShot
        ? `KEYFRAME | ${cleanShotTitle(activeShot, Math.max(1, filteredShots.findIndex((s) => s.id === activeShot.id) + 1))}`
        : `KEYFRAME`;

    void label; void aspectRatio;
    return [customPrompt.trim(), `${stylePreset}, ${lighting}, ${camera}`].filter(Boolean).join(", ");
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

  const assetsRef = useRef<AdAsset[]>(assets); assetsRef.current = assets;
  const saveAssetRecord = (imageUrl?: string) => {
    const sub = imageSubFolderFor(assetCategory);
    const sceneNum = activeShot?.shotNumber || (selectedSceneNum === "all" ? 0 : selectedSceneNum);
    const shotNum = activeShot?.sceneNumber || 0;
    const charSlug = slugifyPathPart(selectedCharacter, "character");
    const folderPath =
      assetCategory === "keyframe"
        ? `03_images/${sub}/scene_${pad2(sceneNum)}/shot_${pad2(shotNum)}/`
        : assetCategory === "character_sheet" && selectedCharacter
        ? activeCharLook
          ? `03_images/${sub}/${charSlug}/looks/${slugifyPathPart(activeCharLook.label, "look")}/`
          : `03_images/${sub}/${charSlug}/`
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
        ? `Character: ${selectedCharacter || "Lead"}${activeCharLook ? ` — ${activeCharLook.label}` : " (Base)"}`
        : assetCategory === "background"
        ? `Set: ${selectedLocation || "Environment"}`
        : assetCategory === "prop"
        ? `Prop: ${selectedProp || "Hero Prop"}`
        : assetCategory === "banner"
        ? audience.productName || "Film Poster"
        : activeShot
        ? cleanShotTitle(activeShot, Math.max(1, filteredShots.findIndex((s) => s.id === activeShot.id) + 1))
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

    const nextAssets = [newAsset, ...assetsRef.current]; assetsRef.current = nextAssets; onChangeAssets(nextAssets);
    if (isTauriRuntime() && activeProjectPath) {
      writeTextFile(`${activeProjectPath.replace(/\/+$/, "")}/${folderPath}${savedFileName}`, assembledPrompt).catch(() => {});
      if (imageUrl) { persistImageToProjectDisk(activeProjectPath, folderPath, savedFileName, imageUrl, ".png").then((saved) => { if (!saved) return; const patched = assetsRef.current.map((a) => (a.id === newAsset.id ? { ...a, imageFilePath: saved.filePath, mediaRelativePath: saved.relativePath, imageUrl: resolveMediaDisplayUrl(saved.filePath, saved.dataUrl) } : a)); assetsRef.current = patched; onChangeAssets(patched); }).catch(() => {}); }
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

  const genAbortRef = useRef<AbortController | null>(null); const genCancelTokenRef = useRef<number>(0);
  const handleStopGeneration = () => {
    genCancelTokenRef.current += 1; genAbortRef.current?.abort(); genAbortRef.current = null;
    setApiState("idle");
    if (activeProvider && isDrawThingsProvider(activeProvider)) {
      setApiMessage(bn ? "বাতিল করা হয়েছে — Draw Things সার্ভারে Stop পাঠানো হচ্ছে..." : "Cancelled locally — sending Stop to Draw Things...");
      void interruptDrawThings(activeProvider).then((ok) => setApiMessage(ok ? (bn ? "Draw Things-এ Stop কমান্ড পাঠানো হয়েছে।" : "Stop command sent to Draw Things.") : (bn ? "UI রেজাল্ট বাতিল হয়েছে, তবে Draw Things HTTP API (7860) রিমোট Stop সাপোর্ট করে না — অনুগ্রহ করে Draw Things অ্যাপের ভেতর Stop চাপুন।" : "Result discarded in app, but Draw Things HTTP API (7860) does not support remote Stop — press Stop inside the Draw Things app too.")));
    } else { setApiMessage(bn ? "ইমেজ জেনারেশন বাতিল করা হয়েছে।" : "Image generation cancelled."); }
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

    const myToken = ++genCancelTokenRef.current; const ctrl = new AbortController(); genAbortRef.current = ctrl;
    const t0 = startTimer(); setApiState("generating");
    setApiMessage(
      bn
        ? `${activeProvider.name} [${model || "default"}] এ ইমেজ রিকোয়েস্ট পাঠানো হয়েছে...`
        : `Sending POST ${url} · model: ${model || "default"}...`
    );

    try {
      let promptToSend = expandInlineKeywordTokens(assembledPrompt, audience);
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

      if (genCancelTokenRef.current !== myToken) return;
      const negSplit = promptToSend.match(/(?:\n|^)\s*Negative\s*:\s*([\s\S]*)$/i);
      const extractedNeg = negSplit ? negSplit[1].trim() : "";
      const cleanPositive = (negSplit ? promptToSend.slice(0, negSplit.index) : promptToSend).replace(/^\s*\[[^\]]+\]\s*\n?/, "").trim();
      const baseNeg = imgConfig.negativePrompt.trim() || (loadImageDefaults().autoApplyToStudio ? loadImageDefaults().negativePrompt.trim() : "");
      const mergedNegative = [baseNeg, extractedNeg].filter(Boolean).join(", ") || undefined;
      const finalPrompt = `${cleanPositive}${imgPositiveCues.trim() ? `, ${imgPositiveCues.trim()}` : ""}`;
      let imgUrl: string | null = null;
      if (isDrawThingsProvider(activeProvider)) {
        imgUrl = await generateWithDrawThings({
          provider: activeProvider,
          model: model || undefined,
          prompt: finalPrompt,
          negativePrompt: mergedNegative,
          size: imgConfig.size || sizeForAspectRatio(aspectRatio),
          steps: imgConfig.steps,
          cfgScale: imgConfig.cfgScale,
          seed: imgConfig.seed.trim() ? Number(imgConfig.seed.trim()) : undefined,
          genMode,
          refImageDataUrl: genMode === "img2img" ? refImageDataUrl || undefined : undefined,
          refStrength,
        });
      } else {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        ...buildAuthHeaders(activeProvider),
      };
      const res = await fetch(url, {
        method: "POST", headers, signal: ctrl.signal,
        body: JSON.stringify({
          model,
          prompt:
            genMode === "img2img" && refImageDataUrl
              ? `${finalPrompt} [Image-to-Image Reference Lock: preserve face, identity, and core composition from the attached reference image; transformation strength ${refStrength.toFixed(2)}.]`
              : finalPrompt,
          negative_prompt: mergedNegative,
          n: 1,
          size: imgConfig.size || sizeForAspectRatio(aspectRatio),
          steps: imgConfig.steps,
          cfg_scale: imgConfig.cfgScale,
          seed: imgConfig.seed.trim() ? Number(imgConfig.seed.trim()) : undefined,
          quality: imgConfig.quality,
          response_format: "b64_json",
          ...(genMode === "img2img" && refImageDataUrl
            ? {
                image: refImageDataUrl,
                init_image: refImageDataUrl,
                image_url: refImageDataUrl,
                strength: refStrength,
                reference_mode: "img2img_with_prompt",
              }
            : {}),
        }),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        throw new Error(`HTTP ${res.status} ${res.statusText}${errBody ? `: ${errBody.slice(0, 180)}` : ""}`);
      }

      const data = await res.json();
      const first = data?.data?.[0] || data?.images?.[0] || {};
      imgUrl = first?.b64_json
        ? `data:image/png;base64,${first.b64_json}`
        : typeof first?.url === "string"
        ? first.url
        : typeof first === "string"
        ? first
        : null;
      }

      if (genCancelTokenRef.current !== myToken) return;
      const ms = stopTimer(t0); if (!imgUrl) {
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
      if (genCancelTokenRef.current !== myToken || (err instanceof DOMException && err.name === "AbortError")) return;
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

      <ImageGenTopCascade badgeStyles={badgeStyles} activeProvider={activeProvider} activeShot={activeShot} apiLatencyMs={apiLatencyMs} apiMessage={apiMessage} apiState={apiState} availableModels={availableModels} bn={bn} currency={currency} elapsedSec={elapsedSec} filteredShots={filteredShots} handleGenerateImage={handleGenerateImage} handleLoadLiveModels={handleLoadLiveModels} imageProviders={imageProviders} sceneNumbers={sceneNumbers} selectedModelId={selectedModelId} selectedSceneNum={selectedSceneNum} setSelectedModelId={setSelectedModelId} setSelectedProviderId={setSelectedProviderId} setSelectedSceneNum={setSelectedSceneNum} setSelectedShotId={setSelectedShotId} />
      {/* Main Split Builder */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Controls */}
        <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4 lg:col-span-6">
          <ImageGenPickers assetCategory={assetCategory} setAssetCategory={setAssetCategory} bn={bn} characters={characters} customProps={customProps} handleAiDesignPrompt={handleAiDesignPrompt} handleExtractPropsWithLlm={handleExtractPropsWithLlm} llmLoading={llmLoading} locations={locations} newCharacterInput={newCharacterInput} newPropInput={newPropInput} selectedCharacter={selectedCharacter} selectedLocation={selectedLocation} selectedProp={selectedProp} setCustomCharacters={setCustomCharacters} setCustomProps={setCustomProps} setNewCharacterInput={setNewCharacterInput} setNewPropInput={setNewPropInput} setSelectedCharacter={setSelectedCharacter} setSelectedLocation={setSelectedLocation} setSelectedProp={setSelectedProp} />
          {assetCategory === "character_sheet" && selectedCharacter && (
            <CharacterLookVariantPanel
              bn={bn}
              characterName={selectedCharacter}
              characterCard={activeCharCard}
              selectedLookId={selectedLookId}
              onSelectLook={handleSelectLook}
              lockedBaseFaceUrl={lockedBaseFaceUrl}
              onUploadBaseFace={handleUploadBaseFace}
              onClearBaseFace={handleClearBaseFace}
              onReapplyBaseFaceToRef={handleReapplyBaseFaceToRef}
            />
          )}
          {/* Aspect Ratio */}
          <div className="grid grid-cols-4 gap-1.5">
            {(["16:9", "9:16", "1:1", "4:5"] as AspectRatio[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => { setAspectRatio(r); setImgConfig((c) => ({ ...c, size: sizeForAspectRatio(r) })); }}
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

          <ImageGenConfigPanel assets={assets} bibleCharLookOptions={bibleCharLookOptions} bn={bn} genMode={genMode} handleRefImageUpload={handleRefImageUpload} imgConfig={imgConfig} imgPositiveCues={imgPositiveCues} refImageDataUrl={refImageDataUrl} refImageLabel={refImageLabel} refStrength={refStrength} setCustomPrompt={setCustomPrompt} setGenMode={setGenMode} setImgConfig={setImgConfig} setImgPositiveCues={setImgPositiveCues} setRefImageDataUrl={setRefImageDataUrl} setRefImageLabel={setRefImageLabel} setRefStrength={setRefStrength} setAspectRatio={setAspectRatio} setShowImageConfig={setShowImageConfig} showImageConfig={showImageConfig} />
          <PromptLearningTemplatesPanel bn={bn} onApplyTemplate={(tpl) => { setCustomPrompt(tpl.positive); setImgConfig((c) => ({ ...c, negativePrompt: tpl.negative, size: tpl.size, cfgScale: tpl.cfgScale, steps: tpl.steps })); if (tpl.size === "1280x720" || tpl.size === "1216x704") setAspectRatio("16:9"); else if (tpl.size === "720x1280") setAspectRatio("9:16"); else if (tpl.size === "832x1216" || tpl.size === "896x1120") setAspectRatio("4:5"); else setAspectRatio("1:1"); setApiMessage(bn ? "টেমপ্লেট সেট হয়েছে (Positive ও Negative আলাদাভাবে)।" : "Template applied (Positive & Negative set separately)."); }} />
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
              {apiState === "generating" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {bn ? "লাইভ ইমেজ জেনারেট করুন" : "Generate Live Image"}
            </button>
            {apiState === "generating" && (
              <button type="button" onClick={handleStopGeneration} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/60 bg-rose-600/20 px-3 py-2 text-xs font-bold text-rose-200 hover:bg-rose-600/35">
                <Square className="h-3.5 w-3.5 fill-current" />
                {bn ? "বন্ধ করুন" : "Stop"}
              </button>
            )}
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

        <ImageGenPreviewPane assetCategory={assetCategory} activeProvider={activeProvider} activeShot={activeShot} aspectRatio={aspectRatio} assembledPrompt={assembledPrompt} audience={audience} bn={bn} copiedId={copiedId} previewImageUrl={previewImageUrl} selectedCharacter={selectedCharacter} selectedLocation={selectedLocation} selectedModelId={selectedModelId} selectedProp={selectedProp} setCopiedId={setCopiedId} />
      </div>

          <ImageGenLibrarySection activeProjectPath={activeProjectPath} aspectRatio={aspectRatio} assets={assets} bn={bn} copiedId={copiedId} folderFilter={folderFilter} folderOptions={folderOptions} onChangeAssets={onChangeAssets} onLockBaseFace={handleLockBaseFaceFromAsset} setCopiedId={setCopiedId} setFolderFilter={setFolderFilter} visibleAssets={visibleAssets} />
    </div>
  );
};
