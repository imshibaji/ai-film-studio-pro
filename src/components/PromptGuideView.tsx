import React, { useMemo, useState } from "react";
import { BookOpen, Check, Copy, Layers, Search, Sparkles } from "lucide-react";
import { Language } from "../types/studio";
import {
  CORE_RULES,
  GUIDE_UI,
  GuideLang,
  PROMPT_TEMPLATES,
  PromptCategory,
} from "../data/promptGuideData";
import { ENGINE_GUIDES, EXTRA_BIBLE_TEMPLATES } from "../data/promptBibleExtra";

interface PromptGuideViewProps {
  language: Language;
}

const ALL_TEMPLATES = [...PROMPT_TEMPLATES, ...EXTRA_BIBLE_TEMPLATES];

export const PromptGuideView: React.FC<PromptGuideViewProps> = ({ language }) => {
  const [guideLang, setGuideLang] = useState<GuideLang>(language === "bn" ? "bn" : "en");
  const [category, setCategory] = useState<PromptCategory | "all">("all");
  const [query, setQuery] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const ui = GUIDE_UI[guideLang];

  const counts = useMemo(
    () => ({
      all: ALL_TEMPLATES.length,
      image: ALL_TEMPLATES.filter((t) => t.category === "image").length,
      video: ALL_TEMPLATES.filter((t) => t.category === "video").length,
      audio: ALL_TEMPLATES.filter((t) => t.category === "audio").length,
      text: ALL_TEMPLATES.filter((t) => t.category === "text").length,
    }),
    []
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_TEMPLATES.filter((t) => {
      if (category !== "all" && t.category !== category) return false;
      if (!q) return true;
      return (
        t.title.en.toLowerCase().includes(q) ||
        t.title.bn.toLowerCase().includes(q) ||
        t.title.hi.toLowerCase().includes(q) ||
        t.tip[guideLang].toLowerCase().includes(q) ||
        t.positive.toLowerCase().includes(q) ||
        (t.negative || "").toLowerCase().includes(q)
      );
    });
  }, [category, query, guideLang]);

  const copyText = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1400);
  };

  const catBadgeClass = (cat: PromptCategory) => {
    if (cat === "image") return "border-teal-500/40 bg-teal-500/15 text-teal-200";
    if (cat === "video") return "border-indigo-500/40 bg-indigo-500/15 text-indigo-200";
    if (cat === "audio") return "border-amber-500/40 bg-amber-500/15 text-amber-200";
    return "border-fuchsia-500/40 bg-fuchsia-500/15 text-fuchsia-200";
  };

  return (
    <div className="space-y-5">
      {/* Header + Trilingual Switcher */}
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-teal-400" />
            <h1 className="text-lg font-bold text-slate-100">{ui.pageTitle}</h1>
          </div>
          <p className="text-xs text-slate-400">{ui.pageSubtitle}</p>
          <p className="text-[11px] font-medium text-amber-300/90">{ui.customHint}</p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-700 bg-slate-950 p-1 text-xs font-semibold">
          {(
            [
              ["en", "English"],
              ["bn", "বাংলা"],
              ["hi", "हिन्दी"],
            ] as [GuideLang, string][]
          ).map(([code, label]) => (
            <button
              key={code}
              type="button"
              onClick={() => setGuideLang(code)}
              className={`rounded-md px-3 py-1 transition ${
                guideLang === code
                  ? "bg-teal-500 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* A-Z Core Rules */}
      <div className="space-y-2.5">
        <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-200">
          <Sparkles className="h-4 w-4 text-amber-400" />
          {ui.rulesHeading}
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          {CORE_RULES.map((rule, idx) => (
            <div
              key={idx}
              className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-900/60 p-3.5"
            >
              <h3 className="text-xs font-bold text-teal-300">{rule.title[guideLang]}</h3>
              <p className="text-[11.5px] leading-relaxed text-slate-300">
                {rule.body[guideLang]}
              </p>
              {rule.example && (
                <div className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-[10px] text-emerald-200">
                  {rule.example}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>


      {/* Multi-Engine Prompt Bible */}
      <div className="space-y-2.5">
        <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-200">
          <Layers className="h-4 w-4 text-indigo-400" />
          {guideLang === "bn"
            ? "মাল্টি-ইঞ্জিন প্রম্পট বাইবেল (SDXL · FLUX · Midjourney · Imagen · Video · Audio)"
            : guideLang === "hi"
            ? "मल्टी-इंजन प्रॉम्प्ट बाइबल (SDXL · FLUX · Midjourney · Imagen · Video · Audio)"
            : "Multi-Engine Prompt Bible (SDXL · FLUX · Midjourney · Imagen · Video · Audio)"}
        </h2>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {ENGINE_GUIDES.map((eng) => (
            <div key={eng.id} className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-900/65 p-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-100">{eng.name}</h3>
                <span className="shrink-0 rounded-full border border-indigo-500/40 bg-indigo-500/15 px-2 py-0.5 text-[9px] font-semibold text-indigo-200">
                  {eng.styleTag}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-300">{eng.summary[guideLang]}</p>
              <p className="text-[10px] font-semibold text-rose-300/90">{eng.negativeRule[guideLang]}</p>
              <p className="font-mono text-[9.5px] text-amber-300/90">{eng.bestParams}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Search & Category Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", `${ui.all} (${counts.all})`],
              ["image", `${ui.image} (${counts.image})`],
              ["video", `${ui.video} (${counts.video})`],
              ["audio", `${ui.audio} (${counts.audio})`],
              ["text", `${ui.text} (${counts.text})`],
            ] as [PromptCategory | "all", string][]
          ).map(([cat, label]) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                category === cat
                  ? "border-teal-400 bg-teal-500/20 text-teal-200"
                  : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={ui.searchPlaceholder}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-teal-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Prompt Cards Grid */}
      <div className="grid gap-3 lg:grid-cols-2">
        {visible.map((t) => (
          <div
            key={t.id}
            className="flex flex-col justify-between gap-2.5 rounded-xl border border-slate-800 bg-slate-900/70 p-3.5"
          >
            <div className="space-y-1">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-100">{t.title[guideLang]}</h3>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[9.5px] font-semibold uppercase ${catBadgeClass(
                    t.category
                  )}`}
                >
                  {t.category}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">{t.tip[guideLang]}</p>
            </div>

            <div className="space-y-2">
              <div className="rounded-lg border border-emerald-500/25 bg-emerald-950/20 p-2">
                <div className="flex items-center justify-between gap-2 text-[9.5px] font-semibold text-emerald-300">
                  <span>{ui.posLabel}</span>
                  <button
                    type="button"
                    onClick={() => copyText(`${t.id}-pos`, t.positive)}
                    className="inline-flex shrink-0 items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.5 text-emerald-200 hover:bg-emerald-500/20"
                  >
                    {copiedKey === `${t.id}-pos` ? (
                      <Check className="h-2.5 w-2.5" />
                    ) : (
                      <Copy className="h-2.5 w-2.5" />
                    )}
                    {copiedKey === `${t.id}-pos` ? ui.copied : ui.copyPos}
                  </button>
                </div>
                <p className="mt-1 font-mono text-[10.5px] leading-relaxed text-emerald-100/95">
                  {t.positive}
                </p>
              </div>

              {t.negative && (
                <div className="rounded-lg border border-rose-500/25 bg-rose-950/20 p-2">
                  <div className="flex items-center justify-between gap-2 text-[9.5px] font-semibold text-rose-300">
                    <span>{ui.negLabel}</span>
                    <button
                      type="button"
                      onClick={() => copyText(`${t.id}-neg`, t.negative || "")}
                      className="inline-flex shrink-0 items-center gap-1 rounded border border-rose-500/35 bg-rose-500/10 px-1.5 py-0.5 text-rose-200 hover:bg-rose-500/20"
                    >
                      {copiedKey === `${t.id}-neg` ? (
                        <Check className="h-2.5 w-2.5" />
                      ) : (
                        <Copy className="h-2.5 w-2.5" />
                      )}
                      {copiedKey === `${t.id}-neg` ? ui.copied : ui.copyNeg}
                    </button>
                  </div>
                  <p className="mt-1 font-mono text-[10px] leading-relaxed text-rose-100/90">
                    {t.negative}
                  </p>
                </div>
              )}

              {t.params && (
                <p className="font-mono text-[10px] text-amber-300/90">{t.params}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
