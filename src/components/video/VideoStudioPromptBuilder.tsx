import { Clapperboard } from "lucide-react";
import React from "react";
import { Copy, Check, Save, Wallet, FolderOpen, Sparkles, Sliders } from "lucide-react";
import { formatMoney } from "../../utils/currency";
import { VIDEO_STYLE_PRESETS } from "../../utils/studioPresets";

export const VideoStudioPromptBuilder: React.FC<any> = ({
  currency,
  activePreset,
  aspectRatio,
  assembledPrompt,
  bn,
  copiedId,
  currentEstimatedCostUsd,
  durationSec,
  externalNote,
  handleApplyPreset,
  handleCopy,
  handleSaveOrQueue,
  motionPrompt,
  nextMeta,
  resolution,
  selectedModelMeta,
  selectedPresetId,
  selectedProvider,
  setAspectRatio,
  setDurationSec,
  setExternalNote,
  setMotionPrompt,
  setResolution,
  setShowVideoConfig,
  setVideoConfig,
  setVideoPositiveCues,
  showVideoConfig,
  videoConfig,
  videoPositiveCues,
}) => {
  return (
    <>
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
              onClick={() => setShowVideoConfig((v: any) => !v)}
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
                      onChange={(e) => setVideoConfig((c: any) => ({ ...c, fps: Number(e.target.value) }))}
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
                      onChange={(e) => setVideoConfig((c: any) => ({ ...c, motionStrength: Number(e.target.value) }))}
                      className="mt-1.5 w-full accent-teal-400"
                    />
                  </label>
                </div>
                <label className="block text-[10px] text-slate-400">
                  {bn ? "গ্রাফিক্যাল / মোশন নেগেটিভ প্রম্পট (শুধু রেন্ডার এরর — ক্যারেক্টার লুক ফিচার নয়)" : "Graphical / Motion Negative Prompt (artifacts only — NOT character look traits)"}
                  <input
                    type="text"
                    value={videoConfig.negativePrompt}
                    onChange={(e) => setVideoConfig((c: any) => ({ ...c, negativePrompt: e.target.value }))}
                    className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-200"
                  />
                </label>
                <label className="block text-[10px] text-emerald-300">
                  {bn ? "পজিটিভ ভিডিও কোয়ালিটি পয়েন্টস (কাস্টমাইজ করা যাবে)" : "Positive Video Quality Cues (customizable)"}
                  <input
                    type="text"
                    value={videoPositiveCues}
                    onChange={(e) => setVideoPositiveCues(e.target.value)}
                    className="mt-0.5 w-full rounded border border-emerald-500/35 bg-slate-950 px-2 py-1 text-[11px] text-emerald-100"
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

    </>
  );
};
