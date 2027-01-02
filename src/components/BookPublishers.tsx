import React, { useEffect, useMemo, useRef, useState } from "react";
import { usePersistedState } from "../hooks/usePersistedState";
import { expandInlineKeywordTokens } from "../utils/storyboard";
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
  ChevronDown,
  ChevronRight,
  MessageSquare,
  Cloud,
  Zap,
  FileText,
  Image as ImageIcon,
  Loader2,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  Save,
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
  ShotDivision,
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

import { BookPublishersProps, BookMode, BG_THEMES, BUBBLE_POSITIONS, BOOK_LANGUAGE_OPTIONS, STORY_AUDIO_CUE_GROUPS, repairJsonControlChars, balanceJsonClosers, safeParseLlmJson, extractLooseJsonField } from "./books/bookPublisherHelpers";
import { BookHeaderToolbar } from "./books/BookHeaderToolbar";
import { BookLlmSelectorBar } from "./book/BookLlmSelectorBar";
import { BookPrintPreviewModal } from "./books/BookPrintPreviewModal";
import { buildPrintableBookHtml } from "../utils/bookPrintExporter";
import { isTauriRuntime, writeTextFile } from "../utils/tauri";
import { StoryBookMode } from "./books/StoryBookMode";
import { createBookActionHandlers } from "./books/createBookActionHandlers";
import { ComicBookMode } from "./books/ComicBookMode";

