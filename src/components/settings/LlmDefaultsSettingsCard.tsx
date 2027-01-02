import React, { useState } from "react";
import { Check, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Language } from "../../types/studio";
import {
  CUSTOM_INSTRUCTION_SAMPLES,
  LLM_PARAM_PRESETS,
  LlmGenerationDefaults,
  loadLlmDefaults,
  resetLlmDefaults,
  saveLlmDefaults,
} from "../../utils/llmDefaults";

interface LlmDefaultsSettingsCardProps {
  language: Language;
}

export const LlmDefaultsSettingsCard: React.FC<LlmDefaultsSettingsCardProps> = ({
  language,
}) => {
  const bn = language === "bn";
  const [cfg, setCfg] = useState<LlmGenerationDefaults>(() => loadLlmDefaults());
  const [savedFlash, setSavedFlash] = useState(false);

  const update = (patch: Partial<LlmGenerationDefaults>) => {
    const next = { ...cfg, ...patch };
    setCfg(next);
    saveLlmDefaults(next);
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1200);
  };

  const applyPreset = (key: "balanced" | "precise" | "creative") => {
    update(LLM_PARAM_PRESETS[key]);
  };

  const handleReset = () => {
    const fresh = resetLlmDefaults();
    setCfg(fresh);
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1200);
  };

  return (
    <section className="space-y-4 rounded-2xl border border-teal-500/30 bg-slate-900/75 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <SlidersHorizontal className="h-4 w-4 text-teal-400" />
            {bn
              ? "AI মডেল ডিফল্টস ও কাস্টম ইন্সট্রাকশনস"
              : "AI Model Defaults & Custom Instructions"}
          </h3>
          <p className="mt-0.5 text-[11.5px] text-slate-400">
            {bn
              ? "সব স্টুডিওতে (Film Concept, Story Studio, Book Publishers, Reference Analyzer) এই সেটিংস ও সৃজনশীল নির্দেশনা স্বয়ংক্রিয়ভাবে প্রয়োগ হবে।"
              : "Automatically applied across Film Concept, Story Studio, Book Publishers, and Reference Analyzer."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {savedFlash && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-300">
              <Check className="h-3 w-3" /> {bn ? "সেভ হয়েছে" : "Saved"}
            </span>
          )}
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:border-amber-500/50 hover:text-amber-200"
          >
            <RotateCcw className="h-3 w-3" />
            {bn ? "ডিফল্টে ফেরান" : "Reset"}
          </button>
        </div>
      </div>

      {/* Custom Instructions */}
      <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-bold text-slate-200">
            {bn ? "গ্লোবাল কাস্টম ইন্সট্রাকশনস (System Prompt)" : "Global Custom Instructions (System Prompt)"}
          </label>
          <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-teal-300">
            <input
              type="checkbox"
              checked={cfg.customInstructionsEnabled}
              onChange={(e) => update({ customInstructionsEnabled: e.target.checked })}
              className="h-3.5 w-3.5 accent-teal-500"
            />
            {bn ? "চালু" : "Enabled"}
          </label>
        </div>
        <textarea
          rows={3}
          value={cfg.customInstructions}
          onChange={(e) => update({ customInstructions: e.target.value })}
          placeholder={
            bn
              ? "উদাহরণ: সংলাপ স্বাভাবিক ও সংক্ষিপ্ত রাখবে; প্রতিটি শটে সিনেমাটিক লাইটিং ও ক্যামেরা অ্যাঙ্গেল স্পষ্ট করে লিখবে।"
              : "e.g. Keep dialogue natural and concise; prefer concrete visual framing, lighting, and consistent character details."
          }
          className="w-full resize-y rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-teal-500 focus:outline-none"
        />
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[10.5px] font-semibold text-slate-400">
            {bn ? "১-ক্লিক স্যাম্পল:" : "1-Click Samples:"}
          </span>
          {CUSTOM_INSTRUCTION_SAMPLES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                const cur = cfg.customInstructions.trim();
                const nextText = cur
                  ? cur.includes(s.text)
                    ? cur
                    : `${cur}\n${s.text}`
                  : s.text;
                update({ customInstructions: nextText, customInstructionsEnabled: true });
              }}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[10.5px] font-semibold text-slate-200 hover:border-teal-500/60 hover:text-teal-300"
              title={s.text}
            >
              + {bn ? s.labelBn : s.labelEn}
            </button>
          ))}
          {cfg.customInstructions.trim() && (
            <button
              type="button"
              onClick={() => update({ customInstructions: "" })}
              className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-2 py-1 text-[10.5px] font-semibold text-rose-300 hover:bg-rose-500/20"
            >
              {bn ? "ক্লিয়ার" : "Clear"}
            </button>
          )}
        </div>
      </div>

      {/* 1-Click Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-semibold text-slate-400">
          {bn ? "কুইক প্রিসেট:" : "Quick Presets:"}
        </span>
        {(["precise", "balanced", "creative"] as const).map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => applyPreset(preset)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-teal-500/60 hover:text-teal-300"
          >
            {preset === "precise"
              ? bn ? "Precise (JSON)" : "Precise (JSON)"
              : preset === "balanced"
              ? bn ? "Balanced" : "Balanced"
              : bn ? "Creative (Story)" : "Creative (Story)"}
          </button>
        ))}
      </div>

      {/* Parameter Sliders */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        <label className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
          <div className="mb-1 flex justify-between">
            <span className="font-semibold text-slate-300">Temperature</span>
            <span className="font-mono font-bold text-teal-300">{cfg.temperature.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={2}
            step={0.05}
            value={cfg.temperature}
            onChange={(e) => update({ temperature: Number(e.target.value) })}
            className="w-full accent-teal-500"
          />
          <p className="mt-1 text-[10px] text-slate-500">
            {bn ? "কম = স্থির/JSON · বেশি = সৃজনশীল" : "Lower = stable/JSON · Higher = creative"}
          </p>
        </label>

        <label className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
          <div className="mb-1 flex justify-between">
            <span className="font-semibold text-slate-300">Top-P</span>
            <span className="font-mono font-bold text-teal-300">{cfg.topP.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={cfg.topP}
            onChange={(e) => update({ topP: Number(e.target.value) })}
            className="w-full accent-teal-500"
          />
          <p className="mt-1 text-[10px] text-slate-500">
            {bn ? "শব্দ নির্বাচনের বৈচিত্র্য (Nucleus)" : "Nucleus sampling diversity"}
          </p>
        </label>

        <label className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
          <div className="mb-1 flex justify-between">
            <span className="font-semibold text-slate-300">Max Tokens</span>
            <span className="font-mono font-bold text-teal-300">{cfg.maxTokens}</span>
          </div>
          <input
            type="range"
            min={256}
            max={16384}
            step={256}
            value={cfg.maxTokens}
            onChange={(e) => update({ maxTokens: Number(e.target.value) })}
            className="w-full accent-teal-500"
          />
          <p className="mt-1 text-[10px] text-slate-500">
            {bn ? "সর্বোচ্চ আউটপুট দৈর্ঘ্য" : "Maximum output length"}
          </p>
        </label>

        <label className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
          <div className="mb-1 flex justify-between">
            <span className="font-semibold text-slate-300">Frequency Penalty</span>
            <span className="font-mono font-bold text-teal-300">{cfg.frequencyPenalty.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={2}
            step={0.05}
            value={cfg.frequencyPenalty}
            onChange={(e) => update({ frequencyPenalty: Number(e.target.value) })}
            className="w-full accent-teal-500"
          />
          <p className="mt-1 text-[10px] text-slate-500">
            {bn ? "একই শব্দের পুনরাবৃত্তি কমায়" : "Reduces word repetition"}
          </p>
        </label>

        <label className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
          <div className="mb-1 flex justify-between">
            <span className="font-semibold text-slate-300">Presence Penalty</span>
            <span className="font-mono font-bold text-teal-300">{cfg.presencePenalty.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={2}
            step={0.05}
            value={cfg.presencePenalty}
            onChange={(e) => update({ presencePenalty: Number(e.target.value) })}
            className="w-full accent-teal-500"
          />
          <p className="mt-1 text-[10px] text-slate-500">
            {bn ? "নতুন বিষয় আনতে সহায়তা করে" : "Encourages new topics"}
          </p>
        </label>

        <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
          <label className="block">
            <span className="mb-1 block font-semibold text-slate-300">Seed (Optional)</span>
            <input
              type="text"
              value={cfg.seed}
              onChange={(e) => update({ seed: e.target.value.replace(/[^0-9]/g, "") })}
              placeholder={bn ? "ফাঁকা = র‍্যান্ডম" : "Empty = random"}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px] text-slate-100 focus:border-teal-500 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-1 block font-semibold text-slate-300">Stop Sequences</span>
            <input
              type="text"
              value={cfg.stopSequences}
              onChange={(e) => update({ stopSequences: e.target.value })}
              placeholder="e.g. END, ###"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px] text-slate-100 focus:border-teal-500 focus:outline-none"
            />
          </label>
        </div>
      </div>

      <p className="text-[10.5px] text-slate-500">
        {bn
          ? "নোট: Seed, Frequency Penalty ও Presence Penalty মূলত OpenAI-compatible এন্ডপয়েন্টে (LM Studio, Ollama /v1, OpenRouter) প্রযোজ্য। প্রোভাইডারের নিজস্ব সেফটি পলিসি এর মাধ্যমে পরিবর্তিত হয় না।"
          : "Note: Seed, Frequency Penalty, and Presence Penalty apply to OpenAI-compatible endpoints (LM Studio, Ollama /v1, OpenRouter). Provider-level safety policies are unaffected."}
      </p>
    </section>
  );
};
