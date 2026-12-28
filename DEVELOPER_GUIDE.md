# Developer Guide — AI Film Studio Pro (v1.1.1)

Architecture overview, Rust command contracts, `localStorage` schema, troubleshooting runbook, and full version history.

## Project Structure

```text
ai-film-studio/
├── app-icon.png                  # Master 1024x1024 app icon
├── index.html                    # Vite HTML shell (with /app-icon.png favicon)
├── package.json                  # React 19, Vite 6, Tailwind 3, lucide-react, Tauri v2 (v1.1.1)
├── postcss.config.js
├── tailwind.config.js            # Dark slate/teal studio palette tokens
├── tsconfig.json
├── tsconfig.node.json            # composite: true (TS6306/TS6310 safe)
├── vite.config.ts                # Tauri v2 dev server on port 1420
├── README.md
├── DEVELOPER_GUIDE.md
├── public/
│   └── app-icon.png              # Web/header branding icon
├── src/
│   ├── main.tsx
│   ├── App.tsx                   # State orchestration, Day/Night sync, project manifest save/load
│   ├── index.css                 # Tailwind directives, Day/Night overrides, clean sidebar CSS & print rules
│   ├── vite-env.d.ts
│   ├── types/
│   │   └── studio.ts             # Shared TypeScript interfaces & APP_VERSION = "1.1.1"
│   ├── utils/
│   │   ├── currency.ts           # USD <-> INR (~live USD→INR rate) conversion & formatting
│   │   ├── ffmpeg.ts             # Dynamic multi-track assemble_film.sh generator
│   │   ├── i18n.ts               # EN / বাংলা translation dictionary
│   │   ├── llm.ts                # OpenAI-compatible (LM Studio, Ollama, OpenRouter) + Gemini client
│   │   ├── storage.ts            # localStorage helpers, 16-provider catalog & mergeProvidersWithDefaults()
│   │   └── tauri.ts              # isTauriRuntime() + invoke wrappers for all 6 Rust commands
│   └── components/
│       ├── Header.tsx            # App icon, Project button, Sidebar toggle, Day/Night, EN/বাংলা, USD/INR
│       ├── Sidebar.tsx           # Collapsible navigation with data-active Day/Night parity
│       ├── ProjectManagerModal.tsx # Create/Open/Save/Scan hard-disk project workspaces
│       ├── AudienceFlowView.tsx  # Targeting brief, format selector & 4-step pipeline
│       ├── StoryStudioView.tsx   # Local/paid LLM script generator & dialogue editor
│       ├── AdStudioView.tsx      # Banner/Picture/Video ad designer & prompt builder
│       ├── CartoonStudioView.tsx # Animated scene planner & printable comic book editor
│       ├── VideoEditorView.tsx   # Real-time NLE (zero dummy media, drag/drop, trim, cut, delete, undo/redo)
│       ├── ApiHubView.tsx        # 3-tier unified API Hub (16 providers)
│       └── CostTrackerView.tsx   # Live request/runtime estimator, local savings & spend ledger
└── src-tauri/
    ├── Cargo.toml                # Tauri v2 + serde/serde_json (v1.1.1)
    ├── build.rs
    ├── tauri.conf.json           # App metadata, window config & bundle icons (v1.1.1)
    ├── capabilities/
    │   └── default.json          # Main window core permissions
    ├── icons/                    # Generated 32x32, 128x128, 128x128@2x, icon.png, icon.ico
    └── src/
        └── main.rs               # 6 Tauri v2 Rust commands
```

## Rust Commands (`src-tauri/src/main.rs`)

| Command | Purpose |
| :--- | :--- |
| `create_project_workspace` | Creates the 7-section folder tree (`01_brief/`–`07_scripts/`) + initial `project.json` on disk |
| `save_project_manifest` | Writes updated `project.json` into the active project folder |
| `load_project_manifest` | Reads `project.json` from an existing project folder to reload & continue editing |
| `list_project_resources` | Scans real files inside all project subfolders and returns metadata |
| `run_ffmpeg_script` | Saves and runs `assemble_film.sh` via `bash` + `ffmpeg` |
| `extract_last_frame` | Extracts the final PNG frame of a video clip via `ffmpeg -sseof -0.1` |
| `open_project_folder` | Opens active project folder in Finder / Explorer / xdg-open |
| `open_system_terminal` | Launches native OS Terminal pointed at active project folder |
| `run_terminal_command` | Executes diagnostic shell commands inside the active project folder |

## `localStorage` Keys (`src/utils/storage.ts`)

