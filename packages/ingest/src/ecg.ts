import fs from "node:fs/promises";
import path from "node:path";
import type Database from "better-sqlite3";
import { hashId, normalizeAppleDate } from "./utils";

export async function ingestEcgRecords(db: Database.Database, inputDir: string): Promise<number> {
  const ecgDir = path.join(inputDir, "electrocardiograms");

  try {
    await fs.access(ecgDir);
  } catch {
    return 0;
  }

  const insert = db.prepare(`
    INSERT INTO ecg_records (
      id, recorded_at, classification, lead_name, sampling_hz, device, software_version, symptoms, birth_date, waveform_json
    ) VALUES (
      @id, @recorded_at, @classification, @lead_name, @sampling_hz, @device, @software_version, @symptoms, @birth_date, @waveform_json
    )
  `);

  let count = 0;
  const files = (await fs.readdir(ecgDir)).filter((file) => file.endsWith(".csv"));

  for (const fileName of files) {
    const content = await fs.readFile(path.join(ecgDir, fileName), "utf8");
    const lines = content.split(/\r?\n/);
    const metadata = new Map<string, string>();
    const waveform: number[] = [];
    let inWaveform = false;

    for (const line of lines) {
      const trimmed = line.trim();

      if (!trimmed) {
        if (metadata.has("单位")) {
          inWaveform = true;
        }
        continue;
      }

      if (!inWaveform && trimmed.includes(",")) {
        const commaIndex = trimmed.indexOf(",");
        metadata.set(trimmed.slice(0, commaIndex), trimmed.slice(commaIndex + 1).replace(/^"|"$/g, ""));
        continue;
      }

      const sample = Number.parseFloat(trimmed);
      if (Number.isFinite(sample)) {
        waveform.push(sample);
      }
    }

    insert.run({
      id: hashId(`ecg:${fileName}:${metadata.get("记录日期") ?? ""}`),
      recorded_at: normalizeAppleDate(metadata.get("记录日期")) ?? metadata.get("记录日期") ?? fileName,
      classification: metadata.get("分类") ?? "Unknown",
      lead_name: metadata.get("导联") ?? "导联I",
      sampling_hz: Number.parseFloat((metadata.get("采样率") ?? "0").replace(/[^\d.]+/g, "")) || 0,
      device: metadata.get("设备") ?? "Unknown Device",
      software_version: metadata.get("软件版本") ?? "",
      symptoms: metadata.get("症状") ?? "",
      birth_date: metadata.get("出生日期") ?? "",
      waveform_json: JSON.stringify(waveform)
    });

    count += 1;
  }

  return count;
}

