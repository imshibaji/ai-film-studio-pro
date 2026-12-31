import React from "react";
import { BookOpen, Clapperboard, Film, LayoutGrid, Megaphone, Smartphone, Square, Tv, Video } from "lucide-react";
import { ApiProviderConfig, AudienceProfile, Language, ProductionFormat, ShotDivision, StudioTab } from "../../types/studio";

export interface AudienceFlowViewProps {
  profile: AudienceProfile;
  providers?: ApiProviderConfig[];
  shotDivisions?: ShotDivision[];
  onChangeShotDivisions?: (shots: ShotDivision[]) => void;
  onRemapSceneShots?: (mapOldToNew: Record<number, number | null>) => void;
  onChange: (updated: AudienceProfile) => void;
  onNavigate: (tab: StudioTab) => void;
  onGenerateStoryIdea?: () => void;
  activeProjectPath?: string;
  language: Language;
}

export const FORMAT_OPTIONS: {
  id: ProductionFormat;
  label: string;
  ratio: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "youtube_16_9",
    label: "YouTube Film / Ad",
    ratio: "16:9",
    hint: "Widescreen cinema, explainer & brand film",
    icon: Tv,
  },
  {
    id: "reels_9_16",
    label: "Reels / Shorts / TikTok",
    ratio: "9:16",
    hint: "Vertical mobile hooks & fast-paced ads",
    icon: Smartphone,
  },
  {
    id: "square_ad_1_1",
    label: "Square Social Ad",
    ratio: "1:1",
    hint: "Instagram, LinkedIn & Facebook feed posts",
    icon: Square,
  },
  {
    id: "feed_ad_4_5",
    label: "Portrait Feed Ad",
    ratio: "4:5",
    hint: "High-retention mobile feed creatives",
    icon: LayoutGrid,
  },
  {
    id: "comic_book",
    label: "Comic / Cartoon Book",
    ratio: "A4 PDF",
    hint: "Multi-panel illustrated pages with bubbles",
    icon: BookOpen,
  },
];

export const PIPELINE_STEPS: {
  step: number;
  title: string;
  desc: string;
  targetTab: StudioTab;
  actionLabel: string;
}[] = [
  {
    step: 1,
    title: "1. Audience & Brief",
    desc: "Lock audience segment, core pain point, campaign goal, CTA, and output format.",
    targetTab: "audience",
    actionLabel: "Active Step",
  },
  {
    step: 2,
    title: "2. Story & Dialogue",
    desc: "Draft multi-scene script and dialogue flow using LM Studio, Ollama, OpenRouter, or Gemini.",
    targetTab: "story",
    actionLabel: "Open Story Studio",
  },
  {
    step: 3,
    title: "3. Visuals, Ads & Cartoons",
    desc: "Generate ad banners, video prompts, cartoon shots, and print-ready comic panels.",
    targetTab: "ad",
    actionLabel: "Open Ad Studio",
  },
  {
    step: 4,
    title: "4. NLE Edit & FFmpeg Render",
    desc: "Arrange V2/V1/A1/A2/A3/T1 tracks and execute assemble_film.sh natively via Tauri v2.",
    targetTab: "editor",
    actionLabel: "Open Video Editor",
  },
];



