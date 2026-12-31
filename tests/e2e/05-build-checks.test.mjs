import { execSync } from "node:child_process";

export function runBuildChecks(ctx, options = {}) {
  const { root, check, skip } = ctx;
  const { withBuild = false, withRust = false } = options;

  if (!withBuild) {
    skip("TypeScript", "tsc --noEmit", "run with --with-build or npm run test:full");
    skip("ViteBuild", "vite build", "run with --with-build or npm run test:full");
  } else {
    check("TypeScript", "tsc --noEmit passes with zero errors", () => {
      execSync("npx tsc --noEmit", { stdio: "inherit", cwd: root });
    });
    check("ViteBuild", "vite build completes cleanly", () => {
      execSync("npx vite build", { stdio: "inherit", cwd: root });
    });
  }

  if (!withRust) {
    skip("RustCargo", "cargo check --manifest-path src-tauri/Cargo.toml", "run with --rust or npm run test:rust");
  } else {
    check("RustCargo", "cargo check passes on src-tauri/Cargo.toml", () => {
      execSync("cargo check --manifest-path src-tauri/Cargo.toml", { stdio: "inherit", cwd: root });
    });
  }
}
