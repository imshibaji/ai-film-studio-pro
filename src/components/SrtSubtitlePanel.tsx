import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Subtitles,
  Sparkles,
  Download,
  Copy,
  Check,
  Plus,
  Trash2,
  Upload,
  Play,
  Pause,
  FolderOpen,
  Terminal,
} from "lucide-react";
import { Language, StoryScene } from "../types/studio";
import { isTauriRuntime, writeTextFile } from "../utils/tauri";
import { scheduleDiskJsonWrite } from "../utils/diskSync";

export interface SrtCue {
  id: string;
  startSec: number;
  endSec: number;
  speaker: string;
  text: string;
  lang: "en" | "bn" | "hi" | "multi";
}

interface SrtSubtitlePanelProps {
  scenes?: StoryScene[];
  projectName: string;
  language: Language;
  activeProjectPath?: string | null;
}

const SRT_STORAGE_KEY = "ai_film_studio_srt_cues_v1";
const AUDIO_STORAGE_KEY = "ai_film_studio_audio_jobs_v1";

const formatSrtTime = (sec: number): string => {
  const safe = Math.max(0, sec);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(ms % 1000).padStart(3, "0")}`;
};

const formatVttTime = (sec: number): string => formatSrtTime(sec).replace(",", ".");

const parseTimeToSec = (ts: string): number => {
  const m = ts.trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/);
  if (!m) return 0;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
};

const buildSrtText = (cues: SrtCue[], includeSpeaker: boolean): string =>
  cues
    .map((c, idx) => {
      const line = includeSpeaker && c.speaker ? `${c.speaker}: ${c.text}` : c.text;
      return `${idx + 1}\n${formatSrtTime(c.startSec)} --> ${formatSrtTime(c.endSec)}\n${line.trim()}`;
    })
    .join("\n\n");

const buildVttText = (cues: SrtCue[], includeSpeaker: boolean): string =>
  `WEBVTT\n\n` +
  cues
    .map((c) => {
      const line = includeSpeaker && c.speaker ? `${c.speaker}: ${c.text}` : c.text;
      return `${formatVttTime(c.startSec)} --> ${formatVttTime(c.endSec)}\n${line.trim()}`;
    })
    .join("\n\n");

export const SrtSubtitlePanel: React.FC<SrtSubtitlePanelProps> = ({
  scenes = [],
  projectName,
  language,
  activeProjectPath,
}) => {
  const bn = language === "bn";

  const [cues, setCues] = useState<SrtCue[]>(() => {
    try {
      const raw = localStorage.getItem(SRT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(SRT_STORAGE_KEY, JSON.stringify(cues));
      scheduleDiskJsonWrite(activeProjectPath, "07_exports/subtitles/subtitles.json", cues);
    } catch {
      // ignore
    }
  }, [cues, activeProjectPath]);

  const [includeSpeaker, setIncludeSpeaker] = useState(true);
  const [langFilter, setLangFilter] = useState<"ALL" | "bn" | "hi" | "en" | "multi">("ALL");
  const [position, setPosition] = useState<"bottom" | "center" | "top">("bottom");
  const [previewAspect, setPreviewAspect] = useState<"16:9" | "9:16">("16:9");
  const [fontSize, setFontSize] = useState<"sm" | "md" | "lg">("md");
  const [textColor, setTextColor] = useState<"#ffffff" | "#fde047" | "#67e8f9">("#ffffff");
  const [useBgBox, setUseBgBox] = useState(true);
  const [activeCueIdx, setActiveCueIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showFfmpeg, setShowFfmpeg] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const importRef = useRef<HTMLInputElement | null>(null);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((p) => (p === msg ? null : p)), 2800);
  };

  const visibleCues = useMemo(
    () => (langFilter === "ALL" ? cues : cues.filter((c) => c.lang === langFilter)),
    [cues, langFilter]
  );

  // Simple preview playback timer
  useEffect(() => {
    if (!isPlaying || visibleCues.length === 0) return;
    const current = visibleCues[Math.min(activeCueIdx, visibleCues.length - 1)];
    const durMs = Math.max(1000, Math.min(6000, ((current?.endSec || 3) - (current?.startSec || 0)) * 1000));
    const tId = window.setTimeout(() => {
      setActiveCueIdx((prev) => (prev + 1) % visibleCues.length);
    }, durMs);
    return () => window.clearTimeout(tId);
  }, [isPlaying, activeCueIdx, visibleCues]);

  const activeCue = visibleCues[Math.min(activeCueIdx, Math.max(0, visibleCues.length - 1))] || null;

  // Auto-Generate SRT from Story Studio scenes + Audio Studio durations
  const handleAutoGenerate = () => {
    if (scenes.length === 0) {
      flash(bn ? "আগে Story Studio-তে সিন ও ডায়লগ তৈরি করুন" : "Create scenes & dialogues in Story Studio first");
      return;
    }

    let audioJobs: { kind?: string; shotNumber?: number; sceneNumber?: number; durationSec?: number }[] = [];
    try {
      const raw = localStorage.getItem(AUDIO_STORAGE_KEY);
      if (raw) audioJobs = JSON.parse(raw);
    } catch {
      // ignore
    }

    const generated: SrtCue[] = [];
    let cursor = 0;

    scenes.forEach((sc) => {
      const shNum = sc.shotNumber || sc.sceneNumber || 1;
      const scNum = sc.sceneNumber || 1;
      const dlgs = sc.dialogues || [];
      const linkedVoice = audioJobs.find(
        (a) => a.kind === "voice" && (a.shotNumber === shNum || a.sceneNumber === scNum)
      );
      const sceneDur = Math.max(
        3,
        linkedVoice?.durationSec && linkedVoice.durationSec > 0
          ? linkedVoice.durationSec
          : sc.durationSec || 5
      );

      if (dlgs.length === 0) {
        generated.push({
          id: `srt-${Date.now()}-${generated.length}`,
          startSec: Number(cursor.toFixed(2)),
          endSec: Number((cursor + sceneDur).toFixed(2)),
          speaker: "",
          text: sc.title,
          lang: "multi",
        });
        cursor += sceneDur;
      } else {
        const perLine = Math.max(1.5, sceneDur / dlgs.length);
        dlgs.forEach((d) => {
          const start = cursor;
          const end = cursor + perLine;
          generated.push({
            id: `srt-${Date.now()}-${generated.length}`,
            startSec: Number(start.toFixed(2)),
            endSec: Number(end.toFixed(2)),
            speaker: d.speaker || "",
            text: d.text || "",
            lang: (d.language as SrtCue["lang"]) || "bn",
          });
          cursor = end;
        });
      }
    });

    setCues(generated);
    setActiveCueIdx(0);
    setIsPlaying(false);
    flash(
      bn
        ? `${generated.length}টি SRT সাবটাইটেল লাইন অটো-জেনারেট হয়েছে!`
        : `Generated ${generated.length} SRT subtitle cues from Story & Audio!`
    );
  };

  const handleImportSrt = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      const blocks = content.replace(/\r\n/g, "\n").split(/\n\n+/);
      const parsed: SrtCue[] = [];
      blocks.forEach((b, idx) => {
        const lines = b.trim().split("\n");
        const timeLineIdx = lines.findIndex((l) => l.includes("-->"));
        if (timeLineIdx === -1) return;
        const [startStr, endStr] = lines[timeLineIdx].split("-->");
        const textBody = lines.slice(timeLineIdx + 1).join(" ").trim();
        if (!textBody) return;
        const spMatch = textBody.match(/^([^:]{1,24}):\s*(.+)$/);
        parsed.push({
          id: `imp-${Date.now()}-${idx}`,
          startSec: Number(parseTimeToSec(startStr).toFixed(2)),
          endSec: Number(parseTimeToSec(endStr).toFixed(2)),
          speaker: spMatch ? spMatch[1].trim() : "",
          text: spMatch ? spMatch[2].trim() : textBody,
          lang: "multi",
        });
      });
      if (parsed.length > 0) {
        setCues(parsed);
        setActiveCueIdx(0);
        flash(bn ? `${parsed.length}টি সাবটাইটেল ইম্পোর্ট হয়েছে` : `Imported ${parsed.length} cues`);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleDownload = (format: "srt" | "vtt") => {
    if (visibleCues.length === 0) return;
    const content =
      format === "srt"
        ? buildSrtText(visibleCues, includeSpeaker)
        : buildVttText(visibleCues, includeSpeaker);
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = (projectName || "film").toLowerCase().replace(/[^a-z0-9]+/g, "_") || "film";
    a.href = url;
    a.download = `${slug}_subtitles_${langFilter.toLowerCase()}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
    flash(bn ? `.${format} ফাইল ডাউনলোড হয়েছে` : `Exported .${format} subtitle file`);
  };

  const handleSaveToDisk = async () => {
    if (visibleCues.length === 0) return;
    const content = buildSrtText(visibleCues, includeSpeaker);
    if (!isTauriRuntime() || !activeProjectPath) {
      handleDownload("srt");
      return;
    }
    try {
      const fileName = `subtitles_${langFilter.toLowerCase()}.srt`;
      const fullPath = `${activeProjectPath.replace(/\/+$/, "")}/07_exports/subtitles/${fileName}`;
      await writeTextFile(fullPath, content);
      flash(bn ? `ডিস্কে সেভ হয়েছে: 07_exports/subtitles/${fileName}` : `Saved to 07_exports/subtitles/${fileName}`);
    } catch {
      handleDownload("srt");
    }
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((p) => (p === key ? null : p)), 1800);
    } catch {
      // ignore
    }
  };

  const srtContent = useMemo(
    () => buildSrtText(visibleCues, includeSpeaker),
    [visibleCues, includeSpeaker]
  );

  const ffmpegBurnCmd = `ffmpeg -i final_film.mp4 -vf "subtitles=subtitles_${langFilter.toLowerCase()}.srt:force_style='Alignment=${position === "top" ? 6 : position === "center" ? 5 : 2},FontName=Noto Sans Bengali,FontSize=${fontSize === "lg" ? 26 : fontSize === "sm" ? 16 : 21}'" -c:a copy final_film_subtitled.mp4`;
  const ffmpegSoftCmd = `ffmpeg -i final_film.mp4 -i subtitles_${langFilter.toLowerCase()}.srt -c copy -c:s mov_text final_film_softsub.mp4`;

  return (
    <div className="mt-6 space-y-4 rounded-2xl border border-teal-500/25 bg-slate-900/75 p-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-100 sm:text-base">
            <Subtitles className="h-4 w-4 text-teal-400" />
            {bn
              ? `সাবটাইটেল ও SRT স্টুডিও (${visibleCues.length} লাইন)`
              : `Subtitles & SRT Track Studio (${visibleCues.length} cues)`}
          </h3>
          <p className="text-[11px] text-slate-400">
            {bn
              ? "Story Studio ডায়লগ ও Audio Studio ভয়েস ডিউরেশন থেকে অটো SRT তৈরি, লাইভ প্লেসমেন্ট প্রিভিউ এবং .srt/.vtt এক্সপোর্ট।"
              : "Auto-generate timed SRT subtitles from Story & Audio, preview screen placement live, and export .srt / .vtt."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleAutoGenerate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-3 py-1.5 text-[11px] font-bold text-slate-950 transition hover:bg-teal-400"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {bn ? "Story ও Audio থেকে অটো SRT" : "Auto-Build SRT"}
          </button>

          <input
            ref={importRef}
            type="file"
            accept=".srt,.vtt,.txt"
            onChange={handleImportSrt}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-teal-500/50"
          >
            <Upload className="h-3 w-3" />
            Import .srt
          </button>

          <button
            type="button"
            onClick={() => handleDownload("srt")}
            disabled={visibleCues.length === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-teal-200 hover:bg-teal-500/25 disabled:opacity-40"
          >
            <Download className="h-3 w-3" />
            .srt
          </button>

          <button
            type="button"
            onClick={() => handleDownload("vtt")}
            disabled={visibleCues.length === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-teal-500/50 disabled:opacity-40"
          >
            <Download className="h-3 w-3" />
            .vtt
          </button>

          <button
            type="button"
            onClick={handleSaveToDisk}
            disabled={visibleCues.length === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-teal-500/50 disabled:opacity-40"
          >
            <FolderOpen className="h-3 w-3 text-teal-400" />
            {bn ? "সেভ" : "Save"}
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-lg border border-teal-500/40 bg-teal-500/15 px-3 py-1 text-[11px] font-semibold text-teal-200">
          {toast}
        </div>
      )}

      {/* Placement & Style Controls + Live Preview */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Live Placement Preview */}
        <div className="space-y-2.5 lg:col-span-5">
          <div
            className={`keep-dark-surface relative mx-auto flex items-center justify-center overflow-hidden rounded-xl border border-slate-700 bg-gradient-to-br from-slate-950 via-slate-900 to-teal-950 ${
              previewAspect === "9:16"
                ? "aspect-[9/16] max-h-64"
                : "aspect-video w-full"
            }`}
          >
            <span className="absolute left-2 top-2 rounded bg-slate-950/75 px-1.5 py-0.5 font-mono text-[9.5px] text-slate-300">
              {previewAspect} · {position.toUpperCase()}
            </span>

            {activeCue ? (
              <div
                className={`absolute inset-x-3 flex justify-center ${
                  position === "top"
                    ? "top-8"
                    : position === "center"
                      ? "top-1/2 -translate-y-1/2"
                      : "bottom-4"
                }`}
              >
                <div
                  style={{ color: textColor }}
                  className={`max-w-[92%] rounded-md px-2.5 py-1 text-center font-semibold leading-snug ${
                    useBgBox ? "bg-black/75 shadow-lg" : "drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)]"
                  } ${
                    fontSize === "lg"
                      ? "text-sm sm:text-base"
                      : fontSize === "sm"
                        ? "text-[10.5px]"
                        : "text-xs sm:text-sm"
                  }`}
                >
                  {includeSpeaker && activeCue.speaker ? `${activeCue.speaker}: ` : ""}
                  {activeCue.text}
                </div>
              </div>
            ) : (
              <div className="px-4 text-center text-[11px] text-slate-400">
                {bn
                  ? "'Auto-Build SRT' ক্লিক করে সাবটাইটেল প্রিভিউ দেখুন"
                  : "Click 'Auto-Build SRT' to preview subtitle placement"}
              </div>
            )}
          </div>

          {/* Compact Style Toolbar */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/70 p-2 text-[10.5px]">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              disabled={visibleCues.length === 0}
              className="inline-flex items-center gap-1 rounded bg-teal-500 px-2 py-1 font-bold text-slate-950 disabled:opacity-40"
            >
              {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              {isPlaying ? "Pause" : "Preview"}
            </button>

            <select
              value={position}
              onChange={(e) => setPosition(e.target.value as "bottom" | "center" | "top")}
              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-slate-200"
            >
              <option value="bottom">Bottom</option>
              <option value="center">Center</option>
              <option value="top">Top</option>
            </select>

            <select
              value={previewAspect}
              onChange={(e) => setPreviewAspect(e.target.value as "16:9" | "9:16")}
              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-slate-200"
            >
              <option value="16:9">16:9</option>
              <option value="9:16">9:16</option>
            </select>

            <select
              value={fontSize}
              onChange={(e) => setFontSize(e.target.value as "sm" | "md" | "lg")}
              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-slate-200"
            >
              <option value="sm">Small</option>
              <option value="md">Medium</option>
              <option value="lg">Large</option>
            </select>

            <select
              value={textColor}
              onChange={(e) => setTextColor(e.target.value as "#ffffff" | "#fde047" | "#67e8f9")}
              className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-slate-200"
            >
              <option value="#ffffff">White</option>
              <option value="#fde047">Yellow</option>
              <option value="#67e8f9">Cyan</option>
            </select>

            <label className="ml-1 inline-flex cursor-pointer items-center gap-1 text-slate-300">
              <input
                type="checkbox"
                checked={useBgBox}
                onChange={(e) => setUseBgBox(e.target.checked)}
                className="accent-teal-500"
              />
              Box
            </label>

            <label className="ml-1 inline-flex cursor-pointer items-center gap-1 text-slate-300">
              <input
                type="checkbox"
                checked={includeSpeaker}
                onChange={(e) => setIncludeSpeaker(e.target.checked)}
                className="accent-teal-500"
              />
              Speaker
            </label>
          </div>
        </div>

        {/* Cue List Editor */}
        <div className="flex flex-col gap-2 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1">
              {(["ALL", "bn", "hi", "en", "multi"] as const).map((lf) => (
                <button
                  key={lf}
                  type="button"
                  onClick={() => {
                    setLangFilter(lf);
                    setActiveCueIdx(0);
                  }}
                  className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                    langFilter === lf
                      ? "border-teal-500 bg-teal-500/20 text-teal-200"
                      : "border-slate-700 bg-slate-950 text-slate-400"
                  }`}
                >
                  {lf.toUpperCase()}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const lastEnd = cues.length > 0 ? cues[cues.length - 1].endSec : 0;
                  setCues((prev) => [
                    ...prev,
                    {
                      id: `srt-${Date.now()}`,
                      startSec: lastEnd,
                      endSec: lastEnd + 3,
                      speaker: "",
                      text: bn ? "নতুন সাবটাইটেল লাইন..." : "New subtitle line...",
                      lang: "bn",
                    },
                  ]);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-dashed border-teal-500/50 px-2 py-1 text-[10.5px] font-semibold text-teal-300"
              >
                <Plus className="h-3 w-3" />
                Add Cue
              </button>

              <button
                type="button"
                onClick={() => handleCopy(srtContent, "srt")}
                disabled={!srtContent}
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[10.5px] font-semibold text-slate-200 disabled:opacity-40"
              >
                {copiedKey === "srt" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                Copy SRT
              </button>

              <button
                type="button"
                onClick={() => setShowFfmpeg((v) => !v)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[10.5px] font-semibold text-amber-300"
              >
                <Terminal className="h-3 w-3" />
                FFmpeg
              </button>
            </div>
          </div>

          <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
            {visibleCues.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/40 p-6 text-center text-xs text-slate-400">
                {bn
                  ? "এখনো কোনো সাবটাইটেল লাইন নেই। উপরে 'Auto-Build SRT' বা 'Import .srt' ব্যবহার করুন।"
                  : "No subtitle cues yet. Click 'Auto-Build SRT' or 'Import .srt' above."}
              </div>
            ) : (
              visibleCues.map((c, idx) => (
                <div
                  key={c.id}
                  onClick={() => setActiveCueIdx(idx)}
                  className={`flex flex-wrap items-center gap-1.5 rounded-lg border p-1.5 text-[11px] transition ${
                    idx === activeCueIdx
                      ? "border-teal-500/70 bg-teal-500/10"
                      : "border-slate-800 bg-slate-950/70"
                  }`}
                >
                  <span className="w-6 shrink-0 text-center font-mono text-[10px] font-bold text-slate-400">
                    #{idx + 1}
                  </span>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    value={c.startSec}
                    onChange={(e) =>
                      setCues((prev) =>
                        prev.map((x) =>
                          x.id === c.id ? { ...x, startSec: Number(e.target.value) || 0 } : x
                        )
                      )
                    }
                    className="w-14 rounded border border-slate-700 bg-slate-900 px-1 py-0.5 font-mono text-[10px] text-slate-200"
                    title="Start (sec)"
                  />
                  <span className="text-slate-500">→</span>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    value={c.endSec}
                    onChange={(e) =>
                      setCues((prev) =>
                        prev.map((x) =>
                          x.id === c.id ? { ...x, endSec: Number(e.target.value) || 0 } : x
                        )
                      )
                    }
                    className="w-14 rounded border border-slate-700 bg-slate-900 px-1 py-0.5 font-mono text-[10px] text-slate-200"
                    title="End (sec)"
                  />
                  <input
                    type="text"
                    value={c.speaker}
                    onChange={(e) =>
                      setCues((prev) =>
                        prev.map((x) => (x.id === c.id ? { ...x, speaker: e.target.value } : x))
                      )
                    }
                    placeholder="Speaker"
                    className="w-20 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10.5px] text-teal-300"
                  />
                  <input
                    type="text"
                    value={c.text}
                    onChange={(e) =>
                      setCues((prev) =>
                        prev.map((x) => (x.id === c.id ? { ...x, text: e.target.value } : x))
                      )
                    }
                    className="min-w-[140px] flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCues((prev) => prev.filter((x) => x.id !== c.id));
                    }}
                    className="p-1 text-slate-400 hover:text-rose-400"
                    title="Delete cue"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))
            )}
          </div>

          {/* FFmpeg Burn-in & Soft Sub commands */}
          {showFfmpeg && (
            <div className="space-y-1.5 rounded-xl border border-amber-500/30 bg-slate-950 p-2.5 font-mono text-[10px] text-slate-200">
              <div className="flex items-center justify-between">
                <span className="font-bold text-amber-300">Hard Burn-In (Reels / Shorts):</span>
                <button
                  type="button"
                  onClick={() => handleCopy(ffmpegBurnCmd, "ff-burn")}
                  className="text-teal-300 underline"
                >
                  {copiedKey === "ff-burn" ? "Copied" : "Copy"}
                </button>
              </div>
              <div className="break-all text-slate-300">{ffmpegBurnCmd}</div>
              <div className="mt-1 flex items-center justify-between">
                <span className="font-bold text-emerald-300">Soft Subtitle Mux (On/Off):</span>
                <button
                  type="button"
                  onClick={() => handleCopy(ffmpegSoftCmd, "ff-soft")}
                  className="text-teal-300 underline"
                >
                  {copiedKey === "ff-soft" ? "Copied" : "Copy"}
                </button>
              </div>
              <div className="break-all text-slate-300">{ffmpegSoftCmd}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
