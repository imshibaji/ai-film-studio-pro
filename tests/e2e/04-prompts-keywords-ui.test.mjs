export function runPromptKeywordUiTests(ctx) {
  const { check, assert, read, readModuleBundle } = ctx;

  check("DirectTranslationLock", "Non-English visual/background/prop prompts translate literally to pure English", () => {
    const pg = read("src/utils/promptGuidelines.ts");
    for (const token of [
      "buildImageDesignSystemPrompt",
      "VIDEO_PROMPT_SYSTEM_GUIDELINE",
      "AUDIO_PROMPT_SYSTEM_GUIDELINE",
      "SRT_PROMPT_SYSTEM_GUIDELINE",
      "cleanSmallLlmPrompt",
      "MULTILINGUAL_TO_ENGLISH_PROMPT_RULE",
      "containsNonLatinScript",
      "TRANSLATE_TO_ENGLISH_SYSTEM_PROMPT",
      "EXACT ORIGINAL SPOKEN LANGUAGE",
    ]) {
      assert(pg.includes(token), `promptGuidelines.ts missing ${token}`);
    }
    const ss = readModuleBundle("src/components/StoryStudioView.tsx", "src/components/story");
    assert(
      ss.includes("DIRECT LITERAL") || ss.includes("DIRECT LITERAL TRANSLATION"),
      "StoryStudio missing Direct Literal Translation Lock in prompts"
    );
  });

  check("KeywordExpansion", "expandAttachedKeywords & expandInlineKeywordTokens wired across all 4 studios", () => {
    const sb = read("src/utils/storyboard.ts");
    assert(sb.includes("export function expandAttachedKeywords"), "storyboard.ts must export expandAttachedKeywords");
    assert(sb.includes("export function expandInlineKeywordTokens"), "storyboard.ts must export expandInlineKeywordTokens");

    const consumers = [
      ["StoryStudioView", readModuleBundle("src/components/StoryStudioView.tsx", "src/components/story")],
      ["ImageGenStudio", readModuleBundle("src/components/ImageGenStudio.tsx", "src/components/image")],
      ["BookPublishers", readModuleBundle("src/components/BookPublishers.tsx", "src/components/books")],
      ["AudioStudioView", readModuleBundle("src/components/AudioStudioView.tsx", "src/components/audio")],
      ["VideoStudioView", readModuleBundle("src/components/VideoStudioView.tsx", "src/components/video")],
    ];
    for (const [name, content] of consumers) {
      assert(
        content.includes("expandAttachedKeywords") || content.includes("expandInlineKeywordTokens"),
        `${name} missing keyword expansion wiring`
      );
    }
  });

  check("InstantCollapse", "StoryStudio memoizes storyboard markdown/HTML and guards collapse toggles", () => {
    const ss = readModuleBundle("src/components/StoryStudioView.tsx", "src/components/story");
    assert(ss.includes("useMemo(") && ss.includes("buildDetailedStoryboardMarkdown"), "StoryStudioView must memoize storyboardMd");
    assert(ss.includes("renderMarkdownToHtml(storyboardMd)"), "StoryStudioView must memoize storyboardHtml");
    assert(ss.includes('data-collapse-toggle="true"'), "StoryStudio collapse toggle focus guard missing");
    assert(ss.includes("afas_ss_collapsed_scenes_v1") && ss.includes("afas_ss_collapsed_shots_v1"), "StoryStudio collapse persistence keys missing");
  });

  check("SafetyConfirmations", "Overwrite confirmation dialogs protect Look Variants, Scene & Shot actions", () => {
    const pb = readModuleBundle("src/components/ProductionBiblePanel.tsx", "src/components/bible");
    const ss = readModuleBundle("src/components/StoryStudioView.tsx", "src/components/story");
    assert(pb.includes("confirmOverwrite("), "ProductionBiblePanel missing confirmOverwrite safety guard");
    assert(ss.includes("confirmOverwrite("), "StoryStudio missing confirmOverwrite safety guard");
  });

  check("ThemeContrast", "Light mode & dark mode contrast stylesheets are populated", () => {
    const light = read("src/styles/light-mode.css");
    const contrast = read("src/styles/theme-contrast.css");
    assert(light.includes("html.light"), "light-mode.css missing html.light overrides");
    assert(contrast.includes("html:not(.light)"), "theme-contrast.css missing dark mode contrast overrides");
  });

  check("LoadingUi", "WKWebView-safe loading button styling present in ProductionBible & StoryStudio", () => {
    const pb = readModuleBundle("src/components/ProductionBiblePanel.tsx", "src/components/bible");
    const ss = readModuleBundle("src/components/StoryStudioView.tsx", "src/components/story");
    assert(pb.includes("disabled:opacity-100"), "ProductionBiblePanel missing crisp disabled loading button state");
    assert(ss.includes("disabled:opacity-100"), "StoryStudio missing crisp disabled loading button state");
  });
}
