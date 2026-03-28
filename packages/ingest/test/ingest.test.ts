import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ingestAppleHealth } from "../src/index";

async function copyFixtureDir(sourceDir: string, targetDir: string): Promise<void> {
  await fs.mkdir(targetDir, { recursive: true });
  const entries = await fs.readdir(sourceDir, { withFileTypes: true });

  for (const entry of entries) {
    const sourcePath = path.join(sourceDir, entry.name);
    const targetPath = path.join(targetDir, entry.name);

    if (entry.isDirectory()) {
      await copyFixtureDir(sourcePath, targetPath);
    } else {
      await fs.copyFile(sourcePath, targetPath);
    }
  }
}

describe("ingestAppleHealth", () => {
  it("generates sqlite cache and UI artifacts from a small fixture", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "apple-health-ingest-"));
    const fixtureRoot = path.resolve("packages/ingest/test/fixtures");
    const inputDir = path.join(tempRoot, "data");
    const outputDir = path.join(tempRoot, ".apple-health");

    await copyFixtureDir(fixtureRoot, inputDir);
    await ingestAppleHealth({ input: inputDir, output: outputDir });

    const manifest = JSON.parse(
      await fs.readFile(path.join(outputDir, "generated", "manifest.json"), "utf8")
    );
    const workouts = JSON.parse(
      await fs.readFile(path.join(outputDir, "generated", "workouts.json"), "utf8")
    );
    const routes = JSON.parse(
      await fs.readFile(path.join(outputDir, "generated", "routes", "index.json"), "utf8")
    );
    const ecg = JSON.parse(
      await fs.readFile(path.join(outputDir, "generated", "ecg", "index.json"), "utf8")
    );

    expect(manifest.stats.recordCount).toBeGreaterThan(0);
    expect(workouts).toHaveLength(1);
    expect(routes).toHaveLength(1);
    expect(ecg).toHaveLength(1);
  });
});
