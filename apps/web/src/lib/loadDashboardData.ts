import {
  METRIC_DEFINITIONS,
  type ArtifactManifest,
  type EcgRecord,
  type MetricSeriesArtifact,
  type OverviewArtifact,
  type RouteTrack,
  type WorkoutSummary
} from "@apple-health/shared";

export interface RouteIndexItem {
  id: string;
  workoutId: string | null;
  startAt: string | null;
  endAt: string | null;
  pointCount: number;
  distanceKm: number;
  elevationGain: number;
}

export interface EcgIndexItem {
  id: string;
  recordedAt: string;
  classification: string;
  lead: string;
  samplingHz: number;
  device: string;
}

export interface DashboardData {
  manifest: ArtifactManifest;
  overview: OverviewArtifact;
  metrics: Record<string, MetricSeriesArtifact>;
  workouts: WorkoutSummary[];
  routes: RouteIndexItem[];
  ecg: EcgIndexItem[];
  activityHeatmap: number[][];
  sleepStages: { day: string; stages: Record<string, number> }[];
  heartRateDistribution: { bucket: string; count: number }[];
}

async function loadJson<T>(relativePath: string): Promise<T> {
  const response = await fetch(`/artifacts/${relativePath}`);
  if (!response.ok) {
    throw new Error(`Failed to load ${relativePath}`);
  }

  return (await response.json()) as T;
}

export async function loadDashboardData(): Promise<DashboardData> {
  const [manifest, overview, workouts, routes, ecg, activityHeatmap, sleepStages, heartRateDistribution] =
    await Promise.all([
      loadJson<ArtifactManifest>("manifest.json"),
      loadJson<OverviewArtifact>("overview.json"),
      loadJson<WorkoutSummary[]>("workouts.json"),
      loadJson<RouteIndexItem[]>("routes/index.json"),
      loadJson<EcgIndexItem[]>("ecg/index.json"),
      loadJson<number[][]>("modules/activity-heatmap.json"),
      loadJson<{ day: string; stages: Record<string, number> }[]>("modules/sleep-stages.json"),
      loadJson<{ bucket: string; count: number }[]>("modules/heart-rate-distribution.json")
    ]);

  const metricsEntries = await Promise.all(
    METRIC_DEFINITIONS.map(async (definition) => {
      try {
        return [
          definition.id,
          await loadJson<MetricSeriesArtifact>(`metrics/${definition.id}.json`)
        ] as const;
      } catch {
        return [
          definition.id,
          {
            metricId: definition.id,
            label: definition.label,
            unit: definition.unit,
            aggregation: definition.aggregation,
            description: definition.description,
            series: []
          }
        ] as const;
      }
    })
  );

  return {
    manifest,
    overview,
    metrics: Object.fromEntries(metricsEntries),
    workouts,
    routes,
    ecg,
    activityHeatmap,
    sleepStages,
    heartRateDistribution
  };
}

export async function loadRoute(id: string): Promise<RouteTrack> {
  return loadJson<RouteTrack>(`routes/${id}.json`);
}

export async function loadEcg(id: string): Promise<EcgRecord> {
  return loadJson<EcgRecord>(`ecg/${id}.json`);
}
