import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Plus,
  Trash2,
  Sparkles,
  Loader2,
  AlertCircle,
  MessageSquare,
  Download,
  RefreshCw,
  Cpu,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Code2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import {
  ApiProviderConfig,
  AudienceProfile,
  Currency,
  Language,
  ShotDivision,
  StoryScene,
} from "../types/studio";
import { t } from "../utils/i18n";
import { confirmOverwrite } from "../utils/contentGuard";
import { buildDetailedStoryboardMarkdown, computeSceneShotLabels, getBibleMatchesForShot, resolveEffectiveCharacter,
  extractCharacterLookClause,
  estimateShotDurationSec,
  formatMmSs,
  recomputeShotDivisionsTiming, sortScenesByParentGroup } from "../utils/storyboard";
import { renderMarkdownToHtml } from "../utils/markdownPreview";
import { isTauriRuntime, writeTextFile } from "../utils/tauri";
import { fetchAvailableModels, generateWithLlm, loadAndActivateModel, LlmModelOption } from "../utils/llm";
import { formatRateLabel } from "../utils/currency";
import { sortProvidersFreeFirst } from "../utils/storage";
import {
  EXTERIOR_LOCATION_PRESETS,
  buildWorldEnvironmentDirective,
} from "../utils/promptGuidelines";

type CameraMoveCategory = "exterior" | "action" | "drama";

interface CameraMovePreset {
  value: string;
  bn: string;
  category: CameraMoveCategory;
}

const CAMERA_MOVE_GROUPS: { id: CameraMoveCategory; labelEn: string; labelBn: string }[] = [
  {
    id: "exterior",
    labelEn: "Exterior, World & City (Hollywood Wide)",
    labelBn: "আউটার শট, বিল্ডিং, অফিস ও শহর (হলিউড)",
  },
  {
    id: "action",
    labelEn: "Action, Chase & Dynamic Moves",
    labelBn: "অ্যাকশন, ধাওয়া ও গতিশীল মুভ",
  },
  {
    id: "drama",
    labelEn: "Drama, Interior & Character Framing",
    labelBn: "ড্রামা, ইনডোর ও চরিত্র ফ্রেমিং",
  },
];

const CAMERA_MOVE_PRESETS: CameraMovePreset[] = [
  // Exterior, World, Building, Office & City
  { value: "Extreme Wide Establishing Shot", bn: "দূর থেকে পুরো শহর, প্রকৃতি বা বিশাল দৃশ্য", category: "exterior" },
  { value: "Aerial Drone Flyover", bn: "ড্রোন থেকে আকাশে উড়ে শহর/এলাকা দেখানো", category: "exterior" },
  { value: "Bird's-Eye Top-Down Shot", bn: "সোজা ওপর থেকে রাস্তা, ভবন বা অ্যাকশন", category: "exterior" },
  { value: "Building Facade Tilt-Up", bn: "বিল্ডিংয়ের নিচ থেকে ওপরের তলা/আকাশে প্যান", category: "exterior" },
  { value: "City Skyline Reveal", bn: "দূর থেকে পুরো শহরের স্কাইলাইন প্রকাশ", category: "exterior" },
  { value: "Crane Sweep Descent", bn: "উঁচু থেকে ধীরে নিচে নেমে অ্যাকশনে ঢোকা", category: "exterior" },
  { value: "Helicopter Orbit Wide", bn: "বিশাল এলাকা বা বিল্ডিংয়ের চারপাশে হেলিকপ্টার শট", category: "exterior" },
  { value: "Window-to-Exterior Pull-Back", bn: "ঘরের/অফিসের ভেতর থেকে জানালার বাইরে পুরো বিশ্ব", category: "exterior" },
  { value: "Exterior-to-Interior Push-In", bn: "বাইরে বিল্ডিং/রাস্তা থেকে সরাসরি ভেতরে ঢোকা", category: "exterior" },
  { value: "Street-Level Tracking Wide", bn: "রাস্তায় হাঁটা, গাড়ি বা ভিড়ের বড় শট", category: "exterior" },

  // Action, Chase & Dynamic Moves
  { value: "Action Whip Pan", bn: "দ্রুত এক অ্যাকশন থেকে অন্য অ্যাকশনে ঝাঁকানো প্যান", category: "action" },
  { value: "Car Chase Low-Angle Track", bn: "গাড়ি/বাইকের পিছু ধাওয়ার নিচু গতিশীল শট", category: "action" },
  { value: "Steadicam Long Follow", bn: "অ্যাকশনের মাঝে মসৃণ লম্বা ট্র্যাকিং শট", category: "action" },
  { value: "Crash Zoom (Action Punch)", bn: "হঠাৎ দ্রুত জুম ইন করে ধাক্কা বা উত্তেজনা", category: "action" },
  { value: "Handheld Chaos / Combat", bn: "লড়াই, দৌড় বা উত্তেজনার বাস্তবসম্মত কাঁপা শট", category: "action" },
  { value: "Dutch Angle (Tension)", bn: "ক্যামেরা কাত করে বিপদ বা অস্থিরতা দেখানো", category: "action" },
  { value: "Hero Slow-Motion Walk", bn: "ধীর গতিতে নাটকীয় নায়কোচিত প্রবেশ", category: "action" },
  { value: "360° Dynamic Orbit", bn: "অ্যাকশন বা ড্রামার চারপাশে পূর্ণ বৃত্তাকার ঘোরা", category: "action" },

  // Drama, Interior & Character Framing
  { value: "Wide Establishing Shot", bn: "পুরো রুম বা লোকেশন একসাথে দেখাতে", category: "drama" },
  { value: "Slow Dolly Push-In", bn: "আবেগ বাড়াতে ধীরে কাছে যাওয়া", category: "drama" },
  { value: "Slow Dolly Pull-Back", bn: "দৃশ্য বড় করে দেখাতে পিছিয়ে যাওয়া", category: "drama" },
  { value: "Medium Two-Shot", bn: "দুজন চরিত্রকে একসাথে ফ্রেমে রাখা", category: "drama" },
  { value: "Over-the-Shoulder (OTS)", bn: "কথোপকথনের দৃশ্য (কাঁধের পাশ থেকে)", category: "drama" },
  { value: "Close-Up Reaction", bn: "মুখের অভিব্যক্তি ও চোখে ফোকাস", category: "drama" },
  { value: "Extreme Close-Up", bn: "চোখ, ঠোঁট বা সূক্ষ্ম আবেগ", category: "drama" },
  { value: "Detail Insert Shot", bn: "হাত, প্রপস বা গুরুত্বপূর্ণ বস্তু", category: "drama" },
  { value: "Slow Pan Left to Right", bn: "ক্যামেরা ধীরে ডানদিকে ঘোরানো", category: "drama" },
  { value: "Tracking Follow Shot", bn: "চরিত্রের সাথে হেঁটে ফলো করা", category: "drama" },
  { value: "Orbit 180° Arc", bn: "চরিত্রের চারপাশে অর্ধবৃত্তাকার ঘোরা", category: "drama" },
  { value: "Low-Angle Hero Shot", bn: "নিচ থেকে শক্তি ও গাম্ভীর্য দেখাতে", category: "drama" },
  { value: "High-Angle Vulnerable Shot", bn: "উপর থেকে অসহায়ত্ব বা বড় দৃশ্য", category: "drama" },
  { value: "Handheld Intimate", bn: "বাস্তবসম্মত ও আবেগঘন নড়াচড়া", category: "drama" },
  { value: "Rack Focus (Foreground to BG)", bn: "সামনের বস্তু থেকে দূরের চরিত্রে ফোকাস বদল", category: "drama" },
  { value: "Silhouette Backlit Wide", bn: "আলোর বিপরীতে নাটকীয় সিলুয়েট শট", category: "drama" },
];

const VISUAL_CUE_PRESETS: { label: string; cue: string }[] = [
  { label: "Golden Hour Warm", cue: "warm golden hour sunlight, soft lens flare" },
  { label: "Soft Night Lamp", cue: "intimate warm night lamp glow, deep soft shadows" },
  { label: "Moonlight Cool", cue: "cool blue moonlight streaming through window" },
  { label: "Dramatic Rim Light", cue: "cinematic rim lighting separating subject from background" },
  { label: "Shallow DOF / Bokeh", cue: "shallow depth of field, creamy anamorphic bokeh" },
  { label: "35mm Film Look", cue: "35mm anamorphic cinema lens, subtle film grain, rich color grade" },
  { label: "Rain & Reflections", cue: "gentle rain streaks on glass, glossy wet reflections" },
  { label: "Intimate Close Framing", cue: "tight cinematic framing, expressive eyes, natural skin texture" },
  { label: "Moody High Contrast", cue: "chiaroscuro high-contrast moody cinematography" },
  { label: "City Skyline / Glass Towers", cue: "expansive city skyline, modern glass skyscrapers, atmospheric depth, distant traffic lights" },
  { label: "Corporate Office Exterior", cue: "sleek multi-story office building facade, reflective glass windows, bustling street foreground, natural daylight" },
  { label: "Wide Action Scale", cue: "epic wide-angle cinematic scale, dynamic background motion, dust and atmospheric haze, Hollywood blockbuster framing" },
  { label: "Street Neon Night", cue: "rain-slicked city street at night, glowing neon reflections, moving car headlights, volumetric mist" },
  { label: "Daylight Architectural", cue: "crisp architectural photography, natural sunlight casting sharp building shadows, clean blue sky" },
];


type CharacterMotionCategory = "posture" | "movement" | "action" | "interaction";

interface CharacterMotionPreset {
  value: string;
  bn: string;
  category: CharacterMotionCategory;
}

const CHARACTER_MOTION_GROUPS: { id: CharacterMotionCategory; labelEn: string; labelBn: string }[] = [
  { id: "posture", labelEn: "Rest, Sitting & Posture", labelBn: "বসা, শোয়া ও ভঙ্গি" },
  { id: "movement", labelEn: "Walking & Movement", labelBn: "হাঁটা, দৌড়ানো ও নড়াচড়া" },
  { id: "action", labelEn: "Action, Combat & Stunts", labelBn: "অ্যাকশন, ফাইটিং ও স্টান্ট" },
  { id: "interaction", labelEn: "Emotion, Gesture & Interaction", labelBn: "অভিব্যক্তি, ভঙ্গি ও যোগাযোগ" },
];

const CHARACTER_MOTION_PRESETS: CharacterMotionPreset[] = [
  // Rest, Sitting & Posture
  { value: "Standing Confident", bn: "আত্মবিশ্বাসের সাথে দাঁড়িয়ে থাকা", category: "posture" },
  { value: "Sitting Upright", bn: "সোজা হয়ে চেয়ারে/বিছানায় বসা", category: "posture" },
  { value: "Reclining on Couch / Sofa", bn: "কাউচে/সোফায় হেলান দিয়ে আরামে বসা", category: "posture" },
  { value: "Half-Lying on Bed", bn: "বেডের ওপর অর্ধেক শুয়ে/হেলান দিয়ে থাকা", category: "posture" },
  { value: "Sleeping Peacefully", bn: "শান্তভাবে ঘুমিয়ে থাকা", category: "posture" },
  { value: "Leaning Against Wall", bn: "দেওয়ালে হেলান দিয়ে দাঁড়িয়ে থাকা", category: "posture" },
  { value: "Looking Out Window", bn: "জানালার বাইরে তাকিয়ে ভাবা", category: "posture" },
  { value: "Checking Phone / Laptop", bn: "ফোন বা ল্যাপটপ ব্যবহার করা", category: "posture" },
  { value: "Drinking Coffee / Dining", bn: "কফি খাওয়া বা ডাইনিংয়ে খাওয়া", category: "posture" },
  { value: "Getting Up / Sitting Down", bn: "উঠে দাঁড়ানো বা বসে পড়া", category: "posture" },

  // Walking & Movement
  { value: "Casual Walking", bn: "স্বাভাবিকভাবে হেঁটে চলা", category: "movement" },
  { value: "Fast Stride / Hurrying", bn: "তাড়াহুড়ো করে দ্রুত হাঁটা", category: "movement" },
  { value: "Running / Sprinting", bn: "দ্রুত দৌড়ানো", category: "movement" },
  { value: "Jumping / Leaping", bn: "লাফ দেওয়া বা ঝাঁপিয়ে পড়া", category: "movement" },
  { value: "Climbing Stairs", bn: "সিঁড়ি বেয়ে ওঠা/নামা", category: "movement" },
  { value: "Entering Room / Doorway", bn: "দরজা দিয়ে ঘরে ঢোকা", category: "movement" },
  { value: "Turning Back to Look", bn: "পেছনে ঘুরে তাকানো", category: "movement" },
  { value: "Pacing Anxiously", bn: "অস্থির হয়ে এদিক-ওদিক হাঁটা", category: "movement" },

  // Action, Combat & Stunts
  { value: "Fighting / Punch & Block", bn: "লড়াই, ঘুষি বা প্রতিরোধ করা", category: "action" },
  { value: "Dodging / Rolling", bn: "আঘাত এড়িয়ে যাওয়া বা গড়িয়ে পড়া", category: "action" },
  { value: "Chasing / Pursuing", bn: "পিছু ধাওয়া করা", category: "action" },
  { value: "Falling / Stumbling", bn: "হোঁচট খেয়ে পড়ে যাওয়া", category: "action" },
  { value: "Lifting / Carrying Heavy", bn: "ভারী কিছু তোলা বা বহন করা", category: "action" },
  { value: "Driving / Steering Vehicle", bn: "গাড়ি/বাইক চালানো", category: "action" },
  { value: "Aiming / Taking Cover", bn: "লক্ষ্য স্থির করা বা আড়াল নেওয়া", category: "action" },

  // Emotion, Gesture & Interaction
  { value: "Talking with Hand Gestures", bn: "হাত নেড়ে কথা বলা", category: "interaction" },
  { value: "Arguing / Pointing", bn: "তর্ক করা বা আঙুল তুলে বলা", category: "interaction" },
  { value: "Whispering Close", bn: "কাছে এসে ফিসফিস করে বলা", category: "interaction" },
  { value: "Hugging / Embracing", bn: "জড়িয়ে ধরা / আলিঙ্গন", category: "interaction" },
  { value: "Holding Hands", bn: "হাত ধরে থাকা", category: "interaction" },
  { value: "Comforting / Touching Shoulder", bn: "কাঁধে হাত রেখে সান্ত্বনা দেওয়া", category: "interaction" },
  { value: "Laughing / Smiling Warmly", bn: "হাসা বা মিষ্টি মুচকি হাসি", category: "interaction" },
  { value: "Crying / Wiping Tears", bn: "কাঁদা বা চোখের জল মোছা", category: "interaction" },
  { value: "Shocked Step Back", bn: "চমকে পিছিয়ে যাওয়া", category: "interaction" },
  { value: "Thinking / Hand on Chin", bn: "থুতনিতে হাত দিয়ে গভীর চিন্তা", category: "interaction" },
  { value: "Nodding / Agreeing", bn: "মাথা নেড়ে সম্মতি দেওয়া", category: "interaction" },
];

const EMOTION_TONE_PRESETS: string[] = [
  "Natural",
  "Whispered",
  "Shy / Soft",
  "Tense",
  "Emotional",
  "Romantic",
  "Angry / Urgent",
  "Confident",
  "Sarcastic",
  "Tearful",
  "Excited",
  "Mysterious",
  "Reflective",
  "Voiceover (V.O.)",
];

const LOOK_OVERRIDE_PRESETS: { value: string; en: string; bn: string }[] = [
  { value: "Royal Banarasi silk saree, Kundan jewelry, sindoor & red bindi", en: "Royal Banarasi / Wedding Look", bn: "বেনারসি / বিয়ের লুক" },
  { value: "Champagne satin slip evening gown, diamond tennis necklace, heels", en: "Western Evening Gown & Diamonds", bn: "ওয়েস্টার্ন ইভনিং গাউন ও ডায়মন্ড" },
  { value: "Black peak-lapel tuxedo, bow tie, luxury Swiss watch", en: "Black Tuxedo / Red Carpet", bn: "ব্ল্যাক টাক্সিডো / পার্টি লুক" },
  { value: "Tailored charcoal blazer over white shirt, sharp corporate look", en: "Corporate / Office Look", bn: "কর্পোরেট / অফিস লুক" },
  { value: "Rain-drenched clothes, wet clinging hair, slightly smudged kajal", en: "Rain-Drenched / Wet Hair", bn: "বৃষ্টিভেজা পোশাক ও ভেজা চুল" },
  { value: "Disheveled hair, tired expressive eyes, loosened collar/pallu", en: "Exhausted / Emotional Disheveled", bn: "ক্লান্ত / এলোমেলো আবেগঘন লুক" },
  { value: "Dusty, slightly torn outfit with faint soot/battle scratches", en: "Action / Battle-Worn", bn: "অ্যাকশন / ধুলোমাখা ক্ষতচিহ্ন" },
  { value: "Draped silk robe loosely tied over shoulders (intimate home mood)", en: "Silk Robe / Relaxed Home", bn: "সিল্ক রোব / ঘরোয়া মুড" },
  { value: "Minimal / artistic draped silhouette — match script sensitivity", en: "Minimal / Artistic Script State", bn: "মিনিমাল / আর্টিস্টিক স্ক্রিপ্ট লুক" },
];

interface StoryStudioViewProps {
  scenes: StoryScene[];
  onChangeScenes: (scenes: StoryScene[]) => void;
  audience: AudienceProfile;
  providers: ApiProviderConfig[];
  language: Language;
  currency: Currency;
  onLogSpend?: (providerId: string, description: string, units: number) => void;
  onUpdateProviderModel?: (providerId: string, model: string) => void;
  activeProjectPath?: string | null;
  shotDivisions?: ShotDivision[];
  onChangeShotDivisions?: (next: ShotDivision[]) => void;
}

