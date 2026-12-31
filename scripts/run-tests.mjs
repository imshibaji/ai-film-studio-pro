import fs from "node:fs";
import path from "node:path";
import { createRunner } from "../tests/e2e/helpers.mjs";
import { runConfigStructureTests } from "../tests/e2e/01-config-structure.test.mjs";
import { runTauriBackendTests } from "../tests/e2e/02-tauri-backend.test.mjs";
import { runCoreStudioTests } from "../tests/e2e/03-core-studios.test.mjs";
import { runPromptKeywordUiTests } from "../tests/e2e/04-prompts-keywords-ui.test.mjs";
import { runBuildChecks } from "../tests/e2e/05-build-checks.test.mjs";

const root = process.cwd();
const args = process.argv.slice(2);
const withBuild = args.includes("--with-build") || args.includes("--full");
const withRust = args.includes("--rust");
const writeJson = args.includes("--json");
const suiteArg = args.find((a) => a.startsWith("--suite="));
const onlySuite = suiteArg ? suiteArg.split("=")[1].toLowerCase() : null;

const ctx = createRunner(root);
const startedAt = Date.now();

console.log("\n=== AI Film Studio Pro — One-Click End-to-End Test Suite ===\n");

const suites = [
  ["config", "01. Config, Version Sync, Modularity & Imports", () => runConfigStructureTests(ctx)],
  ["tauri", "02. Tauri Rust Backend & Command Bridge", () => runTauriBackendTests(ctx)],
  ["studios", "03. Core Studios, Workspace, Bible & Persistence", () => runCoreStudioTests(ctx)],
  ["prompts", "04. Translation Lock, Keyword Expansion & UI Safety", () => runPromptKeywordUiTests(ctx)],
  ["build", "05. Optional Live Build Checks", () => runBuildChecks(ctx, { withBuild, withRust })],
];

for (const [key, title, run] of suites) {
  if (onlySuite && key !== onlySuite) continue;
  console.log(`\x1b[36m▸ ${title}\x1b[0m`);
  run();
  console.log("");
}

const summary = ctx.getSummary();
const durationMs = Date.now() - startedAt;

console.log(
  `=== Results: \x1b[32m${summary.passed} passed\x1b[0m, ` +
    `${summary.failed > 0 ? `\x1b[31m${summary.failed} failed\x1b[0m` : "0 failed"}, ` +
    `${summary.skipped} skipped (${durationMs}ms) ===\n`
);

if (writeJson) {
  const outDir = path.join(root, "test-results");
  fs.mkdirSync(outDir, { recursive: true });
  const reportPath = path.join(outDir, "e2e-report.json");
  fs.writeFileSync(
    reportPath,
    JSON.stringify({ timestamp: new Date().toISOString(), durationMs, ...summary }, null, 2),
    "utf8"
  );
  console.log(`JSON report saved to ${path.relative(root, reportPath)}\n`);
}

if (summary.failed > 0) {
  const failedList = summary.results.filter((r) => r.status === "FAIL");
  console.error("Failures:\n" + failedList.map((f) => `  - [${f.suite}] ${f.name}: ${f.error}`).join("\n"));
  process.exit(1);
}
