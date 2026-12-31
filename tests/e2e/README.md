# AI Film Studio Pro — End-to-End Test Suite

A modular, zero-dependency end-to-end test suite bundled inside the project so you can verify **every module, backend bridge, prompt pipeline, and build target** with one click.

## One-Click Run

- **macOS / Linux:** Double-click or run `./scripts/test-all.sh`
- **Windows:** Double-click or run `scripts\test-all.bat`
- **Terminal / npm:**
  - `npm test` or `npm run test:e2e` — Runs all static & integration checks (fast, ~1s)
  - `npm run test:full` — Runs all checks + `tsc --noEmit` + `vite build`
  - `npm run test:rust` — Runs all checks + `tsc` + `vite build` + `cargo check`
  - `node scripts/run-tests.mjs --json` — Also writes `test-results/e2e-report.json`

## Test Suites

| File | Coverage |
|---|---|
| `01-config-structure.test.mjs` | JSON validity, 7-file version sync, **<= 1,000 lines/file** modularity ceiling, CSS `@import` cascade, legacy branding/folder hygiene, relative TS/TSX import resolution |
| `02-tauri-backend.test.mjs` | Rust module structure (`project_fs`, `pty_ops`, `ffmpeg_ops`), every `invoke()` command registered in `main.rs` & declared `pub fn`, pure folder layout sync, global API persistence |
| `03-core-studios.test.mjs` | Navigation routes, `diskSync` wiring, Image/Video/Audio studios, Book Publishers, VS Code Project Workspace, Story Studio, Video Editor, Production Bible, Audience Flow, Providers, Settings, Version History, Save & Undo/Redo |
| `04-prompts-keywords-ui.test.mjs` | Direct Literal Translation Lock, `expandAttachedKeywords` / `expandInlineKeywordTokens` across all 4 studios, instant collapse memoization & focus guards, `confirmOverwrite` safety dialogs, Day/Dark contrast CSS, loading button polish |
| `05-build-checks.test.mjs` | Optional live `tsc --noEmit`, `vite build`, and `cargo check` |
