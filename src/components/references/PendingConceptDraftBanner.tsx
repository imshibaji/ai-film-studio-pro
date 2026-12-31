import React, { useEffect, useState } from "react";
import { GitMerge } from "lucide-react";
import { AudienceProfile, Language } from "../../types/studio";
import { FilmConceptFromRefs } from "../../types/references";
import { loadConceptFromRefs } from "../../utils/referenceStorage";
import {
  ConceptDiffReviewModal,
  isConceptDraftPending,
} from "./ConceptDiffReviewModal";

interface PendingConceptDraftBannerProps {
  language: Language;
  activeProjectPath?: string;
  currentAudience: AudienceProfile;
  onChangeAudience: (next: AudienceProfile) => void;
}

export const PendingConceptDraftBanner: React.FC<PendingConceptDraftBannerProps> = ({
  language,
  activeProjectPath,
  currentAudience,
  onChangeAudience,
}) => {
  const bn = language === "bn";
  const [draft, setDraft] = useState<FilmConceptFromRefs | null>(null);
  const [pending, setPending] = useState(false);
  const [open, setOpen] = useState(false);
  const [mergedNotice, setMergedNotice] = useState("");

  const refresh = () => {
    setPending(isConceptDraftPending(activeProjectPath));
    loadConceptFromRefs(activeProjectPath).then((c) => setDraft(c));
  };

  useEffect(() => {
    refresh();
    const handler = () => refresh();
    window.addEventListener("afas_concept_draft_updated", handler);
    return () => window.removeEventListener("afas_concept_draft_updated", handler);
  }, [activeProjectPath]);

  if (!draft) return null;

  return (
    <>
      <div
        className={`mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
          pending
            ? "border-amber-500/45 bg-amber-500/10 text-amber-200"
            : "border-slate-700/80 bg-slate-900/70 text-slate-300"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <GitMerge className={`h-4 w-4 shrink-0 ${pending ? "text-amber-400" : "text-teal-400"}`} />
          <span className="truncate font-semibold">
            {pending
              ? bn
                ? `পেন্ডিং রেফারেন্স কনসেপ্ট ড্রাফট: "${draft.title}" — রিভিউ না করা পর্যন্ত মূল ডেটা অপরিবর্তিত থাকবে`
                : `Pending Reference Concept Draft: "${draft.title}" — main data stays untouched until approved`
              : bn
              ? `সর্বশেষ রেফারেন্স কনসেপ্ট ড্রাফট: "${draft.title}"`
              : `Saved Reference Concept Draft: "${draft.title}"`}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="shrink-0 rounded-lg bg-teal-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-teal-500"
        >
          {bn ? "Review & Merge (Diff)" : "Review & Merge (Diff)"}
        </button>
      </div>

      {mergedNotice && (
        <div className="mb-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-[11.5px] font-semibold text-emerald-300">
          {mergedNotice}
        </div>
      )}

      {open && (
        <ConceptDiffReviewModal
          language={language}
          draft={draft}
          currentAudience={currentAudience}
          activeProjectPath={activeProjectPath}
          onClose={() => setOpen(false)}
          onDraftSaved={(updated) => setDraft(updated)}
          onDraftDiscarded={() => refresh()}
          onMerge={(nextAudience, summary) => {
            onChangeAudience(nextAudience);
            setMergedNotice(
              bn
                ? `মার্জ সম্পন্ন: ${summary}। দরকার হলে হেডার থেকে Undo (Ctrl/Cmd+Z) বা Redo করুন।`
                : `Merged: ${summary}. Use Header Undo (Ctrl/Cmd+Z) or Redo anytime.`
            );
            refresh();
          }}
        />
      )}
    </>
  );
};
