import fs from "node:fs/promises";
import path from "node:path";
import type Database from "better-sqlite3";
import {
  DASHBOARD_MODULES,
  METRIC_DEFINITION_MAP,
  METRIC_DEFINITIONS,
  type ArtifactManifest,
  type EcgRecord,
  type HealthSummaryPayload,
  type MetricSeriesArtifact,
  type MetricSeriesPoint,
  type OverviewArtifact,
  type RouteTrack,
  type WorkoutSummary
} from "@apple-health/shared";
import { classifySleepStage, formatDateRange, hashId, toFixedNumber } from "./utils";

interface ParserSummarySnapshot {
  coverageStartAt: string | null;
  coverageEndAt: string | null;
  recordCount: number;
  activitySummaryCount: number;
  workoutCount: number;
  metricTypeCounts: Record<string, number>;
  sourceCounts: Record<string, number>;
  activityHeatmap: Record<string, number>;
}

interface GenerateArtifactsOptions {
  db: Database.Database;
  inputDir: string;
  outputDir: string;
  exportFileName: string | null;
  warnings: string[];
  routeCount: number;
  ecgCount: number;
  summary: ParserSummarySnapshot;
}

interface RowValue {
  day: string;
  value: number;
  unit: string | null;
  source_name: string;
  count: number;
}

async function writeJson(targetPath: string, data: unknown): Promise<void> {
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(targetPath, JSON.stringify(data, null, 2));
}

function loadMetricSeries(db: Database.Database, metricId: string): MetricSeriesArtifact | null {
  const definition = METRIC_DEFINITION_MAP.get(metricId);
  if (!definition) {
    return null;
  }

  const aggregation = definition.aggregation;
  let rows: RowValue[] = [];

  if (metricId === "HKCategoryTypeIdentifierSleepAnalysis") {
    const sleepRows = db
      .prepare(
        `SELECT end_day, category_value, duration_sec
         FROM records
         WHERE type = ?`
      )
      .all(metricId) as {
      end_day: string | null;
      category_value: string | null;
      duration_sec: number | null;
    }[];

    const map = new Map<string, number>();
    for (const row of sleepRows) {
      if (!row.end_day || !row.duration_sec) {
        continue;
      }

      const stage = classifySleepStage(row.category_value);
      if (!stage.startsWith("asleep") && !["core", "deep", "rem", "asleep"].includes(stage)) {
        continue;
      }

      map.set(row.end_day, (map.get(row.end_day) ?? 0) + row.duration_sec / 3600);
    }

    rows = [...map.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([day, value]) => ({
        day,
        value,
        unit: "hr",
        source_name: "Apple Health",
        count: 1
      }));
  } else if (aggregation === "sum" || aggregation === "avg") {
    rows = db
      .prepare(
        `SELECT
          start_day AS day,
          ${aggregation === "sum" ? "SUM(value_num)" : "AVG(value_num)"} AS value,
          COALESCE(MAX(unit), ?) AS unit,
          COALESCE(MAX(source_name), 'Apple Health') AS source_name,
          COUNT(*) AS count
         FROM records
         WHERE type = ? AND value_num IS NOT NULL
         GROUP BY start_day
         ORDER BY start_day`
      )
      .all(definition.unit, metricId) as RowValue[];
  } else if (aggregation === "last") {
    const sourceRows = db
      .prepare(
        `SELECT start_day, start_at, value_num, unit, source_name
         FROM records
         WHERE type = ? AND value_num IS NOT NULL
         ORDER BY start_at`
      )
      .all(metricId) as {
      start_day: string | null;
      start_at: string | null;
      value_num: number | null;
      unit: string | null;
      source_name: string;
    }[];

    const byDay = new Map<
      string,
      { value: number; unit: string | null; sourceName: string }
    >();

    for (const row of sourceRows) {
      if (!row.start_day || row.value_num === null) {
        continue;
      }

      byDay.set(row.start_day, {
        value: row.value_num,
        unit: row.unit,
        sourceName: row.source_name
      });
    }

    rows = [...byDay.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([day, value]) => ({
        day,
        value: value.value,
        unit: value.unit,
        source_name: value.sourceName,
        count: 1
      }));
  }

  const series: MetricSeriesPoint[] = rows
    .filter((row) => row.day)
    .map((row) => ({
      metricId,
      startAt: `${row.day}T00:00:00.000Z`,
      endAt: `${row.day}T23:59:59.000Z`,
      value: toFixedNumber(row.value),
      unit: row.unit ?? definition.unit,
      sourceName: row.source_name,
      aggregation,
      count: row.count
    }));

  return {
    metricId,
    label: definition.label,
    unit: definition.unit,
    aggregation,
    description: definition.description,
    series
  };
}

