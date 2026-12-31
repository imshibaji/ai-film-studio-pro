import { Film } from "lucide-react";
import { AdAsset, Language, StoryScene, TimelineClip, TrackId } from "../../types/studio";

export interface AppliedClipEffect {
  id: string;
  presetId: string;
  category: "transition" | "vfx" | "audio";
  name: string;
  intensity: number; // 0..100
  durationSec: number; // 0.2..2.0
}

export const EFFECT_LIBRARY_PRESETS: {
  id: string;
  category: "transition" | "vfx" | "audio";
  name: string;
  color: string;
}[] = [
  { id: "fx-dissolve", category: "transition", name: "Cross Dissolve", color: "text-amber-300 border-amber-500/40 bg-amber-500/10" },
  { id: "fx-fadeblack", category: "transition", name: "Fade to Black", color: "text-amber-300 border-amber-500/40 bg-amber-500/10" },
  { id: "fx-fadewhite", category: "transition", name: "Dip to White", color: "text-amber-300 border-amber-500/40 bg-amber-500/10" },
  { id: "fx-slideleft", category: "transition", name: "Slide Left", color: "text-amber-300 border-amber-500/40 bg-amber-500/10" },
  { id: "fx-zoomin", category: "transition", name: "Zoom Cut", color: "text-amber-300 border-amber-500/40 bg-amber-500/10" },
  { id: "fx-teal-orange", category: "vfx", name: "Teal & Orange", color: "text-teal-300 border-teal-500/40 bg-teal-500/10" },
  { id: "fx-film-grain", category: "vfx", name: "35mm Film Grain", color: "text-teal-300 border-teal-500/40 bg-teal-500/10" },
  { id: "fx-noir", category: "vfx", name: "Noir B&W", color: "text-teal-300 border-teal-500/40 bg-teal-500/10" },
  { id: "fx-contrast", category: "vfx", name: "High Contrast", color: "text-teal-300 border-teal-500/40 bg-teal-500/10" },
  { id: "fx-vignette", category: "vfx", name: "Soft Vignette", color: "text-teal-300 border-teal-500/40 bg-teal-500/10" },
  { id: "fx-lufs", category: "audio", name: "Normalize -14 LUFS", color: "text-emerald-300 border-emerald-500/40 bg-emerald-500/10" },
  { id: "fx-denoise", category: "audio", name: "Voice Denoise", color: "text-emerald-300 border-emerald-500/40 bg-emerald-500/10" },
  { id: "fx-duck", category: "audio", name: "Auto-Ducking", color: "text-emerald-300 border-emerald-500/40 bg-emerald-500/10" },
  { id: "fx-fade-io", category: "audio", name: "Audio Fade In/Out", color: "text-emerald-300 border-emerald-500/40 bg-emerald-500/10" },
  { id: "fx-warm-eq", category: "audio", name: "Warm Voice EQ", color: "text-emerald-300 border-emerald-500/40 bg-emerald-500/10" },
];

export interface VideoEditorViewProps {
  clips: TimelineClip[];
  onChangeClips: (clips: TimelineClip[]) => void;
  adAssets: AdAsset[];
  projectName: string;
  language: Language;
  scenes?: StoryScene[];
  activeProjectPath?: string | null;
}

export const TRACK_META: {
  id: TrackId;
  label: string;
  desc: string;
  badgeClass: string;
  colorClass: string;
}[] = [
  {
    id: "V2",
    label: "V2",
    desc: "Overlay / B-Roll",
    badgeClass: "bg-cyan-500/20 text-cyan-300",
    colorClass: "bg-cyan-600/85 border-cyan-400",
  },
  {
    id: "V1",
    label: "V1",
    desc: "Main Video",
    badgeClass: "bg-teal-500/20 text-teal-300",
    colorClass: "bg-teal-600/85 border-teal-400",
  },
  {
    id: "A1",
    label: "A1",
    desc: "Voiceover",
    badgeClass: "bg-emerald-500/20 text-emerald-300",
    colorClass: "bg-emerald-600/85 border-emerald-400",
  },
  {
    id: "A2",
    label: "A2",
    desc: "SFX",
    badgeClass: "bg-amber-500/20 text-amber-300",
    colorClass: "bg-amber-600/85 border-amber-400",
  },
  {
    id: "A3",
    label: "A3",
    desc: "Music Bed",
    badgeClass: "bg-indigo-500/20 text-indigo-300",
    colorClass: "bg-indigo-600/85 border-indigo-400",
  },
  {
    id: "T1",
    label: "T1",
    desc: "Titles / Subs",
    badgeClass: "bg-pink-500/20 text-pink-300",
    colorClass: "bg-pink-600/85 border-pink-400",
  },
];

export function getTrackMeta(trackId: TrackId) {
  return TRACK_META.find((tm) => tm.id === trackId) || TRACK_META[1];
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function probeMediaDuration(url: string, kind: "video" | "audio"): Promise<number> {
  return new Promise((resolve) => {
    const el = document.createElement(kind);
    el.preload = "metadata";
    const done = (dur: number) => {
      el.removeAttribute("src");
      el.load();
      resolve(Number.isFinite(dur) && dur > 0 ? Number(dur.toFixed(1)) : 5);
    };
    el.onloadedmetadata = () => done(el.duration);
    el.onerror = () => done(5);
    el.src = url;
  });
}

