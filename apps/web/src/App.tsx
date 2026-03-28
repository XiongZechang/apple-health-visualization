import { useEffect, useState } from "react";
import {
  METRIC_DEFINITIONS,
  type EcgRecord,
  type MetricSeriesArtifact,
  type RouteTrack
} from "@apple-health/shared";
import type { EChartsOption } from "echarts";
import { EChart } from "./components/EChart";
import { RouteMap } from "./components/RouteMap";
import {
  loadDashboardData,
  loadEcg,
  loadRoute,
  type DashboardData
} from "./lib/loadDashboardData";

function buildLineOption(metric: MetricSeriesArtifact, accent: string): EChartsOption {
  return {
    animation: false,
    tooltip: {
      trigger: "axis"
    },
    xAxis: {
      type: "category",
      data: metric.series.map((point) => point.startAt.slice(0, 10)),
      axisLabel: {
        color: "#6b7280"
      }
    },
    yAxis: {
      type: "value",
      axisLabel: {
        color: "#6b7280"
      },
      splitLine: {
        lineStyle: {
          color: "rgba(16, 22, 25, 0.08)"
        }
      }
    },
    grid: {
      left: 48,
      right: 18,
      top: 24,
      bottom: 32
    },
    series: [
      {
        type: "line",
        smooth: true,
        data: metric.series.map((point) => point.value),
        showSymbol: false,
        lineStyle: {
          width: 3,
          color: accent
        },
        areaStyle: {
          color: accent,
          opacity: 0.12
        }
      }
    ]
  };
}

function buildBarOption(labels: string[], values: number[], accent: string): EChartsOption {
  return {
    animation: false,
    tooltip: {
      trigger: "axis"
    },
    xAxis: {
      type: "category",
      data: labels,
      axisLabel: {
        color: "#6b7280",
        rotate: labels.length > 8 ? 20 : 0
      }
    },
    yAxis: {
      type: "value",
      axisLabel: {
        color: "#6b7280"
      },
      splitLine: {
        lineStyle: {
          color: "rgba(16, 22, 25, 0.08)"
        }
      }
    },
    grid: {
      left: 48,
      right: 18,
      top: 24,
      bottom: 48
    },
    series: [
      {
        type: "bar",
        data: values,
        itemStyle: {
          color: accent,
          borderRadius: [10, 10, 0, 0]
        }
      }
    ]
  };
}

function buildHeatmapOption(points: number[][]): EChartsOption {
  return {
    animation: false,
    tooltip: {
      position: "top"
    },
    grid: {
      left: 64,
      right: 16,
      top: 16,
      bottom: 30
    },
    xAxis: {
      type: "category",
      data: Array.from({ length: 24 }, (_, index) => `${index}:00`),
      splitArea: {
        show: true
      }
    },
    yAxis: {
      type: "category",
      data: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
      splitArea: {
        show: true
      }
    },
    visualMap: {
      min: 0,
      max: Math.max(...points.map((point) => point[2] ?? 0), 1),
      orient: "horizontal",
      left: "center",
      bottom: 0,
      inRange: {
        color: ["#fff0d7", "#f4b000", "#ff7f50", "#bf4a67"]
      }
    },
    series: [
      {
        type: "heatmap",
        data: points,
        label: {
          show: false
        }
      }
    ]
  };
}

function buildStackedSleepOption(sleepStages: { day: string; stages: Record<string, number> }[]): EChartsOption {
  const labels = sleepStages.map((item) => item.day);
  const keys = ["deep", "rem", "core", "awake", "in-bed"];
  const palette = {
    deep: "#2d8f85",
    rem: "#4fa0e0",
    core: "#bf4a67",
    awake: "#f4b000",
    "in-bed": "#d7c4a4"
  };

  return {
    animation: false,
    tooltip: {
      trigger: "axis",
      axisPointer: {
        type: "shadow"
      }
    },
    legend: {
      textStyle: {
        color: "#475569"
      }
    },
    grid: {
      left: 48,
      right: 18,
      top: 42,
      bottom: 38
    },
    xAxis: {
      type: "category",
      data: labels
    },
    yAxis: {
      type: "value"
    },
    series: keys.map((key) => ({
      name: key,
      type: "bar",
      stack: "sleep",
      itemStyle: {
        color: palette[key as keyof typeof palette]
      },
      data: sleepStages.map((item) => item.stages[key] ?? 0)
    }))
  };
}

