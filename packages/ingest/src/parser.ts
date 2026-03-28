import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import type Database from "better-sqlite3";
import {
  computeDurationSeconds,
  computeWeekdayIndex,
  extractLocalDay,
  extractLocalHour,
  hashId,
  normalizeAppleDate,
  parseAttributes,
  parseNumeric
} from "./utils";

interface ParserSummary {
  coverageStartAt: string | null;
  coverageEndAt: string | null;
  recordCount: number;
  activitySummaryCount: number;
  workoutCount: number;
  metricTypeCounts: Record<string, number>;
  sourceCounts: Record<string, number>;
  activityHeatmap: Record<string, number>;
}

interface PendingRecord {
  attrs: Record<string, string>;
  metadata: Record<string, string>;
}

interface PendingWorkout {
  attrs: Record<string, string>;
  metadata: Record<string, string>;
  stats: Record<string, Record<string, string>>;
}

function createSummary(): ParserSummary {
  return {
    coverageStartAt: null,
    coverageEndAt: null,
    recordCount: 0,
    activitySummaryCount: 0,
    workoutCount: 0,
    metricTypeCounts: {},
    sourceCounts: {},
    activityHeatmap: {}
  };
}

function trackCoverage(summary: ParserSummary, startAt: string | null, endAt: string | null): void {
  if (startAt && (!summary.coverageStartAt || startAt < summary.coverageStartAt)) {
    summary.coverageStartAt = startAt;
  }

  if (endAt && (!summary.coverageEndAt || endAt > summary.coverageEndAt)) {
    summary.coverageEndAt = endAt;
  }
}

function increment(map: Record<string, number>, key: string | null | undefined, amount = 1): void {
  if (!key) {
    return;
  }

  map[key] = (map[key] ?? 0) + amount;
}

function trackHeatmap(summary: ParserSummary, rawDate: string | undefined, amount = 1): void {
  const day = extractLocalDay(rawDate);
  const hour = extractLocalHour(rawDate);
  const weekday = computeWeekdayIndex(day);

  if (hour === null || weekday === null) {
    return;
  }

  increment(summary.activityHeatmap, `${weekday}-${hour}`, amount);
}

