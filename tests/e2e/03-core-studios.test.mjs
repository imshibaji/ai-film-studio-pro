export function runCoreStudioTests(ctx) {
  const { check, assert, read, exists, readModuleBundle } = ctx;

  // Navigation
  check("Navigation", "All StudioTab routes exist in AppWorkspaceRouter, Sidebar & i18n", () => {
    const router = read("src/components/AppWorkspaceRouter.tsx");
    const sidebar = read("src/components/Sidebar.tsx");
    const i18n = read("src/utils/i18n.ts");
    const expectedTabs = ["projects", "audience", "story", "ad", "audio", "video", "cartoon", "editor", "api", "cost", "settings"];
    for (const tab of expectedTabs) {
      assert(router.includes(`activeTab === "${tab}"`), `AppWorkspaceRouter.tsx missing route for tab "${tab}"`);
      assert(sidebar.includes(`id: "${tab}"`), `Sidebar.tsx missing nav item "${tab}"`);
    }
    assert(i18n.includes('navProjects: "Project"'), 'English navProjects should be "Project"');
    assert(i18n.includes('navSettings: "Settings"'), "Missing navSettings in i18n.ts");
  });

  // Disk Sync
  check("DiskSync", "diskSync.ts covers all core files and is wired into App & studios", () => {
    const ds = read("src/utils/diskSync.ts");
    for (const f of [
      "project.json",
      "01_concept/film_concept.json",
      "02_story_storyboard/shots_dialogue.json",
      "03_images/image_assets.json",
      "06_storybook_flipbook/storybook_scenes.json",
      "06_storybook_flipbook/flipbook_pages.json",
      "07_exports/timeline_clips.json",
      "08_scripts/spend_ledger.json",
    ]) {
      assert(ds.includes(f), `diskSync.ts missing ${f}`);
    }
    const wiredChecks = [
      ["App.tsx", read("src/App.tsx")],
      ["AudioStudioView", readModuleBundle("src/components/AudioStudioView.tsx", "src/components/audio")],
      ["VideoStudioView", readModuleBundle("src/components/VideoStudioView.tsx", "src/components/video")],
      ["SrtSubtitlePanel", read("src/components/SrtSubtitlePanel.tsx")],
      ["BookPublishers", readModuleBundle("src/components/BookPublishers.tsx", "src/components/books")],
    ];
    for (const [name, content] of wiredChecks) {
      assert(content.includes("diskSync"), `${name} not wired to diskSync`);
    }
  });

  // ImageGenStudio
  check("ImageGenStudio", "Supports Custom API, Load Models, live POST /images/generations & 5 design modes", () => {
    const img = readModuleBundle("src/components/ImageGenStudio.tsx", "src/components/image");
    for (const token of [
      "p.isCustom === true",
      "handleLoadLiveModels",
      "/images/generations",
      "character_sheet",
      "background",
      "prop",
      "keyframe",
      "banner",
      "apiLatencyMs",
      "showImageConfig",
      "autoTranslateToEn",
    ]) {
      assert(img.includes(token), `ImageGenStudio bundle missing "${token}"`);
    }
  });

  // VideoStudio & AudioStudio
  check("VideoAudioStudios", "Strict active-model filtering & generation configs in Video & Audio studios", () => {
    const vid = readModuleBundle("src/components/VideoStudioView.tsx", "src/components/video");
    const aud = readModuleBundle("src/components/AudioStudioView.tsx", "src/components/audio");
    assert(vid.includes("showVideoConfig"), "VideoStudioView missing showVideoConfig");
    assert(vid.includes('p.enabled && p.category === "video"'), "VideoStudioView must filter enabled video providers");
    assert(aud.includes("showAudioConfig"), "AudioStudioView missing showAudioConfig");
    assert(aud.includes("p.enabled &&"), "AudioStudioView must filter enabled providers");
    const amb = read("src/components/ActiveModelBanner.tsx");
    assert(amb.includes("if (active.length > 0)") && amb.includes("return null"), "ActiveModelBanner should hide when models are active");
    assert(amb.includes("Manage Models"), "ActiveModelBanner must show Manage Models when none active");
  });

  // BookPublishers
  check("BookPublishers", "Dual-mode Story Book & Comic Book with chapter grouping & image placement", () => {
    const bp = readModuleBundle("src/components/BookPublishers.tsx", "src/components/books");
    for (const token of [
      "STORYBOOK_PAGE_SYSTEM_GUIDELINE",
      "COMIC_PANEL_SYSTEM_GUIDELINE",
      "storybook",
      "comic",
      "handleUploadImageFile",
      "handleUploadAudioFile",
      "handleBuildChapterBookFromScenes",
      "handleBuildChapterComicsFromScenes",
      "imagePlacement",
      "comicChapterFilter",
      "LANGUAGE LOCK:",
    ]) {
      assert(bp.includes(token), `BookPublishers bundle missing "${token}"`);
    }
    assert(!exists("src/components/CartoonStudioView.tsx"), "Old CartoonStudioView.tsx should be removed");
    assert(read("src/utils/i18n.ts").includes('navCartoon: "Book Publishers"'), "navCartoon label should be Book Publishers");
    const st = read("src/types/studio.ts");
    assert(st.includes("chapterNumber?: number") && st.includes('imagePlacement?: "start" | "middle" | "end"'), "studio.ts missing chapter metadata fields");
  });

  // ProjectWorkspaceView
  check("ProjectWorkspace", "VS Code workbench: MD split preview, compare pane, Quick Open, clean status bar", () => {
    const pw = readModuleBundle("src/components/ProjectWorkspaceView.tsx", "src/components/workspace");
    for (const token of [
      "renderMarkdownToHtml",
      "mdViewMode",
      "onContextMenu",
      "deleteDiskPath",
      "handleResetProjectStructure",
      "splitCompareEnabled",
      "compareTabPath",
      "saveTabByPath",
      "updateTabContentByPath",
      "Columns2",
      "startDragResize",
      "leftSidebarWidth",
      "rightPanelOpen",
      "splitPercent",
      "moveTabToGroup",
      "VsCodeQuickOpenModal",
      "explorerOpen",
    ]) {
      assert(pw.includes(token), `ProjectWorkspace bundle missing "${token}"`);
    }
    assert(exists("src/components/VsCodeQuickOpenModal.tsx"), "Missing VsCodeQuickOpenModal.tsx");
    assert(!pw.includes("Classic VS Code Bottom Status Bar"), "Duplicate old blue status bar must stay removed");
  });

  // StoryStudioView
  check("StoryStudio", "Multi-shot generator, storyboard deduplication & scene breakdown command", () => {
    const ss = readModuleBundle("src/components/StoryStudioView.tsx", "src/components/story");
    const sb = read("src/utils/storyboard.ts");
    assert(ss.includes("handleGenerateAllShotsToScenes") && ss.includes("shotTemplates"), "StoryStudio missing multi-shot All generator");
    assert(ss.includes("[SCENE BREAKDOWN COMMAND]"), "StoryStudio missing structured scene breakdown command");
    assert(sb.includes("cleanHeading"), "storyboard.ts missing duplicate heading guard");
  });

  // VideoEditorView
  check("VideoEditor", "Modular NLE editor includes timeline, preview monitor, inspector & final studio tab", () => {
    const ed = readModuleBundle("src/components/VideoEditorView.tsx", "src/components/editor");
    for (const token of ["EditorHeaderBar", "EditorTimeline", "EditorPreviewMonitor", "EditorInspectorPane", "EditorFinalStudioTab"]) {
      assert(ed.includes(token), `VideoEditor bundle missing "${token}"`);
    }
  });

  // ProductionBible & AudienceFlow
  check("ProductionBible", "Characters/Environments/Props/Plot Flow & restore backup wired into AudienceFlow", () => {
    const pb = readModuleBundle("src/components/ProductionBiblePanel.tsx", "src/components/bible");
    for (const token of ["characterCards", "environmentCards", "propCards", "plotBeats", "addMiddleBeat", "handleRestoreBackup"]) {
      assert(pb.includes(token), `ProductionBible bundle missing "${token}"`);
    }
    const ds = read("src/utils/diskSync.ts");
    for (const f of ["01_concept/characters_bible.json", "01_concept/environments.json", "01_concept/hero_props.json", "01_concept/plot_flow.json"]) {
      assert(ds.includes(f), `diskSync.ts missing ${f}`);
    }
    const af = readModuleBundle("src/components/AudienceFlowView.tsx", "src/components/audience");
    assert(af.includes("<ProductionBiblePanel"), "AudienceFlowView missing ProductionBiblePanel");
    for (const token of ["CHUNK_SIZE = 3", "extractSceneObjectsFromText", "continuityNote", "customSceneCount", "max={3600}", "Run AI Chunks"]) {
      assert(af.includes(token), `AudienceFlow bundle missing "${token}"`);
    }
  });

  // Providers, ApiHub, CustomApiModal
  check("Providers", "Valid schema, free presets & active-only ApiHub defaults", () => {
    const st = read("src/utils/storage.ts");
    assert(!st.includes('"per_image"') && !st.includes('"per_5s_clip"'), "Invalid billingModel in storage.ts");
    assert(!st.includes('"LocalAI (All-in-One)"'), "Invalid providerGroup in storage.ts");
    for (const id of ["cloudflare_workers_ai_image", "nvidia_nim_image", "pollinations_image", "modelslab_video", "mlx_audio_mac"]) {
      assert(st.includes(`id: "${id}"`), `storage.ts missing preset ${id}`);
    }
    const cm = readModuleBundle("src/components/CustomApiModal.tsx", "src/components/api");
    assert(!cm.includes("authType:"), "Invalid authType key in CustomApiModal (use authHeaderType)");
    for (const pid of ["preset_cloudflare_workers_ai", "preset_nvidia_nim_image", "preset_modelslab_video", "preset_mlx_audio_mac"]) {
      assert(cm.includes(`id: "${pid}"`), `CustomApiModal bundle missing quick preset ${pid}`);
    }
    assert(read("src/components/ApiHubView.tsx").includes("showAllPresets"), "ApiHubView.tsx missing showAllPresets toggle");
  });

  // Settings, VersionHistory, LLM, Save & Undo/Redo
  check("SettingsAndHistory", "SettingsView, VersionHistoryPanel, LLM repair, Ctrl+S Save & Undo/Redo wired", () => {
    const sv = read("src/components/SettingsView.tsx");
    for (const token of ["autoSaveEnabled", "autoSaveDelayMs", "handleClearCache", "onCheckUpdates", "<VersionHistoryPanel"]) {
      assert(sv.includes(token), `SettingsView.tsx missing "${token}"`);
    }
    const vh = read("src/utils/versionHistory.ts");
    for (const token of ["08_scripts/history", "createVersionSnapshot", "loadVersionSnapshot", "listVersionHistory", "deleteVersionSnapshot"]) {
      assert(vh.includes(token), `versionHistory.ts missing ${token}`);
    }
    const llm = read("src/utils/llm.ts");
    for (const token of ["extractJsonObject", "600_000", "max_tokens: maxTokens", "AbortController", "sanitizeJsonCandidate", "autoCloseBrackets", "extractSceneObjectsFromText"]) {
      assert(llm.includes(token), `llm.ts missing ${token}`);
    }
    assert(read("src/components/Header.tsx").includes("onManualSave"), "Header missing global Save button");
    const appBundle = read("src/App.tsx") + "\n" + read("src/hooks/useGlobalHistory.ts");
    assert(appBundle.includes("manualSaveRef") && appBundle.includes("handleRestoreVersionSnapshot"), "App/useGlobalHistory missing Save/Restore wiring");
  });
}
