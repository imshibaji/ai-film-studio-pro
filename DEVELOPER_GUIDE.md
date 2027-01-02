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
### v1.0.163
- **Shot-Scoped AI Look / Wardrobe Generator (`StoryStudioView.tsx`)**: Updated **`✨ AI Look`** (`suggest_look` / `5. Look / Wardrobe (AI)`) to describe ONLY the particular shot's own content, location, lighting, situation, dialogue, and cast — removing previous/next shot carryover and forbidding meta-notes like `"implied/in transition"` while keeping manual-first priority and non-overlapping `Name: ... | Name2: ...` formatting.
- **Version Sync**: Bumped all 7 versioned files to `v1.0.163`.
### v1.0.164
- **Global Canonical Scene → Shot Ordering Across All Modules (`App.tsx`)**: Computed `orderedScenes = useMemo(() => sortScenesByParentGroup(scenes), [scenes])` and passed it to **Story Studio**, **Image Generation**, **Audio Studio**, **Video Gen Studio**, **Book Publishers**, and **Video Editor** — fixing out-of-order shot lists where newly added shots in earlier scenes appeared after later scenes.
- **Book Publishers Night/Day Reading Preview + Always-Day Print (`BookPublishers.tsx`, `src/index.css`)**: Added `.book-preview-sheet` so the right-hand reading page renders comfortably in **Night Mode** on screen, warm paper in **Day Mode** (`html.light`), and **always pure white Day Mode when printing to PDF (`@media print`)**.
- **Version Sync**: Bumped all 7 versioned files to `v1.0.164`.
### v1.0.165
- **Persistent Full-Book Title & Content Translation (`BookPublishers.tsx`)**:
  - Added persistent per-language translation cache (`afas_book_translations_v1` in `localStorage` + `04_books/translations.json` on disk via `scheduleDiskJsonWrite`) keyed by `${lang}::${page.id}`.
  - Added **`🌐 Translate` / `✓ Saved`** button on every page editor (translates both **Title** and **Content** into the selected `BOOK LANG` and saves permanently — switching back to that language reloads cached translations automatically without re-translating).
  - Added **`🌐 Translate All (X/Y)`** button in the top bar to batch-translate all untranslated pages/chapters while automatically skipping already-saved pages and saving incrementally after every page.
- **Version Sync**: Bumped all 7 versioned files to `v1.0.165`.
### v1.0.166
- **Per-Language Book, Comic & Translation Folder Persistence (`BookPublishers.tsx`)**:
  - Story Book, Comic Book, and translations now automatically save into dedicated per-language folders on disk:
    - `06_storybook_flipbook/{lang}/storybook_pages.json`
    - `06_storybook_flipbook/{lang}/flipbook_pages.json`
    - `06_storybook_flipbook/{lang}/translations.json` (language-scoped entries only)
  - Preserves root backward-compatible files (`06_storybook_flipbook/storybook_pages.json`, `flipbook_pages.json`, and `04_books/translations.json`).
- **Version Sync**: Bumped all 7 versioned files to `v1.0.166`.
### v1.0.186
- **Book Publishers Chapter → Shot Hierarchy, Navigation & Per-Chapter Translation (`BookPublishers.tsx`)**:
  - Updated **`Build Chapters (Scene → Chapter)`** and **`Convert All Shots → Separate Pages`** to preserve **every individual shot** under its parent Chapter (`chapterNumber`, `chapterTitle`, `shotLabel`) using deterministic stable IDs (`ch-${chNo}-shot-${sc.id}`) instead of merging shots into random-ID blobs.
  - Upgraded the left-hand **`PAGES`** list into a collapsible **Chapter → Shot tree** (`CH 1 → S1, S2...`) showing saved translation progress (`X/Y`) and a per-chapter **`🌐`** Translate button that translates & saves every untranslated shot inside that chapter without overlap.
  - Updated the right-hand Book Preview header to display **`CH X · Shot Y`** alongside **`Page / Total`** so **`Prev / Next`** walks cleanly through every shot inside each chapter.
- **Version Sync**: Bumped all 7 versioned files to `v1.0.167`.

### v1.0.168 (2026-12-30)
- **Fix (`TS17001`)**: Merged duplicate `title` attribute on the Book Language selector container in `src/components/BookPublishers.tsx` so `npm run build` / `tauri build` compiles cleanly.
- Verified zero remaining duplicate JSX attributes across all `src/**/*.tsx` files.

### v1.0.169 (2026-12-30)
- **Book Publishers Single-Line Shot Editor Toolbar**: Converted the `Page X Editor` header row in `src/components/BookPublishers.tsx` to a strict `flex-nowrap` single line (`P1`, compact `Img:` dropdown, `🌐 Translate` / `✓ Saved`, `💾 Save`, and compact `✨ AI`) with zero line wrapping.
- **Manual Shot Translation Auto-Save & Explicit Save**: Editing a shot's title or paragraph manually now debounced auto-saves to the active language's translation store and disk JSON (`06_storybook_flipbook/{lang}/`), alongside an explicit `Save` button with green `Saved` flash confirmation.

### v1.0.170 (2026-12-30)
- **Scene Title → Chapter Name Mapping in Book Publishers**: Passed `shotDivisions` from `src/App.tsx` into `src/components/BookPublishers.tsx` and added `resolveSceneChapterTitle(chNo)` so Chapter names always display the actual **Scene title** (`div.act`, e.g., `Story Plot`, `Opening & World`) instead of the first shot's title.
- **Hierarchy & Preview Sync**: Updated `groupedBookChapters`, `handleBuildChapterBookFromScenes`, `handleBuildChapterComicsFromScenes`, and the right-side Book Preview header (`CH X: <Scene Title> · Shot Y`) while keeping each individual **Shot title** as its page heading.

### v1.0.171 (2026-12-30)
- **Reload Original Shot from Story Studio**: Added a compact `↺` (`RotateCcw`) button in the single-line Book Publishers shot editor toolbar to restore any individual shot's original title, paragraph, and illustration prompt from Story Studio (with an in-app confirmation modal) and clear its saved translation for clean re-translation.
- **Removed Redundant Book Conversion Buttons**: Replaced the two duplicate buttons (`Build Chapters (Scene → Chapter)` & `Convert All Shots → Separate Pages`) with one clean `Sync All Shots from Story` button that preserves saved translations and Chapter (Scene Title) hierarchy.

### v1.0.172 (2026-12-30)
- **Comic Book Chapter → Shot Serialization**: Replaced the flat pill bar & slide list in Comic Book mode (`src/components/BookPublishers.tsx`) with the same collapsible `Chapter (Scene Title) → Shot` tree used in Story Book, with deterministic IDs (`cp-ch-<chNo>-shot-<sceneId>`), one clean `Sync All Comic Slides` button, and `CH X: <Scene Title> · Shot Y` preview header + Night/Day theme support (`book-preview-sheet`).
- **Draggable Comic Bubbles**: Made all Speech, Thought, Caption, and SFX/Shout bubbles directly draggable inside the right-side comic panel preview using Pointer Events (`setPointerCapture`, clamped `8%–92%`, live `X%, Y%` badge while dragging, auto-saved to `06_storybook_flipbook/{lang}/flipbook_pages.json`) while keeping all quick-position preset buttons.

### v1.0.173 (2026-12-30)
- **Image Provider/Model Selector & Per-Shot Save/Copy/Generate**: Added an Image Provider + Model `<select>` dropdown (`afas_book_img_provider_v1`) plus explicit `Save` (with green `Saved` flash writing directly to `06_storybook_flipbook/{lang}/`) alongside `Generate Art` and `Copy` inside both Story Book and Comic Book per-shot prompt drawers (`src/components/BookPublishers.tsx`).
- **Story Book → Comic Book Prompt Pull**: `Sync All Comic Slides` now prioritizes each shot's saved Story Book `motionPrompt` (appending `no text, no speech bubbles` if missing), and added a `↙ Story Prompt` button inside every Comic panel's art prompt drawer to pull the saved Story Book prompt on demand.

### v1.0.174 (2026-12-30)
- **Per-Language Comic Book Translation & Folder Structure**: Added `comicTranslations` store (`afas_comic_translations_v1` + `06_storybook_flipbook/{lang}/comic_translations.json`) and a single-line Comic Panel Editor toolbar (`P#`, `🌐 Translate` / `✓ Saved`, `💾 Save`, `✨ AI`) that translates each panel's title and all speech/thought/caption/shout bubbles into the selected Book Language while auto-restoring on language switch.
- **Per-Language Images Folder Persistence**: Generated or uploaded Story Book & Comic Book images now auto-save into `06_storybook_flipbook/{lang}/images/` (`images_manifest.json`, `story_images.json`, `comic_images.json`).
- **Night/Day Mode & Print PDF Verification**: Confirmed `.book-preview-sheet` renders dark slate Night Mode on screen by default in both Story Book and Comic Book, warm paper in Day Mode (`html.light`), and always prints pure white Day Mode PDF (`@media print`).

### v1.0.175 (2026-12-30)
- **Sidebar Navigation Order**: Moved `Book Publishers` directly beneath `Story Studio` in `src/components/Sidebar.tsx`, followed by `Image Generation`, `Audio Studio`, `Video Gen Studio`, and `Video Editor`.

### v1.0.176 (2026-12-30)
- **Strict Single-Shot & Pure-Language Lock (Story Book Translate + AI)**: Added `findOriginalSceneForPage()` (fixes index mismatch when pulling source shot data) and `buildStrictSingleShotRules(targetLang)` in `src/components/BookPublishers.tsx` enforcing 4 rules across both `translateSinglePageViaLlm` and `handleGenerateStoryPageWithLlm`: (1) single-shot scope only, (2) 100% pure target language native script with zero stray English/Hindi words or meta-labels, (3) vivid environment & scenery prose with zero camera jargon (`24mm`, `tilt-up`, `dolly-in`, etc.), and (4) exact dialogue–setting harmony.

### v1.0.177 (2026-12-30)
- **Full Field Parity in Master Storyboard (HTML & MD)**: Added **Character Motion / Acting / Pose** and **Look / Wardrobe** (resolving Shot Override → Scene Look → Global Production Bible fallback) right below Camera Move in `buildDetailedStoryboardMarkdown` (`src/utils/storyboard.ts`) so every shot field on the left Shot Editor matches 1-to-1 on the right Master Storyboard.

### v1.0.178 (2026-12-30)
- **Full LLM Language Selector in Story Studio**: Replaced the 4-button `Dialogue Lang` toggle in `src/components/StoryStudioView.tsx` with a 25+ global/Indian language dropdown + `Multi` + `Custom Language...` input (`afas_story_lang_v1`, `afas_story_lang_custom_v1`), matching Book Publishers.
- **Title & Dialogue Language Lock + English Image/Video Prompts**: `suggest_title` (`1. Shot Title`) and `polish_dialogue` (`7. Dialogue Flow`) now generate strictly in the selected Story/Dialogue Language native script, while Camera Move, Location, Character Motion, Look/Wardrobe, and Visual Prompt (`polish_visual`) remain 100% English — explicitly translating any non-English Title/Dialogue meaning into English for Image & Video generation prompts.

### v1.0.179 (2026-12-30)
- **Short Shot Details Field & Master Storyboard Sync**: Added `shotDetails?: string` to `StoryScene` (`src/types/studio.ts`), placed a compact 2-row **Short Shot Details** textarea directly beneath each Shot Title in `StoryStudioView.tsx` (above Location/Camera/Motion/Look/Visual Prompt, with Dialogue Flow at the bottom), and displayed **Shot Details** directly under each shot heading in Master Storyboard (`src/utils/storyboard.ts`).
- **One-Click `⚡ AI Fill All`**: Added `fill_all` to `handleQuickAiShotAction` (plus button beside `Short Shot Details` and option `⚡ 0. Fill All Fields (AI)` in the dropdown) to generate Location, Camera Move, Character Motion, Look/Wardrobe Override, Visual Prompt (all 100% pure English), and realistic Duration in one LLM call following Title + Short Shot Details + Dialogue Flow.

### v1.0.180 (2026-12-30)
- **One-Way Synchronized Scrolling (Left → Right ONLY)**: Scrolling the left **Shots & Dialogue Editor** smoothly syncs the right **Master Storyboard** (HTML or MD) proportionally; scrolling the right Master Storyboard NEVER moves the left panel (`StoryStudioView.tsx`).
- **Quick AI Action Bar Below Visual Prompt**: Added `⚡ AI Fill All`, `AI Visual Prompt`, `AI Look`, and `⏱ AI Time` directly below the `Visual Prompt` textarea so AI actions remain accessible even with long Dialogue Flows.
- **Strict `Short Shot Details` Authority**: Promoted `Short Shot Details` to **RULE #1** in both `fill_all` and `polish_visual` (overriding stale old `visualPrompt` text and translating non-English details into pure English), and anchored English `shotDetails` directly into both **Image / Keyframe Prompt** and **Video Generation Prompt** (`src/utils/storyboard.ts`).

### v1.0.181 (2026-12-30)
- **Fix (`TS1161` / `TS1128` / `TS1109`)**: Fixed the escaped regex literal `/^[\x20-\x7E\r\n\t]+$/` on `isAsciiDetails` in `src/utils/storyboard.ts` so `tsc && vite build` / `tauri build` compiles cleanly.

### v1.0.182 (2026-12-30)
- **Removed Scroll-Based Sync in Story Studio**: Disabled left-to-right scroll synchronization (`handleLeftEditorScroll`, `leftEditorScrollRef`, `storyboardPreRef`) and restored the natural shot-selection-only sync between the **Shots & Dialogue Editor** and **Master Storyboard**.

### v1.0.183 (2026-12-30)
- **Fixed-Header Scrollable Left Editor Card**: Wrapped the left **Shots & Dialogue Editor** in a sticky single card matching the right **Master Storyboard** height (`xl:sticky xl:top-3 xl:self-start`), keeping the toolbar (`Expand All`, `Collapse All`, `Calc All Time`, `Sync Bible → Shots`, `Story / Dialogue Lang`) pinned at the top while only the Scene/Shot list scrolls smoothly inside (`max-h-[calc(100vh-235px)] overflow-y-auto pr-1`). Both cards scroll independently.

### v1.0.184 (2026-12-30)
- **Scroll Container Top Border & Padding Polish**: Added a crisp `border-t border-slate-700/80 pt-3 pr-1.5` divider above the scrolling Scene/Shot list in **Shots & Dialogue Editor** and matching `border-t border-slate-700/80 pt-2.5` on **Master Storyboard** (`StoryStudioView.tsx`) so scrolling cards separate cleanly from the fixed headers.

### v1.0.185 (2026-12-30)
- **Always-Visible AI & Sync Loading Indicator**: Added a fixed floating status pill (`z-[9999]`, bottom-right) plus an inline spinning `Busy` badge in the **Shots & Dialogue Editor** header and spinning `Loader2` icons on active shot buttons (`StoryStudioView.tsx`) so AI loading/sync activity is always clearly visible regardless of scroll position.
- **Dark Mode Contrast & Visibility Boost**: Added dark-mode-only (`html:not(.light)`) contrast enhancements in `src/index.css` brightening muted slate labels, placeholders, card borders, and colored accent badges (teal/amber/purple/pink) without affecting Day Mode.

