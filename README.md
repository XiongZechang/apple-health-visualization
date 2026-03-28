# apple-health-visualization

`apple-health-visualization` is a local-first Apple Health analysis workspace. You export your Health data on iPhone, place the files in `./data`, run one ingest command locally, and explore the generated artifacts in a polished web UI. An optional LLM report can summarize trends and suggestions through an OpenAI-compatible API.

The repository is built around three principles:

- Privacy first: raw Health exports stay on your machine and are ignored by git.
- Local-first: XML/GPX/ECG files are parsed into local artifacts before the UI loads them.
- Readable health context: the app focuses on trends, recovery, activity, workouts, routes, and ECG browsing, not medical diagnosis.

## Features

- Offline ingest for Apple Health `export.xml`, workout routes (`.gpx`), and ECG exports (`.csv`)
- Local SQLite cache in `/.apple-health/cache/health.db`
- Generated artifacts for UI and reporting in `/.apple-health/generated`
- Seven UI modules: Overview, Activity, Sleep & Recovery, Heart & Body, Workouts, Routes, ECG
- Optional OpenAI-compatible report generation with a strict non-medical disclaimer

## Quick Start

1. Install dependencies:

```bash
pnpm install
```

2. Put your export in `./data`:

- `./data/导出.xml` or `./data/export.xml`
- Optional: `./data/workout-routes/*.gpx`
- Optional: `./data/electrocardiograms/*.csv`

3. Build local artifacts:

```bash
pnpm ingest --input ./data --output ./.apple-health
```

4. Start the local UI:

```bash
pnpm dev --data ./.apple-health/generated
```

5. Optional: create an LLM report:

```bash
cp llm.config.example.json llm.config.json
pnpm report --data ./.apple-health/generated --config ./llm.config.json
```

## Demo Data

The repo includes synthetic demo fixtures and a pre-generated bundle in `examples/demo-data/generated`. You can run the UI before ingesting your own data:

```bash
pnpm dev --data ./examples/demo-data/generated
```

## Data Flow

1. `packages/ingest` streams Apple Health exports line-by-line.
2. Parsed records are stored in a local SQLite cache.
3. Derived JSON artifacts are written into `generated/`.
4. `apps/web` loads those artifacts and renders the dashboard locally.
5. `packages/report` reads `llm-summary-input.json` and produces a Markdown and JSON report.

## Repository Layout

- `apps/web`: Vite + React frontend
- `packages/ingest`: Apple Health parsing and artifact generation
- `packages/report`: OpenAI-compatible report generation
- `packages/shared`: shared types, metric metadata, artifact helpers
- `examples/demo-data`: synthetic raw and generated fixtures

## Privacy

- `data/` is gitignored by default.
- `/.apple-health/` is gitignored by default.
- Demo data is synthetic. Do not commit personal health exports.
- Report output includes a `not medical advice` disclaimer.

See [PRIVACY.md](./PRIVACY.md) and [DISCLAIMER.md](./DISCLAIMER.md) for details.

## Development

```bash
pnpm test
pnpm typecheck
```

Chinese quick start: [docs/quickstart.zh-CN.md](./docs/quickstart.zh-CN.md)

