import React from "react";
import { Lock, Unlock, Upload, X, Sparkles, AlertTriangle } from "lucide-react";
import { CharacterCard, CharacterLookVariant } from "../../types/studio";

interface CharacterLookVariantPanelProps {
  bn: boolean;
  characterName: string;
  characterCard?: CharacterCard;
  selectedLookId: string;
  onSelectLook: (lookId: string) => void;
  lockedBaseFaceUrl: string;
  onUploadBaseFace: (file: File | null) => void;
  onClearBaseFace: () => void;
  onReapplyBaseFaceToRef: () => void;
}

export const CharacterLookVariantPanel: React.FC<CharacterLookVariantPanelProps> = ({
  bn,
  characterName,
  characterCard,
  selectedLookId,
  onSelectLook,
  lockedBaseFaceUrl,
  onUploadBaseFace,
  onClearBaseFace,
  onReapplyBaseFaceToRef,
}) => {
  const looks: CharacterLookVariant[] = characterCard?.looks || [];
  const activeLook = looks.find((l) => l.id === selectedLookId) || null;
  const hasBaseFace = Boolean(lockedBaseFaceUrl);

  return (
    <div className="space-y-2.5 rounded-lg border border-fuchsia-500/30 bg-fuchsia-950/15 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {hasBaseFace ? (
            <Lock className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <Unlock className="h-3.5 w-3.5 text-amber-400" />
          )}
          <span className="text-[11px] font-bold text-fuchsia-200">
            {bn
              ? `${characterName} — লুক ভ্যারিয়েন্ট ও ফেস-আইডেন্টিটি লক`
              : `${characterName} — Look Variants & Face Lock`}
          </span>
        </div>
        <span
          className={`rounded-full border px-2 py-0.5 text-[9.5px] font-semibold ${
            hasBaseFace
              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
              : "border-amber-500/40 bg-amber-500/15 text-amber-300"
          }`}
        >
          {hasBaseFace
            ? bn
              ? "বেস ফেস লকড"
              : "Base Face Locked"
            : bn
              ? "বেস ফেস নেই"
              : "No Base Face"}
        </span>
      </div>

      {/* Master Base Face Anchor */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-md border border-slate-800 bg-slate-950/70 p-2">
        {hasBaseFace ? (
          <img
            src={lockedBaseFaceUrl}
            alt={`${characterName} base face`}
            className="h-12 w-12 shrink-0 rounded-md border border-emerald-400/50 object-cover"
          />
        ) : (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-dashed border-slate-600 bg-slate-900 text-[9px] text-slate-400">
            {bn ? "Base" : "Base"}
          </div>
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-fuchsia-400/50 bg-fuchsia-500/20 px-2 py-1 text-[10.5px] font-semibold text-fuchsia-100 hover:bg-fuchsia-500/30">
              <Upload className="h-3 w-3" />
              {hasBaseFace
                ? bn
                  ? "বেস ফেস বদলান"
                  : "Replace Base Face"
                : bn
                  ? "বেস ফেস আপলোড করুন"
                  : "Upload Base Face"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  onUploadBaseFace(e.target.files?.[0] || null);
                  e.currentTarget.value = "";
                }}
              />
            </label>
            {hasBaseFace && (
              <>
                <button
                  type="button"
                  onClick={onReapplyBaseFaceToRef}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/25"
                >
                  <Sparkles className="h-3 w-3" />
                  {bn ? "Ref-এ বসান" : "Attach as Ref"}
                </button>
                <button
                  type="button"
                  onClick={onClearBaseFace}
                  className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/20"
                >
                  <X className="h-3 w-3" />
                  {bn ? "মুছুন" : "Clear"}
                </button>
              </>
            )}
          </div>
          <p className="text-[10px] text-slate-400">
            {bn
              ? "একবার Base ইমেজ জেনারেট করে লাইব্রেরি থেকে \"Lock Face\" চাপুন বা আপলোড করুন — যেকোনো লুক ক্লিক করলে মুখ এক রেখেই ইমেজ হবে।"
              : 'Generate a Base image and click "Lock Face" in the library (or upload one) — clicking any look locks this face automatically.'}
          </p>
        </div>
      </div>

      {/* Look Chips */}
      <div className="space-y-1.5">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          {bn ? `লুক নির্বাচন (${looks.length + 1})` : `Select Look Variant (${looks.length + 1})`}
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onSelectLook("base")}
            className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition ${
              selectedLookId === "base"
                ? "border-teal-400 bg-teal-500/20 text-teal-200"
                : "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500"
            }`}
          >
            {bn ? "বেস আইডেন্টিটি" : "Base Identity"}
          </button>
          {looks.map((lk) => (
            <button
              key={lk.id}
              type="button"
              onClick={() => onSelectLook(lk.id)}
              className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition ${
                selectedLookId === lk.id
                  ? "border-fuchsia-400 bg-fuchsia-500/25 text-fuchsia-100"
                  : "border-slate-700 bg-slate-900 text-slate-300 hover:border-fuchsia-500/50"
              }`}
              title={lk.wardrobe || lk.label}
            >
              {lk.label}
            </button>
          ))}
        </div>
      </div>

      {activeLook && !hasBaseFace && (
        <div className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-[10.5px] text-amber-200">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
          <span>
            {bn
              ? `"${activeLook.label}" লুকে একদম একই মুখ রাখতে প্রথমে একটি Base ইমেজ জেনারেট করে "Lock Face" করুন অথবা উপরে আপলোড করুন।`
              : `To keep the exact same face in "${activeLook.label}", lock or upload a Base Face above first.`}
          </span>
        </div>
      )}

      {looks.length === 0 && (
        <p className="text-[10px] text-slate-400">
          {bn
            ? "টিপস: Film Concept → Characters থেকে Bridal, Night, Casual ইত্যাদি লুক যোগ করলে এখানে অটো চলে আসবে।"
            : "Tip: Add looks (Bridal, Night, Casual, etc.) under Film Concept → Characters to see them here."}
        </p>
      )}
    </div>
  );
};
