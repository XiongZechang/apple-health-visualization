import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
});

describe("App", () => {
  it("renders the dashboard shell from generated artifacts", async () => {
    global.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const target = String(input);

      const payloadMap: Record<string, unknown> = {
        "/artifacts/manifest.json": {
          version: "0.1.0",
          generatedAt: "2026-03-28T00:00:00.000Z",
          source: { inputDir: "./data", exportFile: "export.xml", cdaIgnored: true },
          coverage: { startAt: "2026-03-01T00:00:00.000Z", endAt: "2026-03-31T00:00:00.000Z" },
          modules: ["overview", "activity", "sleep-recovery", "heart-body", "workouts", "routes", "ecg"],
          warnings: [],
          stats: {
            recordCount: 10,
            activitySummaryCount: 1,
            workoutCount: 1,
            routeCount: 1,
            ecgCount: 1,
            metricTypes: {}
          }
        },
        "/artifacts/overview.json": {
          cards: [{ label: "Coverage", value: "2026-03-01 → 2026-03-31" }],
          highlights: ["Stable trend"],
          dataCompleteness: [],
          sourceDistribution: []
        },
        "/artifacts/workouts.json": [],
        "/artifacts/routes/index.json": [],
        "/artifacts/ecg/index.json": [],
        "/artifacts/modules/activity-heatmap.json": [],
        "/artifacts/modules/sleep-stages.json": [],
        "/artifacts/modules/heart-rate-distribution.json": []
      };

      if (target.includes("/artifacts/metrics/")) {
        return new Response(
          JSON.stringify({
            metricId: target.split("/").at(-1)?.replace(".json", ""),
            label: "Metric",
            unit: "count",
            aggregation: "sum",
            description: "Demo metric",
            series: []
          }),
          { status: 200 }
        );
      }

      return new Response(JSON.stringify(payloadMap[target] ?? {}), { status: 200 });
    }) as typeof fetch;

    render(<App />);

    await waitFor(() => {
      expect(
        screen.getByText(/Your Apple Health export, organized into an evidence-first personal atlas/i)
      ).toBeInTheDocument();
    });

    expect(screen.getByText(/Top-line context before you dive into detail/i)).toBeInTheDocument();
  });
});
