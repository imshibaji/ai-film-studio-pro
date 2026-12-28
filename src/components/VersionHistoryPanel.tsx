import React, { useCallback, useEffect, useState } from "react";
import {
  History,
  Save,
  RotateCcw,
  Trash2,
  RefreshCw,
  HardDrive,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { Language } from "../types/studio";
import {
  HISTORY_DIR_REL,
  ProjectVersionMeta,
  clearAllVersionHistory,
  deleteVersionSnapshot,
  formatBytes,
  listVersionHistory,
} from "../utils/versionHistory";

export interface VersionHistoryPanelProps {
  language: Language;
  activeProjectPath: string | null;
  retentionLimit: number;
  onChangeRetentionLimit: (limit: number) => void;
  onSaveSnapshot: (label: string) => Promise<ProjectVersionMeta | null>;
  onRestoreSnapshot: (id: string, label: string) => Promise<boolean>;
}

const RETENTION_OPTIONS = [10, 25, 50, 100, 0] as const;

export const VersionHistoryPanel: React.FC<VersionHistoryPanelProps> = ({
  language,
  activeProjectPath,
  retentionLimit,
  onChangeRetentionLimit,
  onSaveSnapshot,
  onRestoreSnapshot,
}) => {
  const bn = language === "bn";
  const [versions, setVersions] = useState<ProjectVersionMeta[]>([]);
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  const flash = (kind: "ok" | "err", text: string) => {
    setNotice({ kind, text });
    setTimeout(() => setNotice(null), 3500);
  };

  const refresh = useCallback(async () => {
    const list = await listVersionHistory(activeProjectPath);
    setVersions(list);
  }, [activeProjectPath]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const totalBytes = versions.reduce((acc, v) => acc + (v.sizeBytes || 0), 0);

  const handleSave = async () => {
    setBusy(true);
    try {
      const meta = await onSaveSnapshot(label.trim());
      if (meta) {
        setLabel("");
        await refresh();
        flash(
          "ok",
          bn
            ? `ভার্সন সেভ হয়েছে (${formatBytes(meta.sizeBytes)})`
            : `Saved version "${meta.label}" (${formatBytes(meta.sizeBytes)})`
        );
      }
    } catch {
      flash(
        "err",
        bn ? "ভার্সন সেভ করতে সমস্যা হয়েছে" : "Failed to save version snapshot"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async (item: ProjectVersionMeta) => {
    const ok = window.confirm(
      bn
        ? `"${item.label}" ভার্সনে ফিরে যাবেন? বর্তমান কাজ অটোমেটিক একটি সেফটি স্ন্যাপশট হিসেবে সেভ থাকবে।`
        : `Restore "${item.label}"? Your current state will be auto-saved as an Undo safety snapshot first.`
    );
    if (!ok) return;
    setBusy(true);
    try {
      const restored = await onRestoreSnapshot(item.id, item.label);
      await refresh();
      if (restored) {
        flash(
          "ok",
          bn
            ? `"${item.label}" সফলভাবে ফিরিয়ে আনা হয়েছে (আগের অবস্থার ব্যাকআপ রাখা আছে)`
            : `Restored "${item.label}" (Undo safety snapshot created)`
        );
      } else {
        flash(
          "err",
          bn ? "স্ন্যাপশট ফাইল পাওয়া যায়নি" : "Snapshot file could not be loaded"
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (item: ProjectVersionMeta) => {
    const ok = window.confirm(
      bn
        ? `"${item.label}" ভার্সনটি ডিলিট করবেন?`
        : `Delete version "${item.label}"?`
    );
    if (!ok) return;
    const updated = await deleteVersionSnapshot(item.id, activeProjectPath);
    setVersions(updated);
    flash("ok", bn ? "ভার্সন ডিলিট হয়েছে" : "Version deleted");
  };

  const handleClearAll = async () => {
    if (versions.length === 0) return;
    const ok = window.confirm(
      bn
        ? `সব ${versions.length}টি ভার্সন স্ন্যাপশট ডিলিট করবেন? আপনার মূল প্রজেক্ট ফাইল অক্ষত থাকবে।`
        : `Delete all ${versions.length} saved snapshots? Your active project files remain safe.`
    );
    if (!ok) return;
    await clearAllVersionHistory(activeProjectPath);
    setVersions([]);
    flash("ok", bn ? "সব হিস্ট্রি ক্লিয়ার হয়েছে" : "Version history cleared");
  };

  return (
    <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-teal-400" />
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">
            {bn ? "ভার্সন হিস্ট্রি ও স্ন্যাপশট" : "Version History & Snapshots"}
          </h2>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-slate-400">
          <HardDrive className="h-3.5 w-3.5 text-slate-500" />
          <span className="font-mono">
            {versions.length} {bn ? "ভার্সন" : "versions"} ·{" "}
            {formatBytes(totalBytes)}
          </span>
        </div>
      </div>

      <p className="text-xs text-slate-400">
        {bn
          ? `শুধু টেক্সট, ক্যারেক্টার, প্লট, সিন ও বুক পেজের হালকা JSON স্ন্যাপশট ${HISTORY_DIR_REL}/ ফোল্ডারে সেভ হয় (ছবি/ভিডিও ফাইল ডুপ্লিকেট হয় না, তাই ডিস্ক ও RAM খরচ খুবই কম)।`
          : `Saves lightweight JSON snapshots (concept, characters, plot flow, scenes, storybook & comic pages) to ${HISTORY_DIR_REL}/. Media binaries are referenced by path only, keeping disk & RAM usage tiny.`}
      </p>

      {notice && (
        <div
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
            notice.kind === "ok"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              : "border-rose-500/40 bg-rose-500/10 text-rose-300"
          }`}
        >
          {notice.kind === "ok" ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : (
            <AlertCircle className="h-3.5 w-3.5" />
          )}
          {notice.text}
        </div>
      )}

      {/* Save new snapshot + Retention limit */}
      <div className="grid gap-3 md:grid-cols-[1fr_auto]">
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={
              bn
                ? "ভার্সনের নাম (যেমন: Draft 2 - নতুন ক্লাইম্যাক্স)"
                : "Version label (e.g., Draft 2 - New Climax)"
            }
            className="min-w-[200px] flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-teal-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={busy}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-teal-400 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {bn ? "ভার্সন সেভ করুন" : "Save Version"}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-400">
            {bn ? "সর্বোচ্চ:" : "Keep max:"}
          </span>
          {RETENTION_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => onChangeRetentionLimit(opt)}
              className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition ${
                retentionLimit === opt
                  ? "border-teal-500 bg-teal-500/20 text-teal-300"
                  : "border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200"
              }`}
            >
              {opt === 0 ? "∞" : opt}
            </button>
          ))}
        </div>
      </div>

      {/* Snapshot list */}
      {versions.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-800 bg-slate-950/40 px-4 py-6 text-center text-xs text-slate-500">
          {bn
            ? "এখনও কোনো ভার্সন সেভ করা হয়নি। উপরের বাটন দিয়ে প্রথম স্ন্যাপশট সেভ করুন।"
            : "No saved versions yet. Click Save Version above to create your first snapshot."}
        </div>
      ) : (
        <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
          {versions.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/60 px-3.5 py-2.5"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-xs font-bold text-slate-100">
                    {item.label}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                      item.kind === "auto"
                        ? "bg-amber-500/15 text-amber-300"
                        : "bg-teal-500/15 text-teal-300"
                    }`}
                  >
                    {item.kind === "auto" ? (bn ? "অটো" : "Auto") : bn ? "ম্যানুয়াল" : "Manual"}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">
                    {formatBytes(item.sizeBytes)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] text-slate-400">
                  <span>{new Date(item.createdAt).toLocaleString()}</span>
                  <span>·</span>
                  <span>
                    {item.counts.characters} {bn ? "ক্যারেক্টার" : "chars"}
                  </span>
                  <span>
                    {item.counts.plotBeats} {bn ? "বিট" : "beats"}
                  </span>
                  <span>
                    {item.counts.scenes} {bn ? "সিন" : "scenes"}
                  </span>
                  <span>
                    {item.counts.storybookPages} {bn ? "পেজ" : "pages"}
                  </span>
                  <span>
                    {item.counts.comicPanels} {bn ? "প্যানেল" : "panels"}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRestore(item)}
                  className="inline-flex items-center gap-1 rounded-md border border-teal-500/40 bg-teal-500/10 px-2.5 py-1 text-[11px] font-semibold text-teal-300 hover:bg-teal-500/20 disabled:opacity-50"
                >
                  <RotateCcw className="h-3 w-3" />
                  {bn ? "ফিরিয়ে আনুন" : "Restore"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDelete(item)}
                  title={bn ? "ডিলিট করুন" : "Delete"}
                  className="inline-flex items-center rounded-md border border-slate-700 bg-slate-900 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-300 disabled:opacity-50"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={refresh}
          className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:border-teal-500/50"
        >
          <RefreshCw className="h-3 w-3" />
          {bn ? "রিফ্রেশ" : "Refresh"}
        </button>
        {versions.length > 0 && (
          <button
            type="button"
            onClick={handleClearAll}
            className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20"
          >
            <Trash2 className="h-3 w-3" />
            {bn ? "হিস্ট্রি ক্লিয়ার" : "Clear History"}
          </button>
        )}
      </div>
    </section>
  );
};
