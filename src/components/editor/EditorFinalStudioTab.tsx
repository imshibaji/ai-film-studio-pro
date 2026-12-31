import React from "react";
import { Play, Pause, Download, Film, Loader2, ChevronLeft, ChevronRight, Subtitles, CheckCircle2, Clapperboard } from "lucide-react";
import { t } from "../../utils/i18n";

export const EditorFinalStudioTab: React.FC<any> = ({
  adAssets = [],
  audioAutoDuck,
  audioDenoise,
  audioFadeEdges,
  audioNormalize,
  clips,
  colorFx,
  crf,
  downloadAssembleScript,
  editorTab,
  finalPlaying,
  finalShotIdx,
  fps,
  handleRunFfmpeg,
  height,
  language,
  markers,
  outputFile,
  runningFfmpeg,
  scenes,
  scriptLog,
  setAudioAutoDuck,
  setAudioDenoise,
  setAudioFadeEdges,
  setAudioNormalize,
  setColorFx,
  setFinalPlaying,
  setFinalShotIdx,
  setScriptLog,
  setSubtitleBurnMode,
  setTransitionDur,
  setTransitionType,
  subtitleBurnMode,
  totalTimelineSec,
  transitionDur,
  transitionType,
  width,
}) => {
  return (
    <>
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
                        (a: any) =>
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
                    onClick={() => setFinalShotIdx((i: any) => Math.max(0, i - 1))}
                    className="rounded border border-slate-700 bg-slate-900 p-1 text-slate-200 hover:border-teal-500"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFinalPlaying((pl: any) => !pl)}
                    className="inline-flex items-center gap-1 rounded bg-teal-500 px-3 py-1 text-[11px] font-bold text-slate-950 hover:bg-teal-400"
                  >
                    {finalPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                    {finalPlaying ? "Pause" : "Play Preview"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFinalShotIdx((i: any) =>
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
                  scenes.map((sc: any, idx: number) => {
                    const matchImg = adAssets.find(
                      (a: any) =>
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
                  clips.map((c: any, idx: number) => (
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
    </>
  );
};
