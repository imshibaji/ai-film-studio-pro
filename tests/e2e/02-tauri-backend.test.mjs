export function runTauriBackendTests(ctx) {
  const { check, assert, read, exists, readModuleBundle } = ctx;

  check("TauriModules", "Modular Rust backend files exist and are declared in main.rs", () => {
    const mainRs = read("src-tauri/src/main.rs");
    for (const mod of ["ffmpeg_ops", "project_fs", "pty_ops"]) {
      assert(mainRs.includes(`mod ${mod};`), `main.rs missing "mod ${mod};"`);
      assert(exists(`src-tauri/src/${mod}.rs`), `Missing src-tauri/src/${mod}.rs`);
    }
  });

  check("TauriBridge", "Every invoke() command in src/utils/tauri.ts is registered in main.rs and defined as pub fn", () => {
    const tauriTs = read("src/utils/tauri.ts");
    const mainRs = read("src-tauri/src/main.rs");
    const rustAll = readModuleBundle("src-tauri/src/main.rs", "src-tauri/src");
    const handlerMatch = mainRs.match(/generate_handler!\[([\s\S]*?)\]/);
    assert(handlerMatch, "Could not find generate_handler![] in main.rs");

    const rawEntries = handlerMatch[1]
      .split(",")
      .map((s) => s.replace(/\/\/.*$/gm, "").trim())
      .filter(Boolean);

    const registeredBare = new Set(rawEntries.map((e) => e.split("::").pop()));
    const invokeMatches = [...tauriTs.matchAll(/invoke(?:<[^>]+>)?\(\s*"([^"]+)"/g)].map((m) => m[1]);
    assert(invokeMatches.length > 0, "No invoke() calls found in src/utils/tauri.ts");

    for (const cmd of invokeMatches) {
      assert(
        registeredBare.has(cmd),
        `Command "${cmd}" invoked in tauri.ts but NOT registered in main.rs generate_handler![]`
      );
      const pubDefRe = new RegExp(`pub\\s+(?:async\\s+)?fn\\s+${cmd}\\b`);
      assert(
        pubDefRe.test(rustAll),
        `Command "${cmd}" registered in main.rs but not declared as pub fn / pub async fn in src-tauri/src/*.rs`
      );
    }
  });

  check("Folders", "Rust, ProjectWorkspaceView & ProjectManagerModal share pure folder layout", () => {
    const required = [
      "01_concept",
      "02_story_storyboard",
      "03_images/characters",
      "04_audio/voiceover",
      "05_video_clips/raw_clips",
      "06_storybook_flipbook/storybook_pdf",
      "07_exports/subtitles",
      "08_scripts",
    ];
    const sources = [
      ["src-tauri/src/", readModuleBundle("src-tauri/src/main.rs", "src-tauri/src")],
      ["ProjectWorkspaceView", readModuleBundle("src/components/ProjectWorkspaceView.tsx", "src/components/workspace")],
      ["ProjectManagerModal", read("src/components/ProjectManagerModal.tsx")],
    ];
    for (const [label, content] of sources) {
      for (const dir of required) {
        assert(content.includes(dir), `${label} missing required folder "${dir}"`);
      }
    }
  });

  check("ProvidersPersist", "Custom APIs & API keys persist globally across upgrades (~/.ai-film-studio-pro/api_providers.json)", () => {
    const st = read("src/utils/storage.ts");
    assert(st.includes("preservedCustom"), "mergeProvidersWithDefaults must preserve custom providers");
    assert(st.includes("mergeProviderLists"), "Missing mergeProviderLists helper in storage.ts");
    const rustAll = readModuleBundle("src-tauri/src/main.rs", "src-tauri/src");
    assert(
      rustAll.includes("save_global_api_providers") && rustAll.includes("load_global_api_providers"),
      "Missing global API persistence commands in src-tauri/src/"
    );
    const ds = read("src/utils/diskSync.ts");
    assert(ds.includes("08_scripts/api_config.json"), "diskSync.ts should write 08_scripts/api_config.json");
    const app = read("src/App.tsx");
    assert(
      app.includes("loadGlobalApiProviders") && app.includes("saveGlobalApiProviders"),
      "App.tsx not wired to global API persistence"
    );
  });

  check("RustFfmpegHelper", "ffmpeg_ops.rs imports expand_tilde from pty_ops", () => {
    const ff = read("src-tauri/src/ffmpeg_ops.rs");
    assert(ff.includes("use crate::pty_ops::expand_tilde"), "ffmpeg_ops.rs must import expand_tilde from pty_ops");
  });
}