| Key | Purpose |
| :--- | :--- |
| `afas_theme_v1` | `"dark"` (Night) or `"light"` (Day) |
| `afas_sidebar_open_v1` | `true` / `false` (left sidebar visibility) |
| `afas_active_project_name_v1` | Active project display name |
| `afas_active_project_path_v1` | Active hard-disk project folder path |
| `afas_recent_projects_v1` | Recent project list (`RecentProjectRef[]`) |
| `afas_language_v1` | `"en"` or `"bn"` |
| `afas_currency_v1` | `"USD"` or `"INR"` |
| `afas_audience_v1` | `AudienceProfile` |
| `afas_story_scenes_v1` | `StoryScene[]` |
| `afas_ad_assets_v1` | `AdAsset[]` |
| `afas_cartoon_scenes_v1` | `CartoonScene[]` |
| `afas_comic_panels_v1` | `ComicPanel[]` |
| `afas_timeline_clips_v2` | `TimelineClip[]` (ephemeral `blob:` URLs stripped on save) |
| `afas_api_providers_v1` | `ApiProviderConfig[]` (16 providers merged via `mergeProvidersWithDefaults`) |
| `afas_spend_ledger_v1` | `SpendEntry[]` (includes `requests` and `runtimeMinutes`) |

## Troubleshooting

- **Local LLM CORS error**: Enable CORS in LM Studio (`Local Server → Enable CORS`) or run Ollama with `OLLAMA_ORIGINS="*"`.
- **FFmpeg not found**: Verify `ffmpeg -version` is on `PATH` (macOS: `/opt/homebrew/bin/ffmpeg`; Windows: `winget install Gyan.FFmpeg`).
- **Windows `bash` missing for `.sh` execution**: Add Git for Windows (`C:\Program Files\Git\bin`) to `PATH` or run the downloaded script inside WSL.
- **Regenerate macOS `.icns` icon**: Run `npx tauri icon app-icon.png` from project root.
- **Reset local state**: Run `localStorage.clear()` in DevTools Console and reload.

## Version History

- **v1.1.1** (2026-12-27): Integrated generated custom app icon across project root (`app-icon.png`), web favicon/header (`public/app-icon.png`), and Tauri v2 bundle (`src-tauri/icons/*` + `tauri.conf.json`); updated `README.md` and `DEVELOPER_GUIDE.md` to reflect all features.
- **v1.0.8** (2026-12-27): Refined Day (Light) mode left sidebar navigation highlight to cleanly mirror Dark mode balance.
- **v1.0.7** (2026-12-27): Added **Project Workspace Manager** (`ProjectManagerModal.tsx`) + 4 Rust commands for real hard-disk project folder creation, save, load, and resource scanning.
- **v1.0.6** (2026-12-27): Added real NLE keyboard shortcuts (`Delete`/`Backspace`, `Shift+Delete` Ripple Delete, `S`/`C` Cut, `Space` Play/Pause, `Ctrl/Cmd+Z`/`Y` Undo/Redo) and initial Day-mode sidebar contrast fixes.
- **v1.0.5** (2026-12-27): Rebuilt `VideoEditorView.tsx` as a genuine real-time multi-track NLE editor with zero dummy media, drag-and-drop file import, edge trimming, and live HTML5 `<video>`, `<img>`, and `<audio>` playback.
- **v1.0.4** (2026-12-27): Expanded API Hub into 3 tiers (16 providers including Rask AI, Higgsfield AI, LTX, RunPod Serverless/Pods, Railway, OpenRouter) and upgraded Cost Tracker with requests, runtime duration, and local cloud-equivalent savings.
- **v1.0.3** (2026-12-27): Added collapsible left sidebar toggle persisted in `localStorage`.
- **v1.0.2** (2026-12-27): Added Day/Night mode toggle and fixed `tsconfig.node.json` project reference settings (`TS6306`/`TS6310`).
- **v1.0.1** (2026-12-27): Initial complete modular release.

## v1.2.0 — Real-Time VS Code-Style Integrated System Terminal
- Added `portable-pty = "0.9.0"` in `src-tauri/Cargo.toml` and `PtyManager` + `pty_spawn`, `pty_write`, `pty_resize`, `pty_kill` commands in `src-tauri/src/main.rs`.
- Rebuilt `src/components/DebugTerminalPanel.tsx` using `@xterm/xterm`, `@xterm/addon-fit`, and `@xterm/addon-web-links` with real bidirectional PTY streaming, multi-session right sidebar, drag-to-resize panel height, maximize/restore, and ANSI 256-color/truecolor support.
- Run `npm install && npm run tauri:dev` after extracting.

