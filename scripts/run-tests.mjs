import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const root = process.cwd();
const withBuild = process.argv.includes("--with-build");

let passed = 0;
let failed = 0;
const failures = [];

function check(suite, name, fn) {
  try {
    const res = fn();
    if (res === false) throw new Error("Assertion returned false");
    passed++;
    console.log(`  \x1b[32mPASS\x1b[0m  [${suite}] ${name}`);
  } catch (err) {
    failed++;
    const msg = err instanceof Error ? err.message : String(err);
    failures.push(`[${suite}] ${name}: ${msg}`);
    console.log(`  \x1b[31mFAIL\x1b[0m  [${suite}] ${name}\n        -> ${msg}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function exists(rel) {
  return fs.existsSync(path.join(root, rel));
}

function walkFiles(dir, exts) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (["node_modules", "target", ".git", "dist"].includes(entry.name)) continue;
      out.push(...walkFiles(full, exts));
    } else if (!exts || exts.some((e) => entry.name.endsWith(e))) {
      out.push(full);
    }
  }
  return out;
}

console.log("\n=== AI Film Studio Pro — End-to-End Test Suite ===\n");

// 1. JSON & Config Validity
check("Config", "package.json is valid JSON", () => {
  const pkg = JSON.parse(read("package.json"));
  assert(pkg.name === "ai-film-studio-pro", `Expected name ai-film-studio-pro, got ${pkg.name}`);
  assert(pkg.scripts?.clean && pkg.scripts?.["clean:deep"], "Missing clean scripts");
  assert(pkg.scripts?.test && pkg.scripts?.["test:e2e"], "Missing test scripts");
});
check("Config", "src-tauri/tauri.conf.json is valid JSON", () => {
  const conf = JSON.parse(read("src-tauri/tauri.conf.json"));
  assert(Boolean(conf.version), "Missing version in tauri.conf.json");
});
check("Config", "tsconfig.json is valid JSON", () => {
  JSON.parse(read("tsconfig.json"));
});

// 2. Version Sync & Branding
check("Version", "All 7 versioned files share the exact same version", () => {
  const pkgVer = JSON.parse(read("package.json")).version;
  const checks = [
    ["src-tauri/tauri.conf.json", JSON.parse(read("src-tauri/tauri.conf.json")).version],
    ["src-tauri/Cargo.toml", (read("src-tauri/Cargo.toml").match(/^version\s*=\s*"([^"]+)"/m) || [])[1]],
    ["src/types/studio.ts", (read("src/types/studio.ts").match(/APP_VERSION\s*=\s*"([^"]+)"/) || [])[1]],
    ["index.html", read("index.html").includes(pkgVer) ? pkgVer : "MISMATCH"],
    ["src/App.tsx", read("src/App.tsx").includes(pkgVer) ? pkgVer : "MISMATCH"],
    ["DEVELOPER_GUIDE.md", read("DEVELOPER_GUIDE.md").includes(pkgVer) ? pkgVer : "MISMATCH"],
  ];
  for (const [file, ver] of checks) {
    assert(ver === pkgVer, `${file} version (${ver}) != package.json (${pkgVer})`);
  }
});
check("Branding", "Zero leftover old Ads Studio branding", () => {
  const files = walkFiles(path.join(root, "src"), [".ts", ".tsx"]);
  for (const f of files) {
    const t = fs.readFileSync(f, "utf8");
    assert(!t.includes("AI Film & Ad Studio"), `Old brand in ${f}`);
    assert(!t.includes("AdStudioView"), `Removed AdStudioView reference in ${f}`);
  }
});

// 3. Project Folder Structure
const OLD_FOLDERS = ["01_brief", "02_story_scripts", "03_ads", "04_cartoon_comics", "05_media", "06_exports", "07_scripts"];
check("Folders", "Zero leftover old Ads-era folder paths in src/ & src-tauri/", () => {
  const files = [
    ...walkFiles(path.join(root, "src"), [".ts", ".tsx"]),
    ...walkFiles(path.join(root, "src-tauri/src"), [".rs"]),
  ];
  for (const f of files) {
    const t = fs.readFileSync(f, "utf8");
    for (const old of OLD_FOLDERS) {
      assert(!t.includes(old), `Old folder "${old}" still referenced in ${path.relative(root, f)}`);
    }
  }
});
check("Folders", "Rust, ProjectWorkspaceView & ProjectManagerModal share pure folder layout", () => {
  const required = ["01_concept", "02_story_storyboard", "03_images/characters", "04_audio/voiceover", "05_video_clips/raw_clips", "06_storybook_flipbook/storybook_pdf", "07_exports/subtitles", "08_scripts"];
  for (const file of ["src-tauri/src/main.rs", "src/components/ProjectWorkspaceView.tsx", "src/components/ProjectManagerModal.tsx"]) {
    const t = read(file);
    for (const dir of required) {
      assert(t.includes(dir), `${file} missing required folder "${dir}"`);
    }
  }
});

// 4. Rust Tauri Command <-> TS Bridge Relations
check("TauriBridge", "Every invoke() command in src/utils/tauri.ts exists & is registered in main.rs", () => {
  const tauriTs = read("src/utils/tauri.ts");
  const mainRs = read("src-tauri/src/main.rs");
  const handlerMatch = mainRs.match(/generate_handler!\[([\s\S]*?)\]/);
  assert(handlerMatch, "Could not find generate_handler![] in main.rs");
  const registered = new Set(
    handlerMatch[1]
      .split(",")
      .map((s) => s.replace(/\/\/.*$/gm, "").trim())
      .filter(Boolean)
  );
  const invokeMatches = [...tauriTs.matchAll(/invoke(?:<[^>]+>)?\(\s*"([^"]+)"/g)].map((m) => m[1]);
  assert(invokeMatches.length > 0, "No invoke() calls found in tauri.ts");
  for (const cmd of invokeMatches) {
    assert(registered.has(cmd), `Command "${cmd}" invoked in tauri.ts but NOT registered in main.rs`);
  }
});

// 5. Local Import Resolution
check("Imports", "All relative TS/TSX imports resolve to real files", () => {
  const files = walkFiles(path.join(root, "src"), [".ts", ".tsx"]);
  const importRe = /from\s+["'](\.[^"']+)["']/g;
  for (const f of files) {
    const t = fs.readFileSync(f, "utf8");
    let m;
    while ((m = importRe.exec(t)) !== null) {
      const targetBase = path.resolve(path.dirname(f), m[1]);
      const candidates = [
        targetBase,
        `${targetBase}.ts`,
        `${targetBase}.tsx`,
        path.join(targetBase, "index.ts"),
        path.join(targetBase, "index.tsx"),
      ];
      assert(
        candidates.some((c) => fs.existsSync(c)),
        `Broken import "${m[1]}" in ${path.relative(root, f)}`
      );
    }
  }
});

// 6. Sidebar <-> App Tab <-> i18n Relation
check("Navigation", "All StudioTab routes exist in App.tsx, Sidebar.tsx & i18n.ts", () => {
  const app = read("src/App.tsx");
  const sidebar = read("src/components/Sidebar.tsx");
  const i18n = read("src/utils/i18n.ts");
  const expectedTabs = ["projects", "audience", "story", "ad", "audio", "video", "cartoon", "editor", "api", "cost", "settings"];
  for (const tab of expectedTabs) {
    assert(app.includes(`activeTab === "${tab}"`), `App.tsx missing route for tab "${tab}"`);
    assert(sidebar.includes(`id: "${tab}"`), `Sidebar.tsx missing nav item "${tab}"`);
  }
  assert(i18n.includes('navProjects: "Project"'), 'English navProjects should be "Project"');
  assert(i18n.includes('navSettings: "Settings"'), "Missing navSettings in i18n.ts");
});

// 7. Hard-Disk Auto-Sync & Persistence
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
  for (const consumer of [
    "src/App.tsx",
    "src/components/AudioStudioView.tsx",
    "src/components/VideoStudioView.tsx",
    "src/components/SrtSubtitlePanel.tsx",
    "src/components/BookPublishers.tsx",
  ]) {
    assert(read(consumer).includes("diskSync"), `${consumer} not wired to diskSync`);
  }
});

// 8. Core UI & Module Feature Checks
check("ImageGenStudio", "Supports Custom API, Load Models, live POST /images/generations & 5 design modes", () => {
  const img = read("src/components/ImageGenStudio.tsx");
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
  ]) {
    assert(img.includes(token), `ImageGenStudio.tsx missing "${token}"`);
  }
});
check("ProjectWorkspace", "Supports MD split preview, right-click delete & reset structure", () => {
  const pw = read("src/components/ProjectWorkspaceView.tsx");
  for (const token of ["renderMarkdownToHtml", "mdViewMode", "onContextMenu", "deleteDiskPath", "handleResetProjectStructure"]) {
    assert(pw.includes(token), `ProjectWorkspaceView.tsx missing "${token}"`);
  }
});
check("StoryStudio", "All button auto-generates multiple shots per scene & storyboard deduplicates headings", () => {
  const ss = read("src/components/StoryStudioView.tsx");
  const sb = read("src/utils/storyboard.ts");
  assert(ss.includes("handleGenerateAllShotsToScenes") && ss.includes("shotTemplates"), "StoryStudio missing multi-shot All generator");
  assert(sb.includes("cleanHeading"), "storyboard.ts missing duplicate heading guard");
});
check("ApiHub", "Defaults to Active Only with Add Preset toggle", () => {
  const ah = read("src/components/ApiHubView.tsx");
  assert(ah.includes("showAllPresets"), "ApiHubView.tsx missing showAllPresets toggle");
});
check("Settings", "SettingsView exposes Auto-Save, delay, cache clear & update check", () => {
  const sv = read("src/components/SettingsView.tsx");
  for (const token of ["autoSaveEnabled", "autoSaveDelayMs", "handleClearCache", "onCheckUpdates"]) {
    assert(sv.includes(token), `SettingsView.tsx missing "${token}"`);
  }
});

// 9. Provider Schema Validation
check("Providers", "storage.ts & CustomApiModal.tsx use valid BillingModel & AuthHeaderType literals", () => {
  const st = read("src/utils/storage.ts");
  assert(!st.includes('"per_image"') && !st.includes('"per_5s_clip"'), "Invalid billingModel in storage.ts");
  assert(!st.includes('"LocalAI (All-in-One)"'), "Invalid providerGroup in storage.ts");
  const cm = read("src/components/CustomApiModal.tsx");
  assert(!cm.includes("authType:"), "Invalid authType key in CustomApiModal.tsx (use authHeaderType)");
});

check("ProvidersPersist", "Custom APIs & API keys persist globally across upgrades (~/.ai-film-studio-pro/api_providers.json)", () => {
  const st = read("src/utils/storage.ts");
  assert(st.includes("preservedCustom"), "mergeProvidersWithDefaults must preserve custom providers");
  assert(st.includes("mergeProviderLists"), "Missing mergeProviderLists helper in storage.ts");
  const rs = read("src-tauri/src/main.rs");
  assert(rs.includes("save_global_api_providers") && rs.includes("load_global_api_providers"), "Missing global API persistence commands in main.rs");
  const ds = read("src/utils/diskSync.ts");
  assert(ds.includes("08_scripts/api_config.json"), "diskSync.ts should write 08_scripts/api_config.json");
  const app = read("src/App.tsx");
  assert(app.includes("loadGlobalApiProviders") && app.includes("saveGlobalApiProviders"), "App.tsx not wired to global API persistence");
});

check("PromptGuidelines", "Small-LLM guidelines & generation configs wired into Image, Video & Audio studios", () => {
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
  ]) {
    assert(pg.includes(token), `promptGuidelines.ts missing ${token}`);
  }
  assert(read("src/components/ImageGenStudio.tsx").includes("showImageConfig"), "ImageGenStudio missing Image Generation Config");
  assert(read("src/components/ImageGenStudio.tsx").includes("autoTranslateToEn"), "ImageGenStudio missing autoTranslateToEn");
  assert(read("src/components/VideoStudioView.tsx").includes("showVideoConfig"), "VideoStudioView missing Video Generation Config");
  assert(read("src/components/AudioStudioView.tsx").includes("showAudioConfig"), "AudioStudioView missing Audio Generation Config");
  const amb = read("src/components/ActiveModelBanner.tsx");
  assert(amb.includes("if (active.length > 0)") && amb.includes("return null"), "ActiveModelBanner should hide when models are active");
});

check("BookPublishers", "Dual-mode Story Book (paragraph prose) & Comic Book (panels/bubbles) wired cleanly", () => {
  const bp = read("src/components/BookPublishers.tsx");
  for (const token of ["STORYBOOK_PAGE_SYSTEM_GUIDELINE", "COMIC_PANEL_SYSTEM_GUIDELINE", "storybook", "comic", "handleConvertAllScenesToStoryBook"]) {
    assert(bp.includes(token), `BookPublishers.tsx missing ${token}`);
  }
  assert(!exists("src/components/CartoonStudioView.tsx"), "Old CartoonStudioView.tsx should be removed");
  assert(bp.includes("handleUploadImageFile") && bp.includes("handleUploadAudioFile"), "BookPublishers should support external image/audio attach");
  assert(read("src/utils/i18n.ts").includes('navCartoon: "Book Publishers"'), "navCartoon label should be Book Publishers");
});

check("FreePresets", "1-click free/low-cost Image, Video & Audio presets exist with valid schema", () => {
  const st = read("src/utils/storage.ts");
  const cm = read("src/components/CustomApiModal.tsx");
  for (const id of ["cloudflare_workers_ai_image", "nvidia_nim_image", "pollinations_image", "modelslab_video", "mlx_audio_mac"]) {
    assert(st.includes(`id: "${id}"`), `storage.ts missing preset ${id}`);
  }
  for (const pid of ["preset_cloudflare_workers_ai", "preset_nvidia_nim_image", "preset_modelslab_video", "preset_mlx_audio_mac"]) {
    assert(cm.includes(`id: "${pid}"`), `CustomApiModal.tsx missing quick preset ${pid}`);
  }
});

check("StrictActiveModels", "All generation studios strictly suggest only enabled/active models", () => {
  assert(read("src/components/ImageGenStudio.tsx").includes("p.enabled &&"), "ImageGenStudio must filter enabled providers");
  assert(read("src/components/AudioStudioView.tsx").includes("p.enabled &&"), "AudioStudioView must filter enabled providers");
  assert(read("src/components/VideoStudioView.tsx").includes('p.enabled && p.category === "video"'), "VideoStudioView must filter enabled providers");
  assert(read("src/components/ActiveModelBanner.tsx").includes("Manage Models"), "ActiveModelBanner must show Manage Models when none active");
});

check("ProductionBible", "Characters/Environments/Props/Dynamic Plot Flow save to 01_concept/*.json & wire into Story Studio", () => {
  const pb = read("src/components/ProductionBiblePanel.tsx");
  for (const token of ["characterCards", "environmentCards", "propCards", "plotBeats", "addMiddleBeat"]) {
    assert(pb.includes(token), `ProductionBiblePanel.tsx missing ${token}`);
  }
  const ds = read("src/utils/diskSync.ts");
  for (const f of ["01_concept/characters_bible.json", "01_concept/environments.json", "01_concept/hero_props.json", "01_concept/plot_flow.json"]) {
    assert(ds.includes(f), `diskSync.ts missing ${f}`);
  }
  assert(read("src/components/AudienceFlowView.tsx").includes("<ProductionBiblePanel"), "AudienceFlowView missing ProductionBiblePanel");
  assert(read("src/components/StoryStudioView.tsx").includes("[SCENE BREAKDOWN COMMAND]"), "StoryStudioView missing structured scene breakdown command");
});

check("LanguageAndBibleSync", "Production Bible & Language Lock synced into ImageGenStudio, BookPublishers & SRT", () => {
  const pg = read("src/utils/promptGuidelines.ts");
  assert(pg.includes("buildProductionBibleContext") && pg.includes("getStoryLanguageName"), "promptGuidelines missing bible/language helpers");
  assert(read("src/components/ImageGenStudio.tsx").includes("buildProductionBibleContext"), "ImageGenStudio missing Production Bible context");
  assert(read("src/components/BookPublishers.tsx").includes("LANGUAGE LOCK:"), "BookPublishers missing explicit LANGUAGE LOCK");
  assert(pg.includes("EXACT ORIGINAL SPOKEN LANGUAGE"), "SRT guideline must preserve spoken language");
  assert(read("src/components/ProductionBiblePanel.tsx").includes("handleRestoreBackup"), "ProductionBiblePanel missing Restore My Story backup button");
});

check("VersionHistory", "Lightweight JSON snapshot history wired to 08_scripts/history/ with auto-prune & safe restore", () => {
  const vh = read("src/utils/versionHistory.ts");
  for (const token of ["08_scripts/history", "createVersionSnapshot", "loadVersionSnapshot", "listVersionHistory", "deleteVersionSnapshot"]) {
    assert(vh.includes(token), `versionHistory.ts missing ${token}`);
  }
  const vp = read("src/components/VersionHistoryPanel.tsx");
  for (const token of ["VersionHistoryPanel", "handleSave", "handleRestore", "RETENTION_OPTIONS"]) {
    assert(vp.includes(token), `VersionHistoryPanel.tsx missing ${token}`);
  }
  assert(read("src/components/SettingsView.tsx").includes("<VersionHistoryPanel"), "SettingsView missing VersionHistoryPanel");
  assert(read("src/App.tsx").includes("handleRestoreVersionSnapshot"), "App.tsx missing handleRestoreVersionSnapshot");
});

check("LlmLongTimeoutAndJson", "LM Studio / local LLM supports generous timeout, max_tokens & resilient JSON parsing", () => {
  const llm = read("src/utils/llm.ts");
  for (const token of ["extractJsonObject", "600_000", "max_tokens: maxTokens", "AbortController"]) {
    assert(llm.includes(token), `llm.ts missing ${token}`);
  }
  const af = read("src/components/AudienceFlowView.tsx");
  assert(af.includes("extractJsonObject") && af.includes("600_000"), "AudienceFlowView must use extractJsonObject & generous timeout");
});

check("GlobalSaveShortcut", "Header Save button & global Ctrl+S / Cmd+S shortcut wired across all screens", () => {
  assert(read("src/components/Header.tsx").includes("onManualSave"), "Header missing global Save button");
  const app = read("src/App.tsx");
  assert(app.includes("manualSaveRef") && app.includes('e.key.toLowerCase() === "s"'), "App.tsx missing Ctrl+S/Cmd+S listener");
});

check("SplitCompareFiles", "ProjectWorkspaceView supports side-by-side multi-file Compare & Edit pane", () => {
  const pw = read("src/components/ProjectWorkspaceView.tsx");
  for (const token of ["splitCompareEnabled", "compareTabPath", "saveTabByPath", "updateTabContentByPath", "Columns2"]) {
    assert(pw.includes(token), `ProjectWorkspaceView missing ${token}`);
  }
});

check("ChunkedScenePlanner", "LLM JSON parser repairs missing commas/brackets & AudienceFlowView generates scenes in chunks", () => {
  const llm = read("src/utils/llm.ts");
  for (const token of ["sanitizeJsonCandidate", "autoCloseBrackets", "extractSceneObjectsFromText"]) {
    assert(llm.includes(token), `llm.ts missing ${token}`);
  }
  const af = read("src/components/AudienceFlowView.tsx");
  for (const token of ["CHUNK_SIZE = 3", "extractSceneObjectsFromText", "continuityNote"]) {
    assert(af.includes(token), `AudienceFlowView missing ${token}`);
  }
});

check("VsCodeWorkbench", "ProjectWorkspaceView supports resizable 3-pane VS Code workbench, drag-drop split groups, Right Inspector & Ctrl+P Quick Open", () => {
  const pw = read("src/components/ProjectWorkspaceView.tsx");
  for (const token of ["startDragResize", "leftSidebarWidth", "rightPanelOpen", "splitPercent", "moveTabToGroup", "VsCodeQuickOpenModal"]) {
    assert(pw.includes(token), `ProjectWorkspaceView missing ${token}`);
  }
  assert(exists("src/components/VsCodeQuickOpenModal.tsx"), "Missing VsCodeQuickOpenModal.tsx");
});

check("FlexibleSceneCountAndDuration", "Scene Division Plan supports custom numeric scene count (1–60), long durations (up to 60m) & auto chunk preview", () => {
  const af = read("src/components/AudienceFlowView.tsx");
  for (const token of ["customSceneCount", "max={3600}", "Math.ceil(sc / 3)", "Run AI Chunks", "Math.min(60"]) {
    assert(af.includes(token), `AudienceFlowView missing ${token}`);
  }
  assert(!af.includes("[1, 2, 3, 4, 5].map"), "Old fixed 1..5 scene buttons should be replaced with free numeric input");
});

check("ChapterWiseBookPublishers", "Story Book & Comic Book support chapter-wise grouping, optional image placement (start/middle/end) & chapter filtering", () => {
  const bp = read("src/components/BookPublishers.tsx");
  for (const token of ["handleBuildChapterBookFromScenes", "handleBuildChapterComicsFromScenes", "imagePlacement", "comicChapterFilter"]) {
    assert(bp.includes(token), `BookPublishers.tsx missing ${token}`);
  }
  const st = read("src/types/studio.ts");
  assert(st.includes("chapterNumber?: number") && st.includes('imagePlacement?: "start" | "middle" | "end"'), "studio.ts missing chapter metadata fields");
});

check("VsCodeCleanLayout", "ProjectWorkspaceView has Activity Bar, single slim h-6 Status Bar & Right Inspector inside main flex row", () => {
  const pw = read("src/components/ProjectWorkspaceView.tsx");
  assert(!pw.includes("Classic VS Code Bottom Status Bar"), "Duplicate old blue status bar must stay removed");
  assert(pw.includes("Authentic VS Code Activity Bar") && pw.includes("flex h-6 shrink-0"), "Missing Activity Bar or slim h-6 Status Bar");
  assert(pw.includes("explorerOpen"), "Missing collapsible Explorer toggle");
});

// 10. Optional Live TypeScript Check
if (withBuild) {
  check("TypeScript", "tsc --noEmit passes with zero errors", () => {
    execSync("npx tsc --noEmit", { stdio: "inherit", cwd: root });
  });
}

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
if (failed > 0) {
  console.error("Failures:\n" + failures.map((f) => `  - ${f}`).join("\n"));
  process.exit(1);
}
