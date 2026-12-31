import { AudienceProfile, CartoonScene, ComicPanel, StoryScene, TimelineClip } from "../types/studio";

export const DEFAULT_AUDIENCE: AudienceProfile = {
  brandName: "Studio Nova",
  productName: "Launch Film & Social Ad Pack",
  targetAudience: "Startup founders, creators & SMB owners",
  ageGroup: "25-34",
  region: "India (Kolkata), US, UK, UAE",
  campaignGoal:
    "Deliver a crisp 30-second bilingual promo film and comic explainer using local-first AI tools.",
  tone: "Cinematic & Bold",
  ctaText: "Book a Free Demo",
  format: "youtube_16_9",
  durationSec: 30,
  completedSteps: [1],
};

export const DEFAULT_SCENES: StoryScene[] = [
  {
    id: "sc-1",
    sceneNumber: 1,
    title: "The Hook — Late Night Editing Bottleneck",
    location: "Dimly lit creator desk, teal monitor glow",
    visualPrompt:
      "Close-up of exhausted editor facing slow render bar, shallow depth of field, cinematic teal/amber contrast",
    cameraMove: "Slow Dolly In",
    durationSec: 6,
    dialogues: [
      {
        id: "dl-1",
        speaker: "Narrator",
        emotion: "Empathetic",
        text: "Still spending all night stitching scripts, ads, and timelines by hand?",
      },
    ],
  },
  {
    id: "sc-2",
    sceneNumber: 2,
    title: "The Reveal — AI Film Studio Pro",
    location: "Bright futuristic studio workspace",
    visualPrompt:
      "Sleek desktop dashboard glowing softly, multi-track timeline snapping smoothly into place, ultra sharp",
    cameraMove: "Orbit Pan Right",
    durationSec: 8,
    dialogues: [
      {
        id: "dl-2",
        speaker: "Narrator",
        emotion: "Energetic",
        text: "Write with local LLMs, design ads, print comics, and render with native FFmpeg—all in one studio.",
      },
    ],
  },
];

export const DEFAULT_CARTOON_SCENES: CartoonScene[] = [
  {
    id: "cs-1",
    title: "Mascot Intro Wave",
    style: "2D Cel-Shaded Anime",
    durationSec: 5,
    voiceActor: "XTTS-v2 (Friendly Bilingual)",
    dialogue: "Hey creators! Ready to turn one idea into a film and comic?",
    motionPrompt: "Vibrant mascot waves energetically at camera with floating teal UI holograms",
  },
];

export const DEFAULT_COMIC_PANELS: ComicPanel[] = [
  {
    id: "cp-1",
    panelNumber: 1,
    title: "The Big Idea",
    scenePrompt: "Young indie filmmaker sketching storyboard at night desk with glowing teal lamp",
    characterAction: "Holding stylus with sudden spark of inspiration",
    bgGradient: "from-slate-800 via-teal-950 to-slate-900",
    bubbles: [
      {
        id: "bb-1",
        text: "What if one app handled script, ads, comics & FFmpeg?",
        style: "thought",
        x: 8,
        y: 12,
      },
    ],
  },
  {
    id: "cp-2",
    panelNumber: 2,
    title: "Local First Power",
    scenePrompt: "Desktop screen launching AI Film Studio Pro with LM Studio and Ollama active",
    characterAction: "Clicking Generate with a confident grin",
    bgGradient: "from-indigo-950 via-slate-900 to-cyan-950",
    bubbles: [
      {
        id: "bb-2",
        text: "ZERO API FEES ON LOCAL GPU!",
        style: "shout",
        x: 12,
        y: 16,
      },
    ],
  },
];

export const DEFAULT_TIMELINE_CLIPS: TimelineClip[] = [];
