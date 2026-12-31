import React, { useState } from "react";
import { FolderSync, Loader2, ShieldCheck, X } from "lucide-react";
import { Language } from "../../types/studio";
import {
  migrateLegacyProjectFolders,
  renameProjectFolderSafely,
} from "../../utils/folderMigration";

interface SafeFolderRenameModalProps {
  open: boolean;
  onClose: () => void;
  language: Language;
  activeProjectPath?: string | null;
  onCompleted: () => void;
}

export const SafeFolderRenameModal: React.FC<SafeFolderRenameModalProps> = ({
  open,
  onClose,
  language,
  activeProjectPath,
  onCompleted,
}) => {
  const bn = language === "bn";
  const [fromRel, setFromRel] = useState("");
  const [toRel, setToRel] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  if (!open) return null;

  const handleRename = async () => {
    if (!activeProjectPath) {
      setFeedback({ ok: false, text: bn ? "প্রথমে একটি প্রজেক্ট ফোল্ডার ওপেন করুন।" : "Open a project folder first." });
      return;
    }
    if (!fromRel.trim() || !toRel.trim()) {
      setFeedback({ ok: false, text: bn ? "পুরোনো ও নতুন উভয় ফোল্ডারের নাম দিন।" : "Enter both source and target folder names." });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const rep = await renameProjectFolderSafely(activeProjectPath, fromRel, toRel);
      setFeedback({ ok: true, text: rep.message });
      onCompleted();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleMigrateLegacy = async () => {
    if (!activeProjectPath) {
      setFeedback({ ok: false, text: bn ? "প্রথমে একটি প্রজেক্ট ফোল্ডার ওপেন করুন।" : "Open a project folder first." });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const summary = await migrateLegacyProjectFolders(activeProjectPath);
      const text = bn
        ? `মাইগ্রেশন সম্পন্ন: ${summary.totalMoved}টি ফাইল নিরাপদে সরানো হয়েছে, ${summary.totalConflicts}টি কনফ্লিক্ট ফাইল অক্ষুণ্ণ রাখা হয়েছে।`
        : `Migration complete: ${summary.totalMoved} file(s) moved safely, ${summary.totalConflicts} conflict file(s) left untouched.`;
      setFeedback({ ok: true, text });
      onCompleted();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <FolderSync className="h-4 w-4 text-teal-400" />
            {bn ? "নিরাপদ ফোল্ডার রিনেম ও রি-অ্যারেঞ্জ" : "Safe Folder Rename & Rearrange"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 space-y-3 text-xs">
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-[11.5px] text-emerald-200">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              {bn
                ? "কোনো ফাইল কখনোই ডিলিট বা ওভাররাইট করা হবে না। গন্তব্যে একই নামের ফাইল থাকলে সেটি অক্ষুণ্ণ রেখে বাকি ফাইল মার্জ হবে।"
                : "No file is ever deleted or overwritten. If a destination file already exists, it stays untouched and only new files are moved."}
            </span>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/50 p-3">
            <div className="text-[11px] font-bold text-slate-300">
              {bn ? "১) ফোল্ডার রিনেম / মার্জ করুন" : "1) Rename / Merge a Folder"}
            </div>
            <input
              type="text"
              value={fromRel}
              onChange={(e) => setFromRel(e.target.value)}
              placeholder={bn ? "বর্তমান নাম (যেমন: 04_books)" : "Current folder (e.g., 04_books)"}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
            />
            <input
              type="text"
              value={toRel}
              onChange={(e) => setToRel(e.target.value)}
              placeholder={bn ? "নতুন নাম (যেমন: 06_storybook_flipbook)" : "Target folder (e.g., 06_storybook_flipbook)"}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={busy || !activeProjectPath}
              onClick={handleRename}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {bn ? "নিরাপদে রিনেম / মার্জ করুন" : "Safely Rename / Merge"}
            </button>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/50 p-3">
            <div className="text-[11px] font-bold text-slate-300">
              {bn ? "২) পুরোনো লিগ্যাসি ফোল্ডার মাইগ্রেট" : "2) One-Click Legacy Migration"}
            </div>
            <p className="text-[11px] text-slate-400">
              {bn
                ? "পুরোনো 04_books/-এ থাকা ফাইলগুলো কোনো ওভাররাইট ছাড়াই 06_storybook_flipbook/-এ মার্জ করে।"
                : "Moves any leftover files from legacy 04_books/ into 06_storybook_flipbook/ without overwriting."}
            </p>
            <button
              type="button"
              disabled={busy || !activeProjectPath}
              onClick={handleMigrateLegacy}
              className="w-full rounded-lg border border-teal-500/40 bg-teal-500/15 px-3 py-1.5 text-xs font-semibold text-teal-200 hover:bg-teal-500/25 disabled:opacity-50"
            >
              {bn ? "04_books → 06_storybook_flipbook মার্জ করুন" : "Migrate 04_books → 06_storybook_flipbook"}
            </button>
          </div>

          {feedback && (
            <div
              className={`rounded-lg border px-2.5 py-2 text-[11px] ${
                feedback.ok
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                  : "border-rose-500/40 bg-rose-500/10 text-rose-300"
              }`}
            >
              {feedback.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