## v1.3.0 — VS Code-Style Project Explorer & Multi-Media File Viewer/Editor
- Rebuilt `src/components/ProjectWorkspaceView.tsx` as a VS Code-style split workbench: collapsible recursive folder tree on the left + tabbed editor/viewer on the right.
- Supports inline viewing & editing (`Ctrl/Cmd+S` save) for text/JSON/code/scripts, zoomable image preview, HTML5 `<video>` player, `<audio>` player, PDF inline preview, and folder grid view.
- Added Rust commands `list_project_tree`, `read_text_file`, `write_text_file` and enabled Tauri v2 `protocol-asset` + `assetProtocol.scope` for local media playback via `convertFileSrc()`.

## v1.0.15 — Real Monaco Editor (VS Code) Full-Height Workbench
- Installed `@monaco-editor/react` (`^4.7.0`) for authentic VS Code editing (syntax highlighting, minimap, folding, find/replace, `Ctrl/Cmd+S` save to disk).
- Made `Projects & Disk` edge-to-edge full-height with integrated toolbar (`New / Open`, `Save State`, `Finder`, `OS Shell`, `Terminal`, `Fullscreen`).
- Fixed Day-mode CSS bleed inside `.vscode-workbench` so Explorer text and search input always stay crisp.

## v1.0.16 — Cross-Platform Form Control Normalization & LLM Model Loader
- Normalized all `<input>`, `<select>`, `<textarea>`, `checkbox`, `radio`, `number`, and `range` controls in `src/index.css` (`appearance: none`, custom SVG chevron & checkmark, uniform `min-height: 34px`, consistent focus ring) so Tauri renders identically on macOS WKWebView, Windows WebView2, and Linux WebKitGTK.
- Includes v1.0.15 LLM model fetching, dropdown selector, `Load Model`, and live process status bars across API Hub and Story Studio.

## v1.0.17 — System Auto Theme Detection (Auto / Day / Night)
- Extended `ThemeMode` to `"system" | "light" | "dark"` (default `"system"`).
- Added live `window.matchMedia("(prefers-color-scheme: dark)")` listener in `src/App.tsx` so Day/Night follows OS changes in real time when set to **Auto**.
- Upgraded Header theme toggle to a 3-way segmented switch: **Auto / Day / Night**.

## v1.0.18 — Fixed Left Sidebar & Independently Scrollable Right Pane
- Locked root shell (`h-screen overflow-hidden`) in `src/App.tsx` so `<Header>` and collapsible `<Sidebar>` stay completely stationary across every screen.
- Made `<main>` independently scrollable (`overflow-y-auto`) on all content tabs, while keeping `Projects & Disk` (Monaco VS Code Workbench) fitted cleanly inside `h-full min-h-0 overflow-hidden` so its bottom status bar and inner scrollbars are always visible.

## v1.0.19 — Live Real-Time USD → INR Exchange Rate Tracking
- Replaced hardcoded `₹84` with live real-time FX fetching (`open.er-api.com` with `frankfurter.app` fallback) cached in `localStorage` (`afas_fx_usd_inr_v1`).
- Updated offline reference fallback to `92.86` (Dec 2026) and added a **live/cached status badge + manual Refresh button** in the left Sidebar footer.

## v1.0.20 — Theme-Matched Terminal Panel UI & Buttons
- Scoped `.vscode-terminal-panel` styles in `src/index.css` so the terminal header, tabs (`TERMINAL` / `DEBUG CONSOLE`), action buttons (`+ New`, `OS Terminal`, `Copy`, `Clear`, `Maximize`, `Close`), and active shell session row stay crisp dark slate/teal with zero white-box bleed in Day mode.

## v1.0.21 — GitHub Auto-Update, Multi-Platform CI/CD & Mobile PWA UI
- Added **GitHub Releases Auto-Update** (`src/utils/updater.ts` + `src/components/UpdateModal.tsx`) with configurable `owner/repo`, SemVer check, release notes, and direct OS installer downloads.
- Added **GitHub Actions workflow** (`.github/workflows/release.yml`) building **macOS (ARM64 + x64)**, **Windows**, **Linux**, and **Web/PWA** (`dist/` artifact) on `v*` tags or manual dispatch (`fail-fast: false`).
- Added **Mobile-Responsive Bottom Nav** (`lg:hidden`) + PWA `public/manifest.json` so the app can be deployed and monitored from phones/tablets.

