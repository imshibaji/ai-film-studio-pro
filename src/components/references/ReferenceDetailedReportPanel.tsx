import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  ClipboardCopy,
  FileText,
  Film,
  MapPin,
  Package,
  Sparkles,
  UserCheck,
} from "lucide-react";
import {
  AudienceProfile,
  CharacterLookVariant,
  EnvironmentCard,
  Language,
  PropCard,
  StudioTab,
} from "../../types/studio";
import {
  ReferenceEnvironmentDraft,
  ReferenceItem,
  ReferenceLookVariantDraft,
  ReferencePropDraft,
} from "../../types/references";
import { ReferenceThumbnail } from "./ReferenceThumbnail";
import { ReferenceStudioBriefsTab } from "./ReferenceStudioBriefsTab";

type ReportTab = "overview" | "look" | "env" | "prop" | "studios";

interface ReferenceDetailedReportPanelProps {
  language: Language;
  item: ReferenceItem;
  audience?: AudienceProfile;
  onChangeAudience?: (next: AudienceProfile) => void;
  onNavigateStudio: (tab: StudioTab) => void;
}

const EMPTY_LOOK: ReferenceLookVariantDraft = {
  label: "",
  wardrobe: "",
  positiveNotes: "",
  negativeNotes: "",
  poseAction: "",
  voiceStyle: "",
  linkedProps: "",
};
const EMPTY_ENV: ReferenceEnvironmentDraft = { name: "", timeOfDay: "", weatherMood: "", lightingDetails: "" };
const EMPTY_PROP: ReferencePropDraft = { name: "", materialColor: "", conditionEra: "", usedBy: "" };

