import React, { useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  GitMerge,
  Loader2,
  Save,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import {
  AudienceProfile,
  CharacterCard,
  EnvironmentCard,
  Language,
  PropCard,
} from "../../types/studio";
import { FilmConceptFromRefs } from "../../types/references";
import { saveConceptFromRefs } from "../../utils/referenceStorage";

export const PENDING_CONCEPT_KEY = "afas_pending_concept_review_v1";

export function markConceptDraftPending(projectPath?: string): void {
  try {
    const suffix = (projectPath || "browser").slice(-40);
    localStorage.setItem(`${PENDING_CONCEPT_KEY}_${suffix}`, "1");
    window.dispatchEvent(new CustomEvent("afas_concept_draft_updated"));
  } catch {
    // ignore storage errors
  }
}

export function clearConceptDraftPending(projectPath?: string): void {
  try {
    const suffix = (projectPath || "browser").slice(-40);
    localStorage.removeItem(`${PENDING_CONCEPT_KEY}_${suffix}`);
    window.dispatchEvent(new CustomEvent("afas_concept_draft_updated"));
  } catch {
    // ignore storage errors
  }
}

export function isConceptDraftPending(projectPath?: string): boolean {
  try {
    const suffix = (projectPath || "browser").slice(-40);
    return localStorage.getItem(`${PENDING_CONCEPT_KEY}_${suffix}`) === "1";
  } catch {
    return false;
  }
}

interface ConceptDiffReviewModalProps {
  language: Language;
  draft: FilmConceptFromRefs;
  currentAudience: AudienceProfile;
  activeProjectPath?: string;
  onClose: () => void;
  onMerge: (nextAudience: AudienceProfile, summary: string) => void;
  onDraftSaved?: (updated: FilmConceptFromRefs) => void;
  onDraftDiscarded?: () => void;
}

type ItemAction = "add" | "update" | "skip";

function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function norm(v?: string): string {
  return (v || "").trim().toLowerCase();
}

export const ConceptDiffReviewModal: React.FC<ConceptDiffReviewModalProps> = ({
  language,
  draft,
  currentAudience,
  activeProjectPath,
  onClose,
  onMerge,
  onDraftSaved,
  onDraftDiscarded,
}) => {
  const bn = language === "bn";

  // Editable draft core fields
  const [title, setTitle] = useState(draft.title || "");
  const [logline, setLogline] = useState(draft.logline || "");
  const [moodAndTone, setMoodAndTone] = useState(draft.moodAndTone || "");
  const [visualStyle, setVisualStyle] = useState(
    [
      draft.visualStyleGuide || "",
      draft.colorPalette?.length ? `Palette: ${draft.colorPalette.join(", ")}` : "",
    ]
      .filter(Boolean)
      .join("\n")
  );
  const [extraNotes, setExtraNotes] = useState(
    [
      draft.audioDirection ? `Audio: ${draft.audioDirection}` : "",
      draft.pacingAndCameraPlan ? `Pacing & Camera: ${draft.pacingAndCameraPlan}` : "",
    ]
      .filter(Boolean)
      .join("\n")
  );

  // Field selection checkboxes (auto-checked only when Changed or New)
  const [useTitle, setUseTitle] = useState(
    Boolean(title.trim()) && norm(title) !== norm(currentAudience.productName)
  );
  const [useLogline, setUseLogline] = useState(
    Boolean(logline.trim()) && norm(logline) !== norm(currentAudience.storyOverview)
  );
  const [useTone, setUseTone] = useState(
    Boolean(moodAndTone.trim()) && norm(moodAndTone) !== norm(currentAudience.tone)
  );
  const [useVisualStyle, setUseVisualStyle] = useState(
    Boolean(visualStyle.trim()) && norm(visualStyle) !== norm(currentAudience.environment)
  );
  const [useExtraNotes, setUseExtraNotes] = useState(false);

  // Editable lists + per-item merge action
  const [charRows, setCharRows] = useState(() =>
    (draft.characters || []).map((c) => {
      const existing = (currentAudience.characterCards || []).find(
        (ec) => norm(ec.name) === norm(c.name)
      );
      return {
        name: c.name || "",
        role: c.role || "",
        visualNotes: c.visualNotes || "",
        action: (existing ? "update" : "add") as ItemAction,
        matchedId: existing?.id || "",
      };
    })
  );

  const [envRows, setEnvRows] = useState(() =>
    (draft.environments || []).map((e) => {
      const existing = (currentAudience.environmentCards || []).find(
        (ee) => norm(ee.name) === norm(e.name)
      );
      return {
        name: e.name || "",
        lightingAndMood: e.lightingAndMood || "",
        action: (existing ? "update" : "add") as ItemAction,
        matchedId: existing?.id || "",
      };
    })
  );

  const [propRows, setPropRows] = useState(() =>
    (draft.props || []).map((p) => {
      const existing = (currentAudience.propCards || []).find(
        (ep) => norm(ep.name) === norm(p.name)
      );
      return {
        name: p.name || "",
        details: p.details || "",
        action: (existing ? "update" : "add") as ItemAction,
        matchedId: existing?.id || "",
      };
    })
  );

  const [savingDraft, setSavingDraft] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmMerge, setConfirmMerge] = useState(false);
  const [toast, setToast] = useState("");

  const summary = useMemo(() => {
    const fieldUpdates =
      (useTitle && title.trim() ? 1 : 0) +
      (useLogline && logline.trim() ? 1 : 0) +
      (useTone && moodAndTone.trim() ? 1 : 0) +
      (useVisualStyle && visualStyle.trim() ? 1 : 0) +
      (useExtraNotes && extraNotes.trim() ? 1 : 0);

    const charAdd = charRows.filter((r) => r.name.trim() && r.action === "add").length;
    const charUpd = charRows.filter((r) => r.name.trim() && r.action === "update").length;
    const envAdd = envRows.filter((r) => r.name.trim() && r.action === "add").length;
    const envUpd = envRows.filter((r) => r.name.trim() && r.action === "update").length;
    const propAdd = propRows.filter((r) => r.name.trim() && r.action === "add").length;
    const propUpd = propRows.filter((r) => r.name.trim() && r.action === "update").length;
    const skipped =
      charRows.filter((r) => r.action === "skip").length +
      envRows.filter((r) => r.action === "skip").length +
      propRows.filter((r) => r.action === "skip").length;

    const totalChanges = fieldUpdates + charAdd + charUpd + envAdd + envUpd + propAdd + propUpd;
    const text = bn
      ? `${fieldUpdates}টি ফিল্ড, ${charAdd + charUpd}টি ক্যারেক্টার, ${envAdd + envUpd}টি এনভায়রনমেন্ট, ${propAdd + propUpd}টি প্রপ মার্জ হবে${skipped ? ` (${skipped}টি স্কিপ)` : ""}`
      : `${fieldUpdates} field(s), ${charAdd + charUpd} character(s), ${envAdd + envUpd} env(s), ${propAdd + propUpd} prop(s) will merge${skipped ? ` (${skipped} skipped)` : ""}`;
    return { totalChanges, text, skipped };
  }, [
    bn,
    useTitle,
    title,
    useLogline,
    logline,
    useTone,
    moodAndTone,
    useVisualStyle,
    visualStyle,
    useExtraNotes,
    extraNotes,
    charRows,
    envRows,
    propRows,
  ]);

  const buildUpdatedDraft = (): FilmConceptFromRefs => ({
    ...draft,
    title: title.trim(),
    logline: logline.trim(),
    moodAndTone: moodAndTone.trim(),
    visualStyleGuide: visualStyle.trim(),
    characters: charRows.map(({ name, role, visualNotes }) => ({
      name: name.trim(),
      role: role.trim(),
      visualNotes: visualNotes.trim(),
    })),
    environments: envRows.map(({ name, lightingAndMood }) => ({
      name: name.trim(),
      lightingAndMood: lightingAndMood.trim(),
    })),
    props: propRows.map(({ name, details }) => ({
      name: name.trim(),
      details: details.trim(),
    })),
  });

  const handleSaveDraftOnly = async () => {
    setSavingDraft(true);
    try {
      const updated = buildUpdatedDraft();
      await saveConceptFromRefs(updated, activeProjectPath);
      markConceptDraftPending(activeProjectPath);
      onDraftSaved?.(updated);
      setToast(
        bn
          ? "ড্রাফট সেভ হয়েছে (মূল Film Concept অপরিবর্তিত)"
          : "Draft saved (main Film Concept untouched)"
      );
      setTimeout(() => setToast(""), 2400);
    } finally {
      setSavingDraft(false);
    }
  };

  const handleApproveMerge = async () => {
    const nextChars: CharacterCard[] = [...(currentAudience.characterCards || [])];
    for (const r of charRows) {
      if (!r.name.trim() || r.action === "skip") continue;
      if (r.action === "update" && r.matchedId) {
        const idx = nextChars.findIndex((c) => c.id === r.matchedId);
        if (idx >= 0) {
          nextChars[idx] = {
            ...nextChars[idx],
            name: r.name.trim(),
            personality: r.role.trim() || nextChars[idx].personality,
            visualSignature: r.visualNotes.trim() || nextChars[idx].visualSignature,
          };
          continue;
        }
      }
      nextChars.push({
        id: uid("char"),
        name: r.name.trim(),
        ageBuild: "",
        wardrobe: "",
        personality: r.role.trim(),
        visualSignature: r.visualNotes.trim(),
      });
    }

    const nextEnvs: EnvironmentCard[] = [...(currentAudience.environmentCards || [])];
    for (const r of envRows) {
      if (!r.name.trim() || r.action === "skip") continue;
      if (r.action === "update" && r.matchedId) {
        const idx = nextEnvs.findIndex((e) => e.id === r.matchedId);
        if (idx >= 0) {
          nextEnvs[idx] = {
            ...nextEnvs[idx],
            name: r.name.trim(),
            lightingDetails: r.lightingAndMood.trim() || nextEnvs[idx].lightingDetails,
          };
          continue;
        }
      }
      nextEnvs.push({
        id: uid("env"),
        name: r.name.trim(),
        timeOfDay: "",
        weatherMood: "",
        lightingDetails: r.lightingAndMood.trim(),
      });
    }

    const nextProps: PropCard[] = [...(currentAudience.propCards || [])];
    for (const r of propRows) {
      if (!r.name.trim() || r.action === "skip") continue;
      if (r.action === "update" && r.matchedId) {
        const idx = nextProps.findIndex((p) => p.id === r.matchedId);
        if (idx >= 0) {
          nextProps[idx] = {
            ...nextProps[idx],
            name: r.name.trim(),
            materialColor: r.details.trim() || nextProps[idx].materialColor,
          };
          continue;
        }
      }
      nextProps.push({
        id: uid("prop"),
        name: r.name.trim(),
        materialColor: r.details.trim(),
        conditionEra: "",
        usedBy: "",
      });
    }

    const nextAudience: AudienceProfile = {
      ...currentAudience,
      productName: useTitle && title.trim() ? title.trim() : currentAudience.productName,
      storyOverview: useLogline && logline.trim() ? logline.trim() : currentAudience.storyOverview,
      tone: useTone && moodAndTone.trim() ? moodAndTone.trim() : currentAudience.tone,
      environment:
        useVisualStyle && visualStyle.trim() ? visualStyle.trim() : currentAudience.environment,
      campaignGoal:
        useExtraNotes && extraNotes.trim()
          ? [currentAudience.campaignGoal || "", extraNotes.trim()].filter(Boolean).join("\n")
          : currentAudience.campaignGoal,
      characterCards: nextChars,
      environmentCards: nextEnvs,
      propCards: nextProps,
      characterCount: nextChars.length || currentAudience.characterCount,
    };

    const updatedDraft = buildUpdatedDraft();
    await saveConceptFromRefs(updatedDraft, activeProjectPath);
    clearConceptDraftPending(activeProjectPath);
    onDraftSaved?.(updatedDraft);
    onMerge(nextAudience, summary.text);
    onClose();
  };

  const statusBadge = (currentVal: string | undefined, nextVal: string) => {
    if (!currentVal?.trim() && nextVal.trim()) {
      return (
        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
          NEW
        </span>
      );
    }
    if (norm(currentVal) === norm(nextVal)) {
      return (
        <span className="rounded bg-slate-700/60 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
          SAME
        </span>
      );
    }
    return (
      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
        CHANGED
      </span>
    );
  };

  const renderFieldDiff = (
    label: string,
    checked: boolean,
    setChecked: (v: boolean) => void,
    currentVal: string | undefined,
    draftVal: string,
    setDraftVal: (v: string) => void,
    multiline = false
  ) => (
    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-100">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            className="h-3.5 w-3.5 accent-teal-500"
          />
          {label}
        </label>
        {statusBadge(currentVal, draftVal)}
      </div>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
        <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2 text-[11px] text-slate-400">
          <div className="mb-0.5 text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
            {bn ? "বর্তমান (আগের ডেটা)" : "Current (Main)"}
          </div>
          <div className="whitespace-pre-wrap break-words text-slate-300">
            {currentVal?.trim() || (bn ? "— ফাঁকা —" : "— empty —")}
          </div>
        </div>
        <div className="rounded-lg border border-teal-500/30 bg-teal-500/5 p-2 text-[11px]">
          <div className="mb-0.5 text-[9.5px] font-bold uppercase tracking-wider text-teal-400">
            {bn ? "নতুন ড্রাফট (এডিটযোগ্য)" : "Incoming Draft (Editable)"}
          </div>
          {multiline ? (
            <textarea
              rows={2}
              value={draftVal}
              onChange={(e) => setDraftVal(e.target.value)}
              className="w-full resize-y rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-100 focus:border-teal-500 focus:outline-none"
            />
          ) : (
            <input
              type="text"
              value={draftVal}
              onChange={(e) => setDraftVal(e.target.value)}
              className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-100 focus:border-teal-500 focus:outline-none"
            />
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-5"
    >
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-teal-500/40 bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-400">
              <GitMerge className="h-4 w-4" />
              {bn
                ? "স্টেজিং ড্রাফট রিভিউ ও ডিফ (Film Concept)"
                : "Staging Draft Review & Diff (Film Concept)"}
            </div>
            <p className="mt-0.5 text-[11.5px] text-slate-400">
              {bn
                ? "আপনি Approve & Merge কনফার্ম না করা পর্যন্ত মূল Film Concept-এ কোনো পরিবর্তন হবে না। মার্জের পর হেডার থেকে Undo/Redo (Ctrl/Cmd+Z) করা যাবে।"
                : "No changes touch your main Film Concept until you confirm Approve & Merge. Undo/Redo (Ctrl/Cmd+Z) remains available right after merging."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {toast && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="h-4 w-4" /> {toast}
            </div>
          )}

          {renderFieldDiff(
            bn ? "ফিল্ম টাইটেল (Title)" : "Film Title",
            useTitle,
            setUseTitle,
            currentAudience.productName,
            title,
            setTitle
          )}
          {renderFieldDiff(
            bn ? "লগলাইন / স্টোরি ওভারভিউ (Logline)" : "Logline / Story Overview",
            useLogline,
            setUseLogline,
            currentAudience.storyOverview,
            logline,
            setLogline,
            true
          )}
          {renderFieldDiff(
            bn ? "মুড ও টোন (Mood & Tone)" : "Mood & Tone",
            useTone,
            setUseTone,
            currentAudience.tone,
            moodAndTone,
            setMoodAndTone
          )}
          {renderFieldDiff(
            bn ? "ভিজ্যুয়াল স্টাইল গাইড ও প্যালেট" : "Visual Style Guide & Palette",
            useVisualStyle,
            setUseVisualStyle,
            currentAudience.environment,
            visualStyle,
            setVisualStyle,
            true
          )}
          {extraNotes.trim() &&
            renderFieldDiff(
              bn ? "অডিও ও পেসিং নোট (Goal-এ যুক্ত)" : "Audio & Pacing Notes (Append)",
              useExtraNotes,
              setUseExtraNotes,
              currentAudience.campaignGoal,
              extraNotes,
              setExtraNotes,
              true
            )}

          {/* Characters */}
          {charRows.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <div className="mb-2 text-xs font-bold text-teal-300">
                {bn ? "ক্যারেক্টার লিস্ট" : "Characters"} ({charRows.length})
              </div>
              <div className="space-y-2">
                {charRows.map((row, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2 rounded-lg border border-slate-800 bg-slate-900/70 p-2 md:grid-cols-[1fr_1fr_1.5fr_auto]"
                  >
                    <input
                      value={row.name}
                      onChange={(e) =>
                        setCharRows((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x))
                        )
                      }
                      placeholder={bn ? "নাম" : "Name"}
                      className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-100"
                    />
                    <input
                      value={row.role}
                      onChange={(e) =>
                        setCharRows((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, role: e.target.value } : x))
                        )
                      }
                      placeholder={bn ? "রোল" : "Role"}
                      className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-100"
                    />
                    <input
                      value={row.visualNotes}
                      onChange={(e) =>
                        setCharRows((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, visualNotes: e.target.value } : x
                          )
                        )
                      }
                      placeholder={bn ? "ভিজ্যুয়াল নোট" : "Visual notes"}
                      className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-100"
                    />
                    <select
                      value={row.action}
                      onChange={(e) =>
                        setCharRows((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, action: e.target.value as ItemAction } : x
                          )
                        )
                      }
                      className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-semibold text-teal-300"
                    >
                      <option value="add">{bn ? "নতুন যোগ" : "Add New"}</option>
                      {row.matchedId && (
                        <option value="update">{bn ? "আপডেট" : "Update"}</option>
                      )}
                      <option value="skip">{bn ? "স্কিপ" : "Skip"}</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Environments */}
          {envRows.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <div className="mb-2 text-xs font-bold text-indigo-300">
                {bn ? "এনভায়রনমেন্ট লিস্ট" : "Environments"} ({envRows.length})
              </div>
              <div className="space-y-2">
                {envRows.map((row, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2 rounded-lg border border-slate-800 bg-slate-900/70 p-2 md:grid-cols-[1fr_2fr_auto]"
                  >
                    <input
                      value={row.name}
                      onChange={(e) =>
                        setEnvRows((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x))
                        )
                      }
                      placeholder={bn ? "নাম" : "Name"}
                      className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-100"
                    />
                    <input
                      value={row.lightingAndMood}
                      onChange={(e) =>
                        setEnvRows((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, lightingAndMood: e.target.value } : x
                          )
                        )
                      }
                      placeholder={bn ? "লাইটিং ও মুড" : "Lighting & mood"}
                      className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-100"
                    />
                    <select
                      value={row.action}
                      onChange={(e) =>
                        setEnvRows((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, action: e.target.value as ItemAction } : x
                          )
                        )
                      }
                      className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-semibold text-indigo-300"
                    >
                      <option value="add">{bn ? "নতুন যোগ" : "Add New"}</option>
                      {row.matchedId && (
                        <option value="update">{bn ? "আপডেট" : "Update"}</option>
                      )}
                      <option value="skip">{bn ? "স্কিপ" : "Skip"}</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Props */}
          {propRows.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <div className="mb-2 text-xs font-bold text-amber-300">
                {bn ? "হিরো প্রপ লিস্ট" : "Hero Props"} ({propRows.length})
              </div>
              <div className="space-y-2">
                {propRows.map((row, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2 rounded-lg border border-slate-800 bg-slate-900/70 p-2 md:grid-cols-[1fr_2fr_auto]"
                  >
                    <input
                      value={row.name}
                      onChange={(e) =>
                        setPropRows((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x))
                        )
                      }
                      placeholder={bn ? "নাম" : "Name"}
                      className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-100"
                    />
                    <input
                      value={row.details}
                      onChange={(e) =>
                        setPropRows((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, details: e.target.value } : x))
                        )
                      }
                      placeholder={bn ? "ডিটেইলস" : "Details"}
                      className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-100"
                    />
                    <select
                      value={row.action}
                      onChange={(e) =>
                        setPropRows((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, action: e.target.value as ItemAction } : x
                          )
                        )
                      }
                      className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-semibold text-amber-300"
                    >
                      <option value="add">{bn ? "নতুন যোগ" : "Add New"}</option>
                      {row.matchedId && (
                        <option value="update">{bn ? "আপডেট" : "Update"}</option>
                      )}
                      <option value="skip">{bn ? "স্কিপ" : "Skip"}</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer: Change Summary + Explicit Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-slate-950/85 px-5 py-3">
          <div className="flex items-center gap-2 text-[11.5px] font-semibold text-slate-200">
            <Undo2 className="h-3.5 w-3.5 text-teal-400" />
            <span>{summary.text}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {confirmDiscard ? (
              <>
                <span className="text-[11px] text-rose-300">
                  {bn ? "ড্রাফট বাদ দেবেন?" : "Discard draft?"}
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(false)}
                  className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300"
                >
                  {bn ? "না" : "No"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearConceptDraftPending(activeProjectPath);
                    onDraftDiscarded?.();
                    onClose();
                  }}
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-[11px] font-bold text-white"
                >
                  {bn ? "হ্যাঁ, বাদ দিন" : "Yes, Discard"}
                </button>
              </>
            ) : confirmMerge ? (
              <>
                <span className="text-[11px] text-emerald-300">
                  {bn ? "মার্জ নিশ্চিত করবেন?" : "Confirm merge?"}
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmMerge(false)}
                  className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300"
                >
                  {bn ? "ফিরুন" : "Back"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void handleApproveMerge();
                  }}
                  className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500"
                >
                  <Check className="h-3.5 w-3.5" />
                  {bn ? "হ্যাঁ, Approve & Merge" : "Yes, Approve & Merge"}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(true)}
                  className="flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {bn ? "ড্রাফট বাদ" : "Discard"}
                </button>
                <button
                  type="button"
                  disabled={savingDraft}
                  onClick={() => {
                    void handleSaveDraftOnly();
                  }}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50"
                >
                  {savingDraft ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  {bn ? "ড্রাফট সেভ (পরে মার্জ)" : "Save Draft"}
                </button>
                <button
                  type="button"
                  disabled={summary.totalChanges === 0}
                  onClick={() => setConfirmMerge(true)}
                  className="flex items-center gap-1 rounded-lg bg-teal-600 px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-teal-500 disabled:opacity-40"
                >
                  <GitMerge className="h-3.5 w-3.5" />
                  {bn ? "Approve & Merge Selected" : "Approve & Merge Selected"}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