## v1.0.22 — Fix Missing Mobile Nav Icon Imports
- Added missing `lucide-react` imports (`FolderKanban`, `Users`, `BookOpen`, `Megaphone`, `Film`, `PlugZap`, `Wallet`) in `src/App.tsx`.


### v1.0.23 — Built-In FFmpeg & FFprobe Integration
- Added Tauri v2 bundle resource config (`bundle.resources: ["binaries/*"]`) with `src-tauri/binaries/README.md`.
- Added smart 3-tier binary resolver in `src-tauri/src/main.rs` (**Bundled → App-Managed `~/.ai-film-studio/bin/` → System PATH** including `/opt/homebrew/bin` & Windows `C:\ffmpeg\bin`).
- Added Rust commands: `check_ffmpeg_status`, `probe_media_file`, and `install_builtin_ffmpeg` (1-click static installer with live `ffmpeg-install-progress` events).
- Upgraded `run_ffmpeg_script` and `extract_last_frame` to always use the resolved built-in/managed FFmpeg & FFprobe (`FFMPEG_BIN`, `FFPROBE_BIN`, and `PATH` injection).
- Added **FfmpegStatusModal** + Header **FFmpeg** status pill displaying source badge, versions, detected hardware encoders (`h264_videotoolbox`, `h264_nvenc`, `h264_qsv`, `h264_vaapi`, `libx264`), and copy-ready export presets.
- Updated `.github/workflows/release.yml` to automatically download & bundle static `ffmpeg` + `ffprobe` for macOS, Linux, and Windows release installers.


### v1.0.24 — Expanded Cloud/Audio/Video APIs, Multi-Model Loader & Live Per-Model Pricing
- Expanded `DEFAULT_API_PROVIDERS` from 16 to **27 providers** across all 3 tiers, adding **Kling AI, Seedance (ByteDance), Runway Gen-4, Hailuo / MiniMax, Luma Ray 2, Pika Art, Suno / Audio Soundtrack API, Cartesia Sonic, Replicate, OpenAI API (GPT / Sora 2 / TTS / Whisper), and Anthropic Claude API** alongside Gemini, Google Veo 3, ElevenLabs, OpenRouter, Rask AI, Higgsfield, LTX, Fal.ai, RunPod, Railway, and all 5 Local engines.
- Added `src/utils/modelCatalog.ts` containing curated priced model catalogs (`costPerUnitUsd`, `unitLabel`, `tier`, `details`) and module usage mapping (`Story`, `Ads`, `Cartoon`, `Editor`).
- Upgraded `ApiHubView.tsx` with category filters, search, universal **Fetch Models / Load Model** across ALL providers, and a **Multi-Model Loaded Pool** showing live USD/INR prices on every chip so multiple models can be loaded and switched instantly.
- Added `ActiveModelBanner.tsx` across `Story`, `Ads`, `Cartoon`, and `Editor` tabs displaying active connected providers, model names, live USD/INR pricing, and one-click navigation back to `API Hub`.


### v1.0.25 — Native Folder Drag-and-Drop Auto-Open/Init & Direct Open Folder Button
- Added Rust Tauri v2 commands in `src-tauri/src/main.rs`:
  - `open_or_init_project_folder`: Detects if `project.json` exists in any dropped/selected folder. If present, loads all project data; if absent, automatically initializes `01_brief/`–`07_scripts/` + `project.json` inside that folder without overwriting user files.
  - `pick_project_folder`: Cross-platform native OS folder picker dialog (`osascript` on macOS, PowerShell `FolderBrowserDialog` on Windows, `zenity`/`kdialog` on Linux).
- Integrated Tauri v2 native `getCurrentWebview().onDragDropEvent(...)` inside `ProjectWorkspaceView.tsx` so dragging & dropping any folder onto the Code Editor / Explorer detects its full disk path and opens/initializes the project automatically.
- Added direct **Open Folder** buttons in the Code Editor titlebar and empty-state center view.


