import React, { useState } from "react";
import { Activity, CheckCircle2, Loader2, RefreshCw, AlertCircle } from "lucide-react";
import { ApiProviderConfig } from "../../types/studio";
import {
  getProviderCapabilities,
  testProviderConnection,
} from "../../utils/providerAdapterRegistry";
import { syncDrawThingsModels } from "../../utils/drawThingsSocket";

interface ActiveProviderStripProps {
  bn: boolean;
  provider?: ApiProviderConfig;
  onModelsSynced?: (models: string[], activeModel?: string) => void;
}

export const ActiveProviderStrip: React.FC<ActiveProviderStripProps> = ({
  bn,
  provider,
  onModelsSynced,
}) => {
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  if (!provider) return null;
  const caps = getProviderCapabilities(provider);
  const isDrawThings = caps.adapterId === "draw_things_socket_http";

  const handleTest = async () => {
    setBusy(true);
    setStatus(null);
    const res = await testProviderConnection(provider);
    setStatus({ ok: res.ok, text: res.message });
    if (res.ok && res.modelsFound.length > 0) {
      onModelsSynced?.(res.modelsFound, res.modelsFound[0]);
    }
    setBusy(false);
  };

  const handleSyncDrawThings = async () => {
    setSyncing(true);
    setStatus(null);
    const res = await syncDrawThingsModels(provider.endpoint || "http://localhost:7860");
    setStatus({ ok: res.ok, text: res.message });
    if (res.ok) {
      onModelsSynced?.(res.models, res.activeModel);
    }
    setSyncing(false);
  };

  const chips = [
    caps.supportsLora ? "LoRA" : null,
    caps.supportsNegativePrompt ? "Negative" : null,
    caps.supportsRefImage ? "Ref Image" : null,
    caps.supportsLivePreview ? "Live Preview" : null,
    caps.supportsVoiceId ? "Voice ID" : null,
    caps.supportsInstrumental ? "Instrumental" : null,
  ].filter(Boolean) as string[];

  return (
    <div className="theme-surface-inset space-y-1.5 rounded-xl border px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="theme-accent-badge rounded-full px-1.5 py-0.5 font-mono text-[8.5px] font-bold">
            {caps.modeBadge}
          </span>
          {chips.map((c) => (
            <span
              key={c}
              className="theme-surface-alt theme-text-subtle rounded-full border theme-border px-1.5 py-0.5 text-[8.5px] font-semibold"
            >
              {c}
            </span>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isDrawThings && (
            <button
              type="button"
              disabled={syncing || busy}
              onClick={handleSyncDrawThings}
              className="theme-btn-icon inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[9.5px] font-semibold"
              title={bn ? "Draw Things মডেল সিঙ্ক করুন" : "Sync Draw Things Models"}
            >
              {syncing ? (
                <Loader2 className="h-2.5 w-2.5 animate-spin" />
              ) : (
                <RefreshCw className="h-2.5 w-2.5" />
              )}
              {bn ? "মডেল সিঙ্ক" : "Sync Models"}
            </button>
          )}
          <button
            type="button"
            disabled={busy || syncing}
            onClick={handleTest}
            className="theme-btn-icon inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[9.5px] font-semibold"
          >
            {busy ? (
              <Loader2 className="h-2.5 w-2.5 animate-spin" />
            ) : (
              <Activity className="h-2.5 w-2.5" />
            )}
            {bn ? "টেস্ট" : "Test"}
          </button>
        </div>
      </div>

      {status && (
        <div
          className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-[10px] ${
            status.ok ? "theme-positive-box" : "theme-negative-box"
          }`}
        >
          {status.ok ? (
            <CheckCircle2 className="h-3 w-3 shrink-0" />
          ) : (
            <AlertCircle className="h-3 w-3 shrink-0" />
          )}
          <span className="truncate">{status.text}</span>
        </div>
      )}
    </div>
  );
};
