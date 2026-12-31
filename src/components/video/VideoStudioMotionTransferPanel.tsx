import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Film,
  Lock,
  Sparkles,
  Unlock,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { AudienceProfile, CharacterCard, Language } from "../../types/studio";
import { ReferenceItem } from "../../types/references";
import { loadReferencesIndex } from "../../utils/referenceStorage";
import { resolveRefMediaSrc } from "../references/ReferenceThumbnail";

export type MotionControlMode = "prompt_guided" | "dwpose_comfyui" | "kling_runway_act";

interface VideoStudioMotionTransferPanelProps {
  language: Language;
  audience?: AudienceProfile;
  activeProjectPath?: string;
  onChangeMotionBlock: (block: string) => void;
  onApplyToMotionPrompt: (text: string) => void;
}

const BASE_FACE_STORAGE_KEY = "afas_img_char_base_face_v1";

export const VideoStudioMotionTransferPanel: React.FC<VideoStudioMotionTransferPanelProps> = ({
  language,
  audience,
  activeProjectPath,
  onChangeMotionBlock,
  onApplyToMotionPrompt,
}) => {
  const bn = language === "bn";
  const uploadRef = useRef<HTMLInputElement | null>(null);

  const [expanded, setExpanded] = useState(true);
  const [videoRefs, setVideoRefs] = useState<ReferenceItem[]>([]);
  const [selectedRefId, setSelectedRefId] = useState<string>("");
  const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string>("");
  const [uploadedVideoName, setUploadedVideoName] = useState<string>("");

  const [motionMode, setMotionMode] = useState<MotionControlMode>("prompt_guided");
  const [motionStrength, setMotionStrength] = useState<number>(0.7);
  const [importedMotion, setImportedMotion] = useState<string>("");
  const [overridePrompt, setOverridePrompt] = useState<string>("");

  const charCards: CharacterCard[] = audience?.characterCards || [];
  const [selectedCharId, setSelectedCharId] = useState<string>("");
  const [selectedLookId, setSelectedLookId] = useState<string>("base");
  const [baseFaceMap, setBaseFaceMap] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<string>("");

  const loadRefsAndFaces = () => {
    loadReferencesIndex(activeProjectPath).then((idx) => {
      const vids = (idx.items || []).filter((i) => i.group === "video");
      setVideoRefs(vids);
    });
    try {
      const raw = localStorage.getItem(BASE_FACE_STORAGE_KEY);
      setBaseFaceMap(raw ? (JSON.parse(raw) as Record<string, string>) : {});
    } catch {
      setBaseFaceMap({});
    }
  };

  useEffect(() => {
    loadRefsAndFaces();
    const handler = () => loadRefsAndFaces();
    window.addEventListener("afas_references_updated", handler);
    return () => window.removeEventListener("afas_references_updated", handler);
  }, [activeProjectPath]);

  const activeVideoRef = useMemo(
    () => videoRefs.find((v) => v.id === selectedRefId) || null,
    [videoRefs, selectedRefId]
  );

  const activeChar = useMemo(
    () => charCards.find((c) => c.id === selectedCharId) || null,
    [charCards, selectedCharId]
  );
  const activeLook = useMemo(
    () => (activeChar?.looks || []).find((l) => l.id === selectedLookId) || null,
    [activeChar, selectedLookId]
  );

  const lockedFaceUrl = activeChar
    ? baseFaceMap[(activeChar.name || "").trim().toLowerCase()] || ""
    : "";

  const previewVideoSrc = uploadedVideoUrl
    ? uploadedVideoUrl
    : activeVideoRef
    ? resolveRefMediaSrc(activeVideoRef.previewUrl || activeVideoRef.diskPath)
    : "";

  const videoLabel = uploadedVideoName || activeVideoRef?.name || "";

  const buildMotionTextFromRef = (ref: ReferenceItem | null): string => {
    if (!ref?.analysis) return "";
    const a = ref.analysis;
    const chunks: string[] = [];
    if (a.motionStrings && a.motionStrings.length > 0) {
      chunks.push(`Motion Cues: ${a.motionStrings.join("; ")}`);
    }
    const cam = a.studioBriefs?.videoGen?.cameraDirection || (a.cameraMoves || []).join(", ");
    if (cam) chunks.push(`Camera: ${cam}`);
    const pace = a.studioBriefs?.videoGen?.shotPacing || a.pacingNotes;
    if (pace) chunks.push(`Pacing: ${pace}`);
    const trans = a.studioBriefs?.videoGen?.transitionStyle;
    if (trans) chunks.push(`Transition: ${trans}`);
    if (chunks.length === 0 && a.englishPromptTokens) {
      chunks.push(a.englishPromptTokens);
    }
    return chunks.join(" | ");
  };

  // Auto-emit assembled motion transfer block into VideoStudioView's assembledPrompt
  useEffect(() => {
    const segs: string[] = [];
    if (videoLabel) {
      const modeLabel =
        motionMode === "dwpose_comfyui"
          ? "DWPose/ComfyUI Pose Transfer"
          : motionMode === "kling_runway_act"
          ? "Kling/Runway Act-One Motion Control"
          : "Prompt-Guided Motion Reference";
      segs.push(
        `Reference Video Motion Lock ("${videoLabel}" | Mode: ${modeLabel} | Strength: ${motionStrength.toFixed(2)})`
      );
    }
    if (importedMotion.trim()) {
      segs.push(`Captured Motion: ${importedMotion.trim()}`);
    }
    if (activeChar) {
      const idParts = [activeChar.ageBuild, activeChar.visualSignature].filter(Boolean).join(", ");
      const lookDesc = activeLook
        ? `Look [${activeLook.label}]: ${activeLook.wardrobe}${activeLook.poseAction ? `, Pose: ${activeLook.poseAction}` : ""}${activeLook.linkedProps ? `, Props: ${activeLook.linkedProps}` : ""}`
        : `Base Wardrobe: ${activeChar.wardrobe || "default"}`;
      segs.push(
        `Character Identity Lock: "${activeChar.name}" (${lockedFaceUrl ? "Locked Base Face Attached" : "Text Identity"}${idParts ? ` — ${idParts}` : ""}). ${lookDesc}`
      );
    }
    if (overridePrompt.trim()) {
      segs.push(`Motion Override Changes: ${overridePrompt.trim()}`);
    }
    onChangeMotionBlock(segs.join(". "));
  }, [
    videoLabel,
    motionMode,
    motionStrength,
    importedMotion,
    activeChar,
    activeLook,
    lockedFaceUrl,
    overridePrompt,
    onChangeMotionBlock,
  ]);

  const handleSelectVideoRef = (id: string) => {
    setSelectedRefId(id);
    if (id) {
      setUploadedVideoUrl("");
      setUploadedVideoName("");
      const found = videoRefs.find((v) => v.id === id) || null;
      const autoText = buildMotionTextFromRef(found);
      if (autoText) {
        setImportedMotion(autoText);
        setToast(
          bn
            ? `"${found?.name}" থেকে মোশন কিউ অটো-ইম্পোর্ট হয়েছে!`
            : `Auto-imported motion cues from "${found?.name}"!`
        );
        setTimeout(() => setToast(""), 2500);
      }
    }
  };

  const handleUploadVideo = (file: File | null) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setUploadedVideoUrl(url);
    setUploadedVideoName(file.name);
    setSelectedRefId("");
  };

  const handleClearVideo = () => {
    setSelectedRefId("");
    setUploadedVideoUrl("");
    setUploadedVideoName("");
  };

  const handleApplyPrompt = () => {
    const combined = [importedMotion.trim(), overridePrompt.trim()].filter(Boolean).join(". ");
    if (!combined) return;
    onApplyToMotionPrompt(combined);
    setToast(bn ? "Motion Prompt-এ যুক্ত হয়েছে!" : "Applied to Motion Prompt!");
    setTimeout(() => setToast(""), 2000);
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-indigo-500/35 bg-indigo-950/15">
      {/* Collapsible Header */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-left hover:bg-indigo-500/10"
      >
        <div className="flex items-center gap-2">
          <Film className="h-4 w-4 text-indigo-400" />
          <span className="text-xs font-extrabold text-indigo-200">
            {bn
              ? "রেফারেন্স ভিডিও মোশন ট্রান্সফার ও ক্যারেক্টার লক"
              : "Reference Video Motion Transfer & Character Lock"}
          </span>
          {videoLabel && (
            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9.5px] font-semibold text-emerald-300">
              {videoLabel.slice(0, 22)}
            </span>
          )}
          {activeChar && (
            <span className="inline-flex items-center gap-1 rounded bg-fuchsia-500/20 px-1.5 py-0.5 text-[9.5px] font-semibold text-fuchsia-200">
              {lockedFaceUrl ? <Lock className="h-2.5 w-2.5 text-emerald-400" /> : <Unlock className="h-2.5 w-2.5" />}
              {activeChar.name}
              {activeLook ? ` · ${activeLook.label}` : ""}
            </span>
          )}
        </div>
        <span className="text-[10.5px] font-semibold text-indigo-300">
          {expanded ? (bn ? "লুকান ▲" : "Hide ▲") : bn ? "দেখুন ▼" : "Expand ▼"}
        </span>
      </button>

      {expanded && (
        <div className="space-y-3 border-t border-indigo-500/25 p-3.5 text-xs">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            {/* Left: Reference Video Selector & Preview */}
            <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-bold uppercase tracking-wide text-indigo-300">
                  {bn ? "১. রেফারেন্স ভিডিও" : "1. Reference Video"}
                </span>
                {videoLabel && (
                  <button
                    type="button"
                    onClick={handleClearVideo}
                    className="inline-flex items-center gap-0.5 text-[10px] text-rose-300 hover:text-rose-200"
                  >
                    <X className="h-3 w-3" /> {bn ? "বাদ দিন" : "Clear"}
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                <select
                  value={selectedRefId}
                  onChange={(e) => handleSelectVideoRef(e.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] text-slate-100"
                >
                  <option value="">
                    {bn ? `09_references/videos থেকে নিন (${videoRefs.length})...` : `Pick from 09_references/videos (${videoRefs.length})...`}
                  </option>
                  {videoRefs.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} {v.analysis?.motionStrings?.length ? `(${v.analysis.motionStrings.length} mot)` : ""}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => uploadRef.current?.click()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-indigo-400/50 bg-indigo-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-100 hover:bg-indigo-500/30"
                >
                  <Upload className="h-3 w-3" />
                  {bn ? "আপলোড" : "Upload"}
                </button>
                <input
                  ref={uploadRef}
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={(e) => {
                    handleUploadVideo(e.target.files?.[0] || null);
                    e.currentTarget.value = "";
                  }}
                />
              </div>

              {previewVideoSrc && (
                <video
                  src={`${previewVideoSrc}#t=0.1`}
                  controls
                  muted
                  playsInline
                  preload="metadata"
                  className="max-h-32 w-full rounded-lg border border-slate-800 bg-black object-contain"
                />
              )}

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label className="block space-y-0.5 text-[10px] text-slate-400">
                  <span>{bn ? "মোশন কন্ট্রোল মোড" : "Motion Control Mode"}</span>
                  <select
                    value={motionMode}
                    onChange={(e) => setMotionMode(e.target.value as MotionControlMode)}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10.5px] text-slate-100"
                  >
                    <option value="prompt_guided">Prompt-Guided Motion</option>
                    <option value="dwpose_comfyui">DWPose / ComfyUI</option>
                    <option value="kling_runway_act">Kling / Runway Act-One</option>
                  </select>
                </label>
                <label className="block space-y-0.5 text-[10px] text-slate-400">
                  <span>
                    {bn ? "Motion Strength:" : "Motion Strength:"}{" "}
                    <strong className="text-indigo-300">{motionStrength.toFixed(2)}</strong>
                  </span>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={motionStrength}
                    onChange={(e) => setMotionStrength(Number(e.target.value))}
                    className="mt-1.5 w-full accent-indigo-400"
                  />
                </label>
              </div>
            </div>

            {/* Right: Character Lock + Auto Motion Import + Override Prompt */}
            <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3 lg:col-span-7">
              {/* Character & Look Lock */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10.5px] font-bold uppercase tracking-wide text-fuchsia-300">
                  {bn ? "২. ক্যারেক্টার ও লুক লক" : "2. Character & Look Lock"}
                </span>
                <select
                  value={selectedCharId}
                  onChange={(e) => {
                    setSelectedCharId(e.target.value);
                    setSelectedLookId("base");
                  }}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-100"
                >
                  <option value="">{bn ? "ক্যারেক্টার বেছে নিন..." : "Select Character..."}</option>
                  {charCards.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name || "Character"}
                    </option>
                  ))}
                </select>
                {activeChar && (
                  <select
                    value={selectedLookId}
                    onChange={(e) => setSelectedLookId(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-100"
                  >
                    <option value="base">{bn ? "Base Identity" : "Base Identity"}</option>
                    {(activeChar.looks || []).map((lk) => (
                      <option key={lk.id} value={lk.id}>
                        {lk.label}
                      </option>
                    ))}
                  </select>
                )}
                {lockedFaceUrl && (
                  <img
                    src={lockedFaceUrl}
                    alt={activeChar?.name || "Locked Face"}
                    className="h-7 w-7 rounded-md border border-emerald-400/60 object-cover"
                    title="Locked Base Face Anchor from ImageGenStudio"
                  />
                )}
              </div>

              {/* Auto Motion Import */}
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="text-[10px] font-semibold text-teal-300">
                    {bn ? "৩. অটো ইম্পোর্ট করা মোশন (Motion Strings)" : "3. Auto-Imported Motion Cues"}
                  </span>
                  {activeVideoRef?.analysis && (
                    <button
                      type="button"
                      onClick={() => setImportedMotion(buildMotionTextFromRef(activeVideoRef))}
                      className="inline-flex items-center gap-1 rounded border border-teal-500/40 bg-teal-500/15 px-2 py-0.5 text-[10px] font-semibold text-teal-200 hover:bg-teal-500/25"
                    >
                      <Wand2 className="h-3 w-3" />
                      {bn ? "রি-ইম্পোর্ট মোশন" : "Re-Import Motion"}
                    </button>
                  )}
                </div>
                <textarea
                  rows={2}
                  value={importedMotion}
                  onChange={(e) => setImportedMotion(e.target.value)}
                  placeholder={
                    bn
                      ? "রেফারেন্স ভিডিও সিলেক্ট করলে তার অ্যানালাইজ করা মোশন ও ক্যামেরা কিউ এখানে অটো চলে আসবে..."
                      : "Pick an analyzed reference video to auto-import motion strings, camera direction, and pacing..."
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[10.5px] text-teal-100"
                />
              </div>

              {/* Motion Override Prompt */}
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="text-[10px] font-semibold text-amber-300">
                    {bn
                      ? "৪. Motion Override Prompt (কী বদলাবেন লিখুন)"
                      : "4. Motion Override Prompt (What to Modify)"}
                  </span>
                  <button
                    type="button"
                    onClick={handleApplyPrompt}
                    disabled={!importedMotion.trim() && !overridePrompt.trim()}
                    className="inline-flex items-center gap-1 rounded bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-indigo-500 disabled:opacity-40"
                  >
                    <Sparkles className="h-3 w-3" />
                    {bn ? "Motion Prompt-এ পাঠান" : "Apply to Motion Prompt"}
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={overridePrompt}
                  onChange={(e) => setOverridePrompt(e.target.value)}
                  placeholder={
                    bn
                      ? "e.g., Keep exact dolly-in & head-turn rhythm; change outfit to bridal red saree, add warm candle rim lighting..."
                      : "e.g., Keep exact dolly-in & head-turn rhythm; change outfit to bridal red saree, add warm candle rim lighting..."
                  }
                  className="w-full rounded-lg border border-amber-500/35 bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-100"
                />
              </div>

              {toast && (
                <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {toast}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
