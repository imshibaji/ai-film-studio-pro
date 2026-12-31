import React, { useEffect, useState } from "react";
import { Check, ChevronDown, ChevronUp, ClipboardCopy, Paperclip, Sparkles, X } from "lucide-react";
import { Language, StudioTab } from "../../types/studio";
import { ReferenceGroup, ReferenceItem } from "../../types/references";
import {
  buildReferencePromptBlock,
  filterActiveReferences,
  loadReferencesIndex,
} from "../../utils/referenceStorage";
import { ReferenceThumbnail } from "./ReferenceThumbnail";

interface ReferenceAttachBarProps {
  language: Language;
  activeProjectPath?: string;
  groups?: ReferenceGroup[];
  onCopyPromptBlock?: (block: string) => void;
  onOpenAnalyzer?: (tab: StudioTab) => void;
}

const FOCUSED_REF_KEY = "afas_focused_reference_id_v1";

/**
 * Compact docked bottom-right floating reference tray for Image/Video/Audio/Story studios.
 * Keeps the top of every studio completely clean and uncluttered.
 */
export const ReferenceAttachBar: React.FC<ReferenceAttachBarProps> = ({
  language,
  activeProjectPath,
  groups,
  onCopyPromptBlock,
  onOpenAnalyzer,
}) => {
  const [items, setItems] = useState<ReferenceItem[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const bn = language === "bn";

  const refresh = () => {
    loadReferencesIndex(activeProjectPath).then((idx) => {
      setItems(idx.items || []);
    });
    try {
      const f = localStorage.getItem(FOCUSED_REF_KEY);
      if (f) {
        setFocusedId(f);
      }
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    refresh();
    const handler = () => refresh();
    window.addEventListener("afas_references_updated", handler);
    return () => window.removeEventListener("afas_references_updated", handler);
  }, [activeProjectPath]);

  const active = filterActiveReferences(items, { groups });
  if (active.length === 0) return null;

  const block = buildReferencePromptBlock(items, { groups });

  const copyText = (text: string, key: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    onCopyPromptBlock?.(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="fixed bottom-4 right-5 z-40 flex flex-col items-end gap-2 text-xs">
      {/* Expanded Floating Drawer */}
      {expanded && (
        <div className="w-[340px] max-w-[calc(100vw-2.5rem)] overflow-hidden rounded-2xl border border-teal-500/45 bg-slate-900/95 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-3 py-2">
            <div className="flex items-center gap-1.5 text-teal-300">
              <Paperclip className="h-3.5 w-3.5" />
              <span className="text-[11px] font-bold">
                {bn ? `সংযুক্ত রেফারেন্স (${active.length})` : `Attached References (${active.length})`}
              </span>
            </div>
            <div className="flex items-center gap-1">
              {onOpenAnalyzer && (
                <button
                  type="button"
                  onClick={() => onOpenAnalyzer("references")}
                  className="rounded-md border border-slate-700 px-2 py-0.5 text-[10px] font-semibold text-slate-300 hover:border-teal-500/60 hover:text-teal-200"
                >
                  {bn ? "ম্যানেজ" : "Manage"}
                </button>
              )}
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="max-h-[55vh] space-y-2 overflow-y-auto p-2.5">
            {active.map((ref) => {
              const isFocused = ref.id === focusedId;
              const tokens = ref.analysis?.englishPromptTokens || ref.userNotes || "";
              return (
                <div
                  key={ref.id}
                  className={`space-y-1.5 rounded-xl border p-2 ${
                    isFocused
                      ? "border-emerald-400/70 bg-emerald-500/10"
                      : "border-slate-800 bg-slate-950/75"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <ReferenceThumbnail item={ref} sizeClass="h-9 w-9" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[11px] font-bold text-slate-100">
                          {ref.name}
                        </span>
                        {isFocused && (
                          <span className="shrink-0 rounded bg-emerald-500/20 px-1 py-0.5 text-[8.5px] font-bold uppercase text-emerald-300">
                            {bn ? "Sent" : "Sent"}
                          </span>
                        )}
                      </div>
                      <div className="text-[9.5px] text-slate-400">
                        {ref.group.toUpperCase()} · {ref.role} · {Math.round(ref.weight * 100)}%
                      </div>
                    </div>
                    {tokens && (
                      <button
                        type="button"
                        onClick={() => copyText(tokens, ref.id)}
                        className="flex shrink-0 items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-1.5 py-1 text-[10px] font-semibold text-slate-200 hover:border-teal-500"
                      >
                        {copiedKey === ref.id ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <ClipboardCopy className="h-3 w-3" />
                        )}
                      </button>
                    )}
                  </div>
                  {tokens ? (
                    <p className="line-clamp-2 rounded border border-slate-800 bg-slate-900/70 p-1.5 font-mono text-[9.5px] leading-relaxed text-teal-200">
                      {tokens}
                    </p>
                  ) : (
                    <p className="text-[10px] italic text-slate-500">
                      {bn ? "এখনো অ্যানালাইজ করা হয়নি।" : "Not analyzed yet."}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Compact Docked Pill Bar */}
      <div className="flex items-center gap-1.5 rounded-full border border-teal-500/50 bg-slate-900/95 px-2.5 py-1.5 shadow-xl backdrop-blur-md">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-1.5 text-[11px] font-bold text-teal-200 hover:text-white"
        >
          <Paperclip className="h-3.5 w-3.5 text-teal-400" />
          <span>{bn ? `Refs (${active.length})` : `Refs (${active.length})`}</span>
          {focusedId && active.some((r) => r.id === focusedId) && (
            <span className="h-2 w-2 rounded-full bg-emerald-400" title="Recently sent from Reference Analyzer" />
          )}
          {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
        </button>
        {block && (
          <button
            type="button"
            onClick={() => copyText(block, "__all__")}
            className="inline-flex items-center gap-1 rounded-full bg-teal-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-teal-500"
          >
            {copiedKey === "__all__" ? <Check className="h-3 w-3" /> : <Sparkles className="h-3 w-3" />}
            {copiedKey === "__all__" ? (bn ? "কপি!" : "Copied") : (bn ? "Copy All" : "Copy All")}
          </button>
        )}
      </div>
    </div>
  );
};
