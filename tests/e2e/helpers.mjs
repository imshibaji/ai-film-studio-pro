import fs from "node:fs";
import path from "node:path";

export function createRunner(root) {
  let passed = 0;
  let failed = 0;
  let skipped = 0;
  const results = [];

  function assert(cond, msg) {
    if (!cond) throw new Error(msg);
  }

  function read(rel) {
    return fs.readFileSync(path.join(root, rel), "utf8");
  }

  function exists(rel) {
    return fs.existsSync(path.join(root, rel));
  }

  function walkFiles(dir, exts) {
    const out = [];
    if (!fs.existsSync(dir)) return out;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (["node_modules", "target", ".git", "dist", "__pycache__", "test-results"].includes(entry.name)) {
          continue;
        }
        out.push(...walkFiles(full, exts));
      } else if (!exts || exts.some((e) => entry.name.endsWith(e))) {
        out.push(full);
      }
    }
    return out;
  }

  /**
   * Reads a primary module file plus all files inside its extracted sibling directory.
   * Example: readModuleBundle("src/components/StoryStudioView.tsx", "src/components/story")
   */
  function readModuleBundle(entryFile, subDir) {
    const parts = [];
    if (exists(entryFile)) {
      parts.push(read(entryFile));
    }
    if (subDir) {
      const fullSub = path.join(root, subDir);
      const subFiles = walkFiles(fullSub, [".ts", ".tsx", ".css", ".rs"]);
      for (const f of subFiles) {
        parts.push(fs.readFileSync(f, "utf8"));
      }
    }
    return parts.join("\n");
  }

  function check(suite, name, fn) {
    const start = Date.now();
    try {
      const res = fn();
      if (res === false) throw new Error("Assertion returned false");
      const ms = Date.now() - start;
      passed++;
      results.push({ suite, name, status: "PASS", ms });
      console.log(`  \x1b[32mPASS\x1b[0m  [${suite}] ${name}`);
    } catch (err) {
      const ms = Date.now() - start;
      failed++;
      const msg = err instanceof Error ? err.message : String(err);
      results.push({ suite, name, status: "FAIL", ms, error: msg });
      console.log(`  \x1b[31mFAIL\x1b[0m  [${suite}] ${name}\n        -> ${msg}`);
    }
  }

  function skip(suite, name, reason) {
    skipped++;
    results.push({ suite, name, status: "SKIP", ms: 0, reason });
    console.log(`  \x1b[33mSKIP\x1b[0m  [${suite}] ${name} (${reason})`);
  }

  return {
    root,
    assert,
    read,
    exists,
    walkFiles,
    readModuleBundle,
    check,
    skip,
    getSummary: () => ({ passed, failed, skipped, total: passed + failed + skipped, results }),
  };
}
