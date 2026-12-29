import React, { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Globe,
  LayoutGrid,
  Plus,
  Trash2,
  Sparkles,
  Copy,
  Check,
  Printer,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Cloud,
  Zap,
  FileText,
  Image as ImageIcon,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Upload,
  Volume2,
} from "lucide-react";
import {
  AdAsset,
  ApiProviderConfig,
  AudienceProfile,
  BubbleStyle,
  CartoonScene,
  ComicBubble,
  ComicPanel,
  Language,
  StoryScene,
} from "../types/studio";
import { buildAuthHeaders, generateWithLlm } from "../utils/llm";
import { confirmOverwrite } from "../utils/contentGuard";
import { scheduleDiskJsonWrite } from "../utils/diskSync";
import {
  cleanSmallLlmPrompt,
  COMIC_PANEL_SYSTEM_GUIDELINE,
  STORYBOOK_PAGE_SYSTEM_GUIDELINE,
  buildProductionBibleContext,
  getStoryLanguageName,
} from "../utils/promptGuidelines";

export interface BookPublishersProps {
  cartoonScenes: CartoonScene[];
  onChangeCartoonScenes: (scenes: CartoonScene[]) => void;
  comicPanels: ComicPanel[];
  onChangeComicPanels: (panels: ComicPanel[]) => void;
  language: Language;
  scenes: StoryScene[];
  audience: AudienceProfile;
  keyframeAssets: AdAsset[];
  providers: ApiProviderConfig[];
  activeProjectPath?: string | null;
}

type BookMode = "storybook" | "comic";

const BG_THEMES = [
  { id: "midnight", label: "Midnight Indigo", cls: "from-indigo-950 via-slate-900 to-teal-950" },
  { id: "monsoon", label: "Monsoon Dusk", cls: "from-slate-900 via-cyan-950 to-slate-950" },
  { id: "amber", label: "Golden Lantern", cls: "from-amber-950 via-stone-900 to-orange-950" },
  { id: "crimson", label: "Dramatic Ink", cls: "from-rose-950 via-slate-950 to-zinc-900" },
  { id: "emerald", label: "Forest Mist", cls: "from-emerald-950 via-slate-900 to-cyan-950" },
];

const BUBBLE_POSITIONS = [
  { label: "Top", x: 50, y: 14 },
  { label: "Upper-Left", x: 28, y: 26 },
  { label: "Upper-Right", x: 72, y: 26 },
  { label: "Lower-Left", x: 28, y: 74 },
  { label: "Lower-Right", x: 72, y: 74 },
  { label: "Bottom", x: 50, y: 84 },
];

