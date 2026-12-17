import type { DatabaseSync } from "node:sqlite";
import { getCoaching, saveCoaching, type StoredCoaching } from "@/lib/db/repository";
import type { MatchMetrics } from "@/lib/metrics";
import type { AggregateStats } from "@/lib/metrics/aggregate";
import { COACHING_PROMPT_VERSION, requestCoaching, type CoachClient } from "./coach";
import { buildCoachingInput } from "./input";

/** 같은 경기에 동시에 들어온 요청은 Claude를 한 번만 부르도록 묶는다. */
const pending = new Map<string, Promise<StoredCoaching>>();

/** 지금 프롬프트보다 예전 버전으로 만든 코칭인지 */
export const isOutdated = (stored: StoredCoaching) => stored.promptVersion < COACHING_PROMPT_VERSION;

/**
 * 저장된 코칭이 있으면 그대로, 없으면 Claude에 요청해 저장한다.
 * 예전 프롬프트 버전으로 만든 코칭이면 새로 받아 덮어쓴다 (사용자가 "다시 분석"을 눌렀을 때만 이 함수가 불린다).
 */
export function getOrCreateCoaching(
  db: DatabaseSync,
  client: CoachClient,
  metrics: MatchMetrics,
  { average, now = () => Date.now() }: { average?: AggregateStats; now?: () => number } = {},
): Promise<StoredCoaching> {
  const cached = getCoaching(db, metrics.matchId);
  if (cached && !isOutdated(cached)) return Promise.resolve(cached);

  const inFlight = pending.get(metrics.matchId);
  if (inFlight) return inFlight;

  const request = requestCoaching(client, buildCoachingInput(metrics, average))
    .then(({ coaching, model }) => {
      const stored = { coaching, model, createdAt: now(), promptVersion: COACHING_PROMPT_VERSION };
      saveCoaching(db, metrics.matchId, stored);
      return stored;
    })
    .finally(() => pending.delete(metrics.matchId));
  pending.set(metrics.matchId, request);
  return request;
}