### v1.0.186 (2026-12-30)
- **Story Book Focus on Title + Short Shot Details + Motion + Look + Dialogue (No Camera Jargon)**: Updated `translateSinglePageViaLlm` and `handleGenerateStoryPageWithLlm` (`src/components/BookPublishers.tsx`) to pull `origScene.shotDetails`, `characterMotion`, `lookOverride` (with Scene Look fallback), and exact `dialogues` while explicitly omitting camera moves/angles/lens terms from the storybook prose.
- **Separate Prompt Translation & Decode Drawer (Not Printed)**: Added a collapsible **Prompt Translation & Decode** panel below the English Illustration Prompt drawer to translate **Visual Presentation**, **Image Generation Prompt**, and **Video Generation Prompt** into the selected Book Language (`afas_prompt_translations_v1` + `06_storybook_flipbook/{lang}/prompt_translations.json`), kept completely outside the printed story book body.
### v1.0.187 (2026-12-30)
- **TypeScript Build Fix (`TS18047`)**: Fixed 4 `'processStatus' is possibly 'null'` errors in `src/components/StoryStudioView.tsx` using optional chaining (`processStatus?.phase === "working"` and `processStatus?.message`) on the Shots & Dialogue Editor busy badge and the floating AI/sync loading status pill.
### v1.0.188 (2026-12-30)
- **Single-Line Compact Shots Editor Toolbar (`src/components/StoryStudioView.tsx`)**: Removed the redundant `+ Add Shot After` button from the top toolbar and condensed `Shots` (`শট এডিটর`), `Expand`, `Collapse`, `⏱ MM:SS` (Calc All Time), `Bible (N)` (Sync Bible → Shots), and the `Story / Dialogue Lang` dropdown onto one crisp `flex-nowrap` horizontal row with descriptive hover tooltips. Adjusted the inner scrolling container height to `max-h-[calc(100vh-205px)]`.
### v1.0.189 (2026-12-30)
- **Resilient LLM JSON Parser (`src/components/BookPublishers.tsx`)**: Fixed `JSON Parse error: Unterminated string` caused by local LLMs (e.g. Gemma) emitting raw newlines, trailing commas, unescaped quotes, or truncated JSON strings. Added `safeParseLlmJson()` (control-character repair, trailing comma stripping, closer balancing) and `extractLooseJsonField()` fallback recovery across all 4 Book Publishers LLM JSON handlers (Story Book translation, Prompt Translation & Decode, Comic Panel translation, and Comic Panel AI generation).
### v1.0.190 (2026-12-30)
- **Multi-Look Character Variants with Positive & Negative Cues (`src/types/studio.ts`, `src/components/ProductionBiblePanel.tsx`)**: Added `CharacterLookVariant` (`id`, `label`, `wardrobe`, `positiveNotes`, `negativeNotes`) to every Production Bible Character Card with quick-add presets (`Party Look`, `Bridal Look`, `Office Look`, `Social Look`, `Home / Casual`, `Nightwear`).
- **Scene-Level Details Inheritance & Character Look Attachment (`src/components/StoryStudioView.tsx`, `src/utils/storyboard.ts`)**: Added `sceneDetails?: string` on `ShotDivision` so one shared **Scene Details** note carries into every shot in that scene (AI generation context + Master Storyboard output + Image/Video prompts). Both Scene Look and per-shot Look / Wardrobe Override dropdowns now list all saved Character Look Variants (including positive & negative avoid rules) for one-click attachment.
### v1.0.191 (2026-12-30)
- **Strict Face/Identity Lock & Background Plate Lock (`src/components/ProductionBiblePanel.tsx`, `src/components/StoryStudioView.tsx`, `src/utils/storyboard.ts`)**: Enforced `KEEP EXACT SAME FACE/IDENTITY` (`ageBuild` + `visualSignature`) on every Character Look Variant attachment and added explicit `Identity lock` + fixed `Background Plate` continuity cues in Image/Keyframe and Video Generation prompts so changing looks (Party/Bridal/Office/Social) never changes the character's face or background.
- **Negative Traits Highlighted in Story Writing**: Clarified `negativeNotes` across UI labels, dropdown serialization, and AI prompt context so negative look traits/drawbacks/tensions are **actively highlighted and woven into story writing, acting, and dialogue** (replacing the misleading `Avoid:` wording).
### v1.0.192 (2026-12-30)
- **Optional Image Reference & Text-to-Image / Image-to-Image + Prompt Mode (`src/components/ImageGenStudio.tsx`)**: Added a clean mode switch (`Text → Image` | `Image → Image + Prompt`), optional reference image upload or project library picker with preview & clear, transformation `Strength` slider (`0.25–0.90`), and a `+ Add Character Look...` injector that pulls Production Bible base identity lock + Look Variants (Positive & Negative traits) straight into the prompt and sends `image` / `init_image` / `strength` in the generation payload.
### v1.0.193 (2026-12-30)
- **Custom Look Variant Creation (`src/components/ProductionBiblePanel.tsx`)**: Added a **`+ Custom Look`** button alongside preset look buttons so users can create any custom-named look variant per character.
- **Scene Details & Look Grounding in Story Studio (`src/components/StoryStudioView.tsx`)**: Renamed the scene header button to **`Details & Look`** (with `✓` indicator when either Scene Details or Scene Look is filled), added a **`+ Attach Env / Prop...`** dropdown directly inside **Scene Details** pulling Production Bible environments & hero props to reduce LLM hallucinations, injected **Hero Props Lock** into `handleQuickAiShotAction`, and changed per-shot Look dropdown selection to **append** multiple character looks cleanly (`|`) instead of overwriting.
### v1.0.194 (2026-12-30)
- **Single `Add Look` Button with Sample Look Dropdown (`src/components/ProductionBiblePanel.tsx`)**: Consolidated the 7 separate preset buttons into one clean **`+ Add Look`** button. Each look row now pairs a free-text Look Type input with a **`Samples...`** dropdown (`Party Look`, `Bridal Look`, `Office Look`, `Social Look`, `Home / Casual`, `Nightwear`, `Traditional / Festive`, `Travel / Outdoor`, `Formal / Court`, `Intimate / Bedroom`).
- **Scene & Shot Priority Keyword Attachments (`src/types/studio.ts`, `src/components/StoryStudioView.tsx`, `src/utils/storyboard.ts`)**: Added `attachedKeywords?: string[]` to both `ShotDivision` (Scene) and `StoryScene` (Shot) with removable tag chips and a grouped `+ Attach Keyword...` dropdown (Characters, Character Looks, Environments, Hero Props). Attached keywords automatically flow into **Text/AI generation, Image/Keyframe prompts, Video Generation prompts, and Audio/SFX ambience cues**.
### v1.0.195 (2026-12-30)
- **Removed Empty `Samples...` Dropdown (`src/components/ProductionBiblePanel.tsx`)**: Removed the name-only sample look dropdown inside Character Look Variant rows and widened the custom Look Type input so every look is defined directly with its real dress, positive, and negative traits (in Bengali or English).
- **Removed Generic Look Presets in Story Studio (`src/components/StoryStudioView.tsx`)**: Both the Scene Look and per-shot Look / Wardrobe Override dropdowns now show **only** story-specific Character Looks from the Production Bible (with a clear hint when none are saved yet), removing all generic presets.
- **Bengali → English Grounding Rule**: Strengthened the `fill_all` language lock so Bengali/non-English **Scene Details, Short Shot Details, Character Looks, Positive/Negative traits, Props, Environments, and Attached Keywords** are accurately translated into 100% pure English inside visual/technical fields without dropping any trait.
### v1.0.196 (2026-12-30)
- **Universal Multilingual → English Rule (`src/components/StoryStudioView.tsx`)**: Generalized the internal translation rule to cover **ANY non-English language** (not Bengali-only), converting all Scene Details, Short Shot Details, Character Looks, Positive/Negative traits, Props, Environments, and Attached Keywords into 100% pure English for visual/technical generation.
- **Separated Look Negative Traits vs. Graphical Negative Prompt (`src/components/ProductionBiblePanel.tsx`, `src/components/ImageGenStudio.tsx`, `src/utils/storyboard.ts`)**: Character Look **Advantages & Disadvantages/Negative Traits** are preserved and actively highlighted across **Story Writing, Image Generation, and Video Generation**, completely separated from the **Graphical Negative Prompt** (render artifacts only).
### v1.0.197 (2026-12-30)
- **Dedicated Technical Negative Prompts Across Image, Video & Audio (`src/components/VideoStudioView.tsx`, `src/components/AudioStudioView.tsx`)**: Clarified Video Generation's **`Graphical / Motion Negative Prompt`** and added a dedicated **`Audio Negative Prompt`** (default: `hiss, static noise, clipping, distortion, robotic artifacts, unwanted echo, abrupt cutoff`) in Audio Studio. All three technical negative fields apply **strictly to render/motion/audio artifacts** and remain completely separate from Character Look **Advantages & Disadvantages**, which are always preserved as character features.
### v1.0.198 (2026-12-30)
- **Pre-Filled Positive & Technical Negative Defaults (`src/utils/promptGuidelines.ts`, `ImageGenStudio.tsx`, `VideoStudioView.tsx`, `AudioStudioView.tsx`)**: Added customizable default **Positive Quality Cues** alongside the pre-filled **Negative Prompts** for Image/Graphics, Video, and Audio (all strictly separate from Character Look Advantages & Disadvantages).
- **Strict Timeline & Before-vs-After Causality Lock (`src/components/BookPublishers.tsx`, `src/components/StoryStudioView.tsx`)**: Enforced exact chronological order across Story Studio and Story Book Publishers so models never reverse *"before X / leaving for night-shift office"* into *"after X / returning home from work"*, while keeping Story Book prose completely free of technical/graphical negative prompt lists.
### v1.0.199 (2026-12-30)
- **TypeScript Import Fix (`src/components/AudioStudioView.tsx`)**: Added missing imports for `DEFAULT_AUDIO_POSITIVE_CUES` and `DEFAULT_AUDIO_NEGATIVE_PROMPT` from `../utils/promptGuidelines` (resolving `TS2552`). Verified matching imports in `ImageGenStudio.tsx` and `VideoStudioView.tsx`.
### v1.2.1 (2026-12-30)
- **Collapsible Characters & Look Variants (`src/components/ProductionBiblePanel.tsx`)**: Added independent collapse/expand toggles (`ChevronDown`/`ChevronRight`) on every **Character Card** (showing character name and look count badge when collapsed) and every **Look Variant** row (collapsing Positive & Negative detail inputs), plus tab-level **`Expand All`** / **`Collapse All`** buttons.
- **Version Milestone**: Moved release numbering sequence to **`v1.2.1`** (next: `v1.2.2`, `v1.2.3`, ...).
### v1.2.2 (2026-12-30)
- **Persistent Collapse States (`src/components/ProductionBiblePanel.tsx`)**: Saved Character (`afas_pb_collapsed_chars_v1`) and Look Variant (`afas_pb_collapsed_looks_v1`) expand/collapse states to `localStorage` so they stay exactly as left across tab switches and app restarts.
- **Exact Scroll Position Restoration (`src/App.tsx`, `src/components/StoryStudioView.tsx`)**: Flushed main tab scroll positions immediately on tab unmount and `beforeunload` with triple-stage restore (`rAF`, `120ms`, `320ms`), and persisted independent scroll positions for both Story Studio's left **Shots & Dialogue Editor** list (`afas_ss_left_scroll_v1`) and right **Master Storyboard** preview (`afas_ss_right_scroll_v1`).
- **Stricter Global Undo/Redo (`src/App.tsx`)**: Cleared stale redo history immediately when a fresh typing edit starts so Undo/Redo buttons always mirror every latest edit across Characters, Looks, Scene Details, Shot Details, Keywords, Book Publishers, Comics, Assets, and Timeline.
### v1.2.3 (2026-12-30)
- **TypeScript Build Fix (`TS17001`)**: Merged duplicate `ref` attributes on the HTML Master Storyboard preview container in `src/components/StoryStudioView.tsx` into a single callback ref updating both `storyboardPreviewRef` and `rightHtmlScrollRef`.

