import React, { useEffect, useMemo, useRef, useState } from "react";
import { usePersistedState } from "../hooks/usePersistedState";
import { expandInlineKeywordTokens } from "../utils/storyboard";
import { buildShotConsistencyClause } from "../utils/shotConsistency";
import {
  Clapperboard,
  Film,
  Copy,
  Check,
  Save,
  Trash2,
  Wallet,
  Upload,
  Link2,
  FolderOpen,
  RotateCcw,
  Image as ImageIcon,
  Play,
  ArrowRight,
  Sparkles,
  Mic,
  Volume2,
  Sliders,
} from "lucide-react";
import { DEFAULT_VIDEO_CONFIG, DEFAULT_VIDEO_POSITIVE_CUES, VideoGenConfig } from "../utils/promptGuidelines";
import {
  ApiProviderConfig,
  Currency,
  Language,
  AdAsset,
  AudienceProfile,
  StoryScene,
} from "../types/studio";
import { formatMoney, formatRateLabel } from "../utils/currency";
import { VIDEO_STYLE_PRESETS } from "../utils/studioPresets";
import { getCatalogForProvider } from "../utils/modelCatalog";
import { isTauriRuntime, writeTextFile } from "../utils/tauri";
import { scheduleDiskJsonWrite } from "../utils/diskSync";
import { sortProvidersFreeFirst } from "../utils/storage";

import { VideoShotJob, LipSyncEngine, SavedAudioTrackMeta, LIP_SYNC_ENGINES, AUDIO_STORAGE_KEY, VideoStudioViewProps, STORAGE_KEY, pad2, slugify } from "./video/videoStudioHelpers";
import { VideoStudioCascade } from "./video/VideoStudioCascade";
import { VideoStudioRefFrames } from "./video/VideoStudioRefFrames";
import { VideoStudioVoiceLink } from "./video/VideoStudioVoiceLink";
import { VideoStudioMotionTransferPanel } from "./video/VideoStudioMotionTransferPanel";
import { VideoStudioPromptBuilder } from "./video/VideoStudioPromptBuilder";
import { VideoStudioClipLibrary } from "./video/VideoStudioClipLibrary";

