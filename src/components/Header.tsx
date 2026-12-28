import React from "react";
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
  terminalOpen: boolean;
  onToggleTerminal: () => void;
  hasUpdateAvailable?: boolean;
  onOpenUpdater?: () => void;
  ffmpegReady?: boolean;
  ffmpegSource?: string;
  onOpenFfmpeg?: () => void;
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
  terminalOpen,
  onToggleTerminal,
  hasUpdateAvailable,
  onOpenUpdater,
  ffmpegReady,
  ffmpegSource,
  onOpenFfmpeg,
  localActiveCount,
  paidActiveCount,
}) => {
  const dict = t(language);
  const nativeMode = isTauriRuntime();

  return (
    <header className="no-print sticky top-0 z-30 w-full border-b border-slate-800/90 bg-slate-950/95 backdrop-blur">
      <div className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Branding & Sidebar Toggle */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900 text-slate-300 transition hover:border-teal-500/60 hover:text-teal-300"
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
            className="h-10 w-10 rounded-xl border border-teal-500/30 object-cover shadow-lg shadow-teal-500/15"
          />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-slate-100 sm:text-lg">
                {APP_NAME}
              </h1>
              <span className="rounded-md border border-teal-500/30 bg-teal-500/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-teal-300">
                v{APP_VERSION}
              </span>
              <span
                className={`hidden items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium sm:inline-flex ${
                  nativeMode
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-slate-700 bg-slate-900 text-slate-400"
                }`}
              >
                <Cpu className="h-3 w-3" />
                {nativeMode ? dict.desktopReady : dict.browserPreview}
              </span>
            </div>
            <p className="text-xs text-slate-400">{dict.appTagline}</p>
          </div>
        </div>

        {/* Status pills & toggles */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="hidden items-center gap-2 md:flex">
            <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
              {localActiveCount} {dict.localActive}
            </span>
            <span className="rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300">
              {paidActiveCount} {dict.paidActive}
            </span>
          </div>

          {/* Project Workspace Button */}
          <button
            type="button"
            onClick={onOpenProjectManager}
            className="inline-flex max-w-[180px] items-center gap-1.5 rounded-lg border border-teal-500/40 bg-teal-500/10 px-2.5 py-1.5 text-xs font-semibold text-teal-300 transition hover:bg-teal-500/20"
            title={language === "bn" ? "প্রজেক্ট তৈরি / লোড / সেভ করুন" : "Create, Load or Save Project"}
          >
            <FolderKanban className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{activeProjectName}</span>
          </button>

          {/* Global Save Button (Ctrl+S / Cmd+S) */}
          {onManualSave && (
            <button
              type="button"
              onClick={onManualSave}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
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
              <span>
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

          {/* Built-In FFmpeg Engine Status Button */}
          {onOpenFfmpeg && (
            <button
              type="button"
              onClick={onOpenFfmpeg}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${
                ffmpegReady
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                  : "border-amber-500/50 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
              }`}
              title={
                ffmpegReady
                  ? `FFmpeg Ready (${ffmpegSource || "active"}) — Click for diagnostics & presets`
                  : language === "bn"
                  ? "FFmpeg পাওয়া যায়নি — ইনবিল্ট ইনস্টল করতে ক্লিক করুন"
                  : "FFmpeg missing — Click to install built-in FFmpeg"
              }
            >
              <Film className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">
                {ffmpegReady ? "FFmpeg" : language === "bn" ? "FFmpeg সেটআপ" : "FFmpeg!"}
              </span>
            </button>
          )}

          {/* GitHub Auto-Update Button */}
          {onOpenUpdater && (
            <button
              type="button"
              onClick={onOpenUpdater}
              className={`relative inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${
                hasUpdateAvailable
                  ? "border-amber-500/60 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
                  : "border-slate-700/80 bg-slate-900 text-slate-300 hover:border-teal-500/60 hover:text-teal-300"
              }`}
              title={language === "bn" ? "গিটহাব থেকে আপডেট চেক করুন" : "Check GitHub for updates"}
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">
                {hasUpdateAvailable ? (language === "bn" ? "আপডেট!" : "Update!") : (language === "bn" ? "আপডেট" : "Update")}
              </span>
              {hasUpdateAvailable && (
                <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-slate-950" />
              )}
            </button>
          )}

          {/* In-App Debugger / Terminal Toggle */}
          <button
            type="button"
            onClick={onToggleTerminal}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              terminalOpen
                ? "border-teal-500 bg-teal-500/20 text-teal-300"
                : "border-slate-700/80 bg-slate-900 text-slate-300 hover:border-teal-500/60 hover:text-teal-300"
            }`}
            title={language === "bn" ? "টার্মিনাল ও ডিবাগার খুলুন/বন্ধ করুন" : "Toggle Terminal & Debugger"}
          >
            <Terminal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Debug</span>
          </button>

          {/* Theme Toggle: Auto (System) / Day / Night */}
          <div
            className="flex items-center rounded-lg border border-slate-700/80 bg-slate-900 p-0.5"
            role="group"
            aria-label="Theme mode"
          >
            <button
              type="button"
              onClick={() => onThemeChange("system")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition ${
                theme === "system"
                  ? "bg-teal-500 text-slate-950 shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
              title={
                language === "bn"
                  ? "সিস্টেম অনুযায়ী অটো ডে/নাইট"
                  : "Auto (Follow System OS Theme)"
              }
            >
              <Monitor className="h-3 w-3" />
              <span className="hidden sm:inline">
                {language === "bn" ? "অটো" : "Auto"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onThemeChange("light")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition ${
                theme === "light"
                  ? "bg-teal-500 text-slate-950 shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
              title={language === "bn" ? "ডে (লাইট) মোড" : "Day (Light) Mode"}
            >
              <Sun className="h-3 w-3" />
              <span className="hidden sm:inline">
                {language === "bn" ? "দিন" : "Day"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onThemeChange("dark")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition ${
                theme === "dark"
                  ? "bg-teal-500 text-slate-950 shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
              title={language === "bn" ? "নাইট (ডার্ক) মোড" : "Night (Dark) Mode"}
            >
              <Moon className="h-3 w-3" />
              <span className="hidden sm:inline">
                {language === "bn" ? "রাত" : "Night"}
              </span>
            </button>
          </div>

          {/* Language Toggle */}
          <div className="flex items-center rounded-lg border border-slate-700/80 bg-slate-900 p-0.5">
            <span className="px-2 text-slate-500" aria-hidden="true">
              <Globe className="h-3.5 w-3.5" />
            </span>
            <button
              type="button"
              onClick={() => onLanguageChange("en")}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                language === "en"
                  ? "bg-teal-500 text-slate-950 shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange("bn")}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                language === "bn"
                  ? "bg-teal-500 text-slate-950 shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              বাংলা
            </button>
          </div>

          {/* Currency Toggle */}
          <div className="flex items-center rounded-lg border border-slate-700/80 bg-slate-900 p-0.5">
            <button
              type="button"
              onClick={() => onCurrencyChange("USD")}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                currency === "USD"
                  ? "bg-teal-500 text-slate-950 shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <DollarSign className="h-3 w-3" />
              USD
            </button>
            <button
              type="button"
              onClick={() => onCurrencyChange("INR")}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                currency === "INR"
                  ? "bg-teal-500 text-slate-950 shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <IndianRupee className="h-3 w-3" />
              INR
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
