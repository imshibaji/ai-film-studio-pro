# AI Film Studio Pro — Developer Guide

Official Repository & Auto-Update Source: `https://github.com/imshibaji/ai-film-studio-pro`

This guide is ordered sequentially from local setup and development → building → GitHub Actions CI/CD → cross-platform auto-updates → troubleshooting. **Version History is placed strictly at the very bottom.**

---

## 1. Prerequisites & Local Development Setup

- **Node.js** 20+ and **npm**
- **Rust** (stable via `rustup`) for Tauri v2 desktop builds
- **OS-specific build tools**:
  - **macOS**: Xcode Command Line Tools (`xcode-select --install`)
  - **Windows**: Microsoft C++ Build Tools (Desktop development with C++) & WebView2 Runtime
  - **Linux (Ubuntu/Debian)**:
    ```bash
    sudo apt-get update
    sudo apt-get install -y libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf xz-utils curl
    ```

### Run Locally
```bash
npm install
npm run dev          # Browser / Vite dev server (http://localhost:1420)
npm run tauri:dev    # Native Tauri v2 desktop app
```

---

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

---

## 2. Local Verification & Production Builds

Always keep the version number synced across all 7 files before tagging a release:
- `package.json`
- `src-tauri/Cargo.toml`
- `src-tauri/tauri.conf.json` (`version` & window `title`)
- `src/types/studio.ts` (`APP_VERSION`)
- `index.html` (`<title>`)
- `src/App.tsx` (startup log & footer/header prop)
- `DEVELOPER_GUIDE.md` (Version History section at the bottom)

```bash
npx tsc --noEmit     # Strict TypeScript check
npm run build        # Production Vite bundle check
npm run tauri:build  # Native desktop installer build (current OS)
```

---

## 3. GitHub Actions CI/CD Pipeline (`.github/workflows/release.yml`)

Every upload, push (`main` / `master` / `v*` tags), pull request, or manual dispatch runs a **3-phase pipeline**:

1. **Phase 1 — `test`**: Installs dependencies, runs `npx tsc --noEmit`, runs `npm run build`, and verifies that `package.json` and `src-tauri/tauri.conf.json` versions match.
2. **Phase 2 — `build-tauri` & `build-web-pwa`** (`fail-fast: false`, `continue-on-error: true`):
   - Builds **macOS Apple Silicon (`arm64`)**, **macOS Intel (`x64`)**, **Linux (`x64`)**, **Windows (`x64`)**, and **Web / PWA** in parallel.
   - Each platform bundles FFmpeg & FFprobe and uploads finished installers as named workflow artifacts (`release-*`).
   - If one platform fails, stalls, or is cancelled, all other platforms continue uninterrupted.
3. **Phase 3 — `publish`** (`softprops/action-gh-release@v2`):
   - Runs as soon as Phase 2 completes (even if some platforms failed or were cancelled, as long as Phase 1 `test` passed).
   - Downloads **every finished artifact** and publishes them immediately to `https://github.com/imshibaji/ai-film-studio-pro/releases`.
   - Generates a live **Platform Status Table** (`Published` vs. `Pending / Not Built`) in the release notes.
   - Re-running any failed platform job later automatically attaches its finished installer to the same release tag.

### Triggering a Release
```bash
git add .
git commit -m "chore: release v1.0.151"
git tag v1.0.151
git push origin main --tags
```

---

## 4. Client Auto-Update Configuration (`https://github.com/imshibaji/ai-film-studio-pro`)

### Built-In GitHub Releases Auto-Checker (Active Out-of-the-Box)
- Configured in `src/utils/updater.ts`:
  - `DEFAULT_GITHUB_REPO = "imshibaji/ai-film-studio-pro"`
  - Polls `https://api.github.com/repos/imshibaji/ai-film-studio-pro/releases/latest`
  - Automatically migrates any older cached placeholder repo value (`shibajidebnath/ai-film-studio`) to `imshibaji/ai-film-studio-pro`.
- Clients click **Update** in the top header (**Tools → Check Updates**) to inspect release notes, compare versions, and download the matching installer for their OS.

### OS-Specific Auto-Update & Signing Settings (Optional Fully Silent Tauri Native Updater)

If you want fully silent in-app background downloads & auto-restarts using `tauri-plugin-updater`, configure the following once on your repository (**GitHub → Settings → Secrets and variables → Actions**):

#### A. Shared Tauri Updater Signing Keys (Required for all OS silent updates)
```bash
npx tauri signer generate -w ~/.tauri/aifilmstudio.key
```
Add GitHub Secrets:
- `TAURI_SIGNING_PRIVATE_KEY` — contents of `~/.tauri/aifilmstudio.key`
- `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` — password set during key generation

Add the generated public key to `src-tauri/tauri.conf.json` under `plugins.updater.pubkey` and set `endpoints` to:
```json
"endpoints": [
  "https://github.com/imshibaji/ai-film-studio-pro/releases/latest/download/latest.json"
]
```

#### B. macOS (`dmg` / `.app.tar.gz`)
- Recommended GitHub Secrets for code signing & notarization (avoids Gatekeeper "damaged/unverified app" warnings):
  - `APPLE_CERTIFICATE` (base64 `.p12`)
  - `APPLE_CERTIFICATE_PASSWORD`
  - `APPLE_SIGNING_IDENTITY`
  - `APPLE_ID`
  - `APPLE_PASSWORD` (App-Specific Password)
  - `APPLE_TEAM_ID`
- Without Apple secrets, users can still open the downloaded `.dmg` once via **Right-click → Open** or `xattr -cr "/Applications/AI Film Studio Pro.app"`.

#### C. Windows (`.msi` / `-setup.exe`)
- NSIS (`.exe`) and MSI installers install silently over previous versions without losing user projects (projects live in user-chosen folders & `%LOCALAPPDATA%`).
- Optional Windows SmartScreen bypass: sign binaries with an EV/OV Authenticode certificate in CI (`signCommand` in `tauri.conf.json`).
- Ensure the client has **WebView2 Runtime** (pre-installed on Windows 11 and modern Windows 10).

#### D. Linux (`.AppImage` / `.deb` / `.rpm`)
- For `.AppImage` updates, keep execute permission (`chmod +x *.AppImage`) and ensure `libfuse2` is installed on Ubuntu 22.04+.
- For `.deb` packages, install or update cleanly with `sudo dpkg -i ai-film-studio-pro_*.deb` (or `sudo apt install -f` if dependencies are missing).

---

## Troubleshooting

- **Local LLM CORS error**: Enable CORS in LM Studio (`Local Server → Enable CORS`) or run Ollama with `OLLAMA_ORIGINS="*"`.
- **FFmpeg not found**: Verify `ffmpeg -version` is on `PATH` (macOS: `/opt/homebrew/bin/ffmpeg`; Windows: `winget install Gyan.FFmpeg`).
- **Windows `bash` missing for `.sh` execution**: Add Git for Windows (`C:\Program Files\Git\bin`) to `PATH` or run the downloaded script inside WSL.
- **Regenerate macOS `.icns` icon**: Run `npx tauri icon app-icon.png` from project root.
- **Reset local state**: Run `localStorage.clear()` in DevTools Console and reload.

