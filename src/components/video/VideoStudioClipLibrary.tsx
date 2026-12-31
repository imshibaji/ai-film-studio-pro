import React from "react";
import { Film, Copy, Check, Trash2, Upload, Link2, FolderOpen, RotateCcw, Play, ArrowRight, Mic, Volume2 } from "lucide-react";
import { pad2 } from "./videoStudioHelpers";
import { formatMoney } from "../../utils/currency";

export const VideoStudioClipLibrary: React.FC<any> = ({
  currency,
  activeFolderFilter,
  aspectRatio,
  bn,
  clipAudioInputRefs,
  clipEndFrameInputRefs,
  clipVideoInputRefs,
  clips,
  copiedId,
  durationSec,
  filteredClips,
  handleAttachAudioToClip,
  handleAttachEndFrameToClip,
  handleAttachVideoToClip,
  handleCopy,
  handleReusePrompt,
  handleUseEndFrameAsNextStart,
  lipSyncEnabled,
  lipSyncEngine,
  resolution,
  setActiveFolderFilter,
  setClips,
  uniqueFolders,
}) => {
  return (
    <>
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
              {uniqueFolders.map((folder: any) => {
                const shortLabel = folder.replace("05_video_clips/raw_clips/", "");
                const count = clips.filter((c: any) => c.folderPath === folder).length;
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
            {filteredClips.map((clip: any) => (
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
                      setClips((prev: any) => prev.filter((x: any) => x.id !== clip.id))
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
    </>
  );
};
