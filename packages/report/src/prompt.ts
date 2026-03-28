import type { HealthSummaryPayload } from "@apple-health/shared";

export function buildSystemPrompt(): string {
  return [
    "You are generating a structured Apple Health summary.",
    "You must not diagnose, prescribe medication, or provide emergency guidance.",
    "Every report must explicitly contain the phrase 'not medical advice'.",
    "Use exactly five sections in this order:",
    "1. Overall summary",
    "2. Positive signals",
    "3. Risk signals worth tracking",
    "4. Actionable suggestions",
    "5. Data gaps",
    "Keep the tone concise, direct, and evidence-based."
  ].join(" ");
}

export function buildUserPrompt(payload: HealthSummaryPayload): string {
  return JSON.stringify(
    {
      request: "Summarize the health data into the required five sections.",
      disclaimer: payload.disclaimer,
      payload
    },
    null,
    2
  );
}

