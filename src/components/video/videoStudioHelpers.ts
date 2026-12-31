import { AdAsset, ApiProviderConfig, AspectRatio, AudienceProfile, Currency, Language, StoryScene } from "../../types/studio";

export interface VideoShotJob {
  id: string;
  shotNumber: number;
  sceneNumber: number;
  clipNumber: number;
  sceneLabel: string;
  folderPath: string;
  savedFileName: string;
  prompt: string;
  motionPrompt: string;
  presetId: string;
  presetLabel: string;
  aspectRatio: string;
  resolution: string;
  durationSec: number;
  providerId: string;
  providerName: string;
  model: string;
  estimatedCostUsd: number;
  status: "queued" | "prompt_saved" | "video_attached";
  startFrameUrl?: string;
  startFrameLabel?: string;
  endFrameUrl?: string;
  endFrameLabel?: string;
  chainedFromClipId?: string;
  videoUrl?: string;
  videoFileName?: string;
  externalNote?: string;
  linkedAudioId?: string;
  linkedAudioLabel?: string;
  linkedAudioUrl?: string;
  linkedAudioPath?: string;
  linkedAudioDurationSec?: number;
  lipSyncEnabled?: boolean;
  lipSyncEngine?: LipSyncEngine;
  createdAt: string;
}

export type LipSyncEngine =
  | "none"
  | "kling_lipsync"
  | "sync_labs"
  | "runway_act_one"
  | "heygen"
  | "hedra"
  | "wav2lip_local"
  | "liveportrait_local";

export interface SavedAudioTrackMeta {
  id: string;
  kind: "voice" | "music" | "sfx";
  title: string;
  lang: string;
  durationSec: number;
  shotNumber?: number;
  sceneNumber?: number;
  folderPath: string;
  savedFileName: string;
  audioUrl?: string;
}

export const LIP_SYNC_ENGINES: { id: LipSyncEngine; label: string; kind: "API" | "Local" | "Off" }[] = [
  { id: "wav2lip_local", label: "Wav2Lip (Local FREE)", kind: "Local" },
  { id: "liveportrait_local", label: "LivePortrait (Local FREE)", kind: "Local" },
  { id: "none", label: "None (Voiceover / Ambient Only)", kind: "Off" },
  { id: "kling_lipsync", label: "Kling Lip-Sync (API)", kind: "API" },
  { id: "sync_labs", label: "Sync Labs lipsync-2 (API)", kind: "API" },
  { id: "runway_act_one", label: "Runway Act-One (API)", kind: "API" },
  { id: "heygen", label: "HeyGen Avatar Sync (API)", kind: "API" },
  { id: "hedra", label: "Hedra Character-3 (API)", kind: "API" },
];

export const AUDIO_STORAGE_KEY = "ai_film_studio_audio_jobs_v1";

export interface VideoStudioViewProps {
  scenes: StoryScene[];
  audience?: AudienceProfile;
  keyframeAssets?: AdAsset[];
  providers: ApiProviderConfig[];
  language: Language;
  currency: Currency;
  onLogSpend: (providerId: string, description: string, units: number) => void;
  activeProjectPath?: string | null;
}

export const STORAGE_KEY = "ai_film_studio_video_clips_v1";

export const pad2 = (n: number) => String(Math.max(1, n)).padStart(2, "0");

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 24) || "video";

