import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

/** 순서대로 한 번씩 적용한다. 이미 적용된 항목은 고치지 말고 새 항목을 덧붙인다. */
const MIGRATIONS = [
  `
  CREATE TABLE accounts (
    riot_id    TEXT PRIMARY KEY,  -- 소문자 "게임이름#태그"
    puuid      TEXT NOT NULL,
    game_name  TEXT NOT NULL,
    tag_line   TEXT NOT NULL
  );

  CREATE TABLE matches (
    match_id       TEXT PRIMARY KEY,
    game_creation  INTEGER NOT NULL,
    game_duration  INTEGER NOT NULL,
    queue_id       INTEGER NOT NULL,
    match_json     TEXT NOT NULL,
    timeline_json  TEXT NOT NULL,
    fetched_at     INTEGER NOT NULL
  );

  CREATE INDEX matches_by_creation ON matches (game_creation DESC);
  `,
  `
  CREATE TABLE coachings (
    match_id       TEXT PRIMARY KEY REFERENCES matches (match_id),
    model          TEXT NOT NULL,
    coaching_json  TEXT NOT NULL,
    created_at     INTEGER NOT NULL
  );
  `,
  `
  CREATE TABLE weekly_reports (
    week_start   INTEGER PRIMARY KEY,  -- 한국 시간 월요일 0시 epoch ms
    match_ids    TEXT NOT NULL,        -- 리포트를 만들 때 들어간 경기 (JSON 배열)
    model        TEXT NOT NULL,
    report_json  TEXT NOT NULL,
    created_at   INTEGER NOT NULL
  );
  `,
  `
  CREATE TABLE item_catalogs (
    patch       TEXT PRIMARY KEY,  -- "16.24"
    items_json  TEXT NOT NULL,     -- 아이템 ID → { name, legendary }
    fetched_at  INTEGER NOT NULL
  );
  `,
  `
  -- 이 컬럼 전에 만든 코칭은 1
  ALTER TABLE coachings ADD COLUMN prompt_version INTEGER NOT NULL DEFAULT 1;
  `,
  `
  -- 이 컬럼 전에 만든 주간 리포트는 1
  ALTER TABLE weekly_reports ADD COLUMN prompt_version INTEGER NOT NULL DEFAULT 1;
  `,
];

export function openDatabase(path: string): DatabaseSync {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode = WAL");
  migrate(db);
  return db;
}

function transaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function migrate(db: DatabaseSync): void {
  const { user_version } = db.prepare("PRAGMA user_version").get() as { user_version: number };
  for (let version = user_version; version < MIGRATIONS.length; version++) {
    transaction(db, () => {
      db.exec(MIGRATIONS[version]);
      db.exec(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
