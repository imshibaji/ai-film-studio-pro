import React, { useState } from "react";
import { Cpu, ArrowUpRight, RefreshCw, Check } from "lucide-react";
import { ApiProviderConfig, Currency, Language } from "../types/studio";
import { getActiveProvidersForTab } from "../utils/modelCatalog";
import { sortProvidersFreeFirst } from "../utils/storage";

interface ActiveModelBannerProps {
  providers: ApiProviderConfig[];
  tab: "Story" | "Images" | "Ads" | "Audio" | "Video" | "Cartoon" | "Editor";
  language: Language;
  currency: Currency;
  onOpenApiHub?: () => void;
  scenesCount?: number;
  onReloadScenes?: () => void | Promise<void>;
}

export const ActiveModelBanner: React.FC<ActiveModelBannerProps> = ({
  providers,
  tab,
  language,
  onOpenApiHub,
  scenesCount,
  onReloadScenes,
}) => {
  const active = sortProvidersFreeFirst(getActiveProvidersForTab(providers, tab));
  const bn = language === "bn";
  const [reloading, setReloading] = useState(false);
  const [justReloaded, setJustReloaded] = useState(false);

  const handleReload = async () => {
    if (!onReloadScenes || reloading) return;
    setReloading(true);
    try {
      await onReloadScenes();
      setJustReloaded(true);
      window.setTimeout(() => setJustReloaded(false), 1800);
    } finally {
      setReloading(false);
    }
  };

  const reloadBtn = onReloadScenes ? (
    <button
      type="button"
      onClick={() => void handleReload()}
      disabled={reloading}
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1 text-[10.5px] font-semibold transition ${
        justReloaded
          ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
          : "border-teal-500/40 bg-teal-500/10 text-teal-200 hover:bg-teal-500/20"
      }`}
      title={
        bn
          ? "Story Studio ও প্রজেক্ট থেকে লেটেস্ট সিন ও শটগুলো রিলোড করুন"
          : "Reload latest updated scenes & shots from Story Studio / Project"
      }
    >
      {justReloaded ? (
        <Check className="h-3 w-3" />
      ) : (
        <RefreshCw className={`h-3 w-3 ${reloading ? "animate-spin" : ""}`} />
      )}
      <span>
        {justReloaded
          ? bn
            ? `সিঙ্ক হয়েছে (${scenesCount ?? 0})`
            : `Synced (${scenesCount ?? 0})`
          : bn
          ? `সিন ও শট রিলোড${typeof scenesCount === "number" ? ` (${scenesCount})` : ""}`
          : `Reload Scenes & Shots${typeof scenesCount === "number" ? ` (${scenesCount})` : ""}`}
      </span>
    </button>
  ) : null;

  // When models are already active, show only the compact Reload strip (if provided)
  if (active.length > 0) {
    if (!reloadBtn) return null;
    return (
      <div className="mb-2 flex items-center justify-end gap-2">
        {reloadBtn}
      </div>
    );
  }

  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-200">
      <span className="flex min-w-0 items-center gap-1.5 truncate font-medium">
        <Cpu className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">
          {bn
            ? `এই সেকশনের (${tab}) জন্য কোনো মডেল সেটআপ করা নেই — মডেল সেটআপ করুন।`
            : `No model configured for ${tab} — set up the models to begin.`}
        </span>
      </span>
      <div className="flex shrink-0 items-center gap-1.5">
        {reloadBtn}
        {onOpenApiHub && (
          <button
            type="button"
            onClick={onOpenApiHub}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[10.5px] font-semibold hover:bg-amber-500/25"
          >
            {bn ? "মডেল ম্যানেজ" : "Manage Models"}
            <ArrowUpRight className="h-3 w-3" />
          </button>
        )}
      </div>
    </div>
  );
};
