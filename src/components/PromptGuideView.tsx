import React, { useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Layers,
  Search,
  Sparkles,
  Wrench,
} from "lucide-react";
import { Language } from "../types/studio";
import { usePersistedState } from "../hooks/usePersistedState";
import {
  CORE_RULES,
  GUIDE_UI,
  GuideLang,
  PROMPT_TEMPLATES,
  PromptCategory,
} from "../data/promptGuideData";
import { ENGINE_GUIDES, EXTRA_BIBLE_TEMPLATES } from "../data/promptBibleExtra";
import {
  MULTI_CHAR_HEADER,
  MULTI_CHAR_RULES,
  MULTI_CHAR_SCENARIOS,
} from "../data/multiCharacterPromptGuide";
import { LORA_GUIDE_CARDS, LORA_GUIDE_HEADER } from "../data/loraGuideData";

interface PromptGuideViewProps {
  language: Language;
}

type DocSectionId = "all" | "multichar" | "rules" | "engines" | "lora" | "templates";

const ALL_TEMPLATES = [...PROMPT_TEMPLATES, ...EXTRA_BIBLE_TEMPLATES];

interface CollapsibleSectionProps {
  id: string;
  open: boolean;
  onToggle: () => void;
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  badge?: string;
  children: React.ReactNode;
}

