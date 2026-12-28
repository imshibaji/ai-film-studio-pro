import React from "react";
import { Cpu, ArrowUpRight } from "lucide-react";
import { ApiProviderConfig, Currency, Language } from "../types/studio";
import { getActiveProvidersForTab } from "../utils/modelCatalog";
import { sortProvidersFreeFirst } from "../utils/storage";

interface ActiveModelBannerProps {
  providers: ApiProviderConfig[];
  tab: "Story" | "Images" | "Ads" | "Audio" | "Video" | "Cartoon" | "Editor";
  language: Language;
  currency: Currency;
  onOpenApiHub?: () => void;
}

export const ActiveModelBanner: React.FC<ActiveModelBannerProps> = ({
  providers,
  tab,
  language,
  onOpenApiHub,
}) => {
  const active = sortProvidersFreeFirst(getActiveProvidersForTab(providers, tab));
  const bn = language === "bn";

  // Hide the banner completely when models are already active (keeps UI clean & uncluttered)
  if (active.length > 0) {
    return null;
  }

  return (
    <div className="mb-3 flex items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-200">
      <span className="flex min-w-0 items-center gap-1.5 truncate font-medium">
        <Cpu className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">
          {bn
            ? `এই সেকশনের (${tab}) জন্য কোনো মডেল সেটআপ করা নেই — মডেল সেটআপ করুন।`
            : `No model configured for ${tab} — set up the models to begin.`}
        </span>
      </span>
      {onOpenApiHub && (
        <button
          type="button"
          onClick={onOpenApiHub}
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[10.5px] font-semibold hover:bg-amber-500/25"
        >
          {bn ? "মডেল ম্যানেজ" : "Manage Models"}
          <ArrowUpRight className="h-3 w-3" />
        </button>
      )}
    </div>
  );
};