function averageLast(series: MetricSeriesPoint[], take: number): number | null {
  const recent = series.slice(-take);
  if (recent.length === 0) {
    return null;
  }

  return toFixedNumber(recent.reduce((sum, point) => sum + point.value, 0) / recent.length);
}

function buildOverview(
  metrics: MetricSeriesArtifact[],
  summary: ParserSummarySnapshot,
  routeCount: number,
  ecgCount: number
): OverviewArtifact {
  const steps = metrics.find((metric) => metric.metricId === "HKQuantityTypeIdentifierStepCount");
  const sleep = metrics.find((metric) => metric.metricId === "HKCategoryTypeIdentifierSleepAnalysis");
  const restingHr = metrics.find(
    (metric) => metric.metricId === "HKQuantityTypeIdentifierRestingHeartRate"
  );

  return {
    cards: [
      {
        label: "Coverage",
        value: formatDateRange(summary.coverageStartAt, summary.coverageEndAt)
      },
      {
        label: "Workouts",
        value: `${summary.workoutCount}`,
        detail: `${routeCount} routes linked`
      },
      {
        label: "30d Avg Steps",
        value: steps ? `${averageLast(steps.series, 30) ?? "N/A"}` : "N/A"
      },
      {
        label: "30d Avg Sleep",
        value: sleep ? `${averageLast(sleep.series, 30) ?? "N/A"} hr` : "N/A"
      },
      {
        label: "Latest Resting HR",
        value: restingHr?.series.at(-1) ? `${restingHr.series.at(-1)?.value} bpm` : "N/A"
      },
      {
        label: "ECG Records",
        value: `${ecgCount}`
      }
    ],
    highlights: [
      `The dataset currently tracks ${Object.keys(summary.metricTypeCounts).length} Apple Health metric types.`,
      `Activity coverage spans ${summary.recordCount.toLocaleString()} records with ${summary.workoutCount} workouts.`,
      `The UI consumes generated artifacts only; raw exports remain outside the frontend runtime.`
    ],
    dataCompleteness: Object.entries(summary.metricTypeCounts)
      .sort((left, right) => right[1] - left[1])
      .slice(0, 12)
      .map(([metricId, points]) => ({
        metricId,
        label: METRIC_DEFINITION_MAP.get(metricId)?.label ?? metricId,
        points
      })),
    sourceDistribution: Object.entries(summary.sourceCounts)
      .sort((left, right) => right[1] - left[1])
      .slice(0, 12)
      .map(([sourceName, count]) => ({
        sourceName,
        count
      }))
  };
}

function buildActivityHeatmap(summary: ParserSummarySnapshot): number[][] {
  return Object.entries(summary.activityHeatmap).map(([key, value]) => {
    const [weekday, hour] = key.split("-").map(Number);
    return [hour ?? 0, weekday ?? 0, value];
  });
}

function buildSleepStages(db: Database.Database): { day: string; stages: Record<string, number> }[] {
  const sleepRows = db
    .prepare(
      `SELECT end_day, category_value, duration_sec
       FROM records
       WHERE type = 'HKCategoryTypeIdentifierSleepAnalysis'`
    )
    .all() as {
    end_day: string | null;
    category_value: string | null;
    duration_sec: number | null;
  }[];

  const stages = new Map<string, Record<string, number>>();

  for (const row of sleepRows) {
    if (!row.end_day || !row.duration_sec) {
      continue;
    }

    const stage = classifySleepStage(row.category_value);
    const day = stages.get(row.end_day) ?? {};
    day[stage] = toFixedNumber((day[stage] ?? 0) + row.duration_sec / 3600);
    stages.set(row.end_day, day);
  }

  return [...stages.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([day, values]) => ({
      day,
      stages: values
    }));
}

