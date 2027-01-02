import { AUDIO_STYLES_BY_KIND, pad2 } from "./audio/audioStudioTypes";
import React, { useEffect, useMemo, useState } from "react";
import { usePersistedState } from "../hooks/usePersistedState"; import { LiveAudioGenerateBar } from "./audio/LiveAudioGenerateBar";
import { expandInlineKeywordTokens } from "../utils/storyboard";
import {
  Mic,
  Music,
  Volume2,
  Sparkles,
  Plus,
  Trash2,
  Check,
  Copy,
  FolderOpen,
  Upload,
  RotateCcw,
  Sliders,
} from "lucide-react";
import { AudioGenConfig, DEFAULT_AUDIO_CONFIG, DEFAULT_AUDIO_NEGATIVE_PROMPT, DEFAULT_AUDIO_POSITIVE_CUES } from "../utils/promptGuidelines";
import {
  ApiProviderConfig,
  Currency,
  Language,
  AudienceProfile,
  StoryScene,
} from "../types/studio";
import { formatMoney, formatRateLabel } from "../utils/currency";
import { AUDIO_STYLE_PRESETS } from "../utils/studioPresets";
import { getCatalogForProvider } from "../utils/modelCatalog";
import { isTauriRuntime, writeTextFile } from "../utils/tauri";
import { scheduleDiskJsonWrite } from "../utils/diskSync";
import { confirmOverwrite } from "../utils/contentGuard";
import { sortProvidersFreeFirst } from "../utils/storage";

import { AudioJob, AudioStudioViewProps } from "./audio/audioStudioTypes";

