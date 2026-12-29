# AI Film Studio Pro

**Hybrid Local-First & Cloud AI Film, Story Book & Audio Story Production Suite**  
Plan, write, design, maintain continuity, generate media, assemble video, and publish illustrated or audio story books — all inside one native desktop workspace built with **Tauri v2**, **React**, **TypeScript**, and **built-in FFmpeg**.

- **Current Version:** `v1.0.151`
- **Official Repository & Releases:** [github.com/imshibaji/ai-film-studio-pro](https://github.com/imshibaji/ai-film-studio-pro)
- **Platforms:** macOS (Apple Silicon & Intel), Windows (x64), Linux (x64), Web / PWA
- **UI Languages:** English & Bengali (বাংলা) with multi-language dialogue & book language locking

---

## App Overview & Details

**AI Film Studio Pro** is an end-to-end, disk-first AI production workstation built for creators, filmmakers, educators, and studios who want full creative control without losing data to browser caches or getting locked into a single cloud provider.

Every project lives in a clean local folder on your hard drive. It prioritizes **FREE & local AI providers** (Ollama, LM Studio, local engines) first, while letting you plug in optional cloud APIs whenever you need extra speed or quality.

### What's Inside
- **Project Explorer** — Local folder-based project management, auto-save, manual `Ctrl/Cmd + S`, and full **Undo / Redo (`Ctrl+Z` / `Ctrl+Y`)**.
- **Film Concept & Production Bible** — Structured **Characters** (Indian & Western fashion, jewelry, tilak/bindi, gestures, professions, ethnicity, minimal/artistic states), **Environments**, **Hero Props**, and **Plot Flow** beat suggestions with categorized bilingual dropdowns.
- **Story Studio** — `Storyline → Scene → Shot → Frame` editor with scene-wise numbering (`Scene X · Shot Y`), **Master Storyboard** exact-height scroll sync, **3-tier Look/Wardrobe Overrides (`Shot > Scene > Global Bible`)**, **Sync Bible → Shots** preview modal, neighbor-aware AI continuity, resizable dialogue textareas, and per-scene/per-shot Collapse & Expand.
- **Image, Audio & Video Studios** — Prompt-ready keyframe, voiceover/BGM/SFX, and video generation hubs with one-click **Reload Scenes & Shots**.
- **Book Publishers** — Switch between **PDF Story Book** and **Audio Story Book** modes with optional illustrations and studio-only audio cue suggestions.
- **Video Editor** — Single-line Shot Navigator and built-in FFmpeg assembly.
- **Session State Restore** — Reopens directly on the exact tab, scroll position, active shot, and collapse layout where you left off.

---

## Screenshots

### Film Concept & Production Bible (Day Mode)
![Film Concept & Production Bible (Day Mode)](./docs/screenshots/01-film-concept-production-bible.jpg)

### Production Bible — Character Design Presets (Night Mode)
![Production Bible — Character Design Presets (Night Mode)](./docs/screenshots/02-character-design-presets.jpg)

### Story Studio — Scene Grouping, Collapse & Master Storyboard
![Story Studio — Scene Grouping, Collapse & Master Storyboard](./docs/screenshots/03-story-studio-collapse-expand.jpg)

### Story Studio — Exact-Height Active Shot & Master Storyboard Sync
![Story Studio — Exact-Height Active Shot & Master Storyboard Sync](./docs/screenshots/04-storyboard-exact-height-sync.jpg)


---

## Purpose — Why This App Exists

Modern AI video and storytelling workflows usually break down across too many disconnected tools. **AI Film Studio Pro** solves five core problems in one place:

1. **Stopping Visual & Character Drift** — Production Bible locks + 3-tier **Shot > Scene > Global** overrides keep faces, age, clothing, lighting, and props consistent from shot to shot.
2. **Maintaining Scene Continuity** — Neighbor-aware AI checks the **Previous Shot** and **Next Shot** before generating or polishing visuals, camera moves, character motion, or titles.
3. **Eliminating Scattered Copy-Pasting** — Storylines, shot prompts, dialogues, audio cues, and storyboard blueprints stay synced automatically inside a single project folder.
4. **Protecting Privacy & Cost** — Local-first persistence and FREE-local LLM defaults let you draft and iterate freely without burning unnecessary API credits.
5. **Supporting Multilingual Storytelling** — Write natural dialogues and story books in Bengali, Hindi, or English while keeping image/video prompts clean and accurate in English.

---

## Industry Use Cases

| Industry / Team | How AI Film Studio Pro Helps |
| --- | --- |
| **Indie Filmmaking & Short Films** | Rapid script breakdown, Hollywood camera-move planning, continuity-locked storyboards, and pre-production pitch decks. |
| **YouTube, Documentaries & Story Channels** | Turn a single story idea into structured scenes, narration scripts, keyframe prompts, audio cues, and assembled timelines. |
| **Publishing — Story Books & Audio Books** | Create illustrated **PDF Story Books** or clean **Audio Story Book** scripts with studio-only BGM/SFX cue sheets and strict language lock. |
| **EdTech, E-Learning & Corporate Training** | Plan lesson narratives, instructor visuals, bilingual explainers, and repeatable training video storyboards. |
| **Creative & Marketing Agencies (Pre-Viz)** | Produce client-ready shot lists, character sheets, and visual animatics before committing to full shoots. |
| **Game Narrative & Concept Teams** | Organize world-building bibles, character look variants, props, branching beats, and cinematic cutscene storyboards. |
| **Regional & Multilingual Content Studios** | Built-in EN/বাংলা/हिन्दी dialogue flows paired with pure-English visual prompts tailored for South Asian and global audiences. |

---

## Download & Launch

Download the installer for your operating system from [GitHub Releases](https://github.com/imshibaji/ai-film-studio-pro/releases):

| Platform | File | How to Launch |
| --- | --- | --- |
| **macOS (Apple Silicon / M1–M4)** | `*aarch64*.dmg` | Open `.dmg`, drag **AI Film Studio Pro** to **Applications**. First launch (if unsigned): right-click → **Open** (or `xattr -cr "/Applications/AI Film Studio Pro.app"`). |
| **macOS (Intel)** | `*x64*.dmg` / `*x86_64*.dmg` | Same steps as Apple Silicon above. |
| **Windows (x64)** | `*.msi` or `*-setup.exe` | Run the installer and launch from the Start Menu. Requires **WebView2 Runtime** (built into Windows 11 / modern Windows 10). |
| **Linux (x64)** | `*.AppImage` / `*.deb` / `*.rpm` | **AppImage:** `chmod +x *.AppImage && ./AI-Film-Studio-Pro*.AppImage` (`libfuse2` on Ubuntu 22.04+). **DEB:** `sudo dpkg -i ai-film-studio-pro_*.deb`. |
| **Web / PWA Bundle** | `ai-film-studio-web-pwa.zip` | Unzip and serve `dist/` on any static server (or run `npm run dev` locally). |

### Run from Source (Optional)
```bash
git clone https://github.com/imshibaji/ai-film-studio-pro.git
cd ai-film-studio-pro
npm install
npm run dev          # Browser mode (http://localhost:1420)
npm run tauri:dev    # Native desktop mode
```

For full build, signing, GitHub Actions CI/CD, and OS-specific auto-update configuration, see [DEVELOPER_GUIDE.md](./DEVELOPER_GUIDE.md).

---

## Basic Quick-Start Guide

1. **Create or Open a Project** — Go to **Project** and choose a local folder so all work auto-saves cleanly to your hard drive.
2. **Build Your Production Bible** — Open **Film Concept**, fill in story details, and pick presets for Characters, Environments, Hero Props, and Plot Flow.
3. **Divide Scenes & Generate Shots** — Use **Scene Division Plan** to create clean scenes, then work inside **Story Studio** to generate/polish shots, camera moves, character motion, dialogue acting, and shot titles.
4. **Apply Scene or Shot Overrides** — Use **👗 Scene Look** or a shot's **Look / Wardrobe Override** when outfits or appearances change mid-story.
5. **Sync Updates Safely** — After updating the Production Bible, click **Sync Bible → Shots** to preview and selectively apply changes (Undoable via `Ctrl+Z`).
6. **Produce & Export** — Move to **Image Generation**, **Audio Studio**, **Video Gen Studio**, **Book Publishers**, or **Video Editor** and click **Reload Scenes & Shots** whenever you want the latest storyboard state.

---

## Automatic Updates

**AI Film Studio Pro** checks `https://github.com/imshibaji/ai-film-studio-pro/releases` automatically:
- Click **Update** in the top bar (or **Tools → Check Updates**) to inspect release notes and download the latest build for your OS.
- Existing project folders and generated media remain completely untouched during upgrades.

---

## Contact, Custom Upgrades & Modifications

Want to discuss **custom features, workflow modifications, AI integrations, white-label adaptations, or a new app built for your studio or business**? Connect directly on any of my public channels below:

- **Website & Portfolio:** [shibajidebnath.com](https://shibajidebnath.com)
- **LinkedIn:** [linkedin.com/in/shibaji](https://www.linkedin.com/in/shibaji)
- **YouTube:** [@ShibajiDebnath](https://www.youtube.com/@ShibajiDebnath)
- **GitHub:** [github.com/imshibaji](https://github.com/imshibaji)

For bug reports or feature ideas specific to this app, open an issue in [GitHub Issues](https://github.com/imshibaji/ai-film-studio-pro/issues).

---

*Built by **Shibaji Debnath** — Independent Full-Stack Developer, System Architect & Technical Trainer.*
