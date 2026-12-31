import { ApiProviderConfig, AudienceProfile, Currency, Language, StoryScene } from "../../types/studio";
import { ProjectWorkspaceInfo } from "../../utils/tauri";

export interface AudioJob {
  id: string;
  kind: "voice" | "music" | "sfx";
  title: string;
  textOrPrompt: string;
  lang: "en" | "bn" | "hi" | "multi";
  durationSec: number;
  providerId: string;
  providerName: string;
  model: string;
  styleName: string;
  estimatedCostUsd: number;
  status: "queued" | "ready";
  shotNumber?: number;
  sceneNumber?: number;
  trackNumber: number;
  folderPath: string;
  savedFileName: string;
  audioUrl?: string;
}

export interface AudioStudioViewProps {
  scenes: StoryScene[];
  audience?: AudienceProfile;
  providers: ApiProviderConfig[];
  language: Language;
  currency: Currency;
  defaultStoryLanguage?: "en" | "bn" | "hi" | "multi";
  onLogSpend: (providerId: string, description: string, units: number) => void;
  activeProjectPath?: string | null;
}

export const AUDIO_STYLES_BY_KIND: Record<"voice" | "music" | "sfx", string[]> = {
  voice: [
    "Natural Film Dialogue",
    "Warm Emotional Narrator",
    "Dramatic Cinema Trailer",
    "Whispered Suspense",
    "Calm Documentary Voiceover",
    "Authoritative Historical",
    "Gentle Intimate Monologue",
    "Expressive Character Acting",
  ],
  music: [
    "Cinematic Orchestral Underscore",
    "Emotional Piano & Strings",
    "Dark Suspense Synth Drone",
    "Indian Classical Flute & Tabla",
    "Epic Percussion Climax",
    "Minimal Ambient Atmosphere",
    "Hopeful Acoustic Guitar",
    "Retro 80s Analog Synth",
  ],
  sfx: [
    "Realistic Ambient Room Tone",
    "Monsoon Rain & Distant Thunder",
    "City Street & Vintage Tram",
    "Footsteps & Cloth Foley",
    "Cinematic Whoosh & Hit Impact",
    "Mysterious Wind & Creaks",
    "Soft Door & Object Interaction",
    "Heart-Pounding Riser Tension",
  ],
};

export const pad2 = (n: number) => String(Math.max(0, n)).padStart(2, "0");

