import React, { useState } from "react";
import { CheckCircle2, ClipboardCopy, Film, Image as ImageIcon, LayoutGrid, Music, Send } from "lucide-react";
import { Language, StudioTab } from "../../types/studio";
import { ReferenceAnalysis } from "../../types/references";

interface ReferenceStudioBriefsTabProps {
  language: Language;
  analysis: ReferenceAnalysis;
  copiedKey: string | null;
  onCopy: (key: string, text: string) => void;
  onNavigateStudio: (tab: StudioTab) => void;
}

type StudioSubTab = "all" | "image" | "audio" | "video";

export const ReferenceStudioBriefsTab: React.FC<ReferenceStudioBriefsTabProps> = ({
  language,
  analysis,
  copiedKey,
  onCopy,
  onNavigateStudio,
}) => {
  const bn = language === "bn";
  const [subTab, setSubTab] = useState<StudioSubTab>("all");
  const b = analysis.studioBriefs;

  const imgPrompt = b?.imageGen?.prompt || analysis.englishPromptTokens || "";
  const imgNeg = b?.imageGen?.negativePrompt || "blurry, watermark, distorted hands, extra limbs, low resolution";
  const imgStyle = b?.imageGen?.stylePreset || analysis.visualStyle || "";
  const imgLight = b?.imageGen?.lighting || analysis.lightingSpec || "";
  const imgCam = b?.imageGen?.camera || analysis.cameraMoves?.[0] || "";

  const audVoice = b?.audioGen?.voiceProfile || analysis.audioCharacteristics || "";
  const audBgm = b?.audioGen?.bgmMood || analysis.moodTone || "";
  const audSfx = b?.audioGen?.sfxAmbience || "";
  const audTempo = b?.audioGen?.tempoPace || analysis.pacingNotes || "";

  const vidMotion = b?.videoGen?.motionPrompt || (analysis.motionStrings || []).join("; ") || "";
  const vidCam = b?.videoGen?.cameraDirection || (analysis.cameraMoves || []).join(", ") || "";
  const vidPace = b?.videoGen?.shotPacing || analysis.pacingNotes || "";
  const vidTrans = b?.videoGen?.transitionStyle || "";

  const showImg = subTab === "all" || subTab === "image";
  const showAud = subTab === "all" || subTab === "audio";
  const showVid = subTab === "all" || subTab === "video";

  return (
    <div className="space-y-2.5">
      {/* Compact Sub-Tabs: All 3 Side-by-Side | Image | Audio | Video */}
      <div className="flex flex-wrap items-center gap-1">
        {(
          [
            { id: "all", label: bn ? "একসাথে ৩টি" : "All 3 Side-by-Side", Icon: LayoutGrid },
            { id: "image", label: bn ? "ইমেজ" : "Image", Icon: ImageIcon },
            { id: "audio", label: bn ? "অডিও" : "Audio", Icon: Music },
            { id: "video", label: bn ? "ভিডিও" : "Video", Icon: Film },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold transition ${
              subTab === id
                ? "border-teal-400/70 bg-teal-500/20 text-teal-200"
                : "border-slate-700 bg-slate-950/60 text-slate-400 hover:text-slate-200"
            }`}
          >
            <Icon className="h-3 w-3" />
            {label}
          </button>
        ))}
      </div>

      <div className={`grid grid-cols-1 gap-2.5 ${subTab === "all" ? "lg:grid-cols-3" : ""}`}>
        {showImg && (
          <div className="flex flex-col justify-between gap-2 rounded-xl border border-teal-500/30 bg-slate-950/70 p-2.5">
            <div className="space-y-1.5 text-[10.5px]">
              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1.5 text-[11.5px] font-bold text-teal-300">
                  <ImageIcon className="h-3.5 w-3.5" />
                  {bn ? "ইমেজ জেনারেশন" : "Image Generation"}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onCopy("brief_img", `${imgPrompt}\nStyle: ${imgStyle}\nLighting: ${imgLight}\nCamera: ${imgCam}\nNegative: ${imgNeg}`)
                  }
                  className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[9.5px] text-slate-200 hover:border-teal-500/50"
                >
                  {copiedKey === "brief_img" ? <CheckCircle2 className="h-3 w-3 text-emerald-400" /> : <ClipboardCopy className="h-3 w-3" />}
                  Copy
                </button>
              </div>
              <p className="max-h-20 overflow-y-auto rounded border border-slate-800 bg-slate-900/70 p-1.5 font-mono text-[9.5px] leading-relaxed text-teal-100">
                {imgPrompt || "—"}
              </p>
              <div className="grid grid-cols-1 gap-0.5 text-[10px] text-slate-300">
                <div className="truncate"><strong className="text-slate-400">Style:</strong> {imgStyle || "—"}</div>
                <div className="truncate"><strong className="text-slate-400">Light:</strong> {imgLight || "—"}</div>
                <div className="truncate"><strong className="text-slate-400">Cam:</strong> {imgCam || "—"}</div>
                <div className="truncate"><strong className="text-rose-300">Neg:</strong> {imgNeg}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateStudio("ad")}
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1 text-[10.5px] font-bold text-white hover:bg-teal-500"
            >
              <Send className="h-3 w-3" />
              {bn ? "Image Gen-এ পাঠান" : "Send to Image Gen"}
            </button>
          </div>
        )}

        {showAud && (
          <div className="flex flex-col justify-between gap-2 rounded-xl border border-amber-500/30 bg-slate-950/70 p-2.5">
            <div className="space-y-1.5 text-[10.5px]">
              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1.5 text-[11.5px] font-bold text-amber-300">
                  <Music className="h-3.5 w-3.5" />
                  {bn ? "অডিও জেনারেশন" : "Audio Generation"}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onCopy("brief_aud", `Voice: ${audVoice}\nBGM Mood: ${audBgm}\nSFX / Ambience: ${audSfx}\nTempo / Pace: ${audTempo}`)
                  }
                  className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[9.5px] text-slate-200 hover:border-amber-500/50"
                >
                  {copiedKey === "brief_aud" ? <CheckCircle2 className="h-3 w-3 text-emerald-400" /> : <ClipboardCopy className="h-3 w-3" />}
                  Copy
                </button>
              </div>
              <div className="space-y-1 text-[10px] leading-snug text-slate-200">
                <div><strong className="text-amber-200">Voice:</strong> {audVoice || "—"}</div>
                <div><strong className="text-amber-200">BGM:</strong> {audBgm || "—"}</div>
                <div><strong className="text-amber-200">SFX:</strong> {audSfx || "—"}</div>
                <div><strong className="text-amber-200">Tempo:</strong> {audTempo || "—"}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateStudio("audio")}
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[10.5px] font-bold text-white hover:bg-amber-500"
            >
              <Send className="h-3 w-3" />
              {bn ? "Audio Studio-তে পাঠান" : "Send to Audio Studio"}
            </button>
          </div>
        )}

        {showVid && (
          <div className="flex flex-col justify-between gap-2 rounded-xl border border-indigo-500/30 bg-slate-950/70 p-2.5">
            <div className="space-y-1.5 text-[10.5px]">
              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1.5 text-[11.5px] font-bold text-indigo-300">
                  <Film className="h-3.5 w-3.5" />
                  {bn ? "ভিডিও জেনারেশন" : "Video Generation"}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onCopy("brief_vid", `Motion Prompt: ${vidMotion}\nCamera Direction: ${vidCam}\nShot Pacing: ${vidPace}\nTransitions: ${vidTrans}`)
                  }
                  className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[9.5px] text-slate-200 hover:border-indigo-500/50"
                >
                  {copiedKey === "brief_vid" ? <CheckCircle2 className="h-3 w-3 text-emerald-400" /> : <ClipboardCopy className="h-3 w-3" />}
                  Copy
                </button>
              </div>
              <p className="max-h-20 overflow-y-auto rounded border border-slate-800 bg-slate-900/70 p-1.5 font-mono text-[9.5px] leading-relaxed text-indigo-100">
                {vidMotion || "—"}
              </p>
              <div className="grid grid-cols-1 gap-0.5 text-[10px] text-slate-300">
                <div className="truncate"><strong className="text-indigo-200">Cam:</strong> {vidCam || "—"}</div>
                <div className="truncate"><strong className="text-indigo-200">Pace:</strong> {vidPace || "—"}</div>
                <div className="truncate"><strong className="text-indigo-200">Trans:</strong> {vidTrans || "—"}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateStudio("video")}
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[10.5px] font-bold text-white hover:bg-indigo-500"
            >
              <Send className="h-3 w-3" />
              {bn ? "Video Gen-এ পাঠান" : "Send to Video Gen"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