---

## Version History

### v1.0.151 (README Screenshots, App Purpose & Industry Use Cases)
- Bundled real application screenshots under `docs/screenshots/` and embedded them in `README.md`.
- Added **App Overview & Details**, **Purpose — Why This App Exists**, and **Industry Use Cases** table (Indie Filmmaking, YouTube/Documentaries, Publishing/Audio Books, EdTech/Corporate Training, Agencies/Pre-Viz, Game Narrative, Regional/Multilingual Studios) to `README.md`.

### v1.0.150 (README Landing Page, Quick-Start Guide & Public Social Contact Section)
- Rewrote `README.md` with clear **Download & Launch** instructions (macOS, Windows, Linux, Web/PWA), **Basic Quick-Start Guide**, **Automatic Updates** note (`imshibaji/ai-film-studio-pro`), and a **Contact, Custom Upgrades & Modifications** section featuring public web/social links (`shibajidebnath.com`, LinkedIn, YouTube, GitHub) with phone and email intentionally excluded.

### v1.0.149 (3-Phase GitHub Actions CI/CD, Partial-Success Release & Auto-Updater Repo Sync)
- Upgraded `.github/workflows/release.yml` into a **3-phase pipeline**:
  - **Phase 1 (`test`)**: runs `npx tsc --noEmit`, `npm run build`, and version-sync check first on every push/upload/PR.
  - **Phase 2 (`build-tauri` + `build-web-pwa`)**: builds macOS (`arm64` & `x64`), Linux (`x64`), Windows (`x64`), and Web/PWA independently (`fail-fast: false`, `continue-on-error: true`).
  - **Phase 3 (`publish`)**: publishes **every finished artifact immediately** to GitHub Releases with a live Platform Status Table (`Published` vs. `Pending / Not Built`), without waiting for failed/stalled/cancelled targets.
- Updated `src/utils/updater.ts` `DEFAULT_GITHUB_REPO` to **`imshibaji/ai-film-studio-pro`** (with auto-migration from the old placeholder).
- Reorganized `DEVELOPER_GUIDE.md` so all development, build, CI/CD, and Windows/macOS/Linux auto-update settings appear sequentially at the top and **Version History** sits strictly at the **very bottom**.

### v1.0.148 (Fix Missing `onChangeShotDivisions` Destructuring in `StoryStudioView.tsx`)
- Destructured `onChangeShotDivisions` in `StoryStudioView` component props (`src/components/StoryStudioView.tsx:245`), resolving all 4 `TS2304` build errors.

### v1.0.147 (3-Tier Character Look & Wardrobe Overrides: Shot > Scene > Global Bible)
- Added optional `lookOverride?: string` to `ShotDivision` (Scene-level) and `StoryScene` (Shot-level) in `src/types/studio.ts`.
- Added `resolveEffectiveCharacter()` in `src/utils/storyboard.ts` applying strict **Shot > Scene > Global Bible** precedence while locking face/age/identity from the Global Bible.
- Added **Scene Look** override bar on every Scene Group header (`StoryStudioView.tsx`) and optional **Look / Wardrobe Override** row (with EN/বাংলা presets) inside every Shot card.
- Synced `Master Storyboard`, AI Quick Actions, and `Sync Bible → Shots` modal (which flags overridden shots with `⚡ Shot Override` / `⚡ Scene Override` and leaves them unchecked by default to protect custom looks).

### v1.0.146 (Non-Destructive Production Bible Sync & Live Injection)
- Added `getBibleMatchesForShot()` in `src/utils/storyboard.ts` to dynamically match Production Bible **Characters**, **Environments**, and **Hero Props** onto every shot and inject a live `[Bible Lock: ...]` clause directly into **Image / Keyframe** and **Video Generation** prompts without mutating manual edits.
- Added **`Sync Bible → Shots (N)`** button and interactive preview modal (`role="dialog" aria-modal="true"`) in `StoryStudioView.tsx` with per-shot selective checkboxes, Select All / Clear All, matched Character/Environment/Prop pills, and idempotent `[Bible Lock: ...]` update (full `Ctrl+Z` Undo support).

### v1.0.145 (Western Dress/Jewelry, Richer Environment, Hero Props & Plot Flow Presets)
- Added **Western Classic, Red Carpet & Streetwear** outfits (`CHAR_WARDROBE_GROUPS`) and **Western Jewelry & Luxury Accessories** (`CHAR_VISUAL_SIG_GROUPS`) in `ProductionBiblePanel.tsx`.
- Expanded **Environment** (`ENV_WEATHER_MOOD_GROUPS`, `ENV_LIGHTING_SET_GROUPS`) with neon cyberpunk rain, monsoon downpour, desert dust haze, snowfall, volumetric fog shafts, candlelit shadows, tungsten lamp, office fluorescent, and moonlit rim light.
- Expanded **Hero Props** (`PROP_MATERIAL_GROUPS`, `PROP_CONDITION_GROUPS`) with leather, carbon fiber, Venetian crystal, mahogany, parchment, holographic glass, cast iron, porcelain, and rich storytelling conditions.
- Added **Plot Flow Beat Suggestions** dropdown (`PLOT_BEAT_SUGGESTIONS`) inside every Plot Flow card to auto-fill beat title & summary with classic opening hooks, twists, midpoint shifts, climax, resolution, and cliffhangers.

### v1.0.144 (Comprehensive Indian & Cinema Character Design Presets)
- Massively expanded all 4 `ProductionBiblePanel.tsx` Character dropdown libraries (`CHAR_AGE_BUILD_GROUPS`, `CHAR_WARDROBE_GROUPS`, `CHAR_PERSONALITY_GROUPS`, `CHAR_VISUAL_SIG_GROUPS`) with bilingual EN/বাংলা categorized suggestions covering:
  - Gender-specific beauty/handsome builds, age ranges, youth, and Indian regional ethnicity/complexion cues.
  - Wardrobe by gender, Indian traditional attire (Bengali Tant/Jamdani, Banarasi, Kanjeevaram, Dhuti-Panjabi, Sherwani, Veshti, Lehenga), professions & uniforms (Doctor, Advocate, Police, Chef, Corporate, Teacher, Engineer), modern/evening wear, heroic/period/action/custom reference dress, and home/minimal/artistic script states.
  - Personality vibes and signature gestures/body language.
  - Indian jewelry & ornaments (jhumka, shakha-pola, nath, kundan, oxidized silver), tilak/bindi/sindoor/vibhuti marks, hair/face beauty details, and accessories.

### v1.0.143 (Exact Vertical Height Sync for Active Shot & Master Storyboard)
- Upgraded the Master Storyboard auto-scroll sync in `StoryStudioView.tsx` to measure the exact screen Y position of the active Shot card (`cardRefs.current[activeSc.id]`) and scroll `storyboardPreviewRef` so the highlighted `Scene X · Shot Y` heading lines up horizontally at the exact same height as the selected card (instead of jumping blindly to the center).
- Re-syncs smoothly whenever the active shot, collapse/expand state, or preview mode changes.

