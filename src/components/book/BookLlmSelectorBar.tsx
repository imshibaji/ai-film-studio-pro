import React from "react";
import { Cpu } from "lucide-react";
import { ApiProviderConfig, Language } from "../../types/studio";
import { sortProvidersFreeFirst } from "../../utils/storage";

interface BookLlmSelectorBarProps {
  language: Language;
  providers: ApiProviderConfig[];
  selectedProviderId: string;
  selectedModelId: string;
  onSelectProviderId: (id: string) => void;
  onSelectModelId: (id: string) => void;
}

export const BookLlmSelectorBar: React.FC<BookLlmSelectorBarProps> = ({
  language,
  providers,
  selectedProviderId,
  selectedModelId,
  onSelectProviderId,
  onSelectModelId,
}) => {
  const bn = language === "bn";
  const llmList = sortProvidersFreeFirst(
    providers.filter((p) => p.enabled && (p.category === "llm" || p.isCustom))
  );
  const activeProv = llmList.find((p) => p.id === selectedProviderId) || llmList[0];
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
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-teal-500/25 bg-slate-900/75 px-3.5 py-2 text-xs">
      <span className="flex shrink-0 items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-teal-400">
        <Cpu className="h-3.5 w-3.5" />
        {bn ? "বুক পাবলিশার LLM:" : "Publisher LLM:"}
      </span>

      <div className="flex flex-1 flex-wrap items-center gap-2">
        <label className="flex items-center gap-1.5">
          <span className="text-[10.5px] font-semibold text-slate-400">
            {bn ? "প্রোভাইডার:" : "Provider:"}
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
            className="max-w-[230px] rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11.5px] font-semibold text-slate-100 focus:border-teal-500 focus:outline-none"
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

        <label className="flex items-center gap-1.5">
          <span className="text-[10.5px] font-semibold text-slate-400">
            {bn ? "মডেল:" : "Model:"}
          </span>
          <select
            value={activeModel}
            onChange={(e) => onSelectModelId(e.target.value)}
            className="max-w-[270px] rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 font-mono text-[11px] font-semibold text-teal-200 focus:border-teal-500 focus:outline-none"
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
};
