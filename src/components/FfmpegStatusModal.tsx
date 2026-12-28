import React, { useEffect, useState } from "react";
import {
  X,
  CheckCircle2,
  AlertTriangle,
  Download,
  RefreshCw,
  Cpu,
  Terminal,
  Copy,
  Check,
  Film,
  Loader2,
  HardDrive,
} from "lucide-react";
import { Language } from "../types/studio";
import {
  FfmpegInstallProgress,
  FfmpegStatus,
  installBuiltinFfmpeg,
  isTauriRuntime,
  listenFfmpegInstallProgress,
} from "../utils/tauri";
import { getFfmpegPresetCommands } from "../utils/ffmpeg";

interface FfmpegStatusModalProps {
  open: boolean;
  onClose: () => void;
  language: Language;
  status: FfmpegStatus | null;
  checking: boolean;
  onRefresh: () => void;
  onStatusChange: (next: FfmpegStatus) => void;
}

export const FfmpegStatusModal: React.FC<FfmpegStatusModalProps> = ({
  open,
  onClose,
  language,
  status,
  checking,
  onRefresh,
  onStatusChange,
}) => {
  const [installing, setInstalling] = useState(false);
  const [progress, setProgress] = useState<FfmpegInstallProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const bn = language === "bn";
  const nativeMode = isTauriRuntime();
  const presets = getFfmpegPresetCommands("input.mp4", "output.mp4");

  useEffect(() => {
    if (!open || !nativeMode) return;
    let unlisten: (() => void) | undefined;
    listenFfmpegInstallProgress((payload) => {
      setProgress(payload);
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      if (unlisten) unlisten();
    };
  }, [open, nativeMode]);

  if (!open) return null;

  const handleInstall = async () => {
    setInstalling(true);
    setError(null);
    setProgress({
      stage: "start",
      percent: 5,
      message: bn
        ? "ইনবিল্ট FFmpeg সেটআপ শুরু হচ্ছে..."
        : "Starting built-in FFmpeg setup...",
    });
    try {
      const next = await installBuiltinFfmpeg();
      onStatusChange(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setInstalling(false);
    }
  };

  const copyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  const sourceBadge = (src?: string) => {
    switch (src) {
      case "bundled":
        return {
          label: bn ? "অ্যাপে বান্ডলড" : "Bundled in App",
          cls: "ff-modal-badge-ok border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
        };
      case "managed":
        return {
          label: bn ? "ইনবিল্ট ম্যানেজড" : "Built-in Managed",
          cls: "border-teal-500/40 bg-teal-500/15 text-teal-300",
        };
      case "system":
        return {
          label: bn ? "সিস্টেম PATH" : "System PATH",
          cls: "border-sky-500/40 bg-sky-500/15 text-sky-300",
        };
      default:
        return {
          label: bn ? "পাওয়া যায়নি" : "Not Found",
          cls: "ff-modal-badge-warn border-amber-500/40 bg-amber-500/15 text-amber-300",
        };
    }
  };

  const badge = sourceBadge(status?.ffmpeg_source);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Built-in FFmpeg Engine"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden ff-modal-surface rounded-2xl border border-slate-700/80 bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-teal-500/30 bg-teal-500/10 text-teal-300">
              <Film className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">
                {bn
                  ? "ইনবিল্ট FFmpeg ও FFprobe ইঞ্জিন"
                  : "Built-In FFmpeg & FFprobe Engine"}
              </h2>
              <p className="text-xs text-slate-400">
                {bn
                  ? "রেন্ডার, ফ্রেম এক্সট্রাক্ট, প্রোব ও হার্ডওয়্যার অ্যাক্সিলারেশন স্ট্যাটাস"
                  : "Rendering, frame extraction, media probing & hardware encoder status"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 transition hover:border-teal-500/60 hover:text-teal-300"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Status Cards */}
          <div className="grid gap-3 sm:grid-cols-2">
            {/* FFmpeg Card */}
            <div className="ff-modal-card rounded-xl border border-slate-800 bg-slate-950 p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                  {status?.ffmpeg_found ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-amber-400" />
                  )}
                  FFmpeg
                </span>
                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}>
                  {badge.label}
                </span>
              </div>
              <p className="truncate font-mono text-[11px] text-slate-400" title={status?.ffmpeg_path || ""}>
                {status?.ffmpeg_path || (bn ? "ইনস্টল করা নেই" : "Not installed")}
              </p>
              {status?.ffmpeg_version && (
                <p className="mt-1 truncate text-[11px] text-slate-300" title={status.ffmpeg_version}>
                  {status.ffmpeg_version}
                </p>
              )}
            </div>

            {/* FFprobe Card */}
            <div className="ff-modal-card rounded-xl border border-slate-800 bg-slate-950 p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                  {status?.ffprobe_found ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-amber-400" />
                  )}
                  FFprobe
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    status?.ffprobe_found
                      ? "ff-modal-badge-ok border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                      : "ff-modal-badge-warn border-amber-500/40 bg-amber-500/15 text-amber-300"
                  }`}
                >
                  {status?.ffprobe_found
                    ? bn
                      ? "রেডি"
                      : "Ready"
                    : bn
                    ? "নেই"
                    : "Missing"}
                </span>
              </div>
              <p className="truncate font-mono text-[11px] text-slate-400" title={status?.ffprobe_path || ""}>
                {status?.ffprobe_path || (bn ? "ইনস্টল করা নেই" : "Not installed")}
              </p>
              {status?.ffprobe_version && (
                <p className="mt-1 truncate text-[11px] text-slate-300" title={status.ffprobe_version}>
                  {status.ffprobe_version}
                </p>
              )}
            </div>
          </div>

          {/* 1-Click Built-In Installer */}
          <div className="rounded-xl border border-teal-500/30 bg-teal-500/5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-100">
                  {bn
                    ? "১-ক্লিক ইনবিল্ট FFmpeg + FFprobe ইনস্টলার"
                    : "1-Click Built-In FFmpeg + FFprobe Installer"}
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  {bn
                    ? "অ্যাপের নিজস্ব ফোল্ডারে (~/.ai-film-studio/bin) স্ট্যাটিক বাইনারি ডাউনলোড করে সেটআপ করবে।"
                    : "Downloads static binaries directly into the app's managed bin directory (~/.ai-film-studio/bin)."}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={checking || installing || !nativeMode}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-teal-500/60 hover:text-teal-300 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${checking ? "animate-spin" : ""}`} />
                  {bn ? "রিফ্রেশ" : "Re-check"}
                </button>
                <button
                  type="button"
                  onClick={handleInstall}
                  disabled={installing || !nativeMode}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-teal-400 disabled:opacity-50"
                >
                  {installing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  {installing
                    ? bn
                      ? "ইনস্টল হচ্ছে..."
                      : "Installing..."
                    : status?.ffmpeg_found
                    ? bn
                      ? "আপডেট / রি-ইনস্টল"
                      : "Update / Re-install"
                    : bn
                    ? "ইনবিল্ট ইনস্টল করুন"
                    : "Install Built-In FFmpeg"}
                </button>
              </div>
            </div>

            {!nativeMode && (
              <p className="mt-2.5 text-[11px] text-amber-300">
                {bn
                  ? "ব্রাউজার প্রিভিউ মোডে অটো-ইনস্টল বন্ধ থাকে। Tauri ডেস্কটপ অ্যাপে (`npm run tauri:dev`) রান করুন।"
                  : "Auto-install requires the Tauri desktop runtime (`npm run tauri:dev`)."}
              </p>
            )}

            {progress && (
              <div className="mt-3 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-teal-300">
                  <span>{progress.message}</span>
                  <span className="font-mono">{progress.percent}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-teal-500 transition-all duration-300"
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
              </div>
            )}


            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-700/40 pt-2.5 text-[11px]">
              <span className="text-slate-400">
                {bn ? "টার্মিনালে দ্রুত ইনস্টল:" : "Fast terminal fallback:"}
              </span>
              {[
                { id: "os_mac", label: "macOS", cmd: "brew install ffmpeg" },
                { id: "os_win", label: "Windows", cmd: "winget install Gyan.FFmpeg" },
                { id: "os_lin", label: "Linux", cmd: "sudo apt install -y ffmpeg" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => copyText(item.id, item.cmd)}
                  className="inline-flex items-center gap-1 rounded border border-slate-700/60 bg-slate-900/50 px-2 py-0.5 font-mono text-[10px] text-slate-300 hover:border-teal-500/60"
                  title={`Copy: ${item.cmd}`}
                >
                  <span className="font-sans font-semibold">{item.label}:</span>
                  <span>{item.cmd}</span>
                  {copiedId === item.id ? (
                    <Check className="h-2.5 w-2.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-2.5 w-2.5 opacity-70" />
                  )}
                </button>
              ))}
            </div>

            {error && (
              <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs text-rose-300">
                {error}
              </div>
            )}
          </div>

          {/* Hardware Encoders */}
          <div className="ff-modal-card rounded-xl border border-slate-800 bg-slate-950 p-3.5">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-200">
              <Cpu className="h-3.5 w-3.5 text-teal-400" />
              {bn ? "শনাক্তকৃত ভিডিও/হার্ডওয়্যার এনকোডার" : "Detected Video & Hardware Encoders"}
            </div>
            {status?.hw_encoders && status.hw_encoders.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {status.hw_encoders.map((enc) => (
                  <span
                    key={enc}
                    className={`rounded-md border px-2 py-0.5 font-mono text-[11px] ${
                      enc.includes("videotoolbox") ||
                      enc.includes("nvenc") ||
                      enc.includes("qsv") ||
                      enc.includes("vaapi")
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                        : "border-slate-700 bg-slate-900 text-slate-300"
                    }`}
                  >
                    {enc}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                {bn
                  ? "FFmpeg শনাক্ত হলে এখানে হার্ডওয়্যার এনকোডারগুলো দেখাবে।"
                  : "Hardware encoders will appear here once FFmpeg is detected."}
              </p>
            )}
          </div>

          {/* Bundling Paths */}
          {status && (
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="ff-modal-card rounded-lg border border-slate-800 bg-slate-950 p-2.5">
                <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  <HardDrive className="h-3 w-3" />
                  {bn ? "ম্যানেজড ফোল্ডার" : "Managed Dir"}
                </div>
                <p className="mt-1 truncate font-mono text-[11px] text-slate-300" title={status.managed_bin_dir}>
                  {status.managed_bin_dir}
                </p>
              </div>
              <div className="ff-modal-card rounded-lg border border-slate-800 bg-slate-950 p-2.5">
                <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  <HardDrive className="h-3 w-3" />
                  {bn ? "বান্ডলড রিসোর্স ফোল্ডার" : "Bundled Resource Dir"}
                </div>
                <p className="mt-1 truncate font-mono text-[11px] text-slate-300" title={status.bundled_bin_dir}>
                  {status.bundled_bin_dir}
                </p>
              </div>
            </div>
          )}

          {/* Ready Export Presets */}
          <div className="ff-modal-card rounded-xl border border-slate-800 bg-slate-950 p-3.5">
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-slate-200">
              <Terminal className="h-3.5 w-3.5 text-teal-400" />
              {bn ? "রেডি FFmpeg এক্সপোর্ট প্রিসেট কমান্ড" : "Quick FFmpeg Export Preset Commands"}
            </div>
            <div className="space-y-2">
              {presets.map((p) => (
                <div
                  key={p.id}
                  className="flex items-start justify-between gap-2 ff-modal-preset rounded-lg border border-slate-800 bg-slate-900 p-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-200">{p.label}</span>
                      <span className="truncate text-[10px] text-slate-500">{p.description}</span>
                    </div>
                    <code className="mt-1 block truncate font-mono text-[10px] text-teal-300">
                      {p.command}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(p.id, p.command)}
                    className="shrink-0 rounded-md border border-slate-700 bg-slate-800 p-1.5 text-slate-300 transition hover:border-teal-500/60 hover:text-teal-300"
                    title={bn ? "কপি করুন" : "Copy command"}
                  >
                    {copiedId === p.id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
