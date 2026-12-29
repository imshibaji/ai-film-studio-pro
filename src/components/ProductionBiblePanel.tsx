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
];

const CHAR_AGE_BUILD_GROUPS: PresetGroup[] = [
  {
    labelEn: "Young Adults (20–32)",
    labelBn: "তরুণ-তরুণী (২০–৩২)",
    options: [
      { value: "23, slim, graceful posture, expressive eyes", bn: "২৩ বছর, ছিপছিপে ও মায়াবী চোখ" },
      { value: "26, average slim build, natural confident stance", bn: "২৬ বছর, স্বাভাবিক ছিপছিপে ও আত্মবিশ্বাসী" },
      { value: "29, lean athletic build, alert sharp posture", bn: "২৯ বছর, ফিট ও তীক্ষ্ণ গড়ন" },
      { value: "32, well-built normal physique, broad shoulders", bn: "৩২ বছর, সুগঠিত ও সাধারণ পেশিবহুল" },
    ],
  },
  {
    labelEn: "Mature & Senior (35–65+)",
    labelBn: "পরিণত ও প্রবীণ (৩৫–৬৫+)",
    options: [
      { value: "38, composed mature build, calm authoritative presence", bn: "৩৮ বছর, গম্ভীর ও পরিণত ব্যক্তিত্ব" },
      { value: "48, sturdy middle-aged build, warm weathered face", bn: "৪৮ বছর, মধ্যবয়স্ক ও অভিজ্ঞ মুখ" },
      { value: "62, silver-haired elder, dignified slightly stooped posture", bn: "৬২ বছর, পাকা চুল ও প্রবীণ অভিজাত ভাব" },
    ],
  },
  {
    labelEn: "Youth / Action Builds",
    labelBn: "কিশোর / অ্যাকশন গড়ন",
    options: [
      { value: "18, youthful energetic build, bright curious expression", bn: "১৮ বছর, প্রাণবন্ত ও তরুণ" },
      { value: "30, muscular action-hero build, strong jawline", bn: "৩০ বছর, শক্তিশালী অ্যাকশন হিরো গড়ন" },
    ],
  },
];

const CHAR_WARDROBE_GROUPS: PresetGroup[] = [
  {
    labelEn: "Casual & Everyday",
    labelBn: "সাধারণ ও দৈনন্দিন পোশাক",
    options: [
      { value: "Soft cotton t-shirt and dark relaxed jeans", bn: "কটন টি-শার্ট ও ডার্ক জিন্স" },
      { value: "Crisp white shirt with rolled sleeves and chinos", bn: "সাদা শার্ট ও চিনোস প্যান্ট" },
      { value: "Cozy knitted sweater over casual trousers", bn: "হালকা সোয়েটার ও ট্রাউজার" },
    ],
  },
  {
    labelEn: "Traditional / Ethnic",
    labelBn: "ঐতিহ্যবাহী ও দেশীয় পোশাক",
    options: [
      { value: "Elegant handloom cotton saree, minimal jewelry", bn: "সুন্দর সুতির শাড়ি ও হালকা গয়না" },
      { value: "Festive silk saree in deep jewel tone", bn: "উৎসবের সিল্ক শাড়ি" },
      { value: "Classic kurta-pajama in muted earthy color", bn: "সাদামাটা পাঞ্জাবি-পায়জামা" },
    ],
  },
  {
    labelEn: "Corporate, Office & Formal",
    labelBn: "অফিস ও ফরমাল পোশাক",
    options: [
      { value: "Tailored dark blazer, crisp shirt, minimalist watch", bn: "ডার্ক ব্লেজার, ফরমাল শার্ট ও ঘড়ি" },
      { value: "Smart office blouse with high-waist trousers", bn: "স্মার্ট অফিস টপ ও ফরমাল প্যান্ট" },
      { value: "Sharp three-piece charcoal business suit", bn: "চারকোল ফরমাল বিজনেস স্যুট" },
    ],
  },
  {
    labelEn: "Nightwear & Relaxed Home",
    labelBn: "ঘরোয়া ও রাতের পোশাক",
    options: [
      { value: "Soft silk nightgown / relaxed loungewear", bn: "নরম সিল্ক নাইটড্রেস / ঘরোয়া পোশাক" },
      { value: "Comfortable cotton pajama set, barefoot", bn: "আরামদায়ক সুতির পায়জামা সেট" },
    ],
  },
  {
    labelEn: "Action, Outdoor & Jacket",
    labelBn: "অ্যাকশন ও আউটডোর পোশাক",
    options: [
      { value: "Dark leather/rain jacket over t-shirt, sturdy boots", bn: "ডার্ক জ্যাকেট ও বুট" },
      { value: "Athletic hoodie, cargo pants, running sneakers", bn: "স্পোর্টস হুডি ও কার্গো প্যান্ট" },
    ],
  },
];