function buildHeartRateDistribution(db: Database.Database): { bucket: string; count: number }[] {
  const rows = db
    .prepare(
      `SELECT CAST(value_num / 10 AS INTEGER) * 10 AS bucket, COUNT(*) AS count
       FROM records
       WHERE type = 'HKQuantityTypeIdentifierHeartRate' AND value_num IS NOT NULL
       GROUP BY bucket
       ORDER BY bucket`
    )
    .all() as { bucket: number; count: number }[];

  return rows.map((row) => ({
    bucket: `${row.bucket}-${row.bucket + 9}`,
    count: row.count
  }));
}

function loadWorkouts(db: Database.Database): WorkoutSummary[] {
  const rows = db
    .prepare(
      `SELECT
         id, activity_type, start_at, end_at, duration_sec, source_name, distance, distance_unit,
         active_energy, active_energy_unit, avg_heart_rate, min_heart_rate, max_heart_rate,
         metadata_json, route_id
       FROM workouts
       ORDER BY start_at DESC`
    )
    .all() as {
    id: string;
    activity_type: string;
    start_at: string;
    end_at: string;
    duration_sec: number;
    source_name: string;
    distance: number | null;
    distance_unit: string | null;
    active_energy: number | null;
    active_energy_unit: string | null;
    avg_heart_rate: number | null;
    min_heart_rate: number | null;
    max_heart_rate: number | null;
    metadata_json: string;
    route_id: string | null;
  }[];

  return rows.map((row) => ({
    id: row.id,
    activityType: row.activity_type,
    startAt: row.start_at,
    endAt: row.end_at,
    durationSec: row.duration_sec,
    sourceName: row.source_name,
    distance: row.distance,
    distanceUnit: row.distance_unit,
    energy: row.active_energy,
    energyUnit: row.active_energy_unit,
    avgHeartRate: row.avg_heart_rate,
    minHeartRate: row.min_heart_rate,
    maxHeartRate: row.max_heart_rate,
    metadata: JSON.parse(row.metadata_json || "{}"),
    routeId: row.route_id ?? undefined
  }));
}

function loadRoutes(db: Database.Database): RouteTrack[] {
  const rows = db
    .prepare(
      `SELECT id, workout_id, start_at, end_at, point_count, distance_km, elevation_gain, bounding_box_json, samples_json
       FROM routes
       ORDER BY start_at DESC`
    )
    .all() as {
    id: string;
    workout_id: string | null;
    start_at: string | null;
    end_at: string | null;
    point_count: number;
    distance_km: number;
    elevation_gain: number;
    bounding_box_json: string | null;
    samples_json: string;
  }[];

  return rows.map((row) => ({
    id: row.id,
    workoutId: row.workout_id,
    startAt: row.start_at,
    endAt: row.end_at,
    pointCount: row.point_count,
    distanceKm: row.distance_km,
    elevationGain: row.elevation_gain,
    boundingBox: row.bounding_box_json ? JSON.parse(row.bounding_box_json) : null,
    samples: JSON.parse(row.samples_json)
  }));
}

function loadEcgRecords(db: Database.Database): EcgRecord[] {
  const rows = db
    .prepare(
      `SELECT
         id, recorded_at, classification, lead_name, sampling_hz, device, software_version,
         symptoms, birth_date, waveform_json
       FROM ecg_records
       ORDER BY recorded_at DESC`
    )
    .all() as {
    id: string;
    recorded_at: string;
    classification: string;
    lead_name: string;
    sampling_hz: number;
    device: string;
    software_version: string;
    symptoms: string;
    birth_date: string;
    waveform_json: string;
  }[];

  return rows.map((row) => ({
    id: row.id,
    recordedAt: row.recorded_at,
    classification: row.classification,
    lead: row.lead_name,
    samplingHz: row.sampling_hz,
    device: row.device,
    softwareVersion: row.software_version,
    symptoms: row.symptoms,
    birthDate: row.birth_date,
    waveform: JSON.parse(row.waveform_json)
  }));
}

