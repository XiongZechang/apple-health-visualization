import fs from "node:fs/promises";
import path from "node:path";
import { hashId, resolveExportFileName } from "./utils";
import { createDatabase } from "./sqlite";
import { parseAppleExport } from "./parser";
import { ingestRoutes } from "./routes";
import { ingestEcgRecords } from "./ecg";
import { generateArtifacts } from "./generate";
import type { IngestOptions } from "./args";

export async function ingestAppleHealth(options: IngestOptions): Promise<void> {
  const inputDir = path.resolve(options.input);
  const outputDir = path.resolve(options.output);
  const warnings: string[] = [];

  const files = await fs.readdir(inputDir);
  const exportFileName = resolveExportFileName(files);

  if (!exportFileName) {
    throw new Error(`No Apple Health export XML found in ${inputDir}`);
  }

  if (files.includes("export_cda.xml")) {
    warnings.push("Detected export_cda.xml and skipped it by design in v1 to avoid duplicate clinical exports.");
  }

  await fs.mkdir(path.join(outputDir, "cache"), { recursive: true });
  const db = createDatabase(path.join(outputDir, "cache", "health.db"));
  const ingestRunId = hashId(`${inputDir}:${new Date().toISOString()}`);
  db.prepare(
    `INSERT INTO ingest_runs (id, input_dir, export_file, started_at, finished_at, warnings_json, stats_json)
     VALUES (?, ?, ?, ?, NULL, '[]', '{}')`
  ).run(ingestRunId, inputDir, exportFileName, new Date().toISOString());

  const summary = await parseAppleExport(db, inputDir, exportFileName);
  const routeCount = await ingestRoutes(db, inputDir);
  const ecgCount = await ingestEcgRecords(db, inputDir);
  const manifest = await generateArtifacts({
    db,
    inputDir,
    outputDir,
    exportFileName,
    warnings,
    routeCount,
    ecgCount,
    summary
  });

  db.prepare(
    `UPDATE ingest_runs
     SET finished_at = ?, warnings_json = ?, stats_json = ?
     WHERE id = ?`
  ).run(new Date().toISOString(), JSON.stringify(warnings), JSON.stringify(manifest.stats), ingestRunId);

  db.close();
}

