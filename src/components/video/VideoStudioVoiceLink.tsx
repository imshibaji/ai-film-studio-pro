import React from "react";
import { Upload, Mic, Volume2 } from "lucide-react";
import { LipSyncEngine, LIP_SYNC_ENGINES } from "./videoStudioHelpers";

export const VideoStudioVoiceLink: React.FC<any> = ({
  audioUploadRef,
  bn,
  displayedAudioTracks,
  durationSec,
  handleVoiceAudioUpload,
  lipSyncEnabled,
  lipSyncEngine,
  matchingAudioTracks,
  resolvedLinkedAudio,
  savedAudioTracks,
  selectedAudioTrackId,
  setCustomAudioDurationSec,
  setCustomAudioLabel,
  setCustomAudioUrl,
  setDurationSec,
  setLipSyncEnabled,
  setLipSyncEngine,
  setSelectedAudioTrackId,
  setShowAllAudioTracks,
  showAllAudioTracks,
}) => {
  return (
    <>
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
                onClick={() => setShowAllAudioTracks((v: any) => !v)}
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
                const found = savedAudioTracks.find((a: any) => a.id === tid);
                if (found?.durationSec) {
                  setDurationSec(Math.min(15, Math.max(3, Math.round(found.durationSec))));
                }
              }}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">
                {bn ? "— কোনো অডিও লিঙ্ক নেই (সাইলেন্ট/অ্যাম্বিয়েন্ট) —" : "— No Linked Audio (Silent / Ambient) —"}
              </option>
              {displayedAudioTracks.map((t: any) => (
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

    </>
  );
};
