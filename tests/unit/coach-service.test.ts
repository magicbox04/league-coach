import { describe, expect, it } from "vitest";
import { COACHING_PROMPT_VERSION, type CoachClient } from "@/lib/coach/coach";
import { getOrCreateCoaching, isOutdated } from "@/lib/coach/service";
import { openDatabase } from "@/lib/db/database";
import { getCoaching, saveCoaching, saveMatch } from "@/lib/db/repository";
import { computeMatchMetrics } from "@/lib/metrics";
import { sampleCoaching } from "../fixtures/coaching";
import { makeMatch } from "../fixtures/make-match";

function setup() {
  const db = openDatabase(":memory:");
  const { match, timeline } = makeMatch("KR_7000000001");
  saveMatch(db, match, timeline);
  const metrics = computeMatchMetrics(match, timeline, "test-puuid-me");
  let calls = 0;
  const anthropic = {
    beta: {
      messages: {
        create: async () => {
          calls++;
          return {
            model: "claude-sonnet-5-5",
            stop_reason: "end_turn",
            content: [{ type: "text", text: JSON.stringify(sampleCoaching) }],
          };
        },
      },
    },
  } as unknown as CoachClient["anthropic"];
  const client: CoachClient = { anthropic, model: "claude-sonnet-5-5" };
  return { db, metrics, client, calls: () => calls };
}

describe("getOrCreateCoaching", () => {
  it("처음에는 Claude에 요청하고 결과를 DB에 저장한다", async () => {
    const { db, metrics, client, calls } = setup();
    const result = await getOrCreateCoaching(db, client, metrics, { now: () => 1234 });
    expect(result).toEqual({
      coaching: sampleCoaching,
      model: "claude-sonnet-5-5",
      createdAt: 1234,
      promptVersion: COACHING_PROMPT_VERSION,
    });
    expect(calls()).toBe(1);
    expect(getCoaching(db, metrics.matchId)).toEqual(result);
  });

  it("같은 판은 다시 분석하지 않는다", async () => {
    const { db, metrics, client, calls } = setup();
    await getOrCreateCoaching(db, client, metrics);
    await getOrCreateCoaching(db, client, metrics);
    expect(calls()).toBe(1);
  });

  it("예전 프롬프트 버전으로 만든 코칭은 다시 받아 덮어쓴다", async () => {
    const { db, metrics, client, calls } = setup();
    saveCoaching(db, metrics.matchId, {
      coaching: { ...sampleCoaching, summary: "예전 코칭" },
      model: "claude-sonnet-5-5",
      createdAt: 1,
      promptVersion: COACHING_PROMPT_VERSION - 1,
    });
    expect(isOutdated(getCoaching(db, metrics.matchId)!)).toBe(true);
    const result = await getOrCreateCoaching(db, client, metrics, { now: () => 99 });
    expect(calls()).toBe(1);
    expect(result).toMatchObject({ coaching: sampleCoaching, createdAt: 99, promptVersion: COACHING_PROMPT_VERSION });
    expect(isOutdated(getCoaching(db, metrics.matchId)!)).toBe(false);
  });

  it("동시에 두 번 요청해도 Claude는 한 번만 부른다", async () => {
    const { db, metrics, client, calls } = setup();
    const [a, b] = await Promise.all([
      getOrCreateCoaching(db, client, metrics),
      getOrCreateCoaching(db, client, metrics),
    ]);
    expect(a).toEqual(b);
    expect(calls()).toBe(1);
  });

  it("실패하면 저장하지 않고, 다음 요청에서 다시 시도한다", async () => {
    const { db, metrics, client } = setup();
    const failing = { beta: { messages: { create: async () => Promise.reject(new Error("네트워크")) } } };
    const failingClient: CoachClient = { anthropic: failing as unknown as CoachClient["anthropic"], model: "claude-sonnet-5-5" };
    await expect(getOrCreateCoaching(db, failingClient, metrics)).rejects.toThrow("네트워크");
    expect(getCoaching(db, metrics.matchId)).toBeUndefined();
    await expect(getOrCreateCoaching(db, client, metrics)).resolves.toMatchObject({ coaching: sampleCoaching });
  });
});
