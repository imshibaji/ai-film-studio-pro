import { useEffect, useRef, useState } from "react";
import { expandInlineKeywordTokens } from "../../utils/storyboard";
import { BubbleStyle, CartoonScene, ComicBubble, ComicPanel, StoryScene } from "../../types/studio";
import { buildAuthHeaders, generateWithLlm } from "../../utils/llm";
import { generateWithDrawThings, isDrawThingsProvider } from "../../utils/drawThingsApi";
import { isLocalhostUrl, isTauriRuntime, localHttpRequest } from "../../utils/tauri";
import { saveDataUrlToProjectDisk } from "../../utils/mediaStore";
import { confirmOverwrite } from "../../utils/contentGuard";
import { scheduleDiskJsonWrite } from "../../utils/diskSync";
import { cleanSmallLlmPrompt, COMIC_PANEL_SYSTEM_GUIDELINE, STORYBOOK_PAGE_SYSTEM_GUIDELINE, buildProductionBibleContext } from "../../utils/promptGuidelines";
import { BG_THEMES, BUBBLE_POSITIONS, safeParseLlmJson, extractLooseJsonField } from "./bookPublisherHelpers";

export function createBookActionHandlers(ctx: any) {
  const {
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
  } = ctx;

  const handleTranslateActivePanel = async () => {
    if (!activePanel) return;
    const trKey = `${activeLangKey}::${activePanel.id}`;
    const cached = comicTranslations[trKey];
    if (cached) {
      const restoredBubbles = activePanel.bubbles.map((b: any) =>
        cached.bubbles[b.id] !== undefined ? { ...b, text: cached.bubbles[b.id] } : b
      );
      handleUpdatePanel(activePanel.id, { title: cached.title, bubbles: restoredBubbles });
      const retranslate = await confirmOverwrite(true, {
        language,
        bnLabel: `কমিক প্যানেল "${activePanel.title}"-এর সেভ করা অনুবাদ`,
        enLabel: `Saved translation for comic panel "${activePanel.title}"`,
        bnHint: "সেভ করা অনুবাদ লোড হয়েছে। নতুন করে AI দিয়ে অনুবাদ করতে চাইলে OK চাপুন।",
        enHint: "Saved translation loaded. Click OK only if you want to re-translate with AI.",
      });
      if (!retranslate) return;
    }
    const llm = enabledLlms[0];
    if (!llm) {
      setStatusMsg({
        kind: "err",
        text: bn ? "API Hub থেকে একটি LLM চালু করুন।" : "Enable an LLM in API Hub first.",
      });
      return;
    }
    setTranslatingPanelId(activePanel.id);
    setStatusMsg(null);
    try {
      const sysPrompt = `You are a comic book translator. Translate the panel title AND every bubble text STRICTLY into ${resolvedBookLangName} using its native script. Keep SFX/shouts punchy and dialogue natural. Return ONLY valid JSON: {"title":"...","bubbles":[{"id":"...","text":"..."}]}. No markdown fences.`;
      const usrPrompt = JSON.stringify({
        targetLanguage: resolvedBookLangName,
        title: activePanel.title,
        bubbles: activePanel.bubbles.map((b: any) => ({ id: b.id, style: b.style, text: b.text })),
      });
      const res = await generateWithLlm(llm, sysPrompt, usrPrompt);
      const parsed = safeParseLlmJson(res.text);
      if (!parsed) throw new Error("LLM did not return valid JSON.");
      const nextTitle = String(parsed.title || activePanel.title).trim();
      const arr = Array.isArray(parsed.bubbles) ? parsed.bubbles : [];
      const bubbleLookup: Record<string, string> = {};
      arr.forEach((item: { id?: string; text?: string }) => {
        if (item?.id && typeof item.text === "string") {
          bubbleLookup[item.id] = item.text.trim();
        }
      });
      const nextBubbles = activePanel.bubbles.map((b: any) => ({
        ...b,
        text: bubbleLookup[b.id] ?? b.text,
      }));
      const savedMap: Record<string, string> = {};
      nextBubbles.forEach((b: any) => {
        savedMap[b.id] = b.text;
      });
      handleUpdatePanel(activePanel.id, { title: nextTitle, bubbles: nextBubbles });
      persistComicTranslations({
        ...comicTranslations,
        [trKey]: {
          title: nextTitle,
          bubbles: savedMap,
          lang: resolvedBookLangName,
          updatedAt: new Date().toISOString(),
        },
      });
      setStatusMsg({
        kind: "ok",
        text: bn
          ? `কমিক প্যানেল অনুবাদ ও সেভ হয়েছে (${resolvedBookLangName}) → 06_storybook_flipbook/${activeLangKey}/`
          : `Comic panel translated & saved (${resolvedBookLangName}) → 06_storybook_flipbook/${activeLangKey}/`,
      });
    } catch (err) {
      setStatusMsg({ kind: "err", text: err instanceof Error ? err.message : String(err) });
    } finally {
      setTranslatingPanelId(null);
    }
  };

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

  // Auto-sync book data to disk per language folder (plus root backward-compatible files)
  useEffect(() => {
    if (!activeProjectPath) return;
    scheduleDiskJsonWrite(activeProjectPath, "06_storybook_flipbook/storybook_pages.json", cartoonScenes, 450);
    scheduleDiskJsonWrite(
      activeProjectPath,
      `06_storybook_flipbook/${activeLangKey}/storybook_pages.json`,
      cartoonScenes,
      450
    );
  }, [activeProjectPath, activeLangKey, cartoonScenes]);

  useEffect(() => {
    if (!activeProjectPath) return;
    scheduleDiskJsonWrite(activeProjectPath, "06_storybook_flipbook/flipbook_pages.json", comicPanels, 450);
    scheduleDiskJsonWrite(
      activeProjectPath,
      `06_storybook_flipbook/${activeLangKey}/flipbook_pages.json`,
      comicPanels,
      450
    );
  }, [activeProjectPath, activeLangKey, comicPanels]);

  // Persist generated/attached images into language-specific images/ folder
  useEffect(() => {
    if (!activeProjectPath) return;
    const storyEntries = Object.keys(pageImages);
    const comicEntries = Object.keys(panelImages);
    if (storyEntries.length === 0 && comicEntries.length === 0) return;
    const manifest = {
      language: resolvedBookLangName,
      langKey: activeLangKey,
      updatedAt: new Date().toISOString(),
      storyImagesCount: storyEntries.length,
      comicImagesCount: comicEntries.length,
      storyImageIds: storyEntries,
      comicImageIds: comicEntries,
    };
    scheduleDiskJsonWrite(
      activeProjectPath,
      `06_storybook_flipbook/${activeLangKey}/images/images_manifest.json`,
      manifest,
      500
    );
    if (storyEntries.length > 0) {
      scheduleDiskJsonWrite(
        activeProjectPath,
        `06_storybook_flipbook/${activeLangKey}/images/story_images.json`,
        pageImages,
        600
      );
    }
    if (comicEntries.length > 0) {
      scheduleDiskJsonWrite(
        activeProjectPath,
        `06_storybook_flipbook/${activeLangKey}/images/comic_images.json`,
        panelImages,
        600
      );
    }
  }, [activeProjectPath, activeLangKey, resolvedBookLangName, pageImages, panelImages]);

  const copyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  // Strictly match an existing keyframe image to the exact chapter/shot (never show an unrelated shot's image).
  const findFallbackImage = (
    index: number,
    item?: { id?: string; chapterNumber?: number; shotLabel?: string }
  ): string | undefined => {
    const withImages = keyframeAssets.filter((a: any) => a?.imageUrl);
    if (withImages.length === 0) return undefined;
    if (item) {
      const chNo = typeof item.chapterNumber === "number" && item.chapterNumber > 0 ? item.chapterNumber : null;
      const shotMatch =
        String(item.shotLabel || "").match(/S(?:HOT)?\s*(\d+)/i) ||
        String(item.id || "").match(/shot[-_]?(\d+)/i);
      const shotNo = shotMatch ? parseInt(shotMatch[1], 10) : null;
      if (chNo !== null || shotNo !== null) {
        const exact = withImages.find((a: any) => {
          const aScene = typeof a.sceneNumber === "number" ? a.sceneNumber : null;
          const aShot = typeof a.shotNumber === "number" ? a.shotNumber : null;
          const aFrame = typeof a.frameNumber === "number" ? a.frameNumber : null;
          if (chNo !== null && shotNo !== null) {
            return (aScene === chNo && aShot === shotNo) || (aShot === chNo && aFrame === shotNo);
          }
          if (chNo !== null) return aScene === chNo && (aShot === null || aShot === shotNo);
          return aShot === shotNo;
        });
        return exact?.imageUrl;
      }
      return undefined;
    }
    return withImages[index]?.imageUrl;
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
        "Warm literary watercolor storybook illustration, quiet vintage room beside rain-streaked window, glowing brass lamp, soft shadows",
    };
    const updated = [...cartoonScenes, next];
    onChangeCartoonScenes(updated);
    setActivePageIdx(updated.length - 1);
  };

  const autoSaveTimerRef = useRef<number | null>(null);
  const [pageSaveFlashId, setPageSaveFlashId] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, []);

  const savePageToLangStore = (
    pageId: string,
    title: string,
    content: string,
    silent = true
  ) => {
    const key = `${activeLangKey}::${pageId}`;
    persistTranslations({
      ...savedTranslations,
      [key]: {
        title,
        content,
        lang: resolvedBookLangName,
        updatedAt: new Date().toISOString(),
      },
    });
    if (activeProjectPath) {
      const updatedPages = cartoonScenes.map((p: any) =>
        p.id === pageId ? { ...p, title, dialogue: content } : p
      );
      scheduleDiskJsonWrite(
        activeProjectPath,
        `06_storybook_flipbook/${activeLangKey}/storybook_pages.json`,
        updatedPages,
        150
      );
      scheduleDiskJsonWrite(
        activeProjectPath,
        "06_storybook_flipbook/storybook_pages.json",
        updatedPages,
        150
      );
    }
    setPageSaveFlashId(pageId);
    window.setTimeout(() => {
      setPageSaveFlashId((prev: any) => (prev === pageId ? null : prev));
    }, 1200);
    if (!silent) {
      setStatusMsg({
        kind: "ok",
        text: bn
          ? `সেভ হয়েছে: "${title}" (${resolvedBookLangName}) → 06_storybook_flipbook/${activeLangKey}/`
          : `Saved "${title}" (${resolvedBookLangName}) → 06_storybook_flipbook/${activeLangKey}/`,
      });
    }
  };

  const handleSaveActivePageTranslation = () => {
    if (!activePage) return;
    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    savePageToLangStore(activePage.id, activePage.title, activePage.dialogue, false);
  };

  const handleReloadActiveShotFromStory = async () => {
    if (!activePage || scenes.length === 0) return;
    // Match by deterministic id pattern: ch-<chNo>-shot-<sceneId>
    const match = activePage.id.match(/^ch-\d+-shot-(.+)$/);
    const origId = match ? match[1] : null;
    const origScene =
      (origId ? scenes.find((s: any) => s.id === origId) : undefined) ||
      scenes[activePageIdx] ||
      undefined;
    if (!origScene) {
      setStatusMsg({
        kind: "err",
        text: bn
          ? "Story Studio-তে এই শটের মূল স্ক্রিপ্ট খুঁজে পাওয়া যায়নি।"
          : "Original shot script not found in Story Studio.",
      });
      return;
    }
    const ok = await confirmOverwrite(true, {
      language,
      bnLabel: `মূল শট রিলোড ("${origScene.title}")`,
      enLabel: `Reload original shot ("${origScene.title}")`,
      bnHint: "বর্তমান অনুবাদ/এডিট বাদ দিয়ে Story Studio-তে লেখা মূল টাইটেল ও প্যারাগ্রাফ ফিরিয়ে আনা হবে।",
      enHint: "Replaces the current translation/edit with the original Title & Story text from Story Studio.",
    });
    if (!ok) return;
    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    const dlgText = origScene.dialogues?.map((d: any) => `“${d.text}”`).join(" ") || "";
    const origProse = [
      origScene.location ? `${origScene.location}।` : "",
      origScene.visualPrompt || "",
      dlgText,
    ]
      .filter(Boolean)
      .join(" ")
      .trim();
    const restoredTitle = origScene.title || activePage.title;
    const restoredPrompt = `${origScene.visualPrompt || "Cinematic storybook illustration"}`;
    const nextPages = cartoonScenes.map((p: any) =>
      p.id === activePage.id
        ? { ...p, title: restoredTitle, dialogue: origProse, motionPrompt: restoredPrompt }
        : p
    );
    onChangeCartoonScenes(nextPages);
    // Clear the saved translation entry for this language so user can re-translate cleanly
    const trKey = `${activeLangKey}::${activePage.id}`;
    if (savedTranslations[trKey]) {
      const nextStore = { ...savedTranslations };
      delete nextStore[trKey];
      persistTranslations(nextStore);
    }
    if (activeProjectPath) {
      scheduleDiskJsonWrite(
        activeProjectPath,
        `06_storybook_flipbook/${activeLangKey}/storybook_pages.json`,
        nextPages,
        150
      );
      scheduleDiskJsonWrite(
        activeProjectPath,
        "06_storybook_flipbook/storybook_pages.json",
        nextPages,
        150
      );
    }
    setStatusMsg({
      kind: "ok",
      text: bn
        ? `Story Studio থেকে মূল শট রিলোড হয়েছে: "${restoredTitle}"`
        : `Reloaded original shot from Story Studio: "${restoredTitle}"`,
    });
  };

  const handleUpdateStoryPage = (
    id: string,
    patch: Partial<CartoonScene>,
    autoSaveTranslation = false
  ) => {
    const nextPages = cartoonScenes.map((p: any) => (p.id === id ? { ...p, ...patch } : p));
    onChangeCartoonScenes(nextPages);
    if (autoSaveTranslation) {
      const target = nextPages.find((p: any) => p.id === id);
      if (target) {
        if (autoSaveTimerRef.current !== null) {
          window.clearTimeout(autoSaveTimerRef.current);
        }
        autoSaveTimerRef.current = window.setTimeout(() => {
          autoSaveTimerRef.current = null;
          savePageToLangStore(target.id, target.title, target.dialogue, true);
        }, 650);
      }
    }
  };

  const handleDeleteStoryChapter = async (chNo: number, chTitle: string, ids: string[]) => {
    if (!ids.length) return;
    const ok = await confirmOverwrite(true, {
      language,
      bnLabel: `অধ্যায় "${chNo > 0 ? `CH ${chNo}: ` : ""}${chTitle}" (${ids.length}টি শট)`,
      enLabel: `Chapter "${chNo > 0 ? `CH ${chNo}: ` : ""}${chTitle}" (${ids.length} shots)`,
      bnHint: "ডিলিট করলেও পরে 'স্টোরি থেকে সব শট সিঙ্ক' বাটনে ক্লিক করে পুরোনো ফরম্যাটে ফিরিয়ে আনতে পারবেন।",
      enHint: "You can restore these shots anytime using 'Sync All Shots from Story'.",
      danger: true,
    });
    if (!ok) return;
    const idSet = new Set(ids);
    const nextPages = cartoonScenes.filter((p: any) => !idSet.has(p.id));
    onChangeCartoonScenes(nextPages);
    setActivePageIdx(0);
  };

  const handleDeleteStoryPage = async (id: string) => {
    if (cartoonScenes.length <= 1) return;
    const target = cartoonScenes.find((p: any) => p.id === id);
    const ok = await confirmOverwrite(true, {
      language,
      bnLabel: `স্টোরি বুক পাতা "${target?.title || id}"`,
      enLabel: `Story Book page "${target?.title || id}"`,
      bnHint: "না/বাতিল চাপলে এই পাতাটি ডিলিট হবে না।",
      enHint: "Click Cancel to keep this page.",
      danger: true,
    });
    if (!ok) return;
    onChangeCartoonScenes(cartoonScenes.filter((p: any) => p.id !== id));
  };

  const handleBuildChapterBookFromScenes = () => {
    if (scenes.length === 0) return;
    const grouped = new Map<number, StoryScene[]>();
    scenes.forEach((sc: any, idx: number) => {
      const chNo = sc.shotNumber && sc.shotNumber >= 1 ? sc.shotNumber : idx + 1;
      const arr = grouped.get(chNo) || [];
      arr.push(sc);
      grouped.set(chNo, arr);
    });
    const builtPages: CartoonScene[] = [];
    Array.from(grouped.entries())
      .sort((a, b) => a[0] - b[0])
      .forEach(([chNo, groupScenes]) => {
        const chTitle = resolveSceneChapterTitle(chNo);
        groupScenes.forEach((sc, sIdx) => {
          const stableId = `ch-${chNo}-shot-${sc.id}`;
          const savedTr = savedTranslations[`${activeLangKey}::${stableId}`];
          const dlgText = sc.dialogues?.map((d) => `“${d.text}”`).join(" ") || "";
          const prose = [
            sc.location ? `${sc.location}।` : "",
            sc.visualPrompt || "",
            dlgText,
          ]
            .filter(Boolean)
            .join(" ")
            .trim();
          builtPages.push({
            id: stableId,
            chapterNumber: chNo,
            chapterTitle: chTitle,
            imagePlacement: "start",
            shotLabel: `${bn ? "শট" : "Shot"} ${sIdx + 1}`,
            title: savedTr?.title || sc.title || `${bn ? "শট" : "Shot"} ${sIdx + 1}`,
            style: "Literary Storybook Illustration",
            durationSec: sc.durationSec || 5,
            voiceActor: sc.dialogues?.[0]?.speaker || (bn ? "কথক" : "Narrator"),
            dialogue: savedTr?.content || prose,
            motionPrompt: `${sc.visualPrompt || "Cinematic storybook illustration"}`,
          });
        });
      });
    onChangeCartoonScenes(builtPages);
    setActivePageIdx(0);
    setStatusMsg({
      kind: "ok",
      text: bn
        ? `${grouped.size}টি অধ্যায়ের অধীনে ${builtPages.length}টি শট সাজানো হয়েছে (প্রতিটি শট আলাদা পাতা ও স্থায়ী অনুবাদ লিংকসহ)।`
        : `Organized ${builtPages.length} shots under ${grouped.size} chapters (individual pages with stable translation links).`,
    });
  };

  const handleBuildChapterComicsFromScenes = () => {
    if (scenes.length === 0) return;
    const grouped = new Map<number, StoryScene[]>();
    scenes.forEach((sc: any, idx: number) => {
      const chNo = sc.shotNumber && sc.shotNumber >= 1 ? sc.shotNumber : idx + 1;
      const arr = grouped.get(chNo) || [];
      arr.push(sc);
      grouped.set(chNo, arr);
    });
    const panels: ComicPanel[] = [];
    let runningPanelNo = 1;
    Array.from(grouped.entries())
      .sort((a, b) => a[0] - b[0])
      .forEach(([chNo, groupScenes]) => {
        const chTitle = resolveSceneChapterTitle(chNo);
        groupScenes.forEach((sc, sIdx) => {
          const bubbles: ComicBubble[] = (sc.dialogues || []).slice(0, 3).map((d, bi) => ({
            id: `cb-${sc.id}-${bi}`,
            speaker: d.speaker || "Narrator",
            text: d.text,
            style: bi === 0 ? "caption" : "speech",
            x: bi === 0 ? 50 : bi % 2 === 1 ? 30 : 70,
            y: bi === 0 ? 18 : 74,
          }));
          panels.push({
            id: `cp-ch-${chNo}-shot-${sc.id}`,
            panelNumber: runningPanelNo,
            chapterNumber: chNo,
            chapterTitle: chTitle,
            shotLabel: `${bn ? "শট" : "Shot"} ${sIdx + 1}`,
            title: sc.title || `${bn ? "শট" : "Shot"} ${sIdx + 1}`,
            scenePrompt: (() => {
              const sbPage = cartoonScenes.find((pg: any) => pg.id === `ch-${chNo}-shot-${sc.id}`);
              const savedSbPrompt = sbPage?.motionPrompt?.trim();
              if (savedSbPrompt) {
                return savedSbPrompt.toLowerCase().includes("no speech bubbles")
                  ? savedSbPrompt
                  : `${savedSbPrompt}`;
              }
              return `${sc.visualPrompt || "Dramatic comic book panel"}`;
            })(),
            characterAction: sc.cameraMove || "Dynamic cinematic framing",
            bgGradient: BG_THEMES[(runningPanelNo - 1) % BG_THEMES.length].cls,
            bubbles,
          });
          runningPanelNo += 1;
        });
      });
    onChangeComicPanels(panels);
    setComicChapterFilter("all");
    setActivePanelIdx(0);
    setStatusMsg({
      kind: "ok",
      text: bn
        ? `${grouped.size}টি অধ্যায়ের অধীনে ${panels.length}টি কমিক শট সিরিয়ালাইজ করা হয়েছে!`
        : `Serialized ${panels.length} comic shots under ${grouped.size} chapters!`,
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
      const sourceScene = findOriginalSceneForPage(activePage, activePageIdx);
      const parentDiv = sourceScene?.shotNumber
        ? shotDivisions.find((d: any) => d.shotNumber === sourceScene.shotNumber)
        : undefined;
      const effectiveLook = (sourceScene?.lookOverride || parentDiv?.lookOverride || "").trim();
      const targetLang = resolvedBookLangName;
      const dlgLines = sourceScene?.dialogues?.length
        ? sourceScene.dialogues.map((d: any) => `${d.speaker || "Speaker"}: "${d.text}"`).join(" | ")
        : "None";
      const userPrompt = [
        buildStrictSingleShotRules(targetLang),
        `STORY FOCUS LOCK: Build the prose primarily from Shot Title + Short Shot Details + Character Motion + Look/Wardrobe + Exact Dialogue Flow. Completely EXCLUDE camera moves, lens sizes, and framing jargon (no 24mm/35mm, tilt-up, dolly-in, close-up, wide shot) from the story prose.`,
        `LANGUAGE LOCK: Write ALL reader-facing storybook prose STRICTLY in ${targetLang} native script with zero stray foreign words. Keep ONLY the hidden illustration prompt after ---IMAGE_PROMPT_EN--- in 100% pure ENGLISH.`,
        `Shot Title: ${sourceScene?.title || activePage.title}`,
        sourceScene?.shotDetails?.trim() ? `Short Shot Details (PRIMARY STORY ANCHOR): ${sourceScene.shotDetails.trim()}` : "",
        sourceScene?.location ? `Exact Location / Environment: ${sourceScene.location}` : "",
        sourceScene?.characterMotion ? `Character Motion / Acting & Emotion: ${sourceScene.characterMotion}` : "",
        effectiveLook ? `Character Look / Wardrobe: ${effectiveLook}` : "",
        `Dialogue Flow (exact meaning, THIS shot only): ${dlgLines}`,
        !sourceScene?.shotDetails?.trim() ? `Visual Scenery Context: ${sourceScene?.visualPrompt || activePage.dialogue}` : "",
        `Reference Cast/World Context (do NOT import other scenes): ${buildProductionBibleContext(audience)}`,
        `Write rich, flowing, logically consistent literary prose purely in ${targetLang} weaving THIS shot's title, short details, character looks, motion, mood, and dialogue together.`,
      ]
        .filter(Boolean)
        .join("\n\n");

      const res = await generateWithLlm(llm, STORYBOOK_PAGE_SYSTEM_GUIDELINE, expandInlineKeywordTokens(userPrompt, audience));
      const parts = res.text.split("---IMAGE_PROMPT_EN---");
      const prose = parts[0].trim();
      const imgPromptEn = cleanSmallLlmPrompt(parts[1] || activePage.motionPrompt);
      const finalProse = prose || activePage.dialogue;
      persistTranslations({
        ...savedTranslations,
        [`${activeLangKey}::${activePage.id}`]: {
          title: activePage.title,
          content: finalProse,
          lang: resolvedBookLangName,
          updatedAt: new Date().toISOString(),
        },
      });
      handleUpdateStoryPage(activePage.id, {
        dialogue: finalProse,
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
        "2D graphic novel comic panel, expressive character framing, dramatic ink outlines, cinematic rim lighting",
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
      comicPanels.map((p: any) => (p.id === id ? { ...p, ...patch } : p))
    );
  };

  const handleDeletePanel = async (id: string) => {
    if (comicPanels.length <= 1) return;
    const target = comicPanels.find((p: any) => p.id === id);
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
        .filter((p: any) => p.id !== id)
        .map((p: any, idx: number) => ({ ...p, panelNumber: idx + 1 }))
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
      bubbles: activePanel.bubbles.map((b: any) =>
        b.id === bubbleId ? { ...b, ...patch } : b
      ),
    });
  };

  const handleDeleteBubble = async (bubbleId: string) => {
    if (!activePanel) return;
    const bub = activePanel.bubbles.find((b: any) => b.id === bubbleId);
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
      bubbles: activePanel.bubbles.filter((b: any) => b.id !== bubbleId),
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
        `STRICT BOOK LANGUAGE LOCK: Keep the existing Panel Title unchanged. Write caption, speech bubble, and sfx STRICTLY in ${targetLang} using its native script (even if source notes are in English or mixed languages). Write imagePromptEn in 100% pure ENGLISH ending with 'bold ink outlines'.`,
        `Panel #${activePanel.panelNumber}: ${activePanel.title}`,
        `Source Beat: ${sourceScene ? `${sourceScene.visualPrompt} | ${sourceScene.dialogues?.map((d: any) => d.text).join(" / ")}` : activePanel.characterAction}`,
        `Return ONLY JSON: { "caption", "speech", "sfx", "imagePromptEn" }`,
      ].join("\n");

      const res = await generateWithLlm(llm, COMIC_PANEL_SYSTEM_GUIDELINE, expandInlineKeywordTokens(userPrompt, audience));
      const parsedObj = safeParseLlmJson(res.text);
      const parsed = parsedObj || {
        caption: extractLooseJsonField(res.text, "caption", ["speech", "sfx", "imagePromptEn"]),
        speech: extractLooseJsonField(res.text, "speech", ["sfx", "imagePromptEn"]),
        sfx: extractLooseJsonField(res.text, "sfx", ["imagePromptEn"]),
        imagePromptEn: extractLooseJsonField(res.text, "imagePromptEn", []),
      };
      if (!parsed.caption && !parsed.speech && !parsed.sfx && !parsed.imagePromptEn) {
        throw new Error("LLM did not return valid panel JSON.");
      }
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
    const imgProvider = activeImageProvider;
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
      let imgUrl: string | null = null;
      if (isDrawThingsProvider(imgProvider)) {
        const bookNeg = target === "panel" ? "text, speech bubbles, watermark, blurry, bad hands" : "text, watermark, blurry, bad hands";
        imgUrl = await generateWithDrawThings({
          provider: imgProvider,
          model: imgProvider.model || "",
          prompt: prompt.replace(/,\s*(?:no text|no speech bubbles|no bubbles|clean composition)/gi, "").trim(),
          negativePrompt: bookNeg,
          size: "1024x576",
          genMode: "txt2img",
        });
      } else {
        const base = imgProvider.endpoint.replace(/\/+$/, "");
        const url = base.endsWith("/images/generations") ? base : `${base}/images/generations`;
        const reqBody = JSON.stringify({
          model: imgProvider.model,
          prompt,
          n: 1,
          size: "1024x576",
          response_format: "b64_json",
        });
        let data: any;
        if (isTauriRuntime() && isLocalhostUrl(url)) {
          const proxied = await localHttpRequest(url, "POST", reqBody, 300);
          if (proxied.status < 200 || proxied.status >= 300) {
            throw new Error(`HTTP ${proxied.status}${proxied.body ? `: ${proxied.body.slice(0, 160)}` : ""}`);
          }
          data = JSON.parse(proxied.body);
        } else {
          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...buildAuthHeaders(imgProvider) },
            body: reqBody,
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          data = await res.json();
        }
        const first = data?.data?.[0] || data?.images?.[0] || {};
        imgUrl = first?.b64_json
          ? `data:image/png;base64,${first.b64_json}`
          : typeof first?.url === "string"
          ? first.url
          : null;
      }
      if (!imgUrl) throw new Error("No image returned from provider.");
      if (target === "page") setPageImages((prev: any) => ({ ...prev, [itemId]: imgUrl }));
      else setPanelImages((prev: any) => ({ ...prev, [itemId]: imgUrl }));
      if (activeProjectPath && isTauriRuntime() && imgUrl.startsWith("data:image/")) {
        const safeName = `${target}_${itemId}`.replace(/[^a-zA-Z0-9_-]+/g, "_");
        saveDataUrlToProjectDisk(
          activeProjectPath,
          `06_storybook_flipbook/${activeLangKey}/images`,
          safeName,
          imgUrl,
          ".png"
        ).catch(() => {});
      }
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


  return {
    pageSaveFlashId,
    findFallbackImage,
    copyText,
    handleTranslateActivePanel,
    handleAddStoryPage,
    handleSaveActivePageTranslation,
    handleReloadActiveShotFromStory,
    handleUpdateStoryPage,
    handleDeleteStoryPage,
    handleDeleteStoryChapter,
    handleBuildChapterBookFromScenes,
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
  };
}
