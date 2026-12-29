import { confirmOverwrite } from "../utils/contentGuard";
import React, { useState } from "react";
import {
  Users,
  MapPin,
  Package,
  GitBranch,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Sparkles,
  RotateCcw,
} from "lucide-react";
import {
  AudienceProfile,
  CharacterCard,
  EnvironmentCard,
  Language,
  PlotBeat,
  PlotBeatType,
  PropCard,
} from "../types/studio";

export interface ProductionBiblePanelProps {
  profile: AudienceProfile;
  language: Language;
  onChange: (next: AudienceProfile) => void;
}

type BibleTab = "characters" | "environments" | "props" | "plot";


const PLOT_BEAT_SUGGESTIONS: { labelEn: string; labelBn: string; title: string; summary: string }[] = [
  { labelEn: "Opening Hook (Visual Mystery)", labelBn: "ওপেনিং হুক (রহস্যময় শুরু)", title: "Opening Hook", summary: "A gripping visual moment introduces the world, tone, and protagonist's quiet tension." },
  { labelEn: "Inciting Incident (Life Changes)", labelBn: "মূল ঘটনা (গল্পের মোড় শুরু)", title: "Inciting Incident", summary: "An unexpected call, letter, or encounter shatters the protagonist's routine." },
  { labelEn: "Romantic Spark / First Meeting", labelBn: "রোমান্টিক প্রথম দেখা", title: "First Meeting", summary: "Two worlds collide with an unspoken spark and lingering eye contact." },
  { labelEn: "Rising Conflict / Obstacle", labelBn: "সংঘাত ও বাধা বৃদ্ধি", title: "Rising Conflict", summary: "Stakes escalate as opposing goals, misunderstanding, or external pressure mounts." },
  { labelEn: "Secret Reveal / Betrayal Twist", labelBn: "গোপন সত্য / বিশ্বাসঘাতকতা", title: "Shocking Twist", summary: "A buried truth or betrayal surfaces, flipping everything the audience believed." },
  { labelEn: "Midpoint Reversal", labelBn: "মিডপয়েন্ট পরিবর্তন", title: "Midpoint Shift", summary: "A bold decision or irreversible event forces the lead to change strategy." },
  { labelEn: "Dark Night of the Soul", labelBn: "গভীর সংকট ও হতাশা", title: "Lowest Point", summary: "Alone and defeated, the protagonist confronts their deepest fear before rising again." },
  { labelEn: "Final Showdown / Climax", labelBn: "চূড়ান্ত সংঘাত / ক্লাইম্যাক্স", title: "Final Climax", summary: "Everything converges in a high-stakes emotional or physical confrontation." },
  { labelEn: "Emotional Resolution / Ending", labelBn: "আবেগঘন সমাপ্তি", title: "Resolution", summary: "The conflict settles into warmth, acceptance, and a memorable final image." },
  { labelEn: "Cliffhanger Ending (Sequel Hook)", labelBn: "ক্লিফহ্যাঙ্গার সমাপ্তি", title: "Cliffhanger", summary: "A subtle last-second clue leaves the door wide open for the next chapter." },
];

