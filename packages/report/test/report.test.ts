import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { generateHealthReport } from "../src/index";

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
  vi.restoreAllMocks();
});

describe("generateHealthReport", () => {
  it("writes markdown and json outputs from an OpenAI-compatible response", async () => {
    const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "apple-health-report-"));
    const dataDir = path.join(tempRoot, ".apple-health", "generated");
    await fs.mkdir(dataDir, { recursive: true });

    await fs.writeFile(
      path.join(dataDir, "llm-summary-input.json"),
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          coverage: {
            startAt: "2026-03-01T00:00:00.000Z",
            endAt: "2026-03-31T00:00:00.000Z"
          },
          disclaimer: "not medical advice",
          highlights: ["Stable sleep", "Consistent workouts"],
          metrics: {
            activity: [],
            sleepRecovery: [],
            heartBody: []
          },
          workouts: [],
          routes: {
            count: 0,
            sampleIds: []
          },
          ecg: {
            count: 0,
            latest: null
          },
          warnings: []
        },
        null,
        2
      )
    );

    const configPath = path.join(tempRoot, "llm.config.json");
    await fs.writeFile(
      configPath,
      JSON.stringify(
        {
          baseUrl: "https://example.com/v1",
          apiKey: "test-key",
          model: "demo-model"
        },
        null,
        2
      )
    );

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content:
                "## Overall summary\nTest report.\n\n## Positive signals\nGood trend.\n\n## Risk signals worth tracking\nNone.\n\n## Actionable suggestions\nKeep walking.\n\n## Data gaps\nMore sleep staging."
            }
          }
        ]
      })
    }) as typeof fetch;

    const outputPath = await generateHealthReport({
      dataDir,
      configPath
    });

    const markdown = await fs.readFile(outputPath, "utf8");
    expect(markdown).toContain("Test report");

    const reportsDir = path.dirname(outputPath);
    const reportFiles = await fs.readdir(reportsDir);
    expect(reportFiles.some((file) => file.endsWith(".json"))).toBe(true);
  });
});