function buildWaveformOption(ecg: EcgRecord | null): EChartsOption {
  return {
    animation: false,
    tooltip: {
      trigger: "axis"
    },
    xAxis: {
      type: "category",
      data: ecg ? ecg.waveform.map((_, index) => index.toString()) : []
    },
    yAxis: {
      type: "value"
    },
    grid: {
      left: 48,
      right: 16,
      top: 24,
      bottom: 32
    },
    series: [
      {
        type: "line",
        showSymbol: false,
        data: ecg?.waveform ?? [],
        lineStyle: {
          color: "#bf4a67",
          width: 2
        }
      }
    ]
  };
}

function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) {
    return `${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${remainingMinutes}m`;
}

function MetricPanel({
  title,
  metric,
  accent
}: {
  title: string;
  metric: MetricSeriesArtifact | undefined;
  accent: string;
}): JSX.Element | null {
  if (!metric) {
    return null;
  }

  const latest = metric.series.at(-1);

  return (
    <article className="panel p-5">
      <p className="card-title">{title}</p>
      <div className="mt-3 flex items-end justify-between">
        <div>
          <div className="metric-value">
            {latest ? `${latest.value} ${metric.unit}` : "N/A"}
          </div>
          <p className="mt-2 text-sm text-slate-500">{metric.description}</p>
        </div>
      </div>
      <div className="mt-4">
        <EChart className="h-52 w-full" option={buildLineOption(metric, accent)} />
      </div>
    </article>
  );
}

