import React, { useState } from "react";
import {
  X,
  RefreshCw,
  Download,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Github,
  Sparkles,
} from "lucide-react";
import { APP_VERSION, Language } from "../types/studio";
import {
  checkGitHubForUpdates,
  getSavedGitHubRepo,
  saveGitHubRepo,
  UpdateCheckResult,
} from "../utils/updater";

interface UpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  result: UpdateCheckResult | null;
  onResult: (res: UpdateCheckResult | null) => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  isOpen,
  onClose,
  language,
  result,
  onResult,
}) => {
  const [repo, setRepo] = useState<string>(() => getSavedGitHubRepo());
  const [checking, setChecking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCheck = async () => {
    setChecking(true);
    setErrorMsg(null);
    try {
      const saved = saveGitHubRepo(repo);
      setRepo(saved);
      const res = await checkGitHubForUpdates(saved);
      onResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Github className="h-5 w-5 text-teal-400" />
            <div>
              <h3 className="text-sm font-bold text-slate-100">
                {language === "bn"
                  ? "গিটহাব অটো আপডেট"
                  : "GitHub Auto-Update"}
              </h3>
              <p className="font-mono text-[11px] text-slate-400">
                Installed: v{APP_VERSION}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              {language === "bn"
                ? "GitHub Repository (owner/repo)"
                : "GitHub Repository (owner/repo)"}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={repo}
                onChange={(e) => setRepo(e.target.value)}
                placeholder="username/ai-film-studio"
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-100"
              />
              <button
                type="button"
                onClick={handleCheck}
                disabled={checking}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-teal-400 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${checking ? "animate-spin" : ""}`}
                />
                {checking
                  ? language === "bn"
                    ? "চেক হচ্ছে..."
                    : "Checking..."
                  : language === "bn"
                  ? "চেক করুন"
                  : "Check"}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {result && (
            <div
              className={`space-y-3 rounded-xl border p-3.5 text-xs ${
                result.hasUpdate
                  ? "border-amber-500/40 bg-amber-500/10"
                  : "border-emerald-500/30 bg-emerald-500/10"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold">
                  {result.hasUpdate ? (
                    <Sparkles className="h-4 w-4 text-amber-400" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  )}
                  <span
                    className={
                      result.hasUpdate ? "text-amber-300" : "text-emerald-300"
                    }
                  >
                    {result.hasUpdate
                      ? `New update available: v${result.latestVersion}`
                      : `Up to date (v${result.latestVersion})`}
                  </span>
                </div>
                {result.publishedAt && (
                  <span className="font-mono text-[10px] text-slate-400">
                    {result.publishedAt}
                  </span>
                )}
              </div>

              {result.notes && (
                <pre className="max-h-28 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-800 bg-slate-950/70 p-2 font-sans text-[11px] text-slate-300">
                  {result.notes}
                </pre>
              )}

              {result.assets.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-slate-300">
                    Release Builds ({result.assets.length})
                  </p>
                  <div className="max-h-36 space-y-1 overflow-y-auto">
                    {result.assets.map((asset) => (
                      <a
                        key={asset.name}
                        href={asset.browser_download_url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] text-teal-300 hover:border-teal-500"
                      >
                        <span className="truncate font-mono">{asset.name}</span>
                        <span className="ml-2 inline-flex shrink-0 items-center gap-1 text-slate-400">
                          {(asset.size / (1024 * 1024)).toFixed(1)} MB
                          <Download className="h-3 w-3 text-teal-400" />
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              <a
                href={result.releaseUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-300 hover:underline"
              >
                <ExternalLink className="h-3 w-3" />
                View release on GitHub
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
