import React from "react";
import { Trash2, Film, Volume2, Scissors, ZoomIn, ZoomOut, Flag, Magnet, VolumeX, Maximize2, Activity, Wand2 } from "lucide-react";
import { TRACK_META } from "./editorHelpers";

export const EditorTimeline: React.FC<any> = ({
  addMarkerAtPlayhead,
  attachEffectToClip,
  audioClipGain,
  audioDenoise,
  audioNormalize,
  clipEffectsMap,
  clips,
  colorFx,
  deleteSelectedClip,
  detectTimelineSilences,
  dragActionRef,
  dragOverTrack,
  fitTimelineZoom,
  handleTrackDrop,
  height,
  markers,
  multiSelectedIds,
  mutedAudioClipIds,
  playheadSec,
  pxPerSec,
  rulerTicks,
  selectedClip,
  selectedClipId,
  setAudioClipGain,
  setAudioDenoise,
  setAudioNormalize,
  setColorFx,
  setDragOverTrack,
  setMarkers,
  setMultiSelectedIds,
  setPlayheadSec,
  setPxPerSec,
  setSelectedClipId,
  setSnapEnabled,
  setTransitionType,
  snapEnabled,
  splitSelectedAtPlayhead,
  timelineWidthPx,
  toggleSelectedAudioMute,
  totalTimelineSec,
  transitionType,
  waveformBarsForClip,
  width,
}) => {
  return (
    <>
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
              onClick={() => setSnapEnabled((v: any) => !v)}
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
                setAudioNormalize((v: any) => !v);
                setAudioDenoise((v: any) => !v);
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
              onClick={() => setPxPerSec((z: any) => Math.max(16, z - 10))}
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
              onClick={() => setPxPerSec((z: any) => Math.min(120, z + 10))}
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
                {rulerTicks.map((sec: any) => (
                  <div
                    key={sec}
                    className="absolute bottom-0 top-1 border-l border-slate-700 pl-1 font-mono text-[9px] text-slate-400"
                    style={{ left: `${sec * pxPerSec}px` }}
                  >
                    {sec}s
                  </div>
                ))}
                {markers.map((mk: any) => (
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
              const trackClips = clips.filter((c: any) => c.track === track.id);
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

                    {trackClips.map((clip: any) => {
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
                              {waveformBarsForClip(clip.id, widthPx).map((hPct: any, wi: number) => (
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

    </>
  );
};
