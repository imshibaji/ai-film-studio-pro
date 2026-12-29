import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Play,
  Pause,
  Plus,
  Trash2,
  Terminal,
  Download,
  Camera,
  FolderOpen,
  Film,
  Volume2,
  Type,
  Layers,
  Loader2,
  Upload,
  Scissors,
  ZoomIn,
  ZoomOut,
  SkipBack,
  SkipForward,
  ChevronLeft,
  ChevronRight,
  Flag,
  Magnet,
  VolumeX,
  Maximize2,
  Subtitles,
  CheckCircle2,
  Clapperboard,
  Activity,
  Wand2,
  Image as ImageIcon,
  GripVertical,
  Undo2,
  Redo2,
} from "lucide-react";
import {
  AdAsset,
  Language,
  MediaAsset,
  StoryScene,
  TimelineClip,
  TrackId,
} from "../types/studio";
import { t } from "../utils/i18n";
import { confirmOverwrite } from "../utils/contentGuard";
import { generateAssembleFilmScript } from "../utils/ffmpeg";
import { extractLastFrame, runFfmpegScript } from "../utils/tauri";
import { SrtSubtitlePanel } from "./SrtSubtitlePanel";


interface AppliedClipEffect {
  id: string;
  presetId: string;
  category: "transition" | "vfx" | "audio";
  name: string;
  intensity: number; // 0..100
  durationSec: number; // 0.2..2.0
}

const EFFECT_LIBRARY_PRESETS: {
  id: string;
  category: "transition" | "vfx" | "audio";
  name: string;
  color: string;
}[] = [
  { id: "fx-dissolve", category: "transition", name: "Cross Dissolve", color: "text-amber-300 border-amber-500/40 bg-amber-500/10" },
  { id: "fx-fadeblack", category: "transition", name: "Fade to Black", color: "text-amber-300 border-amber-500/40 bg-amber-500/10" },
  { id: "fx-fadewhite", category: "transition", name: "Dip to White", color: "text-amber-300 border-amber-500/40 bg-amber-500/10" },
  { id: "fx-slideleft", category: "transition", name: "Slide Left", color: "text-amber-300 border-amber-500/40 bg-amber-500/10" },
  { id: "fx-zoomin", category: "transition", name: "Zoom Cut", color: "text-amber-300 border-amber-500/40 bg-amber-500/10" },
  { id: "fx-teal-orange", category: "vfx", name: "Teal & Orange", color: "text-teal-300 border-teal-500/40 bg-teal-500/10" },
  { id: "fx-film-grain", category: "vfx", name: "35mm Film Grain", color: "text-teal-300 border-teal-500/40 bg-teal-500/10" },
  { id: "fx-noir", category: "vfx", name: "Noir B&W", color: "text-teal-300 border-teal-500/40 bg-teal-500/10" },
  { id: "fx-contrast", category: "vfx", name: "High Contrast", color: "text-teal-300 border-teal-500/40 bg-teal-500/10" },
  { id: "fx-vignette", category: "vfx", name: "Soft Vignette", color: "text-teal-300 border-teal-500/40 bg-teal-500/10" },
  { id: "fx-lufs", category: "audio", name: "Normalize -14 LUFS", color: "text-emerald-300 border-emerald-500/40 bg-emerald-500/10" },
  { id: "fx-denoise", category: "audio", name: "Voice Denoise", color: "text-emerald-300 border-emerald-500/40 bg-emerald-500/10" },
  { id: "fx-duck", category: "audio", name: "Auto-Ducking", color: "text-emerald-300 border-emerald-500/40 bg-emerald-500/10" },
  { id: "fx-fade-io", category: "audio", name: "Audio Fade In/Out", color: "text-emerald-300 border-emerald-500/40 bg-emerald-500/10" },
  { id: "fx-warm-eq", category: "audio", name: "Warm Voice EQ", color: "text-emerald-300 border-emerald-500/40 bg-emerald-500/10" },
];

interface VideoEditorViewProps {
  clips: TimelineClip[];
  onChangeClips: (clips: TimelineClip[]) => void;
  adAssets: AdAsset[];
  projectName: string;
  language: Language;
  scenes?: StoryScene[];
  activeProjectPath?: string | null;
}

const TRACK_META: {
  id: TrackId;
  label: string;
  desc: string;
  badgeClass: string;
  colorClass: string;
}[] = [
  {
    id: "V2",
    label: "V2",
    desc: "Overlay / B-Roll",
    badgeClass: "bg-cyan-500/20 text-cyan-300",
    colorClass: "bg-cyan-600/85 border-cyan-400",
  },
  {
    id: "V1",
    label: "V1",
    desc: "Main Video",
    badgeClass: "bg-teal-500/20 text-teal-300",
    colorClass: "bg-teal-600/85 border-teal-400",
  },
  {
    id: "A1",
    label: "A1",
    desc: "Voiceover",
    badgeClass: "bg-emerald-500/20 text-emerald-300",
    colorClass: "bg-emerald-600/85 border-emerald-400",
  },
  {
    id: "A2",
    label: "A2",
    desc: "SFX",
    badgeClass: "bg-amber-500/20 text-amber-300",
    colorClass: "bg-amber-600/85 border-amber-400",
  },
  {
    id: "A3",
    label: "A3",
    desc: "Music Bed",
    badgeClass: "bg-indigo-500/20 text-indigo-300",
    colorClass: "bg-indigo-600/85 border-indigo-400",
  },
  {
    id: "T1",
    label: "T1",
    desc: "Titles / Subs",
    badgeClass: "bg-pink-500/20 text-pink-300",
    colorClass: "bg-pink-600/85 border-pink-400",
  },
];

function getTrackMeta(trackId: TrackId) {
  return TRACK_META.find((tm) => tm.id === trackId) || TRACK_META[1];
}

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function probeMediaDuration(url: string, kind: "video" | "audio"): Promise<number> {
  return new Promise((resolve) => {
    const el = document.createElement(kind);
    el.preload = "metadata";
    const done = (dur: number) => {
      el.removeAttribute("src");
      el.load();
      resolve(Number.isFinite(dur) && dur > 0 ? Number(dur.toFixed(1)) : 5);
    };
    el.onloadedmetadata = () => done(el.duration);
    el.onerror = () => done(5);
    el.src = url;
  });
}

