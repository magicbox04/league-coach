import type { DatabaseSync } from "node:sqlite";
import { getCoaching, saveCoaching, type StoredCoaching } from "@/lib/db/repository";
import type { MatchMetrics } from "@/lib/metrics";
import type { AggregateStats } from "@/lib/metrics/aggregate";
import { requestCoaching, type CoachClient } from "./coach";
import { buildCoachingInput } from "./input";

/** 같은 경기에 동시에 들어온 요청은 Claude를 한 번만 부르도록 묶는다. */
const pending = new Map<string, Promise<StoredCoaching>>();

/** 저장된 코칭이 있으면 그대로, 없으면 Claude에 요청해 저장한다. */
export function getOrCreateCoaching(
  db: DatabaseSync,
  client: CoachClient,
  metrics: MatchMetrics,
  { average, now = () => Date.now() }: { average?: AggregateStats; now?: () => number } = {},
): Promise<StoredCoaching> {
  const cached = getCoaching(db, metrics.matchId);
  if (cached) return Promise.resolve(cached);

  const inFlight = pending.get(metrics.matchId);
  if (inFlight) return inFlight;

  const request = requestCoaching(client, buildCoachingInput(metrics, average))
    .then(({ coaching, model }) => {
      const createdAt = now();
      saveCoaching(db, metrics.matchId, coaching, model, createdAt);
      return { coaching, model, createdAt };
    })
    .finally(() => pending.delete(metrics.matchId));
  pending.set(metrics.matchId, request);
  return request;
}
