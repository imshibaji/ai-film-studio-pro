import React from "react";
import { Loader2, RotateCcw, Send, Sparkles, Trash2 } from "lucide-react";
import { ApiProviderConfig, Language, StudioTab } from "../../types/studio";
import { sortProvidersFreeFirst } from "../../utils/storage";
import {
  ReferenceItem,
  ReferenceRole,
  ReferenceScope,
  REFERENCE_ROLE_OPTIONS,
} from "../../types/references";

interface ReferenceInspectorPaneProps {
  language: Language;
  item: ReferenceItem | null;
  analyzing: boolean;
  providers?: ApiProviderConfig[];
  selectedProviderId?: string;
  selectedModelId?: string;
  onSelectProviderId?: (id: string) => void;
  onSelectModelId?: (id: string) => void;
  directLiteralMode?: boolean;
  onToggleDirectLiteralMode?: (next: boolean) => void;
  onUpdateItem: (patch: Partial<ReferenceItem>) => void;
  onAnalyzeItem: () => void;
  onClearAnalysis?: () => void;
  onDeleteItem: () => void;
  onNavigateStudio: (tab: StudioTab) => void;
}

export const ReferenceInspectorPane: React.FC<ReferenceInspectorPaneProps> = ({
  language,
  item,
  analyzing,
  providers = [],
  selectedProviderId = "",
  selectedModelId = "",
  onSelectProviderId,
  onSelectModelId,
  directLiteralMode = true,
  onToggleDirectLiteralMode,
  onUpdateItem,
  onAnalyzeItem,
  onClearAnalysis,
  onDeleteItem,
  onNavigateStudio,
}) => {
  const bn = language === "bn";

  if (!item) {
    return (
      <div className="flex h-full min-h-[260px] items-center justify-center rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-center text-xs text-slate-500">
        {bn
          ? "অ্যানালাইজ ও কন্ট্রোল করতে একটি রেফারেন্স নির্বাচন করুন।"
          : "Select a reference to configure its role, weight, and AI analysis."}
      </div>
    );
  }

  const roles = REFERENCE_ROLE_OPTIONS[item.group];

  return (
    <div className="flex h-full max-h-[600px] min-h-0 flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900/70 lg:max-h-full">
      <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-3 py-2.5">
        <span className="text-xs font-bold uppercase tracking-wide text-slate-200">
          {bn ? "অ্যানালাইজার ও কন্ট্রোল" : "Analyzer & Controls"}
        </span>
        <button
          type="button"
          onClick={onDeleteItem}
          className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
          title={bn ? "রেফারেন্স মুছুন" : "Delete Reference"}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 text-xs">
        {/* Role & Scope */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-400">
              {bn ? "রোল (কিসের জন্য ব্যবহার)" : "Reference Role"}
            </span>
            <select
              value={item.role}
              onChange={(e) => onUpdateItem({ role: e.target.value as ReferenceRole })}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100"
            >
              {roles.map((r) => (
                <option key={r.value} value={r.value}>
                  {bn ? r.labelBn : r.labelEn}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-400">
              {bn ? "স্কোপ (Scope)" : "Scope"}
            </span>
            <select
              value={item.scope}
              onChange={(e) => onUpdateItem({ scope: e.target.value as ReferenceScope })}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100"
            >
              <option value="global">{bn ? "Global (পুরো ফিল্ম)" : "Global (Entire Film)"}</option>
              <option value="scene">{bn ? "Scene Level" : "Scene Level"}</option>
              <option value="shot">{bn ? "Shot Level" : "Shot Level"}</option>
            </select>
          </label>
        </div>

        {/* Influence Weight Slider */}
        <div className="space-y-1 rounded-lg border border-slate-800 bg-slate-950/50 p-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-300">
              {bn ? "প্রভাব (Influence Weight)" : "Influence Weight"}
            </span>
            <span className="font-mono font-bold text-teal-300">
              {Math.round(item.weight * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={item.weight}
            onChange={(e) => onUpdateItem({ weight: Number(e.target.value) })}
            className="w-full accent-teal-500"
          />
        </div>

        {/* User Notes */}
        <label className="block space-y-1">
          <span className="text-[11px] font-semibold text-slate-400">
            {bn ? "বর্ণনা / নির্দেশনা নোটস" : "Reference Notes / Intent"}
          </span>
          <textarea
            value={item.userNotes || ""}
            onChange={(e) => onUpdateItem({ userNotes: e.target.value })}
            rows={3}
            placeholder={
              bn
                ? "যেমন: এই ইমেজের নিয়ন টিল-অ্যাম্বার লাইটিং ব্যবহার করো, মুখ নয়..."
                : "e.g., Use only the teal-amber lighting mood, not the face..."
            }
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
          />
        </label>

        {providers.length > 0 && onSelectProviderId && onSelectModelId && (() => {
          const llmList = sortProvidersFreeFirst(
            providers.filter((p) => p.enabled && p.category === "llm")
          );
          const activeProv =
            llmList.find((p) => p.id === selectedProviderId) || llmList[0];
          const liveModels = Array.from(
            new Set([
              ...(activeProv?.model?.trim() ? [activeProv.model.trim()] : []),
              ...((activeProv?.loadedModels || []).filter(Boolean)),
              ...((activeProv?.customModels || []).map((m) => m.id).filter(Boolean)),
            ])
          );
          const activeModel = liveModels.includes(selectedModelId)
            ? selectedModelId
            : activeProv?.model?.trim() || liveModels[0] || "";
          return (
            <div className="space-y-1.5 rounded-lg border border-slate-700/80 bg-slate-950/70 p-2">
              <div className="grid grid-cols-1 gap-1.5">
                <label className="block">
                  <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-wide text-teal-400">
                    {bn ? "প্রোভাইডার (FREE আগে)" : "Provider (FREE first)"}
                  </span>
                  <select
                    value={activeProv?.id || ""}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      const nextProv = llmList.find((p) => p.id === nextId);
                      onSelectProviderId(nextId);
                      const nextModels = Array.from(
                        new Set([
                          ...(nextProv?.model?.trim() ? [nextProv.model.trim()] : []),
                          ...((nextProv?.loadedModels || []).filter(Boolean)),
                          ...((nextProv?.customModels || []).map((m) => m.id).filter(Boolean)),
                        ])
                      );
                      onSelectModelId(nextProv?.model?.trim() || nextModels[0] || "");
                    }}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-slate-100 focus:border-teal-500 focus:outline-none"
                  >
                    {llmList.length > 0 ? (
                      llmList.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name.split(" (")[0]} {p.tier === "free_local" ? "(FREE)" : ""}
                        </option>
                      ))
                    ) : (
                      <option value="">
                        {bn ? "API Hub-এ LLM চালু করুন" : "Enable an LLM in API Hub"}
                      </option>
                    )}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    {bn ? "মডেল (লাইভ/ভেরিফায়েড)" : "Model (Live/Verified)"}
                  </span>
                  <select
                    value={activeModel}
                    onChange={(e) => onSelectModelId(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[10.5px] font-semibold text-teal-200 focus:border-teal-500 focus:outline-none"
                  >
                    {liveModels.length > 0 ? (
                      liveModels.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))
                    ) : (
                      <option value="">
                        {bn ? "— কোনো লাইভ মডেল নেই —" : "— No live model —"}
                      </option>
                    )}
                  </select>
                </label>
              </div>
            </div>
          );
        })()}

                {onToggleDirectLiteralMode && (
          <label
            className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 px-2.5 py-1.5 text-[10.5px] font-semibold text-amber-200"
            title={
              bn
                ? "লোকাল আনসেন্সরড Vision মডেলের জন্য আসল পিক্সেল পাঠিয়ে কোনো ঘুরিয়ে-ফিরিয়ে না বলে সরাসরি (literal) বিশ্লেষণ ও প্রম্পট তৈরি করে।"
                : "Sends real image pixels to local uncensored vision models and requests exact, direct literal descriptions without softening."
            }
          >
            <span className="truncate">
              {bn ? "ডিরেক্ট লিটারাল (আনফিল্টার্ড)" : "Direct Literal (Unfiltered)"}
            </span>
            <input
              type="checkbox"
              checked={directLiteralMode}
              onChange={(e) => onToggleDirectLiteralMode(e.target.checked)}
              className="h-3.5 w-3.5 shrink-0 accent-amber-500"
            />
          </label>
        )}

        {/* Analyze + Compact Detailed Report Buttons (Side by Side) */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={analyzing}
            onClick={onAnalyzeItem}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-2.5 py-2 text-[11.5px] font-bold text-white shadow hover:bg-teal-500 disabled:opacity-50"
          >
            {analyzing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {analyzing
              ? bn ? "চলছে..." : "Analyzing..."
              : bn ? "Analyze AI" : "Analyze AI"}
          </button>
          <button
            type="button"
            disabled={!item.analysis}
            onClick={() => document.getElementById("ref-detailed-report")?.scrollIntoView({ behavior: "smooth", block: "start" })}
            title={bn ? "বিস্তারিত রিপোর্ট, লুক, এনভায়রনমেন্ট ও প্রপ ট্যাবে যান" : "Jump to Detailed Report, Look, Env, Prop & Studio Briefs"}
            className="flex shrink-0 items-center justify-center rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/15 px-2.5 py-2 text-[11px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/25 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {bn ? "রিপোর্ট ↓" : "Report ↓"}
          </button>
          {item.analysis && onClearAnalysis && (
            <button
              type="button"
              onClick={onClearAnalysis}
              title={bn ? "শুধু অ্যানালাইসিস ক্লিন করুন (ফাইল মুছবে না)" : "Clear this item's analysis (keeps file safe)"}
              className="flex shrink-0 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-500/10 px-2 py-2 text-amber-300 hover:bg-amber-500/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Analysis Output */}
        {item.analysis && (
          <div className="space-y-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wide text-emerald-400">
                {bn ? "সারাংশ" : "Summary"}
              </div>
              <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-200">
                {item.analysis.summary}
              </p>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wide text-teal-400">
                English Prompt Tokens (Locked)
              </div>
              <p className="mt-0.5 rounded-lg border border-slate-800 bg-slate-950/70 p-2 font-mono text-[10.5px] leading-relaxed text-teal-200">
                {item.analysis.englishPromptTokens}
              </p>
            </div>

            {item.analysis.colorPalette && item.analysis.colorPalette.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {item.analysis.colorPalette.map((hex) => (
                  <span
                    key={hex}
                    className="flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-sm border border-white/20"
                      style={{ backgroundColor: hex }}
                    />
                    {hex}
                  </span>
                ))}
              </div>
            )}

            {item.analysis.tags && item.analysis.tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {item.analysis.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

      </div>

      {/* Quick Send to Studio (Pinned Footer) */}
      <div className="shrink-0 space-y-1.5 border-t border-slate-800 bg-slate-900/95 p-3">
          <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
            {bn ? "স্টুডিওতে ব্যবহার করুন" : "Use in Studio"}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onNavigateStudio("ad")}
              className="flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-teal-500/60 hover:text-teal-300"
            >
              <Send className="h-3 w-3" />
              Image Gen
            </button>
            <button
              type="button"
              onClick={() => onNavigateStudio("video")}
              className="flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-teal-500/60 hover:text-teal-300"
            >
              <Send className="h-3 w-3" />
              Video Gen
            </button>
            <button
              type="button"
              onClick={() => onNavigateStudio("audio")}
              className="flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-teal-500/60 hover:text-teal-300"
            >
              <Send className="h-3 w-3" />
              Audio
            </button>
            <button
              type="button"
              onClick={() => onNavigateStudio("story")}
              className="flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-teal-500/60 hover:text-teal-300"
            >
              <Send className="h-3 w-3" />
              Story
            </button>
        </div>
      </div>
    </div>
  );
};
