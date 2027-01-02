import { LlmDefaultsSettingsCard } from "./settings/LlmDefaultsSettingsCard";
import { ImageDefaultsSettingsCard } from "./settings/ImageDefaultsSettingsCard";
import React, { useState } from "react";
import {
  Settings,
  Save,
  HardDrive,
  RotateCcw,
  Trash2,
  Sun,
  Moon,
  Monitor,
  Globe,
  RefreshCw,
  FolderOpen,
  CheckCircle2,
} from "lucide-react";
import { Currency, Language, ThemeMode } from "../types/studio";
import { ThemePresetPicker } from "./settings/ThemePresetPicker";
import { VersionHistoryPanel } from "./VersionHistoryPanel";
import { ProjectVersionMeta } from "../utils/versionHistory";

export interface SettingsViewProps {
  language: Language;
  currency: Currency;
  theme: ThemeMode;
  appVersion: string;
  activeProjectName: string;
  activeProjectPath: string | null;
  autoSaveEnabled: boolean;
  autoSaveDelayMs: number;
  historyRetentionLimit: number;
  onChangeHistoryRetentionLimit: (limit: number) => void;
  onSaveVersionSnapshot: (label: string) => Promise<ProjectVersionMeta | null>;
  onRestoreVersionSnapshot: (id: string, label: string) => Promise<boolean>;
  onChangeLanguage: (lang: Language) => void;
  onChangeCurrency: (curr: Currency) => void;
  onChangeTheme: (mode: ThemeMode) => void;
  onChangeAutoSaveEnabled: (enabled: boolean) => void;
  onChangeAutoSaveDelayMs: (ms: number) => void;
  onManualSaveAll: () => void;
  onOpenProjectTab: () => void;
  onCheckUpdates: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  language,
  currency,
  theme,
  appVersion,
  activeProjectName,
  activeProjectPath,
  autoSaveEnabled,
  autoSaveDelayMs,
  historyRetentionLimit,
  onChangeHistoryRetentionLimit,
  onSaveVersionSnapshot,
  onRestoreVersionSnapshot,
  onChangeLanguage,
  onChangeCurrency,
  onChangeTheme,
  onChangeAutoSaveEnabled,
  onChangeAutoSaveDelayMs,
  onManualSaveAll,
  onOpenProjectTab,
  onCheckUpdates,
}) => {
  const bn = language === "bn";
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3000);
  };

  const handleClearCache = () => {
    const ok = window.confirm(
      bn
        ? "ব্রাউজার ক্যাশ (localStorage) ক্লিয়ার করবেন? আপনার হার্ডডিস্কের প্রজেক্ট ফাইলগুলো অক্ষত থাকবে।"
        : "Clear app browser cache (localStorage)? Your hard-disk project files will NOT be deleted."
    );
    if (!ok) return;
    const savedApis = localStorage.getItem("afas_api_providers_v1");
    localStorage.clear();
    if (savedApis) localStorage.setItem("afas_api_providers_v1", savedApis);
    flash(bn ? "ক্যাশ ক্লিয়ার হয়েছে (API সেটিংস ও কী সংরক্ষিত আছে) — রিলোড হচ্ছে..." : "Cache cleared (API settings & keys preserved) — reloading...");
    setTimeout(() => window.location.reload(), 700);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-100">
            <Settings className="h-6 w-6 text-teal-400" />
            {bn ? "অ্যাপ সেটিংস" : "App Settings"}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {bn
              ? "অটো-সেভ, হার্ডডিস্ক স্টোরেজ, থিম, ভাষা, কারেন্সি এবং অ্যাপ মেইনটেন্যান্স কনফিগার করুন।"
              : "Configure auto-save, hard-disk storage, theme, language, currency, and maintenance."}
          </p>
        </div>
        {statusMsg && (
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {statusMsg}
          </div>
        )}
      </div>

      {/* Storage & Auto-Save */}
      <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
          <HardDrive className="h-4 w-4 text-teal-400" />
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">
            {bn ? "স্টোরেজ ও অটো-সেভ" : "Storage & Auto-Save"}
          </h2>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/60 px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-200">{activeProjectName}</p>
            <p className="truncate font-mono text-[11px] text-slate-400">
              {activeProjectPath || (bn ? "কোনো ডিস্ক ফোল্ডার ওপেন করা হয়নি" : "No disk folder opened yet")}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenProjectTab}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-teal-500/50"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              {bn ? "প্রজেক্ট খুলুন" : "Open Project"}
            </button>
            <button
              type="button"
              onClick={() => {
                onManualSaveAll();
                flash(bn ? "সব ডেটা ডিস্কে সেভ করা হয়েছে" : "Saved all project data to disk");
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-teal-400"
            >
              <Save className="h-3.5 w-3.5" />
              {bn ? "এখনই সেভ করুন" : "Save All Now"}
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-800 bg-slate-950/40 px-4 py-3">
            <div>
              <p className="text-xs font-semibold text-slate-200">
                {bn ? "হার্ডডিস্কে অটো-সেভ" : "Auto-Save to Hard Disk"}
              </p>
              <p className="text-[11px] text-slate-400">
                {bn ? "যেকোনো পরিবর্তন অটোমেটিক ডিস্কে স্টোর হবে" : "Automatically writes changes to disk"}
              </p>
            </div>
            <input
              type="checkbox"
              checked={autoSaveEnabled}
              onChange={(e) => onChangeAutoSaveEnabled(e.target.checked)}
              className="h-4 w-4 accent-teal-500"
            />
          </label>

          <div className="rounded-lg border border-slate-800 bg-slate-950/40 px-4 py-3">
            <p className="mb-1.5 text-xs font-semibold text-slate-200">
              {bn ? "অটো-সেভ ডিলে" : "Auto-Save Delay"}
            </p>
            <div className="flex gap-2">
              {[350, 1000, 3000].map((ms) => (
                <button
                  key={ms}
                  type="button"
                  onClick={() => onChangeAutoSaveDelayMs(ms)}
                  className={`flex-1 rounded-md border px-2 py-1 text-xs font-semibold transition ${
                    autoSaveDelayMs === ms
                      ? "border-teal-500 bg-teal-500/20 text-teal-300"
                      : "border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {ms < 1000 ? `${ms}ms` : `${ms / 1000}s`}
                </button>
              ))}
            </div>
          </div>
        </div>

        <ThemePresetPicker bn={bn} theme={theme} onChangeTheme={onChangeTheme} />
      </section>

      {/* Version History & Snapshots */}
      <VersionHistoryPanel
        language={language}
        activeProjectPath={activeProjectPath}
        retentionLimit={historyRetentionLimit}
        onChangeRetentionLimit={onChangeHistoryRetentionLimit}
        onSaveSnapshot={onSaveVersionSnapshot}
        onRestoreSnapshot={onRestoreVersionSnapshot}
      />

      {/* Appearance & Localization */}
      <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
          <Globe className="h-4 w-4 text-teal-400" />
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">
            {bn ? "থিম, ভাষা ও কারেন্সি" : "Appearance & Localization"}
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-300">{bn ? "থিম" : "Theme"}</p>
            <div className="flex gap-1.5">
              {(
                [
                  { id: "system", label: "Auto", Icon: Monitor },
                  { id: "light", label: "Day", Icon: Sun },
                  { id: "dark", label: "Night", Icon: Moon },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeTheme(id)}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-md border py-1.5 text-xs font-semibold ${
                    theme === id
                      ? "border-teal-500 bg-teal-500/20 text-teal-300"
                      : "border-slate-700 bg-slate-900 text-slate-400"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-300">{bn ? "ভাষা" : "Language"}</p>
            <div className="flex gap-1.5">
              {(["en", "bn"] as const).map((lng) => (
                <button
                  key={lng}
                  type="button"
                  onClick={() => onChangeLanguage(lng)}
                  className={`flex-1 rounded-md border py-1.5 text-xs font-semibold ${
                    language === lng
                      ? "border-teal-500 bg-teal-500/20 text-teal-300"
                      : "border-slate-700 bg-slate-900 text-slate-400"
                  }`}
                >
                  {lng === "en" ? "English" : "বাংলা"}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-300">{bn ? "কারেন্সি" : "Currency"}</p>
            <div className="flex gap-1.5">
              {(["USD", "INR"] as const).map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => onChangeCurrency(cur)}
                  className={`flex-1 rounded-md border py-1.5 text-xs font-semibold ${
                    currency === cur
                      ? "border-teal-500 bg-teal-500/20 text-teal-300"
                      : "border-slate-700 bg-slate-900 text-slate-400"
                  }`}
                >
                  {cur === "USD" ? "$ USD" : "₹ INR"}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Maintenance & App Info */}
      <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
          <RotateCcw className="h-4 w-4 text-teal-400" />
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">
            {bn ? "মেইনটেন্যান্স ও আপডেট" : "Maintenance & Updates"}
          </h2>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-400">
            <span className="font-bold text-slate-200">AI Film Studio Pro</span> ·{" "}
            <span className="font-mono text-teal-300">v{appVersion}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onCheckUpdates}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-teal-500/50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {bn ? "আপডেট চেক করুন" : "Check Updates"}
            </button>
            <button
              type="button"
              onClick={handleClearCache}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {bn ? "ক্যাশ ক্লিয়ার করুন" : "Clear App Cache"}
            </button>
          </div>
        </div>
      </section>
      <LlmDefaultsSettingsCard language={language} />
      <ImageDefaultsSettingsCard language={language} />
    </div>
  );
};
