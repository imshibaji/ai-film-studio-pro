import React, { useState } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  Mic,
  Music,
  Play,
  Volume2,
} from "lucide-react";
import { ApiProviderConfig } from "../../types/studio";
import { LiveAudioResult, generateLiveAudio, isLiveAudioProvider } from "../../utils/audioApi";
import {
  getProviderCapabilities,
  testProviderConnection,
} from "../../utils/providerAdapterRegistry";
import { isTauriRuntime } from "../../utils/tauri";
import { saveDataUrlToProjectDisk } from "../../utils/mediaStore";

interface LiveAudioGenerateBarProps {
  bn: boolean;
  provider?: ApiProviderConfig;
  modelId: string;
  prompt: string;
  rawText: string;
  activeKind: "voice" | "music" | "sfx";
  activeProjectPath?: string | null;
  onLogSpend?: (providerId: string, label: string, units: number) => void;
}

export const LiveAudioGenerateBar: React.FC<LiveAudioGenerateBarProps> = ({
  bn,
  provider,
  modelId,
  prompt,
  rawText,
  activeKind,
  activeProjectPath,
  onLogSpend,
}) => {
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState<LiveAudioResult | null>(null);
  const [instrumental, setInstrumental] = useState(false);
  const [trackTitle, setTrackTitle] = useState("");
  const [voiceId, setVoiceId] = useState("");

  if (!isLiveAudioProvider(provider) || !provider) return null;

  const caps = getProviderCapabilities(provider);
  const hasKey = !caps.requiresApiKey || Boolean((provider.apiKey || "").trim());

  const handleTest = async () => {
    setTesting(true);
    setErrorMsg("");
    setStatusMsg("");
    const res = await testProviderConnection(provider);
    if (res.ok) {
      setStatusMsg(res.message);
    } else {
      setErrorMsg(res.message);
    }
    setTesting(false);
  };

  const handleGenerate = async () => {
    setBusy(true);
    setErrorMsg("");
    setStatusMsg("");
    setResult(null);

    try {
      const res = await generateLiveAudio({
        provider,
        prompt,
        rawText,
        model: modelId,
        title: trackTitle,
        voiceId,
        instrumental,
        onStatus: setStatusMsg,
      });

      setResult(res);
      onLogSpend?.(provider.id, `Live ${provider.name}: ${res.title || activeKind}`, 1);

      if (isTauriRuntime() && activeProjectPath && res.audioUrl.startsWith("data:")) {
        const subFolder =
          activeKind === "voice" ? "voiceover" : activeKind === "music" ? "music" : "sfx";
        const folderPath = `04_audio/${subFolder}/live_renders/`;
        const baseName = `${provider.id}_${Date.now()}`;
        try {
          const saved = await saveDataUrlToProjectDisk(
            activeProjectPath,
            folderPath,
            baseName,
            res.audioUrl,
            `.${res.fileExt}`
          );
          const rel = saved?.relativePath || `${folderPath}${baseName}.${res.fileExt}`;
          setStatusMsg(
            bn ? `তৈরি ও প্রজেক্ট ফোল্ডারে সেভ হয়েছে: ${rel}` : `Generated & saved to ${rel}`
          );
        } catch {
          setStatusMsg(
            bn
              ? "অডিও তৈরি হয়েছে (ডিস্ক সেভ স্কিপ হয়েছে)।"
              : "Audio generated (ready to preview/download)."
          );
        }
      } else {
        setStatusMsg(
          bn ? "অডিও তৈরি হয়েছে — নিচে প্লে বা ডাউনলোড করুন।" : "Audio ready — preview or download below."
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
      setStatusMsg("");
    } finally {
      setBusy(false);
    }
  };

  const Icon = activeKind === "music" ? Music : activeKind === "sfx" ? Volume2 : Mic;

  return (
    <div className="theme-surface-inset space-y-2.5 rounded-xl border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-bold">
          <Icon className="theme-accent-text h-3.5 w-3.5 shrink-0" />
          <span className="theme-text truncate">{provider.name}</span>
          <span className="theme-accent-badge shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[8.5px]">
            {caps.modeBadge}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            disabled={testing || busy}
            onClick={handleTest}
            className="theme-btn-icon inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[9.5px] font-semibold"
          >
            {testing ? (
              <Loader2 className="h-2.5 w-2.5 animate-spin" />
            ) : (
              <Activity className="h-2.5 w-2.5" />
            )}
            {bn ? "টেস্ট" : "Test"}
          </button>
          <span
            className={`rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${
              hasKey ? "theme-positive-box theme-positive-label" : "theme-warning-box"
            }`}
          >
            {hasKey ? (bn ? "রেডি" : "Ready") : bn ? "Key দিন" : "Need Key"}
          </span>
        </div>
      </div>

      <p className="theme-text-subtle text-[10px]">
        {bn ? caps.noteBn : caps.noteEn}
      </p>

      {/* Dynamic provider-specific settings */}
      {(caps.supportsTrackTitle || caps.supportsInstrumental) && (
        <div className="flex flex-wrap items-center gap-2">
          {caps.supportsTrackTitle && (
            <input
              type="text"
              value={trackTitle}
              onChange={(e) => setTrackTitle(e.target.value)}
              placeholder={bn ? "ট্র্যাকের নাম (ঐচ্ছিক)" : "Track title (optional)"}
              className="theme-surface-alt theme-text min-w-[150px] flex-1 rounded-lg border px-2.5 py-1.5 text-xs focus:border-primary focus:outline-none"
            />
          )}
          {caps.supportsInstrumental && (
            <label className="theme-text-muted inline-flex cursor-pointer items-center gap-1.5 text-[11px]">
              <input
                type="checkbox"
                checked={instrumental}
                onChange={(e) => setInstrumental(e.target.checked)}
              />
              {bn ? "শুধু ইন্সট্রুমেন্টাল" : "Instrumental only"}
            </label>
          )}
        </div>
      )}

      {caps.supportsVoiceId && (
        <input
          type="text"
          value={voiceId}
          onChange={(e) => setVoiceId(e.target.value)}
          placeholder={
            provider.id === "elevenlabs"
              ? "Voice ID (blank = default Rachel)"
              : provider.id === "cartesia_sonic"
              ? "Cartesia Voice ID (optional)"
              : "Voice / Speaker Profile (optional)"
          }
          className="theme-surface-alt theme-text w-full rounded-lg border px-2.5 py-1.5 font-mono text-[11px] focus:border-primary focus:outline-none"
        />
      )}

      <button
        type="button"
        disabled={busy || !hasKey}
        onClick={handleGenerate}
        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-bold text-primary-content transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
        {busy
          ? statusMsg || (bn ? "জেনারেট হচ্ছে..." : "Generating...")
          : bn
          ? `${provider.name.split(" (")[0]} দিয়ে সরাসরি রেন্ডার করুন`
          : `Render Live Audio (${provider.name.split(" (")[0]})`}
      </button>

      {errorMsg && (
        <div className="theme-negative-box flex items-start gap-1.5 rounded-lg p-2 text-[10.5px]">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!busy && statusMsg && !errorMsg && (
        <div className="theme-positive-box flex items-center gap-1.5 rounded-lg p-2 text-[10.5px]">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {result && (
        <div className="theme-surface-alt space-y-2 rounded-lg border p-2.5">
          <audio controls src={result.audioUrl} className="w-full" />
          <a
            href={result.audioUrl}
            download={`${provider.id}_track.${result.fileExt}`}
            className="theme-btn-icon inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold"
          >
            <Download className="h-3.5 w-3.5" />
            {bn ? `${result.fileExt.toUpperCase()} ডাউনলোড` : `Download ${result.fileExt.toUpperCase()}`}
          </a>
        </div>
      )}
    </div>
  );
};