### v1.0.142 (Per-Scene Expand All / Collapse All Toggle Button)
- Added a compact **Expand All / Collapse All** button right next to **+ Add Shot** inside every Scene Group header in `StoryStudioView.tsx` so users can instantly expand or collapse all shots inside a single scene without affecting other scenes.
- Syncs directly with persisted `collapsedShotIds` / `collapsedSceneKeys` so the last collapse/expand layout stays preserved across app restarts.

### v1.0.141 (Full Session State Restore Across Restarts)
- Persists and restores the last active tab (`afas_last_active_tab_v1`) and per-tab scroll position (`afas_last_scroll_v1`) in `src/App.tsx` so reopening the app returns directly to where you left off.
- Persists and restores Story Studio working state (`src/components/StoryStudioView.tsx`): active shot (`afas_ss_active_shot_v1`), collapsed scene groups (`afas_ss_collapsed_scenes_v1`), collapsed individual shots (`afas_ss_collapsed_shots_v1`), and Master Storyboard preview toggle/mode (`afas_ss_preview_v1`).

### v1.0.140 (Fix `EnvironmentCard` TypeScript Field Names in `StoryStudioView.tsx`)
- Fixed `TS2339` build errors in `src/components/StoryStudioView.tsx` by replacing `.weather` / `.lighting` with the exact `EnvironmentCard` properties `.weatherMood` / `.lightingDetails`.

### v1.0.139 (AI Shot Title Update & Per-Shot Collapse/Expand)
- Added **Update Shot Title (AI)** (`suggest_title`) to the **AI Quick Action** dropdown on every shot card in `StoryStudioView.tsx`, using the full Story-First + neighbor-aware continuity context to generate a crisp cinematic English shot title directly into `scene.title`.
- Added per-shot **Collapse / Expand** chevron toggle (`collapsedShotIds`) on every shot card header so individual shots can be collapsed to a single compact row or expanded on demand, and wired top **Expand All / Collapse All** buttons to sync individual shot cards as well.

### v1.0.138 (Neighbor-Aware Scene-Wide Continuity for AI Shots, Keyframes & Video)
- Upgraded `StoryStudioView.tsx` AI Quick Actions (`polish_visual`, `suggest_camera`, `suggest_motion`, `split_shot`) to inspect the **Previous Shot**, **Next Shot**, and matching **Production Bible Environment Card** (time of day, weather, lighting) so shots maintain seamless continuity across the entire scene with zero jarring jumps.
- Added a **Scene-Wide Continuity Contract** to bulk `handleGenerate()` including Production Bible Character/Environment locks and the previous shot anchor.
- Updated `src/utils/storyboard.ts` Keyframe Image & Video Generation prompts to embed `characterMotion`, per-line dialogue acting beats, and explicit continuity lock referencing the previous shot's last frame.

### v1.0.137 (AI Quick Action: Suggest Character Motion)
- Added **Suggest Character Motion** (`suggest_motion`) to the **AI Quick Action** dropdown on every shot card in `StoryStudioView.tsx`, using the Story-First context (Parent Scene Title, Shot Title, Location, Camera Move, Character Sheet, Dialogue & Emotions) to generate a concise English posture/blocking/acting phrase directly into `scene.characterMotion`.

### v1.0.136 (Resizable Textarea for Story Studio Dialogue Flow)
- Replaced the single-line `<input>` for spoken dialogue lines in `StoryStudioView.tsx` → **Dialogue Flow** with a compact, vertically resizable `<textarea rows={2}>` (`min-h-[40px] resize-y leading-relaxed`) so long Bengali/English/Hindi dialogues can be read and expanded cleanly by dragging the corner handle.
- Top-aligned the row delete button (`mt-1.5 self-start`) to stay anchored cleanly when the textarea is resized.

### v1.0.135 (Master Storyboard Order Sync With Left-Side Scene Groups)
- Added `sortScenesByParentGroup()` in `src/utils/storyboard.ts` to stably order shots by parent scene (`Scene 1`, `Scene 2`, ..., unassigned last) matching the left-side `groupedScenes` layout.
- Updated `buildDetailedStoryboardMarkdown()` and `computeSceneShotLabels()` to use `sortScenesByParentGroup()` so right-side Master Storyboard headings, timecodes (`00:00 → ...`), Continuity Hooks, and SFX rows always match the left-side order 1-to-1.
- Updated `StoryStudioView.tsx` `handleGenerate()` and `exportMarkdownScript()` to keep newly generated shots and `.md` exports aligned in parent scene order.

### v1.0.134 (Scene-Wise Sequential Shot Numbering Display)
- Added `computeSceneShotLabels()` in `src/utils/storyboard.ts` to compute display-only sequential shot numbering reset per parent scene (`Scene 1 · Shot 1`, `Scene 1 · Shot 2`, `Scene 2 · Shot 1`, ...) while leaving underlying database `sceneNumber` IDs completely untouched.
- Updated `StoryStudioView.tsx` shot card badges (with tooltip showing `Scene X · Shot Y (ID #N)`), Master Storyboard preview headings & Continuity Hooks, click-to-scroll active-shot sync, `.md` export headings, delete confirmation labels, and AI status messages to use scene-wise numbering.

### v1.0.133 (Story Studio AI Generation for Camera Move, Character Motion & Dialogue Acting)
- Updated `StoryStudioView.tsx` bulk generation (`handleGenerate`), JSON & Markdown parsers (`parseLlmOutputToScenes`), and Quick AI actions (`polish_dialogue`, `split_shot`) so AI now generates and populates:
  - Concrete Hollywood `cameraMove` aligned with `buildWorldEnvironmentDirective()` for exterior, building, office, and city shots.
  - Shot-level physical `characterMotion` (posture, movement, blocking, and acting state).
  - Per-line Dialogue Flow `action` (physical gesture/expression while speaking).
- Added Markdown fallback regex extraction for `CHARACTER MOTION` / `MOTION` / `ACTING` / `POSE`.

### v1.0.132 (Book Publishers — PDF Story Book vs Audio Story Book Mode, Optional Image & Audio Cue Suggestions)
- Added `storyBookFormat` toggle (**`PDF Book`** vs **`Audio Story`**) in `src/components/BookPublishers.tsx` (persisted via `afas_storybook_format_v1`).
- Made **Page Images completely optional**: added **`Off / বাদ`** (`"none"`) to `CartoonScene.imagePlacement` in `src/types/studio.ts`; in **Audio Story Book** mode, image frames are automatically hidden from preview/print for pure narration flow.
- Added optional **`audioCue?: string`** on `CartoonScene` with a dedicated collapsible **Audio / BGM Suggestion** panel inside the page editor (**15 categorized EN + বাংলা ambient/BGM/SFX presets** + free text + `Clear`). Marked strictly as a studio suggestion — **never printed inside the final PDF book**.

### v1.0.132 (Fix Duplicate `ArrowUp`/`ArrowDown` Import in `ProductionBiblePanel.tsx`)
- Removed duplicate `ArrowUp` and `ArrowDown` identifiers from `lucide-react` import in `src/components/ProductionBiblePanel.tsx` (`TS2300`). Verified zero duplicate `lucide-react` imports across all modified components.

