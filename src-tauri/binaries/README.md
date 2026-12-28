# Built-In FFmpeg & FFprobe Binaries

This folder holds platform-specific static `ffmpeg` and `ffprobe` binaries that Tauri v2 automatically bundles inside the desktop installer (`bundle.resources: ["binaries/*"]`).

## Automatic (GitHub Actions CI)
When you push a release tag (e.g. `v1.0.23`), `.github/workflows/release.yml` automatically downloads the matching static `ffmpeg` and `ffprobe` binaries for macOS, Windows, and Linux into this folder right before `tauri build`.

## Manual Local Bundling (Optional)
If you want your local `npm run tauri:build` installer to ship with FFmpeg pre-bundled offline:
- **macOS**: place `ffmpeg` and `ffprobe` here and run `chmod +x src-tauri/binaries/ffmpeg src-tauri/binaries/ffprobe`
- **Linux**: place `ffmpeg` and `ffprobe` here and run `chmod +x src-tauri/binaries/ffmpeg src-tauri/binaries/ffprobe`
- **Windows**: place `ffmpeg.exe` and `ffprobe.exe` here

## Runtime Fallback Order
At runtime, AI Film Studio Pro automatically resolves FFmpeg & FFprobe in this order:
1. **Bundled** (`<app resources>/binaries/`)
2. **Built-in Managed** (`~/.ai-film-studio/bin/` — installed via the in-app 1-click **Install Built-In FFmpeg** button)
3. **System** (`PATH`, `/opt/homebrew/bin`, `/usr/local/bin`, `/usr/bin`, `C:\ffmpeg\bin`, etc.)
