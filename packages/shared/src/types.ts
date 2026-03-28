import type { AggregationKind, DashboardModuleId } from "./metrics";

export interface ArtifactManifest {
  version: string;
  generatedAt: string;
  source: {
    inputDir: string;
    exportFile: string | null;
    cdaIgnored: boolean;
  };
  coverage: {
    startAt: string | null;
    endAt: string | null;
  };
  modules: DashboardModuleId[];
  warnings: string[];
  stats: {
    recordCount: number;
    activitySummaryCount: number;
    workoutCount: number;
    routeCount: number;
    ecgCount: number;
    metricTypes: Record<string, number>;
  };
}

export interface MetricSeriesPoint {
  metricId: string;
  startAt: string;
  endAt: string;
  value: number;
  unit: string;
  sourceName: string;
  aggregation: AggregationKind;
  count?: number;
}

export interface MetricSeriesArtifact {
  metricId: string;
  label: string;
  unit: string;
  aggregation: AggregationKind;
  description: string;
  series: MetricSeriesPoint[];
}

export interface OverviewCard {
  label: string;
  value: string;
  delta?: string;
  detail?: string;
}

export interface OverviewArtifact {
  cards: OverviewCard[];
  highlights: string[];
  dataCompleteness: {
    metricId: string;
    label: string;
    points: number;
  }[];
  sourceDistribution: {
    sourceName: string;
    count: number;
  }[];
}

export interface WorkoutHeartRateSummary {
  average: number | null;
  minimum: number | null;
  maximum: number | null;
}

export interface WorkoutSummary {
  id: string;
  activityType: string;
  startAt: string;
  endAt: string;
  durationSec: number;
  sourceName: string;
  distance: number | null;
  distanceUnit: string | null;
  energy: number | null;
  energyUnit: string | null;
  avgHeartRate: number | null;
  minHeartRate: number | null;
  maxHeartRate: number | null;
  metadata: Record<string, string>;
  routeId?: string;
}

export interface RoutePoint {
  lat: number;
  lon: number;
  ele: number | null;
  time: string | null;
  speed: number | null;
}

export interface RouteTrack {
  id: string;
  workoutId: string | null;
  startAt: string | null;
  endAt: string | null;
  pointCount: number;
  distanceKm: number;
  elevationGain: number;
  boundingBox: {
    minLat: number;
    maxLat: number;
    minLon: number;
    maxLon: number;
  } | null;
  samples: RoutePoint[];
}

export interface EcgRecord {
  id: string;
  recordedAt: string;
  classification: string;
  lead: string;
  samplingHz: number;
  device: string;
  softwareVersion: string;
  symptoms: string;
  birthDate: string;
  waveform: number[];
}

export interface HealthSummaryPayload {
  generatedAt: string;
  coverage: {
    startAt: string | null;
    endAt: string | null;
  };
  disclaimer: string;
  highlights: string[];
  metrics: {
    activity: MetricSeriesArtifact[];
    sleepRecovery: MetricSeriesArtifact[];
    heartBody: MetricSeriesArtifact[];
  };
  workouts: WorkoutSummary[];
  routes: {
    count: number;
    sampleIds: string[];
  };
  ecg: {
    count: number;
    latest: EcgRecord | null;
  };
  warnings: string[];
}

export interface ReportConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