export default function App(): JSX.Element {
  const [data, setData] = useState<DashboardData | null>(null);
  const [routeDetail, setRouteDetail] = useState<RouteTrack | null>(null);
  const [ecgDetail, setEcgDetail] = useState<EcgRecord | null>(null);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [selectedEcgId, setSelectedEcgId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadDashboardData()
      .then((payload) => {
        setData(payload);
        setSelectedRouteId(payload.routes[0]?.id ?? null);
        setSelectedEcgId(payload.ecg[0]?.id ?? null);
      })
      .catch((reason) => {
        setError(reason instanceof Error ? reason.message : String(reason));
      });
  }, []);

  useEffect(() => {
    if (!selectedRouteId) {
      setRouteDetail(null);
      return;
    }

    loadRoute(selectedRouteId)
      .then((route) => setRouteDetail(route))
      .catch((reason) => setError(reason instanceof Error ? reason.message : String(reason)));
  }, [selectedRouteId]);

  useEffect(() => {
    if (!selectedEcgId) {
      setEcgDetail(null);
      return;
    }

    loadEcg(selectedEcgId)
      .then((ecg) => setEcgDetail(ecg))
      .catch((reason) => setError(reason instanceof Error ? reason.message : String(reason)));
  }, [selectedEcgId]);

  if (error) {
    return (
      <main className="mx-auto flex min-h-screen max-w-3xl items-center justify-center px-6 py-16">
        <div className="panel p-8 text-center">
          <p className="eyebrow">Load Error</p>
          <h1 className="mt-3 text-3xl font-semibold">Unable to load dashboard artifacts</h1>
          <p className="mt-3 text-slate-600">{error}</p>
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="mx-auto flex min-h-screen max-w-3xl items-center justify-center px-6 py-16">
        <div className="panel subtle-grid p-8 text-center">
          <p className="eyebrow">Apple Health Visualization</p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight">Loading local health artifacts…</h1>
        </div>
      </main>
    );
  }

  const workoutsByType = data.workouts.reduce<Record<string, number>>((accumulator, workout) => {
    accumulator[workout.activityType] = (accumulator[workout.activityType] ?? 0) + 1;
    return accumulator;
  }, {});

  const moduleMetrics = {
    activity: METRIC_DEFINITIONS.filter((metric) => metric.module === "activity"),
    sleepRecovery: METRIC_DEFINITIONS.filter((metric) => metric.module === "sleep-recovery"),
    heartBody: METRIC_DEFINITIONS.filter((metric) => metric.module === "heart-body")
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 md:px-6 lg:px-8">
      <header className="panel mb-8 overflow-hidden p-6 md:p-8">
        <div className="grid gap-8 lg:grid-cols-[1.4fr,0.9fr]">
          <div>
            <p className="eyebrow">Local-first health dashboard</p>
            <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight text-ink md:text-6xl">
              Your Apple Health export, organized into an evidence-first personal atlas.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600 md:text-lg">
              Raw exports stay local. The dashboard reads generated artifacts only, then layers
              activity, recovery, heart, workouts, routes, and ECG browsing into one workspace.
            </p>
            <div className="mt-6 flex flex-wrap gap-3 text-sm text-slate-600">
              <span className="rounded-full bg-coral/10 px-4 py-2">Coverage {data.manifest.coverage.startAt?.slice(0, 10)} → {data.manifest.coverage.endAt?.slice(0, 10)}</span>
              <span className="rounded-full bg-sea/10 px-4 py-2">{data.manifest.stats.recordCount.toLocaleString()} records</span>
              <span className="rounded-full bg-saffron/10 px-4 py-2">{data.manifest.stats.workoutCount} workouts</span>
              <span className="rounded-full bg-berry/10 px-4 py-2">not medical advice</span>
            </div>
          </div>
          <div className="rounded-4xl bg-ink p-6 text-canvas">
            <p className="eyebrow !text-canvas/70">Highlights</p>
            <ul className="mt-4 space-y-3 text-sm leading-6 text-canvas/85">
              {data.overview.highlights.map((highlight) => (
                <li key={highlight} className="rounded-3xl border border-white/10 bg-white/5 px-4 py-3">
                  {highlight}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </header>

      <section id="overview" className="mb-8">
        <div className="mb-4">
          <p className="eyebrow">Overview</p>
          <h2 className="section-title mt-2">Top-line context before you dive into detail</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.overview.cards.map((card) => (
            <article className="panel p-5" key={card.label}>
              <p className="card-title">{card.label}</p>
              <div className="metric-value mt-3">{card.value}</div>
              {card.detail ? <p className="mt-2 text-sm text-slate-500">{card.detail}</p> : null}
            </article>
          ))}
        </div>
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <article className="panel p-5">
            <p className="card-title">Top Data Sources</p>
            <EChart
              className="mt-4 h-80"
              option={buildBarOption(
                data.overview.sourceDistribution.map((item) => item.sourceName),
                data.overview.sourceDistribution.map((item) => item.count),
                "#2d8f85"
              )}
            />
          </article>
          <article className="panel p-5">
            <p className="card-title">Most Frequent Metrics</p>
            <EChart
              className="mt-4 h-80"
              option={buildBarOption(
                data.overview.dataCompleteness.map((item) => item.label),
                data.overview.dataCompleteness.map((item) => item.points),
                "#ff7f50"
              )}
            />
          </article>
        </div>
      </section>

      <section id="activity" className="mb-8">
        <div className="mb-4">
          <p className="eyebrow">Activity</p>
          <h2 className="section-title mt-2">Movement totals, volume, and temporal rhythm</h2>
        </div>
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {moduleMetrics.activity.map((metric, index) => (
            <MetricPanel
              key={metric.id}
              title={metric.label}
              metric={data.metrics[metric.id]}
              accent={["#ff7f50", "#2d8f85", "#f4b000"][index % 3]}
            />
          ))}
        </div>
        <article className="panel mt-6 p-5">
          <p className="card-title">Step Intensity Heatmap</p>
          <EChart className="mt-4 h-80" option={buildHeatmapOption(data.activityHeatmap)} />
        </article>
      </section>

      <section id="sleep-recovery" className="mb-8">
        <div className="mb-4">
          <p className="eyebrow">Sleep & Recovery</p>
          <h2 className="section-title mt-2">Night structure, respiration, oxygen, temperature, and recovery signals</h2>
        </div>
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {moduleMetrics.sleepRecovery.map((metric, index) => (
            <MetricPanel
              key={metric.id}
              title={metric.label}
              metric={data.metrics[metric.id]}
              accent={["#2d8f85", "#4fa0e0", "#bf4a67", "#f4b000"][index % 4]}
            />
          ))}
        </div>
        <article className="panel mt-6 p-5">
          <p className="card-title">Sleep Stage Composition</p>
          <EChart className="mt-4 h-80" option={buildStackedSleepOption(data.sleepStages)} />
        </article>
      </section>

      <section id="heart-body" className="mb-8">
        <div className="mb-4">
          <p className="eyebrow">Heart & Body</p>
          <h2 className="section-title mt-2">Cardiovascular rhythm and body composition trends</h2>
        </div>
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {moduleMetrics.heartBody.map((metric, index) => (
            <MetricPanel
              key={metric.id}
              title={metric.label}
              metric={data.metrics[metric.id]}
              accent={["#bf4a67", "#ff7f50", "#2d8f85"][index % 3]}
            />
          ))}
        </div>
        <article className="panel mt-6 p-5">
          <p className="card-title">Heart Rate Distribution</p>
          <EChart
            className="mt-4 h-80"
            option={buildBarOption(
              data.heartRateDistribution.map((item) => item.bucket),
              data.heartRateDistribution.map((item) => item.count),
              "#bf4a67"
            )}
          />
        </article>
      </section>

      <section id="workouts" className="mb-8">
        <div className="mb-4">
          <p className="eyebrow">Workouts</p>
          <h2 className="section-title mt-2">Structured sessions, volume, and recent effort</h2>
        </div>
        <div className="grid gap-6 lg:grid-cols-[0.9fr,1.1fr]">
          <article className="panel p-5">
            <p className="card-title">Workout Type Breakdown</p>
            <EChart
              className="mt-4 h-80"
              option={buildBarOption(
                Object.keys(workoutsByType),
                Object.values(workoutsByType),
                "#2d8f85"
              )}
            />
          </article>
          <article className="panel p-5">
            <p className="card-title">Recent Sessions</p>
            <div className="mt-4 space-y-3">
              {data.workouts.slice(0, 8).map((workout) => (
                <div
                  className="rounded-3xl border border-slate-200/80 bg-slate-50/70 px-4 py-4"
                  key={workout.id}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-semibold text-ink">{workout.activityType.replace("HKWorkoutActivityType", "")}</h3>
                      <p className="text-sm text-slate-500">{workout.startAt.slice(0, 10)} · {workout.sourceName}</p>
                    </div>
                    <div className="text-right text-sm text-slate-600">
                      <div>{formatDuration(workout.durationSec)}</div>
                      <div>{workout.distance ? `${workout.distance} ${workout.distanceUnit}` : "No distance"}</div>
                      <div>{workout.avgHeartRate ? `${workout.avgHeartRate} bpm avg` : "No HR stats"}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </article>
        </div>
      </section>

      <section id="routes" className="mb-8">
        <div className="mb-4">
          <p className="eyebrow">Routes</p>
          <h2 className="section-title mt-2">GPS-backed sessions with map playback context</h2>
        </div>
        <div className="grid gap-6 lg:grid-cols-[0.38fr,0.62fr]">
          <article className="panel p-5">
            <p className="card-title">Available Route Files</p>
            <div className="mt-4 space-y-3">
              {data.routes.map((route) => (
                <button
                  className={`w-full rounded-3xl border px-4 py-4 text-left transition ${
                    route.id === selectedRouteId
                      ? "border-sea bg-sea/10"
                      : "border-slate-200/80 bg-slate-50/70 hover:bg-white"
                  }`}
                  key={route.id}
                  onClick={() => setSelectedRouteId(route.id)}
                  type="button"
                >
                  <div className="text-sm font-semibold text-ink">
                    {route.startAt?.slice(0, 10) ?? "Unknown date"}
                  </div>
                  <div className="mt-1 text-sm text-slate-500">
                    {route.distanceKm} km · {route.pointCount} points · {route.elevationGain} m gain
                  </div>
                </button>
              ))}
            </div>
          </article>
          <article className="panel p-5">
            <p className="card-title">Selected Route</p>
            <div className="mt-4">
              <RouteMap route={routeDetail} />
            </div>
            {routeDetail ? (
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <div className="rounded-3xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  <div className="card-title">Distance</div>
                  <div className="mt-2 text-lg font-semibold text-ink">{routeDetail.distanceKm} km</div>
                </div>
                <div className="rounded-3xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  <div className="card-title">Elevation Gain</div>
                  <div className="mt-2 text-lg font-semibold text-ink">{routeDetail.elevationGain} m</div>
                </div>
                <div className="rounded-3xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  <div className="card-title">Linked Workout</div>
                  <div className="mt-2 text-lg font-semibold text-ink">{routeDetail.workoutId ? "Matched" : "Unlinked"}</div>
                </div>
              </div>
            ) : null}
          </article>
        </div>
      </section>

      <section id="ecg" className="mb-8">
        <div className="mb-4">
          <p className="eyebrow">ECG</p>
          <h2 className="section-title mt-2">Waveform browsing with exported Apple classifications</h2>
        </div>
        <div className="grid gap-6 lg:grid-cols-[0.38fr,0.62fr]">
          <article className="panel p-5">
            <p className="card-title">Available ECGs</p>
            <div className="mt-4 space-y-3">
              {data.ecg.map((record) => (
                <button
                  className={`w-full rounded-3xl border px-4 py-4 text-left transition ${
                    record.id === selectedEcgId
                      ? "border-berry bg-berry/10"
                      : "border-slate-200/80 bg-slate-50/70 hover:bg-white"
                  }`}
                  key={record.id}
                  onClick={() => setSelectedEcgId(record.id)}
                  type="button"
                >
                  <div className="text-sm font-semibold text-ink">{record.classification}</div>
                  <div className="mt-1 text-sm text-slate-500">
                    {record.recordedAt.slice(0, 10)} · {record.samplingHz} Hz
                  </div>
                </button>
              ))}
            </div>
          </article>
          <article className="panel p-5">
            <p className="card-title">Waveform</p>
            <EChart className="mt-4 h-80" option={buildWaveformOption(ecgDetail)} />
            {ecgDetail ? (
              <div className="mt-4 grid gap-3 md:grid-cols-4">
                <div className="rounded-3xl bg-slate-50 px-4 py-3 text-sm">
                  <div className="card-title">Classification</div>
                  <div className="mt-2 font-semibold text-ink">{ecgDetail.classification}</div>
                </div>
                <div className="rounded-3xl bg-slate-50 px-4 py-3 text-sm">
                  <div className="card-title">Lead</div>
                  <div className="mt-2 font-semibold text-ink">{ecgDetail.lead}</div>
                </div>
                <div className="rounded-3xl bg-slate-50 px-4 py-3 text-sm">
                  <div className="card-title">Device</div>
                  <div className="mt-2 font-semibold text-ink">{ecgDetail.device}</div>
                </div>
                <div className="rounded-3xl bg-slate-50 px-4 py-3 text-sm">
                  <div className="card-title">Samples</div>
                  <div className="mt-2 font-semibold text-ink">{ecgDetail.waveform.length}</div>
                </div>
              </div>
            ) : null}
          </article>
        </div>
      </section>
    </main>
  );
}