export function fmtTc(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function getRecommendedSceneCount(totalDurationSec: number): number {
  const total = Math.max(15, totalDurationSec || 60);
  if (total <= 20) return 1;
  if (total <= 35) return 2; // 30s -> 1-2 scenes (default 2)
  if (total <= 70) return 3; // 60s -> 2-3 scenes (default 3)
  if (total <= 110) return 4; // 90s -> 3-5 scenes (default 4)
  if (total <= 150) return 5;
  if (total <= 210) return 6;
  return Math.min(60, Math.max(6, Math.round(total / 42)));
}

export function buildShotDivisions(
  totalDurationSec: number,
  plotFlow: string,
  title: string,
  env: string,
  overrideSceneCount?: number
): ShotDivision[] {
  const total = Math.max(15, totalDurationSec || 60);
  const sceneCount =
    overrideSceneCount && overrideSceneCount >= 1
      ? Math.min(16, Math.round(overrideSceneCount))
      : getRecommendedSceneCount(total);
  const baseDur = Math.floor(total / sceneCount);
  const remainder = total - baseDur * sceneCount;

  const shotMixPlans = [
    "Wide Establishing → Slow Pan → Character Close-Up",
    "Medium Two-Shot → Over-the-Shoulder → Face Reaction",
    "Tracking Follow → Detail Insert → Tight Close-Up",
    "Low-Angle Reveal → Reaction Pan → Wide Resolution",
  ];

  const beats = plotFlow
    .split(/->|→|\n/)
    .map((x) => x.trim())
    .filter(Boolean);

  const acts = ["Opening & World", "Conflict / Discovery", "Climax", "Resolution"];
  const divisions: ShotDivision[] = [];
  let cursor = 0;

  for (let i = 0; i < sceneCount; i++) {
    const dur = baseDur + (i < remainder ? 1 : 0);
    const start = cursor;
    cursor += dur;
    const pct = sceneCount === 1 ? 0 : i / (sceneCount - 1);
    const act =
      sceneCount === 1
        ? "Complete Short Scene"
        : i === 0
        ? acts[0]
        : i === sceneCount - 1
        ? acts[3]
        : pct < 0.65
        ? acts[1]
        : acts[2];
    const beatText =
      beats.length > 0
        ? beats[Math.min(beats.length - 1, Math.floor((i / sceneCount) * beats.length))]
        : `${title || "Story"} — ${act} unfolding in ${env || "primary location"}`;
    const recommendedShots = Math.max(2, Math.min(8, Math.round(dur / 4.5)));
    divisions.push({
      shotNumber: i + 1,
      act,
      timecode: `${fmtTc(start)}–${fmtTc(cursor)}`,
      durationSec: dur,
      suggestedScenes: recommendedShots, // represents recommended camera Shots per Scene
      camera: shotMixPlans[i % shotMixPlans.length],
      beat: beatText,
    });
  }
  return divisions;
}

export function buildBasicStoryline(profile: AudienceProfile, bn: boolean): string {
  const title = profile.productName || (bn ? "নতুন শর্ট ফিল্ম" : "Untitled Short Film");
  const chars = profile.charactersSummary || (bn ? "প্রধান চরিত্রসমূহ" : "Lead characters");
  const setting = profile.environment || (bn ? "সিনেমাটিক লোকেশন" : "Cinematic location");
  const overview = profile.storyOverview || "";
  const plot = profile.plotFlow || "";
  if (bn) {
    return [
      `শিরোনাম: "${title}" (${profile.filmGenre || "Drama"}, ${profile.durationSec || 60}s)।`,
      `পটভূমি ও চরিত্র: ${setting}-এর পরিবেশে ${chars}।`,
      overview ? `মূল গল্প: ${overview}` : "",
      plot ? `গল্পের ধারা: ${plot}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }
  return [
    `Title: "${title}" (${profile.filmGenre || "Drama"}, ${profile.durationSec || 60}s).`,
    `Setting & Cast: ${chars} in ${setting}.`,
    overview ? `Core Story: ${overview}` : "",
    plot ? `Story Arc: ${plot}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}


export type CameraMixCategory = "opening" | "dialogue" | "action" | "ending";

export const CAMERA_MIX_GROUPS: { id: CameraMixCategory; labelEn: string; labelBn: string }[] = [
  { id: "opening", labelEn: "Opening, World & Exterior", labelBn: "শুরু, শহর ও বিল্ডিং শট" },
  { id: "dialogue", labelEn: "Dialogue & Drama", labelBn: "কথোপকথন ও আবেগঘন দৃশ্য" },
  { id: "action", labelEn: "Action, Chase & Thriller", labelBn: "অ্যাকশন, ধাওয়া ও থ্রিলার" },
  { id: "ending", labelEn: "Intimate, Calm & Ending", labelBn: "শান্ত, রোমান্টিক ও সমাপ্তি" },
];

export const CAMERA_MIX_PRESETS: { value: string; bn: string; category: CameraMixCategory }[] = [
  { value: "Aerial Drone Flyover → City Skyline Reveal → Building Facade Tilt-Up", bn: "শহর ও বিল্ডিং দিয়ে শুরু", category: "opening" },
  { value: "Wide Establishing → Slow Pan → Character Close-Up", bn: "পুরো পরিবেশ থেকে চরিত্রে ফোকাস", category: "opening" },
  { value: "Exterior-to-Interior Push-In → Medium Action → Face Reaction", bn: "বাইরে থেকে ঘরে ঢোকা", category: "opening" },
  { value: "Window-to-Exterior Pull-Back → Bird's-Eye Top-Down → Slow Fade", bn: "ঘর থেকে বাইরে পুরো শহর", category: "opening" },

  { value: "Medium Two-Shot → Over-the-Shoulder → Face Reaction", bn: "দুজন চরিত্রের কথোপকথন", category: "dialogue" },
  { value: "Slow Dolly Push-In → Extreme Close-Up → Detail Insert", bn: "গভীর আবেগ ও টানটান মুহূর্ত", category: "dialogue" },
  { value: "Rack Focus → Over-the-Shoulder → Slow Pull-Back", bn: "ফোকাস বদলিয়ে নাটকীয় সংলাপ", category: "dialogue" },
  { value: "Low-Angle Reveal → Reaction Pan → Wide Resolution", bn: "রহস্য প্রকাশ ও বড় দৃশ্য", category: "dialogue" },

  { value: "Tracking Follow → Detail Insert → Tight Close-Up", bn: "গতিশীল ফলো ও সূক্ষ্ম অ্যাকশন", category: "action" },
  { value: "Car Chase Low-Angle Track → Action Whip Pan → Crash Zoom", bn: "গাড়ি ধাওয়া ও দ্রুত অ্যাকশন", category: "action" },
  { value: "Handheld Chaos → Dutch Angle → Hero Slow-Motion Walk", bn: "লড়াই ও উত্তেজনাপূর্ণ মুহূর্ত", category: "action" },
  { value: "Crane Sweep Descent → Steadicam Long Follow → 360° Dynamic Orbit", bn: "বড় হলিউড অ্যাকশন সিকোয়েন্স", category: "action" },

  { value: "Soft Wide Frame → Handheld Intimate → Close-Up Reaction", bn: "ঘরোয়া ও আবেগঘন দৃশ্য", category: "ending" },
  { value: "Slow Pan Left to Right → Medium Two-Shot → Warm Close-Up", bn: "শান্ত ও রোমান্টিক প্রবাহ", category: "ending" },
  { value: "Silhouette Backlit Wide → Slow Dolly Pull-Back → Aerial Rise", bn: "নাটকীয় শেষ দৃশ্য", category: "ending" },
  { value: "Detail Insert → Slow Dolly Push-In → High-Angle Wide Exit", bn: "প্রপস থেকে বিদায়ী দৃশ্য", category: "ending" },
];

