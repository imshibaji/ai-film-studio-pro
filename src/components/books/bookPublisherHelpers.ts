import { AdAsset, ApiProviderConfig, AudienceProfile, CartoonScene, ComicPanel, Language, ShotDivision, StoryScene } from "../../types/studio";

export interface BookPublishersProps {
  cartoonScenes: CartoonScene[];
  onChangeCartoonScenes: (scenes: CartoonScene[]) => void;
  comicPanels: ComicPanel[];
  onChangeComicPanels: (panels: ComicPanel[]) => void;
  language: Language;
  scenes: StoryScene[];
  shotDivisions?: ShotDivision[];
  audience: AudienceProfile;
  keyframeAssets: AdAsset[];
  providers: ApiProviderConfig[];
  activeProjectPath?: string | null;
}

export type BookMode = "storybook" | "comic";

export const BG_THEMES = [
  { id: "midnight", label: "Midnight Indigo", cls: "from-indigo-950 via-slate-900 to-teal-950" },
  { id: "monsoon", label: "Monsoon Dusk", cls: "from-slate-900 via-cyan-950 to-slate-950" },
  { id: "amber", label: "Golden Lantern", cls: "from-amber-950 via-stone-900 to-orange-950" },
  { id: "crimson", label: "Dramatic Ink", cls: "from-rose-950 via-slate-950 to-zinc-900" },
  { id: "emerald", label: "Forest Mist", cls: "from-emerald-950 via-slate-900 to-cyan-950" },
];

export const BUBBLE_POSITIONS = [
  { label: "Top", x: 50, y: 14 },
  { label: "Upper-Left", x: 28, y: 26 },
  { label: "Upper-Right", x: 72, y: 26 },
  { label: "Lower-Left", x: 28, y: 74 },
  { label: "Lower-Right", x: 72, y: 74 },
  { label: "Bottom", x: 50, y: 84 },
];

export const BOOK_LANGUAGE_OPTIONS: { code: string; label: string; llmName: string }[] = [
  { code: "bn", label: "বাংলা (Bengali)", llmName: "Bengali (বাংলা)" },
  { code: "hi", label: "हिन्दी (Hindi)", llmName: "Hindi (हिन्दी)" },
  { code: "en", label: "English", llmName: "English" },
  { code: "as", label: "অসমীয়া (Assamese)", llmName: "Assamese (অসমীয়া)" },
  { code: "ta", label: "தமிழ் (Tamil)", llmName: "Tamil (தமிழ்)" },
  { code: "te", label: "తెలుగు (Telugu)", llmName: "Telugu (తెలుగు)" },
  { code: "mr", label: "मराठी (Marathi)", llmName: "Marathi (मराठी)" },
  { code: "gu", label: "ગુજરાતી (Gujarati)", llmName: "Gujarati (ગુજરાતી)" },
  { code: "kn", label: "ಕನ್ನಡ (Kannada)", llmName: "Kannada (ಕನ್ನಡ)" },
  { code: "ml", label: "മലയാളം (Malayalam)", llmName: "Malayalam (മലയാളം)" },
  { code: "pa", label: "ਪੰਜਾਬੀ (Punjabi)", llmName: "Punjabi (ਪੰਜਾਬੀ)" },
  { code: "or", label: "ଓଡ଼ିଆ (Odia)", llmName: "Odia (ଓଡ଼ିଆ)" },
  { code: "ur", label: "اردو (Urdu)", llmName: "Urdu (اردو)" },
  { code: "es", label: "Español (Spanish)", llmName: "Spanish (Español)" },
  { code: "fr", label: "Français (French)", llmName: "French (Français)" },
  { code: "de", label: "Deutsch (German)", llmName: "German (Deutsch)" },
  { code: "pt", label: "Português (Portuguese)", llmName: "Portuguese (Português)" },
  { code: "it", label: "Italiano (Italian)", llmName: "Italian (Italiano)" },
  { code: "ar", label: "العربية (Arabic)", llmName: "Arabic (العربية)" },
  { code: "ja", label: "日本語 (Japanese)", llmName: "Japanese (日本語)" },
  { code: "ko", label: "한국어 (Korean)", llmName: "Korean (한국어)" },
  { code: "zh", label: "中文 (Chinese)", llmName: "Simplified Chinese (中文)" },
  { code: "ru", label: "Русский (Russian)", llmName: "Russian (Русский)" },
  { code: "tr", label: "Türkçe (Turkish)", llmName: "Turkish (Türkçe)" },
  { code: "th", label: "ไทย (Thai)", llmName: "Thai (ไทย)" },
  { code: "vi", label: "Tiếng Việt (Vietnamese)", llmName: "Vietnamese (Tiếng Việt)" },
  { code: "id", label: "Bahasa Indonesia", llmName: "Indonesian (Bahasa Indonesia)" },
  { code: "custom", label: "Other / Custom Language...", llmName: "English" },
];


