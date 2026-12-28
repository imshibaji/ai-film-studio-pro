import React, { useEffect, useMemo, useRef, useState } from "react";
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
import { DEFAULT_VIDEO_CONFIG, VideoGenConfig } from "../utils/promptGuidelines";
import {
  ApiProviderConfig,
  Currency,
  Language,
  AdAsset,
  StoryScene,
} from "../types/studio";
import { formatMoney, formatRateLabel } from "../utils/currency";
import { VIDEO_STYLE_PRESETS } from "../utils/studioPresets";
import { getCatalogForProvider } from "../utils/modelCatalog";
import { isTauriRuntime, writeTextFile } from "../utils/tauri";
import { scheduleDiskJsonWrite } from "../utils/diskSync";
import { sortProvidersFreeFirst } from "../utils/storage";

export interface VideoShotJob {
  id: string;
  shotNumber: number;
  sceneNumber: number;
  clipNumber: number;
  sceneLabel: string;
  folderPath: string;
  savedFileName: string;
  prompt: string;
  motionPrompt: string;
  presetId: string;
  presetLabel: string;
  aspectRatio: string;
  resolution: string;
  durationSec: number;
  providerId: string;
  providerName: string;
  model: string;
  estimatedCostUsd: number;
  status: "queued" | "prompt_saved" | "video_attached";
  startFrameUrl?: string;
  startFrameLabel?: string;
  endFrameUrl?: string;
  endFrameLabel?: string;
  chainedFromClipId?: string;
  videoUrl?: string;
  videoFileName?: string;
  externalNote?: string;
  linkedAudioId?: string;
  linkedAudioLabel?: string;
  linkedAudioUrl?: string;
  linkedAudioPath?: string;
  linkedAudioDurationSec?: number;
  lipSyncEnabled?: boolean;
  lipSyncEngine?: LipSyncEngine;
  createdAt: string;
}

type LipSyncEngine =
  | "none"
  | "kling_lipsync"
  | "sync_labs"
  | "runway_act_one"
  | "heygen"
  | "hedra"
  | "wav2lip_local"
  | "liveportrait_local";

interface SavedAudioTrackMeta {
  id: string;
  kind: "voice" | "music" | "sfx";
  title: string;
  lang: string;
  durationSec: number;
  shotNumber?: number;
  sceneNumber?: number;
  folderPath: string;
  savedFileName: string;
  audioUrl?: string;
}

const LIP_SYNC_ENGINES: { id: LipSyncEngine; label: string; kind: "API" | "Local" | "Off" }[] = [
  { id: "wav2lip_local", label: "Wav2Lip (Local FREE)", kind: "Local" },
  { id: "liveportrait_local", label: "LivePortrait (Local FREE)", kind: "Local" },
  { id: "none", label: "None (Voiceover / Ambient Only)", kind: "Off" },
  { id: "kling_lipsync", label: "Kling Lip-Sync (API)", kind: "API" },
  { id: "sync_labs", label: "Sync Labs lipsync-2 (API)", kind: "API" },
  { id: "runway_act_one", label: "Runway Act-One (API)", kind: "API" },
  { id: "heygen", label: "HeyGen Avatar Sync (API)", kind: "API" },
  { id: "hedra", label: "Hedra Character-3 (API)", kind: "API" },
];

const AUDIO_STORAGE_KEY = "ai_film_studio_audio_jobs_v1";

interface VideoStudioViewProps {
  scenes: StoryScene[];
  keyframeAssets?: AdAsset[];
  providers: ApiProviderConfig[];
  language: Language;
  currency: Currency;
  onLogSpend: (providerId: string, description: string, units: number) => void;
  activeProjectPath?: string | null;
}

const STORAGE_KEY = "ai_film_studio_video_clips_v1";

const pad2 = (n: number) => String(Math.max(1, n)).padStart(2, "0");

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 24) || "video";

