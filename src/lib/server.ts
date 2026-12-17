import type { DatabaseSync } from "node:sqlite";
import Anthropic from "@anthropic-ai/sdk";
import { DEFAULT_COACH_MODEL, type CoachClient } from "./coach/coach";
import { coachModel, databasePath, loadAnthropicKey, type RiotConfig } from "./config";
import { openDatabase } from "./db/database";
import { RiotClient } from "./riot/client";

/** 서버 쪽 싱글턴. 개발 서버가 모듈을 다시 불러도 DB 연결과 레이트 리미터를 하나로 유지한다. */
const shared = globalThis as typeof globalThis & {
  lolCoachDb?: DatabaseSync;
  lolCoachRiot?: RiotClient;
  lolCoachAnthropic?: Anthropic;
};

export function getDb(): DatabaseSync {
  shared.lolCoachDb ??= openDatabase(databasePath());
  return shared.lolCoachDb;
}

export function getRiotClient(config: RiotConfig): RiotClient {
  shared.lolCoachRiot ??= new RiotClient({ apiKey: config.apiKey, platform: config.platform });
  return shared.lolCoachRiot;
}

/** .env의 ANTHROPIC_API_KEY와 COACH_MODEL(기본 Sonnet 5.5)로 코칭 클라이언트를 만든다. */
export function getCoachClient(): CoachClient {
  shared.lolCoachAnthropic ??= new Anthropic({ apiKey: loadAnthropicKey() });
  return { anthropic: shared.lolCoachAnthropic, model: coachModel(DEFAULT_COACH_MODEL) };
}
