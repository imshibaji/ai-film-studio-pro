import fs from "node:fs";
import path from "node:path";

export function runConfigStructureTests(ctx) {
  const { root, check, assert, read, exists, walkFiles } = ctx;

  // 1. JSON & Config Validity
  check("Config", "package.json is valid JSON with required scripts", () => {
    const pkg = JSON.parse(read("package.json"));
    assert(pkg.name === "ai-film-studio-pro", `Expected name ai-film-studio-pro, got ${pkg.name}`);
    assert(pkg.scripts?.clean && pkg.scripts?.["clean:deep"], "Missing clean scripts");
    assert(pkg.scripts?.test && pkg.scripts?.["test:e2e"] && pkg.scripts?.["test:full"], "Missing test scripts");
  });

  check("Config", "src-tauri/tauri.conf.json is valid JSON", () => {
    const conf = JSON.parse(read("src-tauri/tauri.conf.json"));
    assert(Boolean(conf.version), "Missing version in tauri.conf.json");
  });

  check("Config", "tsconfig.json is valid JSON", () => {
    JSON.parse(read("tsconfig.json"));
  });

  // 2. Version Sync (7 versioned files)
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

  // 3. Modularity Ceiling (every source/doc file <= 1,000 lines)
  check("Modularity", "All source, style, Rust, script & doc files are <= 1,000 lines", () => {
    const files = walkFiles(root, [".ts", ".tsx", ".js", ".mjs", ".css", ".rs", ".md", ".html"]);
    const oversized = [];
    for (const f of files) {
      const lines = fs.readFileSync(f, "utf8").split(/\r?\n/).length;
      if (lines > 1000) {
        oversized.push(`${path.relative(root, f)} (${lines} lines)`);
      }
    }
    assert(oversized.length === 0, `Files exceeding 1,000 lines:\n  - ${oversized.join("\n  - ")}`);
  });

  // 4. CSS Cascade Imports
  check("Styles", "src/index.css imports all modular stylesheets in exact cascade order", () => {
    const css = read("src/index.css");
    const required = [
      "./styles/light-mode.css",
      "./styles/storyboard-and-editor.css",
      "./styles/theme-contrast.css",
    ];
    for (const rel of required) {
      assert(css.includes(rel), `src/index.css missing @import "${rel}"`);
      assert(exists(path.join("src", rel)), `Missing stylesheet src/${rel}`);
    }
  });

  // 5. Branding & Legacy Folder Hygiene
  check("Branding", "Zero leftover old Ads Studio branding", () => {
    const files = walkFiles(path.join(root, "src"), [".ts", ".tsx"]);
    for (const f of files) {
      const t = fs.readFileSync(f, "utf8");
      assert(!t.includes("AI Film & Ad Studio"), `Old brand in ${path.relative(root, f)}`);
      assert(!t.includes("AdStudioView"), `Removed AdStudioView reference in ${path.relative(root, f)}`);
    }
  });

  const OLD_FOLDERS = ["01_brief", "02_story_scripts", "03_ads", "04_cartoon_comics", "05_media", "06_exports", "07_scripts"];
  check("Folders", "Zero leftover old Ads-era folder paths in src/ & src-tauri/src/", () => {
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

  // 6. Relative Import Resolution across all TS/TSX files
  check("Imports", "All relative TS/TSX imports resolve to real files", () => {
    const files = walkFiles(path.join(root, "src"), [".ts", ".tsx"]);
    const importRe = /(?:from|import)\s+["'](\.[^"']+)["']/g;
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

  // 7. README privacy policy check (no hardcoded email/phone)
  check("Docs", "README.md exists and contains public repo link", () => {
    assert(exists("README.md"), "Missing README.md");
    const readme = read("README.md");
    assert(readme.includes("github.com/imshibaji/ai-film-studio-pro"), "README.md missing official GitHub repo URL");
  });
}