### v1.0.26 — AI Film-First Architecture, Audio & Video Studios, Optional CTA & Multilingual Story Flow
- Re-centered workflow around **AI Movie / Cinema Making** (with Ads/Banners secondary inside **Image & Character Studio**).
- Made **CTA explicitly optional** (`ctaEnabled?: boolean`) in `AudienceFlowView` and added **Multilingual Story Mode** (`English / বাংলা / हिन्दी / Multi`).
- Added one-click **"Generate Story Idea & Scenes →"** in `AudienceFlowView` that auto-populates suggested scenes in the selected language inside `StoryStudioView` and advances straight to Story Studio.
- Added dedicated **`AudioStudioView.tsx`** (Voiceover/Dialogue TTS, Background Music/Score & SFX synced with Story scenes + live USD/INR pricing).
- Added dedicated **`VideoStudioView.tsx`** (Cinema Shot Text/Image-to-Video across Google Veo 3, Kling AI, Seedance, Runway Gen-4, Hailuo, Luma Ray 2, Pika, LTX & RunPod Wan 2.1 with per-shot USD/INR cost estimator).
- Updated `Sidebar.tsx` and `ActiveModelBanner.tsx` for the full Film-First pipeline (`Projects → Audience & Concept → Story → Image & Character → Audio → Video → Comics → Editor → API Hub → Cost`).


### v1.0.27 — TypeScript Build Fix (`onLogSpend` Signature & Duplicate JSX `placeholder`)
- Aligned `onLogSpend` prop signatures in `AudioStudioView.tsx` and `VideoStudioView.tsx` with `App.tsx`'s `(providerId: string, description: string, units: number) => void`.
- Removed duplicate `placeholder` attribute on the optional CTA input in `AudienceFlowView.tsx`.


### v1.0.28 — FFmpeg Modal Day-Mode Fix & Non-Blocking Async FFmpeg Installer
- Fixed muddy grey/low-contrast Day-mode cards in `FfmpegStatusModal.tsx` and added global `html.light` support for `.bg-slate-950/75`, `/60`, and `/50` in `src/index.css` plus dedicated high-contrast `.ff-modal-*` classes.
- Converted `install_builtin_ffmpeg` in `src-tauri/src/main.rs` to an **`async fn`** running inside `tauri::async_runtime::spawn_blocking(...)` so the UI never freezes during download.
- Added `--connect-timeout 15 --max-time 180 --retry 2`, macOS Gatekeeper quarantine cleanup (`xattr -d com.apple.quarantine`), automatic **Homebrew fallback** (`brew install ffmpeg`) on macOS, and copy-paste terminal fallback commands (`brew` / `winget` / `apt`) in `FfmpegStatusModal.tsx`.


### v1.0.29 — Image Generation Tab & Reusable Style/Sample Presets Library
- Renamed sidebar tab to **Image Generation** (`ইমেজ জেনারেশন`).
- Created centralized `src/utils/studioPresets.ts` with **18 Image Styles**, **12 Video/Camera Motion Styles**, and **15 Audio Presets** (6 Voice, 5 Music/BGM, 4 SFX).
- Integrated 1-click clickable preset bars into `AdStudioView.tsx`, `VideoStudioView.tsx`, and `AudioStudioView.tsx` to auto-fill prompts, styles, aspect ratios, durations, and languages.


### v1.0.30 — Dual-Tab AI Film Studio Concept Builder & Scene-to-Image Generation Flow
- Split `AudienceFlowView.tsx` into two tabs:
  1. **AI Film Studio (Story Concept & Buildup)** *(default)* — Film title, genre, character count, characters & roles, environment/setting, story overview, basic plot flow, 1-click sample film concepts, copy brief button, and **Generate in Story Studio →**.
  2. **Ad & Campaign Brief** *(secondary)* — Preserves the existing ad/campaign brief & optional CTA workflow cleanly separated.
- Upgraded `AdStudioView.tsx` (**Image Generation Studio**) with a **Story Scene / Shot Picker** (auto-loading visual prompt, setting, camera move, and dialogue context), **Image Provider & Model Selector** with live USD/INR pricing, **Generate** action (logging paid cost to Cost Tracker), and **Copy Prompt** button for external workflows.


### v1.0.103 — Master Storyboard `.md` Preview, Strict Live Model Loading & Last-Frame Video Continuity
- Added `src/utils/storyboard.ts` (`buildDetailedStoryboardMarkdown`) generating detailed production-ready `.md` storyboards with timecodes (`MM:SS`), image/video prompts, music/SFX cues, dialogue boxes, and last-frame continuity hooks.
- Added **Master Storyboard (`.md`) Preview / Copy / Save to Disk (`02_story_scripts/storyboard.md`)** inside `StoryStudioView.tsx`.
- Added **Generate Ad Story & Scenes →** inside the **Ad & Campaign Brief** tab of `AudienceFlowView.tsx`.
- Enforced strict live-model-only display in `ApiHubView.tsx`: when an LLM server returns live models, sample/catalog models are never mixed in.
- Added **Image-to-Video Keyframe Selector** (`adAssets`) and **Last-Frame Continuity** toggle inside `VideoStudioView.tsx`.
