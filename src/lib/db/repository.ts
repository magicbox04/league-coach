import type { DatabaseSync } from "node:sqlite";
import type { Coaching } from "@/lib/coach/coach";
import type { WeeklyReport } from "@/lib/coach/weekly-report";
import { toCatalog, type ItemCatalog, type ItemInfo } from "@/lib/riot/items";
import type { MatchDto, RiotAccount, TimelineDto } from "@/lib/riot/types";

const riotIdKey = (gameName: string, tagLine: string) =>
  `${gameName.trim()}#${tagLine.trim()}`.toLowerCase();

export function findAccount(db: DatabaseSync, gameName: string, tagLine: string): RiotAccount | undefined {
  const row = db
    .prepare("SELECT puuid, game_name, tag_line FROM accounts WHERE riot_id = ?")
    .get(riotIdKey(gameName, tagLine)) as { puuid: string; game_name: string; tag_line: string } | undefined;
  return row && { puuid: row.puuid, gameName: row.game_name, tagLine: row.tag_line };
}

/** lookup: 찾을 때 쓴 Riot ID. Riot이 돌려준 표기와 달라도 같은 키로 다시 찾을 수 있게 한다. */
export function saveAccount(
  db: DatabaseSync,
  account: RiotAccount,
  lookup: { gameName: string; tagLine: string } = account,
): void {
  db.prepare(
    `INSERT INTO accounts (riot_id, puuid, game_name, tag_line) VALUES (?, ?, ?, ?)
     ON CONFLICT (riot_id) DO UPDATE SET puuid = excluded.puuid,
       game_name = excluded.game_name, tag_line = excluded.tag_line`,
  ).run(riotIdKey(lookup.gameName, lookup.tagLine), account.puuid, account.gameName, account.tagLine);
}

export function hasMatch(db: DatabaseSync, matchId: string): boolean {
  return db.prepare("SELECT 1 FROM matches WHERE match_id = ?").get(matchId) !== undefined;
}

export function saveMatch(db: DatabaseSync, match: MatchDto, timeline: TimelineDto, now = Date.now()): void {
  const { matchId } = match.metadata;
  if (timeline.metadata.matchId !== matchId) {
    throw new Error(`경기와 타임라인의 matchId가 다릅니다: ${matchId} / ${timeline.metadata.matchId}`);
  }
  db.prepare(
    `INSERT OR REPLACE INTO matches
       (match_id, game_creation, game_duration, queue_id, match_json, timeline_json, fetched_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    matchId,
    match.info.gameCreation,
    match.info.gameDuration,
    match.info.queueId,
    JSON.stringify(match),
    JSON.stringify(timeline),
    now,
  );
}

export interface StoredMatch {
  match: MatchDto;
  timeline: TimelineDto;
}

export function getMatch(db: DatabaseSync, matchId: string): StoredMatch | undefined {
  const row = db
    .prepare("SELECT match_json, timeline_json FROM matches WHERE match_id = ?")
    .get(matchId) as { match_json: string; timeline_json: string } | undefined;
  return row && { match: JSON.parse(row.match_json), timeline: JSON.parse(row.timeline_json) };
}

/** 최근 경기부터 matchId 목록. */
export function listMatchIds(db: DatabaseSync, limit = 20): string[] {
  const rows = db
    .prepare("SELECT match_id FROM matches ORDER BY game_creation DESC LIMIT ?")
    .all(limit) as { match_id: string }[];
  return rows.map((r) => r.match_id);
}

export interface StoredCoaching {
  coaching: Coaching;
  model: string;
  createdAt: number;
  /** 만들 때 쓴 프롬프트 버전 (COACHING_PROMPT_VERSION) */
  promptVersion: number;
}

export function getCoaching(db: DatabaseSync, matchId: string): StoredCoaching | undefined {
  const row = db
    .prepare("SELECT model, coaching_json, created_at, prompt_version FROM coachings WHERE match_id = ?")
    .get(matchId) as
    | { model: string; coaching_json: string; created_at: number; prompt_version: number }
    | undefined;
  return (
    row && {
      coaching: JSON.parse(row.coaching_json),
      model: row.model,
      createdAt: row.created_at,
      promptVersion: row.prompt_version,
    }
  );
}

export function saveCoaching(db: DatabaseSync, matchId: string, stored: StoredCoaching): void {
  db.prepare(
    "INSERT OR REPLACE INTO coachings (match_id, model, coaching_json, created_at, prompt_version) VALUES (?, ?, ?, ?, ?)",
  ).run(matchId, stored.model, JSON.stringify(stored.coaching), stored.createdAt, stored.promptVersion);
}

export interface StoredWeeklyReport {
  report: WeeklyReport;
  model: string;
  createdAt: number;
  matchIds: string[];
  /** 만들 때 쓴 프롬프트 버전 (WEEKLY_PROMPT_VERSION) */
  promptVersion: number;
}

export function getWeeklyReport(db: DatabaseSync, weekStart: number): StoredWeeklyReport | undefined {
  const row = db
    .prepare("SELECT match_ids, model, report_json, created_at, prompt_version FROM weekly_reports WHERE week_start = ?")
    .get(weekStart) as
    | { match_ids: string; model: string; report_json: string; created_at: number; prompt_version: number }
    | undefined;
  return (
    row && {
      report: JSON.parse(row.report_json),
      model: row.model,
      createdAt: row.created_at,
      matchIds: JSON.parse(row.match_ids),
      promptVersion: row.prompt_version,
    }
  );
}

export function saveWeeklyReport(db: DatabaseSync, weekStart: number, stored: StoredWeeklyReport): void {
  db.prepare(
    `INSERT OR REPLACE INTO weekly_reports (week_start, match_ids, model, report_json, created_at, prompt_version)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    weekStart,
    JSON.stringify(stored.matchIds),
    stored.model,
    JSON.stringify(stored.report),
    stored.createdAt,
    stored.promptVersion,
  );
}

export function getItemCatalog(db: DatabaseSync, patch: string): ItemCatalog | undefined {
  const row = db.prepare("SELECT items_json FROM item_catalogs WHERE patch = ?").get(patch) as
    | { items_json: string }
    | undefined;
  return row && toCatalog(JSON.parse(row.items_json));
}

export function saveItemCatalog(
  db: DatabaseSync,
  patch: string,
  items: Record<string, ItemInfo>,
  now = Date.now(),
): void {
  db.prepare("INSERT OR REPLACE INTO item_catalogs (patch, items_json, fetched_at) VALUES (?, ?, ?)").run(
    patch,
    JSON.stringify(items),
    now,
  );
}