export const STORY_AUDIO_CUE_GROUPS: { labelEn: string; labelBn: string; options: { value: string; bn: string }[] }[] = [
  {
    labelEn: "Rain, Night & Ambience",
    labelBn: "বৃষ্টি, রাত ও পরিবেশের শব্দ",
    options: [
      { value: "Soft monsoon rain on windowpane, distant thunder", bn: "জানালায় হালকা বর্ষার বৃষ্টি ও দূরের মেঘ" },
      { value: "Quiet late-night room tone, soft clock ticking", bn: "নিঝুম রাতের ঘরের পরিবেশ ও ঘড়ির টিকটিক" },
      { value: "Night breeze, faint crickets, distant city hum", bn: "রাতের হালকা বাতাস ও দূরের শহরের শব্দ" },
      { value: "Morning birdsong, gentle wind through curtains", bn: "সকালের পাখির ডাক ও পর্দার নরম হাওয়া" },
    ],
  },
  {
    labelEn: "Romantic, Calm & Emotional BGM",
    labelBn: "রোমান্টিক, শান্ত ও আবেগঘন মিউজিক",
    options: [
      { value: "Soft solo acoustic piano, warm nostalgic tone", bn: "নরম পিয়ানো ও আবেগঘন সুর" },
      { value: "Gentle acoustic guitar melody, intimate mood", bn: "মৃদু অ্যাকোস্টিক গিটার ও ঘরোয়া মুড" },
      { value: "Soulful Indian flute (bansuri) with subtle tanpura drone", bn: "বাঁশির করুণ/রোমান্টিক সুর ও তানপুরা" },
      { value: "Warm cello and string swell, emotional climax", bn: "গভীর চেলো ও স্ট্রিংস — আবেগঘন মুহূর্ত" },
    ],
  },
  {
    labelEn: "Mystery, Drama & Suspense",
    labelBn: "রহস্য, ড্রামা ও টানটান উত্তেজনা",
    options: [
      { value: "Low ambient synth drone, subtle heartbeat pulse", bn: "হালকা সাসপেন্স ড্রোন ও হার্টবিট" },
      { value: "Sparse dark piano notes, echoing tension", bn: "অন্ধকার রহস্যময় পিয়ানো" },
      { value: "Rising orchestral tension strings", bn: "উত্তেজনাপূর্ণ অর্কেস্ট্রা স্ট্রিংস" },
    ],
  },
  {
    labelEn: "City, Action & Foley SFX",
    labelBn: "শহর, অ্যাকশন ও ফলি সাউন্ড",
    options: [
      { value: "Busy downtown street traffic, faint footsteps & chatter", bn: "ব্যস্ত রাস্তার গাড়ি ও মানুষের গুঞ্জন" },
      { value: "Corporate office ambience, soft keyboard typing & AC hum", bn: "অফিসের পরিবেশ ও হালকা কিবোর্ড সাউন্ড" },
      { value: "Echoing footsteps on wooden floor, slow door creak", bn: "কাঠের মেঝেতে পায়ের শব্দ ও দরজা খোলা" },
      { value: "High-energy percussion & cinematic chase pulse", bn: "দ্রুত তালের অ্যাকশন ড্রামস ও থ্রিলার বিট" },
    ],
  },
];

