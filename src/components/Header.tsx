import React, { useEffect, useRef, useState } from "react";
import {
  Globe,
  IndianRupee,
  DollarSign,
  Cpu,
  Sun,
  Moon,
  Monitor,
  PanelLeftClose,
  PanelLeftOpen,
  FolderKanban,
  Terminal,
  Download,
  Film,
  Save,
  Check,
  Undo2,
  Redo2,
  ChevronDown,
  Wrench,
  SlidersHorizontal,
} from "lucide-react";
import {
  APP_NAME,
  APP_VERSION,
  Currency,
  Language,
  ThemeMode,
} from "../types/studio";
import { t } from "../utils/i18n";
import { isTauriRuntime } from "../utils/tauri";
import { ApiProviderConfig } from "../types/studio";
import { SystemPerfPill } from "./SystemPerfPill";

interface HeaderProps {
  language: Language;
  currency: Currency;
  theme: ThemeMode;
  sidebarOpen: boolean;
  onLanguageChange: (lang: Language) => void;
  onCurrencyChange: (curr: Currency) => void;
  onThemeChange: (mode: ThemeMode) => void;
  onToggleSidebar: () => void;
  activeProjectName: string;
  onOpenProjectManager: () => void;
  onManualSave?: () => void;
  savedFlash?: boolean;
  canUndo?: boolean;
  canRedo?: boolean;
  undoCount?: number;
  redoCount?: number;
  onUndo?: () => void;
  onRedo?: () => void;
  terminalOpen: boolean;
  onToggleTerminal: () => void;
  hasUpdateAvailable?: boolean;
  onOpenUpdater?: () => void;
  ffmpegReady?: boolean;
  ffmpegSource?: string;
  onOpenFfmpeg?: () => void;
  providers?: ApiProviderConfig[];
  localActiveCount: number;
  paidActiveCount: number;
}

