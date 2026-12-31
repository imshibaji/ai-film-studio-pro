import React, { useEffect, useMemo, useRef, useState } from "react";
import { usePersistedState } from "../hooks/usePersistedState";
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


import { AppliedClipEffect, EFFECT_LIBRARY_PRESETS, VideoEditorViewProps, TRACK_META, getTrackMeta, formatFileSize, probeMediaDuration } from "./editor/editorHelpers";
import { EditorMediaEffectsPane } from "./editor/EditorMediaEffectsPane";
import { EditorPreviewMonitor } from "./editor/EditorPreviewMonitor";
import { EditorInspectorPane } from "./editor/EditorInspectorPane";
import { EditorTimeline } from "./editor/EditorTimeline";
import { EditorFinalStudioTab } from "./editor/EditorFinalStudioTab";
import { EditorHeaderBar } from "./editor/EditorHeaderBar";
import { EditorTabSwitcher } from "./editor/EditorTabSwitcher";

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
  const [selectedClipId, setSelectedClipId] = usePersistedState<string | null>(
    "afas_ved_selected_clip_v1",
    clips[0]?.id || null
  );
  const [multiSelectedIds, setMultiSelectedIds] = useState<string[]>([]);
  const [playheadSec, setPlayheadSec] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [pxPerSec, setPxPerSec] = useState<number>(48);
  const [editorTab, setEditorTab] = usePersistedState<"multitrack" | "srt" | "final">("afas_ved_tab_v1", "multitrack");
  const [activeSceneFilter, setActiveSceneFilter] = usePersistedState<string>("afas_ved_scene_filter_v1", "ALL");
  const [showShotsGrid, setShowShotsGrid] = useState<boolean>(false);
  const [subtitleBurnMode, setSubtitleBurnMode] = usePersistedState<"soft" | "hard" | "none">("afas_ved_sub_mode_v1", "hard");
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [transitionType, setTransitionType] = useState<"none" | "fade" | "fadeblack" | "fadewhite" | "slideleft" | "zoomin">("fade");
  const [transitionDur, setTransitionDur] = useState<number>(0.5);
  const [colorFx, setColorFx] = useState<"none" | "teal_orange" | "film_grain" | "noir_bw" | "high_contrast" | "vignette">("none");
  const [audioNormalize, setAudioNormalize] = useState<boolean>(true);
  const [audioDenoise, setAudioDenoise] = useState<boolean>(false);
  const [audioAutoDuck, setAudioAutoDuck] = useState<boolean>(true);
  const [audioFadeEdges, setAudioFadeEdges] = useState<boolean>(true);
  const [leftLibTab, setLeftLibTab] = usePersistedState<"media" | "effects">("afas_ved_left_tab_v1", "media");
  const [effectCatFilter, setEffectCatFilter] = usePersistedState<"all" | "transition" | "vfx" | "audio">("afas_ved_fx_cat_v1", "all");
  const [clipEffectsMap, setClipEffectsMap] = useState<Record<string, AppliedClipEffect[]>>({});
  const [finalPlaying, setFinalPlaying] = useState<boolean>(false);
  const [finalShotIdx, setFinalShotIdx] = usePersistedState<number>("afas_ved_final_shot_idx_v1", 0);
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

      <EditorHeaderBar clips={clips} dict={dict} downloadAssembleScript={downloadAssembleScript} fps={fps} handleRunFfmpeg={handleRunFfmpeg} height={height} runningFfmpeg={runningFfmpeg} setShowScriptModal={setShowScriptModal} showScriptModal={showScriptModal} width={width} />

      <EditorTabSwitcher activeSceneFilter={activeSceneFilter} editorTab={editorTab} language={language} scenes={scenes} setActiveSceneFilter={setActiveSceneFilter} setEditorTab={setEditorTab} setPlayheadSec={setPlayheadSec} setShowShotsGrid={setShowShotsGrid} showShotsGrid={showShotsGrid} totalTimelineSec={totalTimelineSec} />

      {editorTab === "multitrack" && (
        <div className="space-y-3">


      {/* Top 3-Pane Real NLE Workspace */}
      <div className="grid gap-4 xl:grid-cols-12">
          <EditorMediaEffectsPane addAssetToTrack={addAssetToTrack} allRealLibraryAssets={allRealLibraryAssets} attachEffectToClip={attachEffectToClip} createRealTitlePreset={createRealTitlePreset} effectCatFilter={effectCatFilter} fileInputRef={fileInputRef} handleLibraryDragStart={handleLibraryDragStart} height={height} ingestFiles={ingestFiles} isLibraryDragOver={isLibraryDragOver} language={language} leftLibTab={leftLibTab} removeMediaAsset={removeMediaAsset} selectedClip={selectedClip} setEffectCatFilter={setEffectCatFilter} setIsLibraryDragOver={setIsLibraryDragOver} setLeftLibTab={setLeftLibTab} />

          <EditorPreviewMonitor activeTextClips={activeTextClips} activeV1Clip={activeV1Clip} activeV2Clip={activeV2Clip} clips={clips} fps={fps} frameStepSec={frameStepSec} handleExtractLastFrame={handleExtractLastFrame} handleRedo={handleRedo} handleUndo={handleUndo} height={height} isPlaying={isPlaying} jumpNextClip={jumpNextClip} jumpPrevClip={jumpPrevClip} language={language} playbackRate={playbackRate} playheadSec={playheadSec} redoStack={redoStack} runningFfmpeg={runningFfmpeg} selectedClip={selectedClip} setIsPlaying={setIsPlaying} setPlaybackRate={setPlaybackRate} setPlayheadSec={setPlayheadSec} setScriptLog={setScriptLog} totalTimelineSec={totalTimelineSec} undoStack={undoStack} videoRef={videoRef} width={width} />

          <EditorInspectorPane clipEffectsMap={clipEffectsMap} crf={crf} deleteSelectedClip={deleteSelectedClip} fps={fps} height={height} language={language} outputFile={outputFile} selectedClip={selectedClip} setClipEffectsMap={setClipEffectsMap} setCrf={setCrf} setFps={setFps} setHeight={setHeight} setLeftLibTab={setLeftLibTab} setOutputFile={setOutputFile} setWidth={setWidth} updateSelectedClip={updateSelectedClip} width={width} />
      </div>

          <EditorTimeline addMarkerAtPlayhead={addMarkerAtPlayhead} attachEffectToClip={attachEffectToClip} audioClipGain={audioClipGain} audioDenoise={audioDenoise} audioNormalize={audioNormalize} clipEffectsMap={clipEffectsMap} clips={clips} colorFx={colorFx} deleteSelectedClip={deleteSelectedClip} detectTimelineSilences={detectTimelineSilences} dragActionRef={dragActionRef} dragOverTrack={dragOverTrack} fitTimelineZoom={fitTimelineZoom} handleTrackDrop={handleTrackDrop} height={height} markers={markers} multiSelectedIds={multiSelectedIds} mutedAudioClipIds={mutedAudioClipIds} playheadSec={playheadSec} pxPerSec={pxPerSec} rulerTicks={rulerTicks} selectedClip={selectedClip} selectedClipId={selectedClipId} setAudioClipGain={setAudioClipGain} setAudioDenoise={setAudioDenoise} setAudioNormalize={setAudioNormalize} setColorFx={setColorFx} setDragOverTrack={setDragOverTrack} setMarkers={setMarkers} setMultiSelectedIds={setMultiSelectedIds} setPlayheadSec={setPlayheadSec} setPxPerSec={setPxPerSec} setSelectedClipId={setSelectedClipId} setSnapEnabled={setSnapEnabled} setTransitionType={setTransitionType} snapEnabled={snapEnabled} splitSelectedAtPlayhead={splitSelectedAtPlayhead} timelineWidthPx={timelineWidthPx} toggleSelectedAudioMute={toggleSelectedAudioMute} totalTimelineSec={totalTimelineSec} transitionType={transitionType} waveformBarsForClip={waveformBarsForClip} width={width} />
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

          <EditorFinalStudioTab adAssets={adAssets} audioAutoDuck={audioAutoDuck} audioDenoise={audioDenoise} audioFadeEdges={audioFadeEdges} audioNormalize={audioNormalize} clips={clips} colorFx={colorFx} crf={crf} downloadAssembleScript={downloadAssembleScript} editorTab={editorTab} finalPlaying={finalPlaying} finalShotIdx={finalShotIdx} fps={fps} handleRunFfmpeg={handleRunFfmpeg} height={height} language={language} markers={markers} outputFile={outputFile} runningFfmpeg={runningFfmpeg} scenes={scenes} scriptLog={scriptLog} setAudioAutoDuck={setAudioAutoDuck} setAudioDenoise={setAudioDenoise} setAudioFadeEdges={setAudioFadeEdges} setAudioNormalize={setAudioNormalize} setColorFx={setColorFx} setFinalPlaying={setFinalPlaying} setFinalShotIdx={setFinalShotIdx} setScriptLog={setScriptLog} setSubtitleBurnMode={setSubtitleBurnMode} setTransitionDur={setTransitionDur} setTransitionType={setTransitionType} subtitleBurnMode={subtitleBurnMode} totalTimelineSec={totalTimelineSec} transitionDur={transitionDur} transitionType={transitionType} width={width} />
    </div>
  );
};
