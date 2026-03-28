import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

export function createDatabase(dbPath: string): Database.Database {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  fs.rmSync(dbPath, { force: true });

  const db = new Database(dbPath);

  db.pragma("journal_mode = WAL");
  db.pragma("synchronous = NORMAL");
  db.pragma("temp_store = MEMORY");

  db.exec(`
    CREATE TABLE records (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      unit TEXT,
      value_num REAL,
      value_text TEXT,
      category_value TEXT,
      source_name TEXT NOT NULL,
      source_version TEXT,
      device TEXT,
      creation_at TEXT,
      start_at TEXT,
      end_at TEXT,
      start_day TEXT,
      end_day TEXT,
      duration_sec REAL,
      metadata_json TEXT
    );

    CREATE TABLE activity_summaries (
      date TEXT PRIMARY KEY,
      active_energy_burned REAL,
      active_energy_burned_goal REAL,
      active_energy_burned_unit TEXT,
      apple_move_time REAL,
      apple_move_time_goal REAL,
      apple_exercise_time REAL,
      apple_exercise_time_goal REAL,
      apple_stand_hours REAL,
      apple_stand_hours_goal REAL
    );

    CREATE TABLE workouts (
      id TEXT PRIMARY KEY,
      activity_type TEXT NOT NULL,
      source_name TEXT NOT NULL,
      source_version TEXT,
      device TEXT,
      creation_at TEXT,
      start_at TEXT,
      end_at TEXT,
      start_day TEXT,
      end_day TEXT,
      duration_sec REAL NOT NULL,
      distance REAL,
      distance_unit TEXT,
      active_energy REAL,
      active_energy_unit TEXT,
      basal_energy REAL,
      basal_energy_unit TEXT,
      avg_heart_rate REAL,
      min_heart_rate REAL,
      max_heart_rate REAL,
      metadata_json TEXT,
      route_id TEXT
    );

    CREATE TABLE routes (
      id TEXT PRIMARY KEY,
      workout_id TEXT,
      start_at TEXT,
      end_at TEXT,
      point_count INTEGER NOT NULL,
      distance_km REAL NOT NULL,
      elevation_gain REAL NOT NULL,
      bounding_box_json TEXT,
      samples_json TEXT NOT NULL
    );

    CREATE TABLE ecg_records (
      id TEXT PRIMARY KEY,
      recorded_at TEXT NOT NULL,
      classification TEXT NOT NULL,
      lead_name TEXT NOT NULL,
      sampling_hz REAL NOT NULL,
      device TEXT NOT NULL,
      software_version TEXT NOT NULL,
      symptoms TEXT NOT NULL,
      birth_date TEXT NOT NULL,
      waveform_json TEXT NOT NULL
    );

    CREATE TABLE derived_daily_metrics (
      id TEXT PRIMARY KEY,
      metric_id TEXT NOT NULL,
      day TEXT NOT NULL,
      aggregation TEXT NOT NULL,
      value REAL NOT NULL,
      unit TEXT NOT NULL,
      source_name TEXT NOT NULL,
      count INTEGER
    );

    CREATE TABLE ingest_runs (
      id TEXT PRIMARY KEY,
      input_dir TEXT NOT NULL,
      export_file TEXT,
      started_at TEXT NOT NULL,
      finished_at TEXT,
      warnings_json TEXT NOT NULL,
      stats_json TEXT NOT NULL
    );

    CREATE INDEX idx_records_type_day ON records(type, start_day);
    CREATE INDEX idx_records_source ON records(source_name);
    CREATE INDEX idx_workouts_start ON workouts(start_at);
    CREATE INDEX idx_routes_workout ON routes(workout_id);
  `);

  return db;
}

