# AI Film Studio Pro (v1.1.1)

A modular, local-first **React 19 + TypeScript + Vite + Tailwind CSS + Tauri v2** desktop studio for planning, scripting, designing, and assembling AI films, ads, cartoon animations, and printable comic books — with real hard-disk project workspaces, live multi-track NLE editing, and USD/INR cost & local-savings tracking.

## Key Features

- **Real App Icon & Branding**: Custom dark slate/teal studio icon (`app-icon.png`, `public/app-icon.png`, and `src-tauri/icons/*`).
- **Hard-Disk Project Workspace Manager (`ProjectManagerModal.tsx`)**: Create new project folders on disk (`01_brief/`, `02_story_scripts/`, `03_ads/`, `04_cartoon_comics/`, `05_media/`, `06_exports/`, `07_scripts/`, `project.json`), save edits, reload existing projects, and scan real disk resources via native Tauri v2 Rust commands.
- **Day / Night Mode & Collapsible Sidebar**: Clean Light (Day) and dark slate/teal Night themes (`afas_theme_v1`) plus a header toggle (`PanelLeftClose`/`PanelLeftOpen`) to collapse/expand the left sidebar (`afas_sidebar_open_v1`).
- **Bilingual UI & Currency Toggle**: Header switches between **English (`EN`)** and **Bengali (`বাংলা`)**, plus **USD** / **INR** (`1 USD ≈ live USD→INR rate`).
- **Audience & 4-Step Production Flow (`AudienceFlowView.tsx`)**: Target persona, campaign goal, CTA, format selector (`16:9`, `9:16`, `1:1`, `4:5`, `A4 PDF Comic`), and 4-step pipeline tracker.
- **Story & Dialogue Studio (`StoryStudioView.tsx`)**: Scene & dialogue builder connected to Local OpenAI-compatible LLMs (**LM Studio** `localhost:1234/v1`, **Ollama** `localhost:11434/v1`) and optional paid LLMs (**OpenRouter**, **Google Gemini**), with `.md` script export.
- **Ad Studio (`AdStudioView.tsx`)**: Ad Banner, Ad Picture, and Ad Video composer with live preview across `16:9`, `9:16`, `1:1`, and `4:5`, headline/CTA/accent styling, and assembled prompt builder.
- **Cartoon & Comic Studio (`CartoonStudioView.tsx`)**: Cartoon animated video scenes and multi-panel Comic Book page editor with speech/thought/shout/caption bubbles and **Print to PDF** (`window.print()`).
- **Real-Time Multi-Track NLE Video Editor (`VideoEditorView.tsx`)**: Zero dummy media — import or drag-and-drop real video/audio/image files onto 6 tracks (`V2`, `V1`, `A1`, `A2`, `A3`, `T1`), live HTML5 playback via `requestAnimationFrame`, drag-to-move, edge trimming, **Cut/Split (`S`/`C`)**, **Delete (`Delete`/`Backspace`)**, **Ripple Delete (`Shift+Delete`)**, **Undo/Redo (`Ctrl/Cmd+Z`/`Y`)**, **Play/Pause (`Space`)**, timeline zoom, and dynamic **`assemble_film.sh`** FFmpeg export.
- **3-Tier Unified API Hub (`ApiHubView.tsx`)**: Configure **16 providers** across **Self-Hosted/Local** (`LM Studio`, `Ollama`, `ComfyUI/Flux`, `XTTS-v2`, `Meta MusicGen`), **3rd-Party Gateways & Infra** (`OpenRouter`, `Rask AI`, `Higgsfield AI`, `LTX Video API`, `Fal.ai`, `RunPod Serverless`, `RunPod Pods`, `Railway`), and **1st-Party Cloud** (`Google Gemini`, `Veo 3`, `ElevenLabs`) persisted in `localStorage`.
- **Cost & Local-Savings Tracker (`CostTrackerView.tsx`)**: Real-time USD/INR estimator based on request count & runtime duration (min/hr), cloud-equivalent **Local Savings** comparison, and an editable actual spend & usage ledger.

## Prerequisites

1. **Node.js** `>= 18` (20+ recommended) and `npm`
2. **Rust toolchain** (`rustup`, `cargo`) for Tauri v2 desktop builds
3. **FFmpeg** installed and available on `PATH`
4. **Platform Build Tools**:
   - **macOS**: Xcode Command Line Tools (`xcode-select --install`) + Homebrew (`brew install ffmpeg`)
   - **Windows**: Microsoft C++ Build Tools (Desktop development with C++), WebView2, Git Bash (or WSL `bash` for `.sh` execution), and FFmpeg (`winget install Gyan.FFmpeg`)

## Run & Build Instructions

```bash
# Install dependencies & type-check
npm install
npm run typecheck

# Fast browser preview
npm run dev

# Full Tauri v2 desktop app (enables native disk project & FFmpeg commands)
npm run tauri:dev

# Production installer build (macOS .app/.dmg or Windows .msi/.exe)
npm run tauri:build
```

> **Note on icons**: Pre-generated PNG and Windows `.ico` icons are already bundled in `src-tauri/icons/` plus `icon.icns` for macOS. To regenerate all sizes from `app-icon.png` (including macOS `.icns` if needed), run `npx tauri icon app-icon.png`.