export const ReferenceDetailedReportPanel: React.FC<ReferenceDetailedReportPanelProps> = ({
  language,
  item,
  audience,
  onChangeAudience,
  onNavigateStudio,
}) => {
  const bn = language === "bn";
  const a = item.analysis;
  const charCards = audience?.characterCards || [];
  const envCards = audience?.environmentCards || [];
  const propCards = audience?.propCards || [];

  const [activeTab, setActiveTab] = useState<ReportTab>("overview");
  const [lookDraft, setLookDraft] = useState<ReferenceLookVariantDraft>(EMPTY_LOOK);
  const [envDraft, setEnvDraft] = useState<ReferenceEnvironmentDraft>(EMPTY_ENV);
  const [propDraft, setPropDraft] = useState<ReferencePropDraft>(EMPTY_PROP);

  const [targetCharId, setTargetCharId] = useState<string>(charCards[0]?.id || "");
  const [targetLookId, setTargetLookId] = useState<string>("__new__");
  const [targetEnvId, setTargetEnvId] = useState<string>("__new__");
  const [targetPropId, setTargetPropId] = useState<string>("__new__");

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [appliedMsg, setAppliedMsg] = useState<string>("");

  useEffect(() => {
    const baseName = item.name.replace(/\.[^.]+$/, "").slice(0, 28);
    setLookDraft({
      label: a?.characterLookDraft?.label || `${baseName} Look`,
      wardrobe: a?.characterLookDraft?.wardrobe || a?.subjectDetails || "",
      positiveNotes: a?.characterLookDraft?.positiveNotes || "",
      negativeNotes: a?.characterLookDraft?.negativeNotes || "",
      poseAction: a?.characterLookDraft?.poseAction || a?.motionStrings?.[0] || "",
      voiceStyle: a?.characterLookDraft?.voiceStyle || a?.audioCharacteristics || "",
      linkedProps: a?.characterLookDraft?.linkedProps || "",
    });
    setEnvDraft({
      name: a?.environmentDraft?.name || `${baseName} Set`,
      timeOfDay: a?.environmentDraft?.timeOfDay || "",
      weatherMood: a?.environmentDraft?.weatherMood || a?.moodTone || "",
      lightingDetails: a?.environmentDraft?.lightingDetails || a?.lightingSpec || "",
    });
    setPropDraft({
      name: a?.propDraft?.name || `${baseName} Prop`,
      materialColor: a?.propDraft?.materialColor || "",
      conditionEra: a?.propDraft?.conditionEra || "",
      usedBy: a?.propDraft?.usedBy || "",
    });
    setAppliedMsg("");
  }, [item.id, a?.analyzedAt]);

  useEffect(() => {
    if (!targetCharId && charCards[0]?.id) setTargetCharId(charCards[0].id);
  }, [charCards, targetCharId]);

  if (!a) return null;

  const selectedChar = charCards.find((c) => c.id === targetCharId) || null;
  const existingLooks: CharacterLookVariant[] = selectedChar?.looks || [];
  const keywords = a.keywords || [];
  const motionStrings = a.motionStrings || [];
  const cameraMoves = a.cameraMoves || [];
  const continuityRules = a.continuityRules || [];

  const copyText = (key: string, text: string) => {
    if (!text) return;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const applyLook = () => {
    if (!audience || !onChangeAudience || !selectedChar) return;
    const label = lookDraft.label.trim() || "Reference Look";
    const nextLook: CharacterLookVariant = {
      id: targetLookId === "__new__" ? `look-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` : targetLookId,
      label,
      wardrobe: lookDraft.wardrobe.trim(),
      positiveNotes: lookDraft.positiveNotes.trim() || undefined,
      negativeNotes: lookDraft.negativeNotes.trim() || undefined,
      poseAction: lookDraft.poseAction.trim() || undefined,
      voiceStyle: lookDraft.voiceStyle.trim() || undefined,
      linkedProps: lookDraft.linkedProps.trim() || undefined,
    };
    const nextChars = charCards.map((c) => {
      if (c.id !== selectedChar.id) return c;
      const prev = c.looks || [];
      return { ...c, looks: targetLookId === "__new__" ? [...prev, nextLook] : prev.map((l) => (l.id === targetLookId ? nextLook : l)) };
    });
    onChangeAudience({ ...audience, characterCards: nextChars });
    setAppliedMsg(bn ? `"${selectedChar.name}" → "${label}" লুকে সেভ হয়েছে!` : `Saved "${label}" to "${selectedChar.name}"!`);
  };

  const applyEnv = () => {
    if (!audience || !onChangeAudience) return;
    const name = envDraft.name.trim() || "Reference Environment";
    const nextEnv: EnvironmentCard = {
      id: targetEnvId === "__new__" ? `env-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` : targetEnvId,
      name,
      timeOfDay: envDraft.timeOfDay.trim(),
      weatherMood: envDraft.weatherMood.trim(),
      lightingDetails: envDraft.lightingDetails.trim(),
    };
    const nextEnvs = targetEnvId === "__new__" ? [...envCards, nextEnv] : envCards.map((e) => (e.id === targetEnvId ? nextEnv : e));
    onChangeAudience({ ...audience, environmentCards: nextEnvs });
    setAppliedMsg(bn ? `"${name}" এনভায়রনমেন্ট Production Bible-এ সেভ হয়েছে!` : `Saved environment "${name}" to Production Bible!`);
  };

  const applyProp = () => {
    if (!audience || !onChangeAudience) return;
    const name = propDraft.name.trim() || "Reference Prop";
    const nextProp: PropCard = {
      id: targetPropId === "__new__" ? `prop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` : targetPropId,
      name,
      materialColor: propDraft.materialColor.trim(),
      conditionEra: propDraft.conditionEra.trim(),
      usedBy: propDraft.usedBy.trim(),
    };
    const nextProps = targetPropId === "__new__" ? [...propCards, nextProp] : propCards.map((p) => (p.id === targetPropId ? nextProp : p));
    onChangeAudience({ ...audience, propCards: nextProps });
    setAppliedMsg(bn ? `"${name}" প্রপ Production Bible-এ সেভ হয়েছে!` : `Saved hero prop "${name}" to Production Bible!`);
  };

  const tabs: Array<{ id: ReportTab; label: string; Icon: React.ComponentType<{ className?: string }> }> = [
    { id: "overview", label: bn ? `রিপোর্ট (${keywords.length} kw)` : `Overview (${keywords.length} kw)`, Icon: FileText },
    { id: "look", label: bn ? "ক্যারেক্টার লুক" : "Character Look", Icon: UserCheck },
    { id: "env", label: bn ? "এনভায়রনমেন্ট" : "Environment", Icon: MapPin },
    { id: "prop", label: bn ? "হিরো প্রপ" : "Hero Prop", Icon: Package },
    { id: "studios", label: bn ? "Image / Audio / Video" : "Image / Audio / Video", Icon: Film },
  ];

  return (
    <div id="ref-detailed-report" className="space-y-3 rounded-2xl border border-teal-500/30 bg-slate-900/80 p-3.5">
      {/* Compact Header + Tab Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <ReferenceThumbnail item={item} sizeClass="h-10 w-10" />
          <div className="min-w-0">
            <h3 className="truncate text-xs font-extrabold text-teal-300">
              {item.name}
            </h3>
            <p className="truncate text-[10px] text-slate-400">
              09_references/analysis_cache/{item.id}.json · {keywords.length} kw · {motionStrings.length} motion
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {tabs.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setActiveTab(id);
                setAppliedMsg("");
              }}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px] font-semibold transition ${
                activeTab === id
                  ? "border-teal-400/70 bg-teal-500/20 text-teal-200"
                  : "border-slate-700 bg-slate-950/60 text-slate-300 hover:border-slate-600"
              }`}
            >
              <Icon className="h-3 w-3" />
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => copyText("full_json", JSON.stringify(a, null, 2))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[10.5px] font-semibold text-slate-200 hover:border-teal-500/60"
            title="Copy full analysis JSON"
          >
            {copiedKey === "full_json" ? <CheckCircle2 className="h-3 w-3 text-emerald-400" /> : <ClipboardCopy className="h-3 w-3" />}
            JSON
          </button>
        </div>
      </div>

      {/* Compact Tab Content Area */}
      <div className="max-h-[320px] overflow-y-auto pr-0.5">
        {activeTab === "overview" && (
          <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12">
            <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 lg:col-span-5">
              <div className="text-[10px] font-bold uppercase tracking-wide text-teal-400">
                {bn ? "বিস্তারিত ডিরেক্টর রিপোর্ট" : "Detailed Breakdown"}
              </div>
              <p className="whitespace-pre-line text-[11px] leading-relaxed text-slate-200">
                {a.detailedReport || a.summary}
              </p>
              {continuityRules.length > 0 && (
                <div className="border-t border-slate-800 pt-1.5">
                  <span className="text-[9.5px] font-bold uppercase text-rose-300">Continuity Rules</span>
                  <ul className="mt-0.5 list-disc space-y-0.5 pl-4 text-[10.5px] text-slate-300">
                    {continuityRules.map((cr, i) => <li key={i}>{cr}</li>)}
                  </ul>
                </div>
              )}
            </div>

            <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 lg:col-span-4">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wide text-amber-300">
                  {bn ? `কিওয়ার্ড (${keywords.length})` : `Keywords (${keywords.length})`}
                </span>
                <button type="button" onClick={() => copyText("kw", keywords.join(", "))} className="text-[10px] text-slate-400 hover:text-teal-300">
                  {copiedKey === "kw" ? "Copied!" : "Copy"}
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                {keywords.map((kw, i) => (
                  <span key={`${kw}-${i}`} className="rounded border border-amber-500/25 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-200">
                    {kw}
                  </span>
                ))}
              </div>
              {cameraMoves.length > 0 && (
                <div className="border-t border-slate-800 pt-1.5">
                  <span className="text-[9.5px] font-bold uppercase text-cyan-300">Camera Moves</span>
                  <p className="mt-0.5 text-[10.5px] text-slate-300">{cameraMoves.join(" • ")}</p>
                </div>
              )}
            </div>

            <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 lg:col-span-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wide text-indigo-300">
                  {bn ? `মোশন (${motionStrings.length})` : `Motions (${motionStrings.length})`}
                </span>
                <button type="button" onClick={() => copyText("mot", motionStrings.join("\n"))} className="text-[10px] text-slate-400 hover:text-teal-300">
                  {copiedKey === "mot" ? "Copied!" : "Copy"}
                </button>
              </div>
              <ol className="list-decimal space-y-1 pl-4 font-mono text-[10px] leading-snug text-indigo-100">
                {motionStrings.map((m, i) => <li key={i}>{m}</li>)}
              </ol>
            </div>
          </div>
        )}

        {activeTab === "look" && (
          <div className="space-y-2.5 rounded-xl border border-fuchsia-500/30 bg-fuchsia-950/10 p-3">
            <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
              <input value={lookDraft.label} onChange={(e) => setLookDraft((d) => ({ ...d, label: e.target.value }))} placeholder="1. Look Label" className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100" />
              <input value={lookDraft.linkedProps} onChange={(e) => setLookDraft((d) => ({ ...d, linkedProps: e.target.value }))} placeholder="7. Linked Props" className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100" />
              <input value={lookDraft.voiceStyle} onChange={(e) => setLookDraft((d) => ({ ...d, voiceStyle: e.target.value }))} placeholder="6. Voice Style / Cadence" className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100" />
              <textarea rows={2} value={lookDraft.wardrobe} onChange={(e) => setLookDraft((d) => ({ ...d, wardrobe: e.target.value }))} placeholder="2. Wardrobe / Hair / Makeup / Fabric Details" className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 md:col-span-3" />
              <textarea rows={2} value={lookDraft.positiveNotes} onChange={(e) => setLookDraft((d) => ({ ...d, positiveNotes: e.target.value }))} placeholder="3. Positive Notes (Look Advantages)" className="rounded-lg border border-emerald-500/30 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100" />
              <textarea rows={2} value={lookDraft.negativeNotes} onChange={(e) => setLookDraft((d) => ({ ...d, negativeNotes: e.target.value }))} placeholder="4. Negative Notes (Look Disadvantages — NOT graphical negative_prompt)" className="rounded-lg border border-amber-500/30 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100" />
              <textarea rows={2} value={lookDraft.poseAction} onChange={(e) => setLookDraft((d) => ({ ...d, poseAction: e.target.value }))} placeholder="5. Pose / Action / Micro-Expression" className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {charCards.length > 0 && onChangeAudience ? (
                <>
                  <select value={targetCharId} onChange={(e) => { setTargetCharId(e.target.value); setTargetLookId("__new__"); }} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-100">
                    {charCards.map((c) => <option key={c.id} value={c.id}>{c.name || "Character"}</option>)}
                  </select>
                  <select value={targetLookId} onChange={(e) => setTargetLookId(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-100">
                    <option value="__new__">{bn ? "+ নতুন লুক" : "+ Create New Look"}</option>
                    {existingLooks.map((lk) => <option key={lk.id} value={lk.id}>Update: {lk.label}</option>)}
                  </select>
                  <button type="button" onClick={applyLook} className="inline-flex items-center gap-1 rounded-lg bg-fuchsia-600 px-3 py-1 text-xs font-bold text-white hover:bg-fuchsia-500">
                    <Sparkles className="h-3.5 w-3.5" /> {bn ? "লুকে সেভ করুন" : "Save Character Look"}
                  </button>
                </>
              ) : (
                <span className="text-[11px] text-amber-300">{bn ? "Film Concept → Characters-এ অন্তত ১টি ক্যারেক্টার তৈরি করুন।" : "Add a character in Film Concept → Characters first."}</span>
              )}
            </div>
          </div>
        )}

        {activeTab === "env" && (
          <div className="space-y-2.5 rounded-xl border border-cyan-500/30 bg-cyan-950/10 p-3">
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              <input value={envDraft.name} onChange={(e) => setEnvDraft((d) => ({ ...d, name: e.target.value }))} placeholder="Environment / Set Name" className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100" />
              <input value={envDraft.timeOfDay} onChange={(e) => setEnvDraft((d) => ({ ...d, timeOfDay: e.target.value }))} placeholder="Time of Day (e.g., Golden Hour, Rainy Night 10 PM)" className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100" />
              <input value={envDraft.weatherMood} onChange={(e) => setEnvDraft((d) => ({ ...d, weatherMood: e.target.value }))} placeholder="Weather / Atmosphere / Mood" className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100" />
              <textarea rows={2} value={envDraft.lightingDetails} onChange={(e) => setEnvDraft((d) => ({ ...d, lightingDetails: e.target.value }))} placeholder="Lighting Direction, Practicals, Kelvin Temp, Shadows" className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select value={targetEnvId} onChange={(e) => setTargetEnvId(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-100">
                <option value="__new__">{bn ? "+ নতুন এনভায়রনমেন্ট" : "+ Create New Environment"}</option>
                {envCards.map((ev) => <option key={ev.id} value={ev.id}>Update: {ev.name}</option>)}
              </select>
              <button type="button" onClick={applyEnv} disabled={!onChangeAudience} className="inline-flex items-center gap-1 rounded-lg bg-cyan-600 px-3 py-1 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50">
                <MapPin className="h-3.5 w-3.5" /> {bn ? "এনভায়রনমেন্ট সেভ করুন" : "Save Environment"}
              </button>
            </div>
          </div>
        )}

        {activeTab === "prop" && (
          <div className="space-y-2.5 rounded-xl border border-amber-500/30 bg-amber-950/10 p-3">
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              <input value={propDraft.name} onChange={(e) => setPropDraft((d) => ({ ...d, name: e.target.value }))} placeholder="Hero Prop Name" className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100" />
              <input value={propDraft.usedBy} onChange={(e) => setPropDraft((d) => ({ ...d, usedBy: e.target.value }))} placeholder="Used By / Character Role" className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100" />
              <textarea rows={2} value={propDraft.materialColor} onChange={(e) => setPropDraft((d) => ({ ...d, materialColor: e.target.value }))} placeholder="Material, Finish, Color, Texture & Size" className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100" />
              <textarea rows={2} value={propDraft.conditionEra} onChange={(e) => setPropDraft((d) => ({ ...d, conditionEra: e.target.value }))} placeholder="Condition, Wear, Patina & Era" className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select value={targetPropId} onChange={(e) => setTargetPropId(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-100">
                <option value="__new__">{bn ? "+ নতুন হিরো প্রপ" : "+ Create New Hero Prop"}</option>
                {propCards.map((pr) => <option key={pr.id} value={pr.id}>Update: {pr.name}</option>)}
              </select>
              <button type="button" onClick={applyProp} disabled={!onChangeAudience} className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1 text-xs font-bold text-white hover:bg-amber-500 disabled:opacity-50">
                <Package className="h-3.5 w-3.5" /> {bn ? "প্রপ সেভ করুন" : "Save Hero Prop"}
              </button>
            </div>
          </div>
        )}

        {activeTab === "studios" && (
          <ReferenceStudioBriefsTab
            language={language}
            analysis={a}
            copiedKey={copiedKey}
            onCopy={copyText}
            onNavigateStudio={onNavigateStudio}
          />
        )}
      </div>

      {appliedMsg && (
        <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          {appliedMsg}
        </div>
      )}
    </div>
  );
};
