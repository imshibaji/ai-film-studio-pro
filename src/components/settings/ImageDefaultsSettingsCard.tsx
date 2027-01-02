import React, { useState } from "react";
import { Image as ImageIcon, RotateCcw, Sparkles, Check, Eraser } from "lucide-react";
import {
  CLEAN_DEFAULT_NEGATIVE_PROMPT,
  IMAGE_DEFAULT_PRESETS,
  ImageGenDefaults,
  loadImageDefaults,
  resetImageDefaults,
  saveImageDefaults,
} from "../../utils/imageDefaults";

interface Props {
  language: "en" | "bn";
}

const SIZE_OPTIONS = [
  { value: "768x1024", label: "768×1024 (Portrait 3:4)" },
  { value: "832x1216", label: "832×1216 (SDXL Portrait)" },
  { value: "1024x1024", label: "1024×1024 (Square 1:1)" },
  { value: "1216x704", label: "1216×704 (Widescreen 16:9)" },
  { value: "1024x576", label: "1024×576 (Fast 16:9)" },
  { value: "576x1024", label: "576×1024 (Reels 9:16)" },
];

export const ImageDefaultsSettingsCard: React.FC<Props> = ({ language }) => {
  const bn = language === "bn";
  const [cfg, setCfg] = useState<ImageGenDefaults>(() => loadImageDefaults());
  const [savedFlag, setSavedFlag] = useState(false);

  const update = (patch: Partial<ImageGenDefaults>) => {
    setCfg((prev) => {
      const next = { ...prev, ...patch };
      saveImageDefaults(next);
      return next;
    });
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 1200);
  };

  const handleReset = () => {
    const fresh = resetImageDefaults();
    setCfg(fresh);
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 1200);
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/15 text-teal-300 border border-teal-500/30">
            <ImageIcon className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">
              {bn
                ? "ইমেজ জেনারেশন ডিফল্ট ও নেগেটিভ প্রম্পট"
                : "Image Generation Defaults & Negative Prompt"}
            </h3>
            <p className="text-xs text-slate-400">
              {bn
                ? "ভুল অ্যানাটমি, ব্লার ও ওয়াটারমার্ক কমাতে গ্লোবাল ডিফল্ট — স্টুডিও থেকে যেকোনো সময় ওভাররাইট করা যাবে।"
                : "Global defaults to reduce artifacts & bad anatomy — can be overridden per image in the studio."}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {savedFlag && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[11px] text-emerald-300">
              <Check className="h-3 w-3" />
              {bn ? "সেভড" : "Saved"}
            </span>
          )}
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700"
          >
            <RotateCcw className="h-3 w-3" />
            {bn ? "রিসেট" : "Reset"}
          </button>
        </div>
      </div>

      {/* 1-click presets */}
      <div>
        <div className="text-[11px] font-medium uppercase tracking-wide text-slate-400 mb-2 flex items-center gap-1.5">
          <Sparkles className="h-3 w-3 text-teal-400" />
          {bn ? "১-ক্লিক ডিফল্ট প্রিসেট" : "1-Click Default Presets"}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {IMAGE_DEFAULT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => update(preset.values)}
              className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-left hover:border-teal-500/50 hover:bg-teal-500/10 transition-colors"
            >
              <div className="text-xs font-semibold text-slate-100">
                {bn ? preset.labelBn : preset.labelEn}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {bn ? preset.descBn : preset.descEn}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Auto-apply toggle */}
      <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={cfg.autoApplyToStudio}
          onChange={(e) => update({ autoApplyToStudio: e.target.checked })}
          className="rounded border-slate-600 bg-slate-900 text-teal-500 focus:ring-teal-500"
        />
        {bn
          ? "ইমেজ স্টুডিওতে খালি ঘর থাকলে এই গ্লোবাল ডিফল্ট অটো-অ্যাপ্লাই করুন (স্টুডিওতে লিখলে ওভাররাইট হবে)"
          : "Auto-apply these global defaults when Image Studio fields are blank (manual studio edits override them)"}
      </label>

      {/* Default Negative Prompt */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-slate-200">
            {bn ? "গ্লোবাল নেগেটিভ প্রম্পট (Default Negative Prompt)" : "Global Default Negative Prompt"}
          </label>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => update({ negativePrompt: CLEAN_DEFAULT_NEGATIVE_PROMPT })}
              className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] text-teal-300 hover:bg-slate-700"
            >
              {bn ? "ক্লিন অ্যানাটমি স্যাম্পল" : "Clean Anatomy Sample"}
            </button>
            <button
              type="button"
              onClick={() => update({ negativePrompt: "" })}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300 hover:bg-slate-700"
            >
              <Eraser className="h-2.5 w-2.5" />
              {bn ? "ক্লিয়ার" : "Clear"}
            </button>
          </div>
        </div>
        <textarea
          rows={3}
          value={cfg.negativePrompt}
          onChange={(e) => update({ negativePrompt: e.target.value })}
          placeholder="deformed, extra limbs, extra fingers, blurry, watermark..."
          className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-teal-500 focus:outline-none"
        />
      </div>

      {/* Default Positive Quality Cues */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-slate-200">
            {bn ? "গ্লোবাল পজিটিভ কোয়ালিটি কিউ (Optional Quality Suffix)" : "Global Positive Quality Cues (Optional Suffix)"}
          </label>
          <button
            type="button"
            onClick={() => update({ positiveSuffix: "" })}
            className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300 hover:bg-slate-700"
          >
            {bn ? "ক্লিয়ার" : "Clear"}
          </button>
        </div>
        <textarea
          rows={2}
          value={cfg.positiveSuffix}
          onChange={(e) => update({ positiveSuffix: e.target.value })}
          placeholder="sharp focus, natural skin texture, detailed lighting..."
          className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-teal-500 focus:outline-none"
        />
      </div>

      {/* Numeric defaults */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-1">
        <div className="col-span-2 sm:col-span-2">
          <label className="block text-[11px] text-slate-400 mb-1">
            {bn ? "ডিফল্ট সাইজ" : "Default Size"}
          </label>
          <select
            value={cfg.size}
            onChange={(e) => update({ size: e.target.value })}
            className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
          >
            {SIZE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">
            {bn ? "Steps" : "Steps"}
          </label>
          <input
            type="number"
            min={1}
            max={100}
            value={cfg.steps}
            onChange={(e) => update({ steps: Math.max(1, Math.min(100, Number(e.target.value) || 20)) })}
            className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">
            {bn ? "CFG / Guidance" : "CFG / Guidance"}
          </label>
          <input
            type="number"
            min={1}
            max={20}
            step={0.1}
            value={cfg.cfgScale}
            onChange={(e) => update({ cfgScale: Math.max(1, Math.min(20, Number(e.target.value) || 6)) })}
            className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">
            {bn ? "Seed (খালি=র‍্যান্ডম)" : "Seed (blank=random)"}
          </label>
          <input
            type="text"
            value={cfg.seed}
            onChange={(e) => update({ seed: e.target.value.replace(/[^0-9]/g, "") })}
            placeholder="Random"
            className="w-full rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-teal-500 focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
};