export const AudioStudioView: React.FC<AudioStudioViewProps> = ({
  scenes,
  audience,
  providers,
  language,
  currency,
  defaultStoryLanguage = "bn",
  onLogSpend,
  activeProjectPath = null,
}) => {
  const bn = language === "bn";
  const audioProviders = useMemo(
    () =>
      providers.filter(
        (p) =>
          p.enabled &&
          (p.category === "voice" ||
            p.category === "music" ||
            p.category === "dubbing")
      ),
    [providers]
  );

  // 1. Scene -> Shot cascade state
  const [selectedShotFilter, setSelectedShotFilter] = usePersistedState<string>("afas_aud_shot_filter_v1", "all");
  const [selectedSceneId, setSelectedSceneId] = usePersistedState<string>("afas_aud_scene_id_v1", "");
  const uniqueShots = useMemo(
    () =>
      Array.from(
        new Set(
          scenes
            .map((s) => s.shotNumber)
            .filter((n): n is number => typeof n === "number")
        )
      ).sort((a, b) => a - b),
    [scenes]
  );
  const filteredScenes = useMemo(
    () =>
      selectedShotFilter === "all"
        ? scenes
        : scenes.filter((s) => String(s.shotNumber || "") === selectedShotFilter),
    [scenes, selectedShotFilter]
  );

  // 2. Kind, Provider -> Model cascade state
  const [activeKind, setActiveKind] = usePersistedState<"voice" | "music" | "sfx">("afas_aud_kind_v1", "voice");
  const [audioLang, setAudioLang] = useState<"en" | "bn" | "hi" | "multi">(
    defaultStoryLanguage
  );
  const [selectedProviderId, setSelectedProviderId] = useState<string>(
    () =>
      audioProviders.find((p) => p.tier === "free_local")?.id ||
      audioProviders[0]?.id ||
      ""
  );
  useEffect(() => {
    if (audioProviders.length === 0) {
      if (selectedProviderId !== "") setSelectedProviderId("");
    } else if (!audioProviders.some((p) => p.id === selectedProviderId)) {
      setSelectedProviderId(
        audioProviders.find((p) => p.tier === "free_local")?.id ||
          audioProviders[0].id
      );
    }
  }, [audioProviders, selectedProviderId]);
  const activeProvider =
    audioProviders.find((p) => p.id === selectedProviderId) ||
    audioProviders[0];
  const providerCatalog = useMemo(
    () => getCatalogForProvider(activeProvider?.id || ""),
    [activeProvider]
  );
  const [selectedModelId, setSelectedModelId] = useState<string>("");
  const currentModelItem =
    providerCatalog.find((m) => m.id === selectedModelId) ||
    providerCatalog.find((m) => m.id === activeProvider?.model) ||
    providerCatalog[0];
  const effectiveModelId =
    currentModelItem?.id || activeProvider?.model || "xtts_v2_multilingual";
  const effectiveUnitCostUsd =
    currentModelItem?.costPerUnitUsd ?? activeProvider?.costPerUnitUsd ?? 0;
  const effectiveUnitLabel =
    currentModelItem?.unitLabel || activeProvider?.unitLabel || "min";

  // 3. Preset, Style, Script & Gallery state
  const [selectedPresetId, setSelectedPresetId] = useState<string>("");
  const [deliveryStyle, setDeliveryStyle] = useState<string>(
    AUDIO_STYLES_BY_KIND.voice[0]
  );
  const [durationSec, setDurationSec] = useState<number>(12);
  const [showAudioConfig, setShowAudioConfig] = useState(false);
  const [audioConfig, setAudioConfig] = useState<AudioGenConfig>(DEFAULT_AUDIO_CONFIG);
  const [scriptText, setScriptText] = useState<string>("");
  const [audioPositiveCues, setAudioPositiveCues] = useState<string>(DEFAULT_AUDIO_POSITIVE_CUES);
  const [audioNegativePrompt, setAudioNegativePrompt] = useState<string>(DEFAULT_AUDIO_NEGATIVE_PROMPT);
  const [jobs, setJobs] = useState<AudioJob[]>(() => {
    try {
      const raw = localStorage.getItem("ai_film_studio_audio_jobs_v1");
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore storage errors
    }
    return [];
  });

  useEffect(() => {
    try {
      const serializable = jobs.map((j) => ({
        ...j,
        audioUrl: j.audioUrl && j.audioUrl.startsWith("blob:") ? undefined : j.audioUrl,
      }));
      localStorage.setItem("ai_film_studio_audio_jobs_v1", JSON.stringify(serializable));
      scheduleDiskJsonWrite(activeProjectPath, "04_audio/audio_jobs.json", serializable);
    } catch {
      // ignore storage errors
    }
  }, [jobs, activeProjectPath]);
  const [folderFilter, setFolderFilter] = usePersistedState<string>("afas_aud_folder_filter_v1", "all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  const kindPresets = useMemo(
    () => AUDIO_STYLE_PRESETS.filter((p) => p.kind === activeKind),
    [activeKind]
  );

  const estimateCostUsd = (durSec: number): number => {
    if (!activeProvider || activeProvider.tier === "free_local" || effectiveUnitCostUsd === 0) {
      return 0;
    }
    if (activeProvider.billingModel === "per_minute") {
      return (durSec / 60) * effectiveUnitCostUsd;
    }
    if (activeProvider.billingModel === "per_hour") {
      return (durSec / 3600) * effectiveUnitCostUsd;
    }
    return effectiveUnitCostUsd;
  };
  const liveCostUsd = estimateCostUsd(durationSec);

  const activeScene = scenes.find((s) => s.id === selectedSceneId);
  const assembledPrompt = useMemo(() => {
    const shotLabel = activeScene?.shotNumber
      ? `SCENE ${pad2(activeScene.shotNumber)}`
      : selectedShotFilter !== "all"
      ? `SCENE ${pad2(Number(selectedShotFilter))}`
      : "GENERAL";
    const sceneLabel = activeScene
      ? `SCENE ${pad2(activeScene.sceneNumber)} (${activeScene.title})`
      : "CUSTOM";
    const core =
      scriptText.trim() ||
      (activeKind === "voice"
        ? "Speak clearly with natural cinematic pacing and subtle emotional resonance."
        : activeKind === "music"
        ? "Original instrumental cinematic score with clean dynamic arc and no vocals."
        : "Clean realistic ambient foley sound effect ready for film timeline mixing.");
    const rawAudioPrompt = [
      `[${activeKind.toUpperCase()} | ${shotLabel} / ${sceneLabel} | ${audioLang.toUpperCase()} | ${durationSec}s]`,
      `Style / Delivery: ${deliveryStyle}.`,
      `Engine: ${activeProvider?.name.split(" (")[0] || "Audio AI"} · ${effectiveModelId}.`,
      `Spec: 48 kHz · 24-bit WAV · Clean dry stem (-14 LUFS master target).`,
      `Content / Prompt: ${core}`,
    ].join(" ");
    return expandInlineKeywordTokens(rawAudioPrompt, audience, activeScene?.attachedKeywords);
  }, [
    activeKind,
    activeScene,
    selectedShotFilter,
    audioLang,
    durationSec,
    deliveryStyle,
    activeProvider,
    effectiveModelId,
    scriptText,
    audience,
  ]);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const createAudioJob = (logSpend: boolean) => {
    const shotNum =
      activeScene?.shotNumber ??
      (selectedShotFilter !== "all" ? Number(selectedShotFilter) : 0);
    const sceneNum = activeScene?.sceneNumber ?? 0;
    const shotFolder = shotNum > 0 ? `shot_${pad2(shotNum)}` : "shot_00_general";
    const sceneFolder = sceneNum > 0 ? `scene_${pad2(sceneNum)}` : "scene_00_general";
    const audioSubFolder = activeKind === "voice" ? "voiceover" : activeKind === "music" ? "music" : "sfx";
    const folderPath = `04_audio/${audioSubFolder}/${sceneFolder}/${shotFolder}/`;
    const trackNumber =
      jobs.filter((j) => j.folderPath === folderPath).length + 1;
    const savedFileName = `audio_${pad2(trackNumber)}_${activeKind}.prompt.txt`;

    const title = activeScene
      ? `Shot ${activeScene.sceneNumber}: ${activeScene.title} (${activeKind.toUpperCase()})`
      : `${activeKind.toUpperCase()} · ${deliveryStyle}`;

    const job: AudioJob = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      kind: activeKind,
      title,
      textOrPrompt: assembledPrompt,
      lang: audioLang,
      durationSec,
      providerId: activeProvider?.id || "coqui_xtts",
      providerName: activeProvider?.name.split(" (")[0] || "Audio Engine",
      model: effectiveModelId,
      styleName: deliveryStyle,
      estimatedCostUsd: liveCostUsd,
      status: logSpend ? "ready" : "queued",
      shotNumber: shotNum || undefined,
      sceneNumber: sceneNum || undefined,
      trackNumber,
      folderPath,
      savedFileName,
    };

    setJobs((prev) => [job, ...prev]);

    if (logSpend && activeProvider && liveCostUsd > 0) {
      onLogSpend(
        activeProvider.id,
        `Audio ${activeKind.toUpperCase()}: ${title} [${effectiveModelId}]`,
        1
      );
    }

    if (isTauriRuntime() && activeProjectPath) {
      const root = activeProjectPath.replace(/\/+$/, "");
      const target = `${root}/${folderPath}${savedFileName}`;
      writeTextFile(target, assembledPrompt)
        .then(() =>
          setSaveStatus(`Saved prompt to ${folderPath}${savedFileName}`)
        )
        .catch((err) =>
          setSaveStatus(
            `Queued in studio (disk note: ${
              err instanceof Error ? err.message : String(err)
            })`
          )
        );
    } else {
      setSaveStatus(`Stored track #${pad2(trackNumber)} in ${folderPath}${savedFileName}`);
    }
  };

  const handlePullStoryDialogues = () => {
    const newJobs: AudioJob[] = [];
    const folderCounts: Record<string, number> = {};
    jobs.forEach((j) => {
      folderCounts[j.folderPath] = (folderCounts[j.folderPath] || 0) + 1;
    });

    scenes.forEach((sc) => {
      const shotFolder = sc.shotNumber ? `shot_${pad2(sc.shotNumber)}` : "shot_00_general";
      const sceneFolder = `scene_${pad2(sc.sceneNumber)}`;
      const folderPath = `04_audio/voiceover/${sceneFolder}/${shotFolder}/`;
      sc.dialogues.forEach((d) => {
        const nextIdx = (folderCounts[folderPath] || 0) + 1;
        folderCounts[folderPath] = nextIdx;
        const lang = (d.language || audioLang) as "en" | "bn" | "hi" | "multi";
        const dur = Math.max(3, Math.ceil(d.text.split(/\s+/).length * 0.48));
        const prompt = `[VOICE | ${shotFolder.toUpperCase()} / ${sceneFolder.toUpperCase()} | ${lang.toUpperCase()} | ${dur}s] Speaker: ${d.speaker} (${d.emotion}). Style: ${deliveryStyle}. Engine: ${effectiveModelId}. Dialogue: "${d.text}"`;
        newJobs.push({
          id: `aud-${Date.now()}-${sc.id}-${d.id}`,
          kind: "voice",
          title: `${d.speaker} — Shot ${sc.sceneNumber}`,
          textOrPrompt: prompt,
          lang,
          durationSec: dur,
          providerId: activeProvider?.id || "coqui_xtts",
          providerName: activeProvider?.name.split(" (")[0] || "Audio Engine",
          model: effectiveModelId,
          styleName: deliveryStyle,
          estimatedCostUsd: estimateCostUsd(dur),
          status: "queued",
          shotNumber: sc.shotNumber,
          sceneNumber: sc.sceneNumber,
          trackNumber: nextIdx,
          folderPath,
          savedFileName: `audio_${pad2(nextIdx)}_voice.prompt.txt`,
        });
      });
    });

    if (newJobs.length > 0) {
      setJobs((prev) => [...newJobs, ...prev]);
      setSaveStatus(
        bn
          ? `স্টোরি থেকে ${newJobs.length}টি ডায়লগ সিন/শট ফোল্ডারে যোগ হয়েছে!`
          : `Pulled ${newJobs.length} dialogue tracks into Scene/Shot folders!`
      );
    }
  };

  const handleAttachAudioFile = (jobId: string, file?: File) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId ? { ...j, audioUrl: url, status: "ready" } : j
      )
    );
  };

  const totalCostUsd = jobs.reduce((s, j) => s + j.estimatedCostUsd, 0);
  const allFolders = Array.from(new Set(jobs.map((j) => j.folderPath))).sort();
  const visibleJobs =
    folderFilter === "all"
      ? jobs
      : jobs.filter((j) => j.folderPath === folderFilter);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-100 sm:text-2xl">
            {bn
              ? "অডিও জেনারেশন স্টুডিও (ভয়েস, মিউজিক ও SFX)"
              : "Audio Generation Studio (Voice, Score & SFX)"}
          </h2>
          <p className="mt-1 max-w-3xl text-xs text-slate-400 sm:text-sm">
            {bn
              ? "Scene → Shot → Provider → Model সিলেক্ট করে ভয়েসওভার, ব্যাকগ্রাউন্ড স্কোর ও SFX তৈরি করুন এবং প্রতিটি অডিও ও প্রম্পট ফোল্ডার অনুযায়ী সেভ রাখুন।"
              : "Select Scene → Shot → Provider → Model with live API pricing, reusable audio styles, and hierarchical 04_audio/<type>/scene_XX/shot_YY/ storage."}
          </p>
        </div>
        <button
          type="button"
          onClick={handlePullStoryDialogues}
          className="inline-flex items-center gap-1.5 rounded-xl border border-teal-500/40 bg-teal-500/15 px-3.5 py-2 text-xs font-semibold text-teal-200 transition hover:bg-teal-500/25"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {bn
            ? `স্টোরির সব ডায়লগ আনুন (${scenes.reduce((s, sc) => s + sc.dialogues.length, 0)})`
            : `Pull Story Dialogues (${scenes.reduce((s, sc) => s + sc.dialogues.length, 0)})`}
        </button>
      </div>

      {/* Compact 1-Row Cascade Bar: Scene -> Shot -> Provider -> Model -> Generate */}
      <div className="grid gap-2.5 rounded-2xl border border-teal-500/30 bg-slate-900/75 p-3.5 md:grid-cols-12">
        <div className="md:col-span-2">
          <label className="mb-1 block text-[10.5px] font-semibold text-teal-300">
            {bn ? "১. সিন (Scene)" : "1. Scene"}
          </label>
          <select
            value={selectedShotFilter}
            onChange={(e) => {
              setSelectedShotFilter(e.target.value);
              setSelectedSceneId("");
            }}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-slate-100"
          >
            <option value="all">{bn ? "সব সিন" : "All Scenes"}</option>
            {uniqueShots.map((sn) => (
              <option key={sn} value={String(sn)}>
                SCENE {sn}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label className="mb-1 block text-[10.5px] font-semibold text-teal-300">
            {bn ? "২. শট (Shot)" : "2. Shot"}
          </label>
          <select
            value={selectedSceneId}
            onChange={(e) => {
              const sid = e.target.value;
              setSelectedSceneId(sid);
              const sc =
                filteredScenes.find((x) => x.id === sid) ||
                scenes.find((x) => x.id === sid);
              if (sc) {
                setDurationSec(Math.max(3, sc.durationSec || 6));
                if (activeKind === "voice" && sc.dialogues.length > 0) {
                  setScriptText(
                    sc.dialogues.map((d) => `${d.speaker}: "${d.text}"`).join("\n")
                  );
                } else {
                  setScriptText(
                    `${sc.title} — ${sc.location}. ${sc.visualPrompt}`
                  );
                }
              }
            }}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-slate-100"
          >
            <option value="">
              {bn ? "— কাস্টম অডিও প্রম্পট —" : "— Custom Audio Prompt —"}
            </option>
            {(() => {
              const counters = new Map<number, number>();
              return filteredScenes.map((sc) => {
                const scNum = sc.shotNumber || 1;
                const seq = (counters.get(scNum) || 0) + 1;
                counters.set(scNum, seq);
                return (
                  <option key={sc.id} value={sc.id}>
                    Scene {scNum} · Shot {seq}: {sc.title} ({sc.durationSec}s)
                  </option>
                );
              });
            })()}
          </select>
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block text-[10.5px] font-semibold text-slate-300">
            {bn ? "৩. প্রোভাইডার" : "3. Provider"}
          </label>
          <select
            value={activeProvider?.id || ""}
            onChange={(e) => {
              setSelectedProviderId(e.target.value);
              setSelectedModelId("");
            }}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-slate-100"
          >
            {audioProviders.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name.split(" (")[0]}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label className="mb-1 block text-[10.5px] font-semibold text-slate-300">
            {bn ? "৪. মডেল (API প্রাইসসহ)" : "4. Model (API Cost)"}
          </label>
          <select
            value={effectiveModelId}
            onChange={(e) => setSelectedModelId(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-slate-100"
          >
            {providerCatalog.length > 0 ? (
              providerCatalog.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} —{" "}
                  {m.costPerUnitUsd === 0
                    ? "FREE ($0)"
                    : formatRateLabel(m.costPerUnitUsd, m.unitLabel, currency)}
                </option>
              ))
            ) : (
              <option value={effectiveModelId}>
                {effectiveModelId} —{" "}
                {effectiveUnitCostUsd === 0
                  ? "FREE ($0)"
                  : formatRateLabel(effectiveUnitCostUsd, effectiveUnitLabel, currency)}
              </option>
            )}
          </select>
        </div>

        <div className="flex items-end md:col-span-2">
          <button
            type="button"
            onClick={() => createAudioJob(true)}
            className="w-full rounded-lg bg-teal-500 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-teal-400"
          >
            {bn ? "জেনারেট ও সেভ" : "Generate & Save"}
          </button>
        </div>
      </div>

      {/* Compact Audio Generation Config */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60">
        <button
          type="button"
          onClick={() => setShowAudioConfig((v) => !v)}
          className="flex w-full items-center justify-between px-4 py-2 text-xs font-semibold text-slate-300 hover:text-teal-300"
        >
          <span className="inline-flex items-center gap-1.5">
            <Sliders className="h-3.5 w-3.5 text-teal-400" />
            {bn ? "অডিও জেনারেশন কনফিগারেশন" : "Audio Generation Config"}
          </span>
          <span className="font-mono text-[10.5px] text-slate-400">
            {audioConfig.sampleRate} Hz · {audioConfig.speed.toFixed(2)}x · {audioConfig.format.toUpperCase()} · Duck {audioConfig.bgmDuckingDb}dB {showAudioConfig ? "▲" : "▼"}
          </span>
        </button>
        {showAudioConfig && (
          <div className="grid grid-cols-2 gap-3 border-t border-slate-800 p-3 sm:grid-cols-5">
            <label className="text-[10.5px] text-slate-400">
              Sample Rate
              <select
                value={audioConfig.sampleRate}
                onChange={(e) => setAudioConfig((c) => ({ ...c, sampleRate: e.target.value as AudioGenConfig["sampleRate"] }))}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100"
              >
                <option value="24000">24 kHz (TTS)</option>
                <option value="44100">44.1 kHz (CD)</option>
                <option value="48000">48 kHz (Film)</option>
              </select>
            </label>
            <label className="text-[10.5px] text-slate-400">
              {bn ? `স্পিড (${audioConfig.speed.toFixed(2)}x)` : `Speed (${audioConfig.speed.toFixed(2)}x)`}
              <input
                type="range"
                min={0.7}
                max={1.4}
                step={0.05}
                value={audioConfig.speed}
                onChange={(e) => setAudioConfig((c) => ({ ...c, speed: Number(e.target.value) }))}
                className="mt-2 w-full accent-teal-400"
              />
            </label>
            <label className="text-[10.5px] text-slate-400">
              Format
              <select
                value={audioConfig.format}
                onChange={(e) => setAudioConfig((c) => ({ ...c, format: e.target.value as AudioGenConfig["format"] }))}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100"
              >
                <option value="wav">WAV (Lossless)</option>
                <option value="mp3">MP3 (Compact)</option>
                <option value="flac">FLAC</option>
              </select>
            </label>
            <label className="text-[10.5px] text-slate-400">
              BGM Duck (dB)
              <input
                type="number"
                min={-30}
                max={0}
                value={audioConfig.bgmDuckingDb}
                onChange={(e) => setAudioConfig((c) => ({ ...c, bgmDuckingDb: Number(e.target.value) }))}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100"
              />
            </label>
            <label className="text-[10.5px] text-slate-400">
              Padding (ms)
              <input
                type="number"
                min={0}
                max={2000}
                step={50}
                value={audioConfig.silencePaddingMs}
                onChange={(e) => setAudioConfig((c) => ({ ...c, silencePaddingMs: Math.max(0, Number(e.target.value) || 0) }))}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100"
              />
            </label>
          </div>
        )}
      </div>

      {/* Main Composer */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* Left Controls */}
        <div className="space-y-3.5 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 xl:col-span-5">
          {/* Kind Tabs */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "voice", label: bn ? "ভয়েস" : "Voice", Icon: Mic },
                { id: "music", label: bn ? "মিউজিক" : "Music", Icon: Music },
                { id: "sfx", label: "SFX", Icon: Volume2 },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveKind(id);
                  setSelectedPresetId("");
                  setDeliveryStyle(AUDIO_STYLES_BY_KIND[id][0]);
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition ${
                  activeKind === id
                    ? "border-teal-500 bg-teal-500/20 text-teal-200"
                    : "border-slate-700 bg-slate-950 text-slate-300 hover:border-teal-500/50"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {/* Preset + Delivery Style */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-300">
                {bn ? "স্যাম্পল প্রিসেট" : "Sample Preset"}
              </label>
              <select
                value={selectedPresetId}
                onChange={(e) => {
                  const pid = e.target.value;
                  setSelectedPresetId(pid);
                  const found = kindPresets.find((p) => p.id === pid);
                  if (found) {
                    setAudioLang(found.lang);
                    setDurationSec(found.durationSec);
                    setScriptText(found.samplePrompt);
                  }
                }}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-slate-100"
              >
                <option value="">{bn ? "— প্রিসেট বেছে নিন —" : "— Pick Preset —"}</option>
                {kindPresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {bn ? p.bnLabel : p.label} ({p.durationSec}s)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-300">
                {bn ? "স্টাইল / মুড" : "Style / Delivery"}
              </label>
              <select
                value={deliveryStyle}
                onChange={(e) => setDeliveryStyle(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-slate-100"
              >
                {AUDIO_STYLES_BY_KIND[activeKind].map((st: any) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Language & Duration */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-300">
                {bn ? "ভাষা" : "Language"}
              </label>
              <select
                value={audioLang}
                onChange={(e) =>
                  setAudioLang(e.target.value as "en" | "bn" | "hi" | "multi")
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-slate-100"
              >
                <option value="bn">বাংলা (Bengali)</option>
                <option value="hi">हिन्दी (Hindi)</option>
                <option value="en">English</option>
                <option value="multi">Multi-Language</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-300">
                {bn ? "ডিউরেশন (সেকেন্ড)" : "Duration (sec)"}
              </label>
              <input
                type="number"
                min={1}
                max={600}
                value={durationSec}
                onChange={(e) =>
                  setDurationSec(Math.max(1, Number(e.target.value) || 5))
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-xs text-slate-100"
              />
            </div>
          </div>

          {/* Live Cost Pill */}
          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs">
            <span className="text-slate-400">
              {bn ? "আনুমানিক API খরচ:" : "Estimated API Cost:"}
            </span>
            <span
              className={`font-mono font-bold ${
                liveCostUsd === 0 ? "text-emerald-300" : "text-amber-300"
              }`}
            >
              {liveCostUsd === 0
                ? "FREE ($0)"
                : formatMoney(liveCostUsd, currency)}
            </span>
          </div>
        </div>

        {/* Right Script + Assembled Audio Prompt + Action Bar */}
        <div className="flex flex-col justify-between space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 xl:col-span-7">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-teal-300">
              {activeKind === "voice"
                ? bn
                  ? "ডায়লগ / ভয়েসওভার স্ক্রিপ্ট"
                  : "Dialogue / Voiceover Script"
                : activeKind === "music"
                ? bn
                  ? "ব্যাকগ্রাউন্ড মিউজিক (BGM) প্রম্পট"
                  : "Background Score (BGM) Prompt"
                : bn
                ? "সাউন্ড এফেক্ট (SFX) প্রম্পট"
                : "Sound Effect (SFX) Prompt"}
            </label>
            <textarea
              rows={4}
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              placeholder={
                activeKind === "voice"
                  ? bn
                    ? "এখানে বাংলা / হিন্দি / ইংরেজি সংলাপ লিখুন অথবা উপরে Scene → Shot সিলেক্ট করুন..."
                    : "Type dialogue / voiceover script or pick Scene → Shot above..."
                  : activeKind === "music"
                  ? "e.g. Melancholic Bengali flute and warm strings rising slowly into an emotional crescendo..."
                  : "e.g. Soft monsoon rain on window pane, distant Kolkata tram bell, subtle night ambience..."
              }
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs leading-relaxed text-slate-100 focus:border-teal-500 focus:outline-none"
            />
            <label className="mt-2 block text-[10px] font-semibold text-emerald-300/90">
              {bn
                ? "পজিটিভ অডিও কোয়ালিটি পয়েন্টস (কাস্টমাইজ করা যাবে)"
                : "Positive Audio Quality Cues (customizable)"}
              <input
                type="text"
                value={audioPositiveCues}
                onChange={(e) => setAudioPositiveCues(e.target.value)}
                className="mt-1 w-full rounded-lg border border-emerald-500/30 bg-slate-950 px-2.5 py-1.5 text-[11px] font-normal text-emerald-100 focus:border-emerald-400 focus:outline-none"
              />
            </label>
            <label className="mt-2 block text-[10px] font-semibold text-rose-300/90">
              {bn
                ? "অডিও নেগেটিভ প্রম্পট (শুধু সাউন্ড/নয়েজ এরর বাদ দিতে — ক্যারেক্টার লুক ফিচার নয়)"
                : "Audio Negative Prompt (sound/noise artifacts only — NOT character look traits)"}
              <input
                type="text"
                value={audioNegativePrompt}
                onChange={(e) => setAudioNegativePrompt(e.target.value)}
                placeholder="e.g. hiss, static noise, clipping, distortion, robotic voice, unwanted echo"
                className="mt-1 w-full rounded-lg border border-rose-500/30 bg-slate-950 px-2.5 py-1.5 text-[11px] font-normal text-slate-200 placeholder:text-slate-500 focus:border-rose-400 focus:outline-none"
              />
            </label>
          </div>

          <LiveAudioGenerateBar bn={bn} provider={activeProvider} modelId={effectiveModelId} prompt={`${assembledPrompt}${audioPositiveCues.trim() ? `, ${audioPositiveCues.trim()}` : ""}`} rawText={scriptText} activeKind={activeKind} activeProjectPath={activeProjectPath} onLogSpend={onLogSpend} />
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
            <div className="mb-1 flex items-center justify-between text-[10.5px]">
              <span className="font-bold uppercase tracking-wider text-teal-300">
                {bn ? "অ্যাসেম্বলড অডিও প্রম্পট" : "Assembled Audio Prompt Builder"}
              </span>
              <span className="font-mono text-slate-500">48kHz WAV</span>
            </div>
            <p className="font-mono text-[11px] leading-relaxed text-slate-300">
              {`${assembledPrompt}${audioPositiveCues.trim() ? `, ${audioPositiveCues.trim()}` : ""}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => createAudioJob(true)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-teal-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-teal-400"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {bn ? "অডিও জেনারেট ও লগ করুন" : "Generate & Queue Audio"}
            </button>
            <button
              type="button"
              onClick={() => createAudioJob(false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
            >
              <Plus className="h-3.5 w-3.5" />
              {bn ? "প্রম্পট সেভ করুন" : "Save Prompt"}
            </button>
            <button
              type="button"
              onClick={() => handleCopy("live-audio", assembledPrompt)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-teal-500/60"
            >
              {copiedId === "live-audio" ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {bn ? "প্রম্পট কপি" : "Copy Prompt"}
            </button>
          </div>
        </div>
      </div>

      {/* Hierarchical Audio Folder Gallery */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-4 w-4 text-teal-400" />
            <h3 className="text-sm font-semibold uppercase tracking-wider text-teal-300">
              {bn
                ? `জেনারেটেড অডিও ও প্রম্পট ফোল্ডার (${jobs.length})`
                : `Generated Audio & Saved Prompts (${jobs.length})`}
            </h3>
            {totalCostUsd > 0 && (
              <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[10.5px] font-bold text-amber-300">
                Total: {formatMoney(totalCostUsd, currency)}
              </span>
            )}
          </div>
          {saveStatus && (
            <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[10.5px] text-emerald-300">
              {saveStatus}
            </span>
          )}
        </div>

        {/* Folder Filter Chips */}
        <div className="mb-4 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFolderFilter("all")}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
              folderFilter === "all"
                ? "border-teal-500 bg-teal-500/20 text-teal-200"
                : "border-slate-700 bg-slate-950 text-slate-400 hover:border-teal-500/50"
            }`}
          >
            All Folders ({jobs.length})
          </button>
          {allFolders.map((fp) => {
            const count = jobs.filter((j) => j.folderPath === fp).length;
            const shortLabel = fp.replace("04_audio/", "").replace(/\/$/, "");
            return (
              <button
                key={fp}
                type="button"
                onClick={() => setFolderFilter(fp)}
                className={`rounded-lg border px-2.5 py-1 font-mono text-[10.5px] font-semibold transition ${
                  folderFilter === fp
                    ? "border-amber-400/70 bg-amber-500/20 text-amber-200"
                    : "border-slate-700 bg-slate-950 text-slate-300 hover:border-teal-500/50"
                }`}
              >
                {shortLabel} ({count})
              </button>
            );
          })}
        </div>

        {visibleJobs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-6 text-center text-xs text-slate-400">
            {bn
              ? "এখনো কোনো অডিও বা প্রম্পট সেভ করা হয়নি। উপরে Scene → Shot সিলেক্ট করে “Generate & Save” বা “Pull Story Dialogues” ক্লিক করুন।"
              : "No audio tracks saved yet. Pick Scene → Shot above or click “Pull Story Dialogues” to organize prompts inside 04_audio/<type>/scene_XX/shot_YY/."}
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {visibleJobs.map((job) => (
              <div
                key={job.id}
                className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950 p-4"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                      {job.folderPath.replace("04_audio/", "").replace(/\/$/, "")} · TRACK {pad2(job.trackNumber)}
                    </span>
                    <span
                      className={`font-mono text-[10px] font-bold ${
                        job.estimatedCostUsd === 0
                          ? "text-emerald-300"
                          : "text-amber-300"
                      }`}
                    >
                      {job.estimatedCostUsd === 0
                        ? "FREE"
                        : formatMoney(job.estimatedCostUsd, currency)}
                    </span>
                  </div>

                  <p className="mt-2 text-xs font-bold text-slate-100">
                    {job.title}
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                    {job.savedFileName} · {job.providerName} · {job.model} · {job.durationSec}s
                  </p>
                  <p className="mt-2 line-clamp-3 font-mono text-[10.5px] leading-relaxed text-slate-400">
                    {job.textOrPrompt}
                  </p>

                  {job.audioUrl && (
                    <audio
                      controls
                      src={job.audioUrl}
                      className="mt-3 h-8 w-full"
                    />
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2.5">
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => handleCopy(job.id, job.textOrPrompt)}
                      className="inline-flex items-center gap-1 text-teal-300 hover:text-teal-200"
                    >
                      {copiedId === job.id ? (
                        <Check className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      Prompt
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveKind(job.kind);
                        setAudioLang(job.lang);
                        setDurationSec(job.durationSec);
                        setDeliveryStyle(job.styleName);
                        setScriptText(job.textOrPrompt);
                      }}
                      className="inline-flex items-center gap-1 text-slate-300 hover:text-teal-200"
                      title="Load prompt back into composer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reuse
                    </button>
                    <label className="inline-flex cursor-pointer items-center gap-1 text-slate-300 hover:text-teal-200">
                      <Upload className="h-3 w-3" />
                      {job.audioUrl ? "Replace" : "Attach Audio"}
                      <input
                        type="file"
                        accept="audio/*"
                        className="hidden"
                        onChange={(e) =>
                          handleAttachAudioFile(job.id, e.target.files?.[0])
                        }
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirmOverwrite(true, {
                        language,
                        bnLabel: `অডিও ট্র্যাক "${job.title}"`,
                        enLabel: `audio track "${job.title}"`,
                        bnHint: "Cancel চাপলে এই অডিও ট্র্যাকটি মুছবে না।",
                        enHint: "Click Cancel to keep this audio track.",
                        danger: true,
                      });
                      if (!ok) return;
                      setJobs((prev) => prev.filter((x) => x.id !== job.id));
                    }}
                    className="text-slate-500 hover:text-rose-400"
                    title="Delete track"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