### v1.0.131 (Universal Reload Latest Scenes & Shots Button + Compact Video Editor Shot Navigator)
- Added a compact **`Reload Scenes & Shots (N)`** button inside `src/components/ActiveModelBanner.tsx` across **Image Generation**, **Audio Studio**, **Video Gen Studio**, **Book Publishers**, and **Video Editor** wired to `handleReloadLatestScenes()` in `src/App.tsx` (syncs latest `scenes`, `shotDivisions`, `audience`, and `adAssets` from `project.json` on disk or `localStorage`, with animated `Synced (N)` confirmation).
- Replaced the oversized multi-row `All (N)` shot-pill wall in `src/components/VideoEditorView.tsx` with a sleek **single-line Shot Navigator** (`All (N)` | `Jump to shot` dropdown | collapsible `Shots Grid ▼` drawer with `max-h-24 overflow-y-auto`), freeing up vertical workspace for the preview & multi-track timeline.

### v1.0.130 (Production Bible Categorized Dropdown Presets + `↑/↓` Reorder + Delete Guards)
- Upgraded `src/components/ProductionBiblePanel.tsx` with a reusable **`ComboPresetField`** (manual free-text input + categorized `<optgroup>` EN/বাংলা preset dropdown) on every non-name field across all 3 card tabs:
  - **Environments:** `Time of Day` (4 groups), `Weather / Mood` (4 groups), `Lighting & Set Details` (4 groups).
  - **Characters:** `Age & Build` (3 groups), `Wardrobe` (5 groups), `Personality` (3 groups), `Visual Signature` (2 groups).
  - **Hero Props:** `Material & Color` (3 groups), `Condition / Era` (3 groups), `Used By` (dynamically lists your Character names + Story Role presets).
- Added **`↑` / `↓` reorder buttons** (no drag-and-drop) and Day/Night-adaptive **`confirmOverwrite(..., { danger: true })`** delete confirmations on **Characters**, **Environments**, and **Hero Props** cards.

### v1.0.129 (Removed Drag-and-Drop on Scene Division Cards)
- Removed `draggable`, `GripVertical`, and drag event handlers from **Film Concept → Scene Division Plan** cards in `src/components/AudienceFlowView.tsx`. Clean **`↑/↓` buttons**, **blank new scene insertion**, and **`handleRemapSceneShots` Storyboard sync** remain intact.

### v1.0.128 (Camera Mix Preset Suggestions in Scene Division Inline Editor)
- Added **16 grouped `CAMERA_MIX_PRESETS` (EN + বাংলা)** across 4 categories (**Opening, World & Exterior**, **Dialogue & Drama**, **Action, Chase & Thriller**, **Intimate, Calm & Ending**) to `src/components/AudienceFlowView.tsx`.
- Added a crisp suggestion dropdown directly under the **Camera mix** input inside inline Scene editing so users can pick a ready-made Hollywood shot sequence in 1 click (and customize freely).

### v1.0.127 (Dialogue Flow Column Proportions — Wider Character Motion Field)
- Rebalanced **Story Studio → Dialogue Flow** Row 1 grid from `3 + 3 + 3 + 3` to **`2 + 2 + 2 + 6`** (`Speaker` 2 cols, `Tone/Emotion` 2 cols, `Language` 2 cols, **`Character Motion / Acting` 6 cols — double width**) with `w-full min-w-0` on every field so longer motion descriptions fit comfortably without clipping or overlapping.

### v1.0.126 (Drag-and-Drop Scene Division Reordering + Clean Blank New Scenes + Storyboard Shot Remapping)
- Added **drag-and-drop reordering** (`GripVertical` handle, `draggable`, visual teal drop highlight) on **Film Concept → Scene Division Plan** cards in `src/components/AudienceFlowView.tsx` while keeping `↑/↓` buttons working.
- Newly inserted scenes (`+ Add Scene` / inline `+`) now start **completely blank** (`act: ""`, `beat: ""`, `camera: ""`) and open immediately in inline edit mode so fresh shots can be added cleanly.
- Added `handleRemapSceneShots()` in `src/App.tsx` wired to `onRemapSceneShots` in `AudienceFlowView.tsx`: reordering, inserting, or deleting any Scene Division now **atomically remaps `StoryScene.shotNumber` and stably re-sorts shots** so old shots NEVER merge into a newly inserted blank scene and always follow their true parent Scene in **Story Studio** and **Master Storyboard**.

### v1.0.125 (Single-Line Header Menu Dropdowns + Character Motion / Acting System)
- Redesigned `src/components/Header.tsx` into a crisp, **single-line right-aligned header bar** (`h-14 flex-nowrap`, never wraps to a 2nd line) with 2 category dropdown menus: **Tools ▾** (`Local/Paid Active`, `FFmpeg Engine`, `Check Updates`, `Debug Terminal`) and **Prefs ▾** (`Theme: Auto/Day/Night`, `Language: EN/বাংলা`, `Currency: USD/INR`), while keeping **Project**, **Undo/Redo**, and **Save** 1-click accessible.
- Added `characterMotion?: string` on `StoryScene` and `action?: string` on `DialogueLine` in `src/types/studio.ts`.
- Added **36 grouped `CHARACTER_MOTION_PRESETS` (EN + বাংলা)** in `src/components/StoryStudioView.tsx` across 4 categories (**Rest, Sitting & Posture**, **Walking & Movement**, **Action, Combat & Stunts**, **Emotion, Gesture & Interaction**).
- Added a dedicated **Character Motion / Acting** row directly below **Camera Move** AND a compact **Motion / Acting** input (`ss-motion-list` autocomplete) inside every **Dialogue Flow** row (clean 2-row 12-col layout).
- Wired shot-level `characterMotion` and per-line dialogue `action` into `storyFirstCtx` and the `polish_visual` LLM prompt so AI builds visuals driven by character movement/acting, dialogue flow, location, and camera move.

### v1.0.124 (TypeScript Fix for `undoHistory.ts`)
- Fixed `TS2345` in `src/utils/undoHistory.ts:89` by adding `getShotDivisionsSig()` keyed on `ShotDivision` fields (`shotNumber`, `act`, `camera`) instead of passing `ShotDivision[]` to `getIdsSig()`.

