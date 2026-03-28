import crypto from "node:crypto";

export function decodeXmlEntities(value: string | undefined): string {
  if (!value) {
    return "";
  }

  return value
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", "\"")
    .replaceAll("&apos;", "'")
    .replaceAll("&amp;", "&");
}

export function parseAttributes(line: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  const regex = /([A-Za-z0-9:_-]+)="([^"]*)"/g;
  let match: RegExpExecArray | null = regex.exec(line);

  while (match) {
    const key = match[1];
    const value = match[2];
    if (key !== undefined && value !== undefined) {
      attributes[key] = decodeXmlEntities(value);
    }
    match = regex.exec(line);
  }

  return attributes;
}

export function hashId(input: string): string {
  return crypto.createHash("sha1").update(input).digest("hex");
}

export function normalizeAppleDate(raw: string | undefined): string | null {
  if (!raw) {
    return null;
  }

  const match = raw.match(
    /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) ([+-]\d{2})(\d{2})$/
  );

  if (!match) {
    const fallback = new Date(raw);
    return Number.isNaN(fallback.getTime()) ? null : fallback.toISOString();
  }

  const [, day, time, offsetHour, offsetMinute] = match;
  return new Date(`${day}T${time}${offsetHour}:${offsetMinute}`).toISOString();
}

export function extractLocalDay(raw: string | undefined): string | null {
  if (!raw) {
    return null;
  }

  const match = raw.match(/^(\d{4}-\d{2}-\d{2}) /);
  return match?.[1] ?? null;
}

export function extractLocalHour(raw: string | undefined): number | null {
  if (!raw) {
    return null;
  }

  const match = raw.match(/^\d{4}-\d{2}-\d{2} (\d{2}):/);
  if (!match || match[1] === undefined) {
    return null;
  }

  return Number.parseInt(match[1], 10);
}

export function parseNumeric(value: string | undefined): number | null {
  if (!value) {
    return null;
  }

  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function computeDurationSeconds(startAt: string | null, endAt: string | null): number | null {
  if (!startAt || !endAt) {
    return null;
  }

  const diff = (new Date(endAt).getTime() - new Date(startAt).getTime()) / 1000;
  return Number.isFinite(diff) ? diff : null;
}

export function ensureArray<T>(value: T | T[]): T[] {
  return Array.isArray(value) ? value : [value];
}

export function toFixedNumber(value: number, digits = 2): number {
  return Number.parseFloat(value.toFixed(digits));
}

export function formatDateRange(startAt: string | null, endAt: string | null): string {
  if (!startAt || !endAt) {
    return "No coverage";
  }

  return `${startAt.slice(0, 10)} → ${endAt.slice(0, 10)}`;
}

export function classifySleepStage(value: string | null): string {
  if (!value) {
    return "unknown";
  }

  if (value.includes("AsleepDeep")) {
    return "deep";
  }

  if (value.includes("AsleepREM")) {
    return "rem";
  }

  if (value.includes("AsleepCore")) {
    return "core";
  }

  if (value.includes("Asleep")) {
    return "asleep";
  }

  if (value.includes("Awake")) {
    return "awake";
  }

  if (value.includes("InBed")) {
    return "in-bed";
  }

  return "other";
}

export function computeWeekdayIndex(day: string | null): number | null {
  if (!day) {
    return null;
  }

  const date = new Date(`${day}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.getDay();
}

export function resolveExportFileName(candidates: string[]): string | null {
  const preferred = ["导出.xml", "export.xml"];

  for (const name of preferred) {
    if (candidates.includes(name)) {
      return name;
    }
  }

  return null;
}
