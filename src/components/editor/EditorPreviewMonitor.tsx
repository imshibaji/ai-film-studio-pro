import React from "react";
import { Play, Pause, Camera, Film, SkipBack, SkipForward, ChevronLeft, ChevronRight, Undo2, Redo2 } from "lucide-react";

export const EditorPreviewMonitor: React.FC<any> = ({
  activeTextClips,
  activeV1Clip,
  activeV2Clip,
  clips,
  fps,
  frameStepSec,
  handleExtractLastFrame,
  handleRedo,
  handleUndo,
  height,
  isPlaying,
  jumpNextClip,
  jumpPrevClip,
  language,
  playbackRate,
  playheadSec,
  redoStack,
  runningFfmpeg,
  selectedClip,
  setIsPlaying,
  setPlaybackRate,
  setPlayheadSec,
  setScriptLog,
  totalTimelineSec,
  undoStack,
  videoRef,
  width,
}) => {
  return (
    <>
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
            {activeTextClips.map((ov: any) => (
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
                onClick={() => setPlayheadSec((s: any) => Math.max(0, s - 5))}
                className="rounded-md border border-slate-700 bg-slate-950 px-1 py-1 font-mono text-[9.5px] font-bold text-slate-300 hover:border-teal-500/50"
                title="Back 5 seconds"
              >
                -5s
              </button>
              <button
                type="button"
                onClick={() => setPlayheadSec((s: any) => Math.max(0, s - frameStepSec))}
                className="rounded-md border border-slate-700 bg-slate-950 p-1 text-slate-300 hover:border-teal-500/50"
                title="Previous Frame (-1F)"
              >
                <ChevronLeft className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setIsPlaying((pl: any) => !pl)}
                className="inline-flex items-center gap-1 rounded-md bg-teal-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-teal-400"
                title="Play / Pause (Space)"
              >
                {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                {isPlaying ? "Pause" : "Play"}
              </button>
              <button
                type="button"
                onClick={() => setPlayheadSec((s: any) => Math.min(totalTimelineSec, s + frameStepSec))}
                className="rounded-md border border-slate-700 bg-slate-950 p-1 text-slate-300 hover:border-teal-500/50"
                title="Next Frame (+1F)"
              >
                <ChevronRight className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setPlayheadSec((s: any) => Math.min(totalTimelineSec, s + 5))}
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
    </>
  );
};