export const VideoStudioView: React.FC<VideoStudioViewProps> = ({
  scenes,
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

  const [selectedShotNumber, setSelectedShotNumber] = useState<number>(
    () => shotOptions[0]?.[0] || 1
  );

  const scenesForShot = useMemo(() => {
    const filtered = scenes.filter(
      (sc) => (sc.shotNumber || sc.sceneNumber || 1) === selectedShotNumber
    );
    return filtered.length > 0 ? filtered : scenes;
  }, [scenes, selectedShotNumber]);

  const [selectedSceneId, setSelectedSceneId] = useState<string>(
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
  const [motionPrompt, setMotionPrompt] = useState("");
  const [externalNote, setExternalNote] = useState("");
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

  const [activeFolderFilter, setActiveFolderFilter] = useState<string>("ALL");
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
    if (externalNote.trim()) {
      parts.push(`Notes: ${externalNote.trim()}.`);
    }
    parts.push(
      `Engine: ${selectedProvider?.name.split(" (")[0] || "AI Video"} · ${selectedModelMeta.id}.`
    );
    return parts.join(" ");
  }, [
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

      {/* Step 1: Compact 1-Row Cascade — Scene → Shot → Provider → Model (with API Cost) */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3.5">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {/* 1. Scene */}
          <div>
            <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-teal-400">
              {bn ? "১. সিন সিলেক্ট" : "1. Select Scene"}
            </label>
            <select
              value={selectedShotNumber}
              onChange={(e) => {
                setSelectedShotNumber(Number(e.target.value));
                setChainedFromClipId("");
              }}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              {shotOptions.map(([sh, cnt]) => (
                <option key={sh} value={sh}>
                  {bn ? `সিন ${sh}` : `Scene ${sh}`} ({cnt} {bn ? "শট" : cnt === 1 ? "shot" : "shots"})
                </option>
              ))}
            </select>
          </div>

          {/* 2. Shot */}
          <div>
            <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-teal-400">
              {bn ? "২. শট সিলেক্ট" : "2. Select Shot"}
            </label>
            <select
              value={selectedScene?.id || ""}
              onChange={(e) => setSelectedSceneId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              {scenesForShot.length === 0 ? (
                <option value="">{bn ? "— কাস্টম শট —" : "— Custom Shot —"}</option>
              ) : (
                scenesForShot.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    Shot {sc.sceneNumber}: {sc.title} ({sc.durationSec}s)
                  </option>
                ))
              )}
            </select>
          </div>

          {/* 3. Provider */}
          <div>
            <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-teal-400">
              {bn ? "৩. প্রোভাইডার" : "3. Provider"}
            </label>
            <select
              value={selectedProviderId}
              onChange={(e) => setSelectedProviderId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              {videoProviders.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name.split(" (")[0]} {p.tier === "free_local" ? "(Local FREE)" : "(API)"}
                </option>
              ))}
            </select>
          </div>

          {/* 4. Model (with live cost) */}
          <div>
            <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wider text-teal-400">
              {bn ? "৪. মডেল (API কস্টসহ)" : "4. Model (API Cost)"}
            </label>
            <select
              value={selectedModelMeta.id}
              onChange={(e) => setSelectedModelId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              {modelCatalog.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id} —{" "}
                  {selectedProvider?.tier === "free_local"
                    ? "FREE ($0)"
                    : formatRateLabel(m.costPerUnitUsd, m.unitLabel, currency)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Step 2: Scene Reference Images + Auto End-Frame Continuity */}
      <div className="rounded-2xl border border-teal-500/25 bg-slate-900/70 p-3.5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-300">
              <ImageIcon className="h-3.5 w-3.5" />
              {bn
                ? `শট রেফারেন্স ইমেজ ও কন্টিনিউটি (${matchingSceneAssets.length} ম্যাচ)`
                : `Shot Reference Images & Continuity (${matchingSceneAssets.length} matched)`}
            </span>
            {keyframeAssets.length > matchingSceneAssets.length && (
              <button
                type="button"
                onClick={() => setShowAllLibraryRefs((v) => !v)}
                className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10.5px] font-medium text-slate-300 hover:border-teal-500/50 hover:text-teal-200"
              >
                {showAllLibraryRefs
                  ? bn
                    ? "শুধু এই শটের ইমেজ"
                    : "Show Shot Only"
                  : bn
                    ? `সব লাইব্রেরি ইমেজ (${keyframeAssets.length})`
                    : `Show All Library (${keyframeAssets.length})`}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-200">
              <input
                type="checkbox"
                checked={useLastFrameContinuity}
                onChange={(e) => setUseLastFrameContinuity(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-teal-500"
              />
              {bn
                ? "অটো এন্ড-ফ্রেম কন্টিনিউটি (পরের জেনারেশনে অটো-লিংক)"
                : "Auto End-Frame Continuity (auto-chain next clip)"}
            </label>

            <input
              ref={startUploadRef}
              type="file"
              accept="image/*"
              onChange={handleStartImageUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => startUploadRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-teal-500/60 hover:text-teal-200"
            >
              <Upload className="h-3 w-3" />
              {bn ? "বাইরের Start Image আপলোড" : "Upload Start Image"}
            </button>
          </div>
        </div>

        {/* Active Chained Continuity Banner */}
        {chainedFromClipId && (
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-200">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Link2 className="h-3.5 w-3.5" />
              {bn
                ? `কন্টিনিউটি সক্রিয়: ${customStartFrameLabel || "আগের ক্লিপের এন্ড ফ্রেম"} অটো-সিলেক্ট আছে`
                : `Continuity Active: ${customStartFrameLabel || "Previous clip end frame"} auto-selected`}
            </span>
            <button
              type="button"
              onClick={() => {
                setChainedFromClipId("");
                setCustomStartFrameUrl("");
                setCustomStartFrameLabel("");
              }}
              className="rounded px-2 py-0.5 text-[10.5px] font-semibold text-amber-100 underline hover:text-white"
            >
              {bn ? "ক্লিয়ার" : "Clear"}
            </button>
          </div>
        )}

        {/* Reference Thumbnails Strip */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedRefAssetId("");
              setCustomStartFrameUrl("");
              setCustomStartFrameLabel("");
              setChainedFromClipId("");
            }}
            className={`rounded-xl border px-3 py-2 text-[11px] font-semibold transition ${
              !resolvedStartFrame
                ? "border-teal-500 bg-teal-500/15 text-teal-200"
                : "border-slate-700 bg-slate-950 text-slate-400 hover:border-slate-500"
            }`}
          >
            {bn ? "টেক্সট-টু-ভিডিও (কোনো রেফারেন্স নেই)" : "Text-to-Video (No Ref)"}
          </button>

          {displayedRefAssets.map((asset) => {
            const isSelected = !customStartFrameUrl && selectedRefAssetId === asset.id;
            return (
              <button
                key={asset.id}
                type="button"
                onClick={() => {
                  setSelectedRefAssetId(asset.id);
                  setCustomStartFrameUrl("");
                  setCustomStartFrameLabel("");
                  setChainedFromClipId("");
                }}
                className={`flex items-center gap-2 rounded-xl border p-1.5 pr-2.5 text-left transition ${
                  isSelected
                    ? "border-teal-500 bg-teal-500/15 text-teal-100"
                    : "border-slate-700 bg-slate-950 text-slate-300 hover:border-teal-500/50"
                }`}
              >
                {asset.imageUrl ? (
                  <img
                    src={asset.imageUrl}
                    alt={asset.headline}
                    className="h-9 w-12 rounded-md object-cover"
                  />
                ) : (
                  <div className="flex h-9 w-12 items-center justify-center rounded-md bg-slate-800 text-[9px] font-mono text-slate-400">
                    {asset.aspectRatio}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="max-w-[140px] truncate text-[11px] font-semibold">
                    {asset.headline}
                  </div>
                  <div className="font-mono text-[9.5px] text-slate-400">
                    {asset.shotNumber ? `Sh${asset.shotNumber}` : ""}
                    {asset.sceneNumber ? `·Sc${asset.sceneNumber}` : ""}{" "}
                    {asset.assetCategory ? asset.assetCategory.replace("_", " ") : "keyframe"}
                  </div>
                </div>
              </button>
            );
          })}

          {customStartFrameUrl && !chainedFromClipId && (
            <div className="flex items-center gap-2 rounded-xl border border-teal-500 bg-teal-500/15 p-1.5 pr-2.5 text-teal-100">
              <img
                src={customStartFrameUrl}
                alt={customStartFrameLabel}
                className="h-9 w-12 rounded-md object-cover"
              />
              <div className="min-w-0">
                <div className="max-w-[130px] truncate text-[11px] font-semibold">
                  {customStartFrameLabel}
                </div>
                <div className="text-[9.5px] text-teal-300">
                  {bn ? "আপলোডকৃত ফ্রেম" : "Uploaded Start"}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Step 2.5: Voice Audio Linking & Lip-Sync (v1.0.47) */}
      <div className="rounded-2xl border border-indigo-500/25 bg-slate-900/70 p-3.5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-300">
              <Mic className="h-3.5 w-3.5" />
              {bn
                ? `ভয়েস অডিও লিঙ্কিং ও লিপ-সিঙ্ক (${matchingAudioTracks.length} ম্যাচ)`
                : `Voice Audio Linking & Lip-Sync (${matchingAudioTracks.length} matched)`}
            </span>
            {savedAudioTracks.length > matchingAudioTracks.length && (
              <button
                type="button"
                onClick={() => setShowAllAudioTracks((v) => !v)}
                className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10.5px] font-medium text-slate-300 hover:border-indigo-500/50 hover:text-indigo-200"
              >
                {showAllAudioTracks
                  ? bn
                    ? "শুধু এই শটের অডিও"
                    : "Show Shot Only"
                  : bn
                    ? `সব Audio Studio ট্র্যাক (${savedAudioTracks.length})`
                    : `Show All Audio (${savedAudioTracks.length})`}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-200">
              <input
                type="checkbox"
                checked={lipSyncEnabled}
                onChange={(e) => setLipSyncEnabled(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-indigo-500"
              />
              {bn ? "লিপ-সিঙ্ক (Lip-Sync) চালু" : "Enable Lip-Sync"}
            </label>

            <input
              ref={audioUploadRef}
              type="file"
              accept="audio/*"
              onChange={handleVoiceAudioUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => audioUploadRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-indigo-500/60 hover:text-indigo-200"
            >
              <Upload className="h-3 w-3" />
              {bn ? "বাইরের Voice Audio আপলোড" : "Upload Voice Audio"}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
          {/* Audio Studio Voice Picker */}
          <div className="md:col-span-6">
            <label className="mb-1 block text-[10.5px] font-medium text-slate-400">
              {bn
                ? "Audio Studio থেকে ভয়েস ট্র্যাক লিঙ্ক করুন"
                : "Link Voice Track from Audio Studio"}
            </label>
            <select
              value={selectedAudioTrackId}
              onChange={(e) => {
                const tid = e.target.value;
                setSelectedAudioTrackId(tid);
                setCustomAudioUrl("");
                setCustomAudioLabel("");
                setCustomAudioDurationSec(0);
                const found = savedAudioTracks.find((a) => a.id === tid);
                if (found?.durationSec) {
                  setDurationSec(Math.min(15, Math.max(3, Math.round(found.durationSec))));
                }
              }}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">
                {bn ? "— কোনো অডিও লিঙ্ক নেই (সাইলেন্ট/অ্যাম্বিয়েন্ট) —" : "— No Linked Audio (Silent / Ambient) —"}
              </option>
              {displayedAudioTracks.map((t) => (
                <option key={t.id} value={t.id}>
                  [{t.kind.toUpperCase()} · {t.lang.toUpperCase()}] {t.title} ({t.durationSec}s)
                </option>
              ))}
            </select>
          </div>

          {/* Lip-Sync Engine Selector */}
          <div className="md:col-span-6">
            <label className="mb-1 block text-[10.5px] font-medium text-slate-400">
              {bn ? "লিপ-সিঙ্ক ইঞ্জিন (API / Local)" : "Lip-Sync Engine (API / Local)"}
            </label>
            <select
              value={lipSyncEngine}
              disabled={!lipSyncEnabled}
              onChange={(e) => setLipSyncEngine(e.target.value as LipSyncEngine)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none disabled:opacity-45"
            >
              {LIP_SYNC_ENGINES.map((eng) => (
                <option key={eng.id} value={eng.id}>
                  {eng.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Linked Audio Preview Strip */}
        {resolvedLinkedAudio && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 py-2 text-xs text-indigo-100">
            <div className="flex min-w-0 items-center gap-2">
              <Volume2 className="h-3.5 w-3.5 shrink-0 text-indigo-300" />
              <span className="truncate font-semibold">{resolvedLinkedAudio.label}</span>
              {resolvedLinkedAudio.durationSec > 0 && (
                <span className="rounded bg-slate-950/60 px-1.5 py-0.5 font-mono text-[10px] text-indigo-200">
                  {resolvedLinkedAudio.durationSec}s
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {resolvedLinkedAudio.url && (
                <audio src={resolvedLinkedAudio.url} controls className="h-7 max-w-[210px]" />
              )}
              <button
                type="button"
                onClick={() => {
                  setSelectedAudioTrackId("");
                  setCustomAudioUrl("");
                  setCustomAudioLabel("");
                  setCustomAudioDurationSec(0);
                }}
                className="text-[10.5px] font-semibold text-indigo-200 underline hover:text-white"
              >
                {bn ? "সরান" : "Unlink"}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Step 3: Compact Presets + Video Specs + Motion Prompt & Assembled Prompt Builder */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left Controls */}
        <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-4 lg:col-span-5">
          {/* Optimized Compact Preset Dropdown */}
          <div>
            <label className="mb-1 flex items-center justify-between text-[11px] font-semibold text-teal-300">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5" />
                {bn ? "ভিডিও স্টাইল ও ক্যামেরা প্রিসেট" : "Video Style & Camera Preset"}
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                {VIDEO_STYLE_PRESETS.length} presets
              </span>
            </label>
            <select
              value={selectedPresetId}
              onChange={(e) => handleApplyPreset(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              {VIDEO_STYLE_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {bn ? preset.bnLabel : preset.label} ({preset.aspectRatio} · {preset.resolution} · {preset.durationSec}s)
                </option>
              ))}
            </select>
            {activePreset && (
              <p className="mt-1 line-clamp-2 text-[10.5px] text-slate-400">
                {activePreset.promptSnippet}
              </p>
            )}
          </div>

          {/* Ratio / Resolution / Seconds */}
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Ratio</label>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100"
              >
                <option value="16:9">16:9 Cinema</option>
                <option value="2.39:1">2.39:1 Scope</option>
                <option value="9:16">9:16 Reels</option>
                <option value="1:1">1:1 Square</option>
                <option value="4:5">4:5 Portrait</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Resolution</label>
              <select
                value={resolution}
                onChange={(e) => setResolution(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100"
              >
                <option value="480p">480p Fast</option>
                <option value="720p">720p Draft</option>
                <option value="1080p">1080p HD</option>
                <option value="4K">4K Cinema</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Seconds</label>
              <input
                type="number"
                min={3}
                max={15}
                value={durationSec}
                onChange={(e) =>
                  setDurationSec(Math.min(15, Math.max(3, Number(e.target.value) || 5)))
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100"
              />
            </div>
          </div>

          {/* Quick Duration Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[4, 5, 8, 10, 12].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setDurationSec(sec)}
                className={`rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-semibold transition ${
                  durationSec === sec
                    ? "border-teal-500 bg-teal-500/20 text-teal-200"
                    : "border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200"
                }`}
              >
                {sec}s
              </button>
            ))}
          </div>

          {/* Compact Video Generation Config */}
          <div className="rounded-lg border border-slate-800 bg-slate-950/60">
            <button
              type="button"
              onClick={() => setShowVideoConfig((v) => !v)}
              className="flex w-full items-center justify-between px-3 py-1.5 text-[11px] font-semibold text-slate-300 hover:text-teal-300"
            >
              <span className="inline-flex items-center gap-1.5">
                <Sliders className="h-3.5 w-3.5 text-teal-400" />
                {bn ? "ভিডিও জেনারেশন কনফিগ" : "Video Generation Config"}
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                {videoConfig.fps} fps · Motion {videoConfig.motionStrength}/10 {showVideoConfig ? "▲" : "▼"}
              </span>
            </button>
            {showVideoConfig && (
              <div className="space-y-2 border-t border-slate-800 p-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[10px] text-slate-400">
                    FPS
                    <select
                      value={videoConfig.fps}
                      onChange={(e) => setVideoConfig((c) => ({ ...c, fps: Number(e.target.value) }))}
                      className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px] text-slate-100"
                    >
                      <option value={16}>16 fps (LTX/Wan Fast)</option>
                      <option value={24}>24 fps (Cinema)</option>
                      <option value={30}>30 fps (Smooth)</option>
                    </select>
                  </label>
                  <label className="text-[10px] text-slate-400">
                    {bn ? `মোশন শক্তি (${videoConfig.motionStrength}/10)` : `Motion Strength (${videoConfig.motionStrength}/10)`}
                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={videoConfig.motionStrength}
                      onChange={(e) => setVideoConfig((c) => ({ ...c, motionStrength: Number(e.target.value) }))}
                      className="mt-1.5 w-full accent-teal-400"
                    />
                  </label>
                </div>
                <label className="block text-[10px] text-slate-400">
                  {bn ? "নেগেটিভ মোশন প্রম্পট" : "Negative Motion Prompt"}
                  <input
                    type="text"
                    value={videoConfig.negativePrompt}
                    onChange={(e) => setVideoConfig((c) => ({ ...c, negativePrompt: e.target.value }))}
                    className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-200"
                  />
                </label>
              </div>
            )}
          </div>

          {/* External workflow note */}
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              {bn
                ? "বাইরের টুল / এক্সটার্নাল নোট (ঐচ্ছিক)"
                : "External Tool / Director Note (Optional)"}
            </label>
            <input
              type="text"
              value={externalNote}
              onChange={(e) => setExternalNote(e.target.value)}
              placeholder={
                bn
                  ? "যেমন: Generated in Veo Flow / Kling web, seed 42..."
                  : "e.g. Generated in Veo Flow / Runway web, seed 42..."
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
            />
          </div>

          {/* Cost & Save Path Preview */}
          <div className="space-y-1.5 rounded-xl border border-teal-500/25 bg-slate-950/75 p-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-slate-400">
                <Wallet className="h-3.5 w-3.5 text-teal-400" />
                {bn ? "এই ক্লিপের খরচ:" : "Est. Clip Cost:"}
              </span>
              <span className="font-mono font-bold text-teal-300">
                {selectedProvider?.tier === "free_local"
                  ? "FREE ($0)"
                  : formatMoney(currentEstimatedCostUsd, currency, 3)}
              </span>
            </div>
            <div className="flex items-center gap-1.5 truncate font-mono text-[10px] text-slate-400">
              <FolderOpen className="h-3 w-3 shrink-0 text-teal-400" />
              <span className="truncate">
                {nextMeta.folderPath}/{nextMeta.savedFileName}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Motion Prompt + Assembled Video Prompt Builder */}
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-4 lg:col-span-7">
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              {bn ? "শট অ্যাকশন ও ক্যামেরা মোশন লিখুন" : "Shot Action & Camera Motion Prompt"}
            </label>
            <textarea
              rows={3}
              value={motionPrompt}
              onChange={(e) => setMotionPrompt(e.target.value)}
              placeholder={
                bn
                  ? "শটের রেফারেন্স ইমেজকে কীভাবে নড়াচড়া করাতে চান তা লিখুন..."
                  : "Describe how the reference frame should move, camera tracking, lighting shift, subject expression..."
              }
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none sm:text-sm"
            />
          </div>

          <div className="flex-1 rounded-xl border border-teal-500/30 bg-slate-950/90 p-3">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-teal-400">
                {bn ? "অ্যাসেম্বল্ড ভিডিও প্রম্পট বিল্ডার" : "Assembled Video Prompt Builder"}
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                {selectedProvider?.name.split(" (")[0]} · {selectedModelMeta.id}
              </span>
            </div>
            <p className="max-h-28 overflow-y-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-slate-200">
              {assembledPrompt}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => handleCopy(assembledPrompt, "builder")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-teal-500/60 hover:text-teal-200"
            >
              {copiedId === "builder" ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  {bn ? "কপি হয়েছে" : "Copied"}
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  {bn ? "কপি প্রম্পট" : "Copy Prompt"}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSaveOrQueue("prompt_only")}
              disabled={!assembledPrompt.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-500/40 bg-teal-500/15 px-3 py-2 text-xs font-semibold text-teal-200 transition hover:bg-teal-500/25 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {bn ? "প্রম্পট সেভ করুন" : "Save Prompt"}
            </button>

            <button
              type="button"
              onClick={() => handleSaveOrQueue("queue")}
              disabled={!assembledPrompt.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-teal-400 disabled:opacity-50"
            >
              <Clapperboard className="h-3.5 w-3.5" />
              {bn ? "জেনারেট ও কিউ ভিডিও" : "Generate & Queue Video"}
            </button>
          </div>
        </div>
      </div>

      {/* Step 4: Saved Video Clips & Prompts Library (Folder-grouped) */}
      <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <Film className="h-4 w-4 text-teal-400" />
            {bn
              ? `সেভড ভিডিও ক্লিপ ও প্রম্পট লাইব্রেরি (${filteredClips.length})`
              : `Saved Video Clips & Prompts Library (${filteredClips.length})`}
          </h3>

          {/* Folder Filter Pills */}
          {uniqueFolders.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setActiveFolderFilter("ALL")}
                className={`rounded-lg border px-2 py-0.5 font-mono text-[10.5px] font-semibold transition ${
                  activeFolderFilter === "ALL"
                    ? "border-teal-500 bg-teal-500/20 text-teal-200"
                    : "border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200"
                }`}
              >
                ALL ({clips.length})
              </button>
              {uniqueFolders.map((folder) => {
                const shortLabel = folder.replace("05_video_clips/raw_clips/", "");
                const count = clips.filter((c) => c.folderPath === folder).length;
                return (
                  <button
                    key={folder}
                    type="button"
                    onClick={() => setActiveFolderFilter(folder)}
                    className={`rounded-lg border px-2 py-0.5 font-mono text-[10.5px] font-semibold transition ${
                      activeFolderFilter === folder
                        ? "border-teal-500 bg-teal-500/20 text-teal-200"
                        : "border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {shortLabel} ({count})
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {filteredClips.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/40 p-8 text-center text-xs text-slate-400">
            {bn
              ? "উপরে সিন → শট → রেফারেন্স ইমেজ সিলেক্ট করে ভিডিও প্রম্পট সেভ করুন বা জেনারেট কিউতে যোগ করুন। বাইরের টুলে তৈরি ভিডিও এখানে অ্যাটাচ করা যাবে।"
              : "Select Scene → Shot → Reference Image above to save a prompt or queue a video clip. You can also attach videos generated externally."}
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {filteredClips.map((clip) => (
              <div
                key={clip.id}
                className="flex flex-col gap-2.5 rounded-xl border border-slate-800 bg-slate-950/80 p-3.5"
              >
                {/* Card Top Badges */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-teal-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-teal-300">
                      Sh{pad2(clip.shotNumber)}·Sc{pad2(clip.sceneNumber)}·Clip{pad2(clip.clipNumber)}
                    </span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                      {clip.aspectRatio} · {clip.resolution} · {clip.durationSec}s
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        clip.status === "video_attached"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : clip.status === "queued"
                            ? "bg-amber-500/15 text-amber-300"
                            : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {clip.status === "video_attached"
                        ? bn
                          ? "ভিডিও যুক্ত"
                          : "Video Attached"
                        : clip.status === "queued"
                          ? bn
                            ? "কিউড"
                            : "Queued"
                          : bn
                            ? "প্রম্পট সেভড"
                            : "Prompt Saved"}
                    </span>
                    {clip.lipSyncEnabled && clip.lipSyncEngine && clip.lipSyncEngine !== "none" && (
                      <span className="inline-flex items-center gap-1 rounded bg-indigo-500/20 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-indigo-200">
                        <Mic className="h-2.5 w-2.5" />
                        LIP-SYNC: {clip.lipSyncEngine}
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[11px] font-bold text-amber-300">
                    {clip.estimatedCostUsd === 0
                      ? "FREE"
                      : formatMoney(clip.estimatedCostUsd, currency, 3)}
                  </span>
                </div>

                {/* Folder Path */}
                <div className="flex items-center gap-1.5 truncate font-mono text-[10px] text-slate-400">
                  <FolderOpen className="h-3 w-3 shrink-0 text-teal-400" />
                  <span className="truncate">
                    {clip.folderPath}/{clip.savedFileName}
                  </span>
                </div>

                {/* Video Player (when attached) */}
                {clip.videoUrl && (
                  <div className="overflow-hidden rounded-lg border border-slate-800 bg-black">
                    <video
                      src={clip.videoUrl}
                      controls
                      className="max-h-48 w-full object-contain"
                    />
                  </div>
                )}

                {/* Linked Voice Audio Row */}
                {(clip.linkedAudioLabel || clip.linkedAudioUrl) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-500/25 bg-indigo-500/5 px-2.5 py-1.5 text-[10.5px] text-indigo-200">
                    <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                      <Volume2 className="h-3 w-3 shrink-0 text-indigo-300" />
                      <span className="truncate">{clip.linkedAudioLabel || clip.linkedAudioPath}</span>
                    </span>
                    {clip.linkedAudioUrl && (
                      <audio src={clip.linkedAudioUrl} controls className="h-6 max-w-[180px]" />
                    )}
                  </div>
                )}

                {/* Start -> End Frame Continuity Row */}
                {(clip.startFrameUrl || clip.endFrameUrl || clip.startFrameLabel) && (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-800/80 bg-slate-900/70 p-2">
                    {clip.startFrameUrl ? (
                      <img
                        src={clip.startFrameUrl}
                        alt="Start"
                        className="h-10 w-14 rounded object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-14 items-center justify-center rounded bg-slate-800 text-[9px] text-slate-400">
                        START
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[10px] font-semibold text-slate-300">
                        Start: {clip.startFrameLabel || "Ref"}
                      </div>
                      {clip.endFrameLabel && (
                        <div className="truncate text-[10px] text-teal-300">
                          End: {clip.endFrameLabel}
                        </div>
                      )}
                    </div>
                    {clip.endFrameUrl && (
                      <>
                        <ArrowRight className="h-3.5 w-3.5 text-teal-400" />
                        <img
                          src={clip.endFrameUrl}
                          alt="End"
                          className="h-10 w-14 rounded object-cover ring-1 ring-teal-500/60"
                        />
                      </>
                    )}
                  </div>
                )}

                {/* Prompt Preview */}
                <p className="line-clamp-3 rounded-lg bg-slate-900/60 p-2 font-mono text-[10.5px] leading-relaxed text-slate-300">
                  {clip.prompt}
                </p>

                <div className="text-[10.5px] text-emerald-300">
                  {clip.providerName.split(" (")[0]} · {clip.model}
                </div>

                {/* Hidden File Inputs */}
                <input
                  type="file"
                  accept="video/*"
                  ref={(el) => {
                    clipVideoInputRefs.current[clip.id] = el;
                  }}
                  onChange={(e) => handleAttachVideoToClip(clip.id, e)}
                  className="hidden"
                />
                <input
                  type="file"
                  accept="image/*"
                  ref={(el) => {
                    clipEndFrameInputRefs.current[clip.id] = el;
                  }}
                  onChange={(e) => handleAttachEndFrameToClip(clip.id, e)}
                  className="hidden"
                />

                <input
                  type="file"
                  accept="audio/*"
                  ref={(el) => {
                    clipAudioInputRefs.current[clip.id] = el;
                  }}
                  onChange={(e) => handleAttachAudioToClip(clip.id, e)}
                  className="hidden"
                />

                {/* Card Actions */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => clipVideoInputRefs.current[clip.id]?.click()}
                    className="inline-flex items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-500/10 px-2 py-1 text-[10.5px] font-semibold text-teal-200 hover:bg-teal-500/20"
                  >
                    <Play className="h-3 w-3" />
                    {clip.videoUrl
                      ? bn
                        ? "ভিডিও বদলান"
                        : "Replace Video"
                      : bn
                        ? "ভিডিও যুক্ত করুন"
                        : "Attach Video"}
                  </button>

                  <button
                    type="button"
                    onClick={() => clipAudioInputRefs.current[clip.id]?.click()}
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-2 py-1 text-[10.5px] font-semibold text-indigo-200 hover:bg-indigo-500/20"
                  >
                    <Mic className="h-3 w-3" />
                    {clip.linkedAudioUrl
                      ? bn
                        ? "অডিও বদলান"
                        : "Replace Audio"
                      : bn
                        ? "অডিও"
                        : "Audio"}
                  </button>

                  <button
                    type="button"
                    onClick={() => clipEndFrameInputRefs.current[clip.id]?.click()}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[10.5px] font-semibold text-slate-200 hover:border-teal-500/50"
                  >
                    <Upload className="h-3 w-3" />
                    {bn ? "এন্ড ফ্রেম" : "End Frame"}
                  </button>

                  {(clip.endFrameUrl || clip.startFrameUrl) && (
                    <button
                      type="button"
                      onClick={() => handleUseEndFrameAsNextStart(clip)}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[10.5px] font-semibold text-amber-200 hover:bg-amber-500/20"
                      title="Use this clip's frame as Start Frame for next generation"
                    >
                      <Link2 className="h-3 w-3" />
                      {bn ? "নেক্সট স্টার্ট" : "Next Start"}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleReusePrompt(clip)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[10.5px] font-semibold text-slate-200 hover:border-teal-500/50"
                  >
                    <RotateCcw className="h-3 w-3" />
                    {bn ? "রিইউজ" : "Reuse"}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopy(clip.prompt, `p-${clip.id}`)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[10.5px] font-semibold text-slate-200 hover:border-teal-500/50"
                  >
                    {copiedId === `p-${clip.id}` ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {bn ? "প্রম্পট" : "Prompt"}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        `${clip.folderPath}/${clip.savedFileName}`,
                        `path-${clip.id}`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[10.5px] font-semibold text-slate-300 hover:border-teal-500/50"
                  >
                    {copiedId === `path-${clip.id}` ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <FolderOpen className="h-3 w-3" />
                    )}
                    Path
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setClips((prev) => prev.filter((x) => x.id !== clip.id))
                    }
                    className="ml-auto rounded-lg border border-slate-700 bg-slate-900 p-1 text-slate-400 hover:text-rose-400"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