export async function parseAppleExport(
  db: Database.Database,
  inputDir: string,
  exportFileName: string
): Promise<ParserSummary> {
  const exportPath = path.join(inputDir, exportFileName);
  const summary = createSummary();

  const recordInsert = db.prepare(`
    INSERT INTO records (
      id, type, unit, value_num, value_text, category_value, source_name, source_version, device,
      creation_at, start_at, end_at, start_day, end_day, duration_sec, metadata_json
    ) VALUES (
      @id, @type, @unit, @value_num, @value_text, @category_value, @source_name, @source_version, @device,
      @creation_at, @start_at, @end_at, @start_day, @end_day, @duration_sec, @metadata_json
    )
  `);

  const activityInsert = db.prepare(`
    INSERT INTO activity_summaries (
      date, active_energy_burned, active_energy_burned_goal, active_energy_burned_unit,
      apple_move_time, apple_move_time_goal, apple_exercise_time, apple_exercise_time_goal,
      apple_stand_hours, apple_stand_hours_goal
    ) VALUES (
      @date, @active_energy_burned, @active_energy_burned_goal, @active_energy_burned_unit,
      @apple_move_time, @apple_move_time_goal, @apple_exercise_time, @apple_exercise_time_goal,
      @apple_stand_hours, @apple_stand_hours_goal
    )
    ON CONFLICT(date) DO UPDATE SET
      active_energy_burned = excluded.active_energy_burned,
      active_energy_burned_goal = excluded.active_energy_burned_goal,
      active_energy_burned_unit = excluded.active_energy_burned_unit,
      apple_move_time = excluded.apple_move_time,
      apple_move_time_goal = excluded.apple_move_time_goal,
      apple_exercise_time = excluded.apple_exercise_time,
      apple_exercise_time_goal = excluded.apple_exercise_time_goal,
      apple_stand_hours = excluded.apple_stand_hours,
      apple_stand_hours_goal = excluded.apple_stand_hours_goal
  `);

  const workoutInsert = db.prepare(`
    INSERT INTO workouts (
      id, activity_type, source_name, source_version, device, creation_at, start_at, end_at, start_day, end_day,
      duration_sec, distance, distance_unit, active_energy, active_energy_unit, basal_energy, basal_energy_unit,
      avg_heart_rate, min_heart_rate, max_heart_rate, metadata_json, route_id
    ) VALUES (
      @id, @activity_type, @source_name, @source_version, @device, @creation_at, @start_at, @end_at, @start_day, @end_day,
      @duration_sec, @distance, @distance_unit, @active_energy, @active_energy_unit, @basal_energy, @basal_energy_unit,
      @avg_heart_rate, @min_heart_rate, @max_heart_rate, @metadata_json, NULL
    )
  `);

  let currentRecord: PendingRecord | null = null;
  let currentWorkout: PendingWorkout | null = null;

  const input = fs.createReadStream(exportPath, { encoding: "utf8" });
  const lines = readline.createInterface({ input, crlfDelay: Infinity });

  const insertRecord = (pending: PendingRecord): void => {
    const attrs = pending.attrs;
    const startAt = normalizeAppleDate(attrs.startDate);
    const endAt = normalizeAppleDate(attrs.endDate);
    const creationAt = normalizeAppleDate(attrs.creationDate);
    const durationSec = computeDurationSeconds(startAt, endAt);
    const numericValue = parseNumeric(attrs.value);
    const sourceName = attrs.sourceName ?? "Unknown Source";
    const recordType = attrs.type ?? "UnknownRecord";

    recordInsert.run({
      id: hashId(`record:${recordType}:${attrs.startDate ?? ""}:${attrs.endDate ?? ""}:${sourceName}:${attrs.value ?? ""}`),
      type: recordType,
      unit: attrs.unit ?? null,
      value_num: numericValue,
      value_text: numericValue === null ? attrs.value ?? null : null,
      category_value: attrs.value?.startsWith("HKCategoryValue") ? attrs.value : null,
      source_name: sourceName,
      source_version: attrs.sourceVersion ?? null,
      device: attrs.device ?? null,
      creation_at: creationAt,
      start_at: startAt,
      end_at: endAt,
      start_day: extractLocalDay(attrs.startDate),
      end_day: extractLocalDay(attrs.endDate),
      duration_sec: durationSec,
      metadata_json: JSON.stringify(pending.metadata)
    });

    summary.recordCount += 1;
    increment(summary.metricTypeCounts, recordType);
    increment(summary.sourceCounts, sourceName);
    trackCoverage(summary, startAt, endAt);

    if (recordType === "HKQuantityTypeIdentifierStepCount") {
      trackHeatmap(summary, attrs.startDate, numericValue ?? 0);
    }
  };

  const insertWorkout = (pending: PendingWorkout): void => {
    const attrs = pending.attrs;
    const stats = pending.stats;
    const distanceStats = stats.HKQuantityTypeIdentifierDistanceWalkingRunning;
    const activeEnergyStats = stats.HKQuantityTypeIdentifierActiveEnergyBurned;
    const basalEnergyStats = stats.HKQuantityTypeIdentifierBasalEnergyBurned;
    const heartRateStats = stats.HKQuantityTypeIdentifierHeartRate;
    const startAt = normalizeAppleDate(attrs.startDate);
    const endAt = normalizeAppleDate(attrs.endDate);
    const creationAt = normalizeAppleDate(attrs.creationDate);

    workoutInsert.run({
      id: hashId(
        `workout:${attrs.workoutActivityType ?? "unknown"}:${attrs.startDate ?? ""}:${attrs.endDate ?? ""}:${attrs.sourceName ?? ""}`
      ),
      activity_type: attrs.workoutActivityType ?? "UnknownWorkout",
      source_name: attrs.sourceName ?? "Unknown Source",
      source_version: attrs.sourceVersion ?? null,
      device: attrs.device ?? null,
      creation_at: creationAt,
      start_at: startAt,
      end_at: endAt,
      start_day: extractLocalDay(attrs.startDate),
      end_day: extractLocalDay(attrs.endDate),
      duration_sec: parseNumeric(attrs.duration) ? Number.parseFloat(attrs.duration) * 60 : 0,
      distance: parseNumeric(distanceStats?.sum),
      distance_unit: distanceStats?.unit ?? null,
      active_energy: parseNumeric(activeEnergyStats?.sum),
      active_energy_unit: activeEnergyStats?.unit ?? null,
      basal_energy: parseNumeric(basalEnergyStats?.sum),
      basal_energy_unit: basalEnergyStats?.unit ?? null,
      avg_heart_rate: parseNumeric(heartRateStats?.average),
      min_heart_rate: parseNumeric(heartRateStats?.minimum),
      max_heart_rate: parseNumeric(heartRateStats?.maximum),
      metadata_json: JSON.stringify(pending.metadata)
    });

    summary.workoutCount += 1;
    increment(summary.sourceCounts, attrs.sourceName);
    trackCoverage(summary, startAt, endAt);
  };

  for await (const lineRaw of lines) {
    const line = lineRaw.trim();

    if (!line || line.startsWith("<?") || line.startsWith("<!")) {
      continue;
    }

    if (currentRecord) {
      if (line.startsWith("<MetadataEntry ")) {
        const metadata = parseAttributes(line);
        if (metadata.key) {
          currentRecord.metadata[metadata.key] = metadata.value ?? "";
        }
        continue;
      }

      if (line.startsWith("</Record>")) {
        insertRecord(currentRecord);
        currentRecord = null;
      }

      continue;
    }

    if (currentWorkout) {
      if (line.startsWith("<MetadataEntry ")) {
        const metadata = parseAttributes(line);
        if (metadata.key) {
          currentWorkout.metadata[metadata.key] = metadata.value ?? "";
        }
        continue;
      }

      if (line.startsWith("<WorkoutStatistics ")) {
        const attrs = parseAttributes(line);
        if (attrs.type) {
          currentWorkout.stats[attrs.type] = attrs;
        }
        continue;
      }

      if (line.startsWith("</Workout>")) {
        insertWorkout(currentWorkout);
        currentWorkout = null;
      }

      continue;
    }

    if (line.startsWith("<Record ")) {
      const attrs = parseAttributes(line);

      if (line.endsWith("/>")) {
        insertRecord({ attrs, metadata: {} });
      } else {
        currentRecord = { attrs, metadata: {} };
      }
      continue;
    }

    if (line.startsWith("<ActivitySummary ")) {
      const attrs = parseAttributes(line);
      activityInsert.run({
        date: attrs.dateComponents,
        active_energy_burned: parseNumeric(attrs.activeEnergyBurned),
        active_energy_burned_goal: parseNumeric(attrs.activeEnergyBurnedGoal),
        active_energy_burned_unit: attrs.activeEnergyBurnedUnit ?? null,
        apple_move_time: parseNumeric(attrs.appleMoveTime),
        apple_move_time_goal: parseNumeric(attrs.appleMoveTimeGoal),
        apple_exercise_time: parseNumeric(attrs.appleExerciseTime),
        apple_exercise_time_goal: parseNumeric(attrs.appleExerciseTimeGoal),
        apple_stand_hours: parseNumeric(attrs.appleStandHours),
        apple_stand_hours_goal: parseNumeric(attrs.appleStandHoursGoal)
      });
      summary.activitySummaryCount += 1;
      continue;
    }

    if (line.startsWith("<Workout ")) {
      currentWorkout = {
        attrs: parseAttributes(line),
        metadata: {},
        stats: {}
      };
    }
  }

  return summary;
}