### v1.2.4 — Dual-Persona Look Profiles, Per-Line Dialogue Linking & Copy Prev Continuity
- **Persona-Ready Look Variants (`src/types/studio.ts`, `src/components/ProductionBiblePanel.tsx`)**: Added `poseAction`, `voiceStyle`, and `linkedProps` fields to every collapsible `CharacterLookVariant` card so one face-locked character identity can hold distinct dual roles (e.g., *Gangadhar* vs *Shaktimaan*, *Clark Kent* vs *Superman*) with their own signature pose, voice tone, and props.
- **Per-Line Persona / Look Linking (`src/components/StoryStudioView.tsx`, `src/utils/storyboard.ts`)**: Added `lookLabel` on `DialogueLine` and a compact `Persona / Look` dropdown inside each Dialogue Flow row (auto-fills `line.action` from the look's `poseAction` if blank, and `speaker` if blank). Passed `lookLabel` into AI `dialogueSummary` and Master Storyboard `Acting beats`.
- **One-Click `Copy Prev` Continuity (`src/components/StoryStudioView.tsx`)**: Added a `⏮ Copy Prev` button beside `AI Fill All` inside `Short Shot Details` to copy `location`, `lookOverride`, `characterMotion`, and merge `attachedKeywords` from the previous shot.
- **Type Safety**: Extended `updateDialogue` field union type in `StoryStudioView.tsx` to include `"lookLabel"`.

### v1.2.5 — Cleaner Dialogue Flow & Shot UI
- **Removed Per-Line Language Dropdown (`src/components/StoryStudioView.tsx`)**: Dropped the redundant `বাংলা / हिन्दी / EN / Multi` language `<select>` from every Dialogue Flow row (global Story Studio language lock already governs dialogue language) and rebalanced the row grid (`Speaker 3 + Persona/Look 3 + Emotion 2 + Motion/Acting 4 = 12`).
- **Speaker Dropdown (`src/components/StoryStudioView.tsx`)**: Replaced the free-text Speaker input with a clean `<select>` containing **`Narrator`** plus every character from the Production Bible (`audience.characterCards`), preserving any legacy custom speaker value if present.
- **Removed Redundant Shot-Level Motion & Look Override Blocks (`src/components/StoryStudioView.tsx`)**: Removed the duplicate shot-level `Character Motion / Acting / Pose` and `Look / Wardrobe Override` UI rows now that Persona/Look and Motion/Acting live directly per line inside Dialogue Flow, while **keeping** the shot-level **`+ Attach Shot Keyword...`** (Tags / Props / Environment / Character / Look) chip bar right inside every shot.

### v1.2.6 — Character-Scoped Personas, Cleaner AI Menu & Reordered Shot Editor
- **Removed `Character Motion (AI)` & `Look / Wardrobe (AI)` from AI Menu (`src/components/StoryStudioView.tsx`)**: Dropped both obsolete shot-level entries from `AI Assistant...` (renumbered `1`–`6` + `Split into 2 Sub-Shots`) and removed the redundant `AI Look` pill button under Visual Prompt.
- **Character-Scoped `Persona / Look` Dropdown (`src/components/StoryStudioView.tsx`)**: Filtered each Dialogue Flow line's `Persona / Look` `<select>` to show **only** the looks created for the selected `Speaker` character (showing clean look names, disabled for `Narrator`, auto-clearing `lookLabel` when switching to a different speaker, and keeping any legacy look value intact).
- **Reordered Shot Editor (`src/components/StoryStudioView.tsx`)**: Moved **`Dialogue Flow`** directly below `+ Attach Shot Keyword...`, and moved **`Visual Prompt (English Visual Description)`** (with `AI Fill All`, `AI Visual Prompt`, and `AI Time`) to the bottom of each shot card.

### v1.2.7 — Master Storyboard Scene Headers, Scene Reset & Copy Prev Scene (Last Shot)
- **Scene Name, Scene Details, Scene Look & Tags in Master Storyboard (`src/utils/storyboard.ts`)**: Added a dedicated `## Scene N: <Scene Title>` header block above each scene's shots in the right-side Master Storyboard (HTML & Markdown), displaying `Scene Details`, `Scene Look`, and `Scene Tags / Props`, plus `Scene Look` inside each shot block alongside its title and fields.
- **Scene Name in Left Drawer & `Clear` → `Reset` (`src/components/StoryStudioView.tsx`)**: Displayed the active Scene Name (`Scene N: <title>`) inside the Scene Details label and renamed `Clear` → **`Reset`**, clearing `sceneDetails`, `lookOverride`, and `attachedKeywords` all at once.
- **One-Click `⏮ Copy Prev Scene` (`src/components/StoryStudioView.tsx`)**: Added a `⏮ Copy Prev Scene` button inside Scene Details that pulls continuity (`location`, `shotDetails`, `lookOverride`, and `attachedKeywords`, with fallback to previous scene fields) from the **previous scene's LAST shot**.

### v1.2.8 — AI Look Auto-Fill & Persistent Collapsible Look Variants Section
- **AI Auto-Fill for Character Look Profiles (`src/components/ProductionBiblePanel.tsx`, `src/components/AudienceFlowView.tsx`)**: Passed `providers` into `ProductionBiblePanel` and added a compact **`✨ AI Fill`** button on every Look Variant row. Enter a Look Type and/or short hint (in any language) and AI generates `wardrobe`, `positiveNotes`, `negativeNotes` (story/acting traits only — never render artifacts), `poseAction`, `voiceStyle`, and `linkedProps` while keeping the base character identity locked. All generated fields stay directly editable.
- **Persistent Collapsible `Look Variants (N)` Section (`src/components/ProductionBiblePanel.tsx`)**: Made the entire `Look Variants (N)` group header collapsible per character (with `ChevronDown` / `ChevronRight`), persisted via `localStorage` (`afas_pb_collapsed_look_groups_v1`) alongside `afas_pb_collapsed_chars_v1` and `afas_pb_collapsed_looks_v1` so every card and section remembers its exact open/collapsed state across tab switches and restarts.

### v1.2.9 — TypeScript TS2339 Fixes (`CharacterCard` & `ShotDivision` Field Names)
- **`src/components/ProductionBiblePanel.tsx`**: Replaced non-existent `charCard.signatureProp` with `charCard.wardrobe` inside `handleAiFillLook` (2 `TS2339` errors fixed).
- **`src/components/StoryStudioView.tsx`**: Replaced `div?.title` with `div?.act` in the Scene Details label (2 `TS2339` errors fixed).
- **`src/utils/storyboard.ts`**: Replaced `parentDiv?.title` with `parentDiv?.act` in the Master Storyboard `## Scene N: <Scene Name>` header (1 `TS2339` error fixed).

### v1.2.10 — Resilient AI Look JSON Parser, Clean Loader Button & Dark Mode Contrast Polish
- **Resilient `AI Fill` Look Parsing (`src/components/ProductionBiblePanel.tsx`)**: Bumped `maxTokens` to `1200`, stripped `<think>...</think>` blocks and markdown code fences, repaired literal newlines/tabs and trailing commas inside JSON strings, closed truncated JSON braces, and added a plain-text `key: value` regex fallback extractor so small local LLMs reliably fill Look Profile fields instead of failing with `AI did not return valid JSON.`
- **Fixed Overlapping Loader UI (`src/components/ProductionBiblePanel.tsx`)**: Replaced the `AI Fill` button interior with keyed idle/busy spans, `min-w-[78px] justify-center overflow-hidden`, and a crisp high-contrast amber loading state (`disabled:opacity-100`).
- **Dark Mode Contrast Polish (`src/index.css`)**: Added `html:not(.light)` rules for `text-teal-100`, `text-amber-100`, `text-emerald-200`, `text-cyan-200`, `text-fuchsia-100/200/300`, `text-rose-200/300`, `border-slate-700`, native `<select>` dropdown option dark styling, and `color-scheme: dark` on form controls.

### v1.2.11 — Day Mode (`html.light`) Full Contrast, Surfaces & Button Polish
- **Audited & Added Missing Day Mode Surfaces (`src/index.css`)**: Added `html.light` overrides for `bg-fuchsia-950/10` (Look Variants panel), `bg-indigo-950/15`, `bg-rose-950/40`, `bg-slate-900/30`, `bg-slate-950/35`, `bg-slate-950/55`, and `text-cyan-100`.
- **Day Mode Accent Borders & Buttons (`src/index.css`)**: Added crisp Day Mode border colors across teal, fuchsia, amber, emerald, cyan, purple, and rose buttons/chips; high-contrast `Copy Prev` / `Reset` / `AI Fill` / `disabled:bg-amber-500/25` button states; white native `<select>` dropdown options; and readable dark text + slate placeholders on all nested `input`/`select`/`textarea` controls.

### v1.2.12 — Regex Literal Escape Fix in `ProductionBiblePanel.tsx`
- Fixed 9 cascading TypeScript `TS1161` / `TS1005` / `TS1128` errors in `parseLookPayload` (`src/components/ProductionBiblePanel.tsx:949-957`) caused by unescaped `\`, `
?
`, and `	` inside the JSON-repair regex literals.

### v1.2.13 — Global Overwrite Safety Confirmations & Undo/Redo Coverage
- **Character Look `AI Fill` & Delete Confirmations (`src/components/ProductionBiblePanel.tsx`)**: Added `confirmOverwrite(...)` guards before `AI Fill` replaces existing look fields (`wardrobe`, `positiveNotes`, `negativeNotes`, `poseAction`, `voiceStyle`, `linkedProps`) and before deleting any populated Look Variant.
- **Scene & Shot Safety Confirmations (`src/components/StoryStudioView.tsx`)**: Added `confirmOverwrite(...)` guards before **`Reset`** clears Scene Details/Look/Keywords, before **`⏮ Copy Prev Scene`** overwrites existing Scene Details/Look, and before shot-level **`⏮ Copy Prev`** overwrites existing Location/Look/Motion.
- **App-Wide Undo/Redo & Persistence**: Verified that all Character Look, Scene, and Shot mutations flow through `App.tsx`'s global Undo/Redo snapshot stack (`Ctrl+Z` / `Cmd+Z` and `Ctrl+Y` / `Ctrl+Shift+Z`) and auto-save/Save persistence.

### v1.2.14 — Story Studio Loading Button UI Fix (No Text Overlap)
- **Fixed Overlapping Loader UI (`src/components/StoryStudioView.tsx`)**: Replaced unkeyed icon/text ternaries and `transition` on the top **`AI Fill All`**, bottom **`AI Fill All`**, and **`AI Visual Prompt`** buttons with keyed idle/busy `<span>` branches, fixed `min-w` + `justify-center overflow-hidden`, and crisp amber loading styling (`disabled:opacity-100`). Prevents macOS WKWebView ghosting/overlapping between `Working...` and `AI Fill All`.

### v1.2.15 — Direct Literal Translation Lock (Zero Imagination) for Image & Background Prompts
- **`src/components/StoryStudioView.tsx`**: Updated both `fill_all` and `polish_visual` system prompts with a strict **DIRECT LITERAL TRANSLATION LOCK (NO IMAGINATION)** — all props, attached keywords, shot keywords, environment/background details, look traits, and actions from Bengali, Hindi, or any non-English language are translated **as-is directly into pure English** with zero invented additions, substitutions, or creative embellishments.
- **`src/utils/storyboard.ts`**: Added direct literal fidelity lock to Master Storyboard keyframe/image prompts so image & background generators render strictly the specified translated props, keywords, background, and actions.

### v1.2.16 — Pure Literal English Lock for ALL Non-English Fields (Dialogue Stays Separate)
- **`src/utils/promptGuidelines.ts`**: Tightened `TRANSLATE_TO_ENGLISH_SYSTEM_PROMPT` (used automatically before image generation in `ImageGenStudio`) to strictly translate every non-English word/phrase from any language **directly and literally as-is into 100% pure English** with zero imagination, zero invented additions, and zero alteration.
- **`src/components/StoryStudioView.tsx`**: Updated bulk **`Generate Shots + Dialogue`** (`handleGenerate`) so **`location`**, **`cameraMove`**, **`characterMotion`**, dialogue **`action`**, and **`visualPrompt`** translate every non-English Production Bible field (Environments, Looks, Props, Keywords, Beats) directly into 100% pure English, while keeping ONLY spoken **`dialogues[].text`** in the selected dialogue language.

### v1.2.17 — Full Keyword Expansion (`expandAttachedKeywords`) for Image, Video & AI Prompts
- **`src/utils/storyboard.ts`**: Added and exported **`expandAttachedKeywords(keywords, audience)`**, which resolves every attached chip token (`Look: Char (Label)`, `Char: Name`, `Env: Name`, `Prop: Name`) into its **complete Production Bible details** (wardrobe, base identity lock, positive traits, negative traits/drawbacks, pose/action, voice, linked props, environment time/mood/lighting, prop material/color/condition/usedBy). Used in Master Storyboard metadata, **`Image / Keyframe Prompt`**, and **`Video Generation Prompt`**.
- **`src/components/StoryStudioView.tsx`**: Reused `expandAttachedKeywords` inside `storyFirstCtx` so `AI Fill All` and `AI Visual Prompt` receive the full details saved behind every attached keyword chip — not just short pseudo-labels.

### v1.2.19 — Automatic Inline Keyword Expansion Across ALL 4 Studios
- **`src/utils/storyboard.ts`**: Added and exported **`expandInlineKeywordTokens(text, audience, extraKeywords)`**, scanning any prompt string for inline tokens (`Look: Char (Label)`, `Char: Name`, `Env: Name`, `Prop: Name`) and automatically appending their full Production Bible details (deduplicated).
- **`src/components/ImageGenStudio.tsx`**: Runs `expandInlineKeywordTokens` on `assembledPrompt` **right before** the automatic literal English translator (`TRANSLATE_TO_ENGLISH_SYSTEM_PROMPT`), ensuring Bengali/non-English Bible details behind existing keywords are expanded and translated literally to pure English.
- **`src/components/BookPublishers.tsx`**: Runs `expandInlineKeywordTokens` on both Story Book and Comic panel generation prompts.
- **`src/components/AudioStudioView.tsx` & `src/components/VideoStudioView.tsx` (+ `src/App.tsx`)**: Passed optional `audience` prop and applied `expandInlineKeywordTokens` (including `attachedKeywords` from the active shot) inside both studios' `assembledPrompt`.

### v1.2.19 — Story Studio Collapsible Scene & Shot Tabs Instant Response Fix
- **Root Cause Fix (UI Lag / Stagnant Toggles in `StoryStudioView.tsx`)**:
  - Memoized `storyboardMd = useMemo(() => buildDetailedStoryboardMarkdown(scenes, audience, shotDivisions), [scenes, audience, shotDivisions])` so expanding or collapsing Scene/Shot tabs no longer rebuilds the entire multi-shot Master Storyboard markdown (and Production Bible keyword expansions) synchronously on every click.
  - Memoized `storyboardHtml = useMemo(() => ({ __html: renderMarkdownToHtml(storyboardMd) }), [storyboardMd])` so React keeps a stable object reference and stops tearing down/re-parsing the entire right-hand HTML preview DOM on every collapse toggle.
  - Removed `collapsedShotIds` and `collapsedSceneKeys` from the right-pane scroll-sync `useEffect` dependencies to prevent forced layout reflows and unwanted smooth-scroll jumps when toggling left-pane tabs.
  - Added a `[data-collapse-toggle="true"]` focus guard in shot card `onFocusCapture` so focusing a chevron button never triggers a blocking `setActiveSceneId` re-render between `mousedown` and `mouseup`.
  - Sanitized `localStorage` loading for `afas_ss_collapsed_scenes_v1` and `afas_ss_collapsed_shots_v1`, cleaned `false` keys on toggle, added `role="button"`, `tabIndex={0}`, `aria-expanded`, and keyboard Enter/Space support to Scene headers, and switched shot card transitions from `transition-all` to `transition-colors`.

### v1.2.20 — Full Modular Project Restructuring (All Files <= 1,000 Lines)
- **Strict 1,000-Line Ceiling Achieved**: Refactored all **13 oversized files** (>1,000 lines) into focused, human-readable domain modules (**130 total files**, **0 files > 1,000 lines**, **0 broken relative imports**).
- **CSS (`src/styles/`)**: Split `src/index.css` (1,377 → 56 lines) into `light-mode.css`, `storyboard-and-editor.css`, and `theme-contrast.css` preserving exact cascade order.
- **Tauri Rust Backend (`src-tauri/src/`)**: Split `main.rs` (1,566 → 39 lines) into `project_fs.rs`, `pty_ops.rs`, and `ffmpeg_ops.rs` with all 24 Tauri commands verified `pub fn`/`pub async fn`.
- **Frontend Feature Modules**:
  - `src/App.tsx` (1,646 → 995) → `src/data/defaultProjectData.ts`, `src/hooks/useGlobalHistory.ts`, `src/utils/storyIdeaTemplate.ts`, `src/utils/projectSyncHelpers.ts`, `src/components/AppWorkspaceRouter.tsx`, `src/components/AppModalsHost.tsx`, `src/components/AppMobileNav.tsx`
  - `src/components/StoryStudioView.tsx` (4,083 → 989) → `src/components/story/` (`storyStudioPresets.ts`, `StoryStudioLlmBar.tsx`, `StoryStudioSceneGroupHeader.tsx`, `StoryStudioGroupBody.tsx`, `StoryStudioRightPreview.tsx`, `StoryStudioSyncModal.tsx`, `StoryStudioDatalists.tsx`, `StoryStudioFloatingLoader.tsx`, `parseLlmOutputToScenes.ts`, `createQuickShotActions.ts`, `createBulkGenerateActions.ts`, `createStoryCrudActions.ts`, `createStoryGroupActions.ts`)
  - `src/components/BookPublishers.tsx` (3,165 → 959) → `src/components/books/` (`bookPublisherHelpers.ts`, `BookHeaderToolbar.tsx`, `StoryBookMode.tsx`, `ComicBookMode.tsx`, `createBookActionHandlers.ts`)
  - `src/components/VideoEditorView.tsx` (2,765 → 942) → `src/components/editor/` (`editorHelpers.ts`, `EditorHeaderBar.tsx`, `EditorTabSwitcher.tsx`, `EditorMediaEffectsPane.tsx`, `EditorPreviewMonitor.tsx`, `EditorInspectorPane.tsx`, `EditorTimeline.tsx`, `EditorFinalStudioTab.tsx`)
  - `src/components/ProjectWorkspaceView.tsx` (2,364 → 906) → `src/components/workspace/` (`workspaceHelpers.tsx`, `WorkspaceTitleBar.tsx`, `WorkspaceSetupDrawer.tsx`, `WorkspaceActivityBar.tsx`, `WorkspaceExplorer.tsx`, `WorkspaceTabBar.tsx`, `WorkspaceBreadcrumb.tsx`, `WorkspaceBodyPreview.tsx`, `WorkspaceSplitCompare.tsx`, `WorkspaceWelcomePane.tsx`, `WorkspaceInspector.tsx`, `WorkspaceStatusBar.tsx`)
  - `src/components/ProductionBiblePanel.tsx` (2,074 → 986) → `src/components/bible/` (`biblePresets.ts`, `ComboPresetField.tsx`, `lookPayloadParser.ts`, `BibleSecondaryTabs.tsx`)
  - `src/components/VideoStudioView.tsx` (1,899 → 825) → `src/components/video/` (`videoStudioHelpers.ts`, `VideoStudioCascade.tsx`, `VideoStudioRefFrames.tsx`, `VideoStudioVoiceLink.tsx`, `VideoStudioPromptBuilder.tsx`, `VideoStudioClipLibrary.tsx`)
  - `src/components/ImageGenStudio.tsx` (1,861 → 969) → `src/components/image/` (`imageGenHelpers.ts`, `ImageGenTopCascade.tsx`, `ImageGenPickers.tsx`, `ImageGenConfigPanel.tsx`, `ImageGenPreviewPane.tsx`, `ImageGenLibrarySection.tsx`)
  - `src/components/CustomApiModal.tsx` (1,746 → 918) → `src/components/api/` (`customApiPresets.ts`, `parseManifestObject.ts`, `CustomApiDiscoveredTable.tsx`, `CustomApiImportTab.tsx`, `CustomApiPresetsTab.tsx`)
  - `src/components/AudienceFlowView.tsx` (1,577 → 978) → `src/components/audience/` (`audienceFlowHelpers.ts`, `filmSamples.ts`, `runBuildStorylineAi.ts`)
  - `src/components/AudioStudioView.tsx` (1,054 → 989) → `src/components/audio/audioStudioTypes.ts`

### v1.2.21 — Modular One-Click End-to-End Test Suite (`tests/e2e/`)
- **Modular Test Suites (`tests/e2e/`)**:
  - `helpers.mjs`: Shared runner with `readModuleBundle()` so split modules (`src/components/*/`, `src-tauri/src/`) are tested seamlessly as cohesive units.
  - `01-config-structure.test.mjs`: JSON validity, 7-file version sync, strict **<= 1,000 lines/file** modularity ceiling, CSS `@import` cascade order, legacy branding/folder hygiene, and relative TS/TSX import resolution.
  - `02-tauri-backend.test.mjs`: Rust module checks (`project_fs`, `pty_ops`, `ffmpeg_ops`), full `invoke()` ↔ `generate_handler![]` ↔ `pub fn` verification, folder layout sync, and global API persistence.
  - `03-core-studios.test.mjs`: Navigation (`AppWorkspaceRouter`, `Sidebar`, `i18n`), `diskSync`, Image/Video/Audio studios, Book Publishers, VS Code Project Workspace, Story Studio, Video Editor, Production Bible, Audience Flow, Providers, Settings, Version History, Save & Undo/Redo.
  - `04-prompts-keywords-ui.test.mjs`: Direct Literal Translation Lock, `expandAttachedKeywords` / `expandInlineKeywordTokens` across all 4 studios, instant collapse memoization & focus guards, `confirmOverwrite` safety dialogs, Day/Dark contrast CSS, and loading button polish.
  - `05-build-checks.test.mjs`: Optional live `tsc --noEmit`, `vite build`, and `cargo check` targets.
  - `README.md`: Quick guide for running tests on macOS, Linux, Windows, and npm.
- **One-Click Launchers**: Updated `scripts/run-tests.mjs` orchestrator (supports `--with-build`, `--rust`, `--json`, `--suite=<name>`), added `scripts/test-all.sh` (macOS/Linux), `scripts/test-all.bat` (Windows), and `npm run test:rust`.

### v1.2.22 — Fixed 26 JSX/TSX Parse Errors & Missing Imports Across Modularized Files
- `src/components/AppMobileNav.tsx`: Moved JSX comment above `return (` to fix 7 cascading syntax errors.
- `src/components/ProjectWorkspaceView.tsx`: Removed extra `</div>` after `<WorkspaceSplitCompare />`, added missing `</div>` closing `workbenchRef` flex row before `<WorkspaceStatusBar />`, and passed `handleMonacoMount` to `<WorkspaceBodyPreview />`.
- `src/components/workspace/WorkspaceBodyPreview.tsx`: Added missing closing `</div>` before `</>`, imported `Editor` (`@monaco-editor/react`) and `File as FileIcon` (`lucide-react`), and accepted `handleMonacoMount` prop.
- `src/components/workspace/WorkspaceInspector.tsx`: Removed stray `</div>` before `</>`.
- `src/components/story/StoryStudioRightPreview.tsx`: Added missing closing `</div>` for the right-hand sticky column before `</>`.
- `src/components/StoryStudioView.tsx`: Removed extra `</div>` after `<StoryStudioRightPreview />`.

### v1.2.23 — Fixed All 410 Post-Split TypeScript Errors Across 58 Modularized Files
- **Missing Imports & Renamed Types**: Fixed `FfmpegStatus` (`utils/tauri`), `ProjectWorkspaceInfo` (`utils/tauri`), `AdAsset` (replacing `GeneratedAsset`), `SpendEntry` (replacing `SpendLogEntry`), `Currency`, `BillingModel`, `STORAGE_KEYS.storyScenes`, `isStructuralChange` & `TYPING_COALESCE_MS` (`utils/undoHistory`), `defaultUnitForCategory`, `fmtTc`, `AUDIO_STYLES_BY_KIND`, `pad2`, `BEAT_META`, `PresetGroup`, `SAMPLE_CREATIVE_PROMPTS`, `makeDialogueForLang`, `cleanShotTitle`, `confirmOverwrite`, `openProjectFolder`, `openSystemTerminal`, `Editor` (`WorkspaceSplitCompare`), `useEffect`/`useRef`/`useState` (`createBookActionHandlers`), and missing Lucide icons (`BookOpen`, `ImageIcon`, `Clapperboard`, `FolderPlus`, `FileIcon`, `MapIcon`).
- **Missing Parent → Child Props**: Wired `activeTab`, `manifestUrl`, `scenes`, `terminalOpen`/`setTerminalOpen`, `setUpdateModalOpen`, `ActiveModelBanner`, `charNameGroups`, `copyText`, `findFallbackImage`, `pageSaveFlashId`, `adAssets`, `assetCategory`/`setAssetCategory`, `badgeStyles`, `currency`, `onUpdateProviderModel`, `keyframeAssets`, `onLog`, `onOpenTerminalDrawer`, and `audience`/`defaultDialogueLang` (`parseLlmOutputToScenes`). Removed stale `theme={theme}` props from `WorkspaceBodyPreview` & `WorkspaceSplitCompare`.
- **Declaration Order & Strict Types**: Reordered `createQuickShotActions` & `createStoryGroupActions` in `StoryStudioView.tsx` to resolve `TS2448`/`TS2454`; declared `bn` before use in `AudienceFlowView.tsx`; cast `nm` to `String(nm)` in `StoryStudioGroupBody.tsx`; and annotated all extracted callback parameters to eliminate `TS7006`/`TS7031` implicit-any errors under strict mode.

### v1.2.24 — Cleared Final 22 TypeScript Errors (Zero Remaining)
- `src/components/api/CustomApiPresetsTab.tsx` & `CustomApiModal.tsx`: Removed redundant `activeTab` guard inside `CustomApiPresetsTab` and dropped unused `activeTab` prop.
- `src/components/api/parseManifestObject.ts`: Added optional `manifestUrl = ""` parameter and fixed `detectModelCategory` object literal.
- `src/components/AudienceFlowView.tsx`: Declared `const bn = language === "bn";` before `handleBuildStorylineAndScenes` and `getFilmSamples(bn)`.
- `src/components/audio/audioStudioTypes.ts`: Exported `AUDIO_STYLES_BY_KIND` and `pad2`.
- `src/components/bible/BibleSecondaryTabs.tsx`: Added optional `charNameGroups` prop to `BibleSecondaryTabsProps` and destructuring.
- `src/components/story/createStoryGroupActions.ts` & `StoryStudioView.tsx`: Moved `SAMPLE_CREATIVE_PROMPTS` and `makeDialogueForLang` into the factory return object and destructured them before `createBulkGenerateActions`.
- `src/components/story/parseLlmOutputToScenes.ts`: Narrowed `defaultDialogueLang` parameter type to `"en" | "bn" | "hi" | "multi"`.
- `src/hooks/useGlobalHistory.ts`: Replaced remaining `GeneratedAsset` → `AdAsset` and `SpendLogEntry` → `SpendEntry` in `UseGlobalHistoryParams`.

### v1.2.25 — Fixed Final `BibleSecondaryTabs` Type Error (`PresetGroup[]`)
- `src/components/bible/BibleSecondaryTabs.tsx`: Imported `PresetGroup`, typed `charNameGroups?: PresetGroup[]`, and defaulted destructured `charNameGroups = []`.

### v1.2.26 — Fixed All Rust Compilation Errors & CSS `@import` Order Warning
- `src/index.css`: Moved all three `@import "./styles/..."` statements above `@tailwind base;` to clear PostCSS warnings.
- `src-tauri/src/ffmpeg_ops.rs` & `src-tauri/src/project_fs.rs`: Removed trailing dangling `///` doc comments that prevented both modules from compiling.
- `src-tauri/src/pty_ops.rs`: Added `use std::path::Path;`, removed unused `Deserialize` import, and added `#[derive(Debug, Clone, Serialize)]` on `PtySpawnInfo`.

### v1.2.27 — Fixed Final 2 Rust Compilation Issues (`PROJECT_FOLDERS` & Stray Derive)
- `src-tauri/src/pty_ops.rs`: Made `PROJECT_FOLDERS` `pub const`.
- `src-tauri/src/project_fs.rs`: Imported `crate::pty_ops::PROJECT_FOLDERS` and removed stray `#[derive(Debug, Clone, Serialize)]` above `pub fn slugify_project_name`.

### v1.2.28 — Eliminated Severe Typing Lag (Debounced History, Storage, Preview & Memoized Cards)
- `src/hooks/useGlobalHistory.ts`: Debounced `getSnapshotFingerprint`, `isStructuralChange`, and `cloneHistorySnapshot` by `450ms` so zero deep cloning / JSON stringifying runs on individual keystrokes (initial load, undo/redo, and reset stay immediate).
- `src/App.tsx`: Debounced synchronous `localStorage.setItem(JSON.stringify(...))` persistence by `500ms` across `audience`, `shotDivisions`, `scenes`, `adAssets`, `cartoonScenes`, `comicPanels`, and `timelineClips` inside a single coalesced timer.
- `src/components/StoryStudioView.tsx`: Added `300ms` debounced preview state driving `storyboardMd` and `storyboardHtml`; explicit Save/Download `.md` actions still generate fresh output immediately.
- `src/components/story/`: Wrapped `StoryStudioRightPreview`, `StoryStudioSceneGroupHeader`, and `StoryStudioGroupBody` in `React.memo(...)` to cut redundant re-renders during typing.

### v1.2.29 — Zero-Latency Buffered Typing & Idle Persistence
- Added `src/components/common/BufferedField.tsx` (`BufferedInput` & `BufferedTextarea`) with local draft state, 260–280ms debounced commit, and instant flush on blur/Enter/unmount so keystrokes cause 0 root `<App />` re-renders.
- Upgraded all text inputs/textareas in `StoryStudioGroupBody.tsx` (8 fields) and `StoryStudioSceneGroupHeader.tsx` (2 fields) to `BufferedInput` / `BufferedTextarea`.
- Moved `bibleSyncCandidates` onto `debouncedPreview` and relaxed preview debounce to `650ms` in `StoryStudioView.tsx`.
- Upgraded `useGlobalHistory.ts` debounce from `450ms` → `1500ms` with `requestIdleCallback` scheduling.
- Extracted `src/hooks/useIdleProjectPersistence.ts` for diff-aware `1500ms` idle `localStorage` persistence (only changed slices serialized) with `beforeunload` flush safety.

### v1.2.30 — Master Storyboard Preview Scope, Lazy Render & CSS Virtualization
- Added `src/hooks/useStoryboardPreview.ts` with persistent `S<N> | All` preview scope (defaulting to active scene only so WKWebView renders ~50–100 DOM nodes instead of 5,000+), lazy computation (skips MD/HTML when hidden, skips HTML in MD code mode), and `getFullStoryboardMd()` so Copy / Save / Download `.md` always export the complete script.
- Added compact `S<N> | সব/All` toggle and `previewCount/total` badge in `StoryStudioRightPreview.tsx`.
- Added CSS `content-visibility: auto; contain-intrinsic-size: auto 180px;` to top-level blocks in `.storyboard-html-preview` (`src/styles/storyboard-and-editor.css`) so off-screen shots are skipped during paint/layout even in `All` mode.

### v1.2.31 — Universal Last-State Persistence Across All Studios & App Restarts
- Added reusable `src/hooks/usePersistedState.ts` hook backed by `localStorage` so every screen and studio restores its exact last state synchronously when switching tabs or reopening the app.
- **Book Publishers (`BookPublishers.tsx`, `StoryBookMode.tsx`, `ComicBookMode.tsx`):** Persisted `mode` (Story/Comic), `activePageIdx`, `activePanelIdx`, `comicChapterFilter`, `showPagePrompt`, `collapsedBookChapters`, `collapsedComicChapters`, and inner left-list scroll positions (`afas_bp_book_list_scroll_v1`, `afas_bp_comic_list_scroll_v1`).
- **Film Concept & Bible (`AudienceFlowView.tsx`, `ProductionBiblePanel.tsx`):** Persisted `flowMode`, `activeDivIndex`, and active Bible `tab`.
- **Image, Audio, Video & Editor Studios (`ImageGenStudio.tsx`, `AudioStudioView.tsx`, `VideoStudioView.tsx`, `VideoEditorView.tsx`):** Persisted all active kinds/modes, scene/shot/character/location/prop/folder filters, selected IDs, subtitle burn mode, left library tab, effect category filter, and `finalShotIdx`.
- **API Hub & Project Workspace (`ApiHubView.tsx`, `ProjectWorkspaceView.tsx`):** Persisted `categoryFilter`, `mdViewMode`, `explorerOpen`, and `rightPanelTab`.

### v1.2.32 — True Fresh Multi-Project Creation & Blank Folder Isolation
- Fixed critical bug where `Create Folder` and opening an empty/blank folder (`openOrInitProjectFolder`) passed `getManifestJson()` — accidentally cloning the previous project's entire data into new projects.
- Added `src/utils/blankProject.ts` with `createBlankAudience`, `createBlankProjectManifestJson`, and `clearProjectViewStateFromStorage`.
- Updated `ProjectWorkspaceView.tsx` and `ProjectManagerModal.tsx` so creating a new project or selecting an empty folder initializes a **100% fresh blank `project.json`** (existing projects with `project.json` still load untouched from disk).
- Updated `handleProjectActivated` in `src/App.tsx` to clear stale per-project UI pointers when switching folders and cleanly replace all 8 project data slices so multiple projects stay strictly isolated.

### v1.2.33 — Fix ProductionFormat Type in blankProject.ts
- Fixed `TS2322` in `src/utils/blankProject.ts`: changed `format: "ai_film"` to valid `ProductionFormat` union value `"youtube_16_9"`.

### v1.2.34 — Direct Native New Project Button & Side-by-Side Split Workspace Fix
- Replaced `New / Open` (drawer toggle) with direct **`New Project`** button (`handleNewProject`) that immediately opens the native OS File Explorer / folder dialog so you can create or pick a fresh empty folder with zero setup drawer popping open below.
- Kept **`Open Project`** (`handlePickFolder`) for opening existing project folders from disk.
- Fixed dual/split editor layout in `ProjectWorkspaceView.tsx`: wrapped `WorkspaceBodyPreview` and `WorkspaceSplitCompare` in a horizontal `flex-row` container so split panes render properly side-by-side with the draggable vertical sash.

### v1.2.35 — Full Split Workspace (Left/Right & Top/Bottom, Swap, Drag-to-Close & Explorer Drop)
- Added persistent **`splitDirection`** (`horizontal` Left/Right vs `vertical` Top/Bottom) toggle and **`Swap`** button in `WorkspaceSplitCompare.tsx` and `ProjectWorkspaceView.tsx`.
- Upgraded `startDragResize` so dragging the divider to either extreme edge (`< 8%` or `> 92%`) cleanly **collapses/closes** that split pane (also works for left Explorer `< 90px` and right Inspector `< 100px`).
- Added direct Explorer file drag-and-drop (`application/x-afas-file`) and tab drag-and-drop (`application/x-afas-tab`) onto **both** primary (`WorkspaceBodyPreview.tsx`) and secondary (`WorkspaceSplitCompare.tsx`) split panes.

### v1.2.36 — Split Workspace Visual Polish, Left-Edge Drag-to-Close & Shift+Click Right Open
- Replaced light-mode-broken `bg-slate-900` classes on `⇅`/`⇄` and `Swap` buttons in `WorkspaceSplitCompare.tsx` with explicit VS Code dark inline styles (`#2d2d30` / `#3e3e42` / `#e5e7eb`).
- Upgraded `startDragResize` in `ProjectWorkspaceView.tsx` to compute live pointer percentage from `splitContainerRef.getBoundingClientRect()` with a transparent full-screen drag overlay (`isDraggingSash`) so Monaco `<Editor />` never swallows `mousemove` events — both left/top (`<= 10%`) and right/bottom (`>= 90%`) drag-to-close now trigger cleanly.
- Added `Shift+Click` / `Alt+Click` on any Explorer file to open it directly in the **Right/Bottom** split pane alongside the left file (clicking normally when the right pane is focused also opens directly there).

### v1.2.37 — Exact VS Code Symmetrical Editor Groups (Split Workspace Rebuild)
- Added `src/components/workspace/WorkspaceEditorGroup.tsx` and `src/components/workspace/WorkspaceSplitHost.tsx` providing identical VS Code-style editor groups for **both** Left/Top and Right/Bottom panes: dedicated `#252526` tab bar with active `#14b8a6` top accent, dirty dot, `×` close button, folder › file breadcrumb bar, inline `Copy`/`Save` buttons, and full visualization support for JSON/code, Markdown split preview, images, video, audio, and PDF in **both** panes.
- Replaced the mismatched tab bar + white `<select>` dropdown layout in `ProjectWorkspaceView.tsx` with two symmetrical `WorkspaceEditorGroup` panes separated by a full-height (or full-width in vertical mode) draggable highlighted sash starting from the very top of the tab bar.
- Styled all editor group chrome with explicit VS Code dark inline hex colors so Day Mode never turns buttons/dropdowns white-on-white.

### v1.2.38 — Fix getLocalMediaUrl Import in WorkspaceEditorGroup.tsx
- Fixed `TS2305` in `src/components/workspace/WorkspaceEditorGroup.tsx`: imported `getLocalMediaUrl` from `../../utils/tauri` instead of `./workspaceHelpers`.

### v1.2.39 — Independent Split Groups, Split Down Button & Global Color-Coded Error Capture
- Fixed `closeTab` in `ProjectWorkspaceView.tsx` to be strictly **group-independent**: closing tabs in the Left/Top group never closes or steals from the Right/Bottom split pane, and closing all tabs on either side cleanly leaves that side as a blank drop-ready workspace.
- Added **both** `Split Right (|)` and `Split Down (—)` buttons directly on Group 1's tab bar (`WorkspaceEditorGroup.tsx` + `WorkspaceSplitHost.tsx`), supporting resizable horizontal and vertical splits.
- Added `src/hooks/useGlobalErrorCapture.ts` wired into `src/App.tsx` to capture uncaught runtime errors, unhandled promise rejections, `console.error` (**red**), and `console.warn` (**yellow**) with file/line/stack details in the Debug Console.

### v1.2.40 — Day Mode Contrast & Hover Fix for Workspace Activity Bar Icons
- Fixed Day Mode invisibility/hover issues on the left VS Code Activity Bar icons (`FolderOpen`, `Search`, `Columns2`, `PanelRight`) by adding protected `.vscode-activity-bar .vscode-ab-btn` CSS rules in `src/styles/storyboard-and-editor.css` for idle (`#cbd5e1`), active (`#2dd4bf` + left indicator bar), and hover (`#ffffff` on `rgba(255,255,255,0.12)`).
- Also updated the Split icon in `WorkspaceActivityBar.tsx` to work even with 0 or 1 open tabs so clicking it opens the blank drop-ready split pane cleanly.

### v1.2.41 — Strict Group-Scoped Split Tab Title & Content Sync
- **1:1 Group-Scoped Tabs (`ProjectWorkspaceView.tsx`)**: Strictly scoped `activeTab` to `leftTabs` and `compareTab` to `rightTabs`, eliminating cross-pane mismatches where a tab's title appeared in one split pane while its editor content rendered in the other (both Left/Right and Top/Bottom splits).
- **Preserve Left Active Tab on Right Open**: Updated `openFileInGroup` so opening or dragging a file into the right/bottom split pane saves and restores the left/top group's `activeTabPath` instead of hijacking it.
- **Asymmetric Auto-Close Behavior**: Closing the last tab in the **Right/Bottom** split group now automatically closes the secondary split bar (`setSplitCompareEnabled(false)` and refocuses `"left"`). Closing all tabs in the **Left/Top** split group leaves the left pane blank/drop-ready while keeping the right/bottom pane open.
- **Line-Count Hygiene**: Compacted import formatting and removed duplicate blank lines in `ProjectWorkspaceView.tsx` to remain strictly under the 1,000-line file limit.

### v1.2.42 — Day Mode Markdown Preview & Full Color-Contrast Audit
- **Complete Day Mode Markdown Preview Contrast (`storyboard-and-editor.css`)**: Added explicit `html.light .storyboard-html-preview` overrides for `p`, `ul`, `ol`, `li`, `em`, `span`, `h1`–`h4`, `strong`, `a`, `hr`, `blockquote`, `code`, `pre`, `pre code`, `table`, `thead`, `th`, and `td` (with `!important`) so inline dark-mode styles from `markdown.ts` can never render pale gray text on a white `#f8fafc` preview background.
- **Unified Preview Containers (`WorkspaceInspector.tsx`, `WorkspaceBodyPreview.tsx`)**: Replaced `prose-invert` in the workspace Inspector and added `storyboard-html-preview` to `WorkspaceBodyPreview.tsx` so every Markdown preview surface follows Day/Night mode consistently.
- **Tailwind Day Mode Audit (`theme-contrast.css`)**: Audited all `text-*` and `bg-slate-*` classes across `src/` and added missing Day Mode high-contrast overrides for `text-yellow-200`, `text-orange-200`, `text-blue-200`, and `text-red-200`.

### v1.2.43 — Full Reference Analyzer Suite (Image, Audio, Video & Text)
- **Project Disk Storage (`09_references/`)**: Added `09_references/images`, `audio`, `videos`, `texts`, `extracted_frames`, and `analysis_cache` to `PROJECT_FOLDERS` (`src-tauri/src/pty_ops.rs`) plus `copy_file_to_dir` command (`src-tauri/src/project_fs.rs`, `src-tauri/src/main.rs`, `src/utils/tauri.ts`).
- **Types, Storage & AI Engine (`src/types/references.ts`, `src/utils/referenceStorage.ts`, `src/utils/referenceAnalyzer.ts`)**: Implemented disk-first + `localStorage`-fallback `references_index.json` persistence, FFprobe metadata probing, FFmpeg video keyframe extraction, single/batch AI reference analysis outputting pure English prompt tokens, and AI Film Concept & Resource Checklist synthesis.
- **Modular 3-Column Workbench (`src/components/references/`)**: Added `ReferenceAnalyzerView.tsx`, `ReferenceLibraryPane.tsx`, `ReferencePreviewPane.tsx`, `ReferenceInspectorPane.tsx` (Role, Scope, 0.1–1.0 Influence Weight, quick studio links, Day/Night contrast safe), and reusable `ReferenceAttachBar.tsx`.
- **App Integration**: Added `Reference Analyzer` (`"references"`) tab to `StudioTab`, `Sidebar.tsx`, `App.tsx`, and `AppWorkspaceRouter.tsx`, displaying `ReferenceAttachBar` across Image Gen, Video Gen, Audio, and Story studios.

### v1.2.44 — Project Folder Structure Cleanup & Duplicate Removal
- **Removed Duplicate `04_books/` Writes (`BookPublishers.tsx`)**: Eliminated redundant writes to `04_books/translations.json` and `04_books/comic_translations.json` because both are already saved per-language inside `06_storybook_flipbook/<lang>/`.
- **Lazy `06_storybook_flipbook/` Creation (`pty_ops.rs`, `ProjectManagerModal.tsx`, `workspaceHelpers.tsx`)**: Stopped pre-creating empty `06_storybook_flipbook/storybook_pdf` and `flipbook_pages` folders in every new film project; they are now created only when Book Publishers saves content.
- **Synced Project Structure Preview**: Added `09_references/` to `ProjectManagerModal.tsx` to match the active Reference Analyzer folder structure.

### v1.2.45 — Non-Destructive Folder Rename, Merge & Legacy Migration
- **Safe Rust Folder Engine (`src-tauri/src/project_fs.rs`, `src-tauri/src/main.rs`)**: Added `safe_rename_or_merge_dir`, which performs atomic renames when the target does not exist and recursively merges files without **ever** overwriting or deleting existing files (conflicting files stay untouched at source and are reported).
- **Migration Utilities (`src/utils/folderMigration.ts`, `src/utils/tauri.ts`)**: Added `renameProjectFolderSafely` (with `..` traversal protection) and `migrateLegacyProjectFolders` (one-click `04_books/` → `06_storybook_flipbook/` safe merge).
- **Workspace UI (`SafeFolderRenameModal.tsx`, `WorkspaceTitleBar.tsx`, `ProjectWorkspaceView.tsx`)**: Added a dedicated `FolderSync` button in the workspace title bar opening the safe rename/merge & legacy migration modal and refreshing the Explorer tree upon completion.

### v1.2.46 — Strict File-Only Reference Drops, Binary Design File Guard & Disk Delete
- **Prevent Accidental Parent-Folder Project Opens (`src-tauri/src/project_fs.rs`)**: `open_or_init_project_folder` now strictly accepts only directories or an explicit `project.json` file; dropping a regular media/design file (e.g. from `~/Downloads`) no longer converts its parent folder into a studio project.
- **Native File-Only Reference Drops (`ReferenceAnalyzerView.tsx`, `ReferenceLibraryPane.tsx`, `project_fs.rs`)**: Added `is_directory_path` Rust check + HTML5 `webkitGetAsEntry()?.isDirectory` guard so Reference Analyzer strictly imports individual files into `09_references/<group>/` and rejects dropped folders.
- **Delete Directly from Left Library + Disk Cleanup**: Added a Trash button on every item card inside `ReferenceLibraryPane.tsx`; confirming deletion removes the item from `references_index.json` **and** deletes its file, `analysis_cache/<id>.json`, and `extracted_frames/<id>/` folder from `09_references/` on disk.
- **Binary Design File Guard (`references.ts`, `ReferencePreviewPane.tsx`)**: Classified `.psd`, `.ai`, `.eps`, `.tiff`, `.raw`, and `.heic` as `"image"` instead of `"text"`, prevented reading binary files with `file.text()`, and added a clean non-raster preview notice.

### v1.2.47 — TypeScript Build Hotfix (`TS2322` & `TS2304`)
- **Fixed `TS2322` (`ProjectWorkspaceView.tsx`, `SafeFolderRenameModal.tsx`)**: Passed `activeProjectPath ?? undefined` and widened `SafeFolderRenameModalProps.activeProjectPath` to `string | null`.
- **Fixed `TS2304` (`WorkspaceTitleBar.tsx`)**: Added missing `FolderSync` icon import from `lucide-react`.

### v1.2.48 — Import Syntax Hotfix (`TS1005`)
- **Fixed `TS1005` (`WorkspaceTitleBar.tsx:2`)**: Added missing comma between `FolderPlus` and `FolderSync` in the `lucide-react` import statement.

### v1.2.49 — PDF Preview + Text Extraction & WKWebView-Safe Delete Confirmation Modal
- **Fixed Reference Delete Button on macOS WKWebView (`ReferenceAnalyzerView.tsx`)**: Replaced `window.confirm(...)` (which silently returns `false` inside Tauri v2 WKWebView) with an in-app React confirmation modal that reliably deletes the entry from `references_index.json` **and** removes the file, `analysis_cache/<id>.json`, and `extracted_frames/<id>/` from `09_references/` on disk.
- **PDF Preview + Automatic Text Extraction (`project_fs.rs`, `main.rs`, `tauri.ts`, `ReferencePreviewPane.tsx`)**: Added `extract_pdf_text` Rust command (using `pdftotext` or Python `pypdf`/`PyPDF2`/`fitz` with zero extra Cargo deps) plus a **`PDF Preview | Extracted Text`** toggle and **`Extract PDF Text`** button so PDFs can be read visually AND converted to editable text for AI analysis.

### v1.2.50 — Live Expandable Reference Drawer & Real `Use in Studio` Handoff
- **Real `Use in Studio` Handoff (`ReferenceAnalyzerView.tsx`)**: Clicking `Image Gen`, `Video Gen`, `Audio`, or `Story` now saves the selected reference ID (`afas_focused_reference_id_v1`), copies its English prompt tokens to the clipboard, enables the reference if muted, dispatches `afas_references_updated`, and navigates directly to the target studio.
- **Expandable Live Reference Drawer (`ReferenceAttachBar.tsx`)**: Upgraded the studio attach bar into a live expandable drawer displaying each active reference's name, role, weight %, English prompt tokens, color palette swatches, a **`Sent`** highlight badge for the reference just sent from Reference Analyzer, and one-click **`Copy`** / **`Copy All Tokens`** feedback.

### v1.2.51 — Working Story Book & Comic Book Print / PDF Exporter
- **Printable Book HTML Generator (`src/utils/bookPrintExporter.ts`)**: Generates a clean, white-paper A4 print-ready HTML edition with cover page, Bengali/Unicode font stack, Story Book (`PDF Book` & `Audio Story` modes) and Comic Book speech-bubble panel layouts.
- **In-App Print / PDF Preview Modal (`BookPrintPreviewModal.tsx`, `BookHeaderToolbar.tsx`, `BookPublishers.tsx`)**: Replaced bare `window.print()` (which fails inside macOS Tauri WKWebView) with a live preview modal featuring **`Print / Save PDF`**, **`Download HTML`** (always works on any OS/browser), auto-save to `06_storybook_flipbook/storybook_pdf/` in Tauri desktop mode, and a **`Folder`** shortcut button.

### v1.2.52 — Book Print Exporter TypeScript Hotfix
- **Aligned Types (`bookPrintExporter.ts`, `BookPublishers.tsx`)**: Updated `mode` union from `"story" | "comic"` to `"storybook" | "comic"`, `storyBookFormat` from `"pdf_book" | "audio_story"` to `"pdf" | "audio"`, and matched `ComicBubble` field name (resolved all 6 TS errors).

### v1.2.53 — Sequential Per-Scene Shot Numbering Across Image, Audio & Video Studios
- **Fixed Non-Sequential Shot Numbers (`Shot 70, 71, 72...` → `Shot 1, 2, 3...`)**: Updated `cleanShotTitle` (`imageGenHelpers.ts`) and per-scene dropdown counters in `ImageGenTopCascade.tsx`, `ImageGenStudio.tsx`, `AudioStudioView.tsx`, and `VideoStudioCascade.tsx` so every Scene displays clean sequential shot numbering (`Scene 1 · Shot 1`, `Scene 1 · Shot 2`, `Scene 1 · Shot 3`...).

### v1.2.54
- **Identical Character Look Variant Generator with Auto Face-Identity Lock** (`ImageGenStudio`, `CharacterLookVariantPanel`, `useCharacterLookLock`, `ImageGenLibrarySection`, `imageGenHelpers`):
  - Added per-character **Master Base Face Anchor** (`afas_img_char_base_face_v1`) with Upload/Replace/Clear and one-click **Lock Face** button directly on saved `character_sheet` library cards.
  - Added clickable **Look Variant Chips** (`Base Identity` + all Production Bible `looks[]` such as Bridal, Night, Casual) inside `Character Design`.
  - Selecting any Look variant automatically locks `img2img` mode with the character's Base Face (`strength: 0.45`), injects an explicit facial-identity lock English prompt (separating look positive/negative story notes from graphical `negative_prompt`), appends `IDENTITY_LOCK_NEGATIVE_GUARD` to `negativePrompt`, and organizes saved outputs under `03_images/characters/<char>/looks/<look>/`.
- Kept every file in `src/` strictly `<= 1,000` lines by extracting `useCharacterLookLock.ts` (`ImageGenStudio.tsx` = 980 lines).

### v1.2.55
- **Deep Detailed Reference Analysis Report & Character Look Variant Auto-Fill** (`references.ts`, `referenceAnalyzer.ts`, `ReferenceDetailedReportPanel.tsx`, `ReferenceInspectorPane.tsx`, `ReferenceAnalyzerView.tsx`, `AppWorkspaceRouter.tsx`):
  - Upgraded `analyzeReferenceItem` (`maxTokens: 2800`) to generate a comprehensive director-grade breakdown: `detailedReport`, 15–25 granular `keywords[]`, 6–12 exact `motionStrings[]`, lighting/audio/pacing/script/continuity details, and a complete 7-field `characterLookDraft`.
  - Kept strict separation between Look Disadvantages/Emotional Constraints (`negativeNotes`) and graphical `negative_prompt`.
  - Added `ReferenceDetailedReportPanel` below the 3-column workbench with one-click copy buttons (`Copy Full Report`, `Copy All` keywords/motions, `Copy Look JSON`) and editable auto-fill for all 7 `CharacterLookVariant` fields (`label`, `wardrobe`, `positiveNotes`, `negativeNotes`, `poseAction`, `voiceStyle`, `linkedProps`).
  - Wired `audience` and `onChangeAudience` from `AppWorkspaceRouter` so users can save directly into any character as a **new** or **updated** Look Variant in one click.

### v1.2.56
- **Reference Library Image & Video Thumbnails** (`ReferenceThumbnail.tsx`, `ReferenceLibraryPane.tsx`, `ReferenceDetailedReportPanel.tsx`):
  - Added reusable `ReferenceThumbnail` component rendering live `<img>` thumbnails for raster image references and keyframe/first-frame `<video src="...#t=0.1">` thumbnails with film badge for video references (graceful fallback to icon tile on load error or non-raster formats like PSD/AI/RAW/TIFF).
  - Replaced plain 32×32 icon boxes in `ReferenceLibraryPane` with crisp 48×48 (`h-12 w-12`) thumbnails and added a matching 44×44 thumbnail in the `ReferenceDetailedReportPanel` header.

### v1.2.57
- **Scrollable Viewport-Locked Reference Workbench** (`ReferenceAnalyzerView.tsx`, `ReferenceLibraryPane.tsx`, `ReferencePreviewPane.tsx`, `ReferenceInspectorPane.tsx`):
  - Locked the 3-column Reference Analyzer grid to desktop viewport height (`lg:h-[calc(100vh-215px)] lg:max-h-[760px]`) so long reference libraries (30+ items) never stretch off-screen.
  - **Left Pane (`ReferenceLibraryPane`)**: pinned Header, Group Tabs, and Search bar at top (`shrink-0`); scrolling now happens strictly below the Search bar (`min-h-0 flex-1 overflow-y-auto`).
  - **Right Pane (`ReferenceInspectorPane`)**: pinned Header at top, scrollable controls & analysis summary in the middle, and pinned **`Use in Studio`** quick-action footer at the bottom so action buttons are always visible.

### v1.2.58
- **Organized 5-Tab Reference Report with Environment, Hero Prop & Studio Briefs** (`references.ts`, `referenceAnalyzer.ts`, `ReferenceDetailedReportPanel.tsx`, `ReferenceStudioBriefsTab.tsx`, `ReferenceAnalyzerView.tsx`, `ReferenceInspectorPane.tsx`):
  - Expanded `analyzeReferenceItem` (`maxTokens: 3200`) to extract **`environmentDraft`**, **`propDraft`**, and structured **`studioBriefs`** (`imageGen`, `audioGen`, `videoGen`) alongside `detailedReport`, `keywords[]`, `motionStrings[]`, and the 7-field `characterLookDraft`.
  - Reorganized `ReferenceDetailedReportPanel` into a compact, same-screen **5-tab layout** (`Overview`, `Character Look`, `Environment`, `Hero Prop`, `Image / Audio / Video`) with `max-h-[320px]` inner scroll so everything stays clean and reachable without endless vertical sprawl.
  - Added 1-click **Save Environment** (`environmentCards`) and **Save Hero Prop** (`propCards`) actions right alongside **Save Character Look**, plus dedicated **Copy** and **Send to Studio** buttons for Image, Audio, and Video generation briefs.
  - All extracted analysis JSONs continue persisting directly inside `09_references/analysis_cache/<id>.json`.

### v1.2.59
- **Resilient JSON Parse Fix & Side-by-Side Analyze / Report Buttons** (`llm.ts`, `referenceAnalyzer.ts`, `ReferenceInspectorPane.tsx`):
  - Added `escapeControlCharsInStrings` inside `sanitizeJsonCandidate` (`src/utils/llm.ts`) to escape literal newlines, carriage returns, tabs, and invalid backslash escapes inside quoted LLM JSON strings (resolving WKWebView `JSON Parse error: Unable to parse JSON string`).
  - Added regex/raw-text fallback around `extractJsonObject` in `analyzeReferenceItem` and raised `maxTokens` to `4096` so large detailed reports never crash on local/smaller LLMs.
  - Placed **`Analyze AI`** and compact **`Report ↓`** buttons side-by-side in `ReferenceInspectorPane` (removing the duplicate bottom jump button inside the analysis box).

### v1.2.60
- **Removed Duplicate Per-Card Delete Button in Reference Library** (`ReferenceLibraryPane.tsx`):
  - Removed the redundant per-card Trash button next to each thumbnail so deletion is handled cleanly from the single Delete button in the `Analyzer & Controls` header, giving reference names extra horizontal space.

### v1.2.61
- **Docked Bottom-Right Reference Tray & Compact Side-by-Side Studio Briefs** (`ReferenceAttachBar.tsx`, `ReferenceStudioBriefsTab.tsx`):
  - Converted `ReferenceAttachBar` from a top-of-page banner into a sleek **bottom-right floating pill & expandable drawer** (`fixed bottom-4 right-5 z-40`) with thumbnails, `Sent` badge, per-item `Copy`, and `Copy All`, keeping the top of Image/Audio/Video/Story studios completely clean.
  - Added compact sub-tabs (**`All 3 Side-by-Side`** | **`Image`** | **`Audio`** | **`Video`**) inside `ReferenceStudioBriefsTab` so all three generation briefs can be scanned together at a glance or viewed individually inside a tight same-screen layout.

### v1.2.62
- **Unified Single-Location Reference Dock Across All 4 Studios** (`AppWorkspaceRouter.tsx`):
  - Confirmed `ReferenceAttachBar` is the **only** reference overlay mounted across all 4 `Use in Studio` destinations (`Image Gen`, `Video Gen`, `Audio Studio`, `Story Studio`), with zero top-of-page duplicate banners anywhere in `src/`.
  - Relocated its mount to the bottom of `<main>` right alongside its `fixed bottom-4 right-5 z-40` docked floating layout for clean DOM stacking order.

### v1.2.63
- **Exact Video Player Snapshot Button in Reference Analyzer** (`ReferencePreviewPane.tsx`, `ReferenceAnalyzerView.tsx`):
  - Added a **`Snapshot`** button (Camera icon) right beside **`Extract Frames`** inside the video reference preview.
  - Captures the exact current frame at `video.currentTime` (whether playing or paused) via built-in FFmpeg (`ffmpeg -y -ss <sec> -i ... -frames:v 1 -q:v 2`) into `09_references/extracted_frames/<id>/snapshot_<ms>.jpg` in Tauri mode (with offscreen `<canvas>` fallback in web mode) and appends it directly to `extractedFrames` (and automatically updates the video thumbnail if none existed).

### v1.2.64
- **Save Video Snapshot / Keyframe as Standalone Image Reference** (`ReferencePreviewPane.tsx`, `ReferenceAnalyzerView.tsx`):
  - Added a compact **`Save` / `সেভ`** (`ImagePlus`) button right beside each frame label inside the `Extracted Keyframes` / Snapshots grid.
  - Clicking it copies the snapshot into **`09_references/images/`** (Tauri desktop mode via `copyFileToDir`) or stores its image data URL in web mode, adds it to the Reference Library as a standalone **`image`** reference, switches the filter if needed, and selects it immediately so users can run dedicated **Image Analysis** on that exact frame.

### v1.2.65
- **VideoGenStudio Reference Video, Character Lock, Auto Motion Import & Motion Override Panel** (`VideoStudioMotionTransferPanel.tsx`, `VideoStudioView.tsx`):
  - Added a collapsible **`Reference Video Motion Transfer & Character Lock`** panel directly inside **VideoGenStudio**.
  - **Reference Video Selector**: pick analyzed video references from `09_references/videos/` (auto-synced via `afas_references_updated`) or upload any local video, with inline preview, **`Motion Control Mode`** (`Prompt-Guided Motion`, `DWPose / ComfyUI`, `Kling / Runway Act-One`), and **`Motion Strength`** slider (`0.10–1.00`).
  - **Character & Look Lock**: select any Production Bible character & Look Variant, automatically reading locked Base Face anchors (`afas_img_char_base_face_v1`) from ImageGenStudio with live thumbnail & lock badge.
  - **Auto Motion Import & Override Prompt**: auto-imports `motionStrings[]`, camera direction, pacing & transitions from the selected analyzed video reference, lets users write custom **`Motion Override Changes`**, and injects the combined block non-destructively into `assembledPrompt` (plus 1-click **`Apply to Motion Prompt`**).

### v1.2.66
- **Fixed `Invalid regular expression: missing terminating ] for character class` in Reference Analyzer** (`referenceAnalyzer.ts`, `llm.ts`):
  - Replaced the template-literal `new RegExp(...)` inside `grabField` (`src/utils/referenceAnalyzer.ts`) with a zero-RegExp character scanner so unescaped backslashes can never trigger a `RegExp` syntax error.
  - Fixed the extra backslash emitted in `escapeControlCharsInStrings` (`src/utils/llm.ts`) for invalid JSON escape sequences.

### v1.2.67
- Fixed TypeScript error `TS2322` in `src/components/VideoStudioView.tsx:832` where `audience?: AudienceProfile` was passed to `VideoStudioMotionTransferPanel` whose prop required non-optional `AudienceProfile`.
- Updated `VideoStudioMotionTransferPanelProps.audience` to optional (`AudienceProfile | undefined`) with safe optional chaining (`audience?.characterCards || []`).

### v1.2.68
- Added **Staging Draft → Side-by-Side Diff Review → Explicit Approve & Merge** workflow (`ConceptDiffReviewModal.tsx` & `PendingConceptDraftBanner.tsx`) between `Reference Analyzer` and `Film Concept`:
  - Generated concepts remain in `09_references/film_concept_from_refs.json` as a safe pending draft until explicitly reviewed and approved.
  - Per-field diff (`NEW` / `CHANGED` / `SAME`), inline editing, and per-item `Add New / Update / Skip` controls for Characters, Environments, and Hero Props.
  - Live change summary, `Save Draft (Merge Later)`, in-app `Discard` confirmation (no `window.confirm()`), and `Approve & Merge Selected` confirmation gate.
  - Added header `View Concept ↓` shortcut + auto-scroll inside `ReferenceAnalyzerView`.
- Strengthened **Global Safe Undo / Redo** (`src/utils/undoHistory.ts`): added `audience.characterCards`, `audience.environmentCards`, `audience.propCards`, `audience.plotBeats`, and core Film Concept field diffs to `isStructuralChange` so merges and edits commit immediately with 0ms delay and can always be reversed/reapplied via Header Undo/Redo or `Ctrl/Cmd+Z` / `Ctrl/Cmd+Shift+Z` / `Ctrl+Y`.

### v1.2.69
- Added **Multimodal Vision Support** in `src/utils/llm.ts` (`LlmRequestOptions.imageDataUrls`) and `src/utils/referenceAnalyzer.ts` (`loadReferenceImageDataUrls`):
  - Image references and up to 3 extracted/snapshot video keyframes are resized to compact JPEG data URLs and sent directly to local OpenAI-compatible vision endpoints (LM Studio, Ollama, llama.cpp) and Gemini REST API.
  - Includes automatic graceful text-only retry if a selected text-only model returns HTTP 400/415/422 for image payloads.
- Added persisted **`Direct Literal (Unfiltered)`** toggle (`afas_ref_direct_literal_mode_v1`, default ON for local vision workflows) in `ReferenceInspectorPane.tsx`:
  - Instructs local uncensored models to report visible content directly and literally without euphemisms, softening, or rewriting, preserving verbatim terms across `detailedReport`, `subjectDetails`, `englishPromptTokens`, `keywords`, `characterLookDraft`, and `studioBriefs` (`imageGen`, `audioGen`, `videoGen`).
  - Note: Cloud APIs continue to enforce their own server-side safety policies regardless of app-side prompts.

### v1.2.70
- Fixed remaining `JSON Parse error: Unable to parse JSON string` crash in `Reference Analyzer` (`Generate Film Concept` & truncated local vision outputs):
  - `src/utils/llm.ts`: Enhanced `extractJsonObject` to close dangling unclosed string quotes before `autoCloseBrackets`, and added zero-RegExp `grabJsonStringField` / `grabJsonStringArray` fallback helpers.
  - `src/utils/referenceAnalyzer.ts`: Raised `generateConceptFromReferences` `maxTokens` from `2400` to `4096` and wrapped `extractJsonObject` in a resilient zero-RegExp fallback parser so malformed/truncated local LLM outputs never crash the UI.

### v1.2.71
- Added **Clean, Reset & Reversible Undo/Redo** inside `Reference Analyzer` (`ReferenceResetModal.tsx`, `ReferenceInspectorPane.tsx`, `ReferenceAnalyzerView.tsx`):
  - Local `refPast` / `refFuture` history stack (up to 20 snapshots) automatically captures state before every single analyze, batch analyze, clear, or reset.
  - Compact toolbar **`Undo` / `Redo` / `Reset`** controls plus per-item **`Clear`** (`RotateCcw`) button beside `Report ↓`.
  - WKWebView-safe `ReferenceResetModal` lets users safely clear the selected item's analysis, reset all analysis reports, or clear the synthesized concept draft — without deleting uploaded image/video/text files.

### v1.2.72
- Added **Provider & Model Selection** directly inside `Reference Analyzer` (`ReferenceInspectorPane.tsx`, `ReferenceAnalyzerView.tsx`, `referenceAnalyzer.ts`):
  - Lists enabled LLM providers sorted `FREE` / `free_local` first, displaying only live/verified models (`model`, `loadedModels`, `customModels`).
  - Persists chosen provider & model (`afas_ref_llm_prov_v1`, `afas_ref_llm_model_v1`) and routes single Analyze, Batch Analyze, and Generate Film Concept through the exact selected provider and model.

### v1.2.73
- Added **Auto-Unload Local Models Engine** (`src/utils/localModelUnload.ts`):
  - Best-effort automatic memory release after local job completion across **Ollama** (`keep_alive: 0`), **LM Studio** (`POST /api/v1/models/unload` / `/v1/models/unload`), **ComfyUI** (`POST /free`), **Automatic1111 / Forge** (`POST /sdapi/v1/unload-checkpoint`), and **TabbyAPI** (`POST /v1/model/unload`).
  - Cloud APIs are safely skipped; `llm.ts` respects persisted `afas_auto_unload_local_v1` (default ON) and supports `skipAutoUnload` for batch operations.
- Added calm, realistic **System Performance Monitor** pill (`src/components/SystemPerfPill.tsx`) in the Header:
  - Displays real JS Heap RAM (when available, otherwise honest `Normal (OS managed)`), logical CPU core count, and live UI responsiveness FPS with calm thresholds (`Smooth` / `Busy` / `Heavy`).
  - Includes inline `Auto-Unload Local Models` toggle and 1-click **`Free VRAM / Unload Now`** button.

### v1.2.74
- Added **Real OS System Metrics** (`src-tauri/src/sys_metrics.rs`, zero new Cargo dependencies):
  - Returns live **CPU usage %**, **RAM usage % (`used GB / total GB`)**, and **Hard Disk free space (`free GB / total GB`)** on macOS, Linux, and Windows via `get_system_metrics`.
- Upgraded **`SystemPerfPill.tsx`** in Header:
  - Compact pill shows live **`CPU X% · RAM Y%`** (with calm emerald/amber/rose thresholds so normal usage never looks alarming).
  - Expandable popover shows CPU, RAM, and Disk progress bars, UI FPS, `Auto-unload local models` toggle, and 1-click **`Free VRAM / Unload Now`** button.

### v1.2.75
- Fixed narrow **System Performance Monitor** popover (`src/components/SystemPerfPill.tsx`): replaced non-standard Tailwind class `w-76` with `w-[340px] sm:w-[360px]` and added `whitespace-nowrap` on header badge, labels, and values so CPU, RAM, and Disk rows sit cleanly on single lines.
- Added **LLM Provider & Model Selector** inside **Book Publishers** (`src/components/book/BookLlmSelectorBar.tsx`, `src/components/BookPublishers.tsx`): sorts `FREE` / `free_local` providers first, lists only live/verified models, persists choices (`afas_book_llm_prov_v1`, `afas_book_llm_model_v1`), and routes all Book/Comic LLM generation & translation calls through `activeBookLlm`.

### v1.2.76
- Added **AI Model Defaults & Global Custom Instructions** inside **Settings** (`src/utils/llmDefaults.ts`, `src/components/settings/LlmDefaultsSettingsCard.tsx`, `src/components/SettingsView.tsx`):
  - Toggleable **Global Custom Instructions** textarea appended centrally to `systemPrompt` inside `generateWithLlm` (`src/utils/llm.ts`).
  - Full parameter controls with live sliders: **Temperature** (`0.0–2.0`), **Top-P** (`0.1–1.0`), **Max Tokens** (`256–16384`), **Frequency Penalty** (`0.0–2.0`), **Presence Penalty** (`0.0–2.0`), optional **Seed**, and **Stop Sequences**.
  - Includes 1-click **`Precise (JSON)`**, **`Balanced`**, **`Creative (Story)`** presets and **`Reset`**.
  - Persists to `localStorage` (`afas_llm_generation_defaults_v1`) and applies across all LLM-powered studios.

### v1.2.77
- Added **5 built-in 1-click Custom Instruction Samples** directly inside **Settings → AI Model Defaults & Custom Instructions** (`src/utils/llmDefaults.ts`, `src/components/settings/LlmDefaultsSettingsCard.tsx`):
  - `Cinematic Realistic`, `BN Dialogue + EN Visuals`, `Strict JSON & Continuity`, `Fast Reels / Shorts`, and `Story Book Prose`.
  - Click appends cleanly without overwriting existing instructions (with duplicate check) plus a compact `Clear` button.

### v1.2.78
- Fixed **LM Studio auto-unload** (`src/utils/localModelUnload.ts`):
  - Removed the unsupported `"model"` key that triggered `unrecognized_keys` on `POST /api/v1/models/unload`, sending strictly `{ "instance_id": "..." }`.
  - Added `GET /api/v1/models` lookup to resolve exact `loaded_instances[].id` values before unloading.
  - Removed the invalid `POST /v1/models/unload` fallback that logged `Unexpected endpoint or method`.

### v1.2.79
- **Draw Things (Local macOS · HTTP API — FREE) Integration**:
  - Added `draw_things_local` preset in `src/utils/storage.ts` (`http://127.0.0.1:7860`, `tier: "free_local"`, `$0` cost, Bridge Mode OFF).
  - Created `src/utils/drawThingsApi.ts` helper for `GET /sdapi/v1/options` (fallback `GET /`) active model detection and `POST /sdapi/v1/txt2img` & `/sdapi/v1/img2img` generation (omitting `model` when blank to use the active UI model, or passing an exact `.ckpt` filename).
  - Routed Draw Things inside `fetchAvailableModels()` and `loadAndActivateModel()` in `src/utils/llm.ts` with honest API limitation messaging (Draw Things HTTP API reports the currently loaded UI model and does not expose a full installed-models directory list or standalone `load-model` endpoint).
  - Wired Draw Things generation inside `src/components/ImageGenStudio.tsx` while keeping every file in `src/` strictly `<= 1,000` lines.


### v1.2.80
- **TypeScript Fix (`src/utils/llm.ts`)**: Moved the `isDrawThingsProvider(provider)` check from `fetchAvailableModels()` into `loadAndActivateModel()`, fixing `TS2304: Cannot find name 'cleanModel'` and `TS2322: Type 'string' is not assignable to type 'LlmModelOption[]'`.


### v1.2.81
- **Voicebox (Local macOS · TTS & Voice Cloning) Integration**:
  - Added `voicebox_local` preset in `src/utils/storage.ts` (`http://127.0.0.1:17493`, `category: "voice"`, `tier: "free_local"`, `$0` cost).
  - Created `src/utils/voiceboxApi.ts` supporting `GET /profiles` (live profile discovery), `POST /generate` (raw WAV / base64 WAV audio synthesis by `profile_id`), and `POST /speak` (local playback).
  - Routed Voicebox inside `fetchAvailableModels()` and `loadAndActivateModel()` in `src/utils/llm.ts` so **API Hub → Fetch Models** lists saved Voicebox profiles live.


### v1.2.82
- **Draw Things Active Model Detection Fix (`src/utils/drawThingsApi.ts`)**:
  - Broadened JSON model extraction across `model`, `sd_model_checkpoint`, `model_file`, `model_name`, `checkpoint`, `active_model`, nested `config`/`parameters`/`options`, and any `.ckpt`/`.safetensors` string value.
  - Added `DRAW_THINGS_ACTIVE_SENTINEL` (`"active"`) fallback when Draw Things responds HTTP 200 without an explicit model key, preventing `0 models returned by /models` errors in Image Generation while omitting `model` on generation requests so Draw Things uses whichever model is active in its UI.


### v1.2.83
- **WKWebView CORS `Load failed` Permanent Fix (`src-tauri/src/local_http.rs`)**:
  - Added zero-dependency Rust localhost HTTP proxy command `local_http_request` (strictly restricted to `127.0.0.1` / `localhost` / `[::1]`) using the OS `curl` binary via `spawn_blocking` and stdin `--data-binary @-` (safe for large base64 `img2img` payloads, non-blocking for long M1 renders).
  - Registered `local_http::local_http_request` in `src-tauri/src/main.rs` and added `isLocalhostUrl()` / `localHttpRequest()` in `src/utils/tauri.ts`.
  - Updated `src/utils/drawThingsApi.ts` and `src/utils/voiceboxApi.ts` to route localhost HTTP requests through Rust IPC inside Tauri, bypassing macOS WKWebView CORS blocks (`TypeError: Load failed` in 0.0s).


### v1.2.84
- **Draw Things `HTTP 422` & API Hub Live Fetch Fix**:
  - Removed duplicate `cfg_scale` key in `src/utils/drawThingsApi.ts`, sending only `guidance_scale` to satisfy Draw Things' strict HTTP API validation (`must only specify one of ["guidance_scale", "cfg_scale"]`).
  - Updated `handleFetchModels()` in `src/components/ApiHubView.tsx` so `Draw Things` and `Voicebox` call live `fetchAvailableModels()` instead of returning an empty static catalog.


### v1.2.85
- **Global Image Generation Defaults & Negative Prompt Settings**:
  - Added `src/utils/imageDefaults.ts` (`afas_image_gen_defaults_v1`) with persisted default negative prompt, positive quality suffix, size, steps, CFG/guidance scale, seed, auto-apply toggle, and 4 built-in 1-click presets (`SDXL Cinematic (Ragnarok)`, `M1 Fast Lightning (4–6 steps)`, `Photoreal Portrait Lock`, `Widescreen Film Frame (16:9)`).
  - Created `src/components/settings/ImageDefaultsSettingsCard.tsx` and mounted it inside `src/components/SettingsView.tsx` below `LlmDefaultsSettingsCard`.
  - Wired `loadImageDefaults()` into `src/components/ImageGenStudio.tsx` so global defaults apply automatically when Image Studio opens or when a field is left blank, while manual studio edits always override them.


### v1.2.86
- **Top Window Title Version Sync Fix (`src-tauri/tauri.conf.json`)**: Updated stale `"title": "AI Film Studio Pro v1.2.20"` to `"title": "AI Film Studio Pro v1.2.86"` so the macOS/desktop top title bar matches `package.json`, `index.html`, and the in-app header badge on every release.


### v1.2.87
- **Disk-First Binary Media Storage Engine (`src-tauri/src/media_store.rs` + `src/utils/mediaStore.ts`)**:
  - Added zero-dependency Rust commands `save_data_url_asset` and `read_media_as_data_url` (registered in `src-tauri/src/main.rs`) to save/read real binary files (`.png`, `.jpg`, `.webp`, `.wav`, `.mp3`, `.m4a`, `.ogg`, `.mp4`, `.mov`, `.webm`) inside project folders instead of bloating JSON manifests with base64 text.
  - Added `imageFilePath` and `mediaRelativePath` fields to `AdAsset` (`src/types/studio.ts`).
  - Updated `saveAssetRecord()` in `src/components/ImageGenStudio.tsx` so generated images save directly to disk with proper extensions right alongside `.prompt.txt`, then link lightweight asset URLs via Tauri's `convertFileSrc` protocol.
  - Synced all 7 versioned files including `src-tauri/tauri.conf.json` window `"title"` to `AI Film Studio Pro v1.2.87`.


### v1.2.88
- **TypeScript Fix (`src/utils/mediaStore.ts`)**: Replaced non-existent `toAssetUrl` import with the existing `getLocalMediaUrl` helper exported from `src/utils/tauri.ts`, fixing `TS2305`.


### v1.2.89
- **Local-First Image Config Priority & Explicit Global Override Buttons**:
  - Updated `src/utils/imageDefaults.ts` (`autoApplyToStudio: false` by default) and `src/components/ImageGenStudio.tsx` so local studio dimensions, steps, CFG, and seed always take priority and are never silently overwritten on mount.
  - Added **Pull Global Prompts** and **Apply All Global** 1-click buttons plus `768x1024`, `832x1216`, and `1216x704` resolution presets inside `src/components/image/ImageGenConfigPanel.tsx`.
  - Synced all 7 versioned files and `src-tauri/tauri.conf.json` window `"title"` to `AI Film Studio Pro v1.2.89`.


### v1.2.90
- **Local LLM Model Loading Fix (`src/utils/llm.ts`)**: Routed all localhost LLM `fetchAvailableModels()` calls (`LM Studio`, `Ollama` `/v1/models` & `/api/tags`, `LocalAI`, custom local servers) through the Rust IPC `local_http_request` proxy inside Tauri so macOS WKWebView CORS blocks never hide local LLMs.
- **Draw Things Dual-Transport Probe (`src-tauri/src/local_http.rs` + `src/utils/drawThingsApi.ts`)**: Added zero-dependency Rust `check_local_port` TCP probe and `checkDrawThingsTransports()` (checks both `HTTP 7860` and `gRPC 7859`) plus automatic render duration tracking (`afas_drawthings_last_ms_v1`).
- Synced all 7 versioned files and `src-tauri/tauri.conf.json` window `"title"` to `AI Film Studio Pro v1.2.90`.


### v1.2.91
- **Project Workspace File Manager Delete Fix (`WorkspaceDeleteModal.tsx` + `ProjectWorkspaceView.tsx`)**:
  - Replaced blocked `window.confirm()` inside `handleDeleteNode()` (which silently fails on macOS WKWebView/Tauri) with a new WKWebView-safe in-app confirmation modal (`src/components/workspace/WorkspaceDeleteModal.tsx`, supports `Escape` cancel, warning for folder deletion, and loading state).
  - Fixed tab/folder cleanup matching (`p === node.path || p.startsWith(node.path + "/")`) so deleting a file/folder never closes unrelated sibling paths with a shared prefix.
  - Synced all 7 versioned files and `src-tauri/tauri.conf.json` window `"title"` to `AI Film Studio Pro v1.2.91`.


### v1.2.92
- **Draw Things `img2img` `init_images[0]` Base64 Fix (`src/utils/drawThingsApi.ts`)**: Added `resolveRefImageBase64()` to convert Tauri `asset://` URLs, local disk paths (via Rust `readMediaAsDataUrl`), `http(s)` URLs, and `data:` URIs into clean whitespace-free base64 before sending `init_images[0]`, fixing `HTTP 422 DecodingError.dataCorrupted`.
- Synced all 7 versioned files and `src-tauri/tauri.conf.json` window `"title"` to `AI Film Studio Pro v1.2.92`.


### v1.2.106
- **Delete Confirmation Modal Day/Night Contrast Fix (`src/components/workspace/WorkspaceDeleteModal.tsx`)**: Replaced Tailwind classes overridden by `html.light` (`bg-slate-950/75` opaque white backdrop, invisible `text-white` title, and washed-out `Cancel` button) with explicit theme-aware colors and a proper semi-transparent blurred backdrop so the modal looks crisp in both Day (Light) and Night (Dark) modes.
- Synced all 7 versioned files and `src-tauri/tauri.conf.json` window `"title"` to `AI Film Studio Pro v1.2.106`.

### v1.2.106
- **Book Publishers Direct Image Generation Fix (`createBookActionHandlers.ts`)**: Routed Draw Things requests through `generateWithDrawThings()` and localhost OpenAI-compatible image providers through Rust IPC `localHttpRequest()` to eliminate macOS WKWebView CORS `Load failed` errors. Also saves generated artwork as real `.png` files under `06_storybook_flipbook/<lang>/images/` on disk.
- **Book Publishers Exact Chapter/Shot Image Matching & Ordering (`createBookActionHandlers.ts`, `StoryBookMode.tsx`, `ComicBookMode.tsx`, `BookPublishers.tsx`)**: Replaced loose `keyframeAssets[0]` fallback with strict `(sceneNumber, shotNumber)` / `shotLabel` matching so unrelated shots (e.g., S1 wedding photo on S5 apartment life) never leak across pages, and added numeric shot sorting (`S1`..`S12`) inside each chapter.

### v1.2.106
- **Two-Way Aspect Ratio ↔ Resolution Sync (`ImageGenStudio.tsx`, `ImageGenConfigPanel.tsx`)**: Clicking the `16:9`, `9:16`, `1:1`, or `4:5` ratio buttons now immediately updates `imgConfig.size` (`1280x720`, `720x1280`, `1024x1024`, `896x1120`) so both the config summary badge and the generated API request (Draw Things & OpenAI-compatible providers) use the chosen dimension. Added `896x1120 (4:5)` to the Resolution dropdown and synced the active ratio pill back whenever Resolution or `Apply All Global` changes.

### v1.2.106
- **App-Wide Clean Project Switching (`AppWorkspaceRouter.tsx`, `blankProject.ts`)**: Keyed all project-scoped views (`ReferenceAnalyzerView`, `AudienceFlowView`, `StoryStudioView`, `ImageGenStudio`, `AudioStudioView`, `VideoStudioView`, `BookPublishers`, `VideoEditorView`) with `projectKey = activeProjectPath || activeProjectName || "default"` so switching projects cleanly remounts every view with zero stale state. Added `ref_analyzer_selected_id`, `ref_analyzer_group`, and `afas_focused_reference_id_v1` to `PER_PROJECT_UI_KEYS` so old selections are cleared on switch. Also synced stale `appVersion` prop in `AppWorkspaceRouter.tsx`.
- **Reference Analyzer Fresh Reload & Loader (`ReferenceAnalyzerView.tsx`)**: Immediately clears previous project items/concept/history/errors on `activeProjectPath` change, reloads `references_index.json` and `film_concept_from_refs.json` via `Promise.all` with a cancellation guard against race conditions, selects a valid item from the new project, dispatches `afas_references_updated`, and displays a visible loading banner during reload.

### v1.2.106
- **Stop / Cancel Button for Live Image Generation (`ImageGenStudio.tsx`, `drawThingsApi.ts`)**: Added a red **Stop / বন্ধ করুন** button beside **Generate Live Image** whenever generation is active. Uses a cancel token + `AbortController` to abort browser `fetch` requests immediately, discards late-arriving responses so cancelled runs never overwrite state or save unwanted files, and sends a best-effort `POST /sdapi/v1/interrupt` request to Draw Things via Rust IPC.

### v1.2.106
- **Full Disk Cleanup When Deleting Generated Images (`ImageGenLibrarySection.tsx`, `ImageGenStudio.tsx`)**: Deleting an image card from the Saved Designs & Frames library now opens the WKWebView-safe `WorkspaceDeleteModal` confirmation and removes **both** the binary image file (`.png`/`.jpg`/`.jpeg`/`.webp`/`.gif`, via `imageFilePath`, `mediaRelativePath`, and stem-matching fallback for older assets) **and** its companion `.prompt.txt` file from the project folder on disk via Rust `deleteDiskPath()`.

### v1.2.106
- **App-Wide Semantic Concise Prompt Engineering (`promptGuidelines.ts`, `createQuickShotActions.ts`, `createBulkGenerateActions.ts`)**: Rewrote all Image, Video, Audio, SRT, Prop, Storybook, Comic, Translation, and Storyboard system prompts into ultra-concise, keyword-first semantic instructions (**max 2–3 lines / 20–45 words** per visual/motion prompt) with zero filler words and strict **Prev→Curr→Next** character face, wardrobe, prop, and lighting continuity. Trimmed bloated positive/negative cue defaults so both Draw Things/SDXL and small local LLMs follow instructions accurately.

### v1.2.106
- **TypeScript Build Fixes (`ImageGenLibrarySection.tsx`, `ImageGenStudio.tsx`)**: Added required `ProjectTreeNode` fields (`rel_path`, `size_bytes`, `ext`, `children`) to `pendingNode` in `ImageGenLibrarySection.tsx`, and moved the `genCancelTokenRef`/`myToken` cancellation guard out of `handleTestConnection` into `handleGenerateImage`'s `catch` block.

### v1.2.106
- **Scoped Clear & Reset Buttons (`SectionClearResetButton.tsx`, `AppWorkspaceRouter.tsx`)**: Added a WKWebView-safe **Clear & Reset / ক্লিয়ার ও রিসেট** button to **Image Generation** (`03_images/`), **Audio Studio** (`04_audio/`), **Video Studio** (`05_video_clips/`), and **Book Publishers** (`06_storybook_flipbook/`). Confirming deletes ONLY that specific subfolder on disk (via recursive Rust `delete_path`), clears its scoped `localStorage` keys and React state, and remounts the view cleanly without touching the rest of the project.
- **Draw Things Remote Stop Feedback (`drawThingsApi.ts`, `ImageGenStudio.tsx`)**: Upgraded `interruptDrawThings()` to try `POST /sdapi/v1/interrupt`, `/interrupt`, and `/sdapi/v1/skip` and return whether the server accepted it. If Draw Things HTTP API (port 7860) does not support remote interrupt, the app now tells the user honestly while still discarding any late result locally.

### v1.2.106
- **Strict Positive / Negative Prompt Separation (`ImageGenStudio.tsx`)**: Removed the hardcoded `Negative: blurry, distorted hands, extra limbs, duplicate face...` line, `[KEYFRAME | ...]` header, and bloated `Consistency:` sentence from `assembledPrompt` so Draw Things and copy-paste receive ONLY clean positive visual keywords. Also added automatic extraction in `handleGenerateImage()` that strips any pasted `Negative: ...` text from the positive prompt and merges it strictly into the dedicated `negativePrompt` / `negative_prompt` API field.

### v1.2.106
- **App-Wide Negative Prompt Separation (`ReferenceStudioBriefsTab.tsx`, `AudioStudioView.tsx`, `BookPublishers.tsx`, `createBookActionHandlers.ts`, `promptGuidelines.ts`)**: Removed all negative phrases (`Negative: ...`, `no text`, `no speech bubbles`, `Audio Negative`) from positive assembled/copied prompts across Reference Briefs, Audio Studio, Story Book, and Comic Book. Book Publishers now passes clean negative exclusions strictly inside Draw Things' dedicated `negativePrompt` field.

### v1.2.106
- **Photoreal Single-Portrait Default for Character Design (`promptGuidelines.ts`, `imageGenHelpers.ts`)**: Replaced the multi-view `character turnaround sheet` prompt (which caused cartoon bias and tiny blurry faces on SDXL/Draw Things) with a **RAW candid single photorealistic studio portrait** (85mm, head-and-shoulders close-up, natural skin pores, sharp eyes, centered bindi). Added cartoon/illustration/multiple-views exclusions to `DEFAULT_IMAGE_NEGATIVE_PROMPT` and tuned default `cfgScale` to `5.0` and `steps` to `28`.
- **Bilingual Prompt Learning & Templates Section (`PromptLearningTemplatesPanel.tsx`, `ImageGenStudio.tsx`)**: Added a collapsible **Prompt Learning & Templates (BN + EN Guide)** panel with 6 practical templates (Base Face Portrait, Full-Body Outfit, Close-Up Bindi Lock, Empty Location Plate, Hero Prop Macro, Inpaint Extra-Limb Fix). Each shows Bengali + English guidance, separate Positive/Negative copy buttons, Draw Things settings tips, and 1-click **Apply**.

### v1.2.106
- **Dedicated `How to Write Prompts` Hub (`PromptGuideView.tsx`, `promptGuideData.ts`, `Sidebar.tsx`, `AppWorkspaceRouter.tsx`, `studio.ts`)**: Added a new Sidebar page featuring a trilingual (**English · বাংলা · हिन्दी**) A–Z prompt engineering guide (4-slot formula with `[YOUR DATA]` placeholders, Positive vs. Negative separation, Face/Bindi/Outfit consistency rules, Draw Things SDXL sweet-spot settings), live search, category filters, and **44 copy-ready templates** across **Image (18)**, **Video (10)**, **Audio (8)**, and **Text / Books (8)** with separate 1-click **Copy Positive** and **Copy Negative** buttons.

### v1.2.106
- **Complete Multi-Engine Prompt Bible (`promptBibleExtra.ts`, `PromptGuideView.tsx`, `promptGuideData.ts`)**: Expanded `How to Write Prompts` from 44 to **70 copy-ready templates** and added a trilingual (**EN · বাংলা · हिन्दी**) **Multi-Engine Cheat Sheet** covering **SDXL / Juggernaut XL**, **FLUX.1 (Dev / Schnell / Pro)**, **Midjourney v6/v7**, **Google Imagen / Gemini Image**, **Wan 2.1 / Kling / Veo / LTX**, and **Voicebox / ElevenLabs / Suno / Lyria** — including natural-prose FLUX prompts, typography posters, stylized MJ presets, advanced video camera moves, and extra audio/foley cues.

### v1.2.107
- **Default Character Design -> Real Photorealistic Full-Body Multi-View Character Sheet**:
  - Updated `buildImageDesignSystemPrompt("character_sheet")` in `src/utils/promptGuidelines.ts` to default to a real-life studio photography horizontal 3-view full-body turnaround sheet (front view, side profile, back view) of the exact same real human actor on a seamless neutral gray cyclorama.
  - Updated `buildCharacterLookPrompt()` in `src/components/image/imageGenHelpers.ts` (both default base sheet and look variants) to generate full-body head-to-toe photorealistic turnaround sheets with strict anti-cartoon photography language.
  - Removed `"character sheet, multiple views"` from `DEFAULT_IMAGE_NEGATIVE_PROMPT` and `IMG_NEG` in `src/data/promptGuideData.ts` so SDXL/Draw Things no longer suppresses the full-body character sheet layout, while strengthening anti-cartoon/anatomy guards (`comic, drawing, cgi, deformed face, extra limb, cropped feet, overlapping bodies`).
  - Updated `PromptLearningTemplatesPanel.tsx` so Template #1 is **Real Photoreal Full-Body Character Sheet (Default)** (`1216x704`, 16:9, CFG 5.0, 30 steps) and retained Single Close-Up Portrait as Template #1b for optional IP-Adapter Face Lock.

### v1.2.108
- **Master Character Reference Sheet (Front Face Close-Up + Full-Body 3-View Together)**:
  - Updated `buildImageDesignSystemPrompt("character_sheet")` in `src/utils/promptGuidelines.ts` and `buildCharacterLookPrompt()` in `src/components/image/imageGenHelpers.ts` (both base sheet and look variants) to include **BOTH** in a single real-life photorealistic studio sheet: a large sharp **front-facing head-and-shoulders close-up portrait on the left** (for face ID & IP-Adapter reuse) **AND** a **horizontal full-body 3-view lineup on the right** (front view, side profile, back view).
  - Updated `PromptLearningTemplatesPanel.tsx` so Template #1 is **Master Character Sheet: Front Face + Full-Body 3-View (Default)** (`1280x720`, 16:9 HD), while retaining **1a. Full-Body 3-View Only** and **1b. Single Front Face Close-Up Portrait** for quick 1-click switching.

### v1.2.109
- **Permanent Fix for Draw Things `img2img` HTTP 422 `init_images` Height/Width Mismatch**:
  - Added `fitDataUrlToExactSize()` inside `src/utils/drawThingsApi.ts` and updated `resolveRefImageBase64(refImageDataUrl, width, height)` in `generateWithDrawThings()`.
  - Whenever a Face Lock / reference image has different dimensions from the target generation `size` (e.g., portrait `1152px` tall face ref used with a `1024x576` / `576px` tall landscape shot), it automatically resizes/cover-crops the image on an offscreen canvas to the **exact** `width × height` before sending `init_images[0]` to Draw Things, using an upper-biased vertical crop (`0.18`) so faces and heads stay cleanly framed without distortion or HTTP 422 rejections.

### v1.2.110
- **Day (Light) Mode Contrast Fix (`src/styles/light-mode.css`)**:
  - Fixed unreadable pale-on-light text in **`How to Write Prompts`** (`PromptGuideView.tsx`), Engine Guide cards, and Positive/Negative template boxes by adding crisp `html.light` overrides for `text-emerald-100/200`, `text-rose-100/300`, `text-amber-100/200/300/90/400`, `text-indigo-200/300`, `text-fuchsia-200/300`, `text-cyan-200`, `bg-emerald-950/20`, `bg-rose-950/20`, `bg-amber-950/20`, and `bg-teal-950/20`.
- **Automatic Character Features, Location & Hero Props Consistency (`src/utils/shotConsistency.ts`)**:
  - Added reusable `buildShotConsistencyClause(shot, audience, shotDivisions)` leveraging `getBibleMatchesForShot()` and `expandAttachedKeywords()`.
  - Integrated into **`ImageGenStudio.tsx`** (keyframe prompts now automatically inject full character `ageBuild`, `wardrobe`, `visualSignature`, look overrides, location/lighting, and hero prop details instead of just bare character names) and **`VideoStudioView.tsx`** (video `assembledPrompt` now always includes `Consistency (Cast, Location & Props)`).
- **Always-Visible Scene Props & Keywords Input in Story Studio (`src/components/story/StoryStudioSceneGroupHeader.tsx`)**:
  - Added an inline **`+ প্রপস / কীওয়ার্ড লিখে Enter...`** input chip inside every Scene Group Header so users can attach custom props, location notes, and continuity keywords directly even without creating Production Bible cards first.

### v1.2.111
- **GitHub Actions macOS Build Fix (HTTP 410 Gone on `evermeet.cx`)**:
  - Replaced deprecated `https://evermeet.cx/ffmpeg/getrelease/zip` & `ffprobe/zip` URLs (which permanently return HTTP 410 / `curl: (56)`) in `.github/workflows/release.yml`.
  - Now downloads architecture-matched static `ffmpeg` & `ffprobe` builds (`arm64` for Apple Silicon / `x64` for Intel) from GitHub Releases (`vanloctech/ffmpeg-macos`) with `--retry 3` and an automatic `brew install ffmpeg` fallback.

### v1.2.112
- **Top-Featured Multi-Character, Multi-Action & Background Reaction Guide (`src/data/multiCharacterPromptGuide.ts` + `PromptGuideView.tsx`)**:
  - Added a dedicated, trilingual (**EN · বাংলা · हिन्दी**) section right at the **top** of **`How to Write Prompts`** covering multi-character shots (2–4 characters with distinct outfits, styles, poses such as standing, sitting, running in, stopping, layered environments, and background crowd/weather reactions) across **Image, Video, and Audio**.
  - Includes the **Easy 5-Slot Modular Formula** (`[SHOT & LENS] + [LEFT] + [CENTER] + [RIGHT] + [ENVIRONMENT] + [BACKGROUND REACTION]`), **4 Anti-Bleed Rules**, and **5 Copy-Ready Scenario Templates** with separate Positive/Negative copy buttons and Day/Night high-contrast styling.

### v1.2.113
- **Trilingual LoRA Usage Guide (`src/data/loraGuideData.ts` + `PromptGuideView.tsx`)**:
  - Added a dedicated, trilingual (**EN · বাংলা · हिन्दी**) **LoRA Usage Guide** inside **`How to Write Prompts`** covering base architecture matching (`SD 1.5` vs `SDXL` vs `FLUX`), safe weight ranges (`0.40–0.75`, max 1–2 LoRAs), when LoRAs are needed vs skipped, where to find Trigger Words (`Civitai` / `Hugging Face`), and exact syntax differences between **Draw Things HTTP** (trigger word only) vs **A1111/Forge** (`<lora:name:weight>`).

### v1.2.114
- **Full-Screen Zoomable Image Lightbox Modal (`src/components/image/ImageLightboxModal.tsx`)**:
  - Click any saved image in the Library or the main studio preview canvas to open a full-screen dark WKWebView-safe lightbox modal.
  - Supports **Zoom In/Out (`50%`–`300%`)**, **Fit**, keyboard shortcuts (`+`, `-`, `Esc`), full metadata display (Provider, Model, Aspect Ratio, Resolution, Steps, CFG, Seed, Filename), separate **Positive & Negative Prompt** copy boxes, and **Lock as Base Face**.
- **Cleaner Studio Preview Canvas (`src/components/image/ImageGenPreviewPane.tsx`)**:
  - Enlarged the main canvas (`min-h-[340px]`, `max-h-[460px]`), added a sleek top studio metadata bar with **Zoom** button, and made the **Assembled Prompt Output** panel **collapsible** to maximize canvas space.
- **Library Click-to-Zoom (`src/components/image/ImageGenLibrarySection.tsx`)**:
  - Added hover zoom overlay and click-to-open lightbox inspection for every saved image thumbnail.

### v1.2.115
- **Story Studio Scene Collapse & Clean Day/Night Palette Fix (`src/components/story/StoryStudioSceneGroupHeader.tsx`)**:
  - Fixed Scene Group collapse so the **`Details & Look`** panel (`Scene Details`, `Attach Env/Props`, `Keywords`, `Scene Look`) now cleanly hides inside the group whenever `!isCollapsed` is false.
  - Replaced pink/fuchsia styling (`bg-fuchsia-950/20`, `border-fuchsia-500/*`, `text-fuchsia-*`) on the Scene Details & Look panel and badges with a clean, calm **teal/slate** palette that reads crisply in both Day and Night modes.

### v1.2.127
- **Book Publishers Chapter Delete + Restore-Safe Workflow (`StoryBookMode.tsx`, `BookPublishers.tsx`, `createBookActionHandlers.ts`)**:
  - Removed the problematic chapter-level **`Translate & save all shots in this chapter`** (`🌐`) button.
  - Replaced it with a **`Delete Chapter`** (`Trash2`) button backed by WKWebView-safe `confirmOverwrite()` confirmation, reminding users they can restore deleted shots anytime via **`Sync All Shots from Story`**.
- **Strict Project-Wise Cache Isolation (`src/utils/blankProject.ts`)**:
  - Audited all `afas_*` `localStorage` keys across the codebase and added **20 missing project-scoped cache keys** to `PER_PROJECT_UI_KEYS` (including **`afas_img_char_base_face_v1`**, **`afas_book_translations_v1`**, **`afas_comic_translations_v1`**, **`afas_prompt_translations_v1`**, language/format locks, folder filters, Production Bible collapse state, and concept backups).
  - Opening or creating a new project now clears every project-specific cache completely so zero old data leaks or overwrites across projects, while keeping global app preferences (`theme`, `language`, `currency`, API keys, recent projects) intact.

### v1.2.117
- **Image Generation Day-Mode Palette & Sticky Canvas**: Replaced harsh pink/fuchsia styling in `CharacterLookVariantPanel.tsx` and amber/beige tint in `PromptLearningTemplatesPanel.tsx` with calm teal/slate studio tones, fixed pale green `POSITIVE (EN)` readability in Day mode, and made the right-side `ImageGenPreviewPane.tsx` preview canvas sticky (`lg:sticky lg:top-20 lg:self-start`) while scrolling.
- **Story Studio / Storybook Hover Fix**: Added missing `html.light .hover\:bg-slate-900\/*`, `.hover\:bg-slate-800\/*`, `.hover\:bg-slate-950\/*`, and `bg-slate-950/35` overrides in `src/styles/light-mode.css` so hovering scene rows stays light and crisp with high contrast.

### v1.2.118
- **Centralized Extensible Theme System**: Added `src/styles/themes.css` (`[data-theme="dark"]` Night Studio + `[data-theme="light"]` Day Studio semantic CSS custom properties & reusable `.theme-*` utility classes) and `src/utils/themeRegistry.ts` (`THEME_PRESETS`, `applyThemePreset`) wired into `src/App.tsx` and `src/index.css`. Future themes can now be added with one CSS token block and one registry entry.
- **Image Lightbox Theme Fix**: Fixed invisible white text/icons on light background in `ImageLightboxModal.tsx` by replacing the conflicting `keep-dark-surface` + `bg-slate-950/95` combo with semantic `.theme-*` classes and fixing `html.light .keep-dark-surface` to enforce both dark background and light text together.

### v1.2.119
- **10 Distinct Studio Theme Presets (5 Day + 5 Night)**: Expanded `src/styles/themes.css` and `src/utils/themeRegistry.ts` with 5 Night themes (`Night Studio`, `Midnight Cinema`, `Obsidian Blue`, `Nord Dusk`, `Emerald Noir`) and 5 Day themes (`Day Studio`, `Warm Paper`, `Cloud Blue`, `Mint Breeze`, `Studio Pearl`).
- **Settings Theme Preset Picker**: Added `src/components/settings/ThemePresetPicker.tsx` inside `SettingsView.tsx` with live 3-color swatches, instant preview switching, and persistent per-polarity storage (`afas_day_theme_preset_v1`, `afas_night_theme_preset_v1`).

### v1.2.120
- **Tailwind CSS v4 Upgrade**: Migrated from Tailwind v3/PostCSS to **Tailwind CSS v4** (`@tailwindcss/vite` in `vite.config.ts`, CSS-first `@theme` config in `src/index.css`), removed obsolete `postcss.config.js` and `tailwind.config.js`.
- **Full DaisyUI v5 Integration (All 35 Themes)**: Added `daisyui@^5.0.0` with `@plugin "daisyui" { themes: all; }`, bridged DaisyUI v5 native OKLCH variables (`--color-base-*`, `--color-primary`, `--color-success`, `--color-error`, `--color-warning`) into `--theme-*` and existing Tailwind slate classes in `src/styles/themes.css`, registered all 35 built-in themes (21 Light/Day + 14 Dark/Night) in `src/utils/themeRegistry.ts`, and upgraded `ThemePresetPicker.tsx` to render live nested `data-theme` palette swatches.

### v1.2.121
- **Prompt Guide / Documentation Redesign (`PromptGuideView.tsx`)**: Added sticky top category navigation (`All Docs`, `Multi-Character`, `Core Rules`, `Engines (6)`, `LoRA Guide`, `Templates (70)`), Expand All / Collapse All buttons, collapsible card containers for every section, and migrated all boxes/badges/LoRA cards to semantic `.theme-*` classes synced with the active DaisyUI v5 theme.
- **Missing `bg-slate-950/65` Bridge Fix & 36th Theme**: Added `bg-slate-950/65` (and `/30`, `/25`, `/20`, `/15`) to `src/styles/themes.css` fixing dark charcoal LoRA cards in Day mode, and added custom signature theme **`studio-teal`** for **36 total themes** (all 35 official DaisyUI v5 built-in themes + 1 Studio Teal).

### v1.2.122
- **Persistent Collapsible & Navigation UI State (`usePersistedState`)**: Added reusable `src/hooks/usePersistedState.ts` backed by `localStorage` and wired it into `PromptGuideView.tsx` (guide language, active doc category tab, every section's expanded/collapsed state, template filter, search query), `ImageGenPreviewPane.tsx` (Assembled Prompt Output collapse state), and `PromptLearningTemplatesPanel.tsx` (open/collapsed state) so switching screens or restarting the app preserves the exact layout the user left.

### v1.2.123
- **TypeScript Fix (`usePersistedState.ts`)**: Restored lazy initializer support (`initialValue: T | (() => T)`) in `src/hooks/usePersistedState.ts`, resolving the 2 `TS2345` errors in `VideoStudioView.tsx` (lines 82 & 94).

### v1.2.124
- **Clear Applied / Not Applied Toggle (`ImageDefaultsSettingsCard.tsx`)**: Replaced the ambiguous checkbox and disappearing `Saved` flash pill with a crisp custom checkmark toggle card (`ON` / `OFF`) and a persistent **`Applied (ON)` / `Not Applied (OFF)`** status badge synced to active DaisyUI v5 theme tokens (`.theme-*`). Checking enables global defaults in Image Studio; unchecking disables them immediately.

### v1.2.125
- **Live Suno AI & ElevenLabs Audio Generation (`src/utils/audioApi.ts`, `LiveAudioGenerateBar.tsx`)**: Added dedicated live generation adapters for **Suno AI gateway** (`suno_audio`: async `POST /generate` + `record-info` polling + instrumental toggle + track title) and **ElevenLabs** (`elevenlabs`: synchronous MP3 TTS synthesis with custom Voice ID), complete with inline `<audio>` preview, MP3 download, spend logging, and automatic save into `04_audio/{voiceover|music|sfx}/live_renders/` in Tauri desktop mode.

### v1.2.126
- **GitHub Actions macOS Signing Fallback (`.github/workflows/release.yml`)**: Added a `Validate macOS signing certificate` step before `tauri build` that strips whitespace, base64-decodes, and verifies `APPLE_CERTIFICATE` as a valid PKCS#12 (`.p12`) bundle with `openssl pkcs12` (including `-legacy` fallback). If missing, corrupt, or password-mismatched, CI logs a warning and builds an unsigned/ad-hoc `.app` & `.dmg` cleanly instead of failing.

### v1.2.127
- **Unified Provider Adapter & Capabilities Registry (`src/utils/providerAdapterRegistry.ts`)**: Single source of truth for Image, Audio, and Video providers describing execution mode (`sync`, `async_poll`, `socket_http`), feature capabilities (`LoRA`, `Negative`, `Ref Image`, `Live Preview`, `Voice ID`, `Instrumental`), and 1-click `testProviderConnection()` probing.
- **All Audio Providers Unified (`src/utils/audioApi.ts`, `LiveAudioGenerateBar.tsx`)**: Expanded `generateLiveAudio()` to cover all 8 local & cloud audio providers (`suno_audio`, `elevenlabs`, `cartesia_sonic`, `voicebox_local`, `localai_audio`, `xtts_v2`, `mlx_audio_mac`, `musicgen`, plus OpenAI-compatible audio endpoints) with dynamic provider-specific controls, capability badges, inline `<audio>` preview, download, and Tauri disk auto-save.
- **Draw Things WebSocket + HTTP Fallback (`src/utils/drawThingsSocket.ts`, `ActiveProviderStrip.tsx`)**: Added `subscribeDrawThingsProgress()` (tries `ws://` live stream first, falls back gracefully to `/sdapi/v1/progress` polling) and `syncDrawThingsModels()`, surfaced right above the Image Studio canvas via `ActiveProviderStrip` with 1-click `Sync Models` and `Test` buttons.

### v1.2.128
- **Saved Designer Frame Exact Rendering (`src/components/image/SavedFrameThumb.tsx`)**: Replaced bare `<img>` tags in `ImageGenLibrarySection.tsx` with `SavedFrameThumb`. Each saved frame strictly renders ONLY its own saved image, falls back to reading the exact local file (`readMediaAsDataUrl`) when `asset://` fails or `imageUrl` is empty, and shows a clean blank placeholder frame (`No saved image`) if missing — never pulling unrelated images from disk.
- **Local Image Persistence & Race Fix (`src/utils/mediaStore.ts`, `src/components/ImageGenStudio.tsx`)**: Added `persistImageToProjectDisk` (persists both `data:` base64 and remote `http(s)://` images locally to `03_images/...`) and replaced the stale `assets` closure in `saveAssetRecord` with `assetsRef`, patching only the matching `newAsset.id` after disk write completes.
- **Preview Pane Safety (`src/components/image/ImageGenPreviewPane.tsx`)**: Added `onError` fallback so broken preview URLs cleanly show the placeholder instead of a broken image icon.

### v1.2.129
- **TypeScript Build Fixes**: Fixed `TS2322` (`activeProjectPath?: string | null` in `LiveAudioGenerateBar.tsx`) and `TS2367` (`category === "sfx"` type narrowing in `audioApi.ts` and `providerAdapterRegistry.ts`).

### v1.2.130
- **Image Preview Zoom, Pan & Freeform Crop (`src/components/image/ImageLightboxModal.tsx`, `src/components/image/cropImageHelper.ts`)**: Upgraded Image Studio preview modal with `-`/`+` & slider zoom (**25%–1000%**), scroll-wheel zoom, **Hand/Pan** drag movement (`grab`/`grabbing`), and interactive **Freeform Crop** selection with live pixel readout (`W × H px`) and full-resolution PNG download (`Save Crop`). Keyboard shortcuts: `+`/`-`, `0` (Fit), `H` (Hand), `C` (Crop), `Esc` (Close).