const BOOK_LANGUAGE_OPTIONS: { code: string; label: string; llmName: string }[] = [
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


const STORY_AUDIO_CUE_GROUPS: { labelEn: string; labelBn: string; options: { value: string; bn: string }[] }[] = [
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

export const BookPublishers: React.FC<BookPublishersProps> = ({
  cartoonScenes,
  onChangeCartoonScenes,
  comicPanels,
  onChangeComicPanels,
  language,
  scenes,
  audience,
  keyframeAssets,
  providers,
  activeProjectPath,
}) => {
  const bn = language === "bn";
  const [bookLangCode, setBookLangCode] = useState<string>(() => {
    try {
      const saved = localStorage.getItem("afas_book_lang_v1");
      if (saved) return saved;
    } catch {
      // ignore storage errors
    }
    const fallback = (audience.storyLanguage || language || "bn").toLowerCase();
    return BOOK_LANGUAGE_OPTIONS.some((o) => o.code === fallback) ? fallback : "bn";
  });
  const [customBookLang, setCustomBookLang] = useState<string>(() => {
    try {
      return localStorage.getItem("afas_book_lang_custom_v1") || "";
    } catch {
      return "";
    }
  });
  const selectedBookLangObj =
    BOOK_LANGUAGE_OPTIONS.find((o) => o.code === bookLangCode) || BOOK_LANGUAGE_OPTIONS[0];
  const resolvedBookLangName =
    bookLangCode === "custom"
      ? customBookLang.trim() || getStoryLanguageName(audience.storyLanguage || language)
      : selectedBookLangObj.llmName;
  const handleSelectBookLang = (code: string) => {
    setBookLangCode(code);
    try {
      localStorage.setItem("afas_book_lang_v1", code);
    } catch {
      // ignore
    }
  };
  const handleChangeCustomBookLang = (val: string) => {
    setCustomBookLang(val);
    try {
      localStorage.setItem("afas_book_lang_custom_v1", val);
    } catch {
      // ignore
    }
  };
  const [mode, setMode] = useState<BookMode>("storybook");

  // Story Book pages (stored cleanly on top of cartoonScenes so diskSync & existing saves work seamlessly)
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [activePanelIdx, setActivePanelIdx] = useState(0);
  const [comicChapterFilter, setComicChapterFilter] = useState<number | "all">("all");

  // Per-item generated or uploaded external media (runtime cache)
  const [pageImages, setPageImages] = useState<Record<string, string>>({});
  const [panelImages, setPanelImages] = useState<Record<string, string>>({});
  const [pageAudios, setPageAudios] = useState<Record<string, { name: string; url: string }>>({});

  const handleUploadImageFile = (target: "page" | "panel", itemId: string, file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === "string" ? reader.result : "";
      if (!url) return;
      if (target === "page") setPageImages((prev) => ({ ...prev, [itemId]: url }));
      else setPanelImages((prev) => ({ ...prev, [itemId]: url }));
      setStatusMsg({
        kind: "ok",
        text: bn ? `ছবি অ্যাটাচ করা হয়েছে: ${file.name}` : `Attached image: ${file.name}`,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleUploadAudioFile = (itemId: string, file: File | null) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPageAudios((prev) => ({ ...prev, [itemId]: { name: file.name, url } }));
    setStatusMsg({
      kind: "ok",
      text: bn ? `অডিও অ্যাটাচ করা হয়েছে: ${file.name}` : `Attached audio: ${file.name}`,
    });
  };

  // Collapsible prompt drawers & UI status
  const [showPagePrompt, setShowPagePrompt] = useState(false);
  const [storyBookFormat, setStoryBookFormat] = useState<"pdf" | "audio">(() => {
    try {
      const v = localStorage.getItem("afas_storybook_format_v1");
      return v === "audio" ? "audio" : "pdf";
    } catch {
      return "pdf";
    }
  });
  const [showAudioCue, setShowAudioCue] = useState(true);
  const updateStoryBookFormat = (fmt: "pdf" | "audio") => {
    setStoryBookFormat(fmt);
    try {
      localStorage.setItem("afas_storybook_format_v1", fmt);
    } catch {
      // ignore storage errors
    }
  };
  const [showPanelPrompt, setShowPanelPrompt] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const enabledLlms = useMemo(
    () => providers.filter((p) => p.enabled && (p.category === "llm" || p.isCustom)),
    [providers]
  );
  const enabledImageProviders = useMemo(
    () => providers.filter((p) => p.enabled && (p.category === "image" || p.isCustom)),
    [providers]
  );

  // Ensure safe active indices
  const activePage = cartoonScenes[activePageIdx] || cartoonScenes[0] || null;
  const activePanel = comicPanels[activePanelIdx] || comicPanels[0] || null;

  useEffect(() => {
    if (activePageIdx >= cartoonScenes.length && cartoonScenes.length > 0) {
      setActivePageIdx(cartoonScenes.length - 1);
    }
  }, [cartoonScenes.length, activePageIdx]);

  useEffect(() => {
    if (activePanelIdx >= comicPanels.length && comicPanels.length > 0) {
      setActivePanelIdx(comicPanels.length - 1);
    }
  }, [comicPanels.length, activePanelIdx]);

  // Auto-sync book data to disk whenever pages or panels change
  useEffect(() => {
    if (!activeProjectPath) return;
    scheduleDiskJsonWrite(activeProjectPath, "06_storybook_flipbook/storybook_pages.json", cartoonScenes, 450);
  }, [activeProjectPath, cartoonScenes]);

  useEffect(() => {
    if (!activeProjectPath) return;
    scheduleDiskJsonWrite(activeProjectPath, "06_storybook_flipbook/flipbook_pages.json", comicPanels, 450);
  }, [activeProjectPath, comicPanels]);

  const copyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  // Pick a matching keyframe image if user already created one in ImageGenStudio
  const findFallbackImage = (index: number): string | undefined => {
    const asset = keyframeAssets.find((a) => a.imageUrl);
    if (!asset) return undefined;
    const byIdx = keyframeAssets.filter((a) => a.imageUrl)[index];
    return byIdx?.imageUrl || asset.imageUrl;
  };

  // ---------- Story Book Actions ----------
  const handleAddStoryPage = () => {
    const num = cartoonScenes.length + 1;
    const next: CartoonScene = {
      id: `pg-${Date.now()}`,
      title: bn ? `অধ্যায় / পাতা ${num}` : `Page ${num}`,
      style: "Watercolor & Ink Storybook",
      durationSec: 12,
      voiceActor: bn ? "কথক" : "Narrator",
      dialogue: bn
        ? "বাইরে হালকা বৃষ্টি ঝরছে। পুরোনো ঘরের জানালায় টিমটিম করে জ্বলছে একটা প্রদীপ—এখান থেকেই শুরু হলো গল্পের নতুন অধ্যায়।"
        : "Soft rain drifted outside the old window while a warm lamp flickered quietly—marking the beginning of a new chapter.",
      motionPrompt:
        "Warm literary watercolor storybook illustration, quiet vintage room beside a rain-streaked window, glowing brass lamp on wooden desk, soft shadows, rich atmospheric depth, no text",
    };
    const updated = [...cartoonScenes, next];
    onChangeCartoonScenes(updated);
    setActivePageIdx(updated.length - 1);
  };

  const handleUpdateStoryPage = (id: string, patch: Partial<CartoonScene>) => {
    onChangeCartoonScenes(
      cartoonScenes.map((p) => (p.id === id ? { ...p, ...patch } : p))
    );
  };

  const handleDeleteStoryPage = async (id: string) => {
    if (cartoonScenes.length <= 1) return;
    const target = cartoonScenes.find((p) => p.id === id);
    const ok = await confirmOverwrite(true, {
      language,
      bnLabel: `স্টোরি বুক পাতা "${target?.title || id}"`,
      enLabel: `Story Book page "${target?.title || id}"`,
      bnHint: "না/বাতিল চাপলে এই পাতাটি ডিলিট হবে না।",
      enHint: "Click Cancel to keep this page.",
      danger: true,
    });
    if (!ok) return;
    onChangeCartoonScenes(cartoonScenes.filter((p) => p.id !== id));
  };

  const handleBuildChapterBookFromScenes = () => {
    if (scenes.length === 0) return;
    const grouped = new Map<number, StoryScene[]>();
    scenes.forEach((sc, idx) => {
      const chNo = sc.shotNumber && sc.shotNumber >= 1 ? sc.shotNumber : idx + 1;
      const arr = grouped.get(chNo) || [];
      arr.push(sc);
      grouped.set(chNo, arr);
    });
    const chapters: CartoonScene[] = Array.from(grouped.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([chNo, groupScenes]) => {
        const chTitle = groupScenes[0]?.title || (bn ? `অধ্যায় ${chNo}` : `Chapter ${chNo}`);
        const continuousParagraphs = groupScenes
          .map((sc) => {
            const dlgText = sc.dialogues?.map((d) => `“${d.text}”`).join(" ") || "";
            return [sc.visualPrompt || "", dlgText].filter(Boolean).join(" ").trim();
          })
          .filter(Boolean)
          .join("\n\n");
        const totalDur = groupScenes.reduce((acc, s) => acc + (s.durationSec || 10), 0);
        return {
          id: `ch-${chNo}-${Date.now()}`,
          chapterNumber: chNo,
          chapterTitle: chTitle,
          imagePlacement: "start",
          shotLabel: `${groupScenes.length} ${bn ? "শট" : "shots"}`,
          title: `${bn ? "অধ্যায়" : "Chapter"} ${chNo}: ${chTitle}`,
          style: "Literary Storybook Illustration",
          durationSec: totalDur,
          voiceActor: groupScenes[0]?.dialogues?.[0]?.speaker || (bn ? "কথক" : "Narrator"),
          dialogue: continuousParagraphs,
          motionPrompt: `${groupScenes[0]?.visualPrompt || "Cinematic storybook chapter illustration"}, no text, clean composition`,
        };
      });
    onChangeCartoonScenes(chapters);
    setActivePageIdx(0);
    setStatusMsg({
      kind: "ok",
      text: bn
        ? `${scenes.length}টি শট থেকে ${chapters.length}টি অধ্যায়-ভিত্তিক স্টোরি বুক চ্যাপ্টার তৈরি হয়েছে।`
        : `Grouped ${scenes.length} shots into ${chapters.length} chapter-wise Story Book pages.`,
    });
  };

  const handleBuildChapterComicsFromScenes = () => {
    if (scenes.length === 0) return;
    const panels: ComicPanel[] = scenes.map((sc, idx) => {
      const chNo = sc.shotNumber && sc.shotNumber >= 1 ? sc.shotNumber : Math.floor(idx / 3) + 1;
      const bubbles: ComicBubble[] = (sc.dialogues || []).slice(0, 3).map((d, bi) => ({
        id: `cb-${sc.id}-${bi}`,
        speaker: d.speaker || "Narrator",
        text: d.text,
        style: bi === 0 ? "caption" : "speech",
        x: bi === 0 ? 50 : bi % 2 === 1 ? 30 : 70,
        y: bi === 0 ? 15 : 72,
      }));
      return {
        id: `cp-ch${chNo}-${idx + 1}`,
        panelNumber: idx + 1,
        chapterNumber: chNo,
        chapterTitle: `${bn ? "অধ্যায়" : "Chapter"} ${chNo}`,
        shotLabel: `Shot ${idx + 1}`,
        title: sc.title || `Shot ${idx + 1}`,
        scenePrompt: `${sc.visualPrompt || "Dramatic comic book panel"}, no text, no speech bubbles, clean composition`,
        characterAction: sc.cameraMove || "Dynamic cinematic framing",
        bgGradient: BG_THEMES[idx % BG_THEMES.length].cls,
        bubbles,
      };
    });
    onChangeComicPanels(panels);
    setComicChapterFilter("all");
    setActivePanelIdx(0);
    setStatusMsg({
      kind: "ok",
      text: bn
        ? `${panels.length}টি শট অধ্যায়-ভিত্তিক কমিক স্লাইডে রূপান্তর হয়েছে।`
        : `Converted ${panels.length} shots into chapter-wise Comic slides.`,
    });
  };

  const handleConvertAllScenesToStoryBook = () => {
    if (scenes.length === 0) return;
    const converted: CartoonScene[] = scenes.map((sc, i) => {
      const dlgText = sc.dialogues?.map((d) => `“${d.text}”`).join(" ") || "";
      const proseParts = [
        sc.location ? `${sc.location}।` : "",
        sc.visualPrompt || "",
        dlgText,
      ].filter(Boolean);
      return {
        id: `pg-sc-${sc.id}-${i}`,
        title: sc.title || (bn ? `পাতা ${i + 1}` : `Page ${i + 1}`),
        style: "Literary Storybook Illustration",
        durationSec: sc.durationSec || 10,
        voiceActor: sc.dialogues?.[0]?.speaker || (bn ? "কথক" : "Narrator"),
        dialogue: proseParts.join(" "),
        motionPrompt: sc.visualPrompt || "Cinematic storybook illustration, no text",
      };
    });
    onChangeCartoonScenes(converted);
    setActivePageIdx(0);
    setStatusMsg({
      kind: "ok",
      text: bn
        ? `${converted.length}টি সিন স্টোরিবুকের পাতায় রূপান্তর করা হয়েছে।`
        : `Converted ${converted.length} scenes into Story Book pages.`,
    });
  };

  const handleGenerateStoryPageWithLlm = async () => {
    if (!activePage) return;
    const llm = enabledLlms[0];
    if (!llm) {
      setStatusMsg({
        kind: "err",
        text: bn
          ? "পাতা জেনারেট করতে API Hub-এ একটি LLM চালু করুন।"
          : "Enable an LLM in API Hub to generate storybook prose.",
      });
      return;
    }
    if ((activePage.dialogue || "").trim().length > 25) {
      const ok = await confirmOverwrite(true, {
        language,
        bnLabel: `পাতা "${activePage.title}"-এর বর্তমান গল্পের লেখা`,
        enLabel: `current story text on "${activePage.title}"`,
        bnHint: "Cancel চাপলে আপনার আগের লেখা অপরিবর্তিত থাকবে।",
        enHint: "Click Cancel to keep your current page prose untouched.",
      });
      if (!ok) return;
    }
    setBusy(true);
    setStatusMsg(null);
    try {
      const sourceScene = scenes[activePageIdx] || scenes[0];
      const targetLang = resolvedBookLangName;
      const userPrompt = [
        buildProductionBibleContext(audience),
        `STRICT BOOK LANGUAGE LOCK: Write ALL reader-facing storybook prose (narration, action, dialogue, sensory details) STRICTLY in ${targetLang} using its native script. Even if the source notes contain English or mixed languages, translate and adapt everything naturally into ${targetLang}. Keep ONLY the hidden illustration prompt after ---IMAGE_PROMPT_EN--- in 100% pure ENGLISH.`,
        `Page Title: ${activePage.title}`,
        `Current Draft / Scene Notes: ${sourceScene ? `${sourceScene.location || ""} | ${sourceScene.visualPrompt} | ${sourceScene.dialogues?.map((d) => `${d.speaker}: ${d.text}`).join(" / ")}` : activePage.dialogue}`,
        `Write this page as rich flowing narrative prose in ${targetLang}, weaving background, props, mood, and action naturally.`,
      ].join("\n");

      const res = await generateWithLlm(llm, STORYBOOK_PAGE_SYSTEM_GUIDELINE, userPrompt);
      const parts = res.text.split("---IMAGE_PROMPT_EN---");
      const prose = parts[0].trim();
      const imgPromptEn = cleanSmallLlmPrompt(parts[1] || activePage.motionPrompt);
      handleUpdateStoryPage(activePage.id, {
        dialogue: prose || activePage.dialogue,
        motionPrompt: imgPromptEn || activePage.motionPrompt,
      });
      setStatusMsg({
        kind: "ok",
        text: bn
          ? "গল্পের পাতা ও ইংরেজি ইলাস্ট্রেশন প্রম্পট তৈরি হয়েছে।"
          : "Generated narrative page prose + English illustration prompt.",
      });
    } catch (err) {
      setStatusMsg({
        kind: "err",
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setBusy(false);
    }
  };

  // ---------- Comic Book Actions ----------
  const handleAddComicPanel = () => {
    const num = comicPanels.length + 1;
    const panel: ComicPanel = {
      id: `pnl-${Date.now()}`,
      panelNumber: num,
      title: bn ? `প্যানেল ${num}` : `Panel ${num}`,
      scenePrompt:
        "2D graphic novel comic panel, expressive character framing, dramatic ink outlines, cinematic rim lighting, no text, no speech bubbles, clean composition",
      characterAction: bn ? "চমকে পিছনে তাকাল" : "Turns back in surprise",
      bgGradient: BG_THEMES[(num - 1) % BG_THEMES.length].cls,
      bubbles: [
        {
          id: `bub-${Date.now()}-1`,
          text: bn ? "রাত ১১টা। পুরোনো কলকাতা।" : "11:00 PM. Quiet rain outside.",
          style: "caption",
          x: 50,
          y: 12,
        },
        {
          id: `bub-${Date.now()}-2`,
          text: bn ? "তুমি সত্যিই এসেছ?" : "You actually came?",
          style: "speech",
          x: 68,
          y: 72,
        },
      ],
    };
    const updated = [...comicPanels, panel];
    onChangeComicPanels(updated);
    setActivePanelIdx(updated.length - 1);
  };

  const handleUpdatePanel = (id: string, patch: Partial<ComicPanel>) => {
    onChangeComicPanels(
      comicPanels.map((p) => (p.id === id ? { ...p, ...patch } : p))
    );
  };

  const handleDeletePanel = async (id: string) => {
    if (comicPanels.length <= 1) return;
    const target = comicPanels.find((p) => p.id === id);
    const ok = await confirmOverwrite(true, {
      language,
      bnLabel: `কমিক প্যানেল #${target?.panelNumber || ""} "${target?.title || ""}"`,
      enLabel: `Comic Panel #${target?.panelNumber || ""} "${target?.title || ""}"`,
      bnHint: "না/বাতিল চাপলে এই প্যানেলটি ডিলিট হবে না।",
      enHint: "Click Cancel to keep this panel.",
      danger: true,
    });
    if (!ok) return;
    onChangeComicPanels(
      comicPanels
        .filter((p) => p.id !== id)
        .map((p, idx) => ({ ...p, panelNumber: idx + 1 }))
    );
  };

  const handleAddBubble = (style: BubbleStyle) => {
    if (!activePanel) return;
    const presetPos = BUBBLE_POSITIONS[activePanel.bubbles.length % BUBBLE_POSITIONS.length];
    const bub: ComicBubble = {
      id: `bub-${Date.now()}`,
      style,
      text:
        style === "caption"
          ? bn
            ? "নতুন ক্যাপশন..."
            : "Caption..."
          : style === "shout"
          ? bn
            ? "ঝমঝম!"
            : "BOOM!"
          : style === "thought"
          ? bn
            ? "কী হতে চলেছে?"
            : "What happens next?"
          : bn
          ? "সংলাপ লিখুন..."
          : "Dialogue...",
      x: presetPos.x,
      y: presetPos.y,
    };
    handleUpdatePanel(activePanel.id, { bubbles: [...activePanel.bubbles, bub] });
  };

  const handleUpdateBubble = (bubbleId: string, patch: Partial<ComicBubble>) => {
    if (!activePanel) return;
    handleUpdatePanel(activePanel.id, {
      bubbles: activePanel.bubbles.map((b) =>
        b.id === bubbleId ? { ...b, ...patch } : b
      ),
    });
  };

  const handleDeleteBubble = async (bubbleId: string) => {
    if (!activePanel) return;
    const bub = activePanel.bubbles.find((b) => b.id === bubbleId);
    const ok = await confirmOverwrite(true, {
      language,
      bnLabel: `বাবল "${(bub?.text || "").slice(0, 30)}"`,
      enLabel: `speech bubble "${(bub?.text || "").slice(0, 30)}"`,
      bnHint: "না/বাতিল চাপলে এই বাবলটি মুছবে না।",
      enHint: "Click Cancel to keep this bubble.",
      danger: true,
    });
    if (!ok) return;
    handleUpdatePanel(activePanel.id, {
      bubbles: activePanel.bubbles.filter((b) => b.id !== bubbleId),
    });
  };

  const handleGenerateComicPanelWithLlm = async () => {
    if (!activePanel) return;
    const llm = enabledLlms[0];
    if (!llm) {
      setStatusMsg({
        kind: "err",
        text: bn
          ? "কমিক প্যানেল জেনারেট করতে API Hub-এ একটি LLM চালু করুন।"
          : "Enable an LLM in API Hub to generate comic panels.",
      });
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    try {
      const sourceScene = scenes[activePanelIdx] || scenes[0];
      const targetLang = resolvedBookLangName;
      const userPrompt = [
        buildProductionBibleContext(audience),
        `STRICT BOOK LANGUAGE LOCK: Keep the existing Panel Title unchanged. Write caption, speech bubble, and sfx STRICTLY in ${targetLang} using its native script (even if source notes are in English or mixed languages). Write imagePromptEn in 100% pure ENGLISH ending with 'bold ink outlines, no text, no speech bubbles, clean composition'.`,
        `Panel #${activePanel.panelNumber}: ${activePanel.title}`,
        `Source Beat: ${sourceScene ? `${sourceScene.visualPrompt} | ${sourceScene.dialogues?.map((d) => d.text).join(" / ")}` : activePanel.characterAction}`,
        `Return ONLY JSON: { "caption", "speech", "sfx", "imagePromptEn" }`,
      ].join("\n");

      const res = await generateWithLlm(llm, COMIC_PANEL_SYSTEM_GUIDELINE, userPrompt);
      const rawJson = res.text.replace(/```json|```/g, "").trim();
      const match = rawJson.match(/\{[\s\S]*\}/);
      if (!match) throw new Error("LLM did not return valid panel JSON.");
      const parsed = JSON.parse(match[0]);
      const bubbles: ComicBubble[] = [];
      if (parsed.caption) {
        bubbles.push({ id: `bub-c-${Date.now()}`, style: "caption", text: String(parsed.caption), x: 50, y: 12 });
      }
      if (parsed.speech) {
        bubbles.push({ id: `bub-s-${Date.now()}`, style: "speech", text: String(parsed.speech), x: 65, y: 74 });
      }
      if (parsed.sfx) {
        bubbles.push({ id: `bub-x-${Date.now()}`, style: "shout", text: String(parsed.sfx), x: 24, y: 34 });
      }
      handleUpdatePanel(activePanel.id, {
        // Keep panel title untouched when auto-generating with LLM
        scenePrompt: cleanSmallLlmPrompt(String(parsed.imagePromptEn || activePanel.scenePrompt)),
        bubbles: bubbles.length > 0 ? bubbles : activePanel.bubbles,
      });
      setStatusMsg({
        kind: "ok",
        text: bn
          ? "কমিক প্যানেল + ইংরেজি আর্ট প্রম্পট তৈরি হয়েছে।"
          : "Generated comic panel + English art prompt.",
      });
    } catch (err) {
      setStatusMsg({
        kind: "err",
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setBusy(false);
    }
  };

  // ---------- Live Image Generation for Page / Panel ----------
  const handleGenerateArtwork = async (target: "page" | "panel") => {
    const imgProvider = enabledImageProviders[0];
    if (!imgProvider) {
      setStatusMsg({
        kind: "err",
        text: bn
          ? "ছবি তৈরি করতে API Hub-এ একটি Image প্রোভাইডার চালু করুন।"
          : "Enable an Image provider in API Hub to generate artwork.",
      });
      return;
    }
    const prompt = target === "page" ? activePage?.motionPrompt : activePanel?.scenePrompt;
    const itemId = target === "page" ? activePage?.id : activePanel?.id;
    if (!prompt || !itemId) return;

    setBusy(true);
    setStatusMsg(null);
    try {
      const base = imgProvider.endpoint.replace(/\/+$/, "");
      const url = base.endsWith("/images/generations") ? base : `${base}/images/generations`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...buildAuthHeaders(imgProvider) },
        body: JSON.stringify({
          model: imgProvider.model,
          prompt,
          n: 1,
          size: "1024x576",
          response_format: "b64_json",
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const first = data?.data?.[0] || data?.images?.[0] || {};
      const imgUrl = first?.b64_json
        ? `data:image/png;base64,${first.b64_json}`
        : typeof first?.url === "string"
        ? first.url
        : null;
      if (!imgUrl) throw new Error("No image returned from provider.");
      if (target === "page") setPageImages((prev) => ({ ...prev, [itemId]: imgUrl }));
      else setPanelImages((prev) => ({ ...prev, [itemId]: imgUrl }));
      setStatusMsg({
        kind: "ok",
        text: bn ? "ইলাস্ট্রেশন সফলভাবে তৈরি হয়েছে।" : "Artwork generated successfully.",
      });
    } catch (err) {
      setStatusMsg({
        kind: "err",
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header + Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-100">
            <BookOpen className="h-6 w-6 text-teal-400" />
            {bn ? "বুক পাবলিশার্স" : "Book Publishers"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            {bn
              ? "মূল ভাষায় প্যারাগ্রাফ স্টোরিবুক ও স্পিচ-বাবল কমিক বুক — পেছনে স্বয়ংক্রিয় ইংরেজি ইলাস্ট্রেশন প্রম্পট।"
              : "Publish paragraph-style Story Books and panel-based Comic Books in your story's native language with clean English art prompts."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-500/40 bg-slate-950 px-2.5 py-1"
            title={
              bn
                ? "বই ও কমিক লেখার ভাষা নির্বাচন করুন (ইমেজ প্রম্পট ইংরেজিতেই থাকবে)"
                : "Select target book/comic language (illustration prompts stay English)"
            }
          >
            <Globe className="h-3.5 w-3.5 shrink-0 text-teal-400" />
            <span className="hidden text-[10.5px] font-semibold uppercase tracking-wide text-slate-400 sm:inline">
              {bn ? "বইয়ের ভাষা:" : "Book Lang:"}
            </span>
            <select
              value={bookLangCode}
              onChange={(e) => handleSelectBookLang(e.target.value)}
              className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-semibold text-teal-200 focus:border-teal-400 focus:outline-none"
            >
              {BOOK_LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>
            {bookLangCode === "custom" && (
              <input
                type="text"
                value={customBookLang}
                onChange={(e) => handleChangeCustomBookLang(e.target.value)}
                placeholder={bn ? "ভাষার নাম লিখুন..." : "Type language..."}
                className="w-32 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
              />
            )}
          </div>

          <div className="inline-flex rounded-xl border border-slate-700 bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => setMode("storybook")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === "storybook"
                  ? "bg-teal-500 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              {bn ? "স্টোরি বুক (প্যারাগ্রাফ)" : "Story Book"}
            </button>
            <button
              type="button"
              onClick={() => setMode("comic")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === "comic"
                  ? "bg-teal-500 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              {bn ? "কমিক বুক (প্যানেল)" : "Comic Book"}
            </button>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-teal-500/50"
          >
            <Printer className="h-3.5 w-3.5 text-teal-400" />
            {bn ? "প্রিন্ট / PDF" : "Print / PDF"}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
            statusMsg.kind === "ok"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/40 bg-rose-500/10 text-rose-200"
          }`}
        >
          {statusMsg.kind === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* ==================== MODE 1: STORY BOOK ==================== */}
      {mode === "storybook" && (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left Page Index */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-3 lg:col-span-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {bn ? `পাতাগুলো (${cartoonScenes.length})` : `Pages (${cartoonScenes.length})`}
              </span>
              <button
                type="button"
                onClick={handleAddStoryPage}
                className="inline-flex items-center gap-1 rounded-md bg-teal-500/15 px-2 py-1 text-[11px] font-semibold text-teal-300 hover:bg-teal-500/25"
              >
                <Plus className="h-3 w-3" />
                {bn ? "পাতা" : "Add"}
              </button>
            </div>
            {/* Story Format Toggle: PDF Story Book vs Audio Story Book */}
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-slate-950 p-0.5 text-[10.5px] font-semibold">
              <button
                type="button"
                onClick={() => updateStoryBookFormat("pdf")}
                className={`rounded-md py-1 transition ${
                  storyBookFormat === "pdf"
                    ? "bg-teal-500 text-slate-950"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {bn ? "PDF বুক" : "PDF Book"}
              </button>
              <button
                type="button"
                onClick={() => updateStoryBookFormat("audio")}
                className={`rounded-md py-1 transition ${
                  storyBookFormat === "audio"
                    ? "bg-amber-500 text-slate-950"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {bn ? "অডিও স্টোরি" : "Audio Story"}
              </button>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              <button
                type="button"
                onClick={handleBuildChapterBookFromScenes}
                className="w-full rounded-lg border border-teal-500/50 bg-teal-500/15 px-2.5 py-1.5 text-[11px] font-bold text-teal-200 hover:bg-teal-500/25"
              >
                {bn ? "অধ্যায় অনুযায়ী বুক তৈরি (Scene → Chapter)" : "Build Chapters (Scene → Chapter)"}
              </button>
              <button
                type="button"
                onClick={handleConvertAllScenesToStoryBook}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-teal-500/50"
              >
                {bn ? "সব শট → আলাদা পাতা" : "Convert All Shots → Separate Pages"}
              </button>
            </div>
            <div className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
              {cartoonScenes.map((pg, idx) => (
                <button
                  key={pg.id}
                  type="button"
                  onClick={() => setActivePageIdx(idx)}
                  className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                    idx === activePageIdx
                      ? "border-teal-500/60 bg-teal-500/10 text-teal-100"
                      : "border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  <span className="truncate font-medium">
                    <span className="mr-1.5 font-mono text-[10px] text-teal-400">
                      {pg.chapterNumber ? `CH${pg.chapterNumber}` : `P${idx + 1}`}
                    </span>
                    {pg.title}
                  </span>
                  {cartoonScenes.length > 1 && (
                    <Trash2
                      className="h-3.5 w-3.5 shrink-0 text-slate-500 hover:text-rose-400"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDeleteStoryPage(pg.id);
                      }}
                    />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Center Editor */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 lg:col-span-4">
            {activePage ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-teal-300">
                    {bn ? `পাতা ${activePageIdx + 1} এডিটর` : `Page ${activePageIdx + 1} Editor`}
                  </span>
                  <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-1 text-[10px]">
                    <span className="text-slate-400">{bn ? "ছবি:" : "Img:"}</span>
                    {(["start", "middle", "end", "none"] as const).map((pos) => (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => handleUpdateStoryPage(activePage.id, { imagePlacement: pos })}
                        className={`rounded px-1.5 py-0.5 font-semibold capitalize ${
                          (activePage.imagePlacement || "start") === pos
                            ? pos === "none"
                              ? "bg-amber-500/25 text-amber-200"
                              : "bg-teal-500/25 text-teal-200"
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                        title={
                          pos === "none"
                            ? bn ? "ছবি বাদ দিন (অপশনাল)" : "Hide / omit image (optional)"
                            : undefined
                        }
                      >
                        {bn
                          ? pos === "start" ? "শুরু" : pos === "middle" ? "মাঝে" : pos === "end" ? "শেষ" : "বাদ"
                          : pos === "none" ? "Off" : pos}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleGenerateStoryPageWithLlm()}
                    disabled={busy}
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-teal-400 disabled:opacity-60"
                  >
                    {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                    {bn ? "গল্প লিখুন (LLM)" : "Write Page (LLM)"}
                  </button>
                </div>

                <label className="block text-[10.5px] font-semibold text-slate-400">
                  {bn ? "পাতা / অধ্যায়ের শিরোনাম" : "Chapter / Page Title"}
                  <input
                    type="text"
                    value={activePage.title}
                    onChange={(e) => handleUpdateStoryPage(activePage.id, { title: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
                  />
                </label>

                <label className="block text-[10.5px] font-semibold text-slate-400">
                  {bn
                    ? "গল্পের প্যারাগ্রাফ (মূল ভাষায় — ব্যাকগ্রাউন্ড, প্রপস ও অ্যাকশন একসাথে)"
                    : "Story Paragraph (Native Language — setting, props, action & dialogue woven into prose)"}
                  <textarea
                    rows={9}
                    value={activePage.dialogue}
                    onChange={(e) => handleUpdateStoryPage(activePage.id, { dialogue: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs leading-relaxed text-slate-100"
                  />
                </label>

                {/* Collapsible Hidden English Illustration Prompt */}
                <div className="rounded-lg border border-slate-800 bg-slate-950/70">
                  <button
                    type="button"
                    onClick={() => setShowPagePrompt((v) => !v)}
                    className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-semibold text-slate-300"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <ImageIcon className="h-3.5 w-3.5 text-teal-400" />
                      {bn ? "ইলাস্ট্রেশন প্রম্পট (ইংরেজি)" : "English Illustration Prompt"}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {showPagePrompt ? "▲" : "▼"}
                    </span>
                  </button>
                  {showPagePrompt && (
                    <div className="space-y-2 border-t border-slate-800 p-2.5">
                      <textarea
                        rows={4}
                        value={activePage.motionPrompt}
                        onChange={(e) =>
                          handleUpdateStoryPage(activePage.id, { motionPrompt: e.target.value })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 font-mono text-[11px] text-slate-200"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => void handleGenerateArtwork("page")}
                          disabled={busy}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded bg-teal-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-teal-200 hover:bg-teal-500/30 disabled:opacity-60"
                        >
                          <Sparkles className="h-3 w-3" />
                          {bn ? "ছবি জেনারেট করুন" : "Generate Art"}
                        </button>
                        <button
                          type="button"
                          onClick={() => copyText("pg-prompt", activePage.motionPrompt)}
                          className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1.5 text-[11px] text-slate-300"
                        >
                          {copiedId === "pg-prompt" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                          {bn ? "কপি" : "Copy"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>


                {/* Optional Background Audio / Soundtrack Suggestion (NOT printed in final book PDF) */}
                <div className="rounded-lg border border-amber-500/25 bg-slate-950/70">
                  <button
                    type="button"
                    onClick={() => setShowAudioCue((v) => !v)}
                    className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-semibold text-amber-200"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Volume2 className="h-3.5 w-3.5 text-amber-400" />
                      {bn
                        ? "অডিও / ব্যাকগ্রাউন্ড সাউন্ড সাজেশন (অপশনাল — বইতে প্রিন্ট হবে না)"
                        : "Audio / BGM Suggestion (Optional — Not Printed)"}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {showAudioCue ? "▲" : "▼"}
                    </span>
                  </button>
                  {showAudioCue && (
                    <div className="space-y-2 border-t border-amber-500/20 p-2.5">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={activePage.audioCue || ""}
                          onChange={(e) =>
                            handleUpdateStoryPage(activePage.id, { audioCue: e.target.value })
                          }
                          placeholder={
                            bn
                              ? "যেমন: Soft rain on window, gentle acoustic piano..."
                              : "e.g. Soft rain on window, gentle acoustic piano..."
                          }
                          className="w-full min-w-0 rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] text-amber-100 focus:border-amber-400 focus:outline-none"
                        />
                        {activePage.audioCue && (
                          <button
                            type="button"
                            onClick={() => handleUpdateStoryPage(activePage.id, { audioCue: "" })}
                            className="shrink-0 rounded border border-slate-700 px-2 py-1.5 text-[10px] text-slate-400 hover:border-rose-500/50 hover:text-rose-300"
                            title={bn ? "বাদ দিন" : "Clear suggestion"}
                          >
                            {bn ? "বাদ" : "Clear"}
                          </button>
                        )}
                      </div>
                      <select
                        value=""
                        onChange={(e) => {
                          if (!e.target.value) return;
                          handleUpdateStoryPage(activePage.id, { audioCue: e.target.value });
                          e.target.value = "";
                        }}
                        className="w-full rounded border border-amber-500/30 bg-slate-900 px-2 py-1 text-[10.5px] font-medium text-amber-200 focus:border-amber-400 focus:outline-none"
                      >
                        <option value="">
                          {bn
                            ? "ব্যাকগ্রাউন্ড সাউন্ড / BGM সাজেশন বেছে নিন..."
                            : "Pick background audio / BGM suggestion..."}
                        </option>
                        {STORY_AUDIO_CUE_GROUPS.map((grp) => (
                          <optgroup key={grp.labelEn} label={bn ? grp.labelBn : grp.labelEn}>
                            {grp.options.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {bn ? `${opt.bn} — ${opt.value}` : opt.value}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                      <p className="text-[10px] text-slate-400">
                        {bn
                          ? "এই নোটটি শুধু অডিও স্টোরি বুক তৈরির সময় রেফারেন্স হিসেবে থাকবে — PDF বইয়ের মূল লেখায় ছাপা হবে না।"
                          : "Kept as an optional studio cue for Audio Story Book production — never printed inside the PDF book body."}
                      </p>
                    </div>
                  )}
                </div>

                {/* External Media Attachments (Image & Audio Story Narration) */}
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-teal-500/50">
                    <Upload className="h-3.5 w-3.5 text-teal-400" />
                    {bn ? "ছবি আপলোড / অ্যাটাচ" : "Attach Image"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        handleUploadImageFile("page", activePage.id, e.target.files?.[0] || null);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-amber-500/50">
                    <Volume2 className="h-3.5 w-3.5 text-amber-400" />
                    {bn ? "অডিও অ্যাটাচ" : "Attach Audio"}
                    <input
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) => {
                        handleUploadAudioFile(activePage.id, e.target.files?.[0] || null);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              </>
            ) : (
              <div className="py-10 text-center text-xs text-slate-400">
                {bn ? "একটি নতুন পাতা যোগ করুন।" : "Add a page to begin."}
              </div>
            )}
          </div>

          {/* Right Live Story Book Page Spread Preview */}
          <div className="rounded-2xl border border-amber-900/40 bg-[#faf4e8] p-6 text-stone-900 shadow-inner lg:col-span-5">
            {activePage && (
              <div className="flex h-full flex-col justify-between space-y-4">
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-amber-900/20 pb-2 text-[11px] uppercase tracking-widest text-amber-900/70">
                    <span>{audience.productName || (bn ? "স্টোরি বুক" : "Story Book")}</span>
                    <span className="font-mono">
                      {activePageIdx + 1} / {cartoonScenes.length}
                    </span>
                  </div>

                  {storyBookFormat === "audio" && (
                    <div className="no-print flex items-center justify-between rounded-lg border border-amber-900/20 bg-amber-100/70 px-3 py-1.5 text-[10.5px] font-semibold text-amber-950">
                      <span className="inline-flex items-center gap-1.5">
                        <Volume2 className="h-3.5 w-3.5" />
                        {bn ? "অডিও স্টোরি বুক মোড (ছবি ছাড়া ন্যারেশন)" : "Audio Story Book Mode (Narration Focus — No Image)"}
                      </span>
                    </div>
                  )}

                  {storyBookFormat === "pdf" && (activePage.imagePlacement || "start") !== "none" && (
                    <div className="overflow-hidden rounded-xl border border-amber-900/20 bg-stone-900/10">
                      {pageImages[activePage.id] || findFallbackImage(activePageIdx) ? (
                        <img
                          src={pageImages[activePage.id] || findFallbackImage(activePageIdx)}
                          alt={activePage.title}
                          className="h-48 w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-44 flex-col items-center justify-center gap-1 bg-gradient-to-br from-amber-100 to-stone-200 text-stone-500">
                          <ImageIcon className="h-6 w-6 opacity-50" />
                          <span className="text-[11px]">
                            {bn ? "ইলাস্ট্রেশন ফ্রেম (অপশনাল)" : "Illustration Frame (Optional)"}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  <h2 className="font-serif text-xl font-bold text-stone-900">
                    {activePage.title}
                  </h2>

                  <div className="space-y-3 font-serif text-[14.5px] leading-relaxed text-stone-800 whitespace-pre-line">
                    {activePage.dialogue}
                  </div>

                  {pageAudios[activePage.id] && (
                    <div className="rounded-lg border border-amber-900/25 bg-amber-100/70 p-2">
                      <div className="mb-1 flex items-center gap-1.5 text-[10.5px] font-semibold text-amber-950">
                        <Volume2 className="h-3.5 w-3.5" />
                        <span className="truncate">{pageAudios[activePage.id].name}</span>
                      </div>
                      <audio controls src={pageAudios[activePage.id].url} className="h-8 w-full" />
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-amber-900/20 pt-3">
                  <button
                    type="button"
                    disabled={activePageIdx === 0}
                    onClick={() => setActivePageIdx((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-900/25 px-2.5 py-1 text-xs font-semibold text-stone-800 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    {bn ? "আগের পাতা" : "Prev"}
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText("pg-prose", activePage.dialogue)}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-900/25 px-2.5 py-1 text-xs font-semibold text-stone-800"
                  >
                    {copiedId === "pg-prose" ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                    {bn ? "গল্প কপি" : "Copy Text"}
                  </button>
                  <button
                    type="button"
                    disabled={activePageIdx >= cartoonScenes.length - 1}
                    onClick={() =>
                      setActivePageIdx((i) => Math.min(cartoonScenes.length - 1, i + 1))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-900/25 px-2.5 py-1 text-xs font-semibold text-stone-800 disabled:opacity-40"
                  >
                    {bn ? "পরের পাতা" : "Next"}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== MODE 2: COMIC BOOK ==================== */}
      {mode === "comic" && (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left Panel List */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-3 lg:col-span-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {bn ? `কমিক স্লাইড (${comicPanels.length})` : `Comic Slides (${comicPanels.length})`}
              </span>
              <button
                type="button"
                onClick={handleAddComicPanel}
                className="inline-flex items-center gap-1 rounded-md bg-teal-500/15 px-2 py-1 text-[11px] font-semibold text-teal-300 hover:bg-teal-500/25"
              >
                <Plus className="h-3 w-3" />
                {bn ? "প্যানেল" : "Add"}
              </button>
            </div>
            <div className="max-h-[460px] space-y-1.5 overflow-y-auto pr-1">
              <button
                type="button"
                onClick={handleBuildChapterComicsFromScenes}
                className="mb-1.5 w-full rounded-lg border border-teal-500/50 bg-teal-500/15 px-2.5 py-1.5 text-[11px] font-bold text-teal-200 hover:bg-teal-500/25"
              >
                {bn ? "অধ্যায় অনুযায়ী কমিক তৈরি" : "Build Chapter Comic Slides"}
              </button>
              {(() => {
                const chNums = Array.from(new Set(comicPanels.map((p) => p.chapterNumber).filter((n): n is number => typeof n === "number"))).sort((a, b) => a - b);
                if (chNums.length === 0) return null;
                return (
                  <div className="mb-1.5 flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => setComicChapterFilter("all")}
                      className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                        comicChapterFilter === "all" ? "border-teal-500 bg-teal-500/20 text-teal-200" : "border-slate-700 bg-slate-950 text-slate-400"
                      }`}
                    >
                      All
                    </button>
                    {chNums.map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => {
                          setComicChapterFilter(ch);
                          const firstIdx = comicPanels.findIndex((p) => p.chapterNumber === ch);
                          if (firstIdx >= 0) setActivePanelIdx(firstIdx);
                        }}
                        className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                          comicChapterFilter === ch ? "border-teal-500 bg-teal-500/20 text-teal-200" : "border-slate-700 bg-slate-950 text-slate-400"
                        }`}
                      >
                        CH{ch}
                      </button>
                    ))}
                  </div>
                );
              })()}
              {comicPanels.map((pnl, idx) => (
                <button
                  key={pnl.id}
                  type="button"
                  onClick={() => setActivePanelIdx(idx)}
                  className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                    idx === activePanelIdx
                      ? "border-teal-500/60 bg-teal-500/10 text-teal-100"
                      : "border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  <span className="truncate font-medium">
                    <span className="mr-1.5 font-mono text-[10px] text-amber-400">
                      #{pnl.panelNumber}
                    </span>
                    {pnl.title}
                  </span>
                  {comicPanels.length > 1 && (
                    <Trash2
                      className="h-3.5 w-3.5 shrink-0 text-slate-500 hover:text-rose-400"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDeletePanel(pnl.id);
                      }}
                    />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Center Panel Editor */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 lg:col-span-4">
            {activePanel && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-amber-300">
                    {bn ? `প্যানেল #${activePanel.panelNumber} এডিটর` : `Panel #${activePanel.panelNumber} Editor`}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleGenerateComicPanelWithLlm()}
                    disabled={busy}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
                  >
                    {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                    {bn ? "প্যানেল (LLM)" : "Auto Panel (LLM)"}
                  </button>
                </div>

                <label className="block text-[10.5px] font-semibold text-slate-400">
                  {bn ? "প্যানেল শিরোনাম" : "Panel Title"}
                  <input
                    type="text"
                    value={activePanel.title}
                    onChange={(e) => handleUpdatePanel(activePanel.id, { title: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
                  />
                </label>

                <label className="block text-[10.5px] font-semibold text-slate-400">
                  {bn ? "ব্যাকগ্রাউন্ড থিম" : "Panel Backdrop Theme"}
                  <select
                    value={activePanel.bgGradient}
                    onChange={(e) => handleUpdatePanel(activePanel.id, { bgGradient: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
                  >
                    {BG_THEMES.map((t) => (
                      <option key={t.id} value={t.cls}>{t.label}</option>
                    ))}
                  </select>
                </label>

                {/* Bubble quick add buttons */}
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleAddBubble("speech")}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[10.5px] font-semibold text-slate-200 hover:border-teal-500/50"
                    >
                      <MessageSquare className="h-3 w-3 text-teal-400" /> Speech
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddBubble("thought")}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[10.5px] font-semibold text-slate-200 hover:border-cyan-500/50"
                    >
                      <Cloud className="h-3 w-3 text-cyan-400" /> Thought
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddBubble("caption")}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[10.5px] font-semibold text-slate-200 hover:border-amber-500/50"
                    >
                      <FileText className="h-3 w-3 text-amber-400" /> Caption
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddBubble("shout")}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[10.5px] font-semibold text-slate-200 hover:border-rose-500/50"
                    >
                      <Zap className="h-3 w-3 text-rose-400" /> SFX / Shout
                    </button>
                  </div>

                  <div className="max-h-[200px] space-y-2 overflow-y-auto pr-1">
                    {activePanel.bubbles.map((b) => (
                      <div key={b.id} className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-950 p-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-teal-400">
                            {b.style}
                          </span>
                          <Trash2
                            className="h-3.5 w-3.5 cursor-pointer text-slate-500 hover:text-rose-400"
                            onClick={() => void handleDeleteBubble(b.id)}
                          />
                        </div>
                        <input
                          type="text"
                          value={b.text}
                          onChange={(e) => handleUpdateBubble(b.id, { text: e.target.value })}
                          className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                        />
                        <div className="flex flex-wrap gap-1">
                          {BUBBLE_POSITIONS.map((pos) => (
                            <button
                              key={pos.label}
                              type="button"
                              onClick={() => handleUpdateBubble(b.id, { x: pos.x, y: pos.y })}
                              className={`rounded px-1.5 py-0.5 text-[9.5px] ${
                                b.x === pos.x && b.y === pos.y
                                  ? "bg-teal-500 text-slate-950 font-bold"
                                  : "bg-slate-800 text-slate-400 hover:text-white"
                              }`}
                            >
                              {pos.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Collapsible English Art Prompt (NO text baked in image) */}
                <div className="rounded-lg border border-slate-800 bg-slate-950/70">
                  <button
                    type="button"
                    onClick={() => setShowPanelPrompt((v) => !v)}
                    className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-semibold text-slate-300"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <ImageIcon className="h-3.5 w-3.5 text-amber-400" />
                      {bn ? "প্যানেল আর্ট প্রম্পট (ইংরেজি · no text)" : "English Art Prompt (no text)"}
                    </span>
                    <span className="text-[10px] text-slate-400">{showPanelPrompt ? "▲" : "▼"}</span>
                  </button>
                  {showPanelPrompt && (
                    <div className="space-y-2 border-t border-slate-800 p-2.5">
                      <textarea
                        rows={4}
                        value={activePanel.scenePrompt}
                        onChange={(e) => handleUpdatePanel(activePanel.id, { scenePrompt: e.target.value })}
                        className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 font-mono text-[11px] text-slate-200"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => void handleGenerateArtwork("panel")}
                          disabled={busy}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded bg-amber-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/30 disabled:opacity-60"
                        >
                          <Sparkles className="h-3 w-3" />
                          {bn ? "প্যানেল আর্ট জেনারেট" : "Generate Art"}
                        </button>
                        <button
                          type="button"
                          onClick={() => copyText("pnl-prompt", activePanel.scenePrompt)}
                          className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1.5 text-[11px] text-slate-300"
                        >
                          {copiedId === "pnl-prompt" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                          {bn ? "কপি" : "Copy"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* External Panel Image Upload / Attach */}
                <label className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-amber-500/50">
                  <Upload className="h-3.5 w-3.5 text-amber-400" />
                  {bn ? "প্যানেল ছবি আপলোড / অ্যাটাচ" : "Attach External Panel Image"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleUploadImageFile("panel", activePanel.id, e.target.files?.[0] || null);
                      e.target.value = "";
                    }}
                  />
                </label>
              </>
            )}
          </div>

          {/* Right Single-Slide Comic Book Page Preview */}
          <div className="flex flex-col justify-between space-y-3 rounded-2xl border border-slate-700 bg-[#f8f5ef] p-5 text-stone-900 shadow-inner lg:col-span-5">
            {activePanel && (() => {
              const img = panelImages[activePanel.id] || findFallbackImage(activePanelIdx);
              return (
                <>
                  <div className="flex items-center justify-between border-b border-stone-300 pb-2 text-[11px] font-bold uppercase tracking-widest text-stone-600">
                    <span>{audience.productName || (bn ? "কমিক বুক" : "Comic Book")} · #{activePanel.panelNumber}</span>
                    <span className="font-mono">
                      {activePanel.chapterNumber ? `CH${activePanel.chapterNumber} · ` : ""}{activePanelIdx + 1} / {comicPanels.length}
                    </span>
                  </div>

                  <div
                    className={`relative aspect-[4/3] w-full overflow-hidden rounded-md border-[4px] border-black bg-gradient-to-br shadow-lg ${
                      activePanel.bgGradient || BG_THEMES[0].cls
                    }`}
                  >
                    {img && (
                      <img
                        src={img}
                        alt={activePanel.title}
                        className="h-full w-full object-cover"
                      />
                    )}
                    <span className="absolute left-2 top-2 rounded bg-black/85 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                      {activePanel.title}
                    </span>

                    {activePanel.bubbles.map((b) => (
                      <div
                        key={b.id}
                        style={{
                          left: `${b.x}%`,
                          top: `${b.y}%`,
                          transform: "translate(-50%, -50%)",
                        }}
                        className={`pointer-events-none absolute max-w-[82%] px-3 py-1.5 text-center text-xs font-bold leading-snug shadow-md ${
                          b.style === "caption"
                            ? "border-2 border-black bg-amber-200 text-black"
                            : b.style === "shout"
                            ? "rotate-[-4deg] border-2 border-black bg-rose-500 text-base font-black uppercase tracking-wide text-yellow-200"
                            : b.style === "thought"
                            ? "rounded-full border-2 border-dashed border-slate-700 bg-white/95 italic text-slate-900"
                            : "rounded-2xl border-2 border-black bg-white text-black"
                        }`}
                      >
                        {b.text}
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between border-t border-stone-300 pt-3">
                    <button
                      type="button"
                      disabled={activePanelIdx === 0}
                      onClick={() => setActivePanelIdx((i) => Math.max(0, i - 1))}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-400 px-2.5 py-1 text-xs font-semibold text-stone-800 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      {bn ? "আগের স্লাইড" : "Prev"}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyText("pnl-prompt-bar", activePanel.scenePrompt)}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-400 px-2.5 py-1 text-xs font-semibold text-stone-800"
                    >
                      {copiedId === "pnl-prompt-bar" ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                      {bn ? "প্রম্পট কপি" : "Copy Prompt"}
                    </button>
                    <button
                      type="button"
                      disabled={activePanelIdx >= comicPanels.length - 1}
                      onClick={() => setActivePanelIdx((i) => Math.min(comicPanels.length - 1, i + 1))}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-400 px-2.5 py-1 text-xs font-semibold text-stone-800 disabled:opacity-40"
                    >
                      {bn ? "পরের স্লাইড" : "Next"}
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
