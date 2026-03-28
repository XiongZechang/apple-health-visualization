import fs from "node:fs/promises";
import path from "node:path";
import type { HealthSummaryPayload, ReportConfig } from "@apple-health/shared";
import type { ReportOptions } from "./args";
import { createReportCompletion } from "./openai";
import { buildSystemPrompt, buildUserPrompt } from "./prompt";

export async function generateHealthReport(options: ReportOptions): Promise<string> {
  const dataDir = path.resolve(options.dataDir);
  const configPath = path.resolve(options.configPath);
  const reportRoot = path.resolve(dataDir, "..", "reports");

  const payload = JSON.parse(
    await fs.readFile(path.join(dataDir, "llm-summary-input.json"), "utf8")
  ) as HealthSummaryPayload;
  const config = JSON.parse(await fs.readFile(configPath, "utf8")) as ReportConfig;
  const content = await createReportCompletion(
    config,
    buildSystemPrompt(),
    buildUserPrompt(payload)
  );

  await fs.mkdir(reportRoot, { recursive: true });
  const timestamp = new Date().toISOString().replaceAll(":", "-");
  const markdownPath = path.join(reportRoot, `health-report-${timestamp}.md`);
  const jsonPath = path.join(reportRoot, `health-report-${timestamp}.json`);

  const markdown = `# Apple Health Summary\n\n${content}\n`;
  await fs.writeFile(markdownPath, markdown);
  await fs.writeFile(
    jsonPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        config: {
          baseUrl: config.baseUrl,
          model: config.model
        },
        content
      },
      null,
      2
    )
  );

  return markdownPath;
}

