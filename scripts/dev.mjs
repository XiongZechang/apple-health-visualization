import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);

function readArg(flag, fallback) {
  const index = args.indexOf(flag);
  if (index === -1) {
    return fallback;
  }

  return args[index + 1] ?? fallback;
}

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultDataDir = path.join(rootDir, "examples", "demo-data", "generated");
const dataDir = path.resolve(rootDir, readArg("--data", defaultDataDir));
const artifactsLink = path.join(rootDir, "apps", "web", "public", "artifacts");

await fs.mkdir(path.dirname(artifactsLink), { recursive: true });
await fs.rm(artifactsLink, { force: true, recursive: true });
await fs.symlink(dataDir, artifactsLink, "dir");

const child = spawn("pnpm", ["--dir", "apps/web", "dev"], {
  cwd: rootDir,
  stdio: "inherit",
  env: {
    ...process.env,
    APPLE_HEALTH_DATA_DIR: dataDir
  }
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