### v1.0.123 (Hollywood Exterior, Building, Office, City & Action Camera Moves + World Protocol)
- Expanded `CAMERA_MOVE_PRESETS` in `src/components/StoryStudioView.tsx` to **34 Hollywood-grade camera movements** grouped into 3 `<optgroup>` categories: **Exterior, World & City** (10 moves: Aerial Drone Flyover, Bird's-Eye Top-Down, Building Facade Tilt-Up, City Skyline Reveal, Crane Sweep Descent, Helicopter Orbit Wide, Window-to-Exterior Pull-Back, Exterior-to-Interior Push-In, Street-Level Tracking Wide, Extreme Wide Establishing), **Action, Chase & Dynamic** (8 moves), and **Drama, Interior & Character** (16 moves).
- Added 5 new world/architectural cues to `VISUAL_CUE_PRESETS` (`City Skyline / Glass Towers`, `Corporate Office Exterior`, `Wide Action Scale`, `Street Neon Night`, `Daylight Architectural`).
- Defined the reusable **`WORLD / BUILDING / OFFICE / CITY EXTERIOR GENERATION PROTOCOL`** in `src/utils/promptGuidelines.ts` (`EXTERIOR_LOCATION_PRESETS`, `detectWorldExteriorContext`, `buildWorldEnvironmentDirective`) covering Architectural Scale, Depth Layers, World Motion/Action, Camera Perspective Alignment, and Lighting/Atmosphere.
- Wired `buildWorldEnvironmentDirective()` into `StoryStudioView.tsx` AI Quick Actions (`polish_visual`, `suggest_camera`) and added `EXTERIOR_LOCATION_PRESETS` to the `ss-env-list` Location autocomplete.

### v1.0.122 (Global App-Wide Undo / Redo — `Ctrl+Z` / `Ctrl+Y`)
- Added `src/utils/undoHistory.ts` (`AppHistorySnapshot`, `MAX_UNDO_HISTORY = 50`, structural-change detection, `TYPING_COALESCE_MS = 650`, and safe modal/text-input focus guards).
- Wired global Undo/Redo state tracking across all 8 project slices in `src/App.tsx` (`audience`, `shotDivisions`, `scenes`, `adAssets`, `cartoonScenes`, `comicPanels`, `timelineClips`, `spendLedger`).
- Instant 0ms history commit on Delete, Add, Reorder, and Duplicate actions; smart 650ms coalescing on rapid typing bursts with flush-on-Undo.
- Added global `Ctrl+Z` / `Cmd+Z` (Undo) and `Ctrl+Y` / `Cmd+Y` / `Ctrl+Shift+Z` / `Cmd+Shift+Z` (Redo) shortcuts across every screen, plus compact **Undo / Redo** buttons with step counts in `src/components/Header.tsx` and a subtle Day/Night-aware confirmation toast.
- Updated `src/components/VideoEditorView.tsx` to yield `Ctrl/Cmd+Z` and `Ctrl/Cmd+Y` to the unified global handler (eliminating double-undo conflicts), and added `role="dialog"` / `aria-modal="true"` to `src/utils/contentGuard.ts`.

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


### v1.0.104 — Master Storyboard `.md` Preview, Strict Live Model Loading & Last-Frame Video Continuity
- Added `src/utils/storyboard.ts` (`buildDetailedStoryboardMarkdown`) generating detailed production-ready `.md` storyboards with timecodes (`MM:SS`), image/video prompts, music/SFX cues, dialogue boxes, and last-frame continuity hooks.
- Added **Master Storyboard (`.md`) Preview / Copy / Save to Disk (`02_story_scripts/storyboard.md`)** inside `StoryStudioView.tsx`.
- Added **Generate Ad Story & Scenes →** inside the **Ad & Campaign Brief** tab of `AudienceFlowView.tsx`.
- Enforced strict live-model-only display in `ApiHubView.tsx`: when an LLM server returns live models, sample/catalog models are never mixed in.
- Added **Image-to-Video Keyframe Selector** (`adAssets`) and **Last-Frame Continuity** toggle inside `VideoStudioView.tsx`.
---

## GitHub Actions Activation & Tag-Based Release Guide (`.github/workflows/release.yml`)

The repository includes a pre-configured multi-platform CI/CD workflow (**`Build & Release Multi-Platform (Desktop + Web PWA)`**) that automatically compiles, bundles **FFmpeg & FFprobe**, and publishes installers to **GitHub Releases** whenever you push a `v*` Git tag (or run it manually).

### 1. One-Time Setup: Activate GitHub Actions & Permissions

1. Push your project (including `.github/workflows/release.yml`) to your GitHub repository's default branch (`main`).
2. Open your repository on GitHub → click the **Actions** tab:
   - If GitHub shows a prompt saying workflows are disabled, click **"I understand my workflows, go ahead and enable them"**.
3. Go to **Settings → Actions → General**:
   - Under **Actions permissions**, select **Allow all actions and reusable workflows** (or allow local + GitHub-verified actions) and click **Save**.
   - Under **Workflow permissions**, select **Read and write permissions** (required so `GITHUB_TOKEN` can create Releases and upload installers — matches `permissions: contents: write` in `.github/workflows/release.yml`).
   - Click **Save**.

### 2. Version Sync Checklist (Before Tagging)

Keep the version number identical across all **7 versioned files** before creating a release tag (for example, `1.0.105`):

1. `package.json` (`"version"`)
2. `src-tauri/Cargo.toml` (`version`)
3. `src-tauri/tauri.conf.json` (`"version"` and window `"title"`)
4. `src/types/studio.ts` (`APP_VERSION`)
5. `index.html` (`<title>`)
6. `src/App.tsx` (startup log & `appVersion`)
7. `DEVELOPER_GUIDE.md` (latest version history entry)

> Tip: `tauri-apps/tauri-action@v0` reads the version from `src-tauri/tauri.conf.json` / `package.json` to name the release `AI Film Studio Pro v__VERSION__` and tag `v__VERSION__`, so the Git tag must match (e.g., `v1.0.105`).

### 3. Trigger an Automatic Release (Push a `v*` Tag)

Run these commands from the project root:

```bash
# 1. Stage & commit your versioned changes
git add .
git commit -m "Release v1.0.105"
git push origin main

# 2. Create the release tag (MUST start with lowercase "v")
git tag v1.0.105

# 3. Push the tag to trigger GitHub Actions
git push origin v1.0.105
```

### 4. Manual Trigger (`workflow_dispatch`, Without Pushing a Tag)

1. Open your GitHub repo → **Actions** tab.
2. Select **`Build & Release Multi-Platform (Desktop + Web PWA)`** from the left sidebar.
3. Click **Run workflow** → choose branch (`main`) → click **Run workflow**.

### 5. What Builds Automatically (`fail-fast: false`)

Because `fail-fast: false` is enabled, if one OS fails, the other platforms still finish and publish:

| Runner / Job | Target / Output | Bundled Extras |
| :--- | :--- | :--- |
| `macos-latest` | `aarch64-apple-darwin` (Apple Silicon `.dmg`) | Static `ffmpeg` + `ffprobe` (evermeet.cx) |
| `macos-latest` | `x86_64-apple-darwin` (Intel `.dmg`) | Static `ffmpeg` + `ffprobe` (evermeet.cx) |
| `ubuntu-22.04` | `x86_64-unknown-linux-gnu` (`.deb` / `.AppImage`) | Static `ffmpeg` + `ffprobe` (BtbN) + WebKitGTK deps |
| `windows-latest` | `x86_64-pc-windows-msvc` (`.msi` / `.exe`) | Static `ffmpeg.exe` + `ffprobe.exe` (BtbN) |
| `ubuntu-latest` (`build-web-pwa`) | `dist/` uploaded as artifact **`ai-film-studio-web-pwa`** | Mobile-responsive Web / PWA bundle |

### 6. Monitor Builds & Download Installers

- **Live build logs**: GitHub → **Actions** → click the running workflow for `v1.0.105`.
- **Desktop installers**: GitHub → **Releases** → **`AI Film Studio Pro v1.0.105`**.
- **Web / PWA zip**: GitHub → **Actions** → completed workflow run → **Artifacts** → **`ai-film-studio-web-pwa`**.

### 7. Troubleshooting Common Release Errors

- **Workflow does not start on push**: Normal commits to `main` do not trigger a release — you must push a tag starting with `v` (e.g., `git push origin v1.0.105`).
- **`403 Forbidden` / `Resource not accessible by integration`**: Re-check **Settings → Actions → General → Workflow permissions → Read and write permissions** and re-run the failed job.
- **Need to re-use / fix a tag after a failed release**:
  ```bash
  # Delete local & remote tag, fix code, then re-tag
  git tag -d v1.0.105
  git push origin :refs/tags/v1.0.105
  git tag v1.0.105
  git push origin v1.0.105
  ```
- **Wrong version shown in Release title**: Ensure `package.json`, `src-tauri/Cargo.toml`, and `src-tauri/tauri.conf.json` all match the exact tag number without a `v` prefix (e.g., `1.0.105`).

### v1.0.105 — GitHub Actions Activation & Tag-Based Release Guide
- Added step-by-step **GitHub Actions Activation & Tag-Based Release Guide** to `DEVELOPER_GUIDE.md` covering workflow permissions (`Read and write permissions`), the 7-file version sync checklist, `v*` tag push commands, manual `workflow_dispatch`, matrix build targets (`macOS ARM64/x64`, `Ubuntu Linux`, `Windows`, `Web PWA`), and common troubleshooting steps (re-tagging, `403`, missing `v` prefix).
- Synced version `1.0.105` across all 7 versioned project files.

### v1.0.106 — Story Studio Shot Reordering, Active Highlight & Insert-After
- Added **Active Shot Highlighting** (`activeSceneId`) in `StoryStudioView.tsx`: clicking, focusing, editing, dragging, moving, or adding a shot highlights it with a crisp teal ring, active badge, and smooth scroll-into-view.
- Added **Shot Reordering** via both **↑ / ↓ (`ArrowUp` / `ArrowDown`) buttons** and **HTML5 Drag-and-Drop (`GripVertical` handle)** with automatic `sceneNumber` re-indexing and live Master Storyboard sync.
- Upgraded **Add Shot / Add Shot After (`+ After` / `নতুন শট (পরে)`)** so every new shot inserts **immediately after** the currently highlighted/selected shot (inheriting its `shotNumber` and `location`), then automatically focuses and highlights the new shot.

### v1.0.107 — Remove Drag-and-Drop on Story Studio Shots (Keep ↑/↓ Only)
- Removed `GripVertical` drag handle and HTML5 drag-and-drop reordering from `StoryStudioView.tsx` so editing and selecting text inside shots is completely friction-free.
- Preserved clean **↑ / ↓ (`ArrowUp` / `ArrowDown`)** reorder buttons, **Active Shot Highlighting** (`ACTIVE` / `অ্যাক্টিভ`), and **Insert After (`+ After` / `নতুন শট (পরে)`)**.

### v1.0.108 — Unified Content Safety / Overwrite Confirmation Guard
- Added lightweight reusable **`src/utils/contentGuard.ts`** (`confirmOverwrite`, `hasMeaningfulText`) showing clear bilingual (`EN`/`বাংলা`) Yes/No confirmations whenever existing work could be overwritten.
- **Film Concept (`AudienceFlowView.tsx` + `App.tsx`):** Clicking **Expand into Shots in Story Studio →** no longer silently wipes existing Story Studio shots or AI-built `shotDivisions`. Clicking **Cancel** keeps every existing shot/dialogue untouched and opens Story Studio safely. **Build Storyline & Scene Plan** also confirms before replacing an existing scene plan.
- **Story Studio (`StoryStudioView.tsx`):** **All (N)** confirms before replacing existing shots & dialogues.
- **Image Generation (`ImageGenStudio.tsx`):** AI prompt rewrite confirms before overwriting a user-edited prompt.
- **Audio Studio (`AudioStudioView.tsx`):** Deleting an existing audio track asks for confirmation first.

### v1.0.109 — Fix `AudioStudioView.tsx` TypeScript Syntax Error
- Fixed missing opening/closing braces (`onClick={() => { ... }}`) on the delete-track confirmation handler in `src/components/AudioStudioView.tsx:998` (`TS1005`).

### v1.0.110 — Book Publishers Target Language Selector (27+ Languages + Custom)
- Added a persisted **Book Language Selector (`BOOK_LANGUAGE_OPTIONS`)** in `src/components/BookPublishers.tsx` header (`afas_book_lang_v1` / `afas_book_lang_custom_v1`) covering Bengali, Hindi, English, Assamese, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia, Urdu, Spanish, French, German, Portuguese, Italian, Arabic, Japanese, Korean, Chinese, Russian, Turkish, Thai, Vietnamese, Indonesian, and **Custom Language** input.
- Enforced **`STRICT BOOK LANGUAGE LOCK`** inside both **Story Book** (`handleGenerateStoryPageWithLlm`) and **Comic Book** (`handleGenerateComicPanelWithLlm`) LLM prompts so reader-facing prose/dialogues/bubbles are strictly generated in the selected language (even from mixed-English source scenes), while keeping image/illustration prompts 100% English.
- Added `confirmOverwrite` Content Safety check before rewriting an existing Story Book page.

### v1.0.111 — Preserve Comic Panel Title on Auto-Panel (LLM)
- Locked `activePanel.title` inside `handleGenerateComicPanelWithLlm` (`src/components/BookPublishers.tsx`): clicking **Auto Panel (LLM)** now updates only `caption`, `speech`, `sfx`, and English `scenePrompt` (`imagePromptEn`), leaving the user's panel title completely intact. Manual title editing remains unchanged.

### v1.0.112 — Clean Production-Bible Entities & Auto-Injected Sheet Details in ImageGenStudio
- Fixed `parseCharacters` and `parseLocations` in `src/components/ImageGenStudio.tsx`: when **Production Bible** cards (`characterCards`, `environmentCards`) exist, only those clean deduplicated entity names appear as chips (eliminating comma-split description fragments like `12` bogus character pills for a 2-character story).
- Auto-injected full structured card details (`ageBuild`, `wardrobe`, `personality`, `visualSignature` for Characters; `timeOfDay`, `weatherMood`, `lightingDetails` for Backgrounds; `materialColor`, `conditionEra`, `usedBy` for Hero Props) directly into the generated prompt when selecting any entity.

### v1.0.113 — Scene Division Plan Edit, Delete, Reorder (↑/↓) & Add Scene
- Added full inline management to **Scene Division Plan** cards in `src/components/AudienceFlowView.tsx`:
  - **Inline Edit (`Pencil` / `Done`):** Edit `act` (title), `beat` (description), `camera`, `durationSec`, and `suggestedScenes` right inside the card.
  - **Delete (`Trash2`):** Remove duplicate or unwanted scenes with `confirmOverwrite` safety prompt.
  - **Reorder (`ArrowUp` / `ArrowDown`):** Move scenes up/down cleanly (no drag-and-drop) with automatic `shotNumber` and cumulative `timecode` recalculation (`recalcShotDivisions`).
  - **Add Scene (`+ Add Scene` header button & `+` inline insert-after):** Insert a new scene right after the active card (auto-highlighted & opened in Edit mode).

### v1.0.114 — Fix Tauri WKWebView Silent Delete/Overwrite Block (Custom Confirm Modal)
- Replaced `window.confirm()` inside `src/utils/contentGuard.ts` with a lightweight, cross-platform **custom in-DOM confirmation modal** (`Promise<boolean>`, supports `Confirm`/`Cancel`, `Escape`/`Enter`, backdrop dismiss, and red `danger` styling for deletes).
- Fixes the bug in **Tauri v2 macOS WKWebView** where `window.confirm()` silently returned `false` and blocked **Delete Scene**, **Rebuild Scene Plan**, **Overwrite Story Studio Shots**, **Delete Audio Track**, **Rewrite Story Book Page**, and **Rewrite Image Prompt**.
- Updated all 6 callers (`AudienceFlowView.tsx`, `App.tsx`, `StoryStudioView.tsx`, `AudioStudioView.tsx`, `BookPublishers.tsx`, `ImageGenStudio.tsx`) to `await confirmOverwrite(...)`.

### v1.0.115 — Universal Delete Confirmation Guard Across All Studios
- Added Tauri-WKWebView-safe `await confirmOverwrite(true, { ..., danger: true })` confirmations to every remaining unguarded delete handler:
  - **`StoryStudioView.tsx`:** `removeScene` (shots) & `removeDialogue` (dialogue lines)
  - **`BookPublishers.tsx`:** `handleDeleteStoryPage`, `handleDeletePanel`, & `handleDeleteBubble`
  - **`CostTrackerView.tsx`:** `removeLedger` (spend ledger entries)
  - **`VideoEditorView.tsx`:** `removeMediaAsset` (imported media)

### v1.0.116 — Day / Night Mode Adaptive Content Safety Modal
- Updated `src/utils/contentGuard.ts` to auto-detect Day (`html.light`) vs Night (dark) mode (including `Auto` OS theme mode).
- Day Mode renders a crisp white card, soft frosted backdrop, dark high-contrast typography, and matching Cancel/Confirm buttons; Night Mode preserves the dark-slate/teal styling.

### v1.0.117 — Scene-Wise Collapsible Story Studio, Full-Width Visual Prompt, AI Quick Actions & Live Storyboard Sync
- Grouped shots in `src/components/StoryStudioView.tsx` by **`shotNumber` (`SCENE 1`, `SCENE 2`, ...)** with collapsible **Expand / Collapse** group headers, **`Expand All / Collapse All`** buttons, shot counts, total duration, and inline **`+ Add Shot`** per scene.
- Improved shot editor layout: **`Location | Camera Move`** (row 1) + full-width resizable **`Visual Prompt` `<textarea rows={3}>`** (row 2).
- Added beginner-friendly preset dropdowns & datalists (while keeping manual typing open): **14 Camera Move Presets** (EN + বাংলা hints), **9 Visual Cue Presets**, **14 Emotion/Tone Presets**, and **Production Bible Speaker/Environment `<datalist>` suggestions**.
- Added **`✨ AI` Quick Action dropdown** per shot card (*Polish Visual Prompt (EN)*, *Suggest Camera Move*, *Polish Dialogue*, *Split into 2 Sub-Shots*) protected by `confirmOverwrite`.
- Added live **Master Storyboard highlight & smooth auto-scroll** (`.storyboard-active-shot` styled for both Day and Night modes in `src/index.css`).

### v1.0.118 — Story Studio Shot Card Layout Polish (Zero Overflow)
- Moved **`AI Quick Action`** dropdown out of the crowded shot title bar and placed it cleanly beside **`Location`** (row 1: `Location` | `AI Quick Action`), so shot title, `↑/↓`, `+ After`, `Dur`, and `Trash` always fit with zero overlap or clipping.
- Gave **`Camera Move`** its own full-width row (row 2) with manual input on the left and a **preset selector that stays active/selected** on the right when matching a preset (shows `Custom / Pick preset...` only for custom text).
- Kept **`Visual Prompt`** full-width resizable `<textarea>` (row 3) with duplicate-safe additive **`+ Add Visual Cue`** picker.

### v1.0.119 — Fix Day-Mode Text Highlighter (`::selection` & `<mark>`) Contrast
- Removed hardcoded dark-mode `selection:bg-teal-500/30 selection:text-teal-100` from `index.html` body (which caused selected text in Day Mode to appear nearly invisible pale mint on light teal).
- Added high-contrast **`::selection`** and **`<mark>`** rules in `src/index.css` so selected text is crisp dark slate (`#0f172a`) on soft teal (`#99f6e4`) in **Day Mode**, and bright crisp white (`#f8fafc`) on translucent teal in **Night Mode**.

### v1.0.121 — Story-First AI Visual Prompt Generation (Scene Title, Location & Dialogue)
- Updated `handleQuickAiShotAction` in `src/components/StoryStudioView.tsx` to build a **Story-First Context (`storyFirstCtx`)** anchored strictly on: **Parent Scene Title (`act`), Scene Beat, Shot Title, Location, matched Character Sheet details, Camera Move, and Dialogue & Emotions**.
- Excluded the old/placeholder `visualPrompt` when running **`Polish Visual Prompt (EN)`** and **`Suggest Camera Move`** so the LLM generates fresh, meaning-accurate English visuals instead of repeating generic placeholder text.
### v1.0.152
- **AI Look / Wardrobe Override Generator (`StoryStudioView.tsx`)**: Added **`suggest_look`** action to `handleQuickAiShotAction`, added **Suggest Look / Wardrobe (AI)** (`Look / Wardrobe সাজেস্ট (AI)`) to the **AI Quick Action** dropdown, and added a compact **`✨ AI Look`** (`✨ AI লুক`) button inside every shot's **Look / Wardrobe Override** row. Uses shot title, parent scene beat, location, matching Production Bible environment/character locks, existing Scene/Shot look overrides, character motion, dialogues, and neighboring shots to generate a concise English look/wardrobe line with Undo support.
- **Version Sync**: Bumped all 7 versioned files to `v1.0.152`.
### v1.0.153
- **Complete Day Mode (`html.light`) Color & Contrast Fixes (`src/index.css`)**: Added high-contrast Day Mode overrides for `purple`, `fuchsia`, `pink`, `indigo`, `sky`, `cyan`, `rose`, `emerald-950`, `teal`, and `amber` text/badges/borders/buttons (fixing the washed-out **`✨ AI Look`** button, **`Look / Wardrobe Override`** label, Scene Look bar, and select dropdowns). Switched Master Storyboard `<pre>` prompt blocks in Day Mode from pitch-dark `#0f172a` to soft light-slate `#eaeef3` with `#0f172a` text and `#cbd5e1` border, and protected solid `/85` buttons with white text.
- **Version Sync**: Bumped all 7 versioned files to `v1.0.153`.
### v1.0.154
- **Dialogue Flow Up/Down Reorder (`StoryStudioView.tsx`)**: Added `moveDialogue(sceneId, dialogueId, "up" | "down")` and compact **`↑` / `↓`** reorder buttons stacked cleanly beside the delete button on every Dialogue Flow line (no drag-and-drop). Automatically disabled at first/last position, updates Master Storyboard live, and works with global `Ctrl+Z`/`Ctrl+Y` Undo/Redo.
- **Version Sync**: Bumped all 7 versioned files to `v1.0.154`.
### v1.0.155
- **Strict Per-Character Look / Wardrobe Continuity (`storyboard.ts`, `StoryStudioView.tsx`)**:
  - Added `extractCharacterLookClause()` in `src/utils/storyboard.ts` and updated `resolveEffectiveCharacter()` so character-scoped overrides (`Piyali: ... | Ashok: ...` or `Piyali: ...`) ONLY apply to the matching character — fixing the cross-contamination bug where one character's override leaked onto another character in Master Storyboard `[Bible Lock: ...]` prompts.
  - Upgraded **`✨ AI Look`** (`suggest_look`) in `StoryStudioView.tsx` to walk backward across prior shots, pull each character's exact last-established look (previous shot > Scene Look > Production Bible), enforce strict continuity (never randomly changing/resetting outfits across consecutive shots), output cleanly labeled `Name: ... | Name2: ...` clauses, and raise the length cap from `260` to `420` chars.
- **Version Sync**: Bumped all 7 versioned files to `v1.0.155`.
### v1.0.156
- **Smart & AI Shot / Scene / Full-Storyboard Duration Calculator (`storyboard.ts`, `StoryStudioView.tsx`, `AudienceFlowView.tsx`)**:
  - Added `estimateShotDurationSec()`, `formatMmSs()`, and `recomputeShotDivisionsTiming()` in `src/utils/storyboard.ts` factoring dialogue word count, speaking pace (BN/HI `1.85` wps vs EN `2.35` wps), emotional pauses, acting beats, and camera/visual floors.
  - Added **`⏱ Auto Time (Xs)`** right inside every **Dialogue Flow** header (updates shot duration + syncs Scene Division total), **`Suggest Duration (AI)`** (`suggest_duration`) in the **AI Quick Action** dropdown (LLM-calculated shot timing), **`⏱ Time (MM:SS)`** inside every **Scene Group header** (calculates every shot inside that scene & syncs total), and **`⏱ Calc All Time (MM:SS)`** in the top **Story Studio** toolbar (calculates all shots & recomputes every Scene Division's total duration and sequential `MM:SS - MM:SS` timecode).
  - Updated **Film Concept → Basic Storyline Preview / Scene → Shot Roadmap** (`AudienceFlowView.tsx`) to show the live grand total duration (`MM:SS (Xs)`) and per-scene duration (`Xs`).
- **Version Sync**: Bumped all 7 versioned files to `v1.0.156`.
### v1.0.157
- **Build Fix (`StoryStudioView.tsx`)**: Replaced `group.scenes.reduce(...)` with `group.totalDur` on the per-scene **`⏱ Time`** button, resolving all 6 `TS2339`/`TS7006` errors from `v1.0.156`.
- **Version Sync**: Bumped all 7 versioned files to `v1.0.157`.
### v1.0.158
- **Double-Line Scene Header & AI Scene Look Generator (`StoryStudioView.tsx`)**:
  - Redesigned the **Scene Group header** into a spacious **2-row layout**: Row 1 displays the full wrapping Scene Title (`SCENE X`) + shot count/duration pill without truncation; Row 2 holds the action toolbar (**`⏱ Time`**, **`👗 Scene Look`**, **`Collapse All`**, **`+ Add Shot`**).
  - Added **`✨ AI Scene Look`** (`handleGenerateSceneLook`) inside the **`👗 Scene Look`** bar to generate continuous, **non-overlapping per-character** (`Name: ... | Name2: ...`) scene-wide wardrobe & character visualization locked to prior scenes/shots and the Production Bible.
- **Version Sync**: Bumped all 7 versioned files to `v1.0.158`.
### v1.0.159
- **Single-Line Scene Look Bar Polish (`StoryStudioView.tsx`)**: Kept the **Scene Look Override** bar strictly on one clean horizontal line (`flex-nowrap`) so **`Clear`** never wraps below, and shortened the AI generator button label to compact **`✨ AI`**.
- **Version Sync**: Bumped all 7 versioned files to `v1.0.159`.
### v1.0.160
- **Manual Scene Look Refinement & Auto-Seed from Previous Scene's Last Shot (`StoryStudioView.tsx`)**:
  - Opening an empty **`👗 Scene Look`** bar now automatically pre-fills the **previous scene's last shot `lookOverride`** (falling back to the previous scene's `Scene Look`) as the starting continuity baseline.
  - Upgraded **`✨ AI`** (`handleGenerateSceneLook`) into two clear modes:
    - **Refine Manual Input**: When the user has manually written a Scene Look (in Bengali, Hindi, or rough English), AI analyzes and preserves 100% of those manual details and polishes them into crisp, non-overlapping English `Name: ... | Name2: ...` format.
    - **Continue from Prior Scene**: When empty, AI starts strictly from the previous scene's last shot look and adjusts only what the current scene requires.
- **Version Sync**: Bumped all 7 versioned files to `v1.0.160`.
### v1.0.161
- **Compact Collapsed Scene Header & Left-Aligned Expanded Toolbar (`StoryStudioView.tsx`)**:
  - **Collapsed Scene**: Renders strictly on **1 clean line** maximizing title width, showing only compact right-side badges (`N shots · Xs`, `⏱ MM:SS`, and `👗 Look` when set) — hiding the action toolbar while collapsed.
  - **Expanded Scene**: Shows the full wrapping Scene Title on Row 1 and aligns the Row 2 action toolbar (**`⏱ Time`**, **`👗 Scene Look`**, **`Collapse All / Expand All`**, **`+ Add Shot`**) starting from the **left** (`justify-start`).
- **Version Sync**: Bumped all 7 versioned files to `v1.0.161`.
### v1.0.162
- **Serial AI Assistant Dropdown + Location Action + Manual-First Priority Rule (`StoryStudioView.tsx`)**:
  - Reordered the **`✨ AI Assistant...`** dropdown to match the exact top-to-bottom Shot Card layout: **`1. Shot Title`** → **`2. Location`** (NEW!) → **`3. Camera Move`** → **`4. Character Motion`** → **`5. Look / Wardrobe`** → **`6. Visual Prompt (EN)`** → **`7. Dialogue Flow`** → **`8. Duration Time`** → **`✂ Split into 2 Sub-Shots`**.
  - Added `priorityRule(fieldName, manualText)` across all AI shot actions so manually written text is ALWAYS treated as primary authority and improvised/polished first (including BN/HI/rough EN notes), while empty fields automatically infer continuous values from neighboring shots, parent scene, and Production Bible.
- **Version Sync**: Bumped all 7 versioned files to `v1.0.162`.