export const StoryStudioView: React.FC<StoryStudioViewProps> = ({
  scenes,
  onChangeScenes,
  audience,
  providers,
  language,
  currency,
  onLogSpend,
  onUpdateProviderModel,
  activeProjectPath,
  shotDivisions = [],
  onChangeShotDivisions,
}) => {
  const [showStoryboardMd, setShowStoryboardMd] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem("afas_ss_preview_v1");
      if (raw) {
        const parsed = JSON.parse(raw) as { show?: boolean };
        if (typeof parsed.show === "boolean") return parsed.show;
      }
    } catch {
      // ignore
    }
    return true;
  });
  const [mdViewMode, setMdViewMode] = useState<"html" | "code">(() => {
    try {
      const raw = localStorage.getItem("afas_ss_preview_v1");
      if (raw) {
        const parsed = JSON.parse(raw) as { mode?: string };
        if (parsed.mode === "html" || parsed.mode === "code") return parsed.mode;
      }
    } catch {
      // ignore
    }
    return "html";
  });
  useEffect(() => {
    try {
      localStorage.setItem(
        "afas_ss_preview_v1",
        JSON.stringify({ show: showStoryboardMd, mode: mdViewMode })
      );
    } catch {
      // ignore
    }
  }, [showStoryboardMd, mdViewMode]);
  const [defaultDialogueLang, setDefaultDialogueLang] = useState<"en" | "bn" | "hi" | "multi">(
    (audience.storyLanguage as "en" | "bn" | "hi" | "multi") || "en"
  );
  const [selectedShotNumber, setSelectedShotNumber] = useState<number>(
    shotDivisions[0]?.shotNumber || 0
  );
  const activeShot = shotDivisions.find((s) => s.shotNumber === selectedShotNumber);
  const [activeSceneId, setActiveSceneId] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem("afas_ss_active_shot_v1");
      if (saved && scenes.some((s) => s.id === saved)) return saved;
    } catch {
      // ignore
    }
    return scenes[0]?.id || null;
  });
  useEffect(() => {
    try {
      if (activeSceneId) localStorage.setItem("afas_ss_active_shot_v1", activeSceneId);
    } catch {
      // ignore
    }
  }, [activeSceneId]);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const storyboardPreviewRef = useRef<HTMLDivElement | null>(null);
  const hasSavedCollapsedScenesRef = useRef(false);
  const [collapsedSceneKeys, setCollapsedSceneKeys] = useState<Record<number, boolean>>(() => {
    try {
      const raw = localStorage.getItem("afas_ss_collapsed_scenes_v1");
      if (raw) {
        hasSavedCollapsedScenesRef.current = true;
        return JSON.parse(raw) as Record<number, boolean>;
      }
    } catch {
      // ignore
    }
    return {};
  });
  const [collapsedShotIds, setCollapsedShotIds] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem("afas_ss_collapsed_shots_v1");
      if (raw) return JSON.parse(raw) as Record<string, boolean>;
    } catch {
      // ignore
    }
    return {};
  });
  useEffect(() => {
    try {
      localStorage.setItem("afas_ss_collapsed_scenes_v1", JSON.stringify(collapsedSceneKeys));
    } catch {
      // ignore
    }
  }, [collapsedSceneKeys]);
  useEffect(() => {
    try {
      localStorage.setItem("afas_ss_collapsed_shots_v1", JSON.stringify(collapsedShotIds));
    } catch {
      // ignore
    }
  }, [collapsedShotIds]);
  const toggleShotCollapsed = (id: string) => {
    setCollapsedShotIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };
  const setGroupShotsCollapsed = (groupKey: number, itemIds: string[], collapsed: boolean) => {
    if (!collapsed) {
      setCollapsedSceneKeys((prev) => ({ ...prev, [groupKey]: false }));
    }
    setCollapsedShotIds((prev) => {
      const next = { ...prev };
      itemIds.forEach((id) => {
        if (collapsed) {
          next[id] = true;
        } else {
          delete next[id];
        }
      });
      return next;
    });
  };
  const [aiShotBusyId, setAiShotBusyId] = useState<string | null>(null);

  const bibleCharacterNames = useMemo(() => {
    const names = new Set<string>();
    (audience.characterCards || []).forEach((c) => {
      if (c.name?.trim()) names.add(c.name.trim());
    });
    scenes.forEach((sc) =>
      sc.dialogues.forEach((d) => {
        if (d.speaker?.trim()) names.add(d.speaker.trim());
      })
    );
    names.add("Narrator");
    return Array.from(names);
  }, [audience.characterCards, scenes]);

  const bibleEnvironmentNames = useMemo(() => {
    const names = new Set<string>();
    (audience.environmentCards || []).forEach((e) => {
      if (e.name?.trim()) names.add(e.name.trim());
    });
    if (audience.environment?.trim()) names.add(audience.environment.trim());
    scenes.forEach((sc) => {
      if (sc.location?.trim()) names.add(sc.location.trim());
    });
    return Array.from(names);
  }, [audience.environmentCards, audience.environment, scenes]);

  const groupedScenes = useMemo(() => {
    const map = new Map<number, { key: number; title: string; items: { scene: StoryScene; idx: number }[]; totalDur: number }>();
    scenes.forEach((scene, idx) => {
      const key = scene.shotNumber && scene.shotNumber >= 1 ? scene.shotNumber : 0;
      let group = map.get(key);
      if (!group) {
        const div = key > 0 ? shotDivisions.find((d) => d.shotNumber === key) : undefined;
        group = {
          key,
          title:
            key === 0
              ? language === "bn"
                ? "সাধারণ / অ্যাসাইনহীন শট"
                : "General / Unassigned Shots"
              : div?.act || (language === "bn" ? `সিন ${key}` : `Scene ${key}`),
          items: [],
          totalDur: 0,
        };
        map.set(key, group);
      }
      group.items.push({ scene, idx });
      group.totalDur += Number(scene.durationSec) || 0;
    });
    return Array.from(map.values()).sort((a, b) => {
      if (a.key === 0) return 1;
      if (b.key === 0) return -1;
      return a.key - b.key;
    });
  }, [scenes, shotDivisions, language]);

  // Default collapse all except the first scene when there are many scenes
  const initCollapsedRef = useRef(false);
  useEffect(() => {
    if (initCollapsedRef.current || hasSavedCollapsedScenesRef.current || groupedScenes.length <= 1) return;
    initCollapsedRef.current = true;
    const next: Record<number, boolean> = {};
    groupedScenes.forEach((g, i) => {
      if (i > 0) next[g.key] = true;
    });
    setCollapsedSceneKeys(next);
  }, [groupedScenes]);

  // Display-only scene-wise sequential shot numbering (preserves DB sceneNumber ID)
  const shotLabelMap = useMemo(() => computeSceneShotLabels(scenes), [scenes]);
  const formatShotLabel = (sc: StoryScene) =>
    shotLabelMap[sc.id]?.label || `Scene ${sc.shotNumber || 1} · Shot ${sc.sceneNumber}`;

  // Non-destructive Production Bible -> Existing Shots sync state
  const [openSceneLookKey, setOpenSceneLookKey] = useState<number | null>(null);
  const [aiSceneLookBusyKey, setAiSceneLookBusyKey] = useState<number | null>(null);
  const updateSceneLookOverride = (sceneNum: number, val: string) => {
    if (!onChangeShotDivisions) return;
    onChangeShotDivisions(
      shotDivisions.map((d) =>
        d.shotNumber === sceneNum ? { ...d, lookOverride: val.trim() ? val : undefined } : d
      )
    );
  };
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [selectedSyncIds, setSelectedSyncIds] = useState<Record<string, boolean>>({});
  const bibleSyncCandidates = useMemo(() => {
    return sortScenesByParentGroup(scenes)
      .map((sc) => ({
        scene: sc,
        label: shotLabelMap[sc.id]?.label || `Scene ${sc.shotNumber || 1} · Shot ${sc.sceneNumber}`,
        match: getBibleMatchesForShot(sc, audience, shotDivisions),
      }))
      .filter((item) => item.match.lockClause.length > 0);
  }, [scenes, audience, shotDivisions, shotLabelMap]);

  const openBibleSyncModal = () => {
    const initial: Record<string, boolean> = {};
    bibleSyncCandidates.forEach((item) => {
      initial[item.scene.id] = item.match.overrideSource === "none";
    });
    setSelectedSyncIds(initial);
    setSyncModalOpen(true);
  };

  const applyBibleSync = () => {
    const chosenIds = Object.keys(selectedSyncIds).filter((id) => selectedSyncIds[id]);
    if (chosenIds.length === 0) {
      setSyncModalOpen(false);
      return;
    }
    const candidateMap = new Map(bibleSyncCandidates.map((c) => [c.scene.id, c.match.lockClause]));
    const updated = scenes.map((sc) => {
      if (!selectedSyncIds[sc.id]) return sc;
      const clause = candidateMap.get(sc.id);
      if (!clause) return sc;
      const basePrompt = (sc.visualPrompt || "")
        .replace(/\s*\[Bible Lock:[\s\S]*?\]/gi, "")
        .trim();
      return {
        ...sc,
        visualPrompt: basePrompt ? `${basePrompt} ${clause}` : clause,
      };
    });
    onChangeScenes(updated);
    setSyncModalOpen(false);
    setProcessStatus({
      phase: "ready",
      message:
        language === "bn"
          ? `সম্পন্ন! ${chosenIds.length}টি শটে নতুন Production Bible ডিটেইলস নন-ডেস্ট্রাক্টিভভাবে সিঙ্ক হয়েছে (Ctrl+Z দিয়ে আনডু করা যাবে)।`
          : `Synced latest Production Bible details into ${chosenIds.length} shot(s) non-destructively (Undo via Ctrl+Z).`,
    });
  };

  // Sync active shot highlight & smooth scroll in right-hand Master Storyboard HTML preview
  useEffect(() => {
    if (!showStoryboardMd || mdViewMode !== "html" || !storyboardPreviewRef.current) return;
    const container = storyboardPreviewRef.current;
    container.querySelectorAll(".storyboard-active-shot").forEach((el) => {
      el.classList.remove("storyboard-active-shot");
    });
    const activeSc = scenes.find((x) => x.id === activeSceneId);
    if (!activeSc) return;
    const targetToken = `${shotLabelMap[activeSc.id]?.label || `Shot ${activeSc.sceneNumber}`}:`;
    const headings = Array.from(container.querySelectorAll("h3"));
    const match = headings.find((h) => (h.textContent || "").includes(targetToken));
    if (match) {
      match.classList.add("storyboard-active-shot");
      const activeCardEl = cardRefs.current[activeSc.id];
      const alignToCard = () => {
        const containerRect = container.getBoundingClientRect();
        const matchRect = match.getBoundingClientRect();
        let desiredOffset = 14;
        if (activeCardEl) {
          const cardRect = activeCardEl.getBoundingClientRect();
          const cardOffset = cardRect.top - containerRect.top;
          if (cardOffset >= 8 && cardOffset <= containerRect.height - 56) {
            desiredOffset = cardOffset;
          } else if (cardOffset > containerRect.height - 56) {
            desiredOffset = Math.max(14, containerRect.height - 96);
          }
        }
        const currentMatchOffset = matchRect.top - containerRect.top;
        const rawTarget = container.scrollTop + currentMatchOffset - desiredOffset;
        const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
        container.scrollTo({
          top: Math.max(0, Math.min(maxScroll, rawTarget)),
          behavior: "smooth",
        });
      };
      const raf = requestAnimationFrame(alignToCard);
      return () => cancelAnimationFrame(raf);
    }
  }, [activeSceneId, scenes, mdViewMode, showStoryboardMd, collapsedShotIds, collapsedSceneKeys]);

  const toggleSceneGroup = (key: number) => {
    setCollapsedSceneKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const setAllGroupsCollapsed = (collapsed: boolean) => {
    const next: Record<number, boolean> = {};
    groupedScenes.forEach((g) => {
      next[g.key] = collapsed;
    });
    setCollapsedSceneKeys(next);
    if (!collapsed) {
      setCollapsedShotIds({});
    } else {
      const nextShots: Record<string, boolean> = {};
      scenes.forEach((sc) => {
        nextShots[sc.id] = true;
      });
      setCollapsedShotIds(nextShots);
    }
  };

  const addSceneToGroup = (groupKey: number) => {
    const groupItems = scenes.filter(
      (x) => (x.shotNumber && x.shotNumber >= 1 ? x.shotNumber : 0) === groupKey
    );
    const lastScene = groupItems[groupItems.length - 1];
    const stamp = Date.now();
    const newScene: StoryScene = {
      id: `sc-${stamp}-${Math.random().toString(36).slice(2, 5)}`,
      sceneNumber: scenes.length + 1,
      shotNumber: groupKey > 0 ? groupKey : undefined,
      title:
        groupKey > 0
          ? `Scene ${groupKey} · Shot ${groupItems.length + 1}`
          : `Shot ${scenes.length + 1}`,
      location: lastScene?.location || audience.environment || "Modern Studio Interior",
      visualPrompt: "Cinematic medium shot, warm rim lighting, shallow depth of field",
      cameraMove: "Slow Dolly Push-In",
      durationSec: 6,
      dialogues: [
        {
          id: `dl-${stamp}`,
          speaker: lastScene?.dialogues[0]?.speaker || bibleCharacterNames[0] || "Narrator",
          emotion: "Natural",
          language: defaultDialogueLang,
          text:
            defaultDialogueLang === "bn"
              ? "এখানে নতুন শটের সংলাপ লিখুন..."
              : defaultDialogueLang === "hi"
              ? "यहाँ नए शॉट का संवाद लिखें..."
              : "Write spoken line here...",
        },
      ],
    };
    setCollapsedSceneKeys((prev) => ({ ...prev, [groupKey]: false }));
    insertSceneAfter(lastScene?.id || activeSceneId, newScene);
  };

  const handleQuickAiShotAction = async (
    scene: StoryScene,
    action: "polish_visual" | "suggest_title" | "suggest_location" | "suggest_camera" | "suggest_motion" | "suggest_look" | "suggest_duration" | "polish_dialogue" | "split_shot"
  ) => {
    if (!activeProvider) {
      setErrorMsg(
        language === "bn"
          ? "AI ব্যবহার করতে API Hub থেকে একটি LLM চালু করুন।"
          : "Enable an LLM in API Hub to use quick AI shot actions."
      );
      return;
    }
    const labelMap: Record<typeof action, { bn: string; en: string }> = {
      suggest_title: { bn: `${formatShotLabel(scene)}-এর শট টাইটেল`, en: `Shot Title of ${formatShotLabel(scene)}` },
      suggest_location: { bn: `${formatShotLabel(scene)}-এর Location`, en: `Location of ${formatShotLabel(scene)}` },
      polish_visual: { bn: `${formatShotLabel(scene)}-এর Visual Prompt`, en: `Visual Prompt of ${formatShotLabel(scene)}` },
      suggest_camera: { bn: `${formatShotLabel(scene)}-এর Camera Move`, en: `Camera Move of ${formatShotLabel(scene)}` },
      suggest_motion: { bn: `${formatShotLabel(scene)}-এর Character Motion`, en: `Character Motion of ${formatShotLabel(scene)}` },
      suggest_look: { bn: `${formatShotLabel(scene)}-এর Look / Wardrobe Override`, en: `Look / Wardrobe Override of ${formatShotLabel(scene)}` },
      suggest_duration: { bn: `${formatShotLabel(scene)}-এর টাইম ডিউরেশন`, en: `Duration of ${formatShotLabel(scene)}` },
      polish_dialogue: { bn: `${formatShotLabel(scene)}-এর ডায়লগ`, en: `Dialogue of ${formatShotLabel(scene)}` },
      split_shot: { bn: `${formatShotLabel(scene)}-কে ২টি সাব-শটে ভাগ করা`, en: `Splitting ${formatShotLabel(scene)} into 2 sub-shots` },
    };
    const ok = await confirmOverwrite(true, {
      language,
      bnLabel: labelMap[action].bn,
      enLabel: labelMap[action].en,
      bnHint: "Cancel চাপলে আগের লেখা অপরিবর্তিত থাকবে।",
      enHint: "Click Cancel to keep your current shot text unchanged.",
    });
    if (!ok) return;

    setAiShotBusyId(scene.id);
    setErrorMsg(null);
    const dlgLang =
      defaultDialogueLang === "bn"
        ? "Bengali (বাংলা)"
        : defaultDialogueLang === "hi"
        ? "Hindi (हिन्दी)"
        : "English";
    const parentDiv = scene.shotNumber
      ? shotDivisions.find((d) => d.shotNumber === scene.shotNumber)
      : undefined;
    const dialogueSummary = scene.dialogues
      .map((d) => `${d.speaker || "Character"} (${d.emotion || "Natural"}${d.action ? `, Motion: ${d.action}` : ""}): ${d.text || ""}`)
      .filter((line) => line.trim().length > 0)
      .join(" | ");
    const matchedChars = (audience.characterCards || [])
      .filter((c) => {
        const nm = (c.name || "").trim().toLowerCase();
        if (!nm) return false;
        return (
          scene.dialogues.some((d) => (d.speaker || "").toLowerCase().includes(nm)) ||
          (scene.title || "").toLowerCase().includes(nm)
        );
      })
      .map((c) => resolveEffectiveCharacter(c, parentDiv, scene).summary)
      .join(" ; ");

    // Neighbor-aware scene continuity: inspect Previous & Next shots + Production Bible Environment lock
    const orderedForCtx = sortScenesByParentGroup(scenes);
    const orderedIdx = orderedForCtx.findIndex((s) => s.id === scene.id);
    const prevShot = orderedIdx > 0 ? orderedForCtx[orderedIdx - 1] : undefined;
    const nextShot = orderedIdx >= 0 && orderedIdx < orderedForCtx.length - 1 ? orderedForCtx[orderedIdx + 1] : undefined;
    const sameScenePrev = prevShot && prevShot.shotNumber === scene.shotNumber;
    const sameSceneNext = nextShot && nextShot.shotNumber === scene.shotNumber;
    const locLower = (scene.location || "").toLowerCase();
    const matchedEnv = (audience.environmentCards || []).find((env) => {
      const en = (env.name || "").trim().toLowerCase();
      return en && (locLower.includes(en) || en.includes(locLower));
    });
    const envLockText = matchedEnv
      ? [matchedEnv.name, matchedEnv.timeOfDay, matchedEnv.weatherMood, matchedEnv.lightingDetails].filter(Boolean).join(" | ")
      : "";
    const formatNeighbor = (nb: StoryScene, tag: string) =>
      `${tag} [${formatShotLabel(nb)}]: Title="${nb.title}" | Location="${nb.location}" | Camera="${nb.cameraMove}"${nb.characterMotion ? ` | Motion="${nb.characterMotion}"` : ""} | Visual="${(nb.visualPrompt || "").slice(0, 220)}"`;

    // Story-first context WITHOUT stale old visualPrompt so AI builds fresh visuals from real scene anchors
    const storyFirstCtx = [
      parentDiv ? `Parent Scene Title: SCENE ${parentDiv.shotNumber} — ${parentDiv.act}` : (scene.shotNumber ? `Parent Scene: SCENE ${scene.shotNumber}` : ""),
      parentDiv?.beat ? `Scene Story Beat: ${parentDiv.beat}` : "",
      `Current Shot: ${formatShotLabel(scene)} — ${scene.title}`,
      `Location / Setting: ${scene.location}`,
      envLockText ? `Scene Environment & Lighting Lock (Production Bible): ${envLockText}` : "",
      `Camera Move: ${scene.cameraMove}`,
      scene.characterMotion ? `Character Motion / Acting: ${scene.characterMotion}` : "",
      matchedChars ? `Character Sheet (LOCK appearance & wardrobe): ${matchedChars}` : "",
      dialogueSummary ? `Dialogue, Emotions & Character Actions: ${dialogueSummary}` : "",
      prevShot ? formatNeighbor(prevShot, sameScenePrev ? "Previous Shot (SAME SCENE — match continuity FROM this frame)" : "Previous Shot (preceding scene transition)") : "",
      nextShot ? formatNeighbor(nextShot, sameSceneNext ? "Next Shot (SAME SCENE — smoothly lead INTO this frame)" : "Next Shot (upcoming scene transition)") : "",
    ]
      .filter(Boolean)
      .join("\n");

    const ctx = `${storyFirstCtx}\nCurrent Visual Note: ${scene.visualPrompt}`;

    try {
      const worldDirective = buildWorldEnvironmentDirective(storyFirstCtx);
      const priorityRule = (fieldName: string, manualText?: string) => {
        const cleaned = (manualText || "").trim();
        return cleaned
          ? `PRIORITY RULE (MANUAL-FIRST): The user manually wrote this ${fieldName}: "${cleaned}". Treat it as PRIMARY AUTHORITY — preserve 100% of its meaning/intent (even if written in Bengali, Hindi, or rough English) and IMPROVISE/POLISH it into crisp cinematic ENGLISH. Do NOT replace it with an unrelated value.`
          : `PRIORITY RULE (CONTEXT FALLBACK): The ${fieldName} field is currently EMPTY. Inspect the Previous Shot, Next Shot, Parent Scene Title/Beat, Production Bible Environment & Character Locks, and Dialogue to infer and fill the most accurate, continuous value.`;
      };
      if (action === "suggest_title") {
        const res = await generateWithLlm(
          activeProvider,
          [
            "You are a film director and script supervisor. Create a crisp, accurate, cinematic shot title (3-7 words, pure ENGLISH) that reflects the exact framing/camera move, key subject, and action beat of this shot based on Parent Scene Title, Location, Camera Move, Character Motion, Dialogue & Emotions, and Previous/Next Shots (for smooth scene progression). Example: 'Close-Up Reaction: Quiet Realization' or 'Wide Establishing: Evening Rain Street'. Return ONLY the title text. No quotes, no prefix like 'Shot 1:', no extra commentary.",
            priorityRule("Shot Title", scene.title),
            worldDirective,
          ]
            .filter(Boolean)
            .join("\n\n"),
          storyFirstCtx
        );
        const cleanTitle = res.text
          .trim()
          .replace(/^["']|["']$/g, "")
          .replace(/^(?:Scene\s+\d+\s*[·\-:]\s*)?(?:Shot\s+\d+\s*[:\-–—]\s*)?/i, "")
          .trim()
          .slice(0, 80);
        if (cleanTitle) updateScene(scene.id, { title: cleanTitle });
        setProcessStatus({ phase: "ready", message: `Updated Shot Title for ${formatShotLabel(scene)}.` });
      } else if (action === "suggest_location") {
        const res = await generateWithLlm(
          activeProvider,
          [
            "You are a film director, location manager, and continuity supervisor. Output the concise, concrete ENGLISH location / set name (3-10 words) for THIS shot.",
            priorityRule("Location", scene.location),
            "STRICT CONTINUITY: If empty and this shot is inside the same scene as the Previous Shot or Next Shot, keep the exact same location unless the shot title or dialogue clearly moves to a new place. Return ONLY the clean ENGLISH location phrase (no quotes, no prefix like 'Location:', no extra commentary).",
            worldDirective,
          ]
            .filter(Boolean)
            .join("\n\n"),
          storyFirstCtx
        );
        const cleanLoc = res.text
          .trim()
          .replace(/^["'`]+|["'`]+$/g, "")
          .replace(/^(?:Location\s*(?:\/\s*Setting)?\s*[:\-–—]\s*)/i, "")
          .trim()
          .slice(0, 120);
        if (cleanLoc) updateScene(scene.id, { location: cleanLoc });
        setProcessStatus({ phase: "ready", message: `Updated Location for ${formatShotLabel(scene)}.` });
      } else if (action === "polish_visual") {
        const res = await generateWithLlm(
          activeProvider,
          [
            "You are a Hollywood film cinematographer and continuity supervisor. Generate a brand-new, concrete visual prompt strictly from the provided Parent Scene Title, Current Shot, Location, Environment & Lighting Lock, Character Sheet, Camera Move, Character Motion / Acting, Dialogue, Emotions & Character Actions, and Previous/Next Shots. STRICT CONTINUITY RULE: Maintain seamless visual consistency across the entire scene — lock exact character faces, age, hair, wardrobe, props, room/architecture layout, time of day, lighting direction, color grade, and screen direction with the Previous Shot and smoothly lead into the Next Shot with ZERO jarring jumps (unless the Location or Scene Beat explicitly changes). Depict the exact body posture/motion, facial expression, lighting, framing, and mood. Output ONLY 1 rich English prompt paragraph (no quotes, no markdown, no intro).",
            priorityRule("Visual Prompt", scene.visualPrompt),
            worldDirective,
          ]
            .filter(Boolean)
            .join("\n\n"),
          storyFirstCtx
        );
        updateScene(scene.id, { visualPrompt: res.text.trim().replace(/^["']|["']$/g, "") });
        setProcessStatus({ phase: "ready", message: `Built Visual Prompt from Scene Title, Location & Dialogue for Shot ${scene.sceneNumber}.` });
      } else if (action === "suggest_camera") {
        const res = await generateWithLlm(
          activeProvider,
          [
            "You are a Hollywood film director and continuity supervisor. Choose the single best camera movement strictly based on the Parent Scene Title, Shot Title, Location, Dialogue & Emotions, and Previous/Next Shots (vary framing smoothly without jarring axis flips or jumping from extreme close-up to unrelated wide unless motivated). If the scene describes a building, office exterior, city, street, crowd, or large-scale action, strongly prefer exterior/wide/aerial/crane/tracking moves (e.g. 'Aerial Drone Flyover', 'Building Facade Tilt-Up', 'City Skyline Reveal', 'Crane Sweep Descent', 'Car Chase Low-Angle Track', 'Exterior-to-Interior Push-In', 'Street-Level Tracking Wide'). Return ONLY a short camera movement name (3-6 words). No extra text.",
            priorityRule("Camera Move", scene.cameraMove),
            worldDirective,
          ]
            .filter(Boolean)
            .join("\n\n"),
          storyFirstCtx
        );
        updateScene(scene.id, { cameraMove: res.text.trim().replace(/^["']|["']$/g, "").slice(0, 60) });
        setProcessStatus({ phase: "ready", message: `Updated Camera Move for ${formatShotLabel(scene)}.` });
      } else if (action === "suggest_motion") {
        const res = await generateWithLlm(
          activeProvider,
          [
            "You are a film director, acting coach, and continuity supervisor. Describe the single clearest physical character motion, posture, blocking, and acting state for this shot strictly based on the Parent Scene Title, Shot Title, Location, Camera Move, Character Sheet, Dialogue & Emotions, and Previous/Next Shots. STRICT CONTINUITY: Continue naturally from the Previous Shot's posture/position and smoothly lead toward the Next Shot (no sudden teleporting or unexplained pose resets). Return ONLY one concise ENGLISH acting/motion phrase (6-18 words). No quotes, no extra commentary.",
            priorityRule("Character Motion", scene.characterMotion),
            worldDirective,
          ]
            .filter(Boolean)
            .join("\n\n"),
          storyFirstCtx
        );
        updateScene(scene.id, {
          characterMotion: res.text.trim().replace(/^["']|["']$/g, "").slice(0, 140),
        });
        setProcessStatus({ phase: "ready", message: `Updated Character Motion for ${formatShotLabel(scene)}.` });
      } else if (action === "suggest_look") {
        // Walk backward to collect the most recent established Look Override for EVERY character present in this shot
        const priorSceneLooks: string[] = [];
        for (const c of (audience.characterCards || [])) {
          const nm = (c.name || "").trim();
          if (!nm) continue;
          const nmLow = nm.toLowerCase();
          const inShot =
            scene.dialogues.some((d) => (d.speaker || "").toLowerCase().includes(nmLow)) ||
            (scene.title || "").toLowerCase().includes(nmLow) ||
            (scene.visualPrompt || "").toLowerCase().includes(nmLow);
          if (!inShot) continue;
          let foundLook = "";
          let foundFrom = "";
          // Prefer most recent earlier shot (same scene first, then preceding scene)
          for (let i = orderedIdx - 1; i >= 0; i--) {
            const nb = orderedForCtx[i];
            const clause = extractCharacterLookClause(nb.lookOverride || "", nm);
            if (clause) {
              foundLook = clause;
              foundFrom = formatShotLabel(nb);
              break;
            }
          }
          if (!foundLook) {
            const sceneClause = extractCharacterLookClause(parentDiv?.lookOverride || "", nm);
            if (sceneClause) {
              foundLook = sceneClause;
              foundFrom = `Scene ${parentDiv?.shotNumber || scene.shotNumber} Look`;
            }
          }
          if (!foundLook) {
            const bibleLook = [c.wardrobe, c.visualSignature].filter(Boolean).join(", ");
            if (bibleLook) {
              foundLook = bibleLook;
              foundFrom = "Production Bible";
            }
          }
          if (foundLook) {
            priorSceneLooks.push(`${nm} [Last established in ${foundFrom}]: ${foundLook}`);
          }
        }
        const lookCtx = [
          storyFirstCtx,
          parentDiv?.lookOverride ? `Scene-Level Look Override: ${parentDiv.lookOverride}` : "",
          prevShot?.lookOverride ? `Immediate Previous Shot Look Override [${formatShotLabel(prevShot)}]: ${prevShot.lookOverride}` : "",
          priorSceneLooks.length > 0 ? `CHARACTER-BY-CHARACTER LAST ESTABLISHED LOOKS (CARRY FORWARD EXACTLY):\n${priorSceneLooks.join("\n")}` : "",
          scene.lookOverride ? `Current Shot Existing Look Override (keep continuous unless story changes): ${scene.lookOverride}` : "",
        ]
          .filter(Boolean)
          .join("\n");
        const res = await generateWithLlm(
          activeProvider,
          [
            "You are a strict Hollywood wardrobe & continuity supervisor. Your #1 job is CONTINUITY — NEVER randomly change, reset, or invent a new outfit, jewelry, or physical appearance between consecutive shots in the same scene.",
            priorityRule("Look / Wardrobe Override", scene.lookOverride),
            "RULES:",
            "1) For each character appearing in THIS shot, start from their exact LAST ESTABLISHED LOOK (previous shot in this scene > Scene Look > Production Bible physical appearance & wardrobe).",
            "2) Carry forward the exact clothing/state, hair, jewelry/accessories, and physical traits continuously. Only apply subtle, story-motivated tweaks (e.g., slight hair movement, tension/exertion sheen, or continuing an action/state) UNLESS this shot's title, action, or dialogue explicitly describes a costume or look change.",
            "3) NEVER copy one character's look onto another character. Always prefix each character with their exact name in this format: 'Name: <continuous look>' and separate multiple characters with ' | ' (e.g., 'Piyali: ... | Ashok: ...').",
            "4) Return ONLY that single crisp ENGLISH line (no quotes, no bullet points, no markdown, no extra commentary).",
            worldDirective,
          ]
            .filter(Boolean)
            .join("\n\n"),
          lookCtx
        );
        const cleanLook = res.text
          .trim()
          .replace(/^["'`]+|["'`]+$/g, "")
          .replace(/^(?:Look\s*(?:\/\s*Wardrobe)?\s*(?:Override)?\s*[:\-–—]\s*)/i, "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 420);
        if (cleanLook) {
          updateScene(scene.id, { lookOverride: cleanLook });
        }
        setProcessStatus({ phase: "ready", message: `Synced continuous Look / Wardrobe Override for ${formatShotLabel(scene)}.` });
      } else if (action === "suggest_duration") {
        const baselineEst = estimateShotDurationSec(scene);
        const res = await generateWithLlm(
          activeProvider,
          [
            "You are a film editor and pacing supervisor. Calculate the ideal screen duration (in seconds, between 2 and 60, rounded to 0.5 increments) for THIS single shot based on its dialogue length & speaking language (Bengali/Hindi ~1.85 words/sec, English ~2.35 words/sec), emotional pauses, acting/motion beats, camera movement speed, and visual establishing needs.",
            `Reference baseline estimate: ${baselineEst} seconds.`,
            "Return ONLY a single number (for example: 4.5 or 7). No units, no explanation, no extra text.",
          ].join("\n"),
          storyFirstCtx
        );
        const matchNum = res.text.match(/\d+(?:\.\d+)?/);
        const parsedSec = matchNum ? parseFloat(matchNum[0]) : baselineEst;
        const clamped = Math.max(2, Math.min(60, Math.round(parsedSec * 2) / 2));
        const nextScenes = scenes.map((s) => (s.id === scene.id ? { ...s, durationSec: clamped } : s));
        onChangeScenes(nextScenes);
        syncDivisionsTiming(nextScenes);
        setProcessStatus({
          phase: "ready",
          message: `AI set ${formatShotLabel(scene)} duration: ${scene.durationSec}s → ${clamped}s (Scene total synced).`,
        });
      } else if (action === "polish_dialogue") {
        const res = await generateWithLlm(
          activeProvider,
          `You are a screenwriter and acting director. Rewrite the dialogue lines naturally & emotionally STRICTLY in ${dlgLang}, and provide concise physical acting/motion for each line in "action" (English, e.g. "leans forward anxiously, gripping cup" or "turns away toward window"). Return ONLY a JSON array: [{"speaker":"...","emotion":"...","action":"...","text":"..."}]`,
          ctx
        );
        const match = res.text.match(/\[[\s\S]*\]/);
        if (match) {
          const parsed = JSON.parse(match[0]);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const stamp = Date.now();
            updateScene(scene.id, {
              dialogues: parsed.map((d: Record<string, unknown>, i: number) => ({
                id: `dl-${stamp}-${i}`,
                speaker: String(d.speaker || scene.dialogues[i]?.speaker || "Lead"),
                emotion: String(d.emotion || "Natural"),
                action: String(d.action || d.motion || d.acting || scene.dialogues[i]?.action || "").trim() || undefined,
                language: defaultDialogueLang,
                text: String(d.text || ""),
              })),
            });
          }
        }
        setProcessStatus({ phase: "ready", message: `Polished dialogue & acting cues for Shot ${scene.sceneNumber}.` });
      } else if (action === "split_shot") {
        const res = await generateWithLlm(
          activeProvider,
          [
            `You are a film director, cinematographer, and continuity supervisor. Split this shot into 2 sequential shorter camera sub-shots (e.g. Wide/Medium then Close-Up Reaction) with STRICT visual continuity (exact same wardrobe, hair, lighting, color grade, room layout, props, and progressive character motion from sub-shot 1 → sub-shot 2, aligned with Previous/Next Shots). Keep dialogue text STRICTLY in ${dlgLang}, and keep visualPrompt, cameraMove, characterMotion, and dialogue action in pure ENGLISH.`,
            `Include concrete Hollywood cameraMove, shot-level physical characterMotion (posture/blocking/acting), and per-line dialogue action (gesture/expression while speaking).`,
            `Return ONLY JSON array: [{"title":"...","cameraMove":"...","characterMotion":"...","visualPrompt":"...","durationSec":4,"dialogues":[{"speaker":"...","emotion":"...","action":"...","text":"..."}]}]`,
            worldDirective,
          ]
            .filter(Boolean)
            .join("\n\n"),
          ctx
        );
        const match = res.text.match(/\[[\s\S]*\]/);
        if (!match) throw new Error("LLM did not return valid sub-shot JSON.");
        const parsed = JSON.parse(match[0]);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const stamp = Date.now();
          const subShots: StoryScene[] = parsed.map((item: Record<string, unknown>, i: number) => ({
            id: `sc-${stamp}-sub-${i}`,
            sceneNumber: scene.sceneNumber + i,
            shotNumber: scene.shotNumber,
            title: String(item.title || `${scene.title} (${i + 1})`),
            location: scene.location,
            cameraMove: String(item.cameraMove || "Slow Dolly Push-In"),
            characterMotion: String(item.characterMotion || item.motion || item.acting || scene.characterMotion || "").trim() || undefined,
            visualPrompt: String(item.visualPrompt || scene.visualPrompt),
            durationSec: Math.max(2, Number(item.durationSec) || Math.max(3, Math.round(scene.durationSec / 2))),
            dialogues: Array.isArray(item.dialogues) && item.dialogues.length > 0
              ? item.dialogues.map((d: Record<string, unknown>, j: number) => ({
                  id: `dl-${stamp}-${i}-${j}`,
                  speaker: String(d.speaker || "Lead"),
                  emotion: String(d.emotion || "Natural"),
                  action: String(d.action || d.motion || d.acting || "").trim() || undefined,
                  language: defaultDialogueLang,
                  text: String(d.text || ""),
                }))
              : scene.dialogues.map((d, j) => ({ ...d, id: `dl-${stamp}-${i}-${j}` })),
          }));
          const pos = scenes.findIndex((x) => x.id === scene.id);
          if (pos >= 0) {
            const next = [...scenes];
            next.splice(pos, 1, ...subShots);
            onChangeScenes(reindexScenes(next));
            setActiveSceneId(subShots[0].id);
          }
        }
        setProcessStatus({ phase: "ready", message: `Split Shot ${scene.sceneNumber} into sub-shots.` });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setAiShotBusyId(null);
    }
  };

  useEffect(() => {
    if (scenes.length === 0) {
      if (activeSceneId !== null) setActiveSceneId(null);
      return;
    }
    if (!activeSceneId || !scenes.some((s) => s.id === activeSceneId)) {
      setActiveSceneId(scenes[0].id);
    }
  }, [scenes, activeSceneId]);

  const scrollToScene = (id: string) => {
    setTimeout(() => {
      cardRefs.current[id]?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 60);
  };

  const reindexScenes = (list: StoryScene[]): StoryScene[] =>
    list.map((s, idx) => ({ ...s, sceneNumber: idx + 1 }));

  const insertSceneAfter = (targetId: string | null, newScene: StoryScene) => {
    const idx = targetId ? scenes.findIndex((s) => s.id === targetId) : -1;
    const next = [...scenes];
    const insertAt = idx >= 0 ? idx + 1 : next.length;
    next.splice(insertAt, 0, newScene);
    onChangeScenes(reindexScenes(next));
    setActiveSceneId(newScene.id);
    scrollToScene(newScene.id);
  };

  const moveSceneByDelta = (id: string, delta: -1 | 1) => {
    const idx = scenes.findIndex((s) => s.id === id);
    const targetIdx = idx + delta;
    if (idx < 0 || targetIdx < 0 || targetIdx >= scenes.length) return;
    const next = [...scenes];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    onChangeScenes(reindexScenes(next));
    setActiveSceneId(id);
    scrollToScene(id);
  };


  const SAMPLE_CREATIVE_PROMPTS = [
    {
      label: language === "bn" ? "রহস্যময় শুরু + ডায়লগ" : "Atmospheric Opening + Dialogue",
      text: "Open on a quiet atmospheric wide shot with subtle tension. Introduce the lead character speaking a gripping opening hook line that raises a central mystery.",
    },
    {
      label: language === "bn" ? "ইমোশনাল মুখোমুখি" : "Emotional Confrontation",
      text: "Two characters confront each other in tight over-the-shoulder shots. Emotional, honest back-and-forth dialogue reveals hidden feelings and raises the stakes.",
    },
    {
      label: language === "bn" ? "ক্লু / টুইস্ট রিভিল" : "Mystery Clue Reveal",
      text: "Slow push-in close-up revealing an unexpected clue or object. Build suspense with quiet pacing and a dramatic realization line.",
    },
    {
      label: language === "bn" ? "অ্যাকশন / ক্লাইম্যাক্স" : "High-Tension Climax Beat",
      text: "Fast dynamic camera framing during the turning point. Crisp, urgent dialogue pushing the story directly into its emotional climax.",
    },
    {
      label: language === "bn" ? "সাইলেন্ট ভিজুয়াল বিট" : "Silent Visual Beat",
      text: "Pure visual storytelling shot with ambient sound, expressive character movement, and minimal or whispered voiceover narration.",
    },
  ];

  const makeDialogueForLang = (speaker: string, act: string, lang: "en" | "bn" | "hi" | "multi") => {
    if (lang === "bn") {
      return [
        { id: `dl-${Date.now()}-1`, speaker, emotion: "Intriguing", language: "bn" as const, text: `${act}: এই মুহূর্তটাই আমাদের পুরো গল্প বদলে দেবে...` },
        { id: `dl-${Date.now()}-2`, speaker: "Supporting", emotion: "Concerned", language: "bn" as const, text: "সত্যিই কি তুমি এই পথে এগিয়ে যেতে চাও?" },
      ];
    }
    if (lang === "hi") {
      return [
        { id: `dl-${Date.now()}-1`, speaker, emotion: "Intriguing", language: "hi" as const, text: `${act}: यही वह पल है जो सब कुछ बदल देगा...` },
        { id: `dl-${Date.now()}-2`, speaker: "Supporting", emotion: "Concerned", language: "hi" as const, text: "क्या तुम वाक़ई सच का सामना करने को तैयार हो?" },
      ];
    }
    return [
      { id: `dl-${Date.now()}-1`, speaker, emotion: "Intriguing", language: lang, text: `${act}: Everything changes the moment we cross this line.` },
      { id: `dl-${Date.now()}-2`, speaker: "Supporting", emotion: "Concerned", language: lang, text: "Are you sure you're ready for what comes next?" },
    ];
  };

  const handleCreateSceneForShot = (shot?: ShotDivision) => {
    const activeScene = scenes.find((s) => s.id === activeSceneId);
    const nextNum = scenes.length + 1;
    const leadSpeaker = (audience.charactersSummary || "Lead").split(/[,(]/)[0].trim() || "Lead";
    const sPrompt = promptInput.trim() || shot?.beat || `Cinematic scene for ${audience.productName || "AI Film"}`;
    const newScene: StoryScene = {
      id: `sc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      sceneNumber: nextNum,
      shotNumber: shot?.shotNumber ?? activeScene?.shotNumber,
      title: shot ? `Shot ${shot.shotNumber} — ${shot.act}` : `Shot ${nextNum}`,
      location: activeScene?.location || audience.environment || "Atmospheric cinematic setting",
      visualPrompt: `${sPrompt}${shot ? ` | Shot framing: ${shot.camera}` : ""}`,
      cameraMove: shot?.camera || "Slow Dolly Push-In",
      durationSec: shot?.durationSec || 6,
      dialogues: makeDialogueForLang(leadSpeaker, shot?.act || `Shot ${nextNum}`, defaultDialogueLang),
    };
    insertSceneAfter(activeSceneId, newScene);
  };

  const handleGenerateAllShotsToScenes = async () => {
    if (shotDivisions.length === 0) return;
    if (scenes.length > 0) {
      const ok = await confirmOverwrite(true, {
        language,
        bnLabel: `Story Studio-তে থাকা ${scenes.length}টি শট ও ডায়লগ`,
        enLabel: `${scenes.length} existing shot(s) & dialogue in Story Studio`,
        bnHint: "Cancel চাপলে আগের সব শট ও ডায়লগ অপরিবর্তিত থাকবে।",
        enHint: "Click Cancel to keep all existing shots & dialogue intact.",
      });
      if (!ok) return;
    }
    const leadSpeaker = (audience.charactersSummary || "Lead").split(/[,(]/)[0].trim() || "Lead";
    const rawChars = (audience.charactersSummary || "")
      .split(/[,\n]+/)
      .map((s) => s.split("(")[0].trim())
      .filter(Boolean);
    const secondSpeaker = rawChars[1] || "Supporting";
    const shotTemplates = [
      { label: "Wide Establishing", move: "Wide Establishing Shot → Slow Push-In", framing: "establish the full environment, atmosphere, and spatial geography" },
      { label: "Slow Pan / Action", move: "Slow Pan → Tracking Follow", framing: "follow the main movement and visual storytelling beat naturally" },
      { label: "Medium Two-Shot", move: "Medium Over-the-Shoulder → Two-Shot", framing: "frame character interaction, tension, and body language" },
      { label: "Character Close-Up", move: "Tight Character Close-Up → Shallow DOF", framing: "capture nuanced facial expression, eyes, and emotional shift" },
      { label: "Reaction / Detail Insert", move: "Detail Insert → Subtle Reaction Pull-Back", framing: "highlight a key prop, gesture, or emotional reaction beat" },
    ];
    const now = Date.now();
    const created: StoryScene[] = [];
    let globalShotIdx = 0;

    shotDivisions.forEach((sh) => {
      const plannedCount = Math.max(2, Math.min(5, Math.round((sh.durationSec || 15) / 5)));
      const sceneDur = Math.max(plannedCount * 2, sh.durationSec || plannedCount * 5);
      const baseDur = Math.floor(sceneDur / plannedCount);
      const remainder = sceneDur - baseDur * plannedCount;

      for (let i = 0; i < plannedCount; i++) {
        globalShotIdx += 1;
        const tpl = shotTemplates[i % shotTemplates.length];
        const dur = baseDur + (i === plannedCount - 1 ? remainder : 0);
        const speaker = i % 2 === 0 ? leadSpeaker : secondSpeaker;
        const dialogueLines =
          i === 0
            ? makeDialogueForLang(leadSpeaker, sh.act, defaultDialogueLang)
            : [
                {
                  id: `dlg-${now}-${sh.shotNumber}-${i}-0`,
                  speaker,
                  emotion: i === plannedCount - 1 ? "Reflective" : "Expressive",
                  language: defaultDialogueLang,
                  text:
                    defaultDialogueLang === "bn"
                      ? `${sh.act} — ${tpl.label}: ${sh.beat}`
                      : defaultDialogueLang === "hi"
                      ? `${sh.act} — ${tpl.label}: ${sh.beat}`
                      : `${sh.act} — ${tpl.label}: ${sh.beat}`,
                },
              ];

        created.push({
          id: `sc-${now}-${sh.shotNumber}-${i + 1}-${globalShotIdx}`,
          sceneNumber: globalShotIdx,
          shotNumber: sh.shotNumber,
          title: `Scene ${sh.shotNumber} · Shot ${i + 1}: ${tpl.label} — ${sh.act}`,
          location: audience.environment || "Atmospheric cinematic setting",
          visualPrompt: `Scene ${sh.shotNumber} (${sh.act}), Shot ${i + 1}/${plannedCount} [${tpl.label}]. Beat: ${sh.beat}. Camera: ${tpl.move} — ${tpl.framing}. Scene note: ${sh.camera}. Maintain consistent character faces, wardrobe, lighting, and color grade from Character Sheet.`,
          cameraMove: tpl.move,
          durationSec: dur,
          dialogues: dialogueLines,
        });
      }
    });

    onChangeScenes(created);
  };
  const [mdStatus, setMdStatus] = useState<string | null>(null);
  const storyboardMd = buildDetailedStoryboardMarkdown(scenes, audience, shotDivisions);
  const handleDownloadMd = () => {
    const blob = new Blob([storyboardMd], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "storyboard.md";
    a.click();
    URL.revokeObjectURL(url);
    setMdStatus("Downloaded storyboard.md");
  };
  const handleSaveMdToDisk = async () => {
    if (!isTauriRuntime() || !activeProjectPath) {
      handleDownloadMd();
      return;
    }
    try {
      const target = `${activeProjectPath.replace(/\/+$/, "")}/02_story_storyboard/storyboard.md`;
      await writeTextFile(target, storyboardMd);
      setMdStatus(`Saved to ${target}`);
    } catch (e) {
      setMdStatus(e instanceof Error ? e.message : String(e));
    }
  };
  const dict = t(language);
  const llmProviders = sortProvidersFreeFirst(providers.filter((p) => p.category === "llm" && p.enabled));
  const [selectedProviderId, setSelectedProviderId] = useState<string>(
    llmProviders.find((p) => p.tier === "free_local" && p.enabled)?.id || llmProviders.find((p) => p.tier === "free_local")?.id || llmProviders.find((p) => p.enabled)?.id || llmProviders[0]?.id || "lm_studio"
  );
  const [promptInput, setPromptInput] = useState<string>(
    `[SCENE BREAKDOWN COMMAND] Film: "${audience.productName || "Untitled AI Film"}" (${audience.durationSec || 60}s total · ${audience.filmGenre || audience.tone || "cinematic"}). Divide each Scene into 3–4 camera shots (Wide Establishing → Medium Action → Close-Up Reaction) summing exactly to that Scene's duration. Include active Characters (${(audience.characterCards?.map((c) => c.name).filter(Boolean).join(", ")) || audience.charactersSummary || "Lead & Supporting"}), Sets (${(audience.environmentCards?.map((e) => e.name).filter(Boolean).join(", ")) || audience.environment || "Main location"}), and Hero Props (${(audience.propCards?.map((p) => p.name).filter(Boolean).join(", ")) || "Story props"}). Return a clean Shot Table with visual prompts (English), dialogues, and SFX.`
  );
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [availableModels, setAvailableModels] = useState<Record<string, LlmModelOption[]>>({});
  const [modelBusy, setModelBusy] = useState(false);
  const [processStatus, setProcessStatus] = useState<{
    phase: "idle" | "working" | "ready" | "error";
    message: string;
  } | null>(null);

  const activeProvider =
    llmProviders.find((p) => p.id === selectedProviderId) || llmProviders[0];

  const parseLlmOutputToScenes = (
    rawText: string,
    shotCtx: ShotDivision | undefined,
    startNum: number
  ): StoryScene[] => {
    const stamp = Date.now();
    const fallbackLocation = audience.environment || "Cinematic Set";
    const fallbackCamera = shotCtx?.camera || "Slow Dolly In";
    const fallbackDur = shotCtx?.durationSec ? Math.max(4, Math.min(15, shotCtx.durationSec)) : 6;

    // 1. Try JSON extraction first
    const cleaned = rawText
      .replace(/```json\s*/gi, "")
      .replace(/```\s*/g, "")
      .trim();

    const jsonCandidates: string[] = [];
    if (cleaned.startsWith("[") || cleaned.startsWith("{")) {
      jsonCandidates.push(cleaned);
    }
    const arrMatch = cleaned.match(/\[[\s\S]*\]/);
    if (arrMatch) jsonCandidates.push(arrMatch[0]);
    const objMatch = cleaned.match(/\{[\s\S]*\}/);
    if (objMatch) jsonCandidates.push(objMatch[0]);

    for (const candidate of jsonCandidates) {
      try {
        const parsed = JSON.parse(candidate) as unknown;
        const arr = Array.isArray(parsed)
          ? parsed
          : parsed && typeof parsed === "object" && Array.isArray((parsed as Record<string, unknown>).scenes)
          ? ((parsed as Record<string, unknown>).scenes as unknown[])
          : null;
        if (arr && arr.length > 0) {
          const out: StoryScene[] = arr
            .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
            .map((sc, idx) => {
              const rawDlgs = Array.isArray(sc.dialogues) ? sc.dialogues : [];
              const dialogues = rawDlgs
                .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === "object"))
                .map((d, dIdx) => ({
                  id: `dl-${stamp}-${idx}-${dIdx}`,
                  speaker: String(d.speaker || "Narrator").trim(),
                  emotion: String(d.emotion || "Natural").trim(),
                  action: String(d.action || d.motion || d.acting || "").trim() || undefined,
                  language: defaultDialogueLang,
                  text: String(d.text || d.line || "").trim(),
                }))
                .filter((d) => d.text.length > 0);

              return {
                id: `sc-${stamp}-${idx}`,
                sceneNumber: startNum + idx,
                shotNumber: shotCtx?.shotNumber,
                title: String(sc.title || `Shot ${startNum + idx}`).trim(),
                location: String(sc.location || fallbackLocation).trim(),
                cameraMove: String(sc.cameraMove || sc.camera || fallbackCamera).trim(),
                characterMotion: String(sc.characterMotion || sc.motion || sc.acting || "").trim() || undefined,
                visualPrompt: String(sc.visualPrompt || sc.visual || sc.description || "").trim() || "Cinematic composition, dramatic lighting.",
                durationSec: Math.max(3, Math.min(30, Number(sc.durationSec || sc.duration || fallbackDur) || fallbackDur)),
                dialogues:
                  dialogues.length > 0
                    ? dialogues
                    : [
                        {
                          id: `dl-${stamp}-${idx}-0`,
                          speaker: "Narrator",
                          emotion: "Cinematic",
                          language: defaultDialogueLang,
                          text: String(sc.dialogue || shotCtx?.beat || "").trim() || "...",
                        },
                      ],
              };
            });
          if (out.length > 0) return out;
        }
      } catch {
        // Fall through to markdown parser
      }
    }

    // 2. Fallback: Markdown / Free-form script parser (handles ### SCENE X:, **VISUAL PROMPT:**, **CAMERA MOVE:**, **DIALOGUE:**)
    const blocks = rawText
      .split(/(?=^\s*(?:#{1,4}\s*)?(?:\*\*)?(?:SCENE|সিন|Scene)\s*\d+)/gim)
      .map((b) => b.trim())
      .filter((b) => b.length > 15);

    const sourceBlocks = blocks.length > 0 ? blocks : [rawText.trim()];

    return sourceBlocks.map((block, idx) => {
      const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const firstLine = lines[0] || "";
      let title = `Shot ${startNum + idx}`;
      const titleMatch = firstLine.match(/(?:SCENE|সিন|Scene)\s*\d+[:\-–—\s]*(.*)/i);
      if (titleMatch && titleMatch[1]) {
        title = titleMatch[1].replace(/\*\*|#+/g, "").trim() || `Shot ${startNum + idx}`;
      } else if (shotCtx) {
        title = `Shot ${startNum + idx}: ${shotCtx.act}`;
      }

      const visMatch = block.match(/\*{0,2}VISUAL\s*PROMPT\*{0,2}\s*:?\s*([^\n]+(?:\n(?!\*{0,2}(?:CAMERA|CHARACTER\s*MOTION|MOTION|ACTING|DIALOGUE|LOCATION|SOUND|---))[^\n]+)*)/i);
      const camMatch = block.match(/\*{0,2}CAMERA\s*(?:MOVE)?\*{0,2}\s*:?\s*([^\n]+)/i);
      const motionMatch = block.match(/\*{0,2}(?:CHARACTER\s*MOTION|MOTION|ACTING|POSE)\*{0,2}\s*:?\s*([^\n]+)/i);
      const locMatch = block.match(/\*{0,2}LOCATION\*{0,2}\s*:?\s*([^\n]+)/i);

      const dialogues: StoryScene["dialogues"] = [];
      let inDialogue = false;
      for (const ln of lines) {
        const cleanLn = ln.replace(/^\*\*|\*\*$/g, "").trim();
        if (/^DIALOGUE\s*:?$/i.test(cleanLn)) {
          inDialogue = true;
          continue;
        }
        if (/^(VISUAL PROMPT|CAMERA MOVE|CHARACTER MOTION|MOTION|ACTING|LOCATION|---|###)/i.test(cleanLn)) {
          if (inDialogue && /^---$/.test(cleanLn)) inDialogue = false;
          continue;
        }
        // Parse lines like **MIRA (V.O., whispered):** এই ট্রামগুলো শুধু অতীত বহন করে।
        const dlgMatch = ln.match(/^\*{0,2}([A-Za-zঀ-৿\s.]+?)(?:\s*\(([^)]+)\))?\s*:\s*\*{0,2}\s*(.+)$/);
        if (dlgMatch && (inDialogue || !/^(VISUAL|CAMERA|LOCATION|SOUND|SFX|NOTE)/i.test(dlgMatch[1]))) {
          const spk = dlgMatch[1].replace(/\*/g, "").trim();
          const emo = (dlgMatch[2] || "Natural").replace(/\*/g, "").trim();
          const txt = dlgMatch[3].replace(/^\*\*|"|"+$/g, "").trim();
          if (spk && txt && !/^SOUND$/i.test(spk)) {
            dialogues.push({
              id: `dl-${stamp}-${idx}-${dialogues.length}`,
              speaker: spk,
              emotion: emo,
              language: defaultDialogueLang,
              text: txt,
            });
          }
        }
      }

      const visualPrompt = visMatch
        ? visMatch[1].replace(/\*\*/g, "").trim()
        : lines.slice(1, 4).join(" ").replace(/\*\*/g, "").slice(0, 320) || "Cinematic wide shot.";

      return {
        id: `sc-${stamp}-${idx}`,
        sceneNumber: startNum + idx,
        shotNumber: shotCtx?.shotNumber,
        title: title.slice(0, 80),
        location: locMatch ? locMatch[1].replace(/\*\*/g, "").trim() : fallbackLocation,
        cameraMove: camMatch ? camMatch[1].replace(/\*\*/g, "").trim() : fallbackCamera,
        characterMotion: motionMatch ? motionMatch[1].replace(/\*\*/g, "").trim() || undefined : undefined,
        visualPrompt,
        durationSec: fallbackDur,
        dialogues:
          dialogues.length > 0
            ? dialogues
            : [
                {
                  id: `dl-${stamp}-${idx}-0`,
                  speaker: "Narrator",
                  emotion: "Natural",
                  language: defaultDialogueLang,
                  text: shotCtx?.beat || "Story beat unfolds...",
                },
              ],
      };
    });
  };

  const handleGenerate = async () => {
    if (!activeProvider) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const langLabel =
        defaultDialogueLang === "bn"
          ? "Bengali (বাংলা)"
          : defaultDialogueLang === "hi"
          ? "Hindi (हिन्दी)"
          : "English";
      const shotContextLine = activeShot
        ? `Target Scene: Scene ${activeShot.shotNumber} (${activeShot.act}, ${activeShot.timecode}, ${activeShot.durationSec}s, Planned Camera Mix: ${activeShot.camera}, Story Beat: ${activeShot.beat}). Break this Scene into ${Math.max(2, activeShot.suggestedScenes || 3)} distinct camera SHOTS (e.g. Wide Establishing, Pan to Characters, Close-Up Face, Reaction Shot, Detail Insert).`
        : "Break the storyline into 3 to 5 distinct sequential camera SHOTS (Wide Establishing, Camera Pan, Character Close-Up, Reaction Shot) with natural dialogue.";

      const orderedExisting = sortScenesByParentGroup(scenes);
      const lastExistingShot = activeShot
        ? [...orderedExisting].reverse().find((s) => (s.shotNumber || 0) <= activeShot.shotNumber)
        : orderedExisting[orderedExisting.length - 1];
      const charBibleLock = (audience.characterCards || [])
        .map((c) => [c.name, c.ageBuild, c.wardrobe, c.visualSignature].filter(Boolean).join(", "))
        .filter(Boolean)
        .join(" | ");
      const envBibleLock = (audience.environmentCards || [])
        .map((e) => [e.name, e.timeOfDay, e.weatherMood, e.lightingDetails].filter(Boolean).join(", "))
        .filter(Boolean)
        .join(" | ");
      const continuityContract = [
        "SCENE-WIDE CONTINUITY CONTRACT (CRITICAL): All shots in this sequence MUST feel like one continuous movie scene with ZERO jarring jumps. Lock consistent (a) character face, age, hair & wardrobe, (b) exact room/exterior architecture & props, (c) time of day, weather, lighting direction & color grade, and (d) cinematic lens/film look across every shot's visualPrompt. Each shot's cameraMove and characterMotion MUST progress smoothly from the previous shot (matched screen direction, posture handoff, eyeline match, no teleporting).",
        charBibleLock ? `Character Appearance Lock: ${charBibleLock}` : "",
        envBibleLock ? `Environment & Lighting Lock: ${envBibleLock}` : "",
        lastExistingShot
          ? `Previous Shot Anchor (continue smoothly FROM): [${formatShotLabel(lastExistingShot)}] ${lastExistingShot.title} | Location: ${lastExistingShot.location} | Camera: ${lastExistingShot.cameraMove}${lastExistingShot.characterMotion ? ` | Motion: ${lastExistingShot.characterMotion}` : ""} | Visual: ${(lastExistingShot.visualPrompt || "").slice(0, 200)}`
          : "",
      ]
        .filter(Boolean)
        .join(" ");

      const worldDirective = buildWorldEnvironmentDirective(`${shotContextLine}\n${promptInput}`);
      const systemPrompt = [
        "You are a film director, cinematographer, continuity supervisor, and screenwriter.",
        "Return ONLY a valid JSON array of SHOT objects belonging to the target SCENE. No markdown fences, no commentary, no intro text.",
        `Write all dialogue "text" strictly in ${langLabel}. Keep "cameraMove", "characterMotion", dialogue "action", and "visualPrompt" in concise, vivid ENGLISH.`,
        "Every shot MUST specify: (1) a concrete Hollywood cameraMove (e.g. Drone Aerial Reveal, Slow Dolly Push-In, Tracking Follow, Over-the-Shoulder (OTS), Whip Pan, Steadicam Walk-and-Talk, Rack Focus), (2) physical shot-level characterMotion (posture, movement, blocking, or acting state), and (3) per-line dialogue action (gesture, facial expression, or physical beat while speaking).",
        continuityContract,
        'Schema: [{"title": "Shot title (e.g. Wide Rain Establishing / Close-Up Reaction)", "location": "Consistent scene setting", "cameraMove": "Specific Hollywood camera move", "characterMotion": "Physical posture, movement, or acting beat for this shot", "visualPrompt": "Detailed English visual prompt for AI keyframe & video generation", "durationSec": 4, "dialogues": [{"speaker": "Character Name", "emotion": "Natural/Tense/Whispered", "action": "Physical acting/gesture while speaking this line", "text": "Spoken dialogue line"}]}]',
        shotContextLine,
        worldDirective,
      ]
        .filter(Boolean)
        .join(" ");

      setProcessStatus({
        phase: "working",
        message:
          language === "bn"
            ? `${activeProvider.name} [${activeProvider.model}] দিয়ে সরাসরি সিন ও ডায়লগ তৈরি হচ্ছে...`
            : `Generating structured scenes & dialogue on ${activeProvider.name} [${activeProvider.model}]...`,
      });
      const result = await generateWithLlm(
        activeProvider,
        systemPrompt,
        promptInput,
        (msg) => setProcessStatus({ phase: "working", message: msg })
      );

      const createdScenes = parseLlmOutputToScenes(
        result.text,
        activeShot,
        scenes.length + 1
      );
      onChangeScenes(sortScenesByParentGroup([...scenes, ...createdScenes]));
  
      setProcessStatus({
        phase: "ready",
        message:
          language === "bn"
            ? `সম্পন্ন! ${createdScenes.length}টি নতুন শট (টাইটেল ও ডায়লগসহ) সরাসরি নিচের Shots & Dialogue Editor-এ যুক্ত হয়েছে (${result.providerUsed} · ~${result.estimatedTokens} tokens)`
            : `Done! Auto-created ${createdScenes.length} shot(s) with title & dialogue in Shots & Dialogue Editor via ${result.providerUsed} [${result.modelUsed}] (~${result.estimatedTokens} tokens)`,
      });

      if (onLogSpend && activeProvider.costPerUnitUsd > 0) {
        const units = Math.max(0.2, Number((result.estimatedTokens / 1000).toFixed(2)));
        onLogSpend(
          activeProvider.id,
          `Story scene generation (${result.modelUsed})`,
          units
        );
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Unable to connect to selected LLM endpoint.";
      setErrorMsg(msg);
      setProcessStatus({ phase: "error", message: msg });
    } finally {
      setLoading(false);
    }
  };

  const addSceneAfter = (targetId: string | null = activeSceneId) => {
    const refScene = targetId ? scenes.find((s) => s.id === targetId) : undefined;
    const nextNum = scenes.length + 1;
    const stamp = Date.now();
    const newScene: StoryScene = {
      id: `sc-${stamp}-${Math.random().toString(36).slice(2, 5)}`,
      sceneNumber: nextNum,
      shotNumber: refScene?.shotNumber,
      title: refScene?.shotNumber
        ? `Scene ${refScene.shotNumber} · New Shot`
        : `Shot ${nextNum}`,
      location: refScene?.location || audience.environment || "Modern Studio Interior",
      visualPrompt: "Cinematic medium shot, warm rim lighting, shallow depth of field",
      cameraMove: "Slow Dolly In",
      durationSec: 6,
      dialogues: [
        {
          id: `dl-${stamp}`,
          speaker: refScene?.dialogues[0]?.speaker || "Narrator",
          emotion: "Natural",
          language: defaultDialogueLang,
          text:
            defaultDialogueLang === "bn"
              ? "এখানে নতুন শটের সংলাপ লিখুন..."
              : defaultDialogueLang === "hi"
              ? "यहाँ नए शॉट का संवाद लिखें..."
              : audience.ctaText || "Your story begins right here.",
        },
      ],
    };
    insertSceneAfter(targetId, newScene);
  };

  const addScene = () => addSceneAfter(activeSceneId);

  const removeScene = async (id: string) => {
    const target = scenes.find((s) => s.id === id);
    if (!target) return;
    const ok = await confirmOverwrite(true, {
      language,
      bnLabel: `${formatShotLabel(target)} (${target.title})`,
      enLabel: `${formatShotLabel(target)} (${target.title})`,
      bnHint: "না/বাতিল চাপলে এই শটটি ডিলিট হবে না।",
      enHint: "Click Cancel to keep this shot.",
      danger: true,
    });
    if (!ok) return;
    const removedIdx = scenes.findIndex((s) => s.id === id);
    const nextList = reindexScenes(scenes.filter((s) => s.id !== id));
    onChangeScenes(nextList);
    if (activeSceneId === id) {
      const fallback = nextList[Math.min(Math.max(removedIdx, 0), nextList.length - 1)];
      setActiveSceneId(fallback?.id || null);
    }
  };

  const updateScene = (id: string, patch: Partial<StoryScene>) => {
    onChangeScenes(scenes.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const addDialogue = (sceneId: string) => {
    const scene = scenes.find((s) => s.id === sceneId);
    if (!scene) return;
    updateScene(sceneId, {
      dialogues: [
        ...scene.dialogues,
        {
          id: `dl-${Date.now()}`,
          speaker: "Character",
          emotion: "Natural",
          language: defaultDialogueLang,
          text:
            defaultDialogueLang === "bn"
              ? "এখানে বাংলা সংলাপ লিখুন..."
              : defaultDialogueLang === "hi"
              ? "यहाँ हिंदी संवाद लिखें..."
              : "Write spoken line here...",
        },
      ],
    });
  };

  const updateDialogue = (
    sceneId: string,
    dialogueId: string,
    field: "speaker" | "emotion" | "action" | "text" | "language",
    value: string
  ) => {
    const scene = scenes.find((s) => s.id === sceneId);
    if (!scene) return;
    updateScene(sceneId, {
      dialogues: scene.dialogues.map((d) =>
        d.id === dialogueId ? { ...d, [field]: value } : d
      ),
    });
  };

  const removeDialogue = async (sceneId: string, dialogueId: string) => {
    const scene = scenes.find((s) => s.id === sceneId);
    if (!scene) return;
    const line = scene.dialogues.find((d) => d.id === dialogueId);
    const ok = await confirmOverwrite(true, {
      language,
      bnLabel: `${line?.speaker || "সংলাপ"}: "${(line?.text || "").slice(0, 32)}"`,
      enLabel: `${line?.speaker || "Dialogue"}: "${(line?.text || "").slice(0, 32)}"`,
      bnHint: "না/বাতিল চাপলে এই সংলাপ লাইনটি মুছবে না।",
      enHint: "Click Cancel to keep this dialogue line.",
      danger: true,
    });
    if (!ok) return;
    updateScene(sceneId, {
      dialogues: scene.dialogues.filter((d) => d.id !== dialogueId),
    });
  };

  const moveDialogue = (
    sceneId: string,
    dialogueId: string,
    direction: "up" | "down"
  ) => {
    const scene = scenes.find((s) => s.id === sceneId);
    if (!scene) return;
    const idx = scene.dialogues.findIndex((d) => d.id === dialogueId);
    if (idx < 0) return;
    const targetIdx = direction === "up" ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= scene.dialogues.length) return;
    const next = [...scene.dialogues];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    updateScene(sceneId, { dialogues: next });
  };

  const syncDivisionsTiming = (nextScenes: StoryScene[]) => {
    if (!onChangeShotDivisions || shotDivisions.length === 0) return;
    onChangeShotDivisions(recomputeShotDivisionsTiming(shotDivisions, nextScenes));
  };

  const autoCalcShotDuration = (scene: StoryScene) => {
    const est = estimateShotDurationSec(scene);
    const nextScenes = scenes.map((s) => (s.id === scene.id ? { ...s, durationSec: est } : s));
    onChangeScenes(nextScenes);
    syncDivisionsTiming(nextScenes);
    setProcessStatus({
      phase: "ready",
      message:
        language === "bn"
          ? `${formatShotLabel(scene)}-এর টাইম সেট হয়েছে: ${scene.durationSec}s → ${est}s (সিন টোটাল সিঙ্কড)`
          : `Set ${formatShotLabel(scene)} duration: ${scene.durationSec}s → ${est}s (Scene total synced)`,
    });
  };

  const autoCalcSceneDuration = (sceneKey: number) => {
    const oldTotal = scenes
      .filter((s) => (s.shotNumber || 0) === sceneKey)
      .reduce((sum, s) => sum + (Number(s.durationSec) || 0), 0);
    const nextScenes = scenes.map((s) =>
      (s.shotNumber || 0) === sceneKey ? { ...s, durationSec: estimateShotDurationSec(s) } : s
    );
    const newTotal = nextScenes
      .filter((s) => (s.shotNumber || 0) === sceneKey)
      .reduce((sum, s) => sum + (Number(s.durationSec) || 0), 0);
    onChangeScenes(nextScenes);
    syncDivisionsTiming(nextScenes);
    setProcessStatus({
      phase: "ready",
      message:
        language === "bn"
          ? `Scene ${sceneKey}-এর সব শটের টাইম ক্যালকুলেট হয়েছে: ${formatMmSs(oldTotal)} → ${formatMmSs(newTotal)}`
          : `Calculated Scene ${sceneKey} duration: ${formatMmSs(oldTotal)} → ${formatMmSs(newTotal)}`,
    });
  };

  const autoCalcAllDurations = () => {
    const oldTotal = scenes.reduce((sum, s) => sum + (Number(s.durationSec) || 0), 0);
    const nextScenes = scenes.map((s) => ({ ...s, durationSec: estimateShotDurationSec(s) }));
    const newTotal = nextScenes.reduce((sum, s) => sum + (Number(s.durationSec) || 0), 0);
    onChangeScenes(nextScenes);
    syncDivisionsTiming(nextScenes);
    setProcessStatus({
      phase: "ready",
      message:
        language === "bn"
          ? `${nextScenes.length}টি শটের টাইম ও Scene Division প্ল্যান আপডেট হয়েছে: ${formatMmSs(oldTotal)} → ${formatMmSs(newTotal)}`
          : `Updated ${nextScenes.length} shots & Scene Division totals: ${formatMmSs(oldTotal)} → ${formatMmSs(newTotal)}`,
    });
  };

  const handleGenerateSceneLook = async (sceneKey: number) => {
    if (!onChangeShotDivisions) return;
    if (!activeProvider) {
      setErrorMsg(
        language === "bn"
          ? "AI ব্যবহার করতে API Hub থেকে একটি LLM চালু করুন।"
          : "Enable an LLM in API Hub to generate a Scene Look with AI."
      );
      return;
    }
    const div = shotDivisions.find((d) => d.shotNumber === sceneKey);
    const existing = (div?.lookOverride || "").trim();
    if (existing) {
      const ok = await confirmOverwrite(true, {
        language,
        bnLabel: `Scene ${sceneKey}-এর Scene Look Override`,
        enLabel: `Scene Look Override for Scene ${sceneKey}`,
        bnHint: "Cancel চাপলে আগের Scene Look অপরিবর্তিত থাকবে।",
        enHint: "Click Cancel to keep your current Scene Look unchanged.",
      });
      if (!ok) return;
    }
    setAiSceneLookBusyKey(sceneKey);
    setErrorMsg(null);
    try {
      const sceneShots = scenes.filter((s) => (s.shotNumber || 0) === sceneKey);
      const prevDiv = [...shotDivisions]
        .filter((d) => d.shotNumber < sceneKey && (d.lookOverride || "").trim())
        .sort((a, b) => b.shotNumber - a.shotNumber)[0];
      const sceneTextLow = [
        div?.act || "",
        div?.beat || "",
        ...sceneShots.map((s) => `${s.title} ${s.location} ${s.visualPrompt} ${s.dialogues.map((d) => `${d.speaker} ${d.text}`).join(" ")}`),
      ]
        .join(" ")
        .toLowerCase();

      const charPriorLooks: string[] = [];
      const orderedAll = sortScenesByParentGroup(scenes);
      const firstSceneShotIdx = orderedAll.findIndex((s) => (s.shotNumber || 0) === sceneKey);
      const scanLimit = firstSceneShotIdx >= 0 ? firstSceneShotIdx : orderedAll.length;

      for (const c of (audience.characterCards || [])) {
        const nm = (c.name || "").trim();
        if (!nm) continue;
        if (sceneShots.length > 0 && !sceneTextLow.includes(nm.toLowerCase())) continue;
        let lastLook = "";
        let lastFrom = "";
        for (let i = scanLimit - 1; i >= 0; i--) {
          const nb = orderedAll[i];
          const cl = extractCharacterLookClause(nb.lookOverride || "", nm);
          if (cl) {
            lastLook = cl;
            lastFrom = formatShotLabel(nb);
            break;
          }
        }
        if (!lastLook && prevDiv) {
          const cl = extractCharacterLookClause(prevDiv.lookOverride || "", nm);
          if (cl) {
            lastLook = cl;
            lastFrom = `Scene ${prevDiv.shotNumber} Look`;
          }
        }
        if (!lastLook) {
          const bibleLook = [c.ageBuild, c.wardrobe, c.visualSignature].filter(Boolean).join(", ");
          if (bibleLook) {
            lastLook = bibleLook;
            lastFrom = "Production Bible";
          }
        }
        if (lastLook) {
          charPriorLooks.push(`${nm} [Last established in ${lastFrom}]: ${lastLook}`);
        }
      }

      const shotSummary = sceneShots
        .slice(0, 8)
        .map((s) => `- ${formatShotLabel(s)}: ${s.title} | Loc: ${s.location} | Motion: ${s.characterMotion || ""}`)
        .join("\n");

      // Explicitly grab the LAST SHOT of the immediately preceding scene as the starting continuity anchor
      const prevSceneShots = orderedAll.filter((s) => (s.shotNumber || 0) > 0 && (s.shotNumber || 0) < sceneKey);
      const prevSceneLastShot = prevSceneShots.length > 0 ? prevSceneShots[prevSceneShots.length - 1] : undefined;
      const prevSceneLastLook = (prevSceneLastShot?.lookOverride || "").trim() || (prevDiv?.lookOverride || "").trim();

      const ctx = [
        div ? `Target Scene: SCENE ${div.shotNumber} — ${div.act}` : `Target Scene: SCENE ${sceneKey}`,
        div?.beat ? `Scene Story Beat: ${div.beat}` : "",
        existing
          ? `USER-WRITTEN MANUAL SCENE LOOK (PRIMARY AUTHORITY — analyze, preserve EVERY detail, refine & polish into clean English 'Name: ... | Name2: ...'): ${existing}`
          : "",
        prevSceneLastLook
          ? `STARTING CONTINUITY FROM PREVIOUS SCENE'S LAST SHOT [${prevSceneLastShot ? formatShotLabel(prevSceneLastShot) : `Scene ${prevDiv?.shotNumber}`}]: ${prevSceneLastLook}`
          : "",
        charPriorLooks.length > 0 ? `CHARACTER-BY-CHARACTER LAST ESTABLISHED LOOKS:\n${charPriorLooks.join("\n")}` : "",
        shotSummary ? `Shots in this Scene:\n${shotSummary}` : "",
      ]
        .filter(Boolean)
        .join("\n\n");

      const worldDirective = buildWorldEnvironmentDirective(ctx);
      const sysRules = existing
        ? [
            "You are a strict Hollywood costume designer, character visualizer, and continuity supervisor.",
            "MODE: IMPROVE & POLISH USER'S MANUAL SCENE LOOK.",
            "1) Treat the USER-WRITTEN MANUAL SCENE LOOK as your PRIMARY SOURCE OF TRUTH. Analyze it carefully (even if written in Bengali, Hindi, or rough English notes) and preserve 100% of the user's intended outfit, colors, jewelry, physical state, and styling details.",
            "2) Translate/refine it into crisp, production-ready ENGLISH, filling in subtle continuity details from the Previous Scene's Last Shot ONLY where the user did not specify a change.",
            "3) NEVER discard or contradict what the user manually wrote, and NEVER overlap one character's look onto another.",
            "4) ALWAYS format every character separately as: 'Name: <polished look>' joined with ' | ' (e.g., 'Piyali: ... | Ashok: ...').",
            "5) Return ONLY that single concise ENGLISH line (no quotes, no bullets, no markdown, no extra text).",
          ]
        : [
            "You are a strict Hollywood costume designer, character visualizer, and continuity supervisor.",
            "MODE: CONTINUE FROM PREVIOUS SCENE'S LAST SHOT.",
            "1) Copy and carry forward the exact look/wardrobe of every character from the PREVIOUS SCENE'S LAST SHOT as the starting point for THIS Scene.",
            "2) Keep clothing, jewelry, hair, and physical appearance continuous — adjust ONLY what the current Scene Story Beat or shots clearly motivate.",
            "3) NEVER overlap or mix one character's look onto another. ALWAYS format every character separately as: 'Name: <continuous look>' joined with ' | ' (e.g., 'Piyali: ... | Ashok: ...').",
            "4) Return ONLY that single concise ENGLISH line (no quotes, no bullets, no markdown, no extra text).",
          ];
      const res = await generateWithLlm(
        activeProvider,
        [...sysRules, worldDirective].filter(Boolean).join("\n\n"),
        ctx
      );
      const cleanLook = res.text
        .trim()
        .replace(/^["'`]+|["'`]+$/g, "")
        .replace(/^(?:Scene\s*Look\s*(?:\/\s*Wardrobe)?\s*(?:Override)?\s*[:\-–—]\s*)/i, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 480);
      if (cleanLook) {
        updateSceneLookOverride(sceneKey, cleanLook);
        setProcessStatus({
          phase: "ready",
          message:
            language === "bn"
              ? `Scene ${sceneKey}-এর AI Scene Look আপডেট হয়েছে (আগের সিনের সাথে সামঞ্জস্য রেখে)।`
              : `Updated continuous AI Scene Look for Scene ${sceneKey}.`,
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setAiSceneLookBusyKey(null);
    }
  };

  const exportMarkdownScript = () => {
    const lines = [
      `# ${audience.productName || "Untitled Film"} — Script`,
      `Brand: ${audience.brandName || "N/A"} | Audience: ${audience.targetAudience || "N/A"} | Tone: ${audience.tone}`,
      "",
      ...sortScenesByParentGroup(scenes).flatMap((s) => [
        `## ${formatShotLabel(s)}: ${s.title} (${s.durationSec}s)`,
        `- **Location:** ${s.location}`,
        `- **Camera:** ${s.cameraMove}`,
        `- **Visual Prompt:** ${s.visualPrompt}`,
        "",
        ...s.dialogues.map(
          (d) => `**${d.speaker}** (${d.emotion}): ${d.text}`
        ),
        "",
      ]),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "story-script.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 sm:text-2xl">
            {dict.storyTitle}
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-slate-400">
            {dict.storySubtitle}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportMarkdownScript}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-teal-500/50 hover:text-teal-200"
          >
            <Download className="h-3.5 w-3.5" />
            Export .md
          </button>
          <button
            type="button"
            onClick={addScene}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-teal-400"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Shot
          </button>
        </div>
      </div>

      {/* LLM Connector Card */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-teal-400" />
            <h3 className="text-sm font-semibold text-slate-100">
              AI Script Generator (Local & Optional Paid LLMs)
            </h3>
          </div>
          {activeProvider && (
            <span
              className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                activeProvider.tier === "free_local"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-300"
              }`}
            >
              {activeProvider.tier === "free_local"
                ? dict.freeLocalBadge
                : dict.optionalPaidBadge}{" "}
              · {formatRateLabel(activeProvider.costPerUnitUsd, activeProvider.unitLabel, currency)}
            </span>
          )}
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-4">
            <label className="block text-xs font-medium text-slate-300">
              Select LLM Engine
            </label>
            <select
              value={selectedProviderId}
              onChange={(e) => setSelectedProviderId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              {llmProviders.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.tier === "free_local" ? "FREE" : "PAID"})
                </option>
              ))}
            </select>
            {activeProvider && (() => {
              const modelList = availableModels[activeProvider.id] || [];
              const runFetch = async () => {
                setModelBusy(true);
                setErrorMsg(null);
                setProcessStatus({ phase: "working", message: `Connecting to ${activeProvider.name}...` });
                try {
                  const list = await fetchAvailableModels(activeProvider, (m) =>
                    setProcessStatus({ phase: "working", message: m })
                  );
                  setAvailableModels((prev) => ({ ...prev, [activeProvider.id]: list }));
                  setProcessStatus({
                    phase: "ready",
                    message: `Found ${list.length} available model(s) on ${activeProvider.name}. Select one to load.`,
                  });
                } catch (err) {
                  const msg = err instanceof Error ? err.message : String(err);
                  setErrorMsg(msg);
                  setProcessStatus({ phase: "error", message: msg });
                } finally {
                  setModelBusy(false);
                }
              };
              const runLoad = async (targetModel: string) => {
                setModelBusy(true);
                setErrorMsg(null);
                try {
                  const msg = await loadAndActivateModel(activeProvider, targetModel, (m) =>
                    setProcessStatus({ phase: "working", message: m })
                  );
                  onUpdateProviderModel?.(activeProvider.id, targetModel);
                  setProcessStatus({ phase: "ready", message: msg });
                } catch (err) {
                  const msg = err instanceof Error ? err.message : String(err);
                  setErrorMsg(msg);
                  setProcessStatus({ phase: "error", message: msg });
                } finally {
                  setModelBusy(false);
                }
              };
              return (
                <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs text-slate-400">
                  <p className="truncate font-mono text-[11px] text-teal-300">
                    {activeProvider.endpoint}
                  </p>
                  <p className="text-[11px]">
                    Active Model: <span className="font-mono text-slate-200">{activeProvider.model}</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={runFetch}
                      disabled={modelBusy}
                      className="inline-flex items-center gap-1 rounded-md border border-teal-500/40 bg-teal-500/10 px-2 py-1 text-[10.5px] font-semibold text-teal-300 hover:bg-teal-500/20 disabled:opacity-50"
                    >
                      {modelBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                      {language === "bn" ? "মডেল খুঁজুন" : "Fetch Models"}
                    </button>
                    <button
                      type="button"
                      onClick={() => runLoad(activeProvider.model)}
                      disabled={modelBusy || !activeProvider.model.trim()}
                      className="inline-flex items-center gap-1 rounded-md bg-teal-500 px-2 py-1 text-[10.5px] font-semibold text-slate-950 hover:bg-teal-400 disabled:opacity-50"
                    >
                      <Cpu className="h-3 w-3" />
                      {language === "bn" ? "লোড করুন" : "Load Model"}
                    </button>
                  </div>
                  {modelList.length > 0 && (
                    <select
                      value={activeProvider.model}
                      onChange={(e) => runLoad(e.target.value)}
                      className="w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-[11px] text-slate-100 focus:border-teal-500 focus:outline-none"
                    >
                      {!modelList.some((m) => m.id === activeProvider.model) && activeProvider.model && (
                        <option value={activeProvider.model}>{activeProvider.model}</option>
                      )}
                      {modelList.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}{m.details ? ` — ${m.details}` : ""}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              );
            })()}
          </div>

          <div className="space-y-3 lg:col-span-8">
            {shotDivisions.length > 0 && (
              <div className="mb-2 flex flex-wrap items-center gap-2 rounded-xl border border-teal-500/30 bg-slate-950/70 px-2.5 py-1.5">
                <span className="shrink-0 text-[10.5px] font-bold uppercase tracking-wider text-teal-300">
                  {language === "bn" ? "সিন:" : "Scene:"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const idx = shotDivisions.findIndex((x) => x.shotNumber === selectedShotNumber);
                    const prev = shotDivisions[idx > 0 ? idx - 1 : shotDivisions.length - 1];
                    setSelectedShotNumber(prev.shotNumber);
                    setPromptInput(
                      `Shot ${prev.shotNumber} (${prev.timecode}, ${prev.durationSec}s) — ${prev.act}. Camera: ${prev.camera}. Beat: ${prev.beat}`
                    );
                  }}
                  title="Previous Shot"
                  className="rounded-md border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:border-teal-500/60 hover:text-teal-200"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <select
                  value={selectedShotNumber || shotDivisions[0].shotNumber}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    setSelectedShotNumber(num);
                    const sh = shotDivisions.find((x) => x.shotNumber === num);
                    if (sh) {
                      setPromptInput(
                        `Scene ${sh.shotNumber} (${sh.timecode}, ${sh.durationSec}s) — ${sh.act}. Camera: ${sh.camera}. Beat: ${sh.beat}`
                      );
                    }
                  }}
                  className="min-w-[200px] flex-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-semibold text-slate-100"
                >
                  {shotDivisions.map((sh) => {
                    const count = scenes.filter((sc) => sc.shotNumber === sh.shotNumber).length;
                    return (
                      <option key={sh.shotNumber} value={sh.shotNumber}>
                        SCENE {sh.shotNumber} · {sh.timecode} · {sh.act} ({count} {count === 1 ? "shot" : "shots"} · plan ~{sh.suggestedScenes || 3} shots)
                      </option>
                    );
                  })}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const idx = shotDivisions.findIndex((x) => x.shotNumber === selectedShotNumber);
                    const next = shotDivisions[idx >= 0 && idx < shotDivisions.length - 1 ? idx + 1 : 0];
                    setSelectedShotNumber(next.shotNumber);
                    setPromptInput(
                      `Shot ${next.shotNumber} (${next.timecode}, ${next.durationSec}s) — ${next.act}. Camera: ${next.camera}. Beat: ${next.beat}`
                    );
                  }}
                  title="Next Scene"
                  className="rounded-md border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:border-teal-500/60 hover:text-teal-200"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleGenerateAllShotsToScenes}
                  title={language === "bn" ? "সব সিন ও শট/ফ্রেম অটোমেটিক তৈরি করুন" : "Auto-generate all Scenes, Shots & Frames"}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500"
                >
                  <Sparkles className="h-3 w-3" />
                  {language === "bn" ? `সব (${shotDivisions.length})` : `All (${shotDivisions.length})`}
                </button>
              </div>
            )}

            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <span className="text-[10.5px] font-semibold text-slate-400">
                {language === "bn" ? "স্যাম্পল প্রম্পট:" : "Sample Prompts:"}
              </span>
              {SAMPLE_CREATIVE_PROMPTS.map((sp, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setPromptInput(sp.text)}
                  className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10.5px] font-semibold text-slate-300 hover:border-teal-500/60 hover:text-teal-200"
                >
                  {sp.label}
                </button>
              ))}
            </div>

            <label className="block text-xs font-medium text-slate-300">
              Creative Prompt
            </label>
            <textarea
              rows={3}
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-teal-500 focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleGenerate}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-teal-400 disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {loading ? (language === "bn" ? "শট তৈরি হচ্ছে..." : "Generating Shots...") : (language === "bn" ? "প্রম্পট থেকে শট + ডায়লগ জেনারেট" : "Generate Shots + Dialogue")}
              </button>
              <button
                type="button"
                onClick={() => handleCreateSceneForShot(activeShot)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/60 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25"
              >
                <Plus className="h-3.5 w-3.5" />
                {activeShot
                  ? language === "bn"
                    ? `Scene ${activeShot.shotNumber}-এর শট + ডায়লগ তৈরি`
                    : `Create Shot + Dialogue (Scene ${activeShot.shotNumber})`
                  : language === "bn"
                  ? "প্রম্পট থেকে শট + ডায়লগ তৈরি"
                  : "Create Shot + Dialogue from Prompt"}
              </button>
              <span className="text-[11px] text-slate-500">
                Supports LM Studio (localhost:1234/v1) & Ollama (localhost:11434/v1)
              </span>
            </div>
          </div>
        </div>

        {processStatus && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-xl border px-3 py-2 font-mono text-[11.5px] ${
              processStatus.phase === "error"
                ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
                : processStatus.phase === "ready"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-teal-500/30 bg-teal-500/10 text-teal-200"
            }`}
          >
            {processStatus.phase === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : processStatus.phase === "ready" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
            )}
            <span>{processStatus.message}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}


      </div>

      {/* Split-Screen: Scenes & Dialogue (LEFT) | Sticky Master Storyboard Live Preview (RIGHT) */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* LEFT: Editable Scenes & Multi-Language Dialogue */}
        <div className="space-y-4 xl:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-300">
                {language === "bn"
                  ? "শট ও ডায়লগ এডিটর"
                  : "Shots & Dialogue Editor"}
              </span>
              <button
                type="button"
                onClick={addScene}
                title={
                  language === "bn"
                    ? "হাইলাইট করা শটের ঠিক পরেই নতুন শট যোগ করুন"
                    : "Insert a new shot right after the highlighted shot"
                }
                className="inline-flex items-center gap-1 rounded-md bg-teal-500 px-2 py-0.5 text-[10.5px] font-bold text-slate-950 transition hover:bg-teal-400"
              >
                <Plus className="h-3 w-3" />
                {language === "bn" ? "নতুন শট (পরে)" : "Add Shot After"}
              </button>
              {groupedScenes.length > 1 && (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setAllGroupsCollapsed(false)}
                    className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10px] font-semibold text-slate-300 hover:border-teal-500/50 hover:text-teal-200"
                  >
                    {language === "bn" ? "সব খুলুন" : "Expand All"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllGroupsCollapsed(true)}
                    className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10px] font-semibold text-slate-300 hover:border-teal-500/50 hover:text-teal-200"
                  >
                    {language === "bn" ? "সব গোটান" : "Collapse All"}
                  </button>
                  <button
                    type="button"
                    disabled={scenes.length === 0}
                    onClick={autoCalcAllDurations}
                    className="rounded-md border border-cyan-500/45 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                    title={
                      language === "bn"
                        ? "সব শটের ডায়লগ ও ভিজ্যুয়াল দেখে টাইম ক্যালকুলেট করুন এবং Scene Division প্ল্যানে টোটাল সিঙ্ক করুন"
                        : "Calculate realistic durations for all shots & sync totals back to Scene Division Plan"
                    }
                  >
                    {language === "bn"
                      ? `⏱ সব টাইম (${formatMmSs(scenes.reduce((s, x) => s + (Number(x.durationSec) || 0), 0))})`
                      : `⏱ Calc All Time (${formatMmSs(scenes.reduce((s, x) => s + (Number(x.durationSec) || 0), 0))})`}
                  </button>
                  <button
                    type="button"
                    disabled={bibleSyncCandidates.length === 0}
                    onClick={openBibleSyncModal}
                    className="rounded-md border border-amber-500/45 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                    title={
                      language === "bn"
                        ? "Production Bible-এর নতুন ড্রেস/জুয়েলারি/প্রপস/লাইটিং আগের শটে নন-ডেস্ট্রাক্টিভভাবে সিঙ্ক করুন"
                        : "Sync updated Production Bible details into matching shots non-destructively"
                    }
                  >
                    {language === "bn"
                      ? `Sync Bible (${bibleSyncCandidates.length})`
                      : `Sync Bible → Shots (${bibleSyncCandidates.length})`}
                  </button>
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-400">
                {language === "bn" ? "ডায়লগ ভাষা:" : "Dialogue Lang:"}
              </span>
              {(
                [
                  { id: "bn", label: "বাংলা" },
                  { id: "hi", label: "हिन्दी" },
                  { id: "en", label: "English" },
                  { id: "multi", label: "Multi" },
                ] as { id: "en" | "bn" | "hi" | "multi"; label: string }[]
              ).map((lg) => (
                <button
                  key={lg.id}
                  type="button"
                  onClick={() => setDefaultDialogueLang(lg.id)}
                  className={`rounded-md border px-2 py-0.5 font-semibold transition ${
                    defaultDialogueLang === lg.id
                      ? "border-amber-400/70 bg-amber-500/20 text-amber-200"
                      : "border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {lg.label}
                </button>
              ))}
            </div>
          </div>

          {/* Reusable Datalists for Guided Manual Editing */}
          <datalist id="ss-speaker-list">
            {bibleCharacterNames.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          <datalist id="ss-env-list">
            {Array.from(new Set([...bibleEnvironmentNames, ...EXTERIOR_LOCATION_PRESETS])).map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          <datalist id="ss-emotion-list">
            {EMOTION_TONE_PRESETS.map((tName) => (
              <option key={tName} value={tName} />
            ))}
          </datalist>
          <datalist id="ss-motion-list">
            {CHARACTER_MOTION_PRESETS.map((mp) => (
              <option key={mp.value} value={mp.value}>
                {mp.bn}
              </option>
            ))}
          </datalist>

          {/* Scene-wise Collapsible Grouping */}
          <div className="space-y-3">
            {groupedScenes.map((group) => {
              const isCollapsed = Boolean(collapsedSceneKeys[group.key]);
              const hasActiveChild = group.items.some((it) => it.scene.id === activeSceneId);
              return (
                <div
                  key={`scene-grp-${group.key}`}
                  className={`overflow-hidden rounded-2xl border transition ${
                    hasActiveChild
                      ? "border-teal-500/50 bg-slate-900/40"
                      : "border-slate-800 bg-slate-900/30"
                  }`}
                >
                  {/* Group Header (Double-Line: full title on Row 1, action toolbar on Row 2) */}
                  <div
                    onClick={() => toggleSceneGroup(group.key)}
                    className="cursor-pointer bg-slate-950/60 hover:bg-slate-900/80"
                  >
                    {/* Row 1: Scene Title (single-line compact when collapsed, full wrap when expanded) */}
                    <div className={`flex justify-between gap-2 px-4 ${isCollapsed ? "items-center py-2" : "items-start pt-2.5 pb-1.5"}`}>
                      <div className="flex min-w-0 flex-1 items-start gap-2">
                        {isCollapsed ? (
                          <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        ) : (
                          <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" />
                        )}
                        <span className="mt-0.5 shrink-0 rounded bg-amber-500/20 px-2 py-0.5 font-mono text-[10.5px] font-bold text-amber-300">
                          {group.key > 0 ? `SCENE ${group.key}` : "GENERAL"}
                        </span>
                        <span className={`min-w-0 flex-1 text-xs font-bold leading-snug text-slate-100 ${isCollapsed ? "truncate" : "break-words"}`}>
                          {group.title}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <span className="shrink-0 whitespace-nowrap rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-300">
                          {group.items.length} {language === "bn" ? "শট" : group.items.length === 1 ? "shot" : "shots"} · {group.totalDur}s
                        </span>
                        {isCollapsed && group.key > 0 && (
                          <>
                            <span className="shrink-0 whitespace-nowrap rounded border border-cyan-500/35 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-cyan-200">
                              ⏱ {formatMmSs(group.totalDur)}
                            </span>
                            {(() => {
                              const div = shotDivisions.find((d) => d.shotNumber === group.key);
                              const hasSceneOv = Boolean((div?.lookOverride || "").trim());
                              return hasSceneOv ? (
                                <span
                                  className="shrink-0 whitespace-nowrap rounded border border-fuchsia-500/50 bg-fuchsia-500/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-fuchsia-200"
                                  title={div?.lookOverride || ""}
                                >
                                  👗 {language === "bn" ? "লুক" : "Look"}
                                </span>
                              ) : null;
                            })()}
                          </>
                        )}
                      </div>
                    </div>
                    {/* Row 2: Left-aligned Scene Action Toolbar (visible only when expanded) */}
                    {!isCollapsed && (
                    <div className="flex flex-wrap items-center justify-start gap-1.5 border-t border-slate-800/60 bg-slate-950/35 px-4 py-1.5">
                      {group.key > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            autoCalcSceneDuration(group.key);
                          }}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 text-[10px] font-semibold text-cyan-200 transition hover:bg-cyan-500/20"
                          title={
                            language === "bn"
                              ? "এই সিনের সব শটের ডায়লগ/অ্যাকশন দেখে টাইম ক্যালকুলেট ও Scene Division-এ সিঙ্ক করুন"
                              : "Auto-calculate all shot durations in this scene & sync total to Scene Division Plan"
                          }
                        >
                          {language === "bn"
                            ? `⏱ টাইম (${formatMmSs(group.totalDur)})`
                            : `⏱ Time (${formatMmSs(group.totalDur)})`}
                        </button>
                      )}
                      {group.key > 0 && onChangeShotDivisions && (() => {
                        const div = shotDivisions.find((d) => d.shotNumber === group.key);
                        const hasSceneOv = Boolean((div?.lookOverride || "").trim());
                        return (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenSceneLookKey((prev) => {
                                const nextOpen = prev === group.key ? null : group.key;
                                if (nextOpen !== null && !hasSceneOv && group.key > 1) {
                                  const orderedPrev = sortScenesByParentGroup(scenes).filter(
                                    (s) => (s.shotNumber || 0) > 0 && (s.shotNumber || 0) < group.key
                                  );
                                  const lastPrevShot = orderedPrev[orderedPrev.length - 1];
                                  const prevDivFallback = [...shotDivisions]
                                    .filter((d) => d.shotNumber < group.key && (d.lookOverride || "").trim())
                                    .sort((a, b) => b.shotNumber - a.shotNumber)[0];
                                  const startLook =
                                    (lastPrevShot?.lookOverride || "").trim() ||
                                    (prevDivFallback?.lookOverride || "").trim();
                                  if (startLook) {
                                    updateSceneLookOverride(group.key, startLook);
                                  }
                                }
                                return nextOpen;
                              });
                            }}
                            className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold ${
                              hasSceneOv
                                ? "border-fuchsia-500/60 bg-fuchsia-500/15 text-fuchsia-200"
                                : "border-slate-700 bg-slate-900/90 text-slate-300 hover:border-fuchsia-500/40 hover:text-fuchsia-200"
                            }`}
                            title={
                              language === "bn"
                                ? "এই সিনের সব শটের জন্য পোশাক/লুক ওভাররাইড সেট করুন"
                                : "Set Scene-level Wardrobe / Look Override for all shots in this scene"
                            }
                          >
                            👗 {hasSceneOv ? (language === "bn" ? "লুক সেট" : "Look Set") : (language === "bn" ? "সিন লুক" : "Scene Look")}
                          </button>
                        );
                      })()}
                      {(() => {
                        const groupIds = group.items.map((x) => x.scene.id);
                        const allGroupCollapsed =
                          groupIds.length > 0 && groupIds.every((id) => Boolean(collapsedShotIds[id]));
                        return (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setGroupShotsCollapsed(group.key, groupIds, !allGroupCollapsed);
                            }}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/90 px-2 py-1 text-[10.5px] font-semibold text-slate-200 hover:border-teal-500/50 hover:text-teal-200"
                            title={
                              allGroupCollapsed
                                ? language === "bn"
                                  ? "এই সিনের সব শট খুলুন"
                                  : "Expand all shots in this scene"
                                : language === "bn"
                                ? "এই সিনের সব শট ছোট করুন"
                                : "Collapse all shots in this scene"
                            }
                          >
                            {allGroupCollapsed ? (
                              <ChevronDown className="h-3 w-3 text-teal-300" />
                            ) : (
                              <ChevronRight className="h-3 w-3 text-slate-400" />
                            )}
                            {allGroupCollapsed
                              ? language === "bn" ? "সব খুলুন" : "Expand All"
                              : language === "bn" ? "সব ছোট" : "Collapse All"}
                          </button>
                        );
                      })()}
                      <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        addSceneToGroup(group.key);
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-1 text-[10.5px] font-bold text-emerald-200 hover:bg-emerald-500/25"
                      title={
                        language === "bn"
                          ? "এই সিনের ভেতরেই নতুন শট যোগ করুন"
                          : "Add a new shot inside this scene"
                      }
                    >
                      <Plus className="h-3 w-3" />
                      {language === "bn" ? "শট যোগ" : "Add Shot"}
                      </button>
                    </div>
                    )}
                  </div>

                  {/* Scene-level Look / Wardrobe Override Bar */}
                  {openSceneLookKey === group.key && group.key > 0 && onChangeShotDivisions && (() => {
                    const div = shotDivisions.find((d) => d.shotNumber === group.key);
                    const val = div?.lookOverride || "";
                    return (
                      <div
                        className="flex flex-nowrap items-center gap-1.5 overflow-x-auto border-b border-fuchsia-500/25 bg-fuchsia-950/20 px-3 py-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="shrink-0 whitespace-nowrap text-[10.5px] font-bold text-fuchsia-200">
                          {language === "bn" ? "সিন লুক:" : "Scene Look:"}
                        </span>
                        <input
                          type="text"
                          value={val}
                          onChange={(e) => updateSceneLookOverride(group.key, e.target.value)}
                          placeholder={
                            language === "bn"
                              ? "যেমন: Piyali: বেনারসি শাড়ি... | Ashok: কুর্তা..."
                              : "e.g. Piyali: ... | Ashok: ..."
                          }
                          className="min-w-[120px] flex-1 rounded-lg border border-fuchsia-500/35 bg-slate-950 px-2.5 py-1 text-xs text-fuchsia-100 focus:border-fuchsia-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={aiSceneLookBusyKey === group.key}
                          onClick={() => void handleGenerateSceneLook(group.key)}
                          className="shrink-0 whitespace-nowrap rounded-lg border border-purple-500/40 bg-purple-500/15 px-2 py-1 text-[10.5px] font-semibold text-purple-200 transition hover:bg-purple-500/25 disabled:opacity-50"
                          title={
                            language === "bn"
                              ? "আগের সিন ও ক্যারেক্টারের ফিজিক্যাল অ্যাপিয়ারেন্সের সাথে সামঞ্জস্য রেখে AI দিয়ে Scene Look তৈরি করুন (ওভারল্যাপ ছাড়াই)"
                              : "Generate continuous, non-overlapping per-character Scene Look with AI"
                          }
                        >
                          {aiSceneLookBusyKey === group.key ? "..." : "✨ AI"}
                        </button>
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) updateSceneLookOverride(group.key, e.target.value);
                          }}
                          className="w-[140px] shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[10.5px] text-slate-200"
                        >
                          <option value="">{language === "bn" ? "লুক প্রিসেট..." : "Look Preset..."}</option>
                          {LOOK_OVERRIDE_PRESETS.map((p, pi) => (
                            <option key={pi} value={p.value}>{language === "bn" ? p.bn : p.en}</option>
                          ))}
                        </select>
                        {val && (
                          <button
                            type="button"
                            onClick={() => updateSceneLookOverride(group.key, "")}
                            className="shrink-0 whitespace-nowrap rounded-lg border border-slate-700 px-2 py-1 text-[10px] font-semibold text-slate-300 hover:border-rose-500/40 hover:text-rose-300"
                          >
                            {language === "bn" ? "ক্লিয়ার" : "Clear"}
                          </button>
                        )}
                      </div>
                    );
                  })()}

                  {/* Group Body */}
                  {!isCollapsed && (
                    <div className="space-y-3 p-3">
                      {group.items.map(({ scene, idx }, localIdx) => {
                        const localShotNum = shotLabelMap[scene.id]?.localShotNum ?? localIdx + 1;
                        const isActive = activeSceneId === scene.id;
                        const isAiBusy = aiShotBusyId === scene.id;
                        const isShotCollapsed = Boolean(collapsedShotIds[scene.id]);
                        return (
                          <div
                            key={scene.id}
                            ref={(el) => {
                              cardRefs.current[scene.id] = el;
                            }}
                            onClick={() => setActiveSceneId(scene.id)}
                            onFocusCapture={() => setActiveSceneId(scene.id)}
                            className={`rounded-2xl border p-4 transition-all duration-150 ${
                              isActive
                                ? "border-teal-400/90 bg-slate-900/95 ring-2 ring-teal-500/35 shadow-lg shadow-teal-950/40"
                                : "border-slate-800 bg-slate-900/60 hover:border-slate-700"
                            }`}
                          >
                            {/* Shot Header — Clean, zero overflow */}
                            <div className={`${isShotCollapsed ? "" : "mb-3"} flex flex-wrap items-center justify-between gap-2`}>
                              <div className="flex min-w-0 flex-1 items-center gap-2">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleShotCollapsed(scene.id);
                                  }}
                                  className="flex h-7 w-6 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-teal-300"
                                  title={
                                    isShotCollapsed
                                      ? language === "bn" ? "শট খুলুন" : "Expand shot"
                                      : language === "bn" ? "শট ছোট করুন" : "Collapse shot"
                                  }
                                >
                                  {isShotCollapsed ? (
                                    <ChevronRight className="h-4 w-4" />
                                  ) : (
                                    <ChevronDown className="h-4 w-4" />
                                  )}
                                </button>
                                <span
                                  title={`Scene ${group.key > 0 ? group.key : 1} · Shot ${localShotNum} (ID #${scene.sceneNumber})`}
                                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                                    isActive
                                      ? "bg-teal-500 text-slate-950"
                                      : "bg-teal-500/15 text-teal-300"
                                  }`}
                                >
                                  {localShotNum}
                                </span>
                                {isActive && (
                                  <span className="shrink-0 rounded bg-teal-500/20 px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-wider text-teal-300">
                                    {language === "bn" ? "অ্যাক্টিভ" : "ACTIVE"}
                                  </span>
                                )}
                                <input
                                  type="text"
                                  value={scene.title}
                                  onChange={(e) =>
                                    updateScene(scene.id, { title: e.target.value })
                                  }
                                  className="min-w-[120px] flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-semibold text-slate-100 hover:border-slate-700 focus:border-teal-500 focus:bg-slate-950 focus:outline-none"
                                />
                              </div>

                              <div className="flex shrink-0 flex-nowrap items-center gap-1.5">
                                <div className="inline-flex items-center rounded-lg border border-slate-800 bg-slate-950/90 p-0.5">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      moveSceneByDelta(scene.id, -1);
                                    }}
                                    className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-teal-300 disabled:cursor-not-allowed disabled:opacity-30"
                                    title={language === "bn" ? "শট উপরে নিন" : "Move shot up"}
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === scenes.length - 1}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      moveSceneByDelta(scene.id, 1);
                                    }}
                                    className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-teal-300 disabled:cursor-not-allowed disabled:opacity-30"
                                    title={language === "bn" ? "শট নিচে নিন" : "Move shot down"}
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    addSceneAfter(scene.id);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-500/10 px-2 py-1 text-[10.5px] font-semibold text-teal-200 hover:bg-teal-500/20"
                                  title={
                                    language === "bn"
                                      ? "এই শটের ঠিক পরেই নতুন শট যোগ করুন"
                                      : "Insert new shot right after this shot"
                                  }
                                >
                                  <Plus className="h-3 w-3" />
                                  <span className="hidden sm:inline">
                                    {language === "bn" ? "পরে" : "After"}
                                  </span>
                                </button>
                                <span className="ml-0.5 text-[11px] text-slate-400">Dur:</span>
                                <input
                                  type="number"
                                  min={2}
                                  max={120}
                                  value={scene.durationSec}
                                  onChange={(e) =>
                                    updateScene(scene.id, {
                                      durationSec: Math.max(2, Number(e.target.value) || 5),
                                    })
                                  }
                                  className="w-12 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-1 text-center text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void removeScene(scene.id);
                                  }}
                                  className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
                                  title={language === "bn" ? "শট ডিলিট করুন" : "Delete shot"}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>

                            {!isShotCollapsed && (
                              <>
                            {/* Row 1: Location | Compact AI Quick Actions */}
                            <div className="grid gap-3 sm:grid-cols-12">
                              <div className="min-w-0 sm:col-span-7">
                                <label className="mb-1 block text-xs text-slate-400">
                                  {language === "bn" ? "Location (লোকেশন)" : "Location"}
                                </label>
                                <input
                                  type="text"
                                  list="ss-env-list"
                                  value={scene.location}
                                  onChange={(e) =>
                                    updateScene(scene.id, { location: e.target.value })
                                  }
                                  className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                                />
                              </div>
                              <div className="min-w-0 sm:col-span-5">
                                <label className="mb-1 block text-xs text-slate-400">
                                  {language === "bn" ? "AI কুইক অ্যাকশন" : "AI Quick Action"}
                                </label>
                                <select
                                  value=""
                                  disabled={isAiBusy}
                                  onChange={(e) => {
                                    const val = e.target.value as
                                      | ""
                                      | "suggest_title"
                                      | "suggest_location"
                                      | "suggest_camera"
                                      | "suggest_motion"
                                      | "suggest_look"
                                      | "polish_visual"
                                      | "polish_dialogue"
                                      | "suggest_duration"
                                      | "split_shot";
                                    if (!val) return;
                                    e.target.value = "";
                                    void handleQuickAiShotAction(scene, val);
                                  }}
                                  className="w-full min-w-0 rounded-lg border border-purple-500/40 bg-purple-500/15 px-2.5 py-2 text-xs font-semibold text-purple-200 focus:border-purple-400 focus:outline-none disabled:opacity-50"
                                  title={language === "bn" ? "কুইক AI অ্যাকশন" : "Quick AI Action"}
                                >
                                  <option value="">{isAiBusy ? "AI Working..." : "✨ AI Assistant..."}</option>
                                  <option value="suggest_title">
                                    {language === "bn" ? "১. Shot Title (AI)" : "1. Shot Title (AI)"}
                                  </option>
                                  <option value="suggest_location">
                                    {language === "bn" ? "২. Location (AI)" : "2. Location (AI)"}
                                  </option>
                                  <option value="suggest_camera">
                                    {language === "bn" ? "৩. Camera Move (AI)" : "3. Camera Move (AI)"}
                                  </option>
                                  <option value="suggest_motion">
                                    {language === "bn" ? "৪. Character Motion (AI)" : "4. Character Motion (AI)"}
                                  </option>
                                  <option value="suggest_look">
                                    {language === "bn" ? "৫. Look / Wardrobe (AI)" : "5. Look / Wardrobe (AI)"}
                                  </option>
                                  <option value="polish_visual">
                                    {language === "bn" ? "৬. Visual Prompt (EN)" : "6. Visual Prompt (EN)"}
                                  </option>
                                  <option value="polish_dialogue">
                                    {language === "bn" ? "৭. Dialogue Flow (AI)" : "7. Dialogue Flow (AI)"}
                                  </option>
                                  <option value="suggest_duration">
                                    {language === "bn" ? "৮. Duration টাইম (AI)" : "8. Duration Time (AI)"}
                                  </option>
                                  <option value="split_shot">
                                    {language === "bn" ? "✂ ২টি সাব-শটে ভাগ করুন" : "✂ Split into 2 Sub-Shots"}
                                  </option>
                                </select>
                              </div>
                            </div>

                            {/* Row 2: Camera Move (own clean row) + Active Preset stays selected */}
                            <div className="mt-3">
                              <label className="mb-1 block text-xs text-slate-400">
                                {language === "bn" ? "Camera Move (ক্যামেরা অ্যাঙ্গেল)" : "Camera Move"}
                              </label>
                              <div className="grid gap-2 sm:grid-cols-12">
                                <input
                                  type="text"
                                  value={scene.cameraMove}
                                  onChange={(e) =>
                                    updateScene(scene.id, { cameraMove: e.target.value })
                                  }
                                  placeholder="e.g. Slow Dolly Push-In"
                                  className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-teal-500 focus:outline-none sm:col-span-6"
                                />
                                <select
                                  value={
                                    CAMERA_MOVE_PRESETS.some((cp) => cp.value === scene.cameraMove)
                                      ? scene.cameraMove
                                      : ""
                                  }
                                  onChange={(e) => {
                                    if (!e.target.value) return;
                                    updateScene(scene.id, { cameraMove: e.target.value });
                                  }}
                                  className="w-full min-w-0 rounded-lg border border-teal-500/40 bg-slate-900 px-2.5 py-2 text-xs font-semibold text-teal-200 focus:border-teal-400 focus:outline-none sm:col-span-6"
                                >
                                  <option value="">
                                    {language === "bn"
                                      ? "কাস্টম / প্রিসেট বেছে নিন..."
                                      : "Custom / Pick preset..."}
                                  </option>
                                  {CAMERA_MOVE_GROUPS.map((grp) => (
                                    <optgroup
                                      key={grp.id}
                                      label={language === "bn" ? grp.labelBn : grp.labelEn}
                                    >
                                      {CAMERA_MOVE_PRESETS.filter((cp) => cp.category === grp.id).map((cp) => (
                                        <option key={cp.value} value={cp.value}>
                                          {cp.value} — {cp.bn}
                                        </option>
                                      ))}
                                    </optgroup>
                                  ))}
                                </select>
                              </div>
                            </div>

                            {/* Row 2B: Character Motion / Acting / Pose (below Camera Move) */}
                            <div className="mt-3">
                              <label className="mb-1 block text-xs text-slate-400">
                                {language === "bn"
                                  ? "Character Motion / Acting (ক্যারেক্টার মোশন ও অ্যাক্টিং)"
                                  : "Character Motion / Acting / Pose"}
                              </label>
                              <div className="grid gap-2 sm:grid-cols-12">
                                <input
                                  type="text"
                                  list="ss-motion-list"
                                  value={scene.characterMotion || ""}
                                  onChange={(e) =>
                                    updateScene(scene.id, { characterMotion: e.target.value })
                                  }
                                  placeholder={
                                    language === "bn"
                                      ? "যেমন: Reclining on Couch / Walking / Fighting..."
                                      : "e.g. Reclining on Couch, Walking, Fighting..."
                                  }
                                  className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-teal-500 focus:outline-none sm:col-span-6"
                                />
                                <select
                                  value={
                                    CHARACTER_MOTION_PRESETS.some((mp) => mp.value === (scene.characterMotion || ""))
                                      ? (scene.characterMotion || "")
                                      : ""
                                  }
                                  onChange={(e) => {
                                    if (!e.target.value) return;
                                    updateScene(scene.id, { characterMotion: e.target.value });
                                  }}
                                  className="w-full min-w-0 rounded-lg border border-emerald-500/40 bg-slate-900 px-2.5 py-2 text-xs font-semibold text-emerald-200 focus:border-emerald-400 focus:outline-none sm:col-span-6"
                                >
                                  <option value="">
                                    {language === "bn"
                                      ? "কাস্টম / মোশন প্রিসেট বেছে নিন..."
                                      : "Custom / Pick character motion..."}
                                  </option>
                                  {CHARACTER_MOTION_GROUPS.map((grp) => (
                                    <optgroup
                                      key={grp.id}
                                      label={language === "bn" ? grp.labelBn : grp.labelEn}
                                    >
                                      {CHARACTER_MOTION_PRESETS.filter((mp) => mp.category === grp.id).map((mp) => (
                                        <option key={mp.value} value={mp.value}>
                                          {mp.value} — {mp.bn}
                                        </option>
                                      ))}
                                    </optgroup>
                                  ))}
                                </select>
                              </div>
                            </div>

                            {/* Row 3: Full-width Visual Prompt TextArea (+ additive Visual Cue picker) */}
                            {/* Shot-level Look / Wardrobe Override (optional: overrides Scene/Global Bible) */}
                            <div className="mt-2.5">
                              <div className="mb-1 flex items-center justify-between gap-2">
                                <label className="text-[11px] font-medium text-fuchsia-300/90">
                                  {language === "bn"
                                    ? "Look / Wardrobe Override (ঐচ্ছিক — শুধু এই শটের জন্য)"
                                    : "Look / Wardrobe Override (optional — this shot only)"}
                                </label>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={isAiBusy}
                                    onClick={() => void handleQuickAiShotAction(scene, "suggest_look")}
                                    className="rounded border border-purple-500/35 bg-purple-500/15 px-2 py-0.5 text-[10px] font-semibold text-purple-200 transition hover:bg-purple-500/25 disabled:opacity-50"
                                    title={
                                      language === "bn"
                                        ? "শটের কন্টেক্সট বুঝে AI দিয়ে Look / Wardrobe জেনারেট করুন"
                                        : "Generate a shot-specific Look / Wardrobe override with AI"
                                    }
                                  >
                                    {isAiBusy
                                      ? language === "bn" ? "তৈরি হচ্ছে..." : "Generating..."
                                      : language === "bn" ? "✨ AI লুক" : "✨ AI Look"}
                                  </button>
                                  {(scene.lookOverride || "").trim() && (
                                    <button
                                      type="button"
                                      onClick={() => updateScene(scene.id, { lookOverride: undefined })}
                                      className="text-[10px] text-slate-400 hover:text-rose-300"
                                    >
                                      {language === "bn" ? "রিসেট" : "Reset to Scene/Global"}
                                    </button>
                                  )}
                                </div>
                              </div>
                              <div className="grid gap-2 sm:grid-cols-12">
                                <input
                                  type="text"
                                  value={scene.lookOverride || ""}
                                  onChange={(e) =>
                                    updateScene(scene.id, {
                                      lookOverride: e.target.value || undefined,
                                    })
                                  }
                                  placeholder={
                                    language === "bn"
                                      ? "ফাঁকা রাখলে Scene / Global Bible থেকে লুক নেবে..."
                                      : "Leave blank to inherit Scene / Global Bible look..."
                                  }
                                  className="w-full min-w-0 rounded-lg border border-fuchsia-500/25 bg-slate-950 px-2.5 py-1.5 text-xs text-fuchsia-100 placeholder:text-slate-600 focus:border-fuchsia-400 focus:outline-none sm:col-span-7"
                                />
                                <select
                                  value=""
                                  onChange={(e) => {
                                    if (!e.target.value) return;
                                    updateScene(scene.id, { lookOverride: e.target.value });
                                  }}
                                  className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-[11px] text-slate-300 focus:border-fuchsia-400 focus:outline-none sm:col-span-5"
                                >
                                  <option value="">
                                    {language === "bn" ? "কাস্টম / লুক প্রিসেট..." : "Keep default / Pick look..."}
                                  </option>
                                  {LOOK_OVERRIDE_PRESETS.map((p, pi) => (
                                    <option key={pi} value={p.value}>
                                      {language === "bn" ? p.bn : p.en}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            <div className="mt-3">
                              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                                <label className="text-xs text-slate-400">
                                  {language === "bn"
                                    ? "Visual Prompt (ইংরেজি ভিজ্যুয়াল বিবরণ)"
                                    : "Visual Prompt (English Visual Description)"}
                                </label>
                                <select
                                  value=""
                                  onChange={(e) => {
                                    const cue = e.target.value;
                                    if (!cue) return;
                                    const base = (scene.visualPrompt || "").trim();
                                    if (base.toLowerCase().includes(cue.toLowerCase())) {
                                      e.target.value = "";
                                      return;
                                    }
                                    const sep = base && !base.endsWith(".") && !base.endsWith(",") ? ", " : base ? " " : "";
                                    updateScene(scene.id, { visualPrompt: `${base}${sep}${cue}` });
                                    e.target.value = "";
                                  }}
                                  className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10.5px] font-semibold text-amber-200 focus:border-amber-400 focus:outline-none"
                                >
                                  <option value="">
                                    {language === "bn" ? "+ লাইটিং/মুড কিউ যোগ" : "+ Add Visual Cue"}
                                  </option>
                                  {VISUAL_CUE_PRESETS.map((vc) => (
                                    <option key={vc.label} value={vc.cue}>
                                      {vc.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <textarea
                                rows={3}
                                value={scene.visualPrompt}
                                onChange={(e) =>
                                  updateScene(scene.id, { visualPrompt: e.target.value })
                                }
                                placeholder="Describe framing, lighting, character action, mood, and environment in English..."
                                className="w-full min-w-0 resize-y rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs leading-relaxed text-slate-100 focus:border-teal-500 focus:outline-none"
                              />
                            </div>

                            {/* Dialogues */}
                            <div className="mt-3 space-y-2 border-t border-slate-800 pt-3">
                              <div className="flex items-center justify-between">
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                                  <MessageSquare className="h-3.5 w-3.5 text-teal-400" />
                                  {language === "bn" ? "Dialogue Flow (সংলাপ)" : "Dialogue Flow"}
                                </span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => autoCalcShotDuration(scene)}
                                    className="rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-[10.5px] font-semibold text-cyan-200 transition hover:bg-cyan-500/20"
                                    title={
                                      language === "bn"
                                        ? "এই শটের ডায়লগ ও মোশন দেখে টাইম ডিউরেশন অটো-সেট করুন"
                                        : "Auto-calculate & set this shot's duration from dialogue & action"
                                    }
                                  >
                                    {language === "bn"
                                      ? `⏱ টাইম সেট (${scene.durationSec}s)`
                                      : `⏱ Auto Time (${scene.durationSec}s)`}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => addDialogue(scene.id)}
                                    className="text-xs font-semibold text-teal-300 hover:text-teal-200"
                                  >
                                    + Add Line
                                  </button>
                                </div>
                              </div>
                              {scene.dialogues.map((line, dIdx) => (
                                <div
                                  key={line.id}
                                  className="grid gap-2 rounded-xl border border-slate-800/80 bg-slate-950/80 p-2.5 sm:grid-cols-12"
                                >
                                  <input
                                    type="text"
                                    list="ss-speaker-list"
                                    value={line.speaker}
                                    onChange={(e) =>
                                      updateDialogue(scene.id, line.id, "speaker", e.target.value)
                                    }
                                    className="w-full min-w-0 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1.5 text-xs font-semibold text-teal-200 sm:col-span-2"
                                    placeholder="Speaker"
                                    title={language === "bn" ? "চরিত্রের নাম (ড্রপডাউন বা ম্যানুয়াল)" : "Speaker name (dropdown or manual)"}
                                  />
                                  <input
                                    type="text"
                                    list="ss-emotion-list"
                                    value={line.emotion}
                                    onChange={(e) =>
                                      updateDialogue(scene.id, line.id, "emotion", e.target.value)
                                    }
                                    className="w-full min-w-0 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1.5 text-xs text-slate-300 sm:col-span-2"
                                    placeholder="Tone / Emotion"
                                    title={language === "bn" ? "কণ্ঠের ভাব / টোন (ড্রপডাউন বা ম্যানুয়াল)" : "Voice tone / emotion (dropdown or manual)"}
                                  />
                                  <select
                                    value={line.language || defaultDialogueLang}
                                    onChange={(e) =>
                                      updateDialogue(scene.id, line.id, "language", e.target.value)
                                    }
                                    title="Dialogue Language"
                                    className="w-full min-w-0 rounded-lg border border-slate-800 bg-slate-900 px-1 py-1.5 text-[11px] font-semibold text-amber-300 sm:col-span-2"
                                  >
                                    <option value="bn">বাংলা</option>
                                    <option value="hi">हिन्दी</option>
                                    <option value="en">EN</option>
                                    <option value="multi">Multi</option>
                                  </select>
                                  <input
                                    type="text"
                                    list="ss-motion-list"
                                    value={line.action || ""}
                                    onChange={(e) =>
                                      updateDialogue(scene.id, line.id, "action", e.target.value)
                                    }
                                    className="w-full min-w-0 rounded-lg border border-emerald-500/30 bg-slate-900 px-2.5 py-1.5 text-xs text-emerald-200 sm:col-span-6"
                                    placeholder={
                                      language === "bn" ? "মোশন / অ্যাক্টিং..." : "Motion / Acting..."
                                    }
                                    title={
                                      language === "bn"
                                        ? "এই সংলাপের সময় ক্যারেক্টার কী করছে (ড্রপডাউন বা ম্যানুয়াল)"
                                        : "Character motion / acting during this line (dropdown or manual)"
                                    }
                                  />
                                  <textarea
                                    rows={2}
                                    value={line.text}
                                    onChange={(e) =>
                                      updateDialogue(scene.id, line.id, "text", e.target.value)
                                    }
                                    className="min-h-[40px] w-full min-w-0 resize-y rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs leading-relaxed text-slate-100 focus:border-teal-500/70 focus:outline-none sm:col-span-11"
                                    placeholder={
                                      (line.language || defaultDialogueLang) === "bn"
                                        ? "বাংলা সংলাপ লিখুন..."
                                        : (line.language || defaultDialogueLang) === "hi"
                                        ? "हिंदी संवाद लिखें..."
                                        : "Dialogue line..."
                                    }
                                    title={
                                      language === "bn"
                                        ? "নিচের কোণা টেনে বড় বা ছোট করুন"
                                        : "Drag bottom corner to resize"
                                    }
                                  />
                                  <div className="flex flex-row items-center justify-end gap-1 self-start sm:col-span-1 sm:flex-col sm:justify-start">
                                    <button
                                      type="button"
                                      disabled={dIdx === 0}
                                      onClick={() => moveDialogue(scene.id, line.id, "up")}
                                      className="flex h-5 w-6 items-center justify-center rounded border border-slate-700/80 bg-slate-900 text-slate-300 transition hover:border-teal-500/60 hover:text-teal-300 disabled:cursor-not-allowed disabled:opacity-30"
                                      title={language === "bn" ? "সংলাপটি উপরে নিন" : "Move dialogue up"}
                                    >
                                      <ArrowUp className="h-3 w-3" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={dIdx === scene.dialogues.length - 1}
                                      onClick={() => moveDialogue(scene.id, line.id, "down")}
                                      className="flex h-5 w-6 items-center justify-center rounded border border-slate-700/80 bg-slate-900 text-slate-300 transition hover:border-teal-500/60 hover:text-teal-300 disabled:cursor-not-allowed disabled:opacity-30"
                                      title={language === "bn" ? "সংলাপটি নিচে নিন" : "Move dialogue down"}
                                    >
                                      <ArrowDown className="h-3 w-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void removeDialogue(scene.id, line.id)}
                                      className="flex h-5 w-6 items-center justify-center rounded border border-transparent text-slate-500 transition hover:border-rose-500/40 hover:text-rose-400"
                                      title={language === "bn" ? "লাইন ডিলিট করুন" : "Remove line"}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT: Sticky Live Master Storyboard Preview (HTML / Raw MD Code) */}
        <div className="xl:col-span-6 xl:sticky xl:top-3 xl:self-start">
          {/* Scenes & Dialogue Flow */}
      {/* Master Storyboard Markdown Blueprint Toggle & Live Preview (v1.0.31) */}
      <div className="rounded-2xl border border-teal-500/30 bg-slate-900/75 p-3">
        <div className="flex flex-nowrap items-center justify-between gap-2 overflow-x-auto pb-1">
          <div className="flex shrink-0 items-center gap-1.5">
            <h3 className="text-xs font-bold tracking-wide text-teal-300 sm:text-sm">
              {language === "bn" ? "মাস্টার স্টোরিবোর্ড" : "Master Storyboard"}
            </h3>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-300">
              {scenes.length}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <div className="inline-flex rounded-lg border border-slate-700 bg-slate-950 p-0.5">
              <button
                type="button"
                onClick={() => {
                  setShowStoryboardMd(true);
                  setMdViewMode("html");
                }}
                title="Live HTML Preview"
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[10.5px] font-bold transition ${
                  showStoryboardMd && mdViewMode === "html"
                    ? "bg-teal-500 text-slate-950"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Eye className="h-3 w-3" />
                HTML
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowStoryboardMd(true);
                  setMdViewMode("code");
                }}
                title="Raw Markdown Code (.md)"
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[10.5px] font-bold transition ${
                  showStoryboardMd && mdViewMode === "code"
                    ? "bg-teal-500 text-slate-950"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Code2 className="h-3 w-3" />
                MD
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(storyboardMd).catch(() => {});
                setMdStatus(language === "bn" ? "কপি হয়েছে!" : "Copied!");
              }}
              title="Copy storyboard.md"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-[10.5px] font-semibold text-slate-200 hover:border-teal-500/60"
            >
              <Copy className="h-3 w-3" />
              <span className="hidden sm:inline">{language === "bn" ? "কপি" : "Copy"}</span>
            </button>
            <button
              type="button"
              onClick={() => { void handleSaveMdToDisk(); }}
              title={activeProjectPath && isTauriRuntime() ? "Save storyboard.md to Disk" : "Download storyboard.md"}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1.5 text-[10.5px] font-bold text-white hover:bg-emerald-500"
            >
              <Download className="h-3 w-3" />
              <span className="hidden sm:inline">{activeProjectPath && isTauriRuntime() ? "Save" : ".md"}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowStoryboardMd((v) => !v)}
              title={showStoryboardMd ? "Hide Preview" : "Show Preview"}
              className="rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-300 hover:border-teal-500/60"
            >
              {showStoryboardMd ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
        {mdStatus && (
          <p className="mt-1 font-mono text-[10.5px] text-emerald-300">{mdStatus}</p>
        )}
        {showStoryboardMd && (
          <div className="mt-2">
            {mdViewMode === "html" ? (
              <div
                ref={storyboardPreviewRef}
                className="storyboard-html-preview max-h-[calc(100vh-160px)] overflow-auto rounded-xl border border-slate-800 bg-slate-950/95 p-4 text-[13px] leading-relaxed"
                dangerouslySetInnerHTML={{
                  __html: renderMarkdownToHtml(storyboardMd),
                }}
              />
            ) : (
              <pre className="max-h-[calc(100vh-160px)] overflow-auto whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-200">
                {storyboardMd}
              </pre>
            )}
          </div>
        )}
      </div>
        </div>
      </div>
      {/* Non-Destructive Production Bible -> Shots Sync Modal */}
      {syncModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => setSyncModalOpen(false)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-amber-500/40 bg-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-amber-200">
                  {language === "bn"
                    ? "Production Bible → আগের শট সিঙ্ক (প্রিভিউ)"
                    : "Sync Production Bible → Existing Shots"}
                </h3>
                <p className="mt-1 text-[11px] text-slate-400">
                  {language === "bn"
                    ? "আপনার আগের Visual Prompt, ডায়লগ বা ক্যামেরা মুভ ডিলিট হবে না—শুধু নিচের টিক দেওয়া শটগুলোতে নতুন [Bible Lock: ...] ক্লজ নিরাপদভাবে আপডেট হবে (Ctrl+Z দিয়ে আনডু করা যাবে)।"
                    : "Existing visual prompts, dialogues, and camera moves stay untouched—only the [Bible Lock: ...] tag is cleanly updated on checked shots (Undo via Ctrl+Z)."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSyncModalOpen(false)}
                className="rounded-lg border border-slate-700 px-2 py-1 text-xs text-slate-300 hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            <div className="flex items-center justify-between border-b border-slate-800/80 bg-slate-950/60 px-5 py-2 text-[11px]">
              <span className="text-slate-300">
                {language === "bn"
                  ? `সিলেক্টেড: ${Object.values(selectedSyncIds).filter(Boolean).length} / ${bibleSyncCandidates.length}`
                  : `Selected: ${Object.values(selectedSyncIds).filter(Boolean).length} / ${bibleSyncCandidates.length}`}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next: Record<string, boolean> = {};
                    bibleSyncCandidates.forEach((c) => (next[c.scene.id] = true));
                    setSelectedSyncIds(next);
                  }}
                  className="font-semibold text-teal-300 hover:underline"
                >
                  {language === "bn" ? "সব সিলেক্ট" : "Select All"}
                </button>
                <span className="text-slate-600">|</span>
                <button
                  type="button"
                  onClick={() => setSelectedSyncIds({})}
                  className="font-semibold text-slate-400 hover:underline"
                >
                  {language === "bn" ? "সব বাদ" : "Clear All"}
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto px-5 py-3">
              {bibleSyncCandidates.map(({ scene: sc, label, match }) => {
                const checked = Boolean(selectedSyncIds[sc.id]);
                return (
                  <label
                    key={sc.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-xs transition-colors ${
                      checked
                        ? "border-amber-500/45 bg-amber-500/5"
                        : "border-slate-800 bg-slate-950/50 opacity-75"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setSelectedSyncIds((prev) => ({
                          ...prev,
                          [sc.id]: e.target.checked,
                        }))
                      }
                      className="mt-0.5 h-4 w-4 shrink-0 accent-amber-400"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-teal-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-teal-300">
                          {label}
                        </span>
                        <span className="truncate font-semibold text-slate-100">
                          {sc.title}
                        </span>
                        {match.overrideSource !== "none" && (
                          <span className="rounded border border-fuchsia-500/40 bg-fuchsia-500/15 px-1.5 py-0.5 text-[9.5px] font-bold text-fuchsia-200">
                            ⚡ {match.overrideSource === "shot" ? "Shot Override" : "Scene Override"}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {match.characters.map((ch) => (
                          <span
                            key={`c-${ch}`}
                            className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-200"
                          >
                            👤 {ch}
                          </span>
                        ))}
                        {match.environments.map((ev) => (
                          <span
                            key={`e-${ev}`}
                            className="rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[10px] text-sky-200"
                          >
                            📍 {ev}
                          </span>
                        ))}
                        {match.props.map((pr) => (
                          <span
                            key={`p-${pr}`}
                            className="rounded border border-purple-500/30 bg-purple-500/10 px-1.5 py-0.5 text-[10px] text-purple-200"
                          >
                            🎯 {pr}
                          </span>
                        ))}
                      </div>
                      <p className="line-clamp-2 text-[10.5px] leading-relaxed text-slate-400">
                        {match.lockClause}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-800 px-5 py-3">
              <button
                type="button"
                onClick={() => setSyncModalOpen(false)}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800"
              >
                {language === "bn" ? "বাতিল" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={applyBibleSync}
                className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
              >
                {language === "bn"
                  ? `সিঙ্ক করুন (${Object.values(selectedSyncIds).filter(Boolean).length})`
                  : `Apply Sync (${Object.values(selectedSyncIds).filter(Boolean).length})`}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