// Resilient JSON parser for local LLMs (Gemma/Llama/Qwen) that emit literal newlines,
// unescaped quotes, trailing commas, or truncated strings inside JSON responses.
export function repairJsonControlChars(input: string): string {
  let out = "";
  let inString = false;
  let escaped = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
      } else if (ch === "\\") {
        out += ch;
        escaped = true;
      } else if (ch === '"') {
        out += ch;
        inString = false;
      } else if (ch === "\n") {
        out += "\\n";
      } else if (ch === "\r") {
        // skip CR
      } else if (ch === "\t") {
        out += "\\t";
      } else {
        out += ch;
      }
    } else {
      if (ch === '"') {
        inString = true;
      }
      out += ch;
    }
  }
  if (inString) {
    out += '"';
  }
  return out;
}

export function balanceJsonClosers(input: string): string {
  const stack: string[] = [];
  let inString = false;
  let escaped = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
    } else {
      if (ch === '"') inString = true;
      else if (ch === "{") stack.push("}");
      else if (ch === "[") stack.push("]");
      else if (ch === "}" || ch === "]") {
        if (stack.length > 0 && stack[stack.length - 1] === ch) stack.pop();
      }
    }
  }
  let res = input.replace(/,\s*$/, "");
  while (stack.length > 0) {
    res += stack.pop();
  }
  return res;
}

export function safeParseLlmJson(rawText: string): Record<string, any> | null {
  const cleaned = String(rawText || "")
    .replace(/```json\s*/gi, "")
    .replace(/```/g, "")
    .trim();
  const startIdx = cleaned.indexOf("{");
  if (startIdx < 0) return null;
  const lastBrace = cleaned.lastIndexOf("}");
  const candidates = [
    lastBrace > startIdx ? cleaned.slice(startIdx, lastBrace + 1) : cleaned.slice(startIdx),
    cleaned.slice(startIdx),
  ];
  for (const cand of candidates) {
    try {
      const parsed = JSON.parse(cand);
      if (parsed && typeof parsed === "object") return parsed;
    } catch {
      // try repaired
    }
    try {
      const repaired = balanceJsonClosers(
        repairJsonControlChars(cand).replace(/,\s*([}\]])/g, "$1")
      );
      const parsed = JSON.parse(repaired);
      if (parsed && typeof parsed === "object") return parsed;
    } catch {
      // try next candidate
    }
  }
  return null;
}

export function extractLooseJsonField(rawText: string, key: string, nextKeys: string[]): string {
  const cleaned = String(rawText || "")
    .replace(/```json\s*/gi, "")
    .replace(/```/g, "")
    .trim();
  const keyRe = new RegExp(`"${key}"\\s*:\\s*"`, "i");
  const m = keyRe.exec(cleaned);
  if (!m) return "";
  const rest = cleaned.slice(m.index + m[0].length);
  if (nextKeys.length > 0) {
    const nextAlt = nextKeys.map((k) => `(?:"${k}"\\s*:)`).join("|");
    const endRe = new RegExp(`"\\s*,?\\s*(?:${nextAlt})`, "i");
    const em = endRe.exec(rest);
    if (em) {
      return rest.slice(0, em.index).replace(/\\n/g, "\n").replace(/\\"/g, '"').trim();
    }
  }
  const endObj = rest.search(/"\s*}\s*$/);
  const sliced = endObj >= 0 ? rest.slice(0, endObj) : rest.replace(/"?\s*}?\s*$/, "");
  return sliced.replace(/\\n/g, "\n").replace(/\\"/g, '"').trim();
}

