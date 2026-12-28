import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const mode = process.argv.includes("--deep")
  ? "deep"
  : process.argv.includes("--rust")
  ? "rust"
  : "normal";

const NORMAL_TARGETS = [
  "dist",
  ".vite",
  path.join("node_modules", ".vite"),
  path.join("src-tauri", "target", "tmp"),
  "npm-debug.log",
  "yarn-error.log",
  "pnpm-debug.log",
];

const RUST_TARGETS = [
  path.join("src-tauri", "target"),
];

const DEEP_TARGETS = [
  ...NORMAL_TARGETS,
  ...RUST_TARGETS,
  "node_modules",
  path.join("src-tauri", "gen"),
  "__pycache__",
];

const JUNK_FILES = new Set([".DS_Store", "Thumbs.db", "desktop.ini"]);

function getDirSizeBytes(targetPath) {
  let total = 0;
  try {
    const stat = fs.lstatSync(targetPath);
    if (!stat.isDirectory()) return stat.size;
    for (const entry of fs.readdirSync(targetPath)) {
      total += getDirSizeBytes(path.join(targetPath, entry));
    }
  } catch {
    // ignore missing or unreadable paths
  }
  return total;
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let val = bytes / 1024;
  let u = 0;
  while (val >= 1024 && u < units.length - 1) {
    val /= 1024;
    u++;
  }
  return `${val.toFixed(1)} ${units[u]}`;
}

function removeJunkFiles(dir) {
  let freed = 0;
  let count = 0;
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return { freed, count };
  }
  for (const entry of entries) {
    if (entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = removeJunkFiles(full);
      freed += sub.freed;
      count += sub.count;
    } else if (JUNK_FILES.has(entry.name) || entry.name.endsWith(".log")) {
      try {
        freed += fs.statSync(full).size;
        fs.rmSync(full, { force: true });
        count++;
      } catch {
        // ignore
      }
    }
  }
  return { freed, count };
}

const targets =
  mode === "deep" ? DEEP_TARGETS : mode === "rust" ? RUST_TARGETS : NORMAL_TARGETS;

let totalFreed = 0;
let removedCount = 0;

console.log(
  `\n[AI Film Studio Pro] Running ${mode.toUpperCase()} CLEAN...\n`
);

for (const rel of targets) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) continue;
  const size = getDirSizeBytes(full);
  try {
    fs.rmSync(full, { recursive: true, force: true });
    totalFreed += size;
    removedCount++;
    console.log(`  Removed: ${rel} (${formatBytes(size)})`);
  } catch (err) {
    console.error(`  Failed to remove ${rel}:`, err?.message || err);
  }
}

if (mode === "deep" || mode === "normal") {
  const junk = removeJunkFiles(root);
  totalFreed += junk.freed;
  if (junk.count > 0) {
    removedCount += junk.count;
    console.log(`  Removed: ${junk.count} OS/log junk file(s) (${formatBytes(junk.freed)})`);
  }
}

console.log(
  `\nDone! Removed ${removedCount} item(s), freed ${formatBytes(totalFreed)}.`
);
if (mode === "deep") {
  console.log("To run the app again later: npm install && npm run tauri:dev\n");
} else if (mode === "rust") {
  console.log("Next Tauri build will recompile Rust dependencies.\n");
} else {
  console.log("Tip: Run `npm run clean:deep` to also remove node_modules & src-tauri/target.\n");
}
