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

  const update = (patch: Partial<ImageGenDefaults>) => {
    setCfg((prev) => {
      const next = { ...prev, ...patch };
      saveImageDefaults(next);
      return next;
    });
  };

  const handleReset = () => {
    const fresh = resetImageDefaults();
    setCfg(fresh);
  };

  const isApplied = Boolean(cfg.autoApplyToStudio);

  return (
    <div className="theme-surface space-y-4 rounded-2xl border p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="theme-accent-badge flex h-9 w-9 items-center justify-center rounded-xl">
            <ImageIcon className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="theme-text text-sm font-semibold">
              {bn
                ? "ইমেজ জেনারেশন ডিফল্ট ও নেগেটিভ প্রম্পট"
                : "Image Generation Defaults & Negative Prompt"}
            </h3>
            <p className="theme-text-subtle text-xs">
              {bn
                ? "ভুল অ্যানাটমি, ব্লার ও ওয়াটারমার্ক কমাতে গ্লোবাল ডিফল্ট — স্টুডিও থেকে যেকোনো সময় ওভাররাইট করা যাবে।"
                : "Global defaults to reduce artifacts & bad anatomy — can be overridden per image in the studio."}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              isApplied
                ? "theme-positive-box theme-positive-label"
                : "theme-surface-inset theme-text-subtle border"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isApplied ? "bg-success" : "bg-current opacity-40"
              }`}
            />
            {isApplied
              ? bn
                ? "অ্যাপ্লাইড (চালু)"
                : "Applied (ON)"
              : bn
              ? "অ্যাপ্লাই নেই (বন্ধ)"
              : "Not Applied (OFF)"}
          </span>
          <button
            type="button"
            onClick={handleReset}
            className="theme-btn-icon inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs"
          >
            <RotateCcw className="h-3 w-3" />
            {bn ? "রিসেট" : "Reset"}
          </button>
        </div>
      </div>

      {/* Clear Auto-Apply Checkbox Card */}
      <label
        className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 transition ${
          isApplied
            ? "theme-positive-box"
            : "theme-surface-inset theme-border opacity-90 hover:opacity-100"
        }`}
      >
        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={isApplied}
            onChange={(e) => update({ autoApplyToStudio: e.target.checked })}
            className="sr-only"
          />
          <span
            aria-hidden="true"
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition ${
              isApplied
                ? "border-primary bg-primary text-primary-content"
                : "theme-surface-alt theme-border"
            }`}
          >
            {isApplied && <Check className="h-3.5 w-3.5 stroke-[3]" />}
          </span>
          <div className="space-y-0.5">
            <p className="text-xs font-bold">
              {bn
                ? "ইমেজ স্টুডিওতে এই গ্লোবাল ডিফল্টগুলো অটো-অ্যাপ্লাই করুন"
                : "Auto-apply these global defaults to Image Studio"}
            </p>
            <p className="text-[10.5px] opacity-80">
              {isApplied
                ? bn
                  ? "চেক করা আছে — খালি ঘরগুলোতে এই ডিফল্টগুলো এখন সক্রিয়ভাবে অ্যাপ্লাই হবে (স্টুডিওতে লিখলে ওভাররাইট হবে)।"
                  : "Checked — these defaults are actively applied when Image Studio fields are blank."
                : bn
                ? "চেক তুলে নেওয়া আছে — এই ডিফল্টগুলো এখন অ্যাপ্লাই হবে না; শুধু ইমেজ স্টুডিওর নিজের ভ্যালু ব্যবহার হবে।"
                : "Unchecked — these defaults will NOT be applied; only Image Studio fields are used."}
            </p>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
            isApplied
              ? "bg-primary text-primary-content"
              : "theme-surface-alt theme-text-subtle border theme-border"
          }`}
        >
          {isApplied ? (bn ? "চালু" : "ON") : bn ? "বন্ধ" : "OFF"}
        </span>
      </label>

      {/* 1-click presets */}
      <div>
        <div className="theme-text-subtle mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide">
          <Sparkles className="theme-accent-text h-3 w-3" />
          {bn ? "১-ক্লিক ডিফল্ট প্রিসেট" : "1-Click Default Presets"}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {IMAGE_DEFAULT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => update(preset.values)}
              className="theme-surface-inset theme-border rounded-xl border px-3 py-2 text-left transition hover:border-primary"
            >
              <div className="theme-text text-xs font-semibold">
                {bn ? preset.labelBn : preset.labelEn}
              </div>
              <div className="theme-text-subtle mt-0.5 text-[10px]">
                {bn ? preset.descBn : preset.descEn}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Default Negative Prompt */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="theme-text text-xs font-medium">
            {bn ? "গ্লোবাল নেগেটিভ প্রম্পট (Default Negative Prompt)" : "Global Default Negative Prompt"}
          </label>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => update({ negativePrompt: CLEAN_DEFAULT_NEGATIVE_PROMPT })}
              className="theme-btn-icon rounded-md px-2 py-0.5 text-[10px]"
            >
              {bn ? "ক্লিন অ্যানাটমি স্যাম্পল" : "Clean Anatomy Sample"}
            </button>
            <button
              type="button"
              onClick={() => update({ negativePrompt: "" })}
              className="theme-btn-icon inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px]"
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
          className="theme-surface-inset theme-text w-full rounded-xl border px-3 py-2 text-xs focus:border-primary focus:outline-none"
        />
      </div>

      {/* Default Positive Quality Cues */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="theme-text text-xs font-medium">
            {bn ? "গ্লোবাল পজিটিভ কোয়ালিটি কিউ (Optional Quality Suffix)" : "Global Positive Quality Cues (Optional Suffix)"}
          </label>
          <button
            type="button"
            onClick={() => update({ positiveSuffix: "" })}
            className="theme-btn-icon rounded-md px-2 py-0.5 text-[10px]"
          >
            {bn ? "ক্লিয়ার" : "Clear"}
          </button>
        </div>
        <textarea
          rows={2}
          value={cfg.positiveSuffix}
          onChange={(e) => update({ positiveSuffix: e.target.value })}
          placeholder="sharp focus, natural skin texture, detailed lighting..."
          className="theme-surface-inset theme-text w-full rounded-xl border px-3 py-2 text-xs focus:border-primary focus:outline-none"
        />
      </div>

      {/* Numeric defaults */}
      <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-5">
        <div className="col-span-2 sm:col-span-2">
          <label className="theme-text-subtle mb-1 block text-[11px]">
            {bn ? "ডিফল্ট সাইজ" : "Default Size"}
          </label>
          <select
            value={cfg.size}
            onChange={(e) => update({ size: e.target.value })}
            className="theme-surface-inset theme-text w-full rounded-lg border px-2.5 py-1.5 text-xs focus:border-primary focus:outline-none"
          >
            {SIZE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="theme-text-subtle mb-1 block text-[11px]">Steps</label>
          <input
            type="number"
            min={1}
            max={100}
            value={cfg.steps}
            onChange={(e) => update({ steps: Math.max(1, Math.min(100, Number(e.target.value) || 20)) })}
            className="theme-surface-inset theme-text w-full rounded-lg border px-2.5 py-1.5 text-xs focus:border-primary focus:outline-none"
          />
        </div>
        <div>
          <label className="theme-text-subtle mb-1 block text-[11px]">CFG / Guidance</label>
          <input
            type="number"
            min={1}
            max={20}
            step={0.1}
            value={cfg.cfgScale}
            onChange={(e) => update({ cfgScale: Math.max(1, Math.min(20, Number(e.target.value) || 6)) })}
            className="theme-surface-inset theme-text w-full rounded-lg border px-2.5 py-1.5 text-xs focus:border-primary focus:outline-none"
          />
        </div>
        <div>
          <label className="theme-text-subtle mb-1 block text-[11px]">
            {bn ? "Seed (খালি=র‍্যান্ডম)" : "Seed (blank=random)"}
          </label>
          <input
            type="text"
            value={cfg.seed}
            onChange={(e) => update({ seed: e.target.value.replace(/[^0-9]/g, "") })}
            placeholder="Random"
            className="theme-surface-inset theme-text w-full rounded-lg border px-2.5 py-1.5 text-xs focus:border-primary focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
};
