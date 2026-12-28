# App Icons

Before running a production installer build (`npm run tauri:build`), generate platform icons (`.icns`, `.ico`, `.png`) from a 1024×1024 PNG logo:

```bash
npx tauri icon path/to/your-1024x1024-icon.png
```

Then update `bundle.icon` in `src-tauri/tauri.conf.json`:

```json
"icon": [
  "icons/32x32.png",
  "icons/128x128.png",
  "icons/128x128@2x.png",
  "icons/icon.icns",
  "icons/icon.ico"
]
```
