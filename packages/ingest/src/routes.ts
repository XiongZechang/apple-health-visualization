import fs from "node:fs/promises";
import path from "node:path";
import type Database from "better-sqlite3";
import type { RoutePoint, RouteTrack } from "@apple-health/shared";
import { hashId, normalizeAppleDate, toFixedNumber } from "./utils";

interface WorkoutWindow {
  id: string;
  start_at: string | null;
  end_at: string | null;
}

function haversineDistanceKm(start: RoutePoint, end: RoutePoint): number {
  const toRadians = (value: number): number => (value * Math.PI) / 180;
  const earthRadius = 6371;
  const latDelta = toRadians(end.lat - start.lat);
  const lonDelta = toRadians(end.lon - start.lon);
  const a =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(toRadians(start.lat)) *
      Math.cos(toRadians(end.lat)) *
      Math.sin(lonDelta / 2) ** 2;
  return earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function extractTagNumber(content: string, tagName: string): number | null {
  const match = content.match(new RegExp(`<${tagName}>([^<]+)</${tagName}>`));
  if (!match || match[1] === undefined) {
    return null;
  }

  const parsed = Number.parseFloat(match[1]);
  return Number.isFinite(parsed) ? parsed : null;
}

function extractTagText(content: string, tagName: string): string | null {
  const match = content.match(new RegExp(`<${tagName}>([^<]+)</${tagName}>`));
  return match?.[1] ?? null;
}

function matchRouteToWorkout(route: RouteTrack, workouts: WorkoutWindow[]): string | null {
  if (!route.startAt || !route.endAt) {
    return null;
  }

  const routeStart = new Date(route.startAt).getTime();
  const routeEnd = new Date(route.endAt).getTime();

  let winner: { id: string; score: number } | null = null;

  for (const workout of workouts) {
    if (!workout.start_at || !workout.end_at) {
      continue;
    }

    const workoutStart = new Date(workout.start_at).getTime();
    const workoutEnd = new Date(workout.end_at).getTime();
    const overlap = Math.min(routeEnd, workoutEnd) - Math.max(routeStart, workoutStart);
    const distance = Math.abs(routeStart - workoutStart) + Math.abs(routeEnd - workoutEnd);
    const score = overlap > 0 ? overlap : -distance;

    if (!winner || score > winner.score) {
      winner = { id: workout.id, score };
    }
  }

  return winner?.score && winner.score > -(6 * 60 * 60 * 1000) ? winner.id : null;
}

export async function ingestRoutes(db: Database.Database, inputDir: string): Promise<number> {
  const routesDir = path.join(inputDir, "workout-routes");

  try {
    await fs.access(routesDir);
  } catch {
    return 0;
  }

  const routeFiles = (await fs.readdir(routesDir)).filter((file) => file.endsWith(".gpx"));
  const routeInsert = db.prepare(`
    INSERT INTO routes (
      id, workout_id, start_at, end_at, point_count, distance_km, elevation_gain, bounding_box_json, samples_json
    ) VALUES (
      @id, @workout_id, @start_at, @end_at, @point_count, @distance_km, @elevation_gain, @bounding_box_json, @samples_json
    )
  `);
  const workoutUpdate = db.prepare(`UPDATE workouts SET route_id = @route_id WHERE id = @workout_id`);
  const workouts = db.prepare(`SELECT id, start_at, end_at FROM workouts`).all() as WorkoutWindow[];

  let count = 0;

  for (const fileName of routeFiles) {
    const filePath = path.join(routesDir, fileName);
    const content = await fs.readFile(filePath, "utf8");
    const pointRegex = /<trkpt[^>]*lon="([^"]+)"[^>]*lat="([^"]+)"[^>]*>(.*?)<\/trkpt>/gms;
    const points: RoutePoint[] = [];
    let match: RegExpExecArray | null = pointRegex.exec(content);

    while (match) {
      const [, lonRaw, latRaw, inner] = match;
      if (lonRaw === undefined || latRaw === undefined || inner === undefined) {
        match = pointRegex.exec(content);
        continue;
      }
      points.push({
        lat: Number.parseFloat(latRaw),
        lon: Number.parseFloat(lonRaw),
        ele: extractTagNumber(inner, "ele"),
        time: normalizeAppleDate(extractTagText(inner, "time") ?? undefined) ?? extractTagText(inner, "time"),
        speed: extractTagNumber(inner, "speed")
      });
      match = pointRegex.exec(content);
    }

    if (points.length === 0) {
      continue;
    }

    let distanceKm = 0;
    let elevationGain = 0;

    for (let index = 1; index < points.length; index += 1) {
      const current = points[index];
      const previous = points[index - 1];
      if (!current || !previous) {
        continue;
      }

      distanceKm += haversineDistanceKm(previous, current);

      if (previous.ele !== null && current.ele !== null && current.ele > previous.ele) {
        elevationGain += current.ele - previous.ele;
      }
    }

    const firstPoint = points[0];
    const lastPoint = points[points.length - 1];
    if (!firstPoint || !lastPoint) {
      continue;
    }

    const route: RouteTrack = {
      id: hashId(`route:${fileName}:${firstPoint.time ?? ""}:${lastPoint.time ?? ""}`),
      workoutId: null,
      startAt: firstPoint.time,
      endAt: lastPoint.time ?? null,
      pointCount: points.length,
      distanceKm: toFixedNumber(distanceKm, 3),
      elevationGain: toFixedNumber(elevationGain, 1),
      boundingBox: {
        minLat: Math.min(...points.map((point) => point.lat)),
        maxLat: Math.max(...points.map((point) => point.lat)),
        minLon: Math.min(...points.map((point) => point.lon)),
        maxLon: Math.max(...points.map((point) => point.lon))
      },
      samples: points
    };

    route.workoutId = matchRouteToWorkout(route, workouts);

    routeInsert.run({
      id: route.id,
      workout_id: route.workoutId,
      start_at: route.startAt,
      end_at: route.endAt,
      point_count: route.pointCount,
      distance_km: route.distanceKm,
      elevation_gain: route.elevationGain,
      bounding_box_json: JSON.stringify(route.boundingBox),
      samples_json: JSON.stringify(route.samples)
    });

    if (route.workoutId) {
      workoutUpdate.run({
        workout_id: route.workoutId,
        route_id: route.id
      });
    }

    count += 1;
  }

  return count;
}