export const VideoEditorView: React.FC<VideoEditorViewProps> = ({
  clips,
  onChangeClips,
  adAssets,
  projectName,
  language,
  scenes = [],
  activeProjectPath,
}) => {
  const dict = t(language);

  // REAL user-imported media library ONLY (starts empty — zero dummy files)
  const [importedMedia, setImportedMedia] = useState<MediaAsset[]>([]);
  const [isLibraryDragOver, setIsLibraryDragOver] = useState(false);

  // Timeline state
  const [selectedClipId, setSelectedClipId] = useState<string | null>(
    clips[0]?.id || null
  );
  const [multiSelectedIds, setMultiSelectedIds] = useState<string[]>([]);
  const [playheadSec, setPlayheadSec] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [pxPerSec, setPxPerSec] = useState<number>(48);
  const [editorTab, setEditorTab] = useState<"multitrack" | "srt" | "final">("multitrack");
  const [activeSceneFilter, setActiveSceneFilter] = useState<string>("ALL");
  const [showShotsGrid, setShowShotsGrid] = useState<boolean>(false);
  const [subtitleBurnMode, setSubtitleBurnMode] = useState<"soft" | "hard" | "none">("hard");
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [transitionType, setTransitionType] = useState<"none" | "fade" | "fadeblack" | "fadewhite" | "slideleft" | "zoomin">("fade");
  const [transitionDur, setTransitionDur] = useState<number>(0.5);
  const [colorFx, setColorFx] = useState<"none" | "teal_orange" | "film_grain" | "noir_bw" | "high_contrast" | "vignette">("none");
  const [audioNormalize, setAudioNormalize] = useState<boolean>(true);
  const [audioDenoise, setAudioDenoise] = useState<boolean>(false);
  const [audioAutoDuck, setAudioAutoDuck] = useState<boolean>(true);
  const [audioFadeEdges, setAudioFadeEdges] = useState<boolean>(true);
  const [leftLibTab, setLeftLibTab] = useState<"media" | "effects">("media");
  const [effectCatFilter, setEffectCatFilter] = useState<"all" | "transition" | "vfx" | "audio">("all");
  const [clipEffectsMap, setClipEffectsMap] = useState<Record<string, AppliedClipEffect[]>>({});
  const [finalPlaying, setFinalPlaying] = useState<boolean>(false);
  const [finalShotIdx, setFinalShotIdx] = useState<number>(0);
  const [markers, setMarkers] = useState<{ id: string; sec: number; label: string }[]>([]);
  const [snapEnabled, setSnapEnabled] = useState<boolean>(true);
  const [mutedAudioClipIds, setMutedAudioClipIds] = useState<Record<string, boolean>>({});
  const [audioClipGain, setAudioClipGain] = useState<number>(100);
  const [dragOverTrack, setDragOverTrack] = useState<TrackId | null>(null);

  // Export settings
  const [width, setWidth] = useState<number>(1920);
  const [height, setHeight] = useState<number>(1080);
  const [fps, setFps] = useState<number>(30);
  const [crf, setCrf] = useState<number>(20);
  const [outputFile, setOutputFile] = useState<string>("final_film_render.mp4");
  const [scriptLog, setScriptLog] = useState<string>("");
  const [runningFfmpeg, setRunningFfmpeg] = useState<boolean>(false);
  const [showScriptModal, setShowScriptModal] = useState<boolean>(false);

  // Real HTML5 playback refs
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRefMap = useRef<Record<string, HTMLAudioElement | null>>({});
  const rafRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number | null>(null);

  // Undo / Redo timeline history
  const [undoStack, setUndoStack] = useState<TimelineClip[][]>([]);
  const [redoStack, setRedoStack] = useState<TimelineClip[][]>([]);

  const commitClips = (nextClips: TimelineClip[]) => {
    setUndoStack((prev) => [...prev.slice(-29), clips]);
    setRedoStack([]);
    onChangeClips(nextClips);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev.slice(-29), clips]);
    onChangeClips(previous);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const nextState = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev.slice(-29), clips]);
    onChangeClips(nextState);
  };

  // Interactive clip move / trim state
  const dragActionRef = useRef<{
    clipId: string;
    mode: "move" | "trim-left" | "trim-right";
    startX: number;
    origStart: number;
    origDur: number;
    origOffset: number;
  } | null>(null);

  // Combine real imported media + real user-saved Title/Ad items (NO dummy items!)
  const realAdTitleAssets: MediaAsset[] = useMemo(
    () =>
      adAssets.map((ad) => ({
        id: `ad-asset-${ad.id}`,
        name: `${ad.headline || ad.type.toUpperCase()} (${ad.aspectRatio})`,
        kind: "text" as const,
        durationSec: 5,
        sourcePath: `title://${ad.id}`,
        tag: "T1" as TrackId,
        overlayText: ad.headline || ad.cta,
      })),
    [adAssets]
  );

  const allRealLibraryAssets = useMemo(
    () => [...importedMedia, ...realAdTitleAssets],
    [importedMedia, realAdTitleAssets]
  );

  const totalTimelineSec = useMemo(
    () => Math.max(20, ...clips.map((c) => c.startSec + c.durationSec + 5)),
    [clips]
  );

  const timelineWidthPx = Math.max(760, Math.round(totalTimelineSec * pxPerSec));
  const selectedClip = clips.find((c) => c.id === selectedClipId) || null;

  // Active clips at current playhead position
  const activeV1Clip = useMemo(
    () =>
      clips.find(
        (c) =>
          c.track === "V1" &&
          playheadSec >= c.startSec &&
          playheadSec < c.startSec + c.durationSec
      ) || null,
    [clips, playheadSec]
  );

  const activeV2Clip = useMemo(
    () =>
      clips.find(
        (c) =>
          c.track === "V2" &&
          playheadSec >= c.startSec &&
          playheadSec < c.startSec + c.durationSec
      ) || null,
    [clips, playheadSec]
  );

  const activeTextClips = useMemo(
    () =>
      clips.filter(
        (c) =>
          c.track === "T1" &&
          playheadSec >= c.startSec &&
          playheadSec < c.startSec + c.durationSec
      ),
    [clips, playheadSec]
  );

  const activeAudioClips = useMemo(
    () =>
      clips.filter(
        (c) =>
          (c.track === "A1" || c.track === "A2" || c.track === "A3") &&
          Boolean(c.mediaUrl)
      ),
    [clips]
  );

  // Sync real-time playhead loop via requestAnimationFrame
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lastFrameTsRef.current = null;
      if (videoRef.current) videoRef.current.pause();
      Object.values(audioRefMap.current).forEach((el) => el?.pause());
      return;
    }

    const tick = (ts: number) => {
      if (lastFrameTsRef.current === null) {
        lastFrameTsRef.current = ts;
      }
      const deltaSec = Math.min(0.1, (ts - lastFrameTsRef.current) / 1000);
      lastFrameTsRef.current = ts;

      setPlayheadSec((prev) => {
        const next = prev + deltaSec * playbackRate;
        if (next >= totalTimelineSec) {
          setIsPlaying(false);
          return 0;
        }
        return next;
      });

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, totalTimelineSec, playbackRate]);

  // Sync HTML5 <video> element time with playhead
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !activeV1Clip || activeV1Clip.kind !== "video" || !activeV1Clip.mediaUrl) {
      return;
    }
    const targetTime = Math.max(
      0,
      playheadSec - activeV1Clip.startSec + (activeV1Clip.sourceOffsetSec || 0)
    );
    vid.volume = Math.min(1, Math.max(0, activeV1Clip.volume / 100));
    if (Math.abs(vid.currentTime - targetTime) > 0.25) {
      try {
        vid.currentTime = targetTime;
      } catch {
        // Ignore seek errors before metadata is ready
      }
    }
    if (isPlaying && vid.paused) {
      vid.play().catch(() => {});
    } else if (!isPlaying && !vid.paused) {
      vid.pause();
    }
  }, [playheadSec, isPlaying, activeV1Clip]);

  // Sync HTML5 <audio> elements on A1/A2/A3
  useEffect(() => {
    activeAudioClips.forEach((clip) => {
      const el = audioRefMap.current[clip.id];
      if (!el) return;
      const inRange =
        playheadSec >= clip.startSec &&
        playheadSec < clip.startSec + clip.durationSec;
      el.volume = Math.min(1, Math.max(0, clip.volume / 100));
      if (!inRange || !isPlaying) {
        if (!el.paused) el.pause();
        return;
      }
      const targetTime = Math.max(
        0,
        playheadSec - clip.startSec + (clip.sourceOffsetSec || 0)
      );
      if (Math.abs(el.currentTime - targetTime) > 0.3) {
        try {
          el.currentTime = targetTime;
        } catch {
          // Ignore seek errors before metadata loads
        }
      }
      if (el.paused) {
        el.play().catch(() => {});
      }
    });
  }, [playheadSec, isPlaying, activeAudioClips]);

  // Global mouse listeners for smooth clip move & edge trim
  useEffect(() => {
    const onMove = (ev: MouseEvent) => {
      const act = dragActionRef.current;
      if (!act) return;
      const dxPx = ev.clientX - act.startX;
      const deltaSec = dxPx / pxPerSec;

      onChangeClips(
        clips.map((c) => {
          if (c.id !== act.clipId) return c;
          if (act.mode === "move") {
            return {
              ...c,
              startSec: Math.max(0, Number((act.origStart + deltaSec).toFixed(2))),
            };
          }
          if (act.mode === "trim-right") {
            return {
              ...c,
              durationSec: Math.max(
                0.5,
                Number((act.origDur + deltaSec).toFixed(2))
              ),
            };
          }
          // trim-left
          const clampedDelta = Math.max(
            -act.origStart,
            Math.min(act.origDur - 0.5, deltaSec)
          );
          return {
            ...c,
            startSec: Number((act.origStart + clampedDelta).toFixed(2)),
            durationSec: Number((act.origDur - clampedDelta).toFixed(2)),
            sourceOffsetSec: Math.max(
              0,
              Number((act.origOffset + clampedDelta).toFixed(2))
            ),
          };
        })
      );
    };

    const onUp = () => {
      dragActionRef.current = null;
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [clips, onChangeClips, pxPerSec]);

  // Import REAL files from disk (via file picker or OS drag-and-drop)
  const ingestFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const newAssets: MediaAsset[] = [];
    for (const file of files) {
      const mime = file.type || "";
      let kind: "video" | "audio" | "image" = "video";
      let tag: TrackId = "V1";
      if (mime.startsWith("audio/")) {
        kind = "audio";
        tag = "A1";
      } else if (mime.startsWith("image/")) {
        kind = "image";
        tag = "V2";
      }

      const blobUrl = URL.createObjectURL(file);
      let dur = 5;
      if (kind === "video" || kind === "audio") {
        dur = await probeMediaDuration(blobUrl, kind);
      }

      newAssets.push({
        id: `media-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        kind,
        durationSec: dur,
        sourcePath: file.name,
        mediaUrl: blobUrl,
        sizeBytes: file.size,
        mimeType: mime,
        tag,
      });
    }

    setImportedMedia((prev) => [...newAssets, ...prev]);
  };

  const removeMediaAsset = async (id: string) => {
    const target = importedMedia.find((item) => item.id === id);
    const ok = await confirmOverwrite(true, {
      language,
      bnLabel: `মিডিয়া ফাইল "${target?.name || id}"`,
      enLabel: `media asset "${target?.name || id}"`,
      bnHint: "না/বাতিল চাপলে এই মিডিয়াটি মুছবে না।",
      enHint: "Click Cancel to keep this media asset.",
      danger: true,
    });
    if (!ok) return;
    setImportedMedia((prev) => prev.filter((item) => item.id !== id));
  };

  const createRealTitlePreset = () => {
    const label = language === "bn" ? "নতুন টাইটেল" : "New Title Overlay";
    const asset: MediaAsset = {
      id: `title-${Date.now()}`,
      name: label,
      kind: "text",
      durationSec: 4,
      sourcePath: `title://${Date.now()}`,
      tag: "T1",
      overlayText: label,
    };
    setImportedMedia((prev) => [asset, ...prev]);
  };

  const addAssetToTrack = (asset: MediaAsset, targetTrack: TrackId, dropStartSec?: number) => {
    const trackClips = clips.filter((c) => c.track === targetTrack);
    const defaultStart =
      trackClips.length > 0
        ? Math.max(...trackClips.map((c) => c.startSec + c.durationSec))
        : 0;
    const startSec =
      typeof dropStartSec === "number"
        ? Math.max(0, Number(dropStartSec.toFixed(2)))
        : Number(defaultStart.toFixed(2));
    const meta = getTrackMeta(targetTrack);

    const newClip: TimelineClip = {
      id: `cl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      track: targetTrack,
      kind: asset.kind,
      name: asset.name,
      sourcePath: asset.sourcePath,
      mediaUrl: asset.mediaUrl,
      sourceOffsetSec: 0,
      startSec,
      durationSec: asset.durationSec,
      color: meta.colorClass,
      volume: 100,
      opacity: 100,
      overlayText:
        targetTrack === "T1"
          ? asset.overlayText || asset.name
          : undefined,
    };
    commitClips([...clips, newClip]);
    setSelectedClipId(newClip.id);
  };

  const handleLibraryDragStart = (e: React.DragEvent, asset: MediaAsset) => {
    e.dataTransfer.setData("application/x-afas-asset-id", asset.id);
    e.dataTransfer.effectAllowed = "copy";
  };

  const handleTrackDrop = async (e: React.DragEvent, trackId: TrackId) => {
    e.preventDefault();
    setDragOverTrack(null);

    const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
    const dropX = Math.max(0, e.clientX - rect.left);
    const dropStartSec = dropX / pxPerSec;

    const assetId = e.dataTransfer.getData("application/x-afas-asset-id");
    if (assetId) {
      const asset = allRealLibraryAssets.find((a) => a.id === assetId);
      if (asset) {
        addAssetToTrack(asset, trackId, dropStartSec);
      }
      return;
    }

    // Also allow dropping real files directly from OS straight onto any track!
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      const mime = file.type || "";
      const kind: "video" | "audio" | "image" = mime.startsWith("audio/")
        ? "audio"
        : mime.startsWith("image/")
        ? "image"
        : "video";
      const blobUrl = URL.createObjectURL(file);
      const dur =
        kind === "video" || kind === "audio"
          ? await probeMediaDuration(blobUrl, kind)
          : 5;
      const newAsset: MediaAsset = {
        id: `media-${Date.now()}`,
        name: file.name,
        kind,
        durationSec: dur,
        sourcePath: file.name,
        mediaUrl: blobUrl,
        sizeBytes: file.size,
        mimeType: mime,
        tag: trackId,
      };
      setImportedMedia((prev) => [newAsset, ...prev]);
      addAssetToTrack(newAsset, trackId, dropStartSec);
    }
  };

  const splitSelectedAtPlayhead = () => {
    if (!selectedClip) return;
    const { startSec, durationSec } = selectedClip;
    if (playheadSec <= startSec + 0.25 || playheadSec >= startSec + durationSec - 0.25) {
      setScriptLog(
        language === "bn"
          ? "স্প্লিট করতে প্লেহেডটি নির্বাচিত ক্লিপের মাঝখানে রাখুন।"
          : "Move the playhead inside the selected clip before splitting."
      );
      return;
    }
    const leftDur = Number((playheadSec - startSec).toFixed(2));
    const rightDur = Number((durationSec - leftDur).toFixed(2));
    const rightClip: TimelineClip = {
      ...selectedClip,
      id: `cl-${Date.now()}-r`,
      startSec: Number(playheadSec.toFixed(2)),
      durationSec: rightDur,
      sourceOffsetSec: Number(
        ((selectedClip.sourceOffsetSec || 0) + leftDur).toFixed(2)
      ),
    };
    const next = clips.flatMap((c) =>
      c.id === selectedClip.id
        ? [{ ...c, durationSec: leftDur }, rightClip]
        : [c]
    );
    commitClips(next);
    setSelectedClipId(rightClip.id);
  };

  const updateSelectedClip = (patch: Partial<TimelineClip>) => {
    if (!selectedClipId) return;
    onChangeClips(
      clips.map((c) => (c.id === selectedClipId ? { ...c, ...patch } : c))
    );
  };

  const deleteSelectedClip = () => {
    const idsToDelete =
      multiSelectedIds.length > 0
        ? multiSelectedIds
        : selectedClipId
          ? [selectedClipId]
          : [];
    if (idsToDelete.length === 0) return;
    const delSet = new Set(idsToDelete);
    const next = clips.filter((c) => !delSet.has(c.id));
    commitClips(next);
    setMultiSelectedIds([]);
    setSelectedClipId(next[0]?.id || null);
  };

  const rippleDeleteSelectedClip = () => {
    if (!selectedClip) return;
    const targetTrack = selectedClip.track;
    const gapStart = selectedClip.startSec;
    const gapDur = selectedClip.durationSec;
    const next = clips
      .filter((c) => c.id !== selectedClip.id)
      .map((c) =>
        c.track === targetTrack && c.startSec > gapStart
          ? { ...c, startSec: Math.max(0, Number((c.startSec - gapDur).toFixed(2))) }
          : c
      );
    commitClips(next);
    setSelectedClipId(next[0]?.id || null);
  };

  // Real NLE Keyboard Shortcuts: Delete/Backspace, S/C (Split), Space (Play/Pause)
  // Note: Ctrl/Cmd+Z (Undo) and Ctrl/Cmd+Y (Redo) are handled globally in App.tsx to prevent double-undo.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "a") {
        if (selectedClip) {
          e.preventDefault();
          const sameTrackIds = clips
            .filter((c) => c.track === selectedClip.track)
            .map((c) => c.id);
          setMultiSelectedIds(sameTrackIds);
          setScriptLog(
            `[Select All] Selected ${sameTrackIds.length} clip(s) on track ${selectedClip.track}. Press Delete to remove.`
          );
        }
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedClipId || multiSelectedIds.length > 0) {
          e.preventDefault();
          if (e.shiftKey) {
            rippleDeleteSelectedClip();
          } else {
            deleteSelectedClip();
          }
        }
        return;
      }
      if (e.key.toLowerCase() === "s" || e.key.toLowerCase() === "c") {
        if (selectedClip) {
          e.preventDefault();
          splitSelectedAtPlayhead();
        }
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const generatedScript = useMemo(
    () =>
      generateAssembleFilmScript(clips, {
        projectName: projectName || "AI Film Studio Project",
        outputFile,
        width,
        height,
        fps,
        crf,
      }),
    [clips, projectName, outputFile, width, height, fps, crf]
  );

  const downloadAssembleScript = () => {
    const blob = new Blob([generatedScript], { type: "text/x-shellscript" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "assemble_film.sh";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRunFfmpeg = async () => {
    if (clips.length === 0) {
      setScriptLog(
        language === "bn"
          ? "প্রথমে টাইমলাইনে অন্তত একটি আসল ভিডিও/অডিও/টাইটেল ক্লিপ যোগ করুন।"
          : "Add at least one real clip to the timeline before rendering."
      );
      return;
    }
    setRunningFfmpeg(true);
    setScriptLog("Invoking Tauri v2 command `run_ffmpeg_script`...");
    try {
      const res = await runFfmpegScript(generatedScript);
      setScriptLog(
        [
          res.success ? "Render finished." : `Exit code: ${res.exit_code}`,
          res.output_path ? `Script: ${res.output_path}` : "",
          res.stdout ? `STDOUT:\n${res.stdout}` : "",
          res.stderr ? `STDERR:\n${res.stderr}` : "",
        ]
          .filter(Boolean)
          .join("\n\n")
      );
    } catch (err) {
      setScriptLog(
        `Error: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setRunningFfmpeg(false);
    }
  };

  const handleExtractLastFrame = async () => {
    if (!selectedClip || selectedClip.kind !== "video") {
      setScriptLog(
        language === "bn"
          ? "লাস্ট ফ্রেম বের করতে একটি ভিডিও ক্লিপ নির্বাচন করুন।"
          : "Select a video clip on the timeline to extract its last frame."
      );
      return;
    }
    setRunningFfmpeg(true);
    setScriptLog(`Calling Rust \`extract_last_frame\` on: ${selectedClip.sourcePath}...`);
    try {
      const res = await extractLastFrame(selectedClip.sourcePath);
      setScriptLog(
        [
          res.success
            ? "Last frame extracted successfully!"
            : `Exit code: ${res.exit_code}`,
          res.output_path ? `Frame path: ${res.output_path}` : "",
          res.stderr || res.stdout,
        ]
          .filter(Boolean)
          .join("\n\n")
      );
    } catch (err) {
      setScriptLog(
        `Error: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setRunningFfmpeg(false);
    }
  };

  // Ruler tick marks
  const rulerTicks = useMemo(() => {
    const step = pxPerSec >= 60 ? 1 : pxPerSec >= 35 ? 2 : 5;
    const ticks: number[] = [];
    for (let s = 0; s <= Math.ceil(totalTimelineSec); s += step) {
      ticks.push(s);
    }
    return ticks;
  }, [totalTimelineSec, pxPerSec]);

  const frameStepSec = 1 / Math.max(1, fps || 30);

  const jumpPrevClip = () => {
    const starts = Array.from(new Set(clips.map((c) => Number(c.startSec.toFixed(2))))).sort((a, b) => a - b);
    const prev = starts.reverse().find((s) => s < playheadSec - 0.05);
    setPlayheadSec(prev !== undefined ? prev : 0);
  };

  const jumpNextClip = () => {
    const starts = Array.from(new Set(clips.map((c) => Number(c.startSec.toFixed(2))))).sort((a, b) => a - b);
    const next = starts.find((s) => s > playheadSec + 0.05);
    setPlayheadSec(next !== undefined ? next : totalTimelineSec);
  };

  const addMarkerAtPlayhead = () => {
    const sec = Number(playheadSec.toFixed(2));
    setMarkers((prev) => [
      ...prev,
      { id: `mk-${Date.now()}`, sec, label: `M${prev.length + 1}` },
    ].sort((a, b) => a.sec - b.sec));
  };

  const detectTimelineSilences = () => {
    const audioClips = clips
      .filter((c) => c.track === "A1" || c.track === "A2" || c.track === "V1")
      .sort((a, b) => a.startSec - b.startSec);
    const newMarkers: { id: string; sec: number; label: string }[] = [];
    let cursor = 0;
    audioClips.forEach((c) => {
      if (c.startSec - cursor >= 0.8) {
        newMarkers.push({
          id: `sil-${Date.now()}-${newMarkers.length}`,
          sec: Number(cursor.toFixed(2)),
          label: `SIL${newMarkers.length + 1}`,
        });
      }
      cursor = Math.max(cursor, c.startSec + c.durationSec);
    });
    if (newMarkers.length > 0) {
      setMarkers((prev) => [...prev, ...newMarkers].sort((a, b) => a.sec - b.sec));
      setScriptLog(
        `[Silence Detector] Found ${newMarkers.length} gap/silence region(s) & placed markers on timeline.`
      );
    } else {
      setScriptLog(
        `[Silence Detector] No gaps >= 0.8s found. FFmpeg CLI: ffmpeg -i input.mp4 -af silencedetect=noise=-30dB:d=0.6 -f null -`
      );
    }
  };

  const attachEffectToClip = (clipId: string, presetId: string) => {
    const preset = EFFECT_LIBRARY_PRESETS.find((e) => e.id === presetId);
    if (!preset) return;
    setClipEffectsMap((prev) => ({
      ...prev,
      [clipId]: [
        ...(prev[clipId] || []),
        {
          id: `afx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          presetId: preset.id,
          category: preset.category,
          name: preset.name,
          intensity: 80,
          durationSec: 0.5,
        },
      ],
    }));
    setSelectedClipId(clipId);
    setScriptLog(`[Effect Applied] ${preset.name} (${preset.category.toUpperCase()}) added to clip.`);
  };

  useEffect(() => {
    if (editorTab !== "final" || !finalPlaying) return;
    const totalItems = scenes.length > 0 ? scenes.length : clips.length;
    if (totalItems <= 1) {
      setFinalPlaying(false);
      return;
    }
    const id = window.setInterval(() => {
      setFinalShotIdx((prev) => (prev + 1) % totalItems);
    }, 2200);
    return () => window.clearInterval(id);
  }, [editorTab, finalPlaying, scenes.length, clips.length]);

  const fitTimelineZoom = () => {
    const targetPx = Math.max(16, Math.min(120, Math.round(920 / Math.max(8, totalTimelineSec))));
    setPxPerSec(targetPx);
  };

  const waveformBarsForClip = (clipId: string, widthPx: number) => {
    const count = Math.max(8, Math.min(64, Math.floor(widthPx / 6)));
    let seed = 0;
    for (let i = 0; i < clipId.length; i++) seed = (seed * 31 + clipId.charCodeAt(i)) % 997;
    return Array.from({ length: count }, (_, idx) => {
      const v = Math.abs(Math.sin((seed + idx * 1.7) * 0.65) * 0.65 + Math.cos((seed * 0.3 + idx * 0.9)) * 0.35);
      return Math.max(16, Math.round(v * 92));
    });
  };

  const toggleSelectedAudioMute = () => {
    if (!selectedClip) return;
    setMutedAudioClipIds((prev) => ({
      ...prev,
      [selectedClip.id]: !prev[selectedClip.id],
    }));
  };

  return (
    <div className="space-y-3">
      {/* Hidden Audio Elements for real A1/A2/A3 playback */}
      {activeAudioClips.map((clip) => (
        <audio
          key={clip.id}
          ref={(el) => {
            audioRefMap.current[clip.id] = el;
          }}
          src={clip.mediaUrl}
          preload="auto"
          className="hidden"
        />
      ))}

      {/* Compact 1-Line Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <Film className="h-4 w-4 shrink-0 text-teal-400" />
          <h2 className="truncate text-sm font-bold text-slate-100 sm:text-base">
            {dict.editorTitle}
          </h2>
          <span className="hidden rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 sm:inline">
            {width}x{height} · {fps}fps
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowScriptModal(!showScriptModal)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-teal-500/50"
          >
            <Terminal className="h-3.5 w-3.5 text-teal-400" />
            {showScriptModal ? "Hide Script" : "assemble_film.sh"}
          </button>
          <button
            type="button"
            onClick={downloadAssembleScript}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-teal-500/50"
          >
            <Download className="h-3.5 w-3.5" />
            Download .sh
          </button>
          <button
            type="button"
            onClick={handleRunFfmpeg}
            disabled={runningFfmpeg || clips.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-teal-400 disabled:opacity-50"
          >
            {runningFfmpeg ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Film className="h-3.5 w-3.5" />
            )}
            Render with FFmpeg
          </button>
        </div>
      </div>

      {/* 3-Tab Video Editor Switcher: Multi-Track Editor | Subtitles / SRT | Final Studio */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900 p-1">
          <button
            type="button"
            onClick={() => setEditorTab("multitrack")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              editorTab === "multitrack"
                ? "bg-teal-500 text-slate-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            {language === "bn" ? "মাল্টি-ট্র্যাক এডিটর" : "Multi-Track Editor"}
          </button>
          <button
            type="button"
            onClick={() => setEditorTab("srt")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              editorTab === "srt"
                ? "bg-teal-500 text-slate-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <Subtitles className="h-3.5 w-3.5" />
            {language === "bn" ? "সাবটাইটেল / SRT" : "Subtitles / SRT"}
          </button>
          <button
            type="button"
            onClick={() => setEditorTab("final")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              editorTab === "final"
                ? "bg-teal-500 text-slate-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <Clapperboard className="h-3.5 w-3.5" />
            {language === "bn" ? "ফাইনাল স্টুডিও" : "Final Studio"}
          </button>
        </div>

        {/* Compact Shot / Scene Navigator (single sleek row, expandable scrollable grid) */}
        {editorTab === "multitrack" && scenes.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveSceneFilter("ALL")}
                className={`rounded-md border px-2.5 py-1 font-mono text-[10.5px] font-semibold transition ${
                  activeSceneFilter === "ALL"
                    ? "border-teal-500 bg-teal-500/20 text-teal-200"
                    : "border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200"
                }`}
              >
                {language === "bn" ? `সব (${scenes.length})` : `All (${scenes.length})`}
              </button>

              <select
                value={activeSceneFilter === "ALL" ? "" : activeSceneFilter}
                onChange={(e) => {
                  const id = e.target.value;
                  if (!id) {
                    setActiveSceneFilter("ALL");
                    return;
                  }
                  setActiveSceneFilter(id);
                  const idx = scenes.findIndex((s) => s.id === id);
                  if (idx >= 0) {
                    const jumpSec = scenes.slice(0, idx).reduce((acc, s) => acc + (s.durationSec || 5), 0);
                    setPlayheadSec(Math.min(totalTimelineSec, jumpSec));
                  }
                }}
                className="min-w-[200px] max-w-sm flex-1 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-slate-200 focus:border-teal-400 focus:outline-none"
              >
                <option value="">
                  {language === "bn"
                    ? `শটে জাম্প করুন (${scenes.length}টি শট)...`
                    : `Jump to shot (${scenes.length} total)...`}
                </option>
                {scenes.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    Sc{sc.shotNumber || sc.sceneNumber} · Sh{sc.sceneNumber} — {sc.title} ({sc.durationSec}s)
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowShotsGrid((v) => !v)}
                className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[10.5px] font-semibold text-slate-300 transition hover:border-teal-500/50 hover:text-teal-200"
              >
                {showShotsGrid
                  ? language === "bn" ? "গ্রিড লুকান ▲" : "Hide Grid ▲"
                  : language === "bn" ? "সব শট গ্রিড ▼" : "Shots Grid ▼"}
              </button>
            </div>

            {showShotsGrid && (
              <div className="flex max-h-24 flex-wrap items-center gap-1 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950/70 p-1.5">
                {scenes.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      setActiveSceneFilter(sc.id);
                      const idx = scenes.findIndex((s) => s.id === sc.id);
                      const jumpSec = scenes.slice(0, idx).reduce((acc, s) => acc + (s.durationSec || 5), 0);
                      setPlayheadSec(Math.min(totalTimelineSec, jumpSec));
                    }}
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      activeSceneFilter === sc.id
                        ? "border-teal-500 bg-teal-500/20 text-teal-200"
                        : "border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200"
                    }`}
                    title={sc.title}
                  >
                    Sc{sc.shotNumber || sc.sceneNumber}·Sh{sc.sceneNumber}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {editorTab === "multitrack" && (
        <div className="space-y-3">


      {/* Top 3-Pane Real NLE Workspace */}
      <div className="grid gap-4 xl:grid-cols-12">
        {/* REAL Media Library */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsLibraryDragOver(true);
          }}
          onDragLeave={() => setIsLibraryDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsLibraryDragOver(false);
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
              ingestFiles(e.dataTransfer.files);
            }
          }}
          className={`flex flex-col rounded-2xl border p-4 transition xl:col-span-3 ${
            isLibraryDragOver
              ? "border-teal-400 bg-teal-500/10"
              : "border-slate-800 bg-slate-900/60"
          }`}
        >
          <div className="mb-2.5 space-y-2">
            {/* Clean 2-Option Switcher: ONLY Media & Effects */}
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1 text-xs">
              <button
                type="button"
                onClick={() => setLeftLibTab("media")}
                className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1.5 font-bold transition ${
                  leftLibTab === "media"
                    ? "bg-teal-500 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <FolderOpen className="h-3.5 w-3.5" />
                {language === "bn" ? "মিডিয়া" : "Media"}
              </button>
              <button
                type="button"
                onClick={() => setLeftLibTab("effects")}
                className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1.5 font-bold transition ${
                  leftLibTab === "effects"
                    ? "bg-amber-400 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Wand2 className="h-3.5 w-3.5" />
                {language === "bn" ? "এফেক্টস" : "Effects"}
              </button>
            </div>

            {/* Sub-actions scoped inside Media tab ONLY */}
            {leftLibTab === "media" && (
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={createRealTitlePreset}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-[11px] font-semibold text-pink-300 hover:border-pink-400"
                  title="Create Title Overlay"
                >
                  <Type className="h-3 w-3" />
                  + Title
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-teal-500 px-2 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-teal-400"
                >
                  <Upload className="h-3 w-3" />
                  Import
                </button>
              </div>
            )}

            {/* Category filter scoped inside Effects tab ONLY */}
            {leftLibTab === "effects" && (
              <div className="grid grid-cols-4 gap-1 text-[10px]">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "transition", label: "Trans" },
                    { id: "vfx", label: "VFX" },
                    { id: "audio", label: "Audio" },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setEffectCatFilter(cat.id)}
                    className={`rounded-md border py-1 font-semibold transition ${
                      effectCatFilter === cat.id
                        ? "border-amber-400 bg-amber-400/20 text-amber-200"
                        : "border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="video/*,audio/*,image/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) ingestFiles(e.target.files);
              e.target.value = "";
            }}
          />

          {leftLibTab === "effects" ? (
            <div className="max-h-[290px] space-y-1.5 overflow-y-auto pr-1">
              <p className="mb-1 text-[10px] text-slate-400">
                {language === "bn"
                  ? "ইফেক্ট ড্র্যাগ করে টাইমলাইন ক্লিপে ছাড়ুন বা + ক্লিক করুন।"
                  : "Drag any effect onto a timeline clip or click + to apply."}
              </p>
              {EFFECT_LIBRARY_PRESETS.filter((ef) => effectCatFilter === "all" || ef.category === effectCatFilter).map((ef) => (
                <div
                  key={ef.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/effect-preset-id", ef.id);
                    e.dataTransfer.effectAllowed = "copy";
                  }}
                  className={`flex cursor-grab items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition active:cursor-grabbing ${ef.color}`}
                >
                  <div className="min-w-0 truncate">
                    <span className="mr-1.5 font-mono text-[9px] uppercase opacity-75">
                      {ef.category}
                    </span>
                    {ef.name}
                  </div>
                  <button
                    type="button"
                    disabled={!selectedClip}
                    onClick={() => selectedClip && attachEffectToClip(selectedClip.id, ef.id)}
                    className="shrink-0 rounded bg-slate-950/60 p-0.5 hover:bg-slate-950 disabled:opacity-35"
                    title="Apply to selected clip"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          ) : allRealLibraryAssets.length === 0 ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[210px] flex-1 flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-700 bg-slate-950/60 p-5 text-center transition hover:border-teal-500/70"
            >
              <Upload className="mb-2 h-7 w-7 text-teal-400" />
              <p className="text-xs font-semibold text-slate-200">
                {language === "bn"
                  ? "এখনো কোনো মিডিয়া ইমপোর্ট করা হয়নি"
                  : "No real media loaded yet"}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {language === "bn"
                  ? "ভিডিও, অডিও বা ছবি এখানে ড্র্যাগ করুন অথবা ক্লিক করে ইমপোর্ট করুন"
                  : "Drag & drop video, audio, or image files here, or click to import"}
              </p>
            </button>
          ) : (
            <div className="max-h-[280px] space-y-2 overflow-y-auto pr-1">
              {allRealLibraryAssets.map((asset) => (
                <div
                  key={asset.id}
                  draggable
                  onDragStart={(e) => handleLibraryDragStart(e, asset)}
                  className="group flex cursor-grab items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 p-2.5 transition hover:border-teal-500/60 active:cursor-grabbing"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <GripVertical className="h-3.5 w-3.5 shrink-0 text-slate-600 group-hover:text-teal-400" />
                    {/* Thumbnail Preview */}
                    <div className="relative flex h-10 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-700 bg-slate-900">
                      {asset.kind === "image" && asset.mediaUrl ? (
                        <img
                          src={asset.mediaUrl}
                          alt={asset.name}
                          className="h-full w-full object-cover"
                        />
                      ) : asset.kind === "video" && asset.mediaUrl ? (
                        <video
                          src={asset.mediaUrl}
                          muted
                          preload="metadata"
                          playsInline
                          className="h-full w-full object-cover"
                        />
                      ) : asset.kind === "audio" ? (
                        <div className="flex h-full w-full items-center justify-center gap-0.5 bg-emerald-950/60 px-1">
                          {[35, 70, 50, 90, 60, 40, 80, 45].map((h, i) => (
                            <span
                              key={i}
                              style={{ height: `${h}%` }}
                              className="w-1 rounded-full bg-emerald-400/90"
                            />
                          ))}
                        </div>
                      ) : asset.kind === "text" ? (
                        <span className="text-sm font-black text-pink-400">T</span>
                      ) : (
                        <ImageIcon className="h-4 w-4 text-slate-500" />
                      )}
                      <span className="absolute bottom-0 right-0 rounded-tl bg-slate-950/85 px-1 font-mono text-[8px] font-bold text-slate-200">
                        {asset.durationSec}s
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-semibold text-slate-200">
                        {asset.name}
                      </p>
                      <p className="mt-0.5 text-[9.5px] text-slate-500">
                        {asset.kind.toUpperCase()}
                        {asset.sizeBytes ? ` · ${formatFileSize(asset.sizeBytes)}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => addAssetToTrack(asset, asset.tag)}
                      className="rounded-md bg-slate-800 p-1 text-teal-300 hover:bg-teal-500 hover:text-slate-950"
                      title={`Add to ${asset.tag}`}
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                    {!asset.id.startsWith("ad-asset-") && (
                      <button
                        type="button"
                        onClick={() => void removeMediaAsset(asset.id)}
                        className="rounded-md p-1 text-slate-600 hover:text-rose-400"
                        title="Remove from library"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* REAL-TIME HTML5 Preview Monitor */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/60 p-4 xl:col-span-6">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold uppercase tracking-wider text-teal-300">
              Live Preview Monitor
            </span>
            <span className="font-mono text-[11px] text-slate-300">
              {width}×{height} · {fps}fps · {playheadSec.toFixed(1)}s /{" "}
              {totalTimelineSec.toFixed(1)}s
            </span>
          </div>

          <div className="keep-dark-surface relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl border border-slate-700/80 bg-black">
            {/* Real V1 video or image playback */}
            {activeV1Clip && activeV1Clip.mediaUrl && activeV1Clip.kind === "video" && (
              <video
                ref={videoRef}
                src={activeV1Clip.mediaUrl}
                className="h-full w-full object-contain"
                playsInline
              />
            )}

            {activeV1Clip && activeV1Clip.mediaUrl && activeV1Clip.kind === "image" && (
              <img
                src={activeV1Clip.mediaUrl}
                alt={activeV1Clip.name}
                className="h-full w-full object-contain"
                style={{ opacity: activeV1Clip.opacity / 100 }}
              />
            )}

            {/* Real V2 overlay (PiP / image / watermark) */}
            {activeV2Clip && activeV2Clip.mediaUrl && activeV2Clip.kind === "image" && (
              <img
                src={activeV2Clip.mediaUrl}
                alt={activeV2Clip.name}
                className="absolute right-4 top-4 max-h-[38%] max-w-[38%] rounded-lg border border-white/20 object-contain shadow-xl"
                style={{ opacity: activeV2Clip.opacity / 100 }}
              />
            )}

            {!activeV1Clip?.mediaUrl && !activeV2Clip?.mediaUrl && (
              <div className="px-6 text-center">
                <Film className="mx-auto mb-2 h-8 w-8 text-slate-600" />
                <p className="text-xs font-medium text-slate-400">
                  {clips.length === 0
                    ? language === "bn"
                      ? "মিডিয়া লাইব্রেরি থেকে ভিডিও/ছবি ড্র্যাগ করে V1 ট্র্যাকে রাখুন"
                      : "Drag real video or image files onto V1 to preview live"
                    : activeV1Clip
                    ? `Clip metadata only (${activeV1Clip.name}) — re-import file to preview`
                    : "No video clip at current playhead"}
                </p>
              </div>
            )}

            {/* Live Timecode */}
            <span className="absolute left-3 top-3 rounded bg-black/70 px-2 py-0.5 font-mono text-[10px] text-teal-300">
              TC {playheadSec.toFixed(2)}s
            </span>

            {/* Live T1 Text Overlays */}
            {activeTextClips.map((ov) => (
              <div
                key={ov.id}
                className="absolute bottom-5 max-w-[85%] rounded-lg border border-white/20 bg-black/75 px-4 py-1.5 text-center text-sm font-bold text-white shadow-xl"
              >
                {ov.overlayText || ov.name}
              </div>
            ))}
          </div>

          {/* Full-Width Video Seekbar (directly below player, above controls) */}
          <div className="mt-2.5 flex items-center gap-2.5">
            <span className="w-11 shrink-0 font-mono text-[10.5px] font-semibold text-teal-300">
              {playheadSec.toFixed(1)}s
            </span>
            <input
              type="range"
              min={0}
              max={totalTimelineSec}
              step={0.05}
              value={playheadSec}
              onChange={(e) => setPlayheadSec(Number(e.target.value))}
              className="h-1.5 flex-1 cursor-pointer accent-teal-400"
              title="Seek timeline"
            />
            <span className="w-11 shrink-0 text-right font-mono text-[10.5px] text-slate-400">
              {totalTimelineSec.toFixed(1)}s
            </span>
          </div>

          {/* Compact Single-Line Monitor Controls (zero horizontal scrollbar) */}
          <div className="mt-2 flex items-center justify-between gap-1">
            <div className="flex min-w-0 flex-1 items-center justify-between gap-0.5 sm:gap-1">
              <button
                type="button"
                onClick={() => setPlayheadSec(0)}
                className="rounded-md border border-slate-700 bg-slate-950 p-1 text-slate-300 hover:border-teal-500/50"
                title="Start (0s)"
              >
                <SkipBack className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={jumpPrevClip}
                className="rounded-md border border-slate-700 bg-slate-950 px-1 py-1 font-mono text-[9.5px] font-bold text-slate-300 hover:border-teal-500/50"
                title="Previous Clip"
              >
                ⏮C
              </button>
              <button
                type="button"
                onClick={() => setPlayheadSec((s) => Math.max(0, s - 5))}
                className="rounded-md border border-slate-700 bg-slate-950 px-1 py-1 font-mono text-[9.5px] font-bold text-slate-300 hover:border-teal-500/50"
                title="Back 5 seconds"
              >
                -5s
              </button>
              <button
                type="button"
                onClick={() => setPlayheadSec((s) => Math.max(0, s - frameStepSec))}
                className="rounded-md border border-slate-700 bg-slate-950 p-1 text-slate-300 hover:border-teal-500/50"
                title="Previous Frame (-1F)"
              >
                <ChevronLeft className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setIsPlaying((pl) => !pl)}
                className="inline-flex items-center gap-1 rounded-md bg-teal-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-teal-400"
                title="Play / Pause (Space)"
              >
                {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                {isPlaying ? "Pause" : "Play"}
              </button>
              <button
                type="button"
                onClick={() => setPlayheadSec((s) => Math.min(totalTimelineSec, s + frameStepSec))}
                className="rounded-md border border-slate-700 bg-slate-950 p-1 text-slate-300 hover:border-teal-500/50"
                title="Next Frame (+1F)"
              >
                <ChevronRight className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setPlayheadSec((s) => Math.min(totalTimelineSec, s + 5))}
                className="rounded-md border border-slate-700 bg-slate-950 px-1 py-1 font-mono text-[9.5px] font-bold text-slate-300 hover:border-teal-500/50"
                title="Forward 5 seconds"
              >
                +5s
              </button>
              <button
                type="button"
                onClick={jumpNextClip}
                className="rounded-md border border-slate-700 bg-slate-950 px-1 py-1 font-mono text-[9.5px] font-bold text-slate-300 hover:border-teal-500/50"
                title="Next Clip"
              >
                C⏭
              </button>
              <button
                type="button"
                onClick={() => setPlayheadSec(totalTimelineSec)}
                className="rounded-md border border-slate-700 bg-slate-950 p-1 text-slate-300 hover:border-teal-500/50"
                title="End"
              >
                <SkipForward className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                className="rounded-md border border-slate-700 bg-slate-950 p-1 text-slate-300 hover:border-teal-500/50 disabled:opacity-35"
                title="Undo (Ctrl/Cmd+Z)"
              >
                <Undo2 className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                className="rounded-md border border-slate-700 bg-slate-950 p-1 text-slate-300 hover:border-teal-500/50 disabled:opacity-35"
                title="Redo (Ctrl/Cmd+Y)"
              >
                <Redo2 className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (selectedClip) {
                    handleExtractLastFrame();
                  } else {
                    setScriptLog(
                      `[Snapshot] Captured frame reference at TC ${playheadSec.toFixed(2)}s (${width}x${height} @ ${fps}fps).`
                    );
                  }
                }}
                disabled={runningFfmpeg}
                className="rounded-md border border-slate-700 bg-slate-950 p-1 text-teal-400 hover:border-teal-500/60 disabled:opacity-40"
                title={language === "bn" ? "স্ন্যাপশট" : "Snapshot"}
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
              <select
                value={playbackRate}
                onChange={(e) => setPlaybackRate(Number(e.target.value))}
                className="w-12 shrink-0 rounded-md border border-slate-700 bg-slate-950 px-1 py-1 font-mono text-[9.5px] font-bold text-teal-300 focus:border-teal-500 focus:outline-none"
                title="Playback Speed"
              >
                <option value={0.5}>0.5x</option>
                <option value={1}>1x</option>
                <option value={1.5}>1.5x</option>
                <option value={2}>2x</option>
                <option value={3}>3x</option>
              </select>
            </div>
          </div>
        </div>

        {/* Inspector */}
        <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 xl:col-span-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-teal-300">
              Inspector
            </span>
            {selectedClip && (
              <button
                type="button"
                onClick={deleteSelectedClip}
                className="text-slate-500 hover:text-rose-400"
                title="Delete selected clip"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {selectedClip ? (
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="mb-1 block text-slate-400">Clip Name</label>
                <input
                  type="text"
                  value={selectedClip.name}
                  onChange={(e) =>
                    updateSelectedClip({ name: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">
                  Source File Path (for FFmpeg)
                </label>
                <input
                  type="text"
                  value={selectedClip.sourcePath}
                  onChange={(e) =>
                    updateSelectedClip({ sourcePath: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-[11px] text-teal-300"
                />
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <div>
                  <label className="mb-1 block text-[10px] text-slate-400">Start</label>
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={selectedClip.startSec}
                    onChange={(e) =>
                      updateSelectedClip({
                        startSec: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px] text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] text-slate-400">Dur</label>
                  <input
                    type="number"
                    min={0.5}
                    step={0.1}
                    value={selectedClip.durationSec}
                    onChange={(e) =>
                      updateSelectedClip({
                        durationSec: Math.max(0.5, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px] text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] text-slate-400">In</label>
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={selectedClip.sourceOffsetSec || 0}
                    onChange={(e) =>
                      updateSelectedClip({
                        sourceOffsetSec: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px] text-slate-100"
                  />
                </div>
              </div>
              {selectedClip.track === "T1" && (
                <div>
                  <label className="mb-1 block text-slate-400">
                    Overlay Text
                  </label>
                  <input
                    type="text"
                    value={selectedClip.overlayText || ""}
                    onChange={(e) =>
                      updateSelectedClip({ overlayText: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
                  />
                </div>
              )}
              {(selectedClip.track === "A1" ||
                selectedClip.track === "A2" ||
                selectedClip.track === "A3" ||
                selectedClip.track === "V1") && (
                <div>
                  <label className="mb-1 flex justify-between text-slate-400">
                    <span>Volume</span>
                    <span>{selectedClip.volume}%</span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={200}
                    value={selectedClip.volume}
                    onChange={(e) =>
                      updateSelectedClip({ volume: Number(e.target.value) })
                    }
                    className="w-full accent-teal-400"
                  />
                </div>
              )}
              {(selectedClip.track === "V2" || selectedClip.kind === "image") && (
                <div>
                  <label className="mb-1 flex justify-between text-slate-400">
                    <span>Opacity</span>
                    <span>{selectedClip.opacity}%</span>
                  </label>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={selectedClip.opacity}
                    onChange={(e) =>
                      updateSelectedClip({ opacity: Number(e.target.value) })
                    }
                    className="w-full accent-teal-400"
                  />
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              {language === "bn"
                ? "টাইমলাইনের যেকোনো ক্লিপ সিলেক্ট করে সময়, ভলিউম, ট্রিম বা টেক্সট পরিবর্তন করুন।"
                : "Select any clip on the timeline to inspect timing, source path, volume, or overlay text."}
            </p>
          )}

          {/* Applied Clip Effects Configuration (Inspector) */}
          {selectedClip && (
            <div className="border-t border-slate-800 pt-2.5">
              <div className="mb-1.5 flex items-center justify-between text-[10.5px] font-bold uppercase tracking-wider text-amber-300">
                <span>Applied Effects ({(clipEffectsMap[selectedClip.id] || []).length})</span>
                <button
                  type="button"
                  onClick={() => setLeftLibTab("effects")}
                  className="text-[10px] font-semibold text-teal-300 underline"
                >
                  + Add
                </button>
              </div>
              {(clipEffectsMap[selectedClip.id] || []).length === 0 ? (
                <p className="text-[10px] text-slate-500">
                  Drag an effect from Effects tab or click + Add.
                </p>
              ) : (
                <div className="max-h-36 space-y-1.5 overflow-y-auto pr-0.5">
                  {(clipEffectsMap[selectedClip.id] || []).map((afx) => (
                    <div key={afx.id} className="rounded-lg border border-slate-800 bg-slate-950 p-2 text-[10px]">
                      <div className="flex items-center justify-between gap-1 font-semibold text-slate-200">
                        <span className="truncate">{afx.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setClipEffectsMap((prev) => ({
                              ...prev,
                              [selectedClip.id]: (prev[selectedClip.id] || []).filter((x) => x.id !== afx.id),
                            }))
                          }
                          className="text-slate-500 hover:text-rose-400"
                        >
                          ×
                        </button>
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-[9.5px] text-slate-400">
                        <span>{afx.intensity}%</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={afx.intensity}
                          onChange={(e) =>
                            setClipEffectsMap((prev) => ({
                              ...prev,
                              [selectedClip.id]: (prev[selectedClip.id] || []).map((x) =>
                                x.id === afx.id ? { ...x, intensity: Number(e.target.value) } : x
                              ),
                            }))
                          }
                          className="flex-1 accent-amber-400"
                        />
                        <input
                          type="number"
                          step={0.1}
                          min={0.2}
                          max={3}
                          value={afx.durationSec}
                          onChange={(e) =>
                            setClipEffectsMap((prev) => ({
                              ...prev,
                              [selectedClip.id]: (prev[selectedClip.id] || []).map((x) =>
                                x.id === afx.id ? { ...x, durationSec: Number(e.target.value) || 0.5 } : x
                              ),
                            }))
                          }
                          className="w-11 rounded border border-slate-700 bg-slate-900 px-1 py-0.5 font-mono text-[9.5px] text-slate-200"
                          title="Duration (s)"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Export Settings */}
          <div className="space-y-2 border-t border-slate-800 pt-3 text-xs">
            <span className="block font-semibold text-slate-300">
              FFmpeg Export Profile
            </span>
            <input
              type="text"
              value={outputFile}
              onChange={(e) => setOutputFile(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-[11px] text-slate-200"
            />
            <div className="grid grid-cols-3 gap-1.5">
              <input
                type="number"
                value={width}
                onChange={(e) => setWidth(Number(e.target.value) || 1920)}
                className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px]"
                title="Width"
              />
              <input
                type="number"
                value={height}
                onChange={(e) => setHeight(Number(e.target.value) || 1080)}
                className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px]"
                title="Height"
              />
              <input
                type="number"
                value={fps}
                onChange={(e) => setFps(Number(e.target.value) || 30)}
                className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px]"
                title="FPS"
              />
            </div>
            <label className="flex items-center justify-between text-[11px] text-slate-400">
              <span>H.264 CRF</span>
              <input
                type="number"
                min={14}
                max={32}
                value={crf}
                onChange={(e) => setCrf(Number(e.target.value) || 20)}
                className="w-14 rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-slate-100"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Real Multi-Track Drag-and-Drop Timeline */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          {/* Interactive Timeline Tools */}
          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
            <span className="mr-1 font-bold uppercase tracking-wider text-teal-400">
              Timeline
            </span>
            <button
              type="button"
              onClick={splitSelectedAtPlayhead}
              disabled={!selectedClip}
              className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 font-semibold text-slate-200 hover:border-teal-500/60 disabled:opacity-40"
              title="Cut / Split at Playhead (S)"
            >
              <Scissors className="h-3 w-3 text-teal-400" />
              Cut (S)
            </button>
            <button
              type="button"
              onClick={deleteSelectedClip}
              disabled={!selectedClip}
              className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-500/10 px-2 py-1 font-semibold text-rose-300 hover:bg-rose-500/20 disabled:opacity-40"
              title="Delete selected clip (Del · Shift+Del for Ripple Delete)"
            >
              <Trash2 className="h-3 w-3" />
              Delete{multiSelectedIds.length > 1 ? ` (${multiSelectedIds.length})` : ""}
            </button>
            <button
              type="button"
              onClick={addMarkerAtPlayhead}
              className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 font-semibold text-amber-200 hover:bg-amber-500/20"
              title="Add Marker at Playhead"
            >
              <Flag className="h-3 w-3" />
              Mark ({markers.length})
            </button>
            {markers.length > 0 && (
              <button
                type="button"
                onClick={() => setMarkers([])}
                className="rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[10px] text-slate-400 hover:text-rose-300"
                title="Clear all markers"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => setSnapEnabled((v) => !v)}
              className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-semibold ${
                snapEnabled
                  ? "border-teal-500/60 bg-teal-500/15 text-teal-200"
                  : "border-slate-700 bg-slate-950 text-slate-400"
              }`}
              title="Toggle Magnetic Snap"
            >
              <Magnet className="h-3 w-3" />
              Snap
            </button>
            <button
              type="button"
              onClick={detectTimelineSilences}
              className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 font-semibold text-cyan-200 hover:bg-cyan-500/20"
              title="Detect silence / gaps on timeline & place markers"
            >
              <Activity className="h-3 w-3" />
              Silence
            </button>
            <select
              value={transitionType}
              onChange={(e) => setTransitionType(e.target.value as typeof transitionType)}
              className="rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[10px] font-semibold text-amber-300"
              title="Transition Effect"
            >
              <option value="none">Trans: Cut</option>
              <option value="fade">Trans: Dissolve</option>
              <option value="fadeblack">Trans: Black</option>
              <option value="fadewhite">Trans: White</option>
              <option value="slideleft">Trans: Slide</option>
              <option value="zoomin">Trans: Zoom</option>
            </select>
            <select
              value={colorFx}
              onChange={(e) => setColorFx(e.target.value as typeof colorFx)}
              className="rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[10px] font-semibold text-teal-300"
              title="Video Filter / Color FX"
            >
              <option value="none">Video FX: Off</option>
              <option value="teal_orange">FX: Teal/Orange</option>
              <option value="film_grain">FX: Film Grain</option>
              <option value="noir_bw">FX: Noir B&amp;W</option>
              <option value="high_contrast">FX: Contrast</option>
              <option value="vignette">FX: Vignette</option>
            </select>
            <button
              type="button"
              onClick={() => {
                setAudioNormalize((v) => !v);
                setAudioDenoise((v) => !v);
              }}
              className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-semibold ${
                audioNormalize || audioDenoise
                  ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                  : "border-slate-700 bg-slate-950 text-slate-400"
              }`}
              title="Toggle Audio Filter (Normalize -14 LUFS + Denoise)"
            >
              <Wand2 className="h-3 w-3" />
              Audio FX
            </button>
            <div className="ml-1 flex items-center gap-1 rounded border border-slate-800 bg-slate-950 px-2 py-0.5">
              <button
                type="button"
                onClick={toggleSelectedAudioMute}
                disabled={!selectedClip}
                className="text-slate-300 hover:text-teal-300 disabled:opacity-40"
                title="Mute / Unmute selected clip"
              >
                {selectedClip && mutedAudioClipIds[selectedClip.id] ? (
                  <VolumeX className="h-3 w-3 text-rose-400" />
                ) : (
                  <Volume2 className="h-3 w-3 text-emerald-400" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={150}
                value={audioClipGain}
                onChange={(e) => setAudioClipGain(Number(e.target.value))}
                className="w-14 accent-emerald-400"
                title={`Audio Gain: ${audioClipGain}%`}
              />
              <span className="font-mono text-[9.5px] text-slate-400">{audioClipGain}%</span>
            </div>
          </div>

          {/* Timeline Zoom Controls */}
          <div className="flex items-center gap-1.5 text-[10.5px] text-slate-400">
            <button
              type="button"
              onClick={() => setPxPerSec((z) => Math.max(16, z - 10))}
              className="rounded border border-slate-700 bg-slate-950 p-1 hover:border-teal-500"
              title="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <input
              type="range"
              min={16}
              max={120}
              value={pxPerSec}
              onChange={(e) => setPxPerSec(Number(e.target.value))}
              className="w-20 accent-teal-400"
              title="Timeline Zoom"
            />
            <span className="w-11 text-center font-mono text-[10px]">{pxPerSec}px/s</span>
            <button
              type="button"
              onClick={() => setPxPerSec((z) => Math.min(120, z + 10))}
              className="rounded border border-slate-700 bg-slate-950 p-1 hover:border-teal-500"
              title="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={fitTimelineZoom}
              className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[10px] font-semibold text-slate-200 hover:border-teal-500"
              title="Fit timeline to view"
            >
              <Maximize2 className="h-3 w-3" />
              Fit
            </button>
          </div>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="space-y-2" style={{ width: `${timelineWidthPx + 144}px` }}>
            {/* Time Ruler (Click to Scrub) */}
            <div className="flex items-end gap-2">
              <div className="w-32 shrink-0 text-right font-mono text-[10px] text-slate-500">
                {playheadSec.toFixed(1)}s
              </div>
              <div
                onClick={(e) => {
                  const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
                  const clickedSec = (e.clientX - rect.left) / pxPerSec;
                  setPlayheadSec(Math.max(0, Math.min(totalTimelineSec, clickedSec)));
                }}
                className="relative h-6 cursor-pointer rounded border border-slate-800 bg-slate-950"
                style={{ width: `${timelineWidthPx}px` }}
              >
                {rulerTicks.map((sec) => (
                  <div
                    key={sec}
                    className="absolute bottom-0 top-1 border-l border-slate-700 pl-1 font-mono text-[9px] text-slate-400"
                    style={{ left: `${sec * pxPerSec}px` }}
                  >
                    {sec}s
                  </div>
                ))}
                {markers.map((mk) => (
                  <button
                    key={mk.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPlayheadSec(mk.sec);
                    }}
                    style={{ left: `${mk.sec * pxPerSec}px` }}
                    className="absolute bottom-0 top-0 z-10 -translate-x-1/2 border-l-2 border-amber-400"
                    title={`${mk.label} (${mk.sec}s) — click to jump`}
                  >
                    <span className="absolute -top-0.5 left-0.5 rounded bg-amber-400 px-1 font-mono text-[8px] font-black text-slate-950">
                      {mk.label}
                    </span>
                  </button>
                ))}
                <div
                  className="pointer-events-none absolute bottom-0 top-0 z-20 w-0.5 bg-teal-400"
                  style={{ left: `${playheadSec * pxPerSec}px` }}
                />
              </div>
            </div>

            {/* 6 Tracks: V2, V1, A1, A2, A3, T1 */}
            {TRACK_META.map((track) => {
              const trackClips = clips.filter((c) => c.track === track.id);
              const isDropTarget = dragOverTrack === track.id;
              return (
                <div key={track.id} className="flex items-stretch gap-2">
                  <div className="flex w-32 shrink-0 flex-col justify-center rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${track.badgeClass}`}
                      >
                        {track.label}
                      </span>
                      <span className="truncate text-[11px] font-medium text-slate-300">
                        {track.desc}
                      </span>
                    </div>
                  </div>

                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverTrack(track.id);
                    }}
                    onDragLeave={() => setDragOverTrack(null)}
                    onDrop={(e) => handleTrackDrop(e, track.id)}
                    className={`relative h-12 rounded-lg border transition ${
                      isDropTarget
                        ? "border-teal-400 bg-teal-500/10"
                        : "border-slate-800 bg-slate-950/90"
                    }`}
                    style={{ width: `${timelineWidthPx}px` }}
                  >
                    {/* Playhead vertical guide */}
                    <div
                      className="pointer-events-none absolute bottom-0 top-0 z-10 w-0.5 bg-teal-400"
                      style={{ left: `${playheadSec * pxPerSec}px` }}
                    />

                    {trackClips.length === 0 && (
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-600">
                        Drop media here ({track.label})
                      </span>
                    )}

                    {trackClips.map((clip) => {
                      const leftPx = clip.startSec * pxPerSec;
                      const widthPx = Math.max(24, clip.durationSec * pxPerSec);
                      const isSelected = clip.id === selectedClipId || multiSelectedIds.includes(clip.id);
                      return (
                        <div
                          key={clip.id}
                          onDragOver={(e) => {
                            if (e.dataTransfer.types.includes("text/effect-preset-id")) {
                              e.preventDefault();
                              e.stopPropagation();
                            }
                          }}
                          onDrop={(e) => {
                            const presetId = e.dataTransfer.getData("text/effect-preset-id");
                            if (presetId) {
                              e.preventDefault();
                              e.stopPropagation();
                              attachEffectToClip(clip.id, presetId);
                            }
                          }}
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            setSelectedClipId(clip.id);
                            setMultiSelectedIds([]);
                            dragActionRef.current = {
                              clipId: clip.id,
                              mode: "move",
                              startX: e.clientX,
                              origStart: clip.startSec,
                              origDur: clip.durationSec,
                              origOffset: clip.sourceOffsetSec || 0,
                            };
                          }}
                          className={`absolute bottom-1 top-1 flex cursor-move select-none items-center overflow-hidden rounded-md border px-2 text-[11px] font-semibold text-white transition ${
                            clip.color
                          } ${
                            isSelected
                              ? "z-20 ring-2 ring-white ring-offset-1 ring-offset-slate-950"
                              : "opacity-95 hover:opacity-100"
                          }`}
                          style={{ left: `${leftPx}px`, width: `${widthPx}px` }}
                          title={`${clip.name} (${clip.startSec.toFixed(1)}s – ${(clip.startSec + clip.durationSec).toFixed(1)}s)`}
                        >
                          {/* Left Trim Handle */}
                          <div
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              setSelectedClipId(clip.id);
                              dragActionRef.current = {
                                clipId: clip.id,
                                mode: "trim-left",
                                startX: e.clientX,
                                origStart: clip.startSec,
                                origDur: clip.durationSec,
                                origOffset: clip.sourceOffsetSec || 0,
                              };
                            }}
                            className="absolute bottom-0 left-0 top-0 w-2 cursor-ew-resize bg-white/25 hover:bg-white/60"
                            title="Trim start"
                          />
                          {/* Filmstrip Thumbnail Background for Image / Video clips */}
                          {clip.mediaUrl && (clip.track === "V1" || clip.track === "V2") && (
                            <div className="pointer-events-none absolute inset-0 flex overflow-hidden opacity-45">
                              {Array.from({ length: Math.max(1, Math.min(12, Math.ceil(widthPx / 56))) }).map((_, fi) => (
                                <img
                                  key={fi}
                                  src={clip.mediaUrl}
                                  alt=""
                                  onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                                  className="h-full w-14 shrink-0 border-r border-black/30 object-cover"
                                />
                              ))}
                            </div>
                          )}
                          {/* Audio Waveform Bars for Voice / Music / SFX tracks */}
                          {(clip.track === "A1" || clip.track === "A2" || clip.track === "A3") && (
                            <div className="pointer-events-none absolute inset-x-1 bottom-0.5 top-0.5 flex items-center justify-between gap-[1px] opacity-65">
                              {waveformBarsForClip(clip.id, widthPx).map((hPct, wi) => (
                                <span
                                  key={wi}
                                  style={{
                                    height: `${mutedAudioClipIds[clip.id] ? 10 : Math.min(96, Math.round(hPct * (audioClipGain / 100)))}%`,
                                  }}
                                  className="w-[2px] shrink-0 rounded-full bg-white/80"
                                />
                              ))}
                            </div>
                          )}
                          <span className="relative z-10 truncate rounded bg-slate-950/55 px-1.5 py-0.5 text-[10.5px]">
                            {mutedAudioClipIds[clip.id] ? "🔇 " : ""}{clip.overlayText || clip.name}
                          </span>
                          {(clipEffectsMap[clip.id]?.length || 0) > 0 && (
                            <span className="relative z-10 ml-1 shrink-0 rounded bg-amber-400 px-1 font-mono text-[8.5px] font-black text-slate-950">
                              FX {clipEffectsMap[clip.id].length}
                            </span>
                          )}
                          {/* Right Trim Handle */}
                          <div
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              setSelectedClipId(clip.id);
                              dragActionRef.current = {
                                clipId: clip.id,
                                mode: "trim-right",
                                startX: e.clientX,
                                origStart: clip.startSec,
                                origDur: clip.durationSec,
                                origOffset: clip.sourceOffsetSec || 0,
                              };
                            }}
                            className="absolute bottom-0 right-0 top-0 w-2 cursor-ew-resize bg-white/25 hover:bg-white/60"
                            title="Trim end"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Script Preview / Execution Log */}
      {showScriptModal && (
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-xs font-semibold text-teal-300">
              assemble_film.sh (Auto-Generated from real clips)
            </span>
            <span className="text-[11px] text-slate-500">
              Executed via Rust `run_ffmpeg_script`
            </span>
          </div>
          <pre className="max-h-72 overflow-auto rounded-lg border border-slate-800 bg-slate-900 p-3 font-mono text-[11px] leading-relaxed text-slate-200">
            {generatedScript}
          </pre>
        </div>
      )}

      {scriptLog && (
        <div className="rounded-2xl border border-teal-500/30 bg-slate-950 p-4">
          <div className="mb-1 flex items-center justify-between">
            <span className="text-xs font-semibold text-teal-300">
              Editor / FFmpeg Output Log
            </span>
            <button
              type="button"
              onClick={() => setScriptLog("")}
              className="text-[11px] text-slate-400 hover:text-slate-200"
            >
              Clear
            </button>
          </div>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-slate-300">
            {scriptLog}
          </pre>
        </div>
      )}
        </div>
      )}

      {/* TAB 2: Dedicated Subtitles / SRT Workspace */}
      {editorTab === "srt" && (
        <SrtSubtitlePanel
          scenes={scenes}
          projectName={projectName}
          language={language}
          activeProjectPath={activeProjectPath}
        />
      )}

      {/* TAB 3: Final Studio (Combine Video + Audio + SRT + Export) */}
      {editorTab === "final" && (
        <div className="space-y-4 rounded-2xl border border-teal-500/30 bg-slate-900/75 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <h3 className="flex items-center gap-2 text-base font-bold text-slate-100">
                <Clapperboard className="h-4 w-4 text-teal-400" />
                {language === "bn"
                  ? "ফাইনাল স্টুডিও — এক্সপোর্ট ও অ্যাসেম্বলি"
                  : "Final Studio — Full Film Assembly & Export"}
              </h3>
              <p className="text-xs text-slate-400">
                {language === "bn"
                  ? "সব শট, সিন, অডিও ও SRT সাবটাইটেল একসঙ্গে রিভিউ করে চূড়ান্ত ভিডিও রেন্ডার করুন।"
                  : "Review all shots, scenes, audio tracks, and SRT subtitles together before final FFmpeg render."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={downloadAssembleScript}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-teal-500/50"
              >
                <Download className="h-3.5 w-3.5" />
                Download assemble_film.sh
              </button>
              <button
                type="button"
                onClick={handleRunFfmpeg}
                disabled={runningFfmpeg || clips.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-teal-400 disabled:opacity-50"
              >
                {runningFfmpeg ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Film className="h-3.5 w-3.5" />
                )}
                {language === "bn" ? "ফাইনাল ভিডিও রেন্ডার" : "Render Final Film"}
              </button>
            </div>
          </div>

          {/* Summary KPI Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <div className="text-[10.5px] font-semibold uppercase text-slate-400">Scenes / Shots</div>
              <div className="mt-1 font-mono text-xl font-extrabold text-teal-300">{scenes.length}</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <div className="text-[10.5px] font-semibold uppercase text-slate-400">Timeline Clips</div>
              <div className="mt-1 font-mono text-xl font-extrabold text-slate-100">{clips.length}</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <div className="text-[10.5px] font-semibold uppercase text-slate-400">Total Duration</div>
              <div className="mt-1 font-mono text-xl font-extrabold text-amber-300">{totalTimelineSec.toFixed(1)}s</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <div className="text-[10.5px] font-semibold uppercase text-slate-400">Export Profile</div>
              <div className="mt-1 font-mono text-sm font-bold text-emerald-300">{width}×{height} · {fps}fps · CRF {crf}</div>
            </div>
          </div>

          {/* Final Studio Mini Preview Monitor + Shot Sequence with Start Frame Thumbnails */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-950 p-3 lg:col-span-5">
              <div className="flex items-center justify-between text-[10.5px] font-bold uppercase tracking-wider text-teal-400">
                <span>Final Pre-Render Monitor</span>
                <span className="font-mono text-slate-400">
                  {scenes.length > 0
                    ? `Shot ${finalShotIdx + 1} / ${scenes.length}`
                    : `${clips.length} clips`}
                </span>
              </div>
              <div className="keep-dark-surface relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-lg border border-slate-800 bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950">
                {(() => {
                  const activeSc = scenes[finalShotIdx];
                  const matchAsset = activeSc
                    ? adAssets.find(
                        (a) =>
                          a.shotNumber === (activeSc.shotNumber || activeSc.sceneNumber) ||
                          a.sceneNumber === activeSc.sceneNumber
                      )
                    : undefined;
                  const activeClip = clips[finalShotIdx];
                  const previewUrl = matchAsset?.imageUrl || activeClip?.mediaUrl;
                  return previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={activeSc?.title || activeClip?.name || "Preview"}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="px-4 text-center text-xs text-slate-400">
                      <Film className="mx-auto mb-1 h-6 w-6 opacity-40" />
                      {activeSc?.title || activeClip?.name || "No frame ready"}
                    </div>
                  );
                })()}
                <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between rounded bg-black/75 px-2 py-1 text-[10px] text-white">
                  <span className="truncate font-semibold">
                    {scenes[finalShotIdx]
                      ? `Sh${scenes[finalShotIdx].shotNumber || scenes[finalShotIdx].sceneNumber}·Sc${scenes[finalShotIdx].sceneNumber}: ${scenes[finalShotIdx].title}`
                      : clips[finalShotIdx]?.name || "Preview"}
                  </span>
                  <span className="ml-2 shrink-0 font-mono text-teal-300">
                    {(scenes[finalShotIdx]?.durationSec || clips[finalShotIdx]?.durationSec || 5).toFixed(1)}s
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setFinalShotIdx((i) => Math.max(0, i - 1))}
                    className="rounded border border-slate-700 bg-slate-900 p-1 text-slate-200 hover:border-teal-500"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFinalPlaying((pl) => !pl)}
                    className="inline-flex items-center gap-1 rounded bg-teal-500 px-3 py-1 text-[11px] font-bold text-slate-950 hover:bg-teal-400"
                  >
                    {finalPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                    {finalPlaying ? "Pause" : "Play Preview"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFinalShotIdx((i) =>
                        Math.min(Math.max(0, (scenes.length || clips.length) - 1), i + 1)
                      )
                    }
                    className="rounded border border-slate-700 bg-slate-900 p-1 text-slate-200 hover:border-teal-500"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
                <span className="font-mono text-[10px] text-amber-300">
                  Total: {totalTimelineSec.toFixed(1)}s
                </span>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 lg:col-span-7">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-slate-200">
                  {language === "bn"
                    ? "ফাইনাল শট ও সিন সিকোয়েন্স (স্টার্ট ফ্রেম ও দৈর্ঘ্যসহ)"
                    : "Final Shot & Scene Sequence (Frames & Lengths)"}
                </div>
                <span className="font-mono text-[10px] text-teal-300">
                  {transitionType === "none" ? "Hard Cut" : `${transitionType} (${transitionDur}s)`}
                </span>
              </div>
              <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                {scenes.length > 0 ? (
                  scenes.map((sc, idx) => {
                    const matchImg = adAssets.find(
                      (a) =>
                        a.shotNumber === (sc.shotNumber || sc.sceneNumber) ||
                        a.sceneNumber === sc.sceneNumber
                    )?.imageUrl;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => {
                          setFinalShotIdx(idx);
                          setFinalPlaying(false);
                        }}
                        className={`overflow-hidden rounded-lg border text-left transition ${
                          idx === finalShotIdx
                            ? "border-teal-400 ring-1 ring-teal-400/50"
                            : "border-slate-800 bg-slate-900 hover:border-slate-600"
                        }`}
                      >
                        <div className="relative h-16 w-full bg-slate-800">
                          {matchImg ? (
                            <img src={matchImg} alt={sc.title} className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full items-center justify-center font-mono text-[9.5px] text-slate-400">
                              Sh{sc.shotNumber || sc.sceneNumber}·Sc{sc.sceneNumber}
                            </div>
                          )}
                          <span className="absolute right-1 top-1 rounded bg-black/75 px-1 font-mono text-[9px] font-bold text-teal-300">
                            {(sc.durationSec || 5).toFixed(1)}s
                          </span>
                        </div>
                        <div className="p-1.5">
                          <div className="font-mono text-[9px] font-bold text-amber-300">
                            Shot {sc.shotNumber || sc.sceneNumber} · Shot {sc.sceneNumber}
                          </div>
                          <div className="truncate text-[10.5px] font-semibold text-slate-200">
                            {sc.title}
                          </div>
                        </div>
                      </button>
                    );
                  })
                ) : (
                  clips.map((c, idx) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setFinalShotIdx(idx);
                        setFinalPlaying(false);
                      }}
                      className={`overflow-hidden rounded-lg border text-left transition ${
                        idx === finalShotIdx
                          ? "border-teal-400 ring-1 ring-teal-400/50"
                          : "border-slate-800 bg-slate-900 hover:border-slate-600"
                      }`}
                    >
                      <div className="relative h-16 w-full bg-slate-800">
                        {c.mediaUrl ? (
                          <img src={c.mediaUrl} alt={c.name} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full items-center justify-center font-mono text-[9.5px] text-slate-400">
                            {c.track}
                          </div>
                        )}
                        <span className="absolute right-1 top-1 rounded bg-black/75 px-1 font-mono text-[9px] font-bold text-teal-300">
                          {c.durationSec.toFixed(1)}s
                        </span>
                      </div>
                      <div className="p-1.5">
                        <div className="truncate text-[10.5px] font-semibold text-slate-200">{c.name}</div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Transitions, Visual Color FX & Audio Effects / Mastering */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* Video Transitions */}
            <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <div className="text-xs font-bold text-teal-300">
                {language === "bn" ? "ভিডিও ট্রানজিশন" : "Video Transitions"}
              </div>
              <select
                value={transitionType}
                onChange={(e) => setTransitionType(e.target.value as typeof transitionType)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
              >
                <option value="none">None (Hard Cut)</option>
                <option value="fade">Cross Dissolve (fade)</option>
                <option value="fadeblack">Fade to Black</option>
                <option value="fadewhite">Dip to White</option>
                <option value="slideleft">Slide Left</option>
                <option value="zoomin">Smooth Zoom Cut</option>
              </select>
              <div className="flex items-center gap-1.5 text-[10.5px] text-slate-400">
                <span>Duration:</span>
                {[0.3, 0.5, 1.0].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setTransitionDur(d)}
                    className={`rounded border px-2 py-0.5 font-mono font-bold ${
                      transitionDur === d
                        ? "border-teal-500 bg-teal-500/20 text-teal-200"
                        : "border-slate-700 bg-slate-900 text-slate-300"
                    }`}
                  >
                    {d}s
                  </button>
                ))}
              </div>
            </div>

            {/* Color / Visual FX */}
            <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <div className="text-xs font-bold text-amber-300">
                {language === "bn" ? "কালার গ্রেড ও ভিজ্যুয়াল FX" : "Color Grade & Visual FX"}
              </div>
              <select
                value={colorFx}
                onChange={(e) => setColorFx(e.target.value as typeof colorFx)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
              >
                <option value="none">Natural (No Filter)</option>
                <option value="teal_orange">Cinematic Teal & Orange</option>
                <option value="film_grain">Warm 35mm Film Grain</option>
                <option value="noir_bw">Classic Noir B&W</option>
                <option value="high_contrast">High-Contrast Drama</option>
                <option value="vignette">Soft Cinema Vignette</option>
              </select>
              <div className="text-[10.5px] text-slate-400">
                {language === "bn"
                  ? "রেন্ডারের সময় সব শটে একসঙ্গে অ্যাপ্লাই হবে।"
                  : "Applied uniformly across all assembled shots."}
              </div>
            </div>

            {/* Audio Effects & Mastering */}
            <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs">
              <div className="mb-1 font-bold text-emerald-300">
                {language === "bn" ? "অডিও ইফেক্ট ও মাস্টারিং" : "Audio Effects & Mastering"}
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-slate-200">
                <input type="checkbox" checked={audioNormalize} onChange={(e) => setAudioNormalize(e.target.checked)} className="accent-emerald-500" />
                Normalize Loudness (-14 LUFS)
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-slate-200">
                <input type="checkbox" checked={audioAutoDuck} onChange={(e) => setAudioAutoDuck(e.target.checked)} className="accent-emerald-500" />
                Music Auto-Ducking under Voice
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-slate-200">
                <input type="checkbox" checked={audioDenoise} onChange={(e) => setAudioDenoise(e.target.checked)} className="accent-emerald-500" />
                Voice Noise Reduction (afftdn)
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-slate-200">
                <input type="checkbox" checked={audioFadeEdges} onChange={(e) => setAudioFadeEdges(e.target.checked)} className="accent-emerald-500" />
                Master Fade In / Out (1s)
              </label>
            </div>
          </div>

          {/* Live Final Mastering FFmpeg Command Preview */}
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[10px] text-teal-200">
            <div className="mb-1 flex items-center justify-between text-[10.5px] font-bold text-slate-300">
              <span>Final Mastering FFmpeg Command Preview</span>
              <button
                type="button"
                onClick={() => {
                  const vfParts = [
                    transitionType !== "none" ? `xfade=transition=${transitionType}:duration=${transitionDur}` : "",
                    colorFx === "noir_bw" ? "hue=s=0" : colorFx === "vignette" ? "vignette" : colorFx === "high_contrast" ? "eq=contrast=1.22:saturation=1.1" : colorFx === "film_grain" ? "noise=alls=8:allf=t" : colorFx === "teal_orange" ? "eq=contrast=1.12:saturation=1.18" : "",
                    subtitleBurnMode === "hard" ? "subtitles=subtitles_bn.srt:force_style='FontName=Noto Sans Bengali,FontSize=21'" : "",
                  ].filter(Boolean).join(",");
                  const afParts = [
                    audioDenoise ? "afftdn" : "",
                    audioNormalize ? "loudnorm=I=-14:TP=-1.5:LRA=11" : "",
                    audioFadeEdges ? "afade=t=in:st=0:d=1" : "",
                  ].filter(Boolean).join(",");
                  const cmd = `ffmpeg -i assembled_timeline.mp4${subtitleBurnMode === "soft" ? " -i subtitles_bn.srt" : ""}${vfParts ? ` -vf "${vfParts}"` : ""}${afParts ? ` -af "${afParts}"` : ""} -c:v libx264 -crf ${crf} -r ${fps} -s ${width}x${height} ${outputFile}`;
                  navigator.clipboard?.writeText(cmd);
                  setScriptLog(`[Copied Final FFmpeg Command]
${cmd}`);
                }}
                className="rounded border border-teal-500/40 bg-teal-500/15 px-2 py-0.5 text-[10px] text-teal-200 hover:bg-teal-500/25"
              >
                Copy Command
              </button>
            </div>
            <div className="break-all text-slate-400">
              Transition: {transitionType} ({transitionDur}s) · Color FX: {colorFx} · Audio: {[audioNormalize ? "-14 LUFS" : "", audioAutoDuck ? "Ducking" : "", audioDenoise ? "Denoise" : "", audioFadeEdges ? "Fade" : ""].filter(Boolean).join(", ") || "Bypass"} · Subs: {subtitleBurnMode.toUpperCase()}
            </div>
          </div>

          {/* Subtitle Merge Mode + Checklist */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <div className="text-xs font-bold text-slate-200">
                {language === "bn" ? "সাবটাইটেল এক্সপোর্ট মোড" : "Subtitle Export Mode"}
              </div>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: "hard", label: language === "bn" ? "Hard Burn-In (Reels/Shorts)" : "Hard Burn-In (Reels/Shorts)" },
                    { id: "soft", label: language === "bn" ? "Soft Track (On/Off)" : "Soft Track (On/Off)" },
                    { id: "none", label: language === "bn" ? "সাবটাইটেল ছাড়া" : "No Subtitles" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSubtitleBurnMode(opt.id)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                      subtitleBurnMode === opt.id
                        ? "border-teal-500 bg-teal-500/20 text-teal-200"
                        : "border-slate-700 bg-slate-900 text-slate-300"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs">
              <div className="font-bold text-slate-200">
                {language === "bn" ? "ফাইনাল চেকলিস্ট" : "Pre-Export Checklist"}
              </div>
              <div className="flex items-center gap-2 text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{clips.length > 0 ? `${clips.length} clips placed on timeline` : "Add clips in Multi-Track Editor"}</span>
              </div>
              <div className="flex items-center gap-2 text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{markers.length} timeline marker(s) set</span>
              </div>
              <div className="flex items-center gap-2 text-teal-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Output file: <code className="font-mono">{outputFile}</code></span>
              </div>
            </div>
          </div>

          {scriptLog && (
            <div className="rounded-xl border border-teal-500/30 bg-slate-950 p-3">
              <div className="mb-1 text-[11px] font-bold text-teal-300">FFmpeg / Final Render Log</div>
              <pre className="max-h-40 overflow-auto whitespace-pre-wrap font-mono text-[10.5px] text-slate-300">{scriptLog}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