export const BookPublishers: React.FC<BookPublishersProps> = ({
  cartoonScenes,
  onChangeCartoonScenes,
  comicPanels,
  onChangeComicPanels,
  language,
  scenes,
  shotDivisions = [],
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
  const TRANSLATION_STORE_KEY = "afas_book_translations_v1";
  const [savedTranslations, setSavedTranslations] = useState<
    Record<string, { title: string; content: string; lang: string; updatedAt: string }>
  >(() => {
    try {
      const raw = localStorage.getItem(TRANSLATION_STORE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [translatingAll, setTranslatingAll] = useState(false);
  const [translatingPageId, setTranslatingPageId] = useState<string | null>(null);

  const activeLangKey = (
    bookLangCode === "custom" ? customBookLang.trim().toLowerCase() || "custom" : bookLangCode
  ).replace(/[^a-z0-9_-]/gi, "_");

  const persistTranslations = (
    next: Record<string, { title: string; content: string; lang: string; updatedAt: string }>
  ) => {
    setSavedTranslations(next);
    try {
      localStorage.setItem(TRANSLATION_STORE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    if (activeProjectPath) {
      const langOnly: Record<string, { title: string; content: string; lang: string; updatedAt: string }> = {};
      const prefix = `${activeLangKey}::`;
      for (const [k, v] of Object.entries(next)) {
        if (k.startsWith(prefix)) {
          langOnly[k.slice(prefix.length)] = v;
        }
      }
      scheduleDiskJsonWrite(
        activeProjectPath,
        `06_storybook_flipbook/${activeLangKey}/translations.json`,
        langOnly,
        350
      );
    }
  };

  const applySavedTranslationsForLang = (
    langKey: string,
    store = savedTranslations
  ) => {
    let applied = 0;
    const nextPages = cartoonScenes.map((pg) => {
      const hit = store[`${langKey}::${pg.id}`];
      if (!hit) return pg;
      applied += 1;
      return { ...pg, title: hit.title, dialogue: hit.content };
    });
    if (applied > 0) {
      onChangeCartoonScenes(nextPages);
    }
    return applied;
  };

  const handleSelectBookLang = (code: string) => {
    setBookLangCode(code);
    try {
      localStorage.setItem("afas_book_lang_v1", code);
    } catch {
      // ignore
    }
    const nextKey = (
      code === "custom" ? customBookLang.trim().toLowerCase() || "custom" : code
    ).replace(/[^a-z0-9_-]/gi, "_");
    applySavedTranslationsForLang(nextKey);
    // Restore saved comic panel translations for the selected language
    if (comicPanels.length > 0) {
      const updatedPanels = comicPanels.map((pnl) => {
        const cached = comicTranslations[`${nextKey}::${pnl.id}`];
        if (!cached) return pnl;
        return {
          ...pnl,
          title: cached.title || pnl.title,
          bubbles: pnl.bubbles.map((b) =>
            cached.bubbles[b.id] !== undefined ? { ...b, text: cached.bubbles[b.id] } : b
          ),
        };
      });
      onChangeComicPanels(updatedPanels);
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
  const [mode, setMode] = usePersistedState<BookMode>("afas_bp_mode_v1", "storybook");

  // Story Book pages (stored cleanly on top of cartoonScenes so diskSync & existing saves work seamlessly)
  const [activePageIdx, setActivePageIdx] = usePersistedState<number>("afas_bp_active_page_idx_v1", 0);
  const [activePanelIdx, setActivePanelIdx] = usePersistedState<number>("afas_bp_active_panel_idx_v1", 0);
  const [comicChapterFilter, setComicChapterFilter] = usePersistedState<number | "all">("afas_bp_comic_chapter_filter_v1", "all");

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
  const [showPagePrompt, setShowPagePrompt] = usePersistedState<boolean>("afas_bp_show_page_prompt_v1", false);
  const [showPromptDecode, setShowPromptDecode] = useState(false);
  const [decodingPageId, setDecodingPageId] = useState<string | null>(null);
  const [promptTranslations, setPromptTranslations] = useState<
    Record<string, { visual: string; imagePrompt: string; videoPrompt: string; lang: string; updatedAt: string }>
  >(() => {
    try {
      const raw = localStorage.getItem("afas_prompt_translations_v1");
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const persistPromptTranslations = (
    next: Record<string, { visual: string; imagePrompt: string; videoPrompt: string; lang: string; updatedAt: string }>
  ) => {
    setPromptTranslations(next);
    try {
      localStorage.setItem("afas_prompt_translations_v1", JSON.stringify(next));
    } catch {
      // ignore
    }
    if (activeProjectPath) {
      scheduleDiskJsonWrite(
        activeProjectPath,
        `06_storybook_flipbook/${activeLangKey}/prompt_translations.json`,
        next,
        300
      );
    }
  };

  const handleDecodeActivePagePrompts = async () => {
    if (!activePage) return;
    const llm = activeBookLlm;
    if (!llm) {
      setStatusMsg({
        kind: "err",
        text: bn ? "API Hub থেকে একটি LLM চালু করুন।" : "Enable an LLM in API Hub first.",
      });
      return;
    }
    const origScene = findOriginalSceneForPage(activePage, activePageIdx);
    const visualSrc = origScene?.visualPrompt || activePage.dialogue || "";
    const imgSrc = activePage.motionPrompt || origScene?.visualPrompt || "";
    const vidSrc = origScene
      ? `Animate over ${origScene.durationSec || 5}s (${origScene.cameraMove || "smooth camera"}): ${origScene.visualPrompt || ""}${origScene.characterMotion ? ` | Motion: ${origScene.characterMotion}` : ""}`
      : activePage.motionPrompt || "";

    setDecodingPageId(activePage.id);
    setShowPromptDecode(true);
    try {
      const sysPrompt = `You are a helpful film-production translator. Explain what the English visual description, image prompt, and video prompt ACTUALLY show and animate — written clearly and simply STRICTLY in ${resolvedBookLangName} native script so the director can verify accuracy before generating. Return ONLY valid JSON: {"visual":"...","imagePrompt":"...","videoPrompt":"..."}. No markdown fences.`;
      const usrPrompt = JSON.stringify({
        targetLanguage: resolvedBookLangName,
        visualPresentation: visualSrc,
        imageGenerationPrompt: imgSrc,
        videoGenerationPrompt: vidSrc,
      });
      const res = await generateWithLlm(llm, sysPrompt, usrPrompt);
      const parsedObj = safeParseLlmJson(res.text);
      const parsed = parsedObj || {
        visual: extractLooseJsonField(res.text, "visual", ["imagePrompt", "videoPrompt"]),
        imagePrompt: extractLooseJsonField(res.text, "imagePrompt", ["videoPrompt"]),
        videoPrompt: extractLooseJsonField(res.text, "videoPrompt", []),
      };
      if (!parsed.visual && !parsed.imagePrompt && !parsed.videoPrompt) {
        throw new Error("LLM did not return valid JSON.");
      }
      const key = `${activeLangKey}::${activePage.id}`;
      persistPromptTranslations({
        ...promptTranslations,
        [key]: {
          visual: String(parsed.visual || "").trim(),
          imagePrompt: String(parsed.imagePrompt || "").trim(),
          videoPrompt: String(parsed.videoPrompt || "").trim(),
          lang: resolvedBookLangName,
          updatedAt: new Date().toISOString(),
        },
      });
      setStatusMsg({
        kind: "ok",
        text: bn
          ? `ভিজ্যুয়াল, ইমেজ ও ভিডিও প্রম্পটের সহজ ব্যাখ্যা সেভ হয়েছে (${resolvedBookLangName})।`
          : `Saved prompt explanation & translation (${resolvedBookLangName}).`,
      });
    } catch (err) {
      setStatusMsg({ kind: "err", text: err instanceof Error ? err.message : String(err) });
    } finally {
      setDecodingPageId(null);
    }
  };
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

  const enabledLlms = useMemo(() => providers.filter((p) => p.enabled && (p.category === "llm" || p.isCustom)), [providers]);
  const [bookLlmProvId, setBookLlmProvId] = useState<string>(() => { try { return localStorage.getItem("afas_book_llm_prov_v1") || ""; } catch { return ""; } });
  const [bookLlmModelId, setBookLlmModelId] = useState<string>(() => { try { return localStorage.getItem("afas_book_llm_model_v1") || ""; } catch { return ""; } });
  const activeBookLlm = useMemo(() => { const p = enabledLlms.find((x) => x.id === bookLlmProvId) || enabledLlms[0]; if (!p) return undefined; const m = (bookLlmModelId || p.model || "").trim(); return m ? { ...p, model: m } : p; }, [enabledLlms, bookLlmProvId, bookLlmModelId]);
  const enabledImageProviders = useMemo(
    () => providers.filter((p) => p.enabled && (p.category === "image" || p.isCustom)),
    [providers]
  );
  const [selectedImageProviderId, setSelectedImageProviderId] = useState<string>(() => {
    try {
      return localStorage.getItem("afas_book_img_provider_v1") || "";
    } catch {
      return "";
    }
  });
  const activeImageProvider = useMemo(
    () =>
      enabledImageProviders.find((p) => p.id === selectedImageProviderId) ||
      enabledImageProviders[0] ||
      null,
    [enabledImageProviders, selectedImageProviderId]
  );
  const handleSelectImageProvider = (id: string) => {
    setSelectedImageProviderId(id);
    try {
      localStorage.setItem("afas_book_img_provider_v1", id);
    } catch {
      // ignore
    }
  };
  const [promptSaveFlashKey, setPromptSaveFlashKey] = useState<string | null>(null);

  const handleSaveShotPrompt = (target: "page" | "panel", itemId: string) => {
    if (activeProjectPath) {
      if (target === "page") {
        scheduleDiskJsonWrite(
          activeProjectPath,
          `06_storybook_flipbook/${activeLangKey}/storybook_pages.json`,
          cartoonScenes,
          100
        );
        scheduleDiskJsonWrite(
          activeProjectPath,
          "06_storybook_flipbook/storybook_pages.json",
          cartoonScenes,
          100
        );
      } else {
        scheduleDiskJsonWrite(
          activeProjectPath,
          `06_storybook_flipbook/${activeLangKey}/flipbook_pages.json`,
          comicPanels,
          100
        );
        scheduleDiskJsonWrite(
          activeProjectPath,
          "06_storybook_flipbook/flipbook_pages.json",
          comicPanels,
          100
        );
      }
    }
    const flashKey = `${target}:${itemId}`;
    setPromptSaveFlashKey(flashKey);
    window.setTimeout(() => {
      setPromptSaveFlashKey((prev) => (prev === flashKey ? null : prev));
    }, 1200);
    setStatusMsg({
      kind: "ok",
      text: bn
        ? `ইমেজ প্রম্পট সেভ হয়েছে → 06_storybook_flipbook/${activeLangKey}/`
        : `Image prompt saved → 06_storybook_flipbook/${activeLangKey}/`,
    });
  };

  const findStoryBookPromptForPanel = (pnl: ComicPanel): string | null => {
    // Match deterministic id: cp-ch-<chNo>-shot-<sceneId> <-> ch-<chNo>-shot-<sceneId>
    const m = pnl.id.match(/^cp-(ch-\d+-shot-.+)$/);
    if (m) {
      const matchPage = cartoonScenes.find((pg) => pg.id === m[1]);
      if (matchPage?.motionPrompt && matchPage.motionPrompt.trim()) {
        return matchPage.motionPrompt.trim();
      }
    }
    // Fallback by index or matching chapter + shot label
    if (pnl.chapterNumber && pnl.shotLabel) {
      const byMeta = cartoonScenes.find(
        (pg) => pg.chapterNumber === pnl.chapterNumber && pg.shotLabel === pnl.shotLabel
      );
      if (byMeta?.motionPrompt && byMeta.motionPrompt.trim()) {
        return byMeta.motionPrompt.trim();
      }
    }
    const byIdx = cartoonScenes[activePanelIdx];
    if (byIdx?.motionPrompt && byIdx.motionPrompt.trim()) {
      return byIdx.motionPrompt.trim();
    }
    return null;
  };

  const handlePullStoryBookPromptIntoPanel = () => {
    if (!activePanel) return;
    const found = findStoryBookPromptForPanel(activePanel);
    if (!found) {
      setStatusMsg({
        kind: "err",
        text: bn
          ? "স্টোরিবুকে এই শটের জন্য কোনো সেভ করা ইমেজ প্রম্পট পাওয়া যায়নি।"
          : "No saved image prompt found in Story Book for this shot.",
      });
      return;
    }
    const nextPrompt = found.replace(/,\s*(?:no text|no speech bubbles|no bubbles|clean composition)/gi, "").trim();
    handleUpdatePanel(activePanel.id, { scenePrompt: nextPrompt });
    setStatusMsg({
      kind: "ok",
      text: bn
        ? "স্টোরিবুকের সেভ করা ইমেজ প্রম্পট এই কমিক শটে আনা হয়েছে।"
        : "Pulled saved image prompt from Story Book into this comic shot.",
    });
  };

  // Ensure safe active indices
  const activePage = cartoonScenes[activePageIdx] || cartoonScenes[0] || null;
  const savedCountForLang = cartoonScenes.filter(
    (pg) => Boolean(savedTranslations[`${activeLangKey}::${pg.id}`])
  ).length;
  const activePageHasSavedTranslation = Boolean(
    activePage && savedTranslations[`${activeLangKey}::${activePage.id}`]
  );

  const findOriginalSceneForPage = (page: CartoonScene, fallbackIdx = 0): StoryScene | undefined => {
    const match = page.id.match(/^ch-\d+-shot-(.+)$/);
    if (match) {
      const found = scenes.find((s) => s.id === match[1]);
      if (found) return found;
    }
    return scenes[fallbackIdx];
  };

  const buildStrictSingleShotRules = (targetLang: string) => [
    `STRICT SINGLE-SHOT & LANGUAGE RESTRICTIONS (MUST OBEY):`,
    `1. SINGLE-SHOT SCOPE ONLY: Describe and translate ONLY what happens inside THIS specific shot. Do NOT invent events, locations, or characters from other scenes/shots.`,
    `2. 100% PURE ${targetLang.toUpperCase()} ONLY: Write every reader-facing word (title, narration, scenery, action, emotion, dialogue) strictly in natural, idiomatic ${targetLang} using its native script. Zero stray English, Hindi, or third-language words, and zero parenthetical meta-labels like "(Night Sky Reveal)" or "(Character Actions)".`,
    `3. CONSISTENT ENVIRONMENT & SCENERY (NO CAMERA JARGON): Remove or rewrite technical film/camera jargon (e.g. tilt-up, dolly-in, close-up, wide establishing, 24mm anamorphic, shallow depth of field, rim lighting, frame, shot) into vivid, logical literary prose describing the actual location, surroundings, lighting, props, atmosphere, and character body language.`,
    `4. DIALOGUE–SETTING HARMONY: Keep every spoken dialogue line faithful in meaning, speaker, and emotion inside natural quotation marks in ${targetLang}, woven smoothly into the exact environment of this shot without contradiction.`,
    `5. STRICT TIMELINE & BEFORE-vs-AFTER CAUSALITY LOCK: Follow the EXACT time order and cause-effect written in the source details. NEVER flip "before X / preparing to go to X" into "after X / returning from X" (e.g., eating dinner BEFORE leaving for a night-shift office MUST NEVER become returning home from work to eat dinner). No technical/graphical negative prompt lists inside story prose — build a clean, vivid, logically faithful story.`,
  ].join("\n");

  const translateSinglePageViaLlm = async (
    page: CartoonScene,
    llm: (typeof enabledLlms)[number]
  ): Promise<{ title: string; content: string }> => {
    const targetLang = resolvedBookLangName;
    const origIdx = cartoonScenes.findIndex((p) => p.id === page.id);
    const origScene = findOriginalSceneForPage(page, origIdx >= 0 ? origIdx : activePageIdx);
    const parentDiv = origScene?.shotNumber
      ? shotDivisions.find((d) => d.shotNumber === origScene.shotNumber)
      : undefined;
    const effectiveLook = (origScene?.lookOverride || parentDiv?.lookOverride || "").trim();
    const dialogueContext = origScene?.dialogues?.length
      ? origScene.dialogues.map((d) => `${d.speaker || "Speaker"}: "${d.text}"`).join(" | ")
      : "None";
    const sysPrompt = [
      `You are a master literary author and translator specializing in storybook adaptation.`,
      buildStrictSingleShotRules(targetLang),
      `IMPORTANT STORY FOCUS: Build the story page from Title + Short Shot Details + Character Motion + Look/Wardrobe + Exact Dialogue Flow. Completely OMIT camera angles, camera moves, and lens terms (no 35mm, tilt-up, dolly-in, close-up, pan, zoom).`,
      `Return ONLY valid JSON: {"title":"...","content":"..."}. No markdown fences, no commentary.`,
    ].join("\n\n");
    const usrPrompt = [
      `Target Language: ${targetLang}`,
      `Shot Title: ${origScene?.title || page.title}`,
      origScene?.shotDetails?.trim() ? `Short Shot Details (PRIMARY STORY ANCHOR): ${origScene.shotDetails.trim()}` : "",
      origScene?.location ? `Location / Environment: ${origScene.location}` : "",
      origScene?.characterMotion ? `Character Motion / Acting / Emotion: ${origScene.characterMotion}` : "",
      effectiveLook ? `Look / Wardrobe: ${effectiveLook}` : "",
      `Exact Dialogue Flow: ${dialogueContext}`,
      origScene?.visualPrompt && !origScene?.shotDetails?.trim() ? `Fallback Scene Context: ${origScene.visualPrompt}` : "",
      `Current Draft Text: ${page.dialogue}`,
      `Write a vivid, emotionally rich, logically consistent title and literary paragraph(s) purely in ${targetLang} focusing ONLY on this shot's story details, character looks, motion, mood, and dialogue (NO camera terms).`,
    ]
      .filter(Boolean)
      .join("\n\n");
    const res = await generateWithLlm(llm, sysPrompt, usrPrompt);
    const parsedObj = safeParseLlmJson(res.text);
    if (parsedObj && (parsedObj.title || parsedObj.content)) {
      return {
        title: String(parsedObj.title || page.title).trim(),
        content: String(parsedObj.content || page.dialogue).trim(),
      };
    }
    const looseTitle = extractLooseJsonField(res.text, "title", ["content"]);
    const looseContent = extractLooseJsonField(res.text, "content", []);
    if (looseTitle || looseContent) {
      return {
        title: (looseTitle || page.title).trim(),
        content: (looseContent || page.dialogue).trim(),
      };
    }
    const cleaned = res.text.replace(/```json|```/g, "").trim();
    return { title: page.title, content: cleaned || page.dialogue };
  };

  const handleTranslateActivePage = async () => {
    if (!activePage) return;
    const cached = savedTranslations[`${activeLangKey}::${activePage.id}`];
    if (cached) {
      handleUpdateStoryPage(activePage.id, { title: cached.title, dialogue: cached.content });
      const retranslate = await confirmOverwrite(true, {
        language,
        bnLabel: `${activePage.title}-এর সেভ করা অনুবাদ`,
        enLabel: `Saved translation for "${activePage.title}"`,
        bnHint: "সেভ করা অনুবাদ লোড হয়েছে। নতুন করে অনুবাদ করতে চাইলে OK চাপুন।",
        enHint: "Saved translation loaded. Click OK only if you want to re-translate with AI.",
      });
      if (!retranslate) return;
    }
    const llm = activeBookLlm;
    if (!llm) {
      setStatusMsg({ kind: "err", text: bn ? "API Hub থেকে একটি LLM চালু করুন।" : "Enable an LLM in API Hub first." });
      return;
    }
    setTranslatingPageId(activePage.id);
    setStatusMsg(null);
    try {
      const tr = await translateSinglePageViaLlm(activePage, llm);
      handleUpdateStoryPage(activePage.id, { title: tr.title, dialogue: tr.content });
      persistTranslations({
        ...savedTranslations,
        [`${activeLangKey}::${activePage.id}`]: {
          title: tr.title,
          content: tr.content,
          lang: resolvedBookLangName,
          updatedAt: new Date().toISOString(),
        },
      });
      setStatusMsg({
        kind: "ok",
        text: bn
          ? `"${tr.title}" অনুবাদ ও স্থায়ীভাবে সেভ করা হয়েছে (${resolvedBookLangName})।`
          : `Translated & saved "${tr.title}" (${resolvedBookLangName}).`,
      });
    } catch (err) {
      setStatusMsg({ kind: "err", text: err instanceof Error ? err.message : String(err) });
    } finally {
      setTranslatingPageId(null);
    }
  };

  const handleTranslateAllPages = async () => {
    const llm = activeBookLlm;
    if (!llm) {
      setStatusMsg({ kind: "err", text: bn ? "API Hub থেকে একটি LLM চালু করুন।" : "Enable an LLM in API Hub first." });
      return;
    }
    const pending = cartoonScenes.filter(
      (pg) => !savedTranslations[`${activeLangKey}::${pg.id}`]
    );
    if (pending.length === 0) {
      applySavedTranslationsForLang(activeLangKey);
      setStatusMsg({
        kind: "ok",
        text: bn
          ? `সব ${cartoonScenes.length}টি পাতার অনুবাদ আগেই সেভ করা আছে (${resolvedBookLangName})।`
          : `All ${cartoonScenes.length} pages already have saved translations (${resolvedBookLangName}).`,
      });
      return;
    }
    setTranslatingAll(true);
    let workingStore = { ...savedTranslations };
    let workingPages = [...cartoonScenes];
    let done = 0;
    try {
      for (const pg of pending) {
        setStatusMsg({
          kind: "ok",
          text: bn
            ? `অনুবাদ চলছে: ${done + 1}/${pending.length} (${resolvedBookLangName})...`
            : `Translating ${done + 1}/${pending.length} into ${resolvedBookLangName}...`,
        });
        const tr = await translateSinglePageViaLlm(pg, llm);
        workingStore = {
          ...workingStore,
          [`${activeLangKey}::${pg.id}`]: {
            title: tr.title,
            content: tr.content,
            lang: resolvedBookLangName,
            updatedAt: new Date().toISOString(),
          },
        };
        workingPages = workingPages.map((item) =>
          item.id === pg.id ? { ...item, title: tr.title, dialogue: tr.content } : item
        );
        done += 1;
        persistTranslations(workingStore);
        onChangeCartoonScenes(workingPages);
      }
      setStatusMsg({
        kind: "ok",
        text: bn
          ? `${done}টি পাতার টাইটেল ও কন্টেন্ট অনুবাদ ও সেভ করা হয়েছে (${resolvedBookLangName})।`
          : `Translated & saved ${done} page(s) (${resolvedBookLangName}).`,
      });
    } catch (err) {
      setStatusMsg({ kind: "err", text: err instanceof Error ? err.message : String(err) });
    } finally {
      setTranslatingAll(false);
    }
  };

  const [collapsedBookChapters, setCollapsedBookChapters] = usePersistedState<Record<number, boolean>>("afas_bp_collapsed_book_ch_v1", {});
  const [collapsedComicChapters, setCollapsedComicChapters] = usePersistedState<Record<number, boolean>>("afas_bp_collapsed_comic_ch_v1", {});
  const toggleComicChapter = (chNo: number) =>
    setCollapsedComicChapters((prev) => ({ ...prev, [chNo]: !prev[chNo] }));

  // Draggable comic bubble canvas state
  const comicCanvasRef = useRef<HTMLDivElement | null>(null);
  const [draggingBubbleId, setDraggingBubbleId] = useState<string | null>(null);

  const handleBubblePointerDown = (e: React.PointerEvent<HTMLDivElement>, bubbleId: string) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if browser does not support pointer capture
    }
    setDraggingBubbleId(bubbleId);
  };

  const handleBubblePointerMove = (e: React.PointerEvent<HTMLDivElement>, bubbleId: string) => {
    if (draggingBubbleId !== bubbleId || !comicCanvasRef.current) return;
    e.stopPropagation();
    const rect = comicCanvasRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;
    const x = Math.round(Math.max(8, Math.min(92, rawX)));
    const y = Math.round(Math.max(8, Math.min(92, rawY)));
    handleUpdateBubble(bubbleId, { x, y });
  };

  const handleBubblePointerUp = (e: React.PointerEvent<HTMLDivElement>, bubbleId: string) => {
    if (draggingBubbleId !== bubbleId) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setDraggingBubbleId(null);
  };
  const toggleBookChapter = (chNo: number) =>
    setCollapsedBookChapters((prev) => ({ ...prev, [chNo]: !prev[chNo] }));

  const resolveSceneChapterTitle = (chNo: number, fallback?: string): string => {
    if (chNo > 0) {
      const div = shotDivisions.find((d) => d.shotNumber === chNo);
      if (div?.act && div.act.trim()) return div.act.trim();
    }
    if (fallback && fallback.trim()) return fallback.trim();
    return chNo > 0
      ? bn ? `অধ্যায় ${chNo}` : `Chapter ${chNo}`
      : bn ? "সাধারণ পাতা" : "Pages";
  };

  const shotNum = (lbl?: string, id?: string) => {
    const m = String(lbl || "").match(/S(?:HOT)?\s*(\d+)/i) || String(id || "").match(/shot[-_]?(\d+)/i);
    return m ? parseInt(m[1], 10) : 9999;
  };
  const groupedBookChapters = useMemo(() => {
    const map = new Map<number, { chNo: number; chTitle: string; items: { pg: CartoonScene; idx: number }[] }>();
    cartoonScenes.forEach((pg, idx) => {
      const chNo = pg.chapterNumber && pg.chapterNumber >= 1 ? pg.chapterNumber : 0;
      const cur = map.get(chNo);
      if (cur) cur.items.push({ pg, idx });
      else map.set(chNo, { chNo, chTitle: resolveSceneChapterTitle(chNo, pg.chapterTitle), items: [{ pg, idx }] });
    });
    return Array.from(map.values())
      .map((g) => ({ ...g, items: [...g.items].sort((a, b) => shotNum(a.pg.shotLabel, a.pg.id) - shotNum(b.pg.shotLabel, b.pg.id) || a.idx - b.idx) }))
      .sort((a, b) => (a.chNo || 9999) - (b.chNo || 9999));
  }, [cartoonScenes, shotDivisions, bn]);
  const groupedComicChapters = useMemo(() => {
    const map = new Map<number, { chNo: number; chTitle: string; items: { pnl: ComicPanel; idx: number }[] }>();
    comicPanels.forEach((pnl, idx) => {
      const chNo = pnl.chapterNumber && pnl.chapterNumber >= 1 ? pnl.chapterNumber : 0;
      const cur = map.get(chNo);
      if (cur) cur.items.push({ pnl, idx });
      else map.set(chNo, { chNo, chTitle: resolveSceneChapterTitle(chNo, pnl.chapterTitle), items: [{ pnl, idx }] });
    });
    return Array.from(map.values())
      .map((g) => ({ ...g, items: [...g.items].sort((a, b) => shotNum(a.pnl.shotLabel, a.pnl.id) - shotNum(b.pnl.shotLabel, b.pnl.id) || a.idx - b.idx) }))
      .sort((a, b) => (a.chNo || 9999) - (b.chNo || 9999));
  }, [comicPanels, shotDivisions, bn]);

  const handleTranslateChapter = async (chNo: number) => {
    const llm = activeBookLlm;
    if (!llm) {
      setStatusMsg({ kind: "err", text: bn ? "API Hub থেকে একটি LLM চালু করুন।" : "Enable an LLM in API Hub first." });
      return;
    }
    const targets = cartoonScenes.filter(
      (pg) => (pg.chapterNumber && pg.chapterNumber >= 1 ? pg.chapterNumber : 0) === chNo
    );
    const pending = targets.filter((pg) => !savedTranslations[`${activeLangKey}::${pg.id}`]);
    if (pending.length === 0) {
      applySavedTranslationsForLang(activeLangKey);
      setStatusMsg({
        kind: "ok",
        text: bn
          ? `অধ্যায় ${chNo}-এর সব ${targets.length}টি শটের অনুবাদ আগেই সেভ করা আছে।`
          : `All ${targets.length} shot(s) in Chapter ${chNo} are already translated & saved.`,
      });
      return;
    }
    setTranslatingAll(true);
    let workingStore = { ...savedTranslations };
    let workingPages = [...cartoonScenes];
    let done = 0;
    try {
      for (const pg of pending) {
        setStatusMsg({
          kind: "ok",
          text: bn
            ? `অধ্যায় ${chNo} অনুবাদ হচ্ছে: ${done + 1}/${pending.length}...`
            : `Translating Chapter ${chNo}: ${done + 1}/${pending.length}...`,
        });
        const tr = await translateSinglePageViaLlm(pg, llm);
        workingStore = {
          ...workingStore,
          [`${activeLangKey}::${pg.id}`]: {
            title: tr.title,
            content: tr.content,
            lang: resolvedBookLangName,
            updatedAt: new Date().toISOString(),
          },
        };
        workingPages = workingPages.map((item) =>
          item.id === pg.id ? { ...item, title: tr.title, dialogue: tr.content } : item
        );
        done += 1;
        persistTranslations(workingStore);
        onChangeCartoonScenes(workingPages);
      }
      setStatusMsg({
        kind: "ok",
        text: bn
          ? `অধ্যায় ${chNo}-এর ${done}টি শট অনুবাদ ও সেভ করা হয়েছে (${resolvedBookLangName})।`
          : `Translated & saved ${done} shot(s) in Chapter ${chNo} (${resolvedBookLangName}).`,
      });
    } catch (err) {
      setStatusMsg({ kind: "err", text: err instanceof Error ? err.message : String(err) });
    } finally {
      setTranslatingAll(false);
    }
  };
  const activePanel = comicPanels[activePanelIdx] || comicPanels[0] || null;

  // Per-language Comic Book translation store (title + every bubble text)
  const [comicTranslations, setComicTranslations] = useState<
    Record<string, { title: string; bubbles: Record<string, string>; lang: string; updatedAt: string }>
  >(() => {
    try {
      const raw = localStorage.getItem("afas_comic_translations_v1");
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [translatingPanelId, setTranslatingPanelId] = useState<string | null>(null);
  const [panelSaveFlashId, setPanelSaveFlashId] = useState<string | null>(null);

  const persistComicTranslations = (
    next: Record<string, { title: string; bubbles: Record<string, string>; lang: string; updatedAt: string }>
  ) => {
    setComicTranslations(next);
    try {
      localStorage.setItem("afas_comic_translations_v1", JSON.stringify(next));
    } catch {
      // ignore quota error
    }
    if (activeProjectPath) {
      scheduleDiskJsonWrite(
        activeProjectPath,
        `06_storybook_flipbook/${activeLangKey}/comic_translations.json`,
        next,
        300
      );
}
  };

  const activePanelHasSavedTranslation = Boolean(
    activePanel && comicTranslations[`${activeLangKey}::${activePanel.id}`]
  );

  const handleSaveActivePanelTranslation = (silent = false) => {
    if (!activePanel) return;
    const bubbleMap: Record<string, string> = {};
    activePanel.bubbles.forEach((b) => {
      bubbleMap[b.id] = b.text;
    });
    persistComicTranslations({
      ...comicTranslations,
      [`${activeLangKey}::${activePanel.id}`]: {
        title: activePanel.title,
        bubbles: bubbleMap,
        lang: resolvedBookLangName,
        updatedAt: new Date().toISOString(),
      },
    });
    if (activeProjectPath) {
      scheduleDiskJsonWrite(
        activeProjectPath,
        `06_storybook_flipbook/${activeLangKey}/flipbook_pages.json`,
        comicPanels,
        120
      );
    }
    setPanelSaveFlashId(activePanel.id);
    window.setTimeout(() => {
      setPanelSaveFlashId((prev) => (prev === activePanel.id ? null : prev));
    }, 1200);
    if (!silent) {
      setStatusMsg({
        kind: "ok",
        text: bn
          ? `কমিক প্যানেল সেভ হয়েছে → 06_storybook_flipbook/${activeLangKey}/`
          : `Comic panel saved → 06_storybook_flipbook/${activeLangKey}/`,
      });
    }
  };

  const {
    handleTranslateActivePanel,
    handleAddStoryPage,
    handleSaveActivePageTranslation,
    handleReloadActiveShotFromStory,
    handleUpdateStoryPage,
    handleDeleteStoryPage,
    handleDeleteStoryChapter,
    handleBuildChapterBookFromScenes,
    pageSaveFlashId,
    findFallbackImage,
    copyText,
    handleBuildChapterComicsFromScenes,
    handleGenerateStoryPageWithLlm,
    handleAddComicPanel,
    handleUpdatePanel,
    handleDeletePanel,
    handleAddBubble,
    handleUpdateBubble,
    handleDeleteBubble,
    handleGenerateComicPanelWithLlm,
    handleGenerateArtwork,
  } = createBookActionHandlers({
    activeImageProvider,
    activeLangKey,
    activePage,
    activePageIdx,
    activePanel,
    activePanelIdx,
    activeProjectPath,
    audience,
    bn,
    buildStrictSingleShotRules,
    cartoonScenes,
    comicPanels,
    comicTranslations,
    enabledLlms,
    findOriginalSceneForPage,
    keyframeAssets,
    language,
    onChangeCartoonScenes,
    onChangeComicPanels,
    pageImages,
    panelImages,
    persistComicTranslations,
    persistTranslations,
    resolveSceneChapterTitle,
    resolvedBookLangName,
    savedTranslations,
    scenes,
    setActivePageIdx,
    setActivePanelIdx,
    setBusy,
    setComicChapterFilter,
    setCopiedId,
    setPageImages,
    setPanelImages,
    setStatusMsg,
    setTranslatingPanelId,
    shotDivisions,
  });

  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);
  const [printHtml, setPrintHtml] = useState("");
  const [printSavedPath, setPrintSavedPath] = useState<string | null>(null);

  const handleOpenPrintPreview = async () => {
    const bookTitle = audience?.productName || (mode === "storybook" ? "Story Book" : "Comic Book");
    const html = buildPrintableBookHtml({
      mode,
      bookTitle,
      langLabel: resolvedBookLangName || activeLangKey,
      storyBookFormat,
      cartoonScenes,
      comicPanels,
      pageImages,
      panelImages,
    });
    setPrintHtml(html);
    setPrintSavedPath(null);
    setPrintPreviewOpen(true);

    if (isTauriRuntime() && activeProjectPath?.trim()) {
      try {
        const slug = `${bookTitle}_${mode}_${activeLangKey}`
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, "_")
          .slice(0, 60);
        const sep = activeProjectPath.includes("\\") ? "\\" : "/";
        const outPath = `${activeProjectPath.replace(/[\\/]+$/, "")}${sep}06_storybook_flipbook${sep}storybook_pdf${sep}${slug}.html`;
        await writeTextFile(outPath, html);
        setPrintSavedPath(outPath);
      } catch {
        // Optional disk save — preview modal still works via Download HTML / Print
      }
    }
  };

  return (
    <div className="space-y-5">
      <BookHeaderToolbar onPrintPdf={() => { void handleOpenPrintPreview(); }} activeLangKey={activeLangKey} bn={bn} bookLangCode={bookLangCode} cartoonScenes={cartoonScenes} customBookLang={customBookLang} handleChangeCustomBookLang={handleChangeCustomBookLang} handleSelectBookLang={handleSelectBookLang} handleTranslateAllPages={handleTranslateAllPages} language={language} mode={mode} savedCountForLang={savedCountForLang} setMode={setMode} statusMsg={statusMsg} translatingAll={translatingAll} />
      <BookLlmSelectorBar language={language} providers={providers} selectedProviderId={bookLlmProvId} selectedModelId={bookLlmModelId} onSelectProviderId={(id) => { setBookLlmProvId(id); try { localStorage.setItem("afas_book_llm_prov_v1", id); } catch {} }} onSelectModelId={(id) => { setBookLlmModelId(id); try { localStorage.setItem("afas_book_llm_model_v1", id); } catch {} }} />
      <StoryBookMode activeImageProvider={activeImageProvider} activeLangKey={activeLangKey} activePage={activePage} activePageHasSavedTranslation={activePageHasSavedTranslation} activePageIdx={activePageIdx} audience={audience} bn={bn} busy={busy} cartoonScenes={cartoonScenes} collapsedBookChapters={collapsedBookChapters} copiedId={copiedId} copyText={copyText} decodingPageId={decodingPageId} enabledImageProviders={enabledImageProviders} findFallbackImage={findFallbackImage} groupedBookChapters={groupedBookChapters} handleAddStoryPage={handleAddStoryPage} handleBuildChapterBookFromScenes={handleBuildChapterBookFromScenes} handleDecodeActivePagePrompts={handleDecodeActivePagePrompts} handleDeleteStoryPage={handleDeleteStoryPage} handleDeleteStoryChapter={handleDeleteStoryChapter} handleGenerateArtwork={handleGenerateArtwork} handleGenerateStoryPageWithLlm={handleGenerateStoryPageWithLlm} handleReloadActiveShotFromStory={handleReloadActiveShotFromStory} handleSaveActivePageTranslation={handleSaveActivePageTranslation} handleSaveShotPrompt={handleSaveShotPrompt} handleSelectImageProvider={handleSelectImageProvider} handleTranslateActivePage={handleTranslateActivePage} handleTranslateChapter={handleTranslateChapter} handleUpdateStoryPage={handleUpdateStoryPage} handleUploadAudioFile={handleUploadAudioFile} handleUploadImageFile={handleUploadImageFile} mode={mode} pageAudios={pageAudios} pageImages={pageImages} pageSaveFlashId={pageSaveFlashId} promptSaveFlashKey={promptSaveFlashKey} promptTranslations={promptTranslations} resolveSceneChapterTitle={resolveSceneChapterTitle} resolvedBookLangName={resolvedBookLangName} savedTranslations={savedTranslations} scenes={scenes} setActivePageIdx={setActivePageIdx} setShowAudioCue={setShowAudioCue} setShowPagePrompt={setShowPagePrompt} setShowPromptDecode={setShowPromptDecode} showAudioCue={showAudioCue} showPagePrompt={showPagePrompt} showPromptDecode={showPromptDecode} storyBookFormat={storyBookFormat} toggleBookChapter={toggleBookChapter} translatingAll={translatingAll} translatingPageId={translatingPageId} updateStoryBookFormat={updateStoryBookFormat} />

      <ComicBookMode activeImageProvider={activeImageProvider} activeLangKey={activeLangKey} activePanel={activePanel} activePanelHasSavedTranslation={activePanelHasSavedTranslation} activePanelIdx={activePanelIdx} audience={audience} bn={bn} busy={busy} collapsedComicChapters={collapsedComicChapters} comicCanvasRef={comicCanvasRef} comicPanels={comicPanels} comicTranslations={comicTranslations} copiedId={copiedId} copyText={copyText} draggingBubbleId={draggingBubbleId} enabledImageProviders={enabledImageProviders} findFallbackImage={findFallbackImage} groupedComicChapters={groupedComicChapters} handleAddBubble={handleAddBubble} handleAddComicPanel={handleAddComicPanel} handleBubblePointerDown={handleBubblePointerDown} handleBubblePointerMove={handleBubblePointerMove} handleBubblePointerUp={handleBubblePointerUp} handleBuildChapterComicsFromScenes={handleBuildChapterComicsFromScenes} handleDeleteBubble={handleDeleteBubble} handleDeletePanel={handleDeletePanel} handleGenerateArtwork={handleGenerateArtwork} handleGenerateComicPanelWithLlm={handleGenerateComicPanelWithLlm} handlePullStoryBookPromptIntoPanel={handlePullStoryBookPromptIntoPanel} handleSaveActivePanelTranslation={handleSaveActivePanelTranslation} handleSaveShotPrompt={handleSaveShotPrompt} handleSelectImageProvider={handleSelectImageProvider} handleTranslateActivePanel={handleTranslateActivePanel} handleUpdateBubble={handleUpdateBubble} handleUpdatePanel={handleUpdatePanel} handleUploadImageFile={handleUploadImageFile} mode={mode} panelImages={panelImages} panelSaveFlashId={panelSaveFlashId} promptSaveFlashKey={promptSaveFlashKey} resolveSceneChapterTitle={resolveSceneChapterTitle} scenes={scenes} setActivePanelIdx={setActivePanelIdx} setShowPanelPrompt={setShowPanelPrompt} showPanelPrompt={showPanelPrompt} toggleComicChapter={toggleComicChapter} translatingPanelId={translatingPanelId} />
      <BookPrintPreviewModal open={printPreviewOpen} onClose={() => setPrintPreviewOpen(false)} bn={bn} title={audience?.productName || (mode === "storybook" ? "Story Book" : "Comic Book")} html={printHtml} savedDiskPath={printSavedPath} />
    </div>
  );
};