const BEAT_META: Record<PlotBeatType, { labelEn: string; labelBn: string; cls: string }> = {
  beginning: { labelEn: "Beginning", labelBn: "শুরু (Beginning)", cls: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" },
  conflict: { labelEn: "Conflict", labelBn: "দ্বন্দ্ব (Conflict)", cls: "border-amber-500/40 bg-amber-500/10 text-amber-300" },
  twist: { labelEn: "Twist", labelBn: "মোড় (Twist)", cls: "border-cyan-500/40 bg-cyan-500/10 text-cyan-300" },
  climax: { labelEn: "Climax", labelBn: "ক্লাইম্যাক্স (Climax)", cls: "border-rose-500/40 bg-rose-500/10 text-rose-300" },
  ending: { labelEn: "Ending", labelBn: "শেষ (Ending)", cls: "border-indigo-500/40 bg-indigo-500/10 text-indigo-300" },
};

function ensureInitialBeats(profile: AudienceProfile): PlotBeat[] {
  if (Array.isArray(profile.plotBeats) && profile.plotBeats.length >= 2) {
    return profile.plotBeats;
  }
  const raw = (profile.plotFlow || "").trim();
  const segments = raw
    ? raw.split(/\s*(?:->|→)\s*/).map((s) => s.trim()).filter(Boolean)
    : [];
  if (segments.length >= 2) {
    return segments.map((seg, i) => {
      const type: PlotBeatType =
        i === 0
          ? "beginning"
          : i === segments.length - 1
          ? "ending"
          : /climax|ক্লাইম্যাক্স/i.test(seg)
          ? "climax"
          : /twist|মোড়/i.test(seg)
          ? "twist"
          : "conflict";
      return {
        id: `beat-init-${i}`,
        type,
        title: seg.split(":")[0]?.slice(0, 28) || BEAT_META[type].labelEn,
        summary: seg.includes(":") ? seg.split(":").slice(1).join(":").trim() : seg,
      };
    });
  }
  return [
    { id: "beat-beg", type: "beginning", title: "Beginning", summary: "" },
    { id: "beat-conf-1", type: "conflict", title: "Conflict 1", summary: "" },
    { id: "beat-end", type: "ending", title: "Ending", summary: "" },
  ];
}

const BACKUP_STORAGE_KEY = "afas_concept_backup_before_sample_v1";

function buildSampleBible(bn: boolean): Partial<AudienceProfile> {
  return {
    productName: bn ? "রাতের শেষ ট্রাম" : "The Midnight Tram",
    filmGenre: "Mystery Drama",
    storyLanguage: bn ? "bn" : "en",
    storyOverview: bn
      ? "গভীর বৃষ্টির রাতে কলকাতার পুরোনো ট্রাম ডিপোতে সাংবাদিক অর্জুন এমন একটি ছেঁড়া যাত্রী-তালিকা খুঁজে পায়, যেখানে আগামীকাল ঘটতে চলা ঘটনার ইঙ্গিত লেখা আছে। ইতিহাসের গবেষক মীরাকে সাথে নিয়ে তাকে ভোরের আগেই সত্যটা খুঁজে বের করতে হবে।"
      : "On a rainy midnight at an old Kolkata tram depot, journalist Arjun discovers a torn passenger manifest that hints at tomorrow's events. With archivist Mira, he must uncover the truth before dawn.",
    characterCount: 3,
    characterCards: [
      {
        id: "sample-char-1",
        name: bn ? "অর্জুন (Arjun)" : "Arjun",
        ageBuild: "29, lean, alert posture, light stubble",
        wardrobe: "dark olive rain jacket over white cotton shirt, worn leather satchel",
        personality: "curious, restless, empathetic investigative journalist",
        visualSignature: "vintage steel-rimmed glasses, wet tousled black hair",
      },
      {
        id: "sample-char-2",
        name: bn ? "মীরা (Mira)" : "Mira",
        ageBuild: "26, slim, composed, expressive dark eyes",
        wardrobe: "muted mustard handloom saree, dark indigo shawl",
        personality: "calm, sharp archivist who notices hidden details",
        visualSignature: "braided hair with a small silver hairpin, brass wristwatch",
      },
      {
        id: "sample-char-3",
        name: bn ? "সেনবাবু (Sen)" : "Sen",
        ageBuild: "64, slightly stooped, weathered kind face",
        wardrobe: "faded khaki tram-driver uniform, wool muffler",
        personality: "quiet retired driver guarding a decades-old secret",
        visualSignature: "silver mustache, chipped enamel pocket badge",
      },
    ],
    environmentCards: [
      {
        id: "sample-env-1",
        name: bn ? "পুরোনো ট্রাম ডিপো (Old Tram Depot)" : "Old Kolkata Tram Depot",
        timeOfDay: "Midnight (11:30 PM)",
        weatherMood: "Light monsoon rain, drifting mist",
        lightingDetails: "Warm amber sodium streetlamps reflecting off wet cobblestones, deep cyan shadows",
      },
      {
        id: "sample-env-2",
        name: bn ? "বইয়ের আর্কাইভ রুম (Heritage Archive)" : "Heritage Archive Room",
        timeOfDay: "Pre-dawn (3:45 AM)",
        weatherMood: "Quiet, dusty, still air",
        lightingDetails: "Single green-shaded banker lamp over wooden desk, tall shadowed bookshelves",
      },
    ],
    propCards: [
      {
        id: "sample-prop-1",
        name: bn ? "ছেঁড়া যাত্রী-তালিকা (Passenger Manifest)" : "Torn Passenger Manifest",
        materialColor: "yellowed archival paper, faded blue fountain ink",
        conditionEra: "1978 vintage, water-stained edges, folded twice",
        usedBy: bn ? "অর্জুন ও মীরা" : "Arjun & Mira",
      },
      {
        id: "sample-prop-2",
        name: bn ? "পিতলের লণ্ঠন (Brass Lantern)" : "Brass Lantern",
        materialColor: "aged brass metal, soot-smudged glass chimney",
        conditionEra: "well-used, warm flickering wick",
        usedBy: bn ? "সেনবাবু" : "Sen",
      },
      {
        id: "sample-prop-3",
        name: bn ? "পুরোনো পকেট ঘড়ি (Pocket Watch)" : "Vintage Pocket Watch",
        materialColor: "tarnished silver, cracked glass dial",
        conditionEra: "hands frozen at 11:42",
        usedBy: bn ? "অর্জুন" : "Arjun",
      },
    ],
    plotBeats: [
      {
        id: "sample-beat-beg",
        type: "beginning",
        title: bn ? "শুরু — ফাঁকা ট্রাম" : "Beginning — Empty Tram",
        summary: bn
          ? "বৃষ্টির রাতে শেষ ট্রামটা যাত্রী ছাড়াই ডিপোতে থামে; অর্জুন সিটের নিচে ছেঁড়া যাত্রী-তালিকাটা পায়।"
          : "During a monsoon night, the last tram rolls in empty; Arjun finds a torn manifest beneath the seat.",
      },
      {
        id: "sample-beat-c1",
        type: "conflict",
        title: bn ? "দ্বন্দ্ব ১ — অচেনা তারিখ" : "Conflict 1 — Tomorrow's Date",
        summary: bn
          ? "মীরার সাথে মিলিয়ে দেখা যায় তালিকার তারিখগুলো আগামীকালের—একটা নাম অর্জুনের নিজেরও!"
          : "Checking the ledger with Mira reveals the entries are dated tomorrow—including Arjun's own name.",
      },
      {
        id: "sample-beat-tw",
        type: "twist",
        title: bn ? "মোড় — সেনবাবুর লণ্ঠন" : "Twist — The Lantern Key",
        summary: bn
          ? "সেনবাবু স্বীকার করেন, ১৯৭৮ সালের হারিয়ে যাওয়া ট্রামের ঘড়িটাই এই তালিকার আসল সূত্র।"
          : "Sen admits the frozen 1978 pocket watch is the key connecting both timelines.",
      },
      {
        id: "sample-beat-cl",
        type: "climax",
        title: bn ? "ক্লাইম্যাক্স — ভোরের মুখোমুখি" : "Climax — Depot Standoff",
        summary: bn
          ? "ভোরের প্রথম ঘণ্টার ঠিক আগে ডিপোর গেটে অর্জুনকে ঠিক করতে হবে—সত্য প্রকাশ করবে নাকি নীরব থাকবে।"
          : "Moments before the dawn bell at the depot gate, Arjun must choose whether to expose the truth.",
      },
      {
        id: "sample-beat-end",
        type: "ending",
        title: bn ? "শেষ — ভোরের আলো" : "Ending — First Light",
        summary: bn
          ? "বৃষ্টি থেমে যায়। অর্জুন নোটবুকটা বন্ধ করে ভোরের শহরে সত্যটা ছড়িয়ে দেওয়ার সিদ্ধান্ত নেয়।"
          : "The rain clears as Arjun steps into dawn light, ready to publish the real story.",
      },
    ],
  };
}


interface PresetGroup {
  labelEn: string;
  labelBn: string;
  options: { value: string; bn: string }[];
}

const ENV_TIME_GROUPS: PresetGroup[] = [
  {
    labelEn: "Daylight (Morning → Noon)",
    labelBn: "দিনের আলো (ভোর → দুপুর)",
    options: [
      { value: "Pre-dawn (4:30 AM)", bn: "ভোরের আগে / আধো অন্ধকার" },
      { value: "Early Morning / Dawn", bn: "সকাল / ভোরের নরম আলো" },
      { value: "Crisp Mid-Morning", bn: "উজ্জ্বল সকাল" },
      { value: "Bright Noon / Midday", bn: "কড়া দুপুর" },
      { value: "Late Afternoon", bn: "বিকেলের নরম রোদ" },
    ],
  },
  {
    labelEn: "Golden / Blue Hour",
    labelBn: "সন্ধ্যা ও গোধূলি",
    options: [
      { value: "Golden Hour / Sunset", bn: "গোধূলি / সোনালী সূর্যাস্ত" },
      { value: "Dusk / Twilight", bn: "সন্ধ্যা নামার মুহূর্ত" },
      { value: "Blue Hour (Evening)", bn: "নীল সন্ধ্যা (আর্কিটেকচার/শহর)" },
    ],
  },
  {
    labelEn: "Night & Late Night",
    labelBn: "রাত ও গভীর রাত",
    options: [
      { value: "Night (8:00–10:30 PM)", bn: "রাত (সাধারণ)" },
      { value: "Midnight (12:00 AM)", bn: "মধ্যরাত" },
      { value: "Late Night (2:00–3:30 AM)", bn: "গভীর নিঝুম রাত" },
      { value: "Neon City Night", bn: "নিয়ন আলোর শহর রাত" },
    ],
  },
  {
    labelEn: "Timeless / Indoor Studio",
    labelBn: "সময়-নিরপেক্ষ / ইনডোর",
    options: [
      { value: "Timeless Indoor (Controlled Light)", bn: "নিয়ন্ত্রিত ইনডোর আলো" },
      { value: "Overcast Flat Day", bn: "মেঘলা দিনের সমান আলো" },
    ],
  },
];

const ENV_WEATHER_MOOD_GROUPS: PresetGroup[] = [
  {
    labelEn: "Cozy, Romantic & Calm",
    labelBn: "শান্ত, রোমান্টিক ও ঘরোয়া",
    options: [
      { value: "Calm, Warm & Intimate", bn: "শান্ত, উষ্ণ ও ঘরোয়া" },
      { value: "Natural Cool & Quiet", bn: "ঠান্ডা, নীরব ও স্বাভাবিক" },
      { value: "Dreamy Soft Breeze", bn: "স্বপ্নিল হালকা বাতাস" },
      { value: "Clear Pleasant Weather", bn: "পরিষ্কার ও মনোরম আবহাওয়া" },
    ],
  },
  {
    labelEn: "Rain, Fog & Monsoon",
    labelBn: "বৃষ্টি, কুয়াশা ও বর্ষা",
    options: [
      { value: "Light Monsoon Rain & Mist", bn: "হালকা বর্ষার বৃষ্টি ও কুয়াশা" },
      { value: "Heavy Storm & Lightning", bn: "প্রবল ঝড়-বৃষ্টি ও বজ্রপাত" },
      { value: "Dense Morning Fog / Haze", bn: "ঘন সকালের কুয়াশা" },
      { value: "After-Rain Wet Reflections", bn: "বৃষ্টির পর ভেজা প্রতিফলন" },
    ],
  },
  {
    labelEn: "Dramatic, Tense & Dark",
    labelBn: "উত্তেজনাপূর্ণ, অন্ধকার ও নাটকীয়",
    options: [
      { value: "Moody, Tense & Suspenseful", bn: "রহস্যময় ও টানটান উত্তেজনা" },
      { value: "Cold, Lonely & Melancholic", bn: "শীতল, নিঃসঙ্গ ও বিষণ্ণ" },
      { value: "Overcast & Gloomy", bn: "মেঘলা ও গুমোট" },
    ],
  },
  {
    labelEn: "Urban, Outdoor & Action",
    labelBn: "শহর, বাইরের জগৎ ও অ্যাকশন",
    options: [
      { value: "Busy, Energetic Urban Vibe", bn: "ব্যস্ত ও প্রাণবন্ত শহর" },
      { value: "Dusty Golden Heat / Summer", bn: "ধুলোময় গরম দুপুর / গ্রীষ্ম" },
      { value: "Windy & High-Energy Action", bn: "ঝড়ো বাতাস ও গতিশীল অ্যাকশন" },
      { value: "Snowy / Winter Chill", bn: "তুষারাবৃত / কনকনে শীত" },
    ],
  },
  {
    labelEn: "Atmospheric & Cinema Weather",
    labelBn: "সিনেম্যাটিক আবহাওয়া ও মুড",
    options: [
      { value: "Neon cyberpunk rain glistening on wet asphalt streets", bn: "নিওন ভেজা রাস্তা ও রাতের বৃষ্টি" },
      { value: "Heavy monsoon downpour with rolling thunder and mist", bn: "প্রবল বর্ষা, মেঘ ও কুয়াশা" },
      { value: "Warm golden desert dust haze with drifting particles", bn: "মরুভূমির সোনালি ধূলিঝড় ও আবছা আলো" },
      { value: "Crisp winter snowfall with soft breath vapor in the air", bn: "শীতের তুষারপাত ও ঠান্ডা কুয়াশা" },
      { value: "Quiet humid summer dusk with cicadas and warm breeze", bn: "গ্রীষ্মের নীরব স্নিগ্ধ সন্ধ্যা" },
    ],
  },
];

const ENV_LIGHTING_SET_GROUPS: PresetGroup[] = [
  {
    labelEn: "Warm Indoor & Bedroom / Home",
    labelBn: "ঘরোয়া ও ইনডোর লাইটিং",
    options: [
      { value: "Low-key warm bedside lamp glow, soft deep shadows", bn: "বেডসাইড ল্যাম্পের নরম আলো ও ছায়া" },
      { value: "Soft warm tungsten ceiling lights, cozy wooden textures", bn: "হালকা হলুদ ঘরোয়া আলো ও কাঠের সেট" },
      { value: "Candlelight flicker, intimate amber highlights, dark corners", bn: "মোমবাতির কাঁপা আলো ও রোমান্টিক ছায়া" },
      { value: "Single window sunlight beams, gentle dust motes in air", bn: "জানালা দিয়ে ঢোকা একচিলতে রোদ" },
    ],
  },
  {
    labelEn: "Cinematic / Moody / Thriller",
    labelBn: "সিনেম্যাটিক, রহস্য ও ড্রামা",
    options: [
      { value: "High-contrast chiaroscuro lighting, sharp teal-amber split", bn: "উচ্চ-কনট্রাস্ট ড্রামাটিক নীল-হলুদ আলো" },
      { value: "Cool moonlight through blinds casting striped shadows", bn: "পর্দার ফাঁক দিয়ে আসা চাঁদের আলো" },
      { value: "Single overhead spotlight, atmospheric haze, dark backdrop", bn: "ওপর থেকে পড়া সিঙ্গেল স্পটলাইট" },
    ],
  },
  {
    labelEn: "Office, Corporate & City Exterior",
    labelBn: "অফিস, বিল্ডিং ও শহরের আলো",
    options: [
      { value: "Clean natural daylight through floor-to-ceiling glass walls", bn: "অফিসের বড় কাঁচের জানালা দিয়ে দিনের আলো" },
      { value: "Crisp modern architectural lighting, glass & steel reflections", bn: "আধুনিক কর্পোরেট বিল্ডিং ও কাঁচের প্রতিফলন" },
      { value: "Warm amber sodium streetlamps reflecting off wet asphalt", bn: "রাস্তার সোডিয়াম ল্যাম্প ও ভেজা পিচের ছায়া" },
      { value: "Vibrant neon signage & car headlights in misty night air", bn: "রাতের শহরের নিয়ন আলো ও গাড়ির হেডলাইট" },
    ],
  },
  {
    labelEn: "Natural Outdoor & Action",
    labelBn: "প্রকৃতি ও বড় অ্যাকশন সেট",
    options: [
      { value: "Golden hour warm backlight, soft cinematic lens flare", bn: "গোধূলির ব্যাকলাইট ও নরম লেন্স ফ্লেয়ার" },
      { value: "Overcast diffused daylight, natural balanced colors", bn: "মেঘলা দিনের নরম সমান আলো" },
      { value: "Dramatic rim lighting, volumetric smoke & dynamic dust", bn: "হিরো রিম লাইট, ধোঁয়া ও অ্যাকশন পরিবেশ" },
    ],
  },
  {
    labelEn: "Dramatic & Practical Cinema Lighting",
    labelBn: "ড্রামাটিক ও প্র্যাক্টিক্যাল সিনেমা লাইটিং",
    options: [
      { value: "Volumetric fog light shafts streaming through tall windows", bn: "জানালা দিয়ে কুয়াশার ভেতর আলোর রশ্মি" },
      { value: "Warm practical tungsten desk lamp with deep noir shadows", bn: "টেবিল ল্যাম্পের উষ্ণ আলো ও গভীর ছায়া" },
      { value: "Candlelit warm flickering shadows across faces and walls", bn: "মোমবাতির কাঁপতে থাকা উষ্ণ আলো" },
      { value: "Harsh overhead office fluorescent lights with cool green cast", bn: "অফিসের তীব্র ফ্লুরোসেন্ট সাদা আলো" },
      { value: "Dappled golden sunlight filtering through dense forest leaves", bn: "গাছের পাতার ফাঁক দিয়ে পড়া রোদ" },
      { value: "Silvery moonlit rim light outlining silhouettes in darkness", bn: "চাঁদের রূপালি রিম লাইট ও সিলুয়েট" },
    ],
  },
];

const CHAR_AGE_BUILD_GROUPS: PresetGroup[] = [
  {
    labelEn: "Women — Young & Adult (Beauty & Build)",
    labelBn: "মহিলা — তরুণী ও প্রাপ্তবয়স্ক (সৌন্দর্য ও গড়ন)",
    options: [
      { value: "23, beautiful young Bengali woman, slim graceful posture, expressive eyes", bn: "২৩, সুন্দরী বাঙালি তরুণী, ছিপছিপে ও মায়াবী চোখ" },
      { value: "26, stunning Indian woman, natural radiant glow, poised hourglass silhouette", bn: "২৬, অপরূপা ভারতীয় নারী, উজ্জ্বল ত্বক ও সুগঠিত গড়ন" },
      { value: "28, athletic fit woman, confident upright stance, sharp elegant features", bn: "২৮, ফিট অ্যাথলেটিক নারী, আত্মবিশ্বাসী ভঙ্গি" },
      { value: "30, petite charming woman, soft warm smile, delicate graceful frame", bn: "৩০, মিষ্টি কোমল গড়নের নারী, স্নিগ্ধ হাসি" },
      { value: "34, dignified graceful mature woman, poised classic beauty", bn: "৩৪, পরিণত ও অভিজাত সুন্দরী নারী" },
    ],
  },
  {
    labelEn: "Men — Young & Adult (Handsome & Build)",
    labelBn: "পুরুষ — তরুণ ও প্রাপ্তবয়স্ক (হ্যান্ডসাম ও গড়ন)",
    options: [
      { value: "25, handsome young South Asian man, lean athletic build, charming smile", bn: "২৫, হ্যান্ডসাম তরুণ, ফিট গড়ন ও আকর্ষণীয় হাসি" },
      { value: "29, sharp-featured handsome hero, broad shoulders, calm intense gaze", bn: "২৯, হ্যান্ডসাম হিরো লুক, চওড়া কাঁধ ও স্থির দৃষ্টি" },
      { value: "32, well-built normal masculine physique, confident steady posture", bn: "৩২, সুগঠিত স্বাভাবিক পুরুষালি গড়ন ও আত্মবিশ্বাসী" },
      { value: "30, muscular action-hero build, strong jawline, heroic presence", bn: "৩০, পেশিবহুল অ্যাকশন হিরো গড়ন ও দৃঢ় চোয়াল" },
      { value: "36, rugged charismatic man, tall frame, commanding executive stance", bn: "৩৬, ব্যক্তিত্বসম্পন্ন লম্বা ও প্রভাবশালী পুরুষ" },
    ],
  },
  {
    labelEn: "Mature & Senior (38–70+)",
    labelBn: "পরিণত ও প্রবীণ (৩৮–৭০+)",
    options: [
      { value: "42, composed mature woman, warm eyes, graceful regal presence", bn: "৪২, শান্ত পরিণত নারী, অভিজাত উপস্থিতি" },
      { value: "48, sturdy middle-aged man, weathered wise face, steady voice energy", bn: "৪৮, মধ্যবয়স্ক অভিজ্ঞ পুরুষ, দৃঢ় ব্যক্তিত্ব" },
      { value: "62, silver-haired elder, dignified calm posture, kind wrinkled eyes", bn: "৬২, পাকা চুল, প্রবীণ অভিজাত ও স্নেহময় মুখ" },
    ],
  },
  {
    labelEn: "Youth / Child / Teen",
    labelBn: "কিশোর / শিশু / কলেজ স্টুডেন্ট",
    options: [
      { value: "8, cheerful expressive child, bright curious eyes, energetic posture", bn: "৮, প্রাণবন্ত শিশু, উজ্জ্বল কৌতূহলী চোখ" },
      { value: "18, youthful college student, slim energetic build, bright open expression", bn: "১৮, প্রাণবন্ত কলেজ ছাত্র/ছাত্রী" },
    ],
  },
  {
    labelEn: "Ethnicity & Complexion Cues",
    labelBn: "জাতিসত্তা ও ত্বকের রঙ (ইন্ডিয়ান / গ্লোবাল)",
    options: [
      { value: "Bengali / East Indian heritage, warm light-brown radiant skin tone", bn: "বাঙালি / পূর্ব ভারতীয়, উজ্জ্বল শ্যামলা-ফর্সা ত্বক" },
      { value: "North Indian heritage, fair-wheatish complexion, classic sharp features", bn: "উত্তর ভারতীয়, গমের রঙের ত্বক ও তীক্ষ্ণ গড়ন" },
      { value: "South Indian heritage, rich dusky glowing skin tone, expressive dark eyes", bn: "দক্ষিণ ভারতীয়, দীপ্তিময় শ্যামলা ত্বক ও মায়াবী চোখ" },
      { value: "Northeast Indian heritage, porcelain warm tone, fine delicate features", bn: "উত্তর-পূর্ব ভারতীয়, কোমল ত্বক ও স্নিগ্ধ মুখাবয়ব" },
    ],
  },
];

const CHAR_WARDROBE_GROUPS: PresetGroup[] = [
  {
    labelEn: "Indian Traditional — Women",
    labelBn: "ভারতীয় ঐতিহ্যবাহী — মহিলা",
    options: [
      { value: "Classic Bengali Tant / Jamdani cotton saree with red border, matching blouse", bn: "বাঙালি তাঁত/জামদানি শাড়ি, লাল পাড় ও ব্লাউজ" },
      { value: "Royal Banarasi / Kanjeevaram silk saree in rich jewel tone with zari border", bn: "বেনারসি / কাঞ্জিভরম সিল্ক শাড়ি ও জরি পাড়" },
      { value: "Embroidered Anarkali / Salwar Kameez with flowing sheer dupatta", bn: "এমব্রয়ডারি আনারকলি / সালোয়ার কামিজ ও ওড়না" },
      { value: "Modern cotton kurti with palazzo pants and light dupatta", bn: "আধুনিক কুর্তি ও প্লাজো প্যান্ট" },
      { value: "Grand festive bridal Lehenga Choli with intricate gold embroidery", bn: "উৎসব / কনের জমকালো লেহেঙ্গা চোলি" },
    ],
  },
  {
    labelEn: "Indian Traditional — Men",
    labelBn: "ভারতীয় ঐতিহ্যবাহী — পুরুষ",
    options: [
      { value: "Crisp ivory cotton Kurta-Pajama with tailored Nehru jacket", bn: "সাদা কটন পাঞ্জাবি-পায়জামা ও নেহরু জ্যাকেট" },
      { value: "Traditional Bengali Dhuti and silk Panjabi festive attire", bn: "বাঙালি ঐতিহ্যবাহী ধুতি ও সিল্ক পাঞ্জাবি" },
      { value: "Royal embroidered Sherwani with silk stole / dupatta", bn: "রাজকীয় শেরওয়ানি ও সিল্ক স্টোল" },
      { value: "South Indian white silk Veshti (dhoti) with gold border and crisp shirt", bn: "দক্ষিণ ভারতীয় ভেস্তি/ধোতি ও ফরমাল শার্ট" },
      { value: "Casual linen short kurta with rolled sleeves and dark jeans", bn: "ক্যাজুয়াল লিনেন কুর্তা ও ডার্ক জিন্স" },
    ],
  },
  {
    labelEn: "Profession & Uniforms",
    labelBn: "পেশা ও ইউনিফর্ম (ডাক্তার, পুলিশ, উকিল...)",
    options: [
      { value: "Doctor white lab coat over formal wear with stethoscope around neck", bn: "ডাক্তারের সাদা অ্যাপ্রোন ও স্টেথোস্কোপ" },
      { value: "Advocate black tailored coat, white neck band and formal trousers", bn: "আইনজীবীর কালো কোট ও সাদা ব্যান্ড" },
      { value: "Indian Police / Inspector khaki uniform with badges, belt and cap", bn: "পুলিশ/ইন্সপেক্টরের খাকি ইউনিফর্ম ও ব্যাজ" },
      { value: "Chef crisp white double-breasted jacket, dark apron and kitchen towel", bn: "শেফের সাদা জ্যাকেট ও অ্যাপ্রোন" },
      { value: "Corporate executive tailored charcoal three-piece suit and silk tie", bn: "কর্পোরেট থ্রি-পিস স্যুট ও টাই" },
      { value: "Teacher / Professor neat cotton saree or formal shirt with glasses", bn: "শিক্ষক/অধ্যাপকের মার্জিত ফরমাল পোশাক" },
      { value: "Tech founder / Engineer smart-casual blazer over crewneck t-shirt", bn: "ইঞ্জিনিয়ার/ফাউন্ডার স্মার্ট-ক্যাজুয়াল ব্লেজার" },
    ],
  },
  {
    labelEn: "Modern, Casual & Evening",
    labelBn: "আধুনিক, ক্যাজুয়াল ও পার্টি পোশাক",
    options: [
      { value: "Soft cotton t-shirt, dark relaxed jeans and clean sneakers", bn: "কটন টি-শার্ট, ডার্ক জিন্স ও স্নিকার্স" },
      { value: "Crisp white shirt with rolled sleeves and fitted chinos", bn: "সাদা শার্ট ও ফিট চিনোস প্যান্ট" },
      { value: "Elegant evening cocktail gown / satin slit dress with heels", bn: "পার্টি/ইভনিং গাউন ও হিল" },
      { value: "Breezy floral summer sundress / stylish western midi dress", bn: "ফ্লোরাল সামার ড্রেস / ওয়েস্টার্ন মিডি" },
      { value: "Smart office blouse with high-waist tailored trousers", bn: "স্মার্ট অফিস টপ ও হাই-ওয়েস্ট ট্রাউজার" },
      { value: "Athletic gym activewear / hoodie and joggers", bn: "জিম অ্যাক্টিভওয়্যার / হুডি ও জগার্স" },
    ],
  },
  {
    labelEn: "Heroic, Period, Action & Custom Reference",
    labelBn: "হিরোইক, ঐতিহাসিক, অ্যাকশন ও রেফারেন্স ড্রেস",
    options: [
      { value: "Heroic tactical leather jacket, fitted dark tee, utility belt and combat boots", bn: "হিরোইক লেদার জ্যাকেট ও কমব্যাট বুট" },
      { value: "Period royal warrior armor / embroidered cloak over traditional tunic", bn: "ঐতিহাসিক রাজকীয় বর্ম ও চাদর" },
      { value: "Classic noir long trench coat over dark turtleneck and boots", bn: "গোয়েন্দা/নয়ার লং ট্রেঞ্চ কোট" },
      { value: "Futuristic sleek sci-fi suit with subtle glowing trim panels", bn: "ফিউচারিস্টিক সাই-ফাই স্যুট" },
      { value: "Custom / Reference Dress — match exact outfit from attached Character Reference Sheet", bn: "কাস্টম/রেফারেন্স ড্রেস (অ্যাটাচড ছবি অনুযায়ী)" },
    ],
  },
  {
    labelEn: "Western Classic, Red Carpet & Streetwear",
    labelBn: "ওয়েস্টার্ন ড্রেস, রেড কার্পেট ও স্ট্রিটওয়্যার",
    options: [
      { value: "Black peak-lapel tuxedo, crisp white pleated shirt, silk bow tie and patent shoes", bn: "ব্ল্যাক টাক্সিডো, বো-টাই ও ফরমাল জুতো" },
      { value: "Bespoke double-breasted navy wool suit with pocket square and leather oxfords", bn: "ডাবল-ব্রেস্টেড নেভি স্যুট ও পকেট স্কয়ার" },
      { value: "Sleek champagne satin slip dress with delicate spaghetti straps and heels", bn: "স্যাটিন স্লিপ ড্রেস ও স্টিলেটো হিল" },
      { value: "Classic A-line white lace bridal gown with flowing tulle veil", bn: "ওয়েস্টার্ন লেস ব্রাইডাল গাউন ও ভেল" },
      { value: "Cropped black leather biker jacket over fitted top, ripped slim jeans and boots", bn: "লেদার বাইকার জ্যাকেট, জিন্স ও বুট" },
      { value: "Tailored power blazer over silk camisole with high-waist pencil skirt", bn: "পাওয়ার ব্লেজার ও পেন্সিল স্কার্ট" },
      { value: "Flowing bohemian floral maxi dress with denim vest and sandals", bn: "বোহেমিয়ান ফ্লোরাল ম্যাক্সি ড্রেস" },
      { value: "90s vintage oversized streetwear hoodie, cargo trousers and retro sneakers", bn: "ভিন্টেজ স্ট্রিটওয়্যার হুডি ও স্নিকার্স" },
      { value: "Camel cashmere overcoat draped over charcoal turtleneck and tailored trousers", bn: "ক্যামেল ওভারকোট ও টার্টলনেক" },
      { value: "Resort white linen button-down shirt, relaxed beige shorts and loafers", bn: "রিসর্ট লিনেন শার্ট ও লোফার" },
    ],
  },
  {
    labelEn: "Home, Sleepwear & Minimal/Artistic States",
    labelBn: "ঘরোয়া, রাতের পোশাক ও মিনিমাল/আর্টিস্টিক স্টেট",
    options: [
      { value: "Soft silk nightgown / relaxed satin loungewear, barefoot", bn: "নরম সিল্ক নাইটড্রেস / ঘরোয়া লাউঞ্জওয়্যার" },
      { value: "Comfortable cotton pajama set / loose home kurti, barefoot", bn: "আরামদায়ক সুতির পায়জামা সেট / ঘরোয়া কুর্তি" },
      { value: "Draped silk robe loosely tied over shoulders (intimate home morning mood)", bn: "সিল্ক রোব / খোলা কাঁধের ঘরোয়া ভঙ্গি" },
      { value: "Shirtless / bare-chested athletic look with dark trousers (relaxed home or gym)", bn: "শার্টলেস / খালি গা (ঘরোয়া বা জিম লুক)" },
      { value: "Minimal / artistic draped silhouette — match exact script wardrobe state (intimate scene)", bn: "মিনিমাল / ড্রেপড আর্টিস্টিক লুক (স্ক্রিপ্ট অনুযায়ী)" },
      { value: "Undressed / bare artistic state — match exact script & lighting sensitivity", bn: "আনড্রেসড / ন্যুড (স্ক্রিপ্ট ও আলো অনুযায়ী)" },
    ],
  },
];

const CHAR_PERSONALITY_GROUPS: PresetGroup[] = [
  {
    labelEn: "Warm, Charming & Romantic",
    labelBn: "নরম, রোমান্টিক ও আকর্ষণীয়",
    options: [
      { value: "Warm, gentle, shy smile, affectionate and loving nature", bn: "নরম স্বভাব, মিষ্টি হাসি ও ভালোবাসাপূর্ণ" },
      { value: "Empathetic, caring, emotionally expressive, soft heart", bn: "সহানুভূতিশীল ও আবেগপ্রবণ" },
      { value: "Dreamy, romantic, poetic soft-spoken presence", bn: "স্বপ্নালু, রোমান্টিক ও মৃদুভাষী" },
      { value: "Playful, witty, effortlessly charming and lively", bn: "দুষ্টুমিষ্টি, রসিক ও প্রাণবন্ত" },
    ],
  },
  {
    labelEn: "Strong, Heroic & Commanding",
    labelBn: "সাহসী, হিরোইক ও নেতৃত্বগুণ",
    options: [
      { value: "Confident, calm leader, authoritative yet charming", bn: "আত্মবিশ্বাসী, শান্ত ও প্রভাবশালী" },
      { value: "Bold, fearless, protective heroic energy", bn: "সাহসী ও রক্ষক মানসিকতার" },
      { value: "Ambitious, sharp-minded, decisive corporate strategist", bn: "উচ্চাকাঙ্ক্ষী ও দ্রুত সিদ্ধান্ত নেয়" },
      { value: "Disciplined, dignified, stoic strength", bn: "শৃঙ্খলাবদ্ধ, মর্যাদাবান ও দৃঢ়" },
    ],
  },
  {
    labelEn: "Mysterious, Subtle & Complex",
    labelBn: "রহস্যময়, গম্ভীর ও জটিল",
    options: [
      { value: "Quiet, observant, hiding a deep secret", bn: "শান্ত, পর্যবেক্ষণশীল ও রহস্যময়" },
      { value: "Tense, conflicted, brooding emotional intensity", bn: "দ্বন্দ্বগ্রস্ত ও গম্ভীর" },
      { value: "Sharp sarcastic realist with hidden loyalty", bn: "স্পষ্টভাষী, বাস্তববাদী কিন্তু বিশ্বস্ত" },
    ],
  },
  {
    labelEn: "Signature Gestures & Body Language",
    labelBn: "সিগনেচার জেসচার ও বডি ল্যাঙ্গুয়েজ",
    options: [
      { value: "Gentle head tilt, warm steady eye contact, relaxed shoulders", bn: "মাথা সামান্য কাত করে মায়াবী দৃষ্টি" },
      { value: "Expressive hands while speaking, lively natural posture", bn: "কথার সাথে হাতের স্বাভাবিক অভিব্যক্তি" },
      { value: "Folds arms thoughtfully, measured slow steps, sharp focus", bn: "হাত ভাঁজ করে ধীর ও স্থির ভঙ্গি" },
      { value: "Playful half-smile, subtle eyebrow raise, relaxed lean", bn: "দুষ্টু আধ-হাসি ও আত্মবিশ্বাসী ভঙ্গি" },
      { value: "Graceful soft walk, fingers gently tucking hair behind ear", bn: "সাবলীল হাঁটা ও কানের পাশে চুল গোঁজা" },
    ],
  },
];

const CHAR_VISUAL_SIG_GROUPS: PresetGroup[] = [
  {
    labelEn: "Indian Jewelry & Ornaments",
    labelBn: "ভারতীয় গয়না ও অর্নামেন্টস",
    options: [
      { value: "Gold jhumka earrings, delicate layered gold necklace and bangles", bn: "সোনার ঝুমকা দুল, নেকলেস ও চুড়ি" },
      { value: "Traditional Bengali shakha-pola red-white bangles, gold bala and sindoor", bn: "বাঙালি শাঁখা-পলা, সোনার বালা ও সিঁদুর" },
      { value: "Delicate nose pin / nath, small gold chain and stud earrings", bn: "নাকের নথ/নাকফুল, হালকা চেন ও দুল" },
      { value: "Bridal Kundan choker, matha patti headpiece, heavy jhumkas and maang tikka", bn: "কনের কুন্দন চোকার, মাথাপট্টি ও মাংটিকা" },
      { value: "Oxidized silver boho choker, stacked bangles and subtle anklets", bn: "অক্সিডাইজড রূপার গয়না ও নূপুর" },
      { value: "Minimalist platinum/gold chain, classic luxury wristwatch and ring", bn: "হালকা চেন, ক্লাসিক ঘড়ি ও আংটি" },
    ],
  },
  {
    labelEn: "Western Jewelry & Luxury Accessories",
    labelBn: "ওয়েস্টার্ন জুয়েলারি ও লাক্সারি অ্যাক্সেসরিজ",
    options: [
      { value: "Diamond tennis necklace with matching solitaire stud earrings", bn: "ডায়মন্ড টেনিস নেকলেস ও সলিটেয়ার স্টাড" },
      { value: "Classic freshwater pearl drop earrings and single-strand pearl choker", bn: "মুক্তার ড্রপ দুল ও পার্ল চোকার" },
      { value: "Chunky sculpted gold hoop earrings and hammered cuff bracelet", bn: "বড় গোল্ড হুপ দুল ও কাফ ব্রেসলেট" },
      { value: "Layered minimalist rose-gold pendant chains and delicate stack rings", bn: "লেয়ার্ড রোজ-গোল্ড চেন ও পাতলা আংটি" },
      { value: "Engraved gold signet ring, polished silver cufflinks and silk pocket square", bn: "সিগনেট রিং, কাফলিঙ্ক ও পকেট স্কয়ার" },
      { value: "Luxury Swiss chronograph steel wristwatch with minimalist dial", bn: "লাক্সারি সুইস ক্রোনোগ্রাফ ঘড়ি" },
      { value: "Sleek crystal hair clip / minimalist silver tiara and subtle shimmer", bn: "ক্রিস্টাল হেয়ার ক্লিপ / স্লিক টিয়ারা" },
    ],
  },
  {
    labelEn: "Tilak, Bindi & Traditional Marks",
    labelBn: "তিলক, টিপ, সিঁদুর ও ঐতিহ্যবাহী চিহ্ন",
    options: [
      { value: "Classic small round red bindi and subtle vermilion (sindoor) parting", bn: "ছোট লাল টিপ ও সিঁথিতে সিঁদুর" },
      { value: "Delicate black dot bindi with soft kohl/kajal-lined eyes", bn: "ছোট কালো টিপ ও কাজল কালো চোখ" },
      { value: "Traditional sandalwood (chandan) tilak mark on forehead", bn: "কপালে চন্দনের তিলক" },
      { value: "Vertical Vaishnava tilak with sacred red kumkum center", bn: "বৈষ্ণব তিলক ও কুমকুম" },
      { value: "Three horizontal sacred ash (vibhuti) lines with small dot", bn: "বিভূতি / ভস্মের তিন রেখা ও ফোঁটা" },
    ],
  },
  {
    labelEn: "Hair, Face & Beauty Details",
    labelBn: "চুল, মুখাবয়ব ও সৌন্দর্যের বিবরণ",
    options: [
      { value: "Long dark flowing hair, expressive kohl-rimmed eyes, soft natural makeup", bn: "লম্বা কালো খোলা চুল ও কাজল চোখ" },
      { value: "Classic braided hair adorned with fresh white jasmine (gajra) flowers", bn: "বেণী করা চুলে সাদা বেলি ফুলের গজরা" },
      { value: "Short modern bob cut, glossy natural lips, clean luminous skin", bn: "ছোট আধুনিক বব কাট ও উজ্জ্বল ত্বক" },
      { value: "Trimmed dark hair, sculpted light stubble, handsome sharp jawline", bn: "ছাঁটা চুল, হালকা দাড়ি ও তীক্ষ্ণ চোয়াল" },
      { value: "Full neatly groomed beard, wavy swept-back hair, warm charismatic eyes", bn: "সুসজ্জিত দাড়ি ও ঢেউখেলানো চুল" },
      { value: "Delicate dimples, radiant warm smile, natural sunlit glow", bn: "মিষ্টি টোল পড়া হাসি ও ন্যাচারাল গ্লো" },
    ],
  },
  {
    labelEn: "Accessories & Signature Film Marks",
    labelBn: "চশমা, ব্যাগ ও সিগনেচার ডিটেইলস",
    options: [
      { value: "Vintage steel-rimmed glasses, leather-strap wristwatch", bn: "ভিন্টেজ চশমা ও লেদার ঘড়ি" },
      { value: "Dark leather messenger satchel, rain-dampened shoulders", bn: "লেদার ব্যাগ ও হালকা ভেজা কাঁধ" },
      { value: "Faint eyebrow scar, intense steady cinematic gaze", bn: "ভ্রুতে হালকা দাগ ও স্থির দৃষ্টি" },
      { value: "Traditional silk shawl / stole draped gracefully over one shoulder", bn: "কাঁধে মার্জিত সিল্কের চাদর / শাল" },
      { value: "Aviator sunglasses, classic metal watch, effortless cool presence", bn: "এভিয়েটর সানগ্লাস ও মেটাল ঘড়ি" },
    ],
  },
];

const PROP_MATERIAL_GROUPS: PresetGroup[] = [
  {
    labelEn: "Metal, Gold & Silver",
    labelBn: "ধাতু, পিতল ও রূপা",
    options: [
      { value: "Aged brass metal with warm patina", bn: "পুরনো পিতলের ধাতু" },
      { value: "Polished brushed steel / chrome finish", bn: "চকচকে স্টিল / ক্রোম" },
      { value: "Tarnished silver with delicate engravings", bn: "হালকা কালচে রূপা" },
    ],
  },
  {
    labelEn: "Wood, Leather & Fabric",
    labelBn: "কাঠ, চামড়া ও কাপড়",
    options: [
      { value: "Carved dark teak wood, natural grain", bn: "খোদাই করা সেগুন কাঠ" },
      { value: "Worn brown stitched leather", bn: "ব্যবহৃত বাদামি চামড়া" },
      { value: "Soft woven cotton / braided rope texture", bn: "নরম সুতি / বোনা দড়ি" },
    ],
  },
  {
    labelEn: "Glass, Paper & Modern Tech",
    labelBn: "কাঁচ, কাগজ ও আধুনিক টেক",
    options: [
      { value: "Yellowed archival paper, faded fountain ink", bn: "হলদে পুরনো কাগজ ও কালি" },
      { value: "Clear glass with subtle reflections", bn: "স্বচ্ছ কাঁচ ও আলোর প্রতিফলন" },
      { value: "Matte black aluminum & glowing LED screen", bn: "ম্যাট ব্ল্যাক মেটাল ও গ্লোয়িং স্ক্রিন" },
    ],
  },
  {
    labelEn: "Modern, Luxury & Natural Materials",
    labelBn: "আধুনিক, লাক্সারি ও প্রাকৃতিক উপাদান",
    options: [
      { value: "Hand-stitched full-grain dark leather with brass buckles", bn: "হাতে সেলাই করা ডার্ক লেদার ও পিতলের বকল" },
      { value: "Matte black carbon fiber and anodized titanium trim", bn: "ম্যাট কার্বন ফাইবার ও টাইটানিয়াম" },
      { value: "Blown Venetian cut crystal glass reflecting soft highlights", bn: "চকচকে ক্রিস্টাল কাঁচ" },
      { value: "Carved antique dark mahogany / teak wood with warm grain", bn: "খোদাই করা সেগুন / মেহগনি কাঠ" },
      { value: "Aged yellow parchment / vellum paper with wax seal", bn: "পুরনো হলুদ পার্চমেন্ট ও সিলমোহর" },
      { value: "Glowing holographic tempered glass interface panel", bn: "গ্লোয়িং হলোগ্রাফিক কাঁচের প্যানেল" },
      { value: "Weathered cast iron with faint rust edges", bn: "পুরনো ঢালাই লোহা ও হালকা মরিচা" },
      { value: "Hand-painted fine porcelain ceramic with hairline glaze", bn: "হাতে আঁকা পোর্সেলিন চীনামাটি" },
    ],
  },
];

const PROP_CONDITION_GROUPS: PresetGroup[] = [
  {
    labelEn: "Modern & Clean",
    labelBn: "নতুন ও আধুনিক",
    options: [
      { value: "Brand new, pristine, sleek modern finish", bn: "একদম নতুন ও ঝকঝকে" },
      { value: "Lightly used, neat everyday condition", bn: "পরিষ্কার ও দৈনন্দিন ব্যবহৃত" },
    ],
  },
  {
    labelEn: "Vintage & Weathered",
    labelBn: "পুরনো ও ভিন্টেজ",
    options: [
      { value: "1970s–80s vintage, slightly worn edges", bn: "পুরনো দিনের ভিন্টেজ ও ক্ষয়প্রাপ্ত" },
      { value: "Heirloom antique, dusty patina, storied look", bn: "বংশপরম্পরায় পাওয়া প্রাচীন বস্তু" },
      { value: "Rain-soaked, stained, or folded repeatedly", bn: "বৃষ্টিভেজা বা ভাঁজ পড়া দাগযুক্ত" },
    ],
  },
  {
    labelEn: "Damaged / Dramatic",
    labelBn: "ভাঙা ও নাটকীয়",
    options: [
      { value: "Cracked glass / chipped surface, frozen in time", bn: "ফাটল ধরা / ভাঙা ও রহস্যময়" },
      { value: "Scorched, scratched, heavy battle wear", bn: "পোড়া বা আঁচড়ের দাগযুক্ত" },
    ],
  },
  {
    labelEn: "Storytelling & Era Conditions",
    labelBn: "গল্প ও সময় অনুযায়ী অবস্থা",
    options: [
      { value: "Heirloom Victorian patina — treasured across generations", bn: "বংশপরম্পরার প্রাচীন স্মৃতিচিহ্ন" },
      { value: "Rain-drenched, mud-flecked dramatic outdoor wear", bn: "বৃষ্টিভেজা ও নাটকীয় ব্যবহারের চিহ্ন" },
      { value: "Sleek futuristic mint condition with faint LED glow", bn: "চকচকে ফিউচারিস্টিক নতুন অবস্থা" },
      { value: "Dusty forgotten attic relic wrapped in faded cloth", bn: "ধুলোমাখা পুরনো গুপ্তধন/স্মারক" },
      { value: "Battle-worn, heavily scratched with faint soot marks", bn: "যুদ্ধ/অ্যাকশনের ক্ষতচিহ্ন ও ধোঁয়ার দাগ" },
    ],
  },
];

function ComboPresetField({
  value,
  onChange,
  placeholder,
  selectLabel,
  groups,
  bn,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  selectLabel: string;
  groups: PresetGroup[];
  bn: boolean;
}) {
  const flatValues = groups.flatMap((g) => g.options.map((o) => o.value));
  return (
    <div className="min-w-0 space-y-1">
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full min-w-0 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
      />
      <select
        value={flatValues.includes(value) ? value : ""}
        onChange={(e) => {
          if (!e.target.value) return;
          onChange(e.target.value);
        }}
        className="w-full min-w-0 rounded border border-teal-500/30 bg-slate-900/90 px-2 py-1 text-[10.5px] font-medium text-teal-200 focus:border-teal-400 focus:outline-none"
      >
        <option value="">{selectLabel}</option>
        {groups.map((grp) => (
          <optgroup key={grp.labelEn} label={bn ? grp.labelBn : grp.labelEn}>
            {grp.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {bn ? `${opt.bn} — ${opt.value}` : opt.value}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}

export const ProductionBiblePanel: React.FC<ProductionBiblePanelProps> = ({
  profile,
  language,
  onChange,
}) => {
  const bn = language === "bn";
  const [tab, setTab] = useState<BibleTab>("characters");
  const [hasBackup, setHasBackup] = useState<boolean>(() => {
    try {
      return Boolean(window.localStorage.getItem(BACKUP_STORAGE_KEY));
    } catch {
      return false;
    }
  });
  const [sampleBanner, setSampleBanner] = useState<string | null>(null);

  const handleLoadSample = () => {
    try {
      window.localStorage.setItem(BACKUP_STORAGE_KEY, JSON.stringify(profile));
      setHasBackup(true);
    } catch {
      // Ignore storage quota issues
    }
    const sample = buildSampleBible(bn);
    const charSummary = (sample.characterCards || [])
      .map((c) => `${c.name} (${c.ageBuild}) — ${c.wardrobe}`)
      .join(", ");
    const envSummary = (sample.environmentCards || [])
      .map((e) => `${e.name} · ${e.timeOfDay}`)
      .join(" | ");
    const flowStr = (sample.plotBeats || [])
      .map((b) => `${b.title}: ${b.summary}`)
      .join(" -> ");
    onChange({
      ...profile,
      ...sample,
      charactersSummary: charSummary,
      environment: envSummary,
      plotFlow: flowStr,
      campaignGoal: sample.storyOverview || profile.campaignGoal,
    });
    setSampleBanner(
      bn
        ? "স্যাম্পল ডেটা লোড হয়েছে। আপনার আগের গল্প ব্যাকআপ রাখা হয়েছে — যেকোনো সময় 'আগের গল্প ফিরিয়ে আনুন' ক্লিক করুন।"
        : "Sample Production Bible loaded. Your previous story is backed up — click 'Restore My Story' anytime."
    );
  };

  const handleRestoreBackup = () => {
    try {
      const raw = window.localStorage.getItem(BACKUP_STORAGE_KEY);
      if (!raw) return;
      const restored = JSON.parse(raw) as AudienceProfile;
      onChange(restored);
      window.localStorage.removeItem(BACKUP_STORAGE_KEY);
      setHasBackup(false);
      setSampleBanner(
        bn
          ? "আপনার আগের গল্প ও ফিল্ম কনসেপ্ট সফলভাবে ফিরিয়ে আনা হয়েছে।"
          : "Your original Film Concept & story have been restored."
      );
      setTimeout(() => setSampleBanner(null), 3500);
    } catch {
      // Ignore malformed backup
    }
  };

  const characters = profile.characterCards || [];
  const environments = profile.environmentCards || [];
  const propsList = profile.propCards || [];
  const beats = ensureInitialBeats(profile);

  // Sync character cards back to charactersSummary so all studios stay aligned
  const updateCharacters = (next: CharacterCard[]) => {
    const summary = next
      .filter((c) => c.name.trim())
      .map((c) =>
        [
          c.name.trim(),
          c.ageBuild ? `(${c.ageBuild.trim()})` : "",
          c.wardrobe ? `— ${c.wardrobe.trim()}` : "",
        ]
          .filter(Boolean)
          .join(" ")
      )
      .join(", ");
    onChange({
      ...profile,
      characterCards: next,
      characterCount: Math.max(next.length, 1),
      charactersSummary: summary || profile.charactersSummary,
    });
  };

  const updateEnvironments = (next: EnvironmentCard[]) => {
    const envSummary = next
      .filter((e) => e.name.trim())
      .map((e) =>
        [e.name.trim(), e.timeOfDay, e.weatherMood].filter(Boolean).join(" · ")
      )
      .join(" | ");
    onChange({
      ...profile,
      environmentCards: next,
      environment: envSummary || profile.environment,
    });
  };

  const updateProps = (next: PropCard[]) => {
    onChange({ ...profile, propCards: next });
  };

  const updateBeats = (next: PlotBeat[]) => {
    const flowStr = next
      .map((b) => `${b.title || BEAT_META[b.type].labelEn}: ${b.summary}`.trim())
      .join(" -> ");
    onChange({
      ...profile,
      plotBeats: next,
      plotFlow: flowStr,
    });
  };

  const addMiddleBeat = (type: Exclude<PlotBeatType, "beginning" | "ending">) => {
    const endingIdx = beats.findIndex((b) => b.type === "ending");
    const countOfType = beats.filter((b) => b.type === type).length + 1;
    const newBeat: PlotBeat = {
      id: `beat-${type}-${Date.now()}`,
      type,
      title: `${BEAT_META[type].labelEn} ${countOfType}`,
      summary: "",
    };
    const next = [...beats];
    if (endingIdx >= 0) next.splice(endingIdx, 0, newBeat);
    else next.push(newBeat);
    updateBeats(next);
  };

  const moveMiddleBeat = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (idx <= 0 || idx >= beats.length - 1) return;
    if (target <= 0 || target >= beats.length - 1) return;
    const next = [...beats];
    const tmp = next[idx];
    next[idx] = next[target];
    next[target] = tmp;
    updateBeats(next);
  };

  function moveItem<T>(arr: T[], idx: number, delta: -1 | 1): T[] {
    const target = idx + delta;
    if (target < 0 || target >= arr.length) return arr;
    const next = [...arr];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    return next;
  }

  const charNameGroups: PresetGroup[] = [
    ...(characters.some((c) => c.name.trim())
      ? [
          {
            labelEn: "Your Characters",
            labelBn: "আপনার তৈরি চরিত্রসমূহ",
            options: characters
              .map((c) => c.name.trim())
              .filter(Boolean)
              .map((name) => ({ value: name, bn: name })),
          },
        ]
      : []),
    {
      labelEn: "Story Role Presets",
      labelBn: "গল্পের ভূমিকা",
      options: [
        { value: "Lead Hero / Protagonist", bn: "প্রধান চরিত্র / নায়ক" },
        { value: "Co-Lead / Partner", bn: "সহ-প্রধান চরিত্র / সঙ্গী" },
        { value: "Shared by Both Leads", bn: "দুজন প্রধান চরিত্রেরই" },
        { value: "Supporting Character", bn: "পার্শ্ব চরিত্র" },
        { value: "Antagonist / Villain", bn: "খলনায়ক / প্রতিপক্ষ" },
        { value: "Background / Set Dressing", bn: "ব্যাকগ্রাউন্ড / সেটের অংশ" },
      ],
    },
  ];

  return (
    <div className="space-y-4 rounded-2xl border border-teal-500/25 bg-slate-900/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-teal-300">
            {bn ? "প্রোডাকশন বাইবেল (ক্যারেক্টার · পরিবেশ · প্রপস · ডাইনামিক প্লট ফ্লো)" : "Production Bible (Characters · Environments · Hero Props · Plot Flow)"}
          </h3>
          <p className="text-[11px] text-slate-400">
            {bn
              ? "একবার এখানে ডিটেইল দিলে Image, Story, Video ও Book Publishers সব জায়গায় অটোমেটিক্যালি সিঙ্ক হবে এবং 01_concept/ ফোল্ডারে সেভ থাকবে।"
              : "Structured details auto-save to 01_concept/*.json and flow directly into Story Studio, Image Gen Studio & Book Publishers."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {bn ? "স্যাম্পল ডেটা লোড" : "Load Sample Bible"}
          </button>
          {hasBackup && (
            <button
              type="button"
              onClick={handleRestoreBackup}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/25"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {bn ? "আগের গল্প ফিরিয়ে আনুন" : "Restore My Story"}
            </button>
          )}
        </div>
      </div>

      {sampleBanner && (
        <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] font-medium text-amber-200">
          {sampleBanner}
        </div>
      )}

      {/* Tab Bar */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-800 pb-2">
        {(
          [
            { id: "characters", icon: Users, label: bn ? `ক্যারেক্টার (${characters.length})` : `Characters (${characters.length})` },
            { id: "environments", icon: MapPin, label: bn ? `পরিবেশ / সেট (${environments.length})` : `Environments (${environments.length})` },
            { id: "props", icon: Package, label: bn ? `হিরো প্রপস (${propsList.length})` : `Hero Props (${propsList.length})` },
            { id: "plot", icon: GitBranch, label: bn ? `প্লট ফ্লো (${beats.length})` : `Plot Flow (${beats.length})` },
          ] as const
        ).map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              tab === id
                ? "border-teal-500 bg-teal-500/20 text-teal-200"
                : "border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* 1. CHARACTERS BIBLE */}
      {tab === "characters" && (
        <div className="space-y-3">
          {characters.map((c, idx) => (
            <div key={c.id} className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-teal-400">
                  {bn ? `ক্যারেক্টার #${idx + 1}` : `Character #${idx + 1}`}
                </span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => updateCharacters(moveItem(characters, idx, -1))}
                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-teal-300 disabled:opacity-25"
                    title={bn ? "উপরে নিন" : "Move up"}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === characters.length - 1}
                    onClick={() => updateCharacters(moveItem(characters, idx, 1))}
                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-teal-300 disabled:opacity-25"
                    title={bn ? "নিচে নিন" : "Move down"}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirmOverwrite(true, {
                        language: bn ? "bn" : "en",
                        bnLabel: `ক্যারেক্টার #${idx + 1}${c.name ? ` (${c.name})` : ""}`,
                        enLabel: `Character #${idx + 1}${c.name ? ` (${c.name})` : ""}`,
                        danger: true,
                      });
                      if (ok) updateCharacters(characters.filter((x) => x.id !== c.id));
                    }}
                    className="rounded p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400"
                    title={bn ? "ডিলিট করুন" : "Delete"}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                <div className="min-w-0">
                  <input
                    type="text"
                    placeholder={bn ? "নাম (যেমন: অনন্যা)" : "Name (e.g. Ananya)"}
                    value={c.name}
                    onChange={(e) =>
                      updateCharacters(characters.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)))
                    }
                    className="w-full min-w-0 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-100 focus:border-teal-400 focus:outline-none"
                  />
                </div>
                <ComboPresetField
                  value={c.ageBuild}
                  onChange={(val) =>
                    updateCharacters(characters.map((x) => (x.id === c.id ? { ...x, ageBuild: val } : x)))
                  }
                  placeholder={bn ? "বয়স ও গড়ন (26, slim...)" : "Age & Build"}
                  selectLabel={bn ? "বয়স ও গড়ন বেছে নিন..." : "Pick Age & Build..."}
                  groups={CHAR_AGE_BUILD_GROUPS}
                  bn={bn}
                />
                <ComboPresetField
                  value={c.wardrobe}
                  onChange={(val) =>
                    updateCharacters(characters.map((x) => (x.id === c.id ? { ...x, wardrobe: val } : x)))
                  }
                  placeholder={bn ? "পোশাক ও রঙ (cotton saree...)" : "Wardrobe & Colors"}
                  selectLabel={bn ? "পোশাক বেছে নিন..." : "Pick Wardrobe..."}
                  groups={CHAR_WARDROBE_GROUPS}
                  bn={bn}
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <ComboPresetField
                  value={c.personality}
                  onChange={(val) =>
                    updateCharacters(characters.map((x) => (x.id === c.id ? { ...x, personality: val } : x)))
                  }
                  placeholder={bn ? "স্বভাব / অভিনয় স্টাইল" : "Personality & Acting Style"}
                  selectLabel={bn ? "স্বভাব / ভায়ব বেছে নিন..." : "Pick Personality / Vibe..."}
                  groups={CHAR_PERSONALITY_GROUPS}
                  bn={bn}
                />
                <ComboPresetField
                  value={c.visualSignature}
                  onChange={(val) =>
                    updateCharacters(characters.map((x) => (x.id === c.id ? { ...x, visualSignature: val } : x)))
                  }
                  placeholder={bn ? "ভিজ্যুয়াল সিগনেচার (glasses, hair...)" : "Visual Signature (for consistency)"}
                  selectLabel={bn ? "ভিজ্যুয়াল সিগনেচার বেছে নিন..." : "Pick Visual Signature..."}
                  groups={CHAR_VISUAL_SIG_GROUPS}
                  bn={bn}
                />
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              updateCharacters([
                ...characters,
                {
                  id: `char-${Date.now()}`,
                  name: "",
                  ageBuild: "",
                  wardrobe: "",
                  personality: "",
                  visualSignature: "",
                },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500/15 px-3 py-1.5 text-xs font-semibold text-teal-300 hover:bg-teal-500/25"
          >
            <Plus className="h-3.5 w-3.5" />
            {bn ? "নতুন ক্যারেক্টার যোগ করুন" : "Add Character Card"}
          </button>
        </div>
      )}

      {/* 2. ENVIRONMENTS / LOCATIONS */}
      {tab === "environments" && (
        <div className="space-y-3">
          {environments.map((ev, idx) => (
            <div key={ev.id} className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-cyan-400">
                  {bn ? `লোকেশন / সেট #${idx + 1}` : `Environment #${idx + 1}`}
                </span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => updateEnvironments(moveItem(environments, idx, -1))}
                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-cyan-300 disabled:opacity-25"
                    title={bn ? "উপরে নিন" : "Move up"}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === environments.length - 1}
                    onClick={() => updateEnvironments(moveItem(environments, idx, 1))}
                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-cyan-300 disabled:opacity-25"
                    title={bn ? "নিচে নিন" : "Move down"}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirmOverwrite(true, {
                        language: bn ? "bn" : "en",
                        bnLabel: `লোকেশন #${idx + 1}${ev.name ? ` (${ev.name})` : ""}`,
                        enLabel: `Environment #${idx + 1}${ev.name ? ` (${ev.name})` : ""}`,
                        danger: true,
                      });
                      if (ok) updateEnvironments(environments.filter((x) => x.id !== ev.id));
                    }}
                    className="rounded p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400"
                    title={bn ? "ডিলিট করুন" : "Delete"}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <div className="min-w-0">
                  <input
                    type="text"
                    placeholder={bn ? "লোকেশনের নাম" : "Location Name"}
                    value={ev.name}
                    onChange={(e) =>
                      updateEnvironments(environments.map((x) => (x.id === ev.id ? { ...x, name: e.target.value } : x)))
                    }
                    className="w-full min-w-0 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-100 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <ComboPresetField
                  value={ev.timeOfDay}
                  onChange={(val) =>
                    updateEnvironments(environments.map((x) => (x.id === ev.id ? { ...x, timeOfDay: val } : x)))
                  }
                  placeholder={bn ? "সময় (Night / Dusk / Dawn)" : "Time of Day"}
                  selectLabel={bn ? "সময় বেছে নিন..." : "Pick Time of Day..."}
                  groups={ENV_TIME_GROUPS}
                  bn={bn}
                />
                <ComboPresetField
                  value={ev.weatherMood}
                  onChange={(val) =>
                    updateEnvironments(environments.map((x) => (x.id === ev.id ? { ...x, weatherMood: val } : x)))
                  }
                  placeholder={bn ? "আবহাওয়া ও মুড" : "Weather / Mood"}
                  selectLabel={bn ? "আবহাওয়া / মুড বেছে নিন..." : "Pick Weather / Mood..."}
                  groups={ENV_WEATHER_MOOD_GROUPS}
                  bn={bn}
                />
                <ComboPresetField
                  value={ev.lightingDetails}
                  onChange={(val) =>
                    updateEnvironments(environments.map((x) => (x.id === ev.id ? { ...x, lightingDetails: val } : x)))
                  }
                  placeholder={bn ? "লাইটিং ও সেট ডিটেইলস" : "Lighting & Set Details"}
                  selectLabel={bn ? "লাইটিং ও সেট বেছে নিন..." : "Pick Lighting & Set..."}
                  groups={ENV_LIGHTING_SET_GROUPS}
                  bn={bn}
                />
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              updateEnvironments([
                ...environments,
                { id: `env-${Date.now()}`, name: "", timeOfDay: "", weatherMood: "", lightingDetails: "" },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25"
          >
            <Plus className="h-3.5 w-3.5" />
            {bn ? "নতুন লোকেশন / সেট যোগ করুন" : "Add Environment Card"}
          </button>
        </div>
      )}

      {/* 3. HERO PROPS */}
      {tab === "props" && (
        <div className="space-y-3">
          {propsList.map((pr, idx) => (
            <div key={pr.id} className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-amber-400">
                  {bn ? `হিরো প্রপ #${idx + 1}` : `Hero Prop #${idx + 1}`}
                </span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => updateProps(moveItem(propsList, idx, -1))}
                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-amber-300 disabled:opacity-25"
                    title={bn ? "উপরে নিন" : "Move up"}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === propsList.length - 1}
                    onClick={() => updateProps(moveItem(propsList, idx, 1))}
                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-amber-300 disabled:opacity-25"
                    title={bn ? "নিচে নিন" : "Move down"}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirmOverwrite(true, {
                        language: bn ? "bn" : "en",
                        bnLabel: `হিরো প্রপ #${idx + 1}${pr.name ? ` (${pr.name})` : ""}`,
                        enLabel: `Hero Prop #${idx + 1}${pr.name ? ` (${pr.name})` : ""}`,
                        danger: true,
                      });
                      if (ok) updateProps(propsList.filter((x) => x.id !== pr.id));
                    }}
                    className="rounded p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400"
                    title={bn ? "ডিলিট করুন" : "Delete"}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <div className="min-w-0">
                  <input
                    type="text"
                    placeholder={bn ? "বস্তুর নাম (পিতলের প্রদীপ)" : "Prop Name (Brass Lamp)"}
                    value={pr.name}
                    onChange={(e) =>
                      updateProps(propsList.map((x) => (x.id === pr.id ? { ...x, name: e.target.value } : x)))
                    }
                    className="w-full min-w-0 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-100 focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <ComboPresetField
                  value={pr.materialColor}
                  onChange={(val) =>
                    updateProps(propsList.map((x) => (x.id === pr.id ? { ...x, materialColor: val } : x)))
                  }
                  placeholder={bn ? "উপাদান ও রঙ" : "Material & Color"}
                  selectLabel={bn ? "উপাদান / রঙ বেছে নিন..." : "Pick Material & Color..."}
                  groups={PROP_MATERIAL_GROUPS}
                  bn={bn}
                />
                <ComboPresetField
                  value={pr.conditionEra}
                  onChange={(val) =>
                    updateProps(propsList.map((x) => (x.id === pr.id ? { ...x, conditionEra: val } : x)))
                  }
                  placeholder={bn ? "অবস্থা / সময়কাল" : "Condition / Era"}
                  selectLabel={bn ? "অবস্থা / সময়কাল বেছে নিন..." : "Pick Condition / Era..."}
                  groups={PROP_CONDITION_GROUPS}
                  bn={bn}
                />
                <ComboPresetField
                  value={pr.usedBy}
                  onChange={(val) =>
                    updateProps(propsList.map((x) => (x.id === pr.id ? { ...x, usedBy: val } : x)))
                  }
                  placeholder={bn ? "কোন চরিত্র ব্যবহার করে" : "Used By"}
                  selectLabel={bn ? "ব্যবহারকারী বেছে নিন..." : "Pick Used By..."}
                  groups={charNameGroups}
                  bn={bn}
                />
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              updateProps([
                ...propsList,
                { id: `prop-${Date.now()}`, name: "", materialColor: "", conditionEra: "", usedBy: "" },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
          >
            <Plus className="h-3.5 w-3.5" />
            {bn ? "নতুন হিরো প্রপ যোগ করুন" : "Add Hero Prop"}
          </button>
        </div>
      )}

      {/* 4. DYNAMIC PLOT FLOW (Fixed Beginning -> multiple Conflict/Twist/Climax -> Fixed Ending) */}
      {tab === "plot" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => addMiddleBeat("conflict")}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20"
            >
              <Plus className="h-3 w-3" /> {bn ? "+ Conflict" : "+ Conflict"}
            </button>
            <button
              type="button"
              onClick={() => addMiddleBeat("twist")}
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
            >
              <Plus className="h-3 w-3" /> {bn ? "+ Twist / মোড়" : "+ Twist"}
            </button>
            <button
              type="button"
              onClick={() => addMiddleBeat("climax")}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/20"
            >
              <Plus className="h-3 w-3" /> {bn ? "+ Climax" : "+ Climax"}
            </button>
          </div>

          <div className="space-y-2.5">
            {beats.map((b, idx) => {
              const isLockedEdge = idx === 0 || idx === beats.length - 1;
              const meta = BEAT_META[b.type];
              return (
                <div key={b.id} className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${meta.cls}`}>
                        {bn ? meta.labelBn : meta.labelEn}
                      </span>
                      <select
                        value=""
                        onChange={(e) => {
                          const i = Number(e.target.value);
                          const chosen = PLOT_BEAT_SUGGESTIONS[i];
                          if (!chosen) return;
                          updateBeats(
                            beats.map((x) =>
                              x.id === b.id
                                ? { ...x, title: chosen.title, summary: chosen.summary }
                                : x
                            )
                          );
                        }}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10.5px] text-slate-300 focus:border-teal-500 focus:outline-none"
                      >
                        <option value="">{bn ? "প্লট বিট সাজেশন..." : "Pick Beat Idea..."}</option>
                        {PLOT_BEAT_SUGGESTIONS.map((s, si) => (
                          <option key={si} value={si}>
                            {bn ? s.labelBn : s.labelEn}
                          </option>
                        ))}
                      </select>
                    </div>
                    {!isLockedEdge && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveMiddleBeat(idx, -1)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                          title="Move up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveMiddleBeat(idx, 1)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                          title="Move down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => updateBeats(beats.filter((x) => x.id !== b.id))}
                          className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                          title="Delete beat"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <input
                    type="text"
                    value={b.title}
                    onChange={(e) =>
                      updateBeats(beats.map((x) => (x.id === b.id ? { ...x, title: e.target.value } : x)))
                    }
                    placeholder={bn ? "বিটের শিরোনাম" : "Beat title"}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-semibold text-slate-100"
                  />
                  <textarea
                    rows={2}
                    value={b.summary}
                    onChange={(e) =>
                      updateBeats(beats.map((x) => (x.id === b.id ? { ...x, summary: e.target.value } : x)))
                    }
                    placeholder={bn ? "এই ধাপে কী ঘটছে বিস্তারিত লিখুন..." : "Describe what happens in this beat..."}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200"
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