export async function generateArtifacts(options: GenerateArtifactsOptions): Promise<ArtifactManifest> {
  const generatedDir = path.join(options.outputDir, "generated");
  const metricsDir = path.join(generatedDir, "metrics");
  const routesDir = path.join(generatedDir, "routes");
  const ecgDir = path.join(generatedDir, "ecg");
  const modulesDir = path.join(generatedDir, "modules");

  await fs.rm(generatedDir, { recursive: true, force: true });
  await fs.mkdir(metricsDir, { recursive: true });
  await fs.mkdir(routesDir, { recursive: true });
  await fs.mkdir(ecgDir, { recursive: true });
  await fs.mkdir(modulesDir, { recursive: true });

  const metricArtifacts = METRIC_DEFINITIONS.map((definition) =>
    loadMetricSeries(options.db, definition.id)
  ).filter(Boolean) as MetricSeriesArtifact[];

  for (const artifact of metricArtifacts) {
    await writeJson(path.join(metricsDir, `${artifact.metricId}.json`), artifact);

    for (const point of artifact.series) {
      options.db
        .prepare(
          `INSERT INTO derived_daily_metrics (id, metric_id, day, aggregation, value, unit, source_name, count)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          hashId(`derived:${artifact.metricId}:${point.startAt}`),
          artifact.metricId,
          point.startAt.slice(0, 10),
          artifact.aggregation,
          point.value,
          point.unit,
          point.sourceName,
          point.count ?? null
        );
    }
  }

  const workouts = loadWorkouts(options.db);
  const routes = loadRoutes(options.db);
  const ecgRecords = loadEcgRecords(options.db);
  const overview = buildOverview(metricArtifacts, options.summary, options.routeCount, options.ecgCount);
  const manifest: ArtifactManifest = {
    version: "0.1.0",
    generatedAt: new Date().toISOString(),
    source: {
      inputDir: options.inputDir,
      exportFile: options.exportFileName,
      cdaIgnored: true
    },
    coverage: {
      startAt: options.summary.coverageStartAt,
      endAt: options.summary.coverageEndAt
    },
    modules: DASHBOARD_MODULES,
    warnings: options.warnings,
    stats: {
      recordCount: options.summary.recordCount,
      activitySummaryCount: options.summary.activitySummaryCount,
      workoutCount: options.summary.workoutCount,
      routeCount: options.routeCount,
      ecgCount: options.ecgCount,
      metricTypes: options.summary.metricTypeCounts
    }
  };

  const llmPayload: HealthSummaryPayload = {
    generatedAt: manifest.generatedAt,
    coverage: manifest.coverage,
    disclaimer: "This report is informational only and not medical advice.",
    highlights: overview.highlights,
    metrics: {
      activity: metricArtifacts.filter((artifact) => METRIC_DEFINITION_MAP.get(artifact.metricId)?.module === "activity"),
      sleepRecovery: metricArtifacts.filter(
        (artifact) => METRIC_DEFINITION_MAP.get(artifact.metricId)?.module === "sleep-recovery"
      ),
      heartBody: metricArtifacts.filter(
        (artifact) => METRIC_DEFINITION_MAP.get(artifact.metricId)?.module === "heart-body"
      )
    },
    workouts: workouts.slice(0, 25),
    routes: {
      count: routes.length,
      sampleIds: routes.slice(0, 10).map((route) => route.id)
    },
    ecg: {
      count: ecgRecords.length,
      latest: ecgRecords[0] ?? null
    },
    warnings: manifest.warnings
  };

  await writeJson(path.join(generatedDir, "manifest.json"), manifest);
  await writeJson(path.join(generatedDir, "overview.json"), overview);
  await writeJson(path.join(generatedDir, "workouts.json"), workouts);
  await writeJson(path.join(generatedDir, "llm-summary-input.json"), llmPayload);
  await writeJson(path.join(modulesDir, "activity-heatmap.json"), buildActivityHeatmap(options.summary));
  await writeJson(path.join(modulesDir, "sleep-stages.json"), buildSleepStages(options.db));
  await writeJson(path.join(modulesDir, "heart-rate-distribution.json"), buildHeartRateDistribution(options.db));
  await writeJson(
    path.join(routesDir, "index.json"),
    routes.map((route) => ({
      id: route.id,
      workoutId: route.workoutId,
      startAt: route.startAt,
      endAt: route.endAt,
      pointCount: route.pointCount,
      distanceKm: route.distanceKm,
      elevationGain: route.elevationGain
    }))
  );
  await writeJson(
    path.join(ecgDir, "index.json"),
    ecgRecords.map((record) => ({
      id: record.id,
      recordedAt: record.recordedAt,
      classification: record.classification,
      lead: record.lead,
      samplingHz: record.samplingHz,
      device: record.device
    }))
  );

  for (const route of routes) {
    await writeJson(path.join(routesDir, `${route.id}.json`), route);
  }

  for (const record of ecgRecords) {
    await writeJson(path.join(ecgDir, `${record.id}.json`), record);
  }

  return manifest;
}
