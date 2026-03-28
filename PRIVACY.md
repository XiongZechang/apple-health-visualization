# Privacy Notes

- Raw Apple Health exports in `data/` are personal data and must remain local.
- Generated artifacts in `/.apple-health/` may still contain sensitive information such as timestamps, locations, source names, and ECG metadata.
- The repository ignores both directories by default.
- If you need to share screenshots or artifacts, scrub personal names, birthdays, route coordinates, and device identifiers first.
- LLM reporting is opt-in. When enabled, summarized health data is sent to the provider you configured in `llm.config.json`.

