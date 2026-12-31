import React from "react";
import { Eraser, RotateCcw, X } from "lucide-react";
import { Language } from "../../types/studio";

interface ReferenceResetModalProps {
  language: Language;
  selectedName?: string;
  selectedHasAnalysis: boolean;
  analyzedCount: number;
  hasConcept: boolean;
  onClose: () => void;
  onClearSelectedAnalysis: () => void;
  onClearAllAnalysis: () => void;
  onClearConcept: () => void;
}

export const ReferenceResetModal: React.FC<ReferenceResetModalProps> = ({
  language,
  selectedName,
  selectedHasAnalysis,
  analyzedCount,
  hasConcept,
  onClose,
  onClearSelectedAnalysis,
  onClearAllAnalysis,
  onClearConcept,
}) => {
  const bn = language === "bn";

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-amber-500/40 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <RotateCcw className="h-4 w-4 text-amber-400" />
            {bn ? "অ্যানালাইসিস ক্লিন ও রিসেট" : "Clean & Reset Analysis"}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-800 p-1 text-slate-300 hover:bg-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          {bn
            ? "আপনার আপলোড করা ইমেজ, ভিডিও বা টেক্সট ফাইলগুলো সম্পূর্ণ নিরাপদ থাকবে—শুধু নির্বাচিত অ্যানালাইসিস রিপোর্ট বা কনসেপ্ট ড্রাফট ক্লিন হবে। দরকার হলে Undo বাটন দিয়ে আগের অবস্থায় ফিরতে পারবেন।"
            : "Your uploaded image, video, and text files stay untouched — only the selected analysis reports or concept draft are cleared. You can restore anytime using Undo."}
        </p>

        <div className="mt-4 space-y-2">
          <button
            type="button"
            disabled={!selectedHasAnalysis}
            onClick={() => {
              onClearSelectedAnalysis();
              onClose();
            }}
            className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-200 hover:border-amber-500/50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span className="flex items-center gap-2">
              <Eraser className="h-3.5 w-3.5 text-amber-400" />
              {bn
                ? `শুধু "${selectedName || "সিলেক্টেড"}"-এর অ্যানালাইসিস ক্লিন`
                : `Clear "${selectedName || "Selected"}" Analysis Only`}
            </span>
          </button>

          <button
            type="button"
            disabled={analyzedCount === 0}
            onClick={() => {
              onClearAllAnalysis();
              onClose();
            }}
            className="flex w-full items-center justify-between rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-left text-xs font-semibold text-rose-200 hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span className="flex items-center gap-2">
              <RotateCcw className="h-3.5 w-3.5 text-rose-400" />
              {bn
                ? `সব অ্যানালাইসিস রিপোর্ট রিসেট (${analyzedCount}টি)`
                : `Reset All Analysis Reports (${analyzedCount})`}
            </span>
          </button>

          <button
            type="button"
            disabled={!hasConcept}
            onClick={() => {
              onClearConcept();
              onClose();
            }}
            className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-200 hover:border-teal-500/50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span className="flex items-center gap-2">
              <Eraser className="h-3.5 w-3.5 text-teal-400" />
              {bn ? "সিন্থেসাইজড কনসেপ্ট ড্রাফট ক্লিন" : "Clear Synthesized Concept Draft"}
            </span>
          </button>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            {bn ? "বাতিল" : "Cancel"}
          </button>
        </div>
      </div>
    </div>
  );
};