const CHAR_PERSONALITY_GROUPS: PresetGroup[] = [
  {
    labelEn: "Warm, Kind & Romantic",
    labelBn: "নরম, রোমান্টিক ও আন্তরিক",
    options: [
      { value: "Warm, gentle, shy smile, affectionate nature", bn: "নরম স্বভাব, মিষ্টি হাসি ও ভালোবাসাপূর্ণ" },
      { value: "Empathetic, caring, emotionally expressive", bn: "সহানুভূতিশীল ও আবেগপ্রবণ" },
      { value: "Dreamy, romantic, soft-spoken presence", bn: "স্বপ্নালু ও মৃদুভাষী" },
    ],
  },
  {
    labelEn: "Confident, Leader & Authoritative",
    labelBn: "আত্মবিশ্বাসী ও নেতৃত্বগুণ",
    options: [
      { value: "Confident, calm leader, authoritative yet charming", bn: "আত্মবিশ্বাসী, শান্ত ও প্রভাবশালী" },
      { value: "Ambitious, sharp-minded, decisive corporate thinker", bn: "উচ্চাকাঙ্ক্ষী ও দ্রুত সিদ্ধান্ত নেয়" },
      { value: "Bold, fearless, protective hero energy", bn: "সাহসী ও রক্ষক মানসিকতার" },
    ],
  },
  {
    labelEn: "Mysterious, Intense & Complex",
    labelBn: "রহস্যময় ও গম্ভীর",
    options: [
      { value: "Quiet, observant, hiding a deep secret", bn: "শান্ত, পর্যবেক্ষণশীল ও রহস্যময়" },
      { value: "Tense, conflicted, brooding intensity", bn: "দ্বন্দ্বগ্রস্ত ও গম্ভীর" },
      { value: "Playful, mischievous, witty charm", bn: "দুষ্টুমিষ্টি, রসিক ও প্রাণবন্ত" },
    ],
  },
];

const CHAR_VISUAL_SIG_GROUPS: PresetGroup[] = [
  {
    labelEn: "Hair & Face Features",
    labelBn: "চুল ও মুখের বৈশিষ্ট্য",
    options: [
      { value: "Long dark flowing hair, expressive dark eyes", bn: "লম্বা কালো চুল ও মায়াবী চোখ" },
      { value: "Trimmed dark hair, light stubble, sharp jawline", bn: "ছাঁটা চুল ও হালকা দাড়ি" },
      { value: "Braided hair with small silver hairpin, subtle bindi", bn: "বেণী করা চুল ও ছোট টিপ" },
      { value: "Short modern bob cut, natural soft makeup", bn: "ছোট আধুনিক চুল ও ন্যাচারাল লুক" },
    ],
  },
  {
    labelEn: "Accessories & Signature Props",
    labelBn: "গয়না, চশমা ও সিগনেচার জিনিস",
    options: [
      { value: "Vintage steel-rimmed glasses, classic wristwatch", bn: "ভিন্টেজ চশমা ও ক্লাসিক ঘড়ি" },
      { value: "Minimal gold chain, small stud earrings", bn: "হালকা সোনার চেন ও ছোট কানের দুল" },
      { value: "Dark leather satchel, rain-dampened shoulders", bn: "লেদার ব্যাগ ও হালকা ভেজা কাঁধ" },
      { value: "Faint eyebrow scar, intense steady gaze", bn: "ভ্রুতে হালকা দাগ ও স্থির দৃষ্টি" },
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
                    <span className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${meta.cls}`}>
                      {bn ? meta.labelBn : meta.labelEn}
                    </span>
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
