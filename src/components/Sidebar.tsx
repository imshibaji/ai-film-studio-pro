import React from "react";
import {
  FolderKanban,
  Layers,
  Target,
  BookOpen,
  Image as ImageIcon,
  Mic,
  Clapperboard,
  Sparkles,
  Film,
  PlugZap,
  Wallet,
  RefreshCw,
  Settings,
} from "lucide-react";
import { Currency, Language, StudioTab } from "../types/studio";
import { t } from "../utils/i18n";
import { formatMoney, FxRateInfo } from "../utils/currency";

interface SidebarProps {
  activeTab: StudioTab;
  onSelectTab: (tab: StudioTab) => void;
  language: Language;
  currency: Currency;
  estimatedRunCostUsd: number;
  actualSpendUsd: number;
  fxInfo: FxRateInfo;
  fxLoading: boolean;
  onRefreshFx: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  language,
  currency,
  estimatedRunCostUsd,
  actualSpendUsd,
  fxInfo,
  fxLoading,
  onRefreshFx,
}) => {
  const dict = t(language);

  const navItems: {
    id: StudioTab;
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: "projects",
      label: dict.navProjects,
      desc: dict.navProjectsDesc,
      icon: FolderKanban,
    },
    {
      id: "references",
      label: language === "bn" ? "রেফারেন্স অ্যানালাইজার" : "Reference Analyzer",
      desc: language === "bn" ? "ইমেজ, অডিও, ভিডিও ও টেক্সট" : "Image, Audio, Video & Text",
      icon: Layers,
    },
    {
      id: "audience",
      label: dict.navAudience,
      desc: dict.navAudienceDesc,
      icon: Target,
    },
    {
      id: "story",
      label: dict.navStory,
      desc: dict.navStoryDesc,
      icon: BookOpen,
    },
    {
      id: "cartoon",
      label: dict.navCartoon,
      desc: dict.navCartoonDesc,
      icon: Sparkles,
    },
    {
      id: "ad",
      label: language === "bn" ? "ইমেজ জেনারেশন" : "Image Generation",
      desc: language === "bn" ? "স্টাইল, ক্যারেক্টার ও অ্যাড" : "Styles, Characters & Ads",
      icon: ImageIcon,
    },
    {
      id: "audio",
      label: language === "bn" ? "অডিও স্টুডিও" : "Audio Studio",
      desc: language === "bn" ? "ভয়েস, মিউজিক ও SFX" : "Voiceover, Score & SFX",
      icon: Mic,
    },
    {
      id: "video",
      label: language === "bn" ? "ভিডিও জেনারেশন" : "Video Gen Studio",
      desc: language === "bn" ? "Veo 3, Kling, Seedance" : "Veo 3, Kling, Seedance",
      icon: Clapperboard,
    },
    {
      id: "editor",
      label: dict.navEditor,
      desc: dict.navEditorDesc,
      icon: Film,
    },
    {
      id: "api",
      label: dict.navApi,
      desc: dict.navApiDesc,
      icon: PlugZap,
    },
    {
      id: "cost",
      label: dict.navCost,
      desc: dict.navCostDesc,
      icon: Wallet,
    },
    {
      id: "prompts",
      label: language === "bn" ? "How to Write Prompts" : "How to Write Prompts",
      desc: language === "bn" ? "A–Z গাইড (বাংলা · হিন্দি · EN)" : "A–Z guide (EN · BN · HI)",
      icon: BookOpen,
    },
    {
      id: "settings",
      label: dict.navSettings,
      desc: dict.navSettingsDesc,
      icon: Settings,
    },
  ];

  return (
    <aside className="no-print w-full shrink-0 border-b border-slate-800/80 bg-slate-950/70 lg:h-full lg:w-64 lg:overflow-y-auto lg:border-b-0 lg:border-r">
      <nav className="flex gap-1.5 overflow-x-auto p-3 lg:flex-col lg:overflow-visible">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-active={active ? "true" : "false"}
              onClick={() => onSelectTab(item.id)}
              className={`group flex min-w-max items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition lg:min-w-0 lg:w-full ${
                active
                  ? "border-teal-500/40 bg-teal-500/12 text-teal-200 shadow-sm shadow-teal-950/40"
                  : "border-transparent bg-transparent text-slate-400 hover:border-slate-800 hover:bg-slate-900/70 hover:text-slate-100"
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${
                  active
                    ? "bg-teal-500 text-slate-950"
                    : "bg-slate-900 text-slate-400 group-hover:text-teal-300"
                }`}
              >
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">
                  {item.label}
                </span>
                <span className="hidden truncate text-[11px] text-slate-500 lg:block">
                  {item.desc}
                </span>
              </span>
            </button>
          );
        })}
      </nav>

      {/* Budget Summary Footer */}
      <div className="hidden p-3 pt-2 lg:block">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Est. / Project</span>
            <span className="font-mono font-semibold text-teal-300">
              {formatMoney(estimatedRunCostUsd, currency)}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
            <span>Ledger Total</span>
            <span className="font-mono font-semibold text-slate-200">
              {formatMoney(actualSpendUsd, currency)}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-slate-800 pt-2 text-[10px] text-slate-500">
            <div>
              <span className="font-mono text-slate-300">
                1 USD = ₹{fxInfo.rate.toFixed(2)}
              </span>
              <span
                className={`ml-1 rounded px-1 py-0.5 text-[9px] font-semibold uppercase ${
                  fxInfo.source === "live"
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "bg-slate-800 text-slate-400"
                }`}
              >
                {fxLoading ? "sync" : fxInfo.source}
              </span>
              {fxInfo.updatedAt && (
                <div className="text-[9px] text-slate-500">
                  {fxInfo.provider} · {fxInfo.updatedAt}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={onRefreshFx}
              disabled={fxLoading}
              className="rounded border border-slate-700 bg-slate-950 p-1 text-slate-400 hover:border-teal-500 hover:text-teal-300 disabled:opacity-50"
              title="Fetch live USD → INR rate"
            >
              <RefreshCw className={`h-3 w-3 ${fxLoading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