export const VideoStudioView: React.FC<VideoStudioViewProps> = ({
  scenes,
  audience,
  keyframeAssets = [],
  providers,
  language,
  currency,
  onLogSpend,
  activeProjectPath,
}) => {
  const bn = language === "bn";

  const videoProviders = useMemo(
    () =>
      sortProvidersFreeFirst(
        providers.filter((p) => p.enabled && p.category === "video")
      ),
    [providers]
  );

  // Derive unique shots from scenes
  const shotOptions = useMemo(() => {
    const map = new Map<number, number>();
    scenes.forEach((sc) => {
      const sh = sc.shotNumber || sc.sceneNumber || 1;
      map.set(sh, (map.get(sh) || 0) + 1);
    });
    const sorted = Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
    return sorted.length > 0 ? sorted : [[1, 0] as [number, number]];
  }, [scenes]);

  const [selectedShotNumber, setSelectedShotNumber] = usePersistedState<number>(
    "afas_vid_shot_num_v1",
    () => shotOptions[0]?.[0] || 1
  );

  const scenesForShot = useMemo(() => {
    const filtered = scenes.filter(
      (sc) => (sc.shotNumber || sc.sceneNumber || 1) === selectedShotNumber
    );
    return filtered.length > 0 ? filtered : scenes;
  }, [scenes, selectedShotNumber]);

  const [selectedSceneId, setSelectedSceneId] = usePersistedState<string>(
    "afas_vid_scene_id_v1",
    () => scenesForShot[0]?.id || ""
  );

  const selectedScene = useMemo(
    () =>
      scenesForShot.find((s) => s.id === selectedSceneId) ||
      scenesForShot[0] ||
      null,
    [scenesForShot, selectedSceneId]
  );

  // Keep shot/scene selection valid when scenes update
  useEffect(() => {
    if (!shotOptions.some(([sh]) => sh === selectedShotNumber)) {
      setSelectedShotNumber(shotOptions[0]?.[0] || 1);
    }
  }, [shotOptions, selectedShotNumber]);

  useEffect(() => {
    if (
      scenesForShot.length > 0 &&
      !scenesForShot.some((s) => s.id === selectedSceneId)
    ) {
      setSelectedSceneId(scenesForShot[0].id);
    }
  }, [scenesForShot, selectedSceneId]);

  // Provider -> Model cascade
  const [selectedProviderId, setSelectedProviderId] = useState<string>(
    () =>
      videoProviders.find((p) => p.tier === "free_local")?.id ||
      videoProviders[0]?.id ||
      ""
  );
  useEffect(() => {
    if (videoProviders.length === 0) {
      if (selectedProviderId !== "") setSelectedProviderId("");
    } else if (!videoProviders.some((p) => p.id === selectedProviderId)) {
      setSelectedProviderId(
        videoProviders.find((p) => p.tier === "free_local")?.id ||
          videoProviders[0].id
      );
    }
  }, [videoProviders, selectedProviderId]);

  const selectedProvider =
    videoProviders.find((p) => p.id === selectedProviderId) || videoProviders[0];

  const modelCatalog = useMemo(() => {
    if (!selectedProvider) return [];
    const cat = getCatalogForProvider(selectedProvider.id);
    if (cat && cat.length > 0) return cat;
    return [
      {
        id: selectedProvider.model,
        label: selectedProvider.model,
        costPerUnitUsd: selectedProvider.costPerUnitUsd,
        unitLabel: selectedProvider.unitLabel,
      },
    ];
  }, [selectedProvider]);

  const [selectedModelId, setSelectedModelId] = useState<string>(
    () => selectedProvider?.model || ""
  );

  useEffect(() => {
    if (
      modelCatalog.length > 0 &&
      !modelCatalog.some((m) => m.id === selectedModelId)
    ) {
      setSelectedModelId(modelCatalog[0].id);
    }
  }, [modelCatalog, selectedModelId]);

  const selectedModelMeta = useMemo(() => {
    const found = modelCatalog.find((m) => m.id === selectedModelId);
    if (found) return found;
    return {
      id: selectedProvider?.model || "default-video-model",
      label: selectedProvider?.model || "default-video-model",
      costPerUnitUsd: selectedProvider?.costPerUnitUsd || 0,
      unitLabel: selectedProvider?.unitLabel || "per 5s clip",
    };
  }, [modelCatalog, selectedModelId, selectedProvider]);

  // Video parameters
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    VIDEO_STYLE_PRESETS[0]?.id || ""
  );
  const [aspectRatio, setAspectRatio] = useState("16:9");
  const [resolution, setResolution] = useState("1080p");
  const [durationSec, setDurationSec] = useState(5);
  const [showVideoConfig, setShowVideoConfig] = useState(false);
  const [videoConfig, setVideoConfig] = useState<VideoGenConfig>(DEFAULT_VIDEO_CONFIG);
  const [videoPositiveCues, setVideoPositiveCues] = useState<string>(DEFAULT_VIDEO_POSITIVE_CUES);
  const [motionPrompt, setMotionPrompt] = useState("");
  const [externalNote, setExternalNote] = useState("");
  const [motionTransferBlock, setMotionTransferBlock] = useState("");
  const [showAllLibraryRefs, setShowAllLibraryRefs] = useState(false);

  // Reference & Continuity state
  const [useLastFrameContinuity, setUseLastFrameContinuity] = useState(true);
  const [selectedRefAssetId, setSelectedRefAssetId] = useState<string>("");
  const [customStartFrameUrl, setCustomStartFrameUrl] = useState<string>("");
  const [customStartFrameLabel, setCustomStartFrameLabel] = useState<string>("");
  const [chainedFromClipId, setChainedFromClipId] = useState<string>("");

  // Voice Audio Linking & Lip-Sync state (v1.0.47)
  const [savedAudioTracks, setSavedAudioTracks] = useState<SavedAudioTrackMeta[]>(() => {
    try {
      const raw = localStorage.getItem(AUDIO_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [selectedAudioTrackId, setSelectedAudioTrackId] = useState<string>("");
  const [customAudioUrl, setCustomAudioUrl] = useState<string>("");
  const [customAudioLabel, setCustomAudioLabel] = useState<string>("");
  const [customAudioDurationSec, setCustomAudioDurationSec] = useState<number>(0);
  const [showAllAudioTracks, setShowAllAudioTracks] = useState<boolean>(false);
  const [lipSyncEnabled, setLipSyncEnabled] = useState<boolean>(false);
  const [lipSyncEngine, setLipSyncEngine] = useState<LipSyncEngine>("wav2lip_local");

  // Clips library (persisted in localStorage)
  const [clips, setClips] = useState<VideoShotJob[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore storage errors
    }
    return [];
  });

  useEffect(() => {
    try {
      const serializable = clips.map((c) => ({
        ...c,
        videoUrl: c.videoUrl && c.videoUrl.startsWith("blob:") ? undefined : c.videoUrl,
        linkedAudioUrl:
          c.linkedAudioUrl && c.linkedAudioUrl.startsWith("blob:")
            ? undefined
            : c.linkedAudioUrl,
      }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
      scheduleDiskJsonWrite(activeProjectPath, "05_video_clips/video_clips.json", serializable);
    } catch {
      // ignore quota errors
    }
  }, [clips, activeProjectPath]);

  const [activeFolderFilter, setActiveFolderFilter] = usePersistedState<string>("afas_vid_folder_filter_v1", "ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  const startUploadRef = useRef<HTMLInputElement | null>(null);
  const clipVideoInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const clipEndFrameInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const audioUploadRef = useRef<HTMLInputElement | null>(null);
  const clipAudioInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Refresh saved audio tracks when switching shot/scene
  useEffect(() => {
    try {
      const raw = localStorage.getItem(AUDIO_STORAGE_KEY);
      if (raw) setSavedAudioTracks(JSON.parse(raw));
    } catch {
      // ignore
    }
  }, [selectedShotNumber, selectedSceneId]);

  const flashToast = (msg: string) => {
    setStatusToast(msg);
    setTimeout(() => setStatusToast((prev) => (prev === msg ? null : prev)), 3200);
  };

  // Matching reference images from Image Generation Studio
  const currentSceneNumber = selectedScene?.sceneNumber || selectedShotNumber;
  const matchingSceneAssets = useMemo(() => {
    return keyframeAssets.filter((a) => {
      const aShot = a.shotNumber || a.sceneNumber;
      const aScene = a.sceneNumber || a.shotNumber;
      return aShot === selectedShotNumber || aScene === currentSceneNumber;
    });
  }, [keyframeAssets, selectedShotNumber, currentSceneNumber]);

  const displayedRefAssets = showAllLibraryRefs
    ? keyframeAssets
    : matchingSceneAssets.length > 0
      ? matchingSceneAssets
      : keyframeAssets;

  const selectedRefAsset = useMemo(
    () => keyframeAssets.find((a) => a.id === selectedRefAssetId) || null,
    [keyframeAssets, selectedRefAssetId]
  );

  // Auto-populate motion prompt when scene changes if empty
  useEffect(() => {
    if (!selectedScene) return;
    setMotionPrompt(
      `${selectedScene.visualPrompt || selectedScene.title}${
        selectedScene.cameraMove ? `. Camera: ${selectedScene.cameraMove}` : ""
      }`
    );
    if (selectedScene.durationSec) {
      setDurationSec(Math.min(15, Math.max(3, selectedScene.durationSec)));
    }
    // Auto-select first matching reference image if continuity isn't overriding
    if (!chainedFromClipId && !customStartFrameUrl) {
      const firstMatch = matchingSceneAssets[0];
      setSelectedRefAssetId(firstMatch?.id || "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedScene?.id]);

  // Active preset object
  const activePreset = useMemo(
    () => VIDEO_STYLE_PRESETS.find((p) => p.id === selectedPresetId) || null,
    [selectedPresetId]
  );

  const handleApplyPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    const p = VIDEO_STYLE_PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    setAspectRatio(p.aspectRatio);
    setResolution(p.resolution);
    setDurationSec(p.durationSec);
  };

  // Matching voice audio tracks from Audio Studio
  const matchingAudioTracks = useMemo(() => {
    return savedAudioTracks.filter((a) => {
      if (a.kind !== "voice") return false;
      return a.shotNumber === selectedShotNumber || a.sceneNumber === currentSceneNumber;
    });
  }, [savedAudioTracks, selectedShotNumber, currentSceneNumber]);

  const displayedAudioTracks = showAllAudioTracks
    ? savedAudioTracks
    : matchingAudioTracks.length > 0
      ? matchingAudioTracks
      : savedAudioTracks.filter((a) => a.kind === "voice");

  const resolvedLinkedAudio = useMemo(() => {
    if (customAudioUrl || customAudioLabel) {
      return {
        id: "",
        label: customAudioLabel || "Uploaded Voice Audio",
        url: customAudioUrl,
        path: customAudioLabel || "",
        durationSec: customAudioDurationSec || 0,
        source: "upload" as const,
      };
    }
    const found = savedAudioTracks.find((a) => a.id === selectedAudioTrackId);
    if (found) {
      return {
        id: found.id,
        label: `${found.title} [${found.lang.toUpperCase()} · ${found.durationSec}s]`,
        url: found.audioUrl || "",
        path: `${found.folderPath}/${found.savedFileName}`,
        durationSec: found.durationSec,
        source: "studio" as const,
      };
    }
    return null;
  }, [customAudioUrl, customAudioLabel, customAudioDurationSec, savedAudioTracks, selectedAudioTrackId]);

  // Active Start Frame resolved (priority: continuity chain > custom upload > selected library ref)
  const resolvedStartFrame = useMemo(() => {
    if (customStartFrameUrl) {
      return {
        url: customStartFrameUrl,
        label: customStartFrameLabel || (chainedFromClipId ? "Chained End Frame" : "Uploaded Start Frame"),
        source: chainedFromClipId ? "continuity" : "upload",
      };
    }
    if (selectedRefAsset) {
      return {
        url: selectedRefAsset.imageUrl || "",
        label: `${selectedRefAsset.assetCategory ? selectedRefAsset.assetCategory.replace("_", " ").toUpperCase() : "REF"} · ${selectedRefAsset.headline}`,
        source: "asset",
      };
    }
    return null;
  }, [customStartFrameUrl, customStartFrameLabel, chainedFromClipId, selectedRefAsset]);

  // Live cost estimation based on selected model
  const estimateShotCost = (durSec: number): number => {
    if (!selectedProvider || selectedProvider.tier === "free_local") return 0;
    const baseCost =
      typeof selectedModelMeta.costPerUnitUsd === "number"
        ? selectedModelMeta.costPerUnitUsd
        : selectedProvider.costPerUnitUsd;
    const unit = (selectedModelMeta.unitLabel || selectedProvider.unitLabel || "").toLowerCase();
    if (unit.includes("second") && !unit.includes("5s") && !unit.includes("6s")) {
      return baseCost * durSec;
    }
    if (unit.includes("5s")) return baseCost * (durSec / 5);
    if (unit.includes("6s")) return baseCost * (durSec / 6);
    return baseCost;
  };

  const currentEstimatedCostUsd = estimateShotCost(durationSec);
  const totalSavedQueueUsd = clips.reduce((s, x) => s + (x.estimatedCostUsd || 0), 0);

  // Assemble final prompt cleanly (never mutating user's motionPrompt)
  const assembledPrompt = useMemo(() => {
    const parts: string[] = [];
    parts.push(
      `[SCENE ${selectedShotNumber} · SHOT ${currentSceneNumber} | ${aspectRatio} | ${resolution} | ${durationSec}s]`
    );
    if (activePreset) {
      parts.push(`Style & Camera (${activePreset.label}): ${activePreset.promptSnippet}.`);
    }
    if (motionPrompt.trim()) {
      parts.push(`Action & Motion: ${motionPrompt.trim()}.`);
    }
    const consistencyClause = buildShotConsistencyClause(selectedScene, audience);
    if (consistencyClause) {
      parts.push(`Consistency (Cast, Location & Props): ${consistencyClause}.`);
    }
    if (selectedScene?.dialogues && selectedScene.dialogues.length > 0) {
      const dlgSummary = selectedScene.dialogues
        .slice(0, 3)
        .map((d) => `${d.speaker}: "${d.text}"`)
        .join(" | ");
      parts.push(`Dialogue Context: ${dlgSummary}.`);
    }
    if (resolvedStartFrame) {
      if (resolvedStartFrame.source === "continuity") {
        parts.push(
          `Continuity Start Frame: Seamlessly continue motion, lighting, wardrobe, and color grade from ${resolvedStartFrame.label}.`
        );
      } else {
        parts.push(`Reference Image Anchor: Match subject, setting, and palette from "${resolvedStartFrame.label}".`);
      }
    } else if (useLastFrameContinuity && clips.length > 0) {
      const latest = clips[0];
      parts.push(
        `Continuity Hook: Chain cleanly from Scene ${latest.shotNumber} Shot ${latest.sceneNumber} Clip ${latest.clipNumber} end frame.`
      );
    }
    if (resolvedLinkedAudio) {
      parts.push(
        `Linked Voice Audio: "${resolvedLinkedAudio.label}"${
          resolvedLinkedAudio.path ? ` (${resolvedLinkedAudio.path})` : ""
        }.`
      );
    }
    if (lipSyncEnabled && lipSyncEngine !== "none") {
      const eng = LIP_SYNC_ENGINES.find((e) => e.id === lipSyncEngine);
      parts.push(
        `Lip-Sync: ENABLED (${eng?.label || lipSyncEngine}) — synchronize character mouth movement, micro-expressions, and head rhythm precisely to the linked voice audio track.`
      );
    }
    if (motionTransferBlock.trim()) {
      parts.push(motionTransferBlock.trim() + ".");
    }
    if (externalNote.trim()) {
      parts.push(`Notes: ${externalNote.trim()}.`);
    }
    parts.push(
      `Engine: ${selectedProvider?.name.split(" (")[0] || "AI Video"} · ${selectedModelMeta.id}.`
    );
    return expandInlineKeywordTokens(parts.join(" "), audience, selectedScene?.attachedKeywords);
  }, [
    audience,
    selectedShotNumber,
    currentSceneNumber,
    aspectRatio,
    resolution,
    durationSec,
    activePreset,
    motionPrompt,
    selectedScene,
    resolvedStartFrame,
    useLastFrameContinuity,
    clips,
    resolvedLinkedAudio,
    lipSyncEnabled,
    lipSyncEngine,
    externalNote,
    motionTransferBlock,
    selectedProvider,
    selectedModelMeta,
  ]);

  const computeNextClipMeta = () => {
    const folderPath = `05_video_clips/raw_clips/scene_${pad2(selectedShotNumber)}/shot_${pad2(currentSceneNumber)}`;
    const existingCount = clips.filter(
      (c) =>
        c.shotNumber === selectedShotNumber &&
        c.sceneNumber === currentSceneNumber
    ).length;
    const clipNumber = existingCount + 1;
    const provSlug = slugify(selectedProvider?.id || "video");
    const savedFileName = `clip_${pad2(clipNumber)}_${provSlug}.prompt.txt`;
    return { folderPath, clipNumber, savedFileName };
  };

  const writePromptToDiskIfTauri = async (clip: VideoShotJob) => {
    if (!isTauriRuntime() || !activeProjectPath) return false;
    try {
      const fullPath = `${activeProjectPath.replace(/\/+$/, "")}/${clip.folderPath}/${clip.savedFileName}`;
      const content = [
        `# AI Film Studio Pro — Video Clip Prompt`,
        `Shot: ${clip.shotNumber} | Scene: ${clip.sceneNumber} | Clip: ${clip.clipNumber}`,
        `Folder: ${clip.folderPath}`,
        `Provider: ${clip.providerName}`,
        `Model: ${clip.model}`,
        `Format: ${clip.aspectRatio} | ${clip.resolution} | ${clip.durationSec}s`,
        `Est. Cost USD: $${clip.estimatedCostUsd.toFixed(4)}`,
        `Start Frame: ${clip.startFrameLabel || "None"}`,
        `Chained From: ${clip.chainedFromClipId || "None"}`,
        `Linked Voice Audio: ${clip.linkedAudioLabel || "None"}`,
        `Linked Audio Path: ${clip.linkedAudioPath || "None"}`,
        `Lip-Sync: ${clip.lipSyncEnabled && clip.lipSyncEngine && clip.lipSyncEngine !== "none" ? clip.lipSyncEngine : "OFF"}`,
        `Status: ${clip.status}`,
        `Created: ${clip.createdAt}`,
        ``,
        `## Assembled Prompt`,
        clip.prompt,
        ``,
      ].join("\n");
      await writeTextFile(fullPath, content);
      return true;
    } catch {
      return false;
    }
  };

  const handleSaveOrQueue = async (mode: "queue" | "prompt_only") => {
    if (!selectedProvider || !assembledPrompt.trim()) return;
    const { folderPath, clipNumber, savedFileName } = computeNextClipMeta();
    const cost = mode === "queue" ? currentEstimatedCostUsd : 0;

    const newClip: VideoShotJob = {
      id: `vid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      shotNumber: selectedShotNumber,
      sceneNumber: currentSceneNumber,
      clipNumber,
      sceneLabel: selectedScene
        ? `Scene ${selectedShotNumber} · Shot ${currentSceneNumber}: ${selectedScene.title}`
        : `Scene ${selectedShotNumber} · Shot ${currentSceneNumber}`,
      folderPath,
      savedFileName,
      prompt: assembledPrompt,
      motionPrompt: motionPrompt.trim(),
      presetId: selectedPresetId,
      presetLabel: activePreset ? (bn ? activePreset.bnLabel : activePreset.label) : "Custom",
      aspectRatio,
      resolution,
      durationSec,
      providerId: selectedProvider.id,
      providerName: selectedProvider.name,
      model: selectedModelMeta.id,
      estimatedCostUsd: cost,
      status: mode === "queue" ? "queued" : "prompt_saved",
      startFrameUrl: resolvedStartFrame?.url || undefined,
      startFrameLabel: resolvedStartFrame?.label || undefined,
      chainedFromClipId: chainedFromClipId || undefined,
      externalNote: externalNote.trim() || undefined,
      linkedAudioId: resolvedLinkedAudio?.id || undefined,
      linkedAudioLabel: resolvedLinkedAudio?.label || undefined,
      linkedAudioUrl:
        resolvedLinkedAudio?.url && !resolvedLinkedAudio.url.startsWith("blob:")
          ? resolvedLinkedAudio.url
          : undefined,
      linkedAudioPath: resolvedLinkedAudio?.path || undefined,
      linkedAudioDurationSec: resolvedLinkedAudio?.durationSec || undefined,
      lipSyncEnabled: lipSyncEnabled && lipSyncEngine !== "none",
      lipSyncEngine: lipSyncEnabled ? lipSyncEngine : "none",
      createdAt: new Date().toISOString(),
    };

    setClips((prev) => [newClip, ...prev]);

    if (mode === "queue" && cost > 0) {
      onLogSpend(
        selectedProvider.id,
        `Video Clip: ${newClip.sceneLabel} (${durationSec}s ${resolution}) [${selectedModelMeta.id}]`,
        1
      );
    }

    const savedDisk = await writePromptToDiskIfTauri(newClip);

    // Auto-continuity: chain next generation from this clip's end frame (or start frame fallback)
    if (useLastFrameContinuity) {
      const nextAnchorUrl = newClip.endFrameUrl || newClip.startFrameUrl || "";
      setChainedFromClipId(newClip.id);
      if (nextAnchorUrl) {
        setCustomStartFrameUrl(nextAnchorUrl);
        setCustomStartFrameLabel(
          `Clip ${newClip.clipNumber} End Frame (Scene ${newClip.shotNumber} · Shot ${newClip.sceneNumber})`
        );
      } else {
        setCustomStartFrameUrl("");
        setCustomStartFrameLabel(
          `Clip ${newClip.clipNumber} End Frame (Scene ${newClip.shotNumber} · Shot ${newClip.sceneNumber})`
        );
      }
    }

    flashToast(
      savedDisk
        ? bn
          ? `সেভ হয়েছে: ${folderPath}/${savedFileName}`
          : `Saved to disk: ${folderPath}/${savedFileName}`
        : mode === "queue"
          ? bn
            ? `ভিডিও ক্লিপ কিউ ও প্রম্পট সেভ হয়েছে (কন্টিনিউটি চালু)`
            : `Video clip queued & prompt saved (continuity ready)`
          : bn
            ? `ভিডিও প্রম্পট লাইব্রেরিতে সেভ হয়েছে`
            : `Video prompt saved to library`
    );
  };

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((p) => (p === id ? null : p)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleStartImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCustomStartFrameUrl(reader.result);
        setCustomStartFrameLabel(file.name);
        setSelectedRefAssetId("");
        setChainedFromClipId("");
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleVoiceAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setCustomAudioUrl(objectUrl);
    setCustomAudioLabel(file.name);
    setSelectedAudioTrackId("");
    // Probe duration in browser to offer quick sync
    const tmp = document.createElement("audio");
    tmp.src = objectUrl;
    tmp.onloadedmetadata = () => {
      if (Number.isFinite(tmp.duration) && tmp.duration > 0) {
        const rounded = Math.round(tmp.duration);
        setCustomAudioDurationSec(rounded);
        setDurationSec(Math.min(15, Math.max(3, rounded)));
      }
    };
    flashToast(
      bn ? `ভয়েস অডিও যুক্ত হয়েছে: ${file.name}` : `Voice audio linked: ${file.name}`
    );
    e.target.value = "";
  };

  const handleAttachAudioToClip = (clipId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setClips((prev) =>
      prev.map((c) =>
        c.id === clipId
          ? {
              ...c,
              linkedAudioUrl: objectUrl,
              linkedAudioLabel: file.name,
              linkedAudioPath: file.name,
            }
          : c
      )
    );
    flashToast(
      bn ? `ক্লিপে অডিও যুক্ত হয়েছে: ${file.name}` : `Audio attached to clip: ${file.name}`
    );
    e.target.value = "";
  };

  const handleAttachVideoToClip = (clipId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setClips((prev) =>
      prev.map((c) =>
        c.id === clipId
          ? {
              ...c,
              videoUrl: objectUrl,
              videoFileName: file.name,
              status: "video_attached",
            }
          : c
      )
    );
    flashToast(
      bn
        ? `বাইরের ভিডিও যুক্ত হয়েছে: ${file.name}`
        : `Attached external video: ${file.name}`
    );
    e.target.value = "";
  };

  const handleAttachEndFrameToClip = (clipId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      const dataUrl = reader.result;
      setClips((prev) =>
        prev.map((c) =>
          c.id === clipId
            ? { ...c, endFrameUrl: dataUrl, endFrameLabel: file.name }
            : c
        )
      );
      if (useLastFrameContinuity) {
        const target = clips.find((c) => c.id === clipId);
        setCustomStartFrameUrl(dataUrl);
        setCustomStartFrameLabel(
          target
            ? `Clip ${target.clipNumber} End Frame (${file.name})`
            : `End Frame (${file.name})`
        );
        setSelectedRefAssetId("");
        setChainedFromClipId(clipId);
      }
      flashToast(
        bn
          ? `এন্ড ফ্রেম যুক্ত হয়েছে এবং পরের জেনারেশনের জন্য অটো-সিলেক্ট করা হয়েছে`
          : `End frame attached & auto-selected for next generation`
      );
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleUseEndFrameAsNextStart = (clip: VideoShotJob) => {
    const url = clip.endFrameUrl || clip.startFrameUrl;
    if (!url) return;
    setCustomStartFrameUrl(url);
    setCustomStartFrameLabel(
      `Clip ${clip.clipNumber} ${clip.endFrameUrl ? "End Frame" : "Ref Frame"} (Shot ${clip.shotNumber} · Sc ${clip.sceneNumber})`
    );
    setSelectedRefAssetId("");
    setChainedFromClipId(clip.id);
    flashToast(
      bn
        ? `Clip ${clip.clipNumber}-এর ফ্রেম পরের জেনারেশনের Start Frame হিসেবে সেট হয়েছে`
        : `Clip ${clip.clipNumber} frame set as next Start Frame`
    );
  };

  const handleReusePrompt = (clip: VideoShotJob) => {
    setSelectedShotNumber(clip.shotNumber);
    const matchingScene = scenes.find(
      (s) =>
        (s.shotNumber || s.sceneNumber) === clip.shotNumber &&
        s.sceneNumber === clip.sceneNumber
    );
    if (matchingScene) setSelectedSceneId(matchingScene.id);
    setSelectedProviderId(clip.providerId);
    setSelectedModelId(clip.model);
    if (clip.presetId) setSelectedPresetId(clip.presetId);
    setAspectRatio(clip.aspectRatio);
    setResolution(clip.resolution);
    setDurationSec(clip.durationSec);
    setMotionPrompt(clip.motionPrompt || clip.prompt);
    setExternalNote(clip.externalNote || "");
    flashToast(
      bn ? `প্রম্পট ও সেটিংস আবার লোড করা হয়েছে` : `Prompt & settings loaded for reuse`
    );
  };

  // Folder filter pills
  const uniqueFolders = useMemo(() => {
    const set = new Set<string>();
    clips.forEach((c) => set.add(c.folderPath));
    return Array.from(set).sort();
  }, [clips]);

  const filteredClips =
    activeFolderFilter === "ALL"
      ? clips
      : clips.filter((c) => c.folderPath === activeFolderFilter);

  const nextMeta = computeNextClipMeta();

  return (
    <div className="space-y-5">
      {/* Header (no extra Import All Story Scenes button) */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-100 sm:text-2xl">
            {bn
              ? "এআই ভিডিও জেনারেশন স্টুডিও (সিনেমা শটস)"
              : "AI Video Generation Studio (Cinema Shots)"}
          </h2>
          <p className="mt-1 max-w-3xl text-xs text-slate-400 sm:text-sm">
            {bn
              ? "সিন → শট → রেফারেন্স ইমেজ → প্রোভাইডার → মডেল সিলেক্ট করুন, অটো এন্ড-ফ্রেম কন্টিনিউটিসহ প্রম্পট সেভ/কপি করে ভিডিও তৈরি করুন।"
              : "Select Scene → Shot → Reference Image → Provider → Model with auto end-frame continuity, prompt saving, and external video import."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="rounded-xl border border-slate-700/70 bg-slate-900/75 px-3 py-1.5 text-[11px] text-slate-300">
            <span className="text-slate-400">{bn ? "মোট কিউ খরচ:" : "Total Queue Est.:"}</span>{" "}
            <span className="font-mono font-bold text-amber-300">
              {formatMoney(totalSavedQueueUsd, currency, 3)}
            </span>
          </div>
          {statusToast && (
            <div className="rounded-xl border border-teal-500/40 bg-teal-500/15 px-3 py-1.5 text-[11px] font-semibold text-teal-200">
              {statusToast}
            </div>
          )}
        </div>
      </div>

      <VideoStudioCascade currency={currency} bn={bn} durationSec={durationSec} modelCatalog={modelCatalog} scenesForShot={scenesForShot} selectedModelMeta={selectedModelMeta} selectedProvider={selectedProvider} selectedProviderId={selectedProviderId} selectedScene={selectedScene} selectedShotNumber={selectedShotNumber} setChainedFromClipId={setChainedFromClipId} setSelectedModelId={setSelectedModelId} setSelectedProviderId={setSelectedProviderId} setSelectedSceneId={setSelectedSceneId} setSelectedShotNumber={setSelectedShotNumber} shotOptions={shotOptions} videoProviders={videoProviders} />
      <VideoStudioRefFrames keyframeAssets={keyframeAssets} aspectRatio={aspectRatio} bn={bn} chainedFromClipId={chainedFromClipId} customStartFrameLabel={customStartFrameLabel} customStartFrameUrl={customStartFrameUrl} displayedRefAssets={displayedRefAssets} handleStartImageUpload={handleStartImageUpload} matchingSceneAssets={matchingSceneAssets} resolvedStartFrame={resolvedStartFrame} selectedRefAssetId={selectedRefAssetId} setChainedFromClipId={setChainedFromClipId} setCustomStartFrameLabel={setCustomStartFrameLabel} setCustomStartFrameUrl={setCustomStartFrameUrl} setSelectedRefAssetId={setSelectedRefAssetId} setShowAllLibraryRefs={setShowAllLibraryRefs} setUseLastFrameContinuity={setUseLastFrameContinuity} showAllLibraryRefs={showAllLibraryRefs} startUploadRef={startUploadRef} useLastFrameContinuity={useLastFrameContinuity} />
      <VideoStudioVoiceLink audioUploadRef={audioUploadRef} bn={bn} displayedAudioTracks={displayedAudioTracks} durationSec={durationSec} handleVoiceAudioUpload={handleVoiceAudioUpload} lipSyncEnabled={lipSyncEnabled} lipSyncEngine={lipSyncEngine} matchingAudioTracks={matchingAudioTracks} resolvedLinkedAudio={resolvedLinkedAudio} savedAudioTracks={savedAudioTracks} selectedAudioTrackId={selectedAudioTrackId} setCustomAudioDurationSec={setCustomAudioDurationSec} setCustomAudioLabel={setCustomAudioLabel} setCustomAudioUrl={setCustomAudioUrl} setDurationSec={setDurationSec} setLipSyncEnabled={setLipSyncEnabled} setLipSyncEngine={setLipSyncEngine} setSelectedAudioTrackId={setSelectedAudioTrackId} setShowAllAudioTracks={setShowAllAudioTracks} showAllAudioTracks={showAllAudioTracks} />
      <VideoStudioMotionTransferPanel
        language={language}
        audience={audience}
        activeProjectPath={activeProjectPath || undefined}
        onChangeMotionBlock={setMotionTransferBlock}
        onApplyToMotionPrompt={(txt) =>
          setMotionPrompt((prev) => (prev.trim() ? `${prev.trim()} ${txt}` : txt))
        }
      />
      <VideoStudioPromptBuilder currency={currency} activePreset={activePreset} aspectRatio={aspectRatio} assembledPrompt={assembledPrompt} bn={bn} copiedId={copiedId} currentEstimatedCostUsd={currentEstimatedCostUsd} durationSec={durationSec} externalNote={externalNote} handleApplyPreset={handleApplyPreset} handleCopy={handleCopy} handleSaveOrQueue={handleSaveOrQueue} motionPrompt={motionPrompt} nextMeta={nextMeta} resolution={resolution} selectedModelMeta={selectedModelMeta} selectedPresetId={selectedPresetId} selectedProvider={selectedProvider} setAspectRatio={setAspectRatio} setDurationSec={setDurationSec} setExternalNote={setExternalNote} setMotionPrompt={setMotionPrompt} setResolution={setResolution} setShowVideoConfig={setShowVideoConfig} setVideoConfig={setVideoConfig} setVideoPositiveCues={setVideoPositiveCues} showVideoConfig={showVideoConfig} videoConfig={videoConfig} videoPositiveCues={videoPositiveCues} />
      <VideoStudioClipLibrary currency={currency} activeFolderFilter={activeFolderFilter} aspectRatio={aspectRatio} bn={bn} clipAudioInputRefs={clipAudioInputRefs} clipEndFrameInputRefs={clipEndFrameInputRefs} clipVideoInputRefs={clipVideoInputRefs} clips={clips} copiedId={copiedId} durationSec={durationSec} filteredClips={filteredClips} handleAttachAudioToClip={handleAttachAudioToClip} handleAttachEndFrameToClip={handleAttachEndFrameToClip} handleAttachVideoToClip={handleAttachVideoToClip} handleCopy={handleCopy} handleReusePrompt={handleReusePrompt} handleUseEndFrameAsNextStart={handleUseEndFrameAsNextStart} lipSyncEnabled={lipSyncEnabled} lipSyncEngine={lipSyncEngine} resolution={resolution} setActiveFolderFilter={setActiveFolderFilter} setClips={setClips} uniqueFolders={uniqueFolders} />
    </div>
  );
};