export const Header: React.FC<HeaderProps> = ({
  language,
  currency,
  theme,
  sidebarOpen,
  onLanguageChange,
  onCurrencyChange,
  onThemeChange,
  onToggleSidebar,
  activeProjectName,
  onOpenProjectManager,
  onManualSave,
  savedFlash,
  canUndo = false,
  canRedo = false,
  undoCount = 0,
  redoCount = 0,
  onUndo,
  onRedo,
  terminalOpen,
  onToggleTerminal,
  hasUpdateAvailable,
  onOpenUpdater,
  ffmpegReady,
  ffmpegSource,
  onOpenFfmpeg,
  providers = [],
  localActiveCount,
  paidActiveCount,
}) => {
  const dict = t(language);
  const nativeMode = isTauriRuntime();
  const [openMenu, setOpenMenu] = useState<"tools" | "prefs" | null>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setOpenMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const themeIcon =
    theme === "light" ? (
      <Sun className="h-3.5 w-3.5 text-amber-400" />
    ) : theme === "dark" ? (
      <Moon className="h-3.5 w-3.5 text-indigo-300" />
    ) : (
      <Monitor className="h-3.5 w-3.5 text-teal-300" />
    );

  return (
    <header className="no-print sticky top-0 z-30 w-full border-b border-slate-800/90 bg-slate-950/95 backdrop-blur">
      <div className="flex h-14 w-full flex-nowrap items-center justify-between gap-2 px-3 sm:px-5">
        {/* Left: Sidebar Toggle + Compact Branding */}
        <div className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900 text-slate-300 transition hover:border-teal-500/60 hover:text-teal-300"
            title={
              sidebarOpen
                ? language === "bn"
                  ? "সাইডবার বন্ধ করুন"
                  : "Hide Sidebar"
                : language === "bn"
                ? "সাইডবার খুলুন"
                : "Show Sidebar"
            }
            aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
            aria-expanded={sidebarOpen}
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-4 w-4" />
            ) : (
              <PanelLeftOpen className="h-4 w-4" />
            )}
          </button>

          <img
            src="/app-icon.png"
            alt={APP_NAME}
            className="h-8 w-8 shrink-0 rounded-lg border border-teal-500/30 object-cover shadow-md shadow-teal-500/15"
          />
          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <h1 className="text-sm font-bold tracking-tight text-slate-100 sm:text-base">
                {APP_NAME}
              </h1>
              <span className="rounded-md border border-teal-500/30 bg-teal-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-teal-300">
                v{APP_VERSION}
              </span>
              <span
                className={`hidden items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium xl:inline-flex ${
                  nativeMode
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-slate-700 bg-slate-900 text-slate-400"
                }`}
              >
                <Cpu className="h-2.5 w-2.5" />
                {nativeMode ? dict.desktopReady : dict.browserPreview}
              </span>
            </div>
            <p className="hidden truncate text-[10px] text-slate-400 lg:block">
              {dict.appTagline}
            </p>
          </div>
        </div>

        {/* Right: Single-Line Action Bar + Category Dropdowns (never wraps to 2nd line) */}
        <div
          ref={menuContainerRef}
          className="ml-auto flex shrink-0 flex-nowrap items-center gap-1.5 sm:gap-2"
        >
          {/* Project Workspace Button */}
          <button
            type="button"
            onClick={onOpenProjectManager}
            className="inline-flex h-8 max-w-[165px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-teal-500/40 bg-teal-500/10 px-2.5 text-xs font-semibold text-teal-300 transition hover:bg-teal-500/20"
            title={
              language === "bn"
                ? "প্রজেক্ট তৈরি / লোড / সেভ করুন"
                : "Create, Load or Save Project"
            }
          >
            <FolderKanban className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{activeProjectName}</span>
          </button>

          {/* Compact Undo / Redo (Ctrl+Z / Ctrl+Y) */}
          {(onUndo || onRedo) && (
            <div
              className="flex h-8 shrink-0 items-center rounded-lg border border-slate-700/80 bg-slate-900 p-0.5"
              role="group"
              aria-label={language === "bn" ? "আনডু ও রিডু" : "Undo and Redo"}
            >
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                className={`inline-flex h-6 w-7 items-center justify-center rounded-md text-xs font-semibold transition ${
                  canUndo
                    ? "text-slate-200 hover:bg-slate-800 hover:text-teal-300"
                    : "cursor-not-allowed text-slate-600"
                }`}
                title={
                  language === "bn"
                    ? `আনডু (Ctrl+Z / Cmd+Z)${undoCount > 0 ? ` — ${undoCount} ধাপ` : ""}`
                    : `Undo (Ctrl+Z / Cmd+Z)${undoCount > 0 ? ` — ${undoCount} step(s)` : ""}`
                }
                aria-label={language === "bn" ? "আনডু" : "Undo"}
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                className={`inline-flex h-6 w-7 items-center justify-center rounded-md text-xs font-semibold transition ${
                  canRedo
                    ? "text-slate-200 hover:bg-slate-800 hover:text-teal-300"
                    : "cursor-not-allowed text-slate-600"
                }`}
                title={
                  language === "bn"
                    ? `রিডু (Ctrl+Y / Ctrl+Shift+Z)${redoCount > 0 ? ` — ${redoCount} ধাপ` : ""}`
                    : `Redo (Ctrl+Y / Ctrl+Shift+Z)${redoCount > 0 ? ` — ${redoCount} step(s)` : ""}`
                }
                aria-label={language === "bn" ? "রিডু" : "Redo"}
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <SystemPerfPill language={language} providers={providers} />

          {/* Primary Save Button */}
          {onManualSave && (
            <button
              type="button"
              onClick={onManualSave}
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-bold transition ${
                savedFlash
                  ? "border-emerald-500/60 bg-emerald-500/20 text-emerald-300"
                  : "border-teal-500/50 bg-teal-500 text-slate-950 hover:bg-teal-400"
              }`}
              title={
                language === "bn"
                  ? "সমস্ত কনসেপ্ট, স্টোরিলাইন ও প্রজেক্ট ডেটা সেভ করুন (Ctrl+S / Cmd+S)"
                  : "Save all concept, storyline & project data (Ctrl+S / Cmd+S)"
              }
            >
              {savedFlash ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {savedFlash
                  ? language === "bn"
                    ? "সেভ হয়েছে"
                    : "Saved"
                  : language === "bn"
                  ? "সেভ"
                  : "Save"}
              </span>
            </button>
          )}

          {/* Category Dropdown 1: System & Tools (Models, FFmpeg, Update, Debug) */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === "tools" ? null : "tools"))}
              className={`relative inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold transition ${
                openMenu === "tools" || terminalOpen
                  ? "border-teal-500/60 bg-teal-500/15 text-teal-300"
                  : "border-slate-700/80 bg-slate-900 text-slate-200 hover:border-teal-500/50 hover:text-teal-300"
              }`}
              aria-expanded={openMenu === "tools"}
              aria-haspopup="menu"
              title={language === "bn" ? "টুলস ও স্ট্যাটাস মেনু" : "Tools & Status Menu"}
            >
              <Wrench className="h-3.5 w-3.5" />
              <span className="hidden md:inline">
                {language === "bn" ? "টুলস" : "Tools"}
              </span>
              <ChevronDown className="h-3 w-3 opacity-75" />
              {(hasUpdateAvailable || (onOpenFfmpeg && !ffmpegReady)) && (
                <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-slate-950" />
              )}
            </button>

            {openMenu === "tools" && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-700 bg-slate-900 p-2 shadow-2xl"
              >
                <div className="mb-1.5 flex items-center justify-between border-b border-slate-800 px-2 pb-1.5 text-[11px] font-semibold">
                  <span className="text-emerald-300">
                    {localActiveCount} {dict.localActive}
                  </span>
                  <span className="text-amber-300">
                    {paidActiveCount} {dict.paidActive}
                  </span>
                </div>

                {onOpenFfmpeg && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenFfmpeg();
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-200 transition hover:bg-slate-800"
                    title={ffmpegSource ? `FFmpeg: ${ffmpegSource}` : undefined}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Film
                        className={`h-3.5 w-3.5 ${
                          ffmpegReady ? "text-emerald-400" : "text-amber-400"
                        }`}
                      />
                      <span>
                        {language === "bn" ? "FFmpeg ইঞ্জিন" : "FFmpeg Engine"}
                      </span>
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        ffmpegReady
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-amber-500/15 text-amber-300"
                      }`}
                    >
                      {ffmpegReady ? "Ready" : "Setup"}
                    </span>
                  </button>
                )}

                {onOpenUpdater && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenUpdater();
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-200 transition hover:bg-slate-800"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Download
                        className={`h-3.5 w-3.5 ${
                          hasUpdateAvailable ? "text-amber-400" : "text-slate-400"
                        }`}
                      />
                      <span>
                        {language === "bn" ? "আপডেট চেক করুন" : "Check Updates"}
                      </span>
                    </span>
                    {hasUpdateAvailable && (
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                        New!
                      </span>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenMenu(null);
                    onToggleTerminal();
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-200 transition hover:bg-slate-800"
                >
                  <span className="inline-flex items-center gap-2">
                    <Terminal
                      className={`h-3.5 w-3.5 ${
                        terminalOpen ? "text-teal-400" : "text-slate-400"
                      }`}
                    />
                    <span>
                      {language === "bn"
                        ? "ডিবাগ টার্মিনাল"
                        : "Debug Terminal"}
                    </span>
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      terminalOpen
                        ? "bg-teal-500/20 text-teal-300"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {terminalOpen ? "ON" : "OFF"}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Category Dropdown 2: Preferences (Theme, Language, Currency) */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === "prefs" ? null : "prefs"))}
              className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold transition ${
                openMenu === "prefs"
                  ? "border-teal-500/60 bg-teal-500/15 text-teal-300"
                  : "border-slate-700/80 bg-slate-900 text-slate-200 hover:border-teal-500/50 hover:text-teal-300"
              }`}
              aria-expanded={openMenu === "prefs"}
              aria-haspopup="menu"
              title={
                language === "bn"
                  ? "থিম, ভাষা ও কারেন্সি"
                  : "Theme, Language & Currency"
              }
            >
              {themeIcon}
              <span className="hidden md:inline">
                {language === "bn" ? "বাংলা" : "EN"} · {currency}
              </span>
              <SlidersHorizontal className="h-3 w-3 opacity-80 md:hidden" />
              <ChevronDown className="h-3 w-3 opacity-75" />
            </button>

            {openMenu === "prefs" && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-64 space-y-3 rounded-xl border border-slate-700 bg-slate-900 p-3 shadow-2xl"
              >
                {/* Theme */}
                <div>
                  <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {language === "bn" ? "থিম মোড" : "Theme Mode"}
                  </div>
                  <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-800 bg-slate-950 p-0.5">
                    <button
                      type="button"
                      onClick={() => onThemeChange("system")}
                      className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold transition ${
                        theme === "system"
                          ? "bg-teal-500 text-slate-950"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Monitor className="h-3 w-3" />
                      {language === "bn" ? "অটো" : "Auto"}
                    </button>
                    <button
                      type="button"
                      onClick={() => onThemeChange("light")}
                      className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold transition ${
                        theme === "light"
                          ? "bg-teal-500 text-slate-950"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Sun className="h-3 w-3" />
                      {language === "bn" ? "দিন" : "Day"}
                    </button>
                    <button
                      type="button"
                      onClick={() => onThemeChange("dark")}
                      className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold transition ${
                        theme === "dark"
                          ? "bg-teal-500 text-slate-950"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Moon className="h-3 w-3" />
                      {language === "bn" ? "রাত" : "Night"}
                    </button>
                  </div>
                </div>

                {/* Language */}
                <div>
                  <div className="mb-1.5 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <Globe className="h-3 w-3" />
                    {language === "bn" ? "ভাষা" : "Language"}
                  </div>
                  <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-slate-950 p-0.5">
                    <button
                      type="button"
                      onClick={() => onLanguageChange("en")}
                      className={`rounded-md py-1.5 text-[11px] font-semibold transition ${
                        language === "en"
                          ? "bg-teal-500 text-slate-950"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      English (EN)
                    </button>
                    <button
                      type="button"
                      onClick={() => onLanguageChange("bn")}
                      className={`rounded-md py-1.5 text-[11px] font-semibold transition ${
                        language === "bn"
                          ? "bg-teal-500 text-slate-950"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      বাংলা (BN)
                    </button>
                  </div>
                </div>

                {/* Currency */}
                <div>
                  <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {language === "bn" ? "কারেন্সি" : "Currency"}
                  </div>
                  <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-slate-950 p-0.5">
                    <button
                      type="button"
                      onClick={() => onCurrencyChange("USD")}
                      className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold transition ${
                        currency === "USD"
                          ? "bg-teal-500 text-slate-950"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <DollarSign className="h-3 w-3" />
                      USD
                    </button>
                    <button
                      type="button"
                      onClick={() => onCurrencyChange("INR")}
                      className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-semibold transition ${
                        currency === "INR"
                          ? "bg-teal-500 text-slate-950"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <IndianRupee className="h-3 w-3" />
                      INR
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