const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
  id,
  open,
  onToggle,
  icon,
  title,
  subtitle,
  badge,
  children,
}) => (
  <section id={id} className="theme-surface overflow-hidden rounded-2xl border shadow-sm">
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="theme-surface-alt flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:opacity-95"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="theme-accent-badge inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
          {icon}
        </span>
        <div className="min-w-0">
          <h2 className="theme-text truncate text-sm font-bold">{title}</h2>
          {subtitle && (
            <p className="theme-text-subtle truncate text-[11px]">{subtitle}</p>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {badge && (
          <span className="theme-accent-badge hidden rounded-full px-2.5 py-0.5 text-[10px] font-semibold sm:inline-flex">
            {badge}
          </span>
        )}
        <span className="theme-btn-icon inline-flex h-7 w-7 items-center justify-center rounded-lg">
          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </span>
      </div>
    </button>
    {open && <div className="border-t theme-border p-4">{children}</div>}
  </section>
);

export const PromptGuideView: React.FC<PromptGuideViewProps> = ({ language }) => {
  const [guideLang, setGuideLang] = usePersistedState<GuideLang>("afas_prompt_guide_lang_v1", language === "bn" ? "bn" : "en");
  const [activeDocNav, setActiveDocNav] = usePersistedState<DocSectionId>("afas_prompt_guide_nav_v1", "all");
  const [openSections, setOpenSections] = usePersistedState<Record<Exclude<DocSectionId, "all">, boolean>>("afas_prompt_guide_open_sections_v1", {
    multichar: true,
    rules: true,
    engines: true,
    lora: true,
    templates: true,
  });
  const [category, setCategory] = usePersistedState<PromptCategory | "all">("afas_prompt_guide_cat_v1", "all");
  const [query, setQuery] = usePersistedState<string>("afas_prompt_guide_query_v1", "");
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

  const toggleSection = (id: Exclude<DocSectionId, "all">) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const setAllOpen = (open: boolean) => {
    setOpenSections({
      multichar: open,
      rules: open,
      engines: open,
      lora: open,
      templates: open,
    });
  };

  const handleNavSelect = (nav: DocSectionId) => {
    setActiveDocNav(nav);
    if (nav !== "all") {
      setOpenSections((prev) => ({ ...prev, [nav]: true }));
    }
  };

  const showSection = (id: Exclude<DocSectionId, "all">) =>
    activeDocNav === "all" || activeDocNav === id;

  const docNavItems: { id: DocSectionId; label: string }[] = [
    { id: "all", label: guideLang === "bn" ? "সব ডকুমেন্টেশন" : guideLang === "hi" ? "सभी गाइड" : "All Docs" },
    { id: "multichar", label: guideLang === "bn" ? "মাল্টি-ক্যারেক্টার" : "Multi-Character" },
    { id: "rules", label: guideLang === "bn" ? "মূল নিয়ম" : "Core Rules" },
    { id: "engines", label: guideLang === "bn" ? "ইঞ্জিন গাইড" : "Engines (6)" },
    { id: "lora", label: "LoRA Guide" },
    { id: "templates", label: guideLang === "bn" ? `টেমপ্লেট (${counts.all})` : `Templates (${counts.all})` },
  ];

  return (
    <div className="space-y-4">
      {/* Header + Trilingual Switcher */}
      <div className="theme-surface flex flex-wrap items-start justify-between gap-3 rounded-2xl border p-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BookOpen className="theme-accent-text h-5 w-5" />
            <h1 className="theme-text text-lg font-bold">{ui.pageTitle}</h1>
          </div>
          <p className="theme-text-subtle text-xs">{ui.pageSubtitle}</p>
          <p className="theme-accent-text text-[11px] font-medium">{ui.customHint}</p>
        </div>

        <div className="theme-surface-inset inline-flex rounded-lg border p-1 text-xs font-semibold">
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
                  ? "bg-primary text-primary-content"
                  : "theme-text-muted hover:opacity-80"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Sticky Top Category Navigation & Expand/Collapse Controls */}
      <div className="theme-surface sticky top-16 z-20 flex flex-wrap items-center justify-between gap-2 rounded-xl border p-2.5 shadow-sm backdrop-blur">
        <div className="flex flex-wrap gap-1.5">
          {docNavItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavSelect(item.id)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                activeDocNav === item.id
                  ? "border-primary bg-primary text-primary-content"
                  : "theme-btn-icon"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAllOpen(true)}
            className="theme-btn-icon rounded-lg px-2.5 py-1 text-[10.5px] font-semibold"
          >
            {guideLang === "bn" ? "সব খুলুন" : "Expand All"}
          </button>
          <button
            type="button"
            onClick={() => setAllOpen(false)}
            className="theme-btn-icon rounded-lg px-2.5 py-1 text-[10.5px] font-semibold"
          >
            {guideLang === "bn" ? "সব বন্ধ" : "Collapse All"}
          </button>
        </div>
      </div>

      {/* 1. Multi-Character Guide */}
      {showSection("multichar") && (
        <CollapsibleSection
          id="doc-multichar"
          open={openSections.multichar}
          onToggle={() => toggleSection("multichar")}
          icon={<Layers className="h-4 w-4" />}
          title={MULTI_CHAR_HEADER[guideLang].heading}
          subtitle={MULTI_CHAR_HEADER[guideLang].subtitle}
          badge={`${MULTI_CHAR_SCENARIOS.length} Scenarios`}
        >
          <div className="space-y-3">
            <div className="theme-positive-box rounded-xl p-3">
              <p className="theme-positive-label text-[10px] font-bold uppercase tracking-wide">
                {MULTI_CHAR_HEADER[guideLang].formulaLabel}
              </p>
              <p className="mt-1 font-mono text-[10.5px] leading-relaxed">
                {MULTI_CHAR_HEADER[guideLang].formula}
              </p>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {MULTI_CHAR_RULES.map((r, i) => (
                <div key={i} className="theme-surface-inset rounded-xl border p-3">
                  <h3 className="theme-accent-text text-[11px] font-bold">{r.title[guideLang]}</h3>
                  <p className="theme-text-muted mt-1 text-[10.5px] leading-relaxed">
                    {r.body[guideLang]}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid gap-3 lg:grid-cols-2">
              {MULTI_CHAR_SCENARIOS.map((sc) => (
                <div
                  key={sc.id}
                  className="theme-surface-inset flex flex-col justify-between gap-2 rounded-xl border p-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="theme-text text-xs font-bold">{sc.title[guideLang]}</span>
                      <span className="theme-accent-badge shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold">
                        {sc.modality} · {sc.groupTag[guideLang]}
                      </span>
                    </div>
                    <p className="theme-text-muted text-[11px]">{sc.whenToUse[guideLang]}</p>
                    <p className="theme-accent-text text-[10px] font-medium">
                      {sc.modifyHint[guideLang]}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="theme-positive-box rounded-lg p-2">
                      <div className="flex items-center justify-between gap-2 text-[9.5px] font-semibold">
                        <span className="theme-positive-label">{ui.posLabel}</span>
                        <button
                          type="button"
                          onClick={() => copyText(`${sc.id}-pos`, sc.positive)}
                          className="theme-btn-icon inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[9.5px]"
                        >
                          {copiedKey === `${sc.id}-pos` ? (
                            <Check className="h-2.5 w-2.5" />
                          ) : (
                            <Copy className="h-2.5 w-2.5" />
                          )}
                          {copiedKey === `${sc.id}-pos` ? ui.copied : ui.copyPos}
                        </button>
                      </div>
                      <p className="mt-1 font-mono text-[10px] leading-relaxed">{sc.positive}</p>
                    </div>

                    {sc.negative && (
                      <div className="theme-negative-box rounded-lg p-2">
                        <div className="flex items-center justify-between gap-2 text-[9.5px] font-semibold">
                          <span className="theme-negative-label">{ui.negLabel}</span>
                          <button
                            type="button"
                            onClick={() => copyText(`${sc.id}-neg`, sc.negative || "")}
                            className="theme-btn-icon inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[9.5px]"
                          >
                            {copiedKey === `${sc.id}-neg` ? (
                              <Check className="h-2.5 w-2.5" />
                            ) : (
                              <Copy className="h-2.5 w-2.5" />
                            )}
                            {copiedKey === `${sc.id}-neg` ? ui.copied : ui.copyNeg}
                          </button>
                        </div>
                        <p className="mt-1 font-mono text-[10px] leading-relaxed">{sc.negative}</p>
                      </div>
                    )}

                    <p className="theme-text-subtle font-mono text-[9.5px]">{sc.params}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CollapsibleSection>
      )}

      {/* 2. A-Z Core Rules */}
      {showSection("rules") && (
        <CollapsibleSection
          id="doc-rules"
          open={openSections.rules}
          onToggle={() => toggleSection("rules")}
          icon={<Sparkles className="h-4 w-4" />}
          title={ui.rulesHeading}
          badge={`${CORE_RULES.length} Rules`}
        >
          <div className="grid gap-3 md:grid-cols-2">
            {CORE_RULES.map((rule, idx) => (
              <div
                key={idx}
                className="theme-surface-inset space-y-1.5 rounded-xl border p-3.5"
              >
                <h3 className="theme-accent-text text-xs font-bold">{rule.title[guideLang]}</h3>
                <p className="theme-text-muted text-[11.5px] leading-relaxed">
                  {rule.body[guideLang]}
                </p>
                {rule.example && (
                  <div className="theme-positive-box rounded-lg px-2.5 py-1.5 font-mono text-[10px]">
                    {rule.example}
                  </div>
                )}
              </div>
            ))}
          </div>
        </CollapsibleSection>
      )}

      {/* 3. Multi-Engine Prompt Bible */}
      {showSection("engines") && (
        <CollapsibleSection
          id="doc-engines"
          open={openSections.engines}
          onToggle={() => toggleSection("engines")}
          icon={<Layers className="h-4 w-4" />}
          title={
            guideLang === "bn"
              ? "মাল্টি-ইঞ্জিন প্রম্পট বাইবেল (SDXL · FLUX · Midjourney · Imagen · Video · Audio)"
              : guideLang === "hi"
              ? "मल्टी-इंजन प्रॉम्प्ट बाइबल (SDXL · FLUX · Midjourney · Imagen · Video · Audio)"
              : "Multi-Engine Prompt Bible (SDXL · FLUX · Midjourney · Imagen · Video · Audio)"
          }
          badge={`${ENGINE_GUIDES.length} Engines`}
        >
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {ENGINE_GUIDES.map((eng) => (
              <div
                key={eng.id}
                className="theme-surface-inset space-y-1.5 rounded-xl border p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="theme-text text-xs font-bold">{eng.name}</h3>
                  <span className="theme-accent-badge shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold">
                    {eng.styleTag}
                  </span>
                </div>
                <p className="theme-text-muted text-[11px] leading-relaxed">
                  {eng.summary[guideLang]}
                </p>
                <p className="theme-negative-label text-[10px] font-semibold">
                  {eng.negativeRule[guideLang]}
                </p>
                <p className="theme-text-subtle font-mono text-[9.5px]">{eng.bestParams}</p>
              </div>
            ))}
          </div>
        </CollapsibleSection>
      )}

      {/* 4. LoRA Usage Guide */}
      {showSection("lora") && (
        <CollapsibleSection
          id="doc-lora"
          open={openSections.lora}
          onToggle={() => toggleSection("lora")}
          icon={<Wrench className="h-4 w-4" />}
          title={LORA_GUIDE_HEADER[guideLang].heading}
          subtitle={LORA_GUIDE_HEADER[guideLang].subtitle}
          badge="Local Models"
        >
          <div className="space-y-3">
            <div className="grid gap-2.5 md:grid-cols-2">
              {LORA_GUIDE_CARDS.map((card, i) => (
                <div
                  key={i}
                  className="theme-surface-inset space-y-1.5 rounded-xl border p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="theme-text text-xs font-bold">{card.title[guideLang]}</h3>
                    <span className="theme-warning-box shrink-0 rounded-full px-2 py-0.5 font-mono text-[9px] font-semibold">
                      {card.badge}
                    </span>
                  </div>
                  <p className="theme-text-muted text-[11px] leading-relaxed">
                    {card.body[guideLang]}
                  </p>
                </div>
              ))}
            </div>
            <div className="theme-surface-alt space-y-1 rounded-xl border p-3 font-mono text-[10px]">
              <p className="theme-accent-text font-sans text-[10.5px] font-bold">
                {LORA_GUIDE_HEADER[guideLang].syntaxLabel}
              </p>
              <p className="theme-text">{LORA_GUIDE_HEADER[guideLang].drawThingsSyntax}</p>
              <p className="theme-text-muted">{LORA_GUIDE_HEADER[guideLang].a1111Syntax}</p>
            </div>
          </div>
        </CollapsibleSection>
      )}

      {/* 5. 70 Prompt Templates Library */}
      {showSection("templates") && (
        <CollapsibleSection
          id="doc-templates"
          open={openSections.templates}
          onToggle={() => toggleSection("templates")}
          icon={<BookOpen className="h-4 w-4" />}
          title={
            guideLang === "bn"
              ? "কপি-রেডি প্রম্পট টেমপ্লেট লাইব্রেরি"
              : guideLang === "hi"
              ? "कॉपी-रेडी प्रॉम्प्ट टेम्प्लेट लाइब्रेरी"
              : "Copy-Ready Prompt Templates Library"
          }
          badge={`${visible.length} / ${counts.all}`}
        >
          <div className="space-y-3">
            {/* Search & Category Filter */}
            <div className="theme-surface-inset flex flex-wrap items-center justify-between gap-2.5 rounded-xl border p-2.5">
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
                        ? "border-primary bg-primary text-primary-content"
                        : "theme-btn-icon"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
                <Search className="theme-text-subtle pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={ui.searchPlaceholder}
                  className="theme-surface-alt theme-text w-full rounded-lg border py-1.5 pl-8 pr-3 text-xs focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            {/* Prompt Cards Grid */}
            <div className="grid gap-3 lg:grid-cols-2">
              {visible.map((t) => (
                <div
                  key={t.id}
                  className="theme-surface-inset flex flex-col justify-between gap-2.5 rounded-xl border p-3.5"
                >
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="theme-text text-xs font-bold">{t.title[guideLang]}</h3>
                      <span className="theme-accent-badge shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-semibold uppercase">
                        {t.category}
                      </span>
                    </div>
                    <p className="theme-text-subtle text-[11px]">{t.tip[guideLang]}</p>
                  </div>

                  <div className="space-y-2">
                    <div className="theme-positive-box rounded-lg p-2">
                      <div className="flex items-center justify-between gap-2 text-[9.5px] font-semibold">
                        <span className="theme-positive-label">{ui.posLabel}</span>
                        <button
                          type="button"
                          onClick={() => copyText(`${t.id}-pos`, t.positive)}
                          className="theme-btn-icon inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[9.5px]"
                        >
                          {copiedKey === `${t.id}-pos` ? (
                            <Check className="h-2.5 w-2.5" />
                          ) : (
                            <Copy className="h-2.5 w-2.5" />
                          )}
                          {copiedKey === `${t.id}-pos` ? ui.copied : ui.copyPos}
                        </button>
                      </div>
                      <p className="mt-1 font-mono text-[10.5px] leading-relaxed">
                        {t.positive}
                      </p>
                    </div>

                    {t.negative && (
                      <div className="theme-negative-box rounded-lg p-2">
                        <div className="flex items-center justify-between gap-2 text-[9.5px] font-semibold">
                          <span className="theme-negative-label">{ui.negLabel}</span>
                          <button
                            type="button"
                            onClick={() => copyText(`${t.id}-neg`, t.negative || "")}
                            className="theme-btn-icon inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[9.5px]"
                          >
                            {copiedKey === `${t.id}-neg` ? (
                              <Check className="h-2.5 w-2.5" />
                            ) : (
                              <Copy className="h-2.5 w-2.5" />
                            )}
                            {copiedKey === `${t.id}-neg` ? ui.copied : ui.copyNeg}
                          </button>
                        </div>
                        <p className="mt-1 font-mono text-[10px] leading-relaxed">{t.negative}</p>
                      </div>
                    )}

                    {t.params && (
                      <p className="theme-text-subtle font-mono text-[10px]">{t.params}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CollapsibleSection>
      )}
    </div>
  );
};
