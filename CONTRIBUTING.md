# Contributing

## Setup

```bash
pnpm install
pnpm test
```

## Guidelines

- Keep the project local-first. Do not add hosted services as a default dependency.
- Do not commit personal Apple Health exports or generated private artifacts.
- Prefer additive artifact formats that remain stable for the web app and the report package.
- New metrics should be added through shared metadata in `packages/shared`.
- LLM features must keep the non-medical disclaimer intact.

## Pull Requests

- Include fixture updates or tests for new parsers and derived metrics.
- Document any artifact contract change in the PR description.
- Avoid changing the existing artifact shape without updating the frontend and report package in the same PR.

