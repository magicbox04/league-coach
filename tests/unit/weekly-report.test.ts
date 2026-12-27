import { describe, expect, it } from "vitest";
import { COACHING_PROMPT_VERSION } from "@/lib/coach/coach";
import {
  buildWeeklyInput,
  getOrCreateWeeklyReport,
  isStale,
  WEEKLY_PROMPT_VERSION,
  WEEKLY_SYSTEM_PROMPT,
} from "@/lib/coach/weekly-report";
import { openDatabase } from "@/lib/db/database";
import { getWeeklyReport, saveCoaching, saveMatch, saveWeeklyReport } from "@/lib/db/repository";
import { computeMatchMetrics } from "@/lib/metrics";
import type { CsWindow } from "@/lib/metrics/bot-lane";
import { buildWeeklySummary, parseWeekKey } from "@/lib/weekly";
import { sampleCoaching, sampleWeeklyReport } from "../fixtures/coaching";
import { fakeAnthropic } from "../fixtures/fake-anthropic";
import { makeMatch } from "../fixtures/make-match";

const MONDAY = parseWeekKey("2025-12-01")!;

function setup(ids: string[]) {
  const db = openDatabase(":memory:");
  const metrics = ids.map((id, i) => {
    const { match, timeline } = makeMatch(id, MONDAY + (i + 1) * 3_600_000);
    saveMatch(db, match, timeline);
    return computeMatchMetrics(match, timeline, "test-puuid-me");
  });
  return { db, week: buildWeeklySummary(metrics, MONDAY) };
}

describe("buildWeeklyInput", () => {
  it("주 평균과 판별 한 줄 요약, 그 판의 코칭 제안을 담는다", () => {
    const { db, week } = setup(["KR_1", "KR_2"]);
    const coaching = { coaching: sampleCoaching, model: "claude-sonnet-5-5", createdAt: 1 };
    saveCoaching(db, "KR_1", { ...coaching, promptVersion: COACHING_PROMPT_VERSION });
    saveCoaching(db, "KR_2", { ...coaching, promptVersion: COACHING_PROMPT_VERSION - 1 }); // 예전 기준이라 빠진다
    const input = buildWeeklyInput(db, week);

    expect(input).toMatchObject({
      week: "2025-12-01",
      record: "2승 0패",
      thisWeek: { games: 2, kda: 5.5 },
      previousWeek: null,
      champions: [{ champion: "Ahri", games: 2, wins: 2 }],
      deathZones: [
        { zone: "강", count: 2 },
        { zone: "미드 라인", count: 2 },
      ],
    });
    expect(input.games.map((g) => g.coachingFocus)).toEqual([null, "상대 정글 위치 확인"]);
    // 픽스처 한 판: 8:30 Syndra, 21:00 Caitlyn. 둘 다 나보다 골드가 적고 우리 진영
    expect(input.deaths).toMatchObject({
      total: { deaths: 4, games: 2 },
      before10Min: { deaths: 2, games: 2 },
      similarKiller: { deaths: 4, games: 2 },
      similarKillerOnEnemySide: { deaths: 0, games: 0 },
      farAheadKiller: { deaths: 0, games: 0 },
    });
    expect(input.deaths.byPhase.map((b) => b.count)).toEqual([2, 2, 0]);
    expect(input.botLaneCs).toBeNull(); // 미드 판
    expect(JSON.stringify(input)).not.toContain("puuid");
  });

  it("바텀으로 간 판만 라인전 CS 차이를 구간별로 더한다", () => {
    const { db, week } = setup(["KR_1", "KR_2", "KR_3"]);
    const cs = (minutes: number[], csDiff: number): CsWindow => ({ minutes, csDiff });
    week.matches.forEach((m, i) => {
      m.position = i === 0 ? "MIDDLE" : "BOTTOM";
      m.botLane!.ally.csSplit = { together: cs([3, 4, 5], -4), supportAway: cs([6, 7], -13), adcAway: cs([1], 0) };
    });
    expect(buildWeeklyInput(db, week).botLaneCs).toEqual({
      games: 2,
      together: { minutes: 6, csDiff: -8 },
      supportAway: { minutes: 4, csDiff: -26 },
      adcAway: { minutes: 2, csDiff: 0 },
    });
  });
});

describe("getOrCreateWeeklyReport", () => {
  it("리포트를 받아 그 주 경기 목록과 함께 저장한다", async () => {
    const { db, week } = setup(["KR_1", "KR_2", "KR_3"]);
    const { client, requests } = fakeAnthropic({ text: JSON.stringify(sampleWeeklyReport) });
    const result = await getOrCreateWeeklyReport(db, client, week, () => 99);

    expect(result).toEqual({
      report: sampleWeeklyReport,
      model: "claude-sonnet-5-5",
      createdAt: 99,
      matchIds: ["KR_3", "KR_2", "KR_1"],
      promptVersion: WEEKLY_PROMPT_VERSION,
    });
    expect(getWeeklyReport(db, MONDAY)).toEqual(result);
    expect(requests[0].body.system).toBe(WEEKLY_SYSTEM_PROMPT);
  });

  it("경기가 그대로면 다시 부르지 않는다", async () => {
    const { db, week } = setup(["KR_1", "KR_2", "KR_3"]);
    const { client, requests } = fakeAnthropic({ text: JSON.stringify(sampleWeeklyReport) });
    await getOrCreateWeeklyReport(db, client, week);
    await getOrCreateWeeklyReport(db, client, week);
    expect(requests).toHaveLength(1);
  });

  it("경기가 더 들어오면 낡은 리포트로 보고 새로 만든다", async () => {
    const before = setup(["KR_1", "KR_2", "KR_3"]);
    const { client, requests } = fakeAnthropic({ text: JSON.stringify(sampleWeeklyReport) });
    const stored = await getOrCreateWeeklyReport(before.db, client, before.week);

    const after = setup(["KR_1", "KR_2", "KR_3", "KR_4"]);
    expect(isStale(stored, before.week)).toBe(false);
    expect(isStale(stored, after.week)).toBe(true);

    await getOrCreateWeeklyReport(before.db, client, after.week);
    expect(requests).toHaveLength(2);
  });

  it("예전 프롬프트로 만든 리포트는 새로 만들어 덮어쓴다", async () => {
    const { db, week } = setup(["KR_1", "KR_2", "KR_3"]);
    const { client, requests } = fakeAnthropic({ text: JSON.stringify(sampleWeeklyReport) });
    const stored = await getOrCreateWeeklyReport(db, client, week);
    saveWeeklyReport(db, MONDAY, { ...stored, promptVersion: WEEKLY_PROMPT_VERSION - 1 });

    await getOrCreateWeeklyReport(db, client, week);
    expect(requests).toHaveLength(2);
    expect(getWeeklyReport(db, MONDAY)?.promptVersion).toBe(WEEKLY_PROMPT_VERSION);
  });

  it("3판보다 적은 주는 요청하지 않는다", async () => {
    const { db, week } = setup(["KR_1", "KR_2"]);
    const { client, requests } = fakeAnthropic({ text: "{}" });
    await expect(getOrCreateWeeklyReport(db, client, week)).rejects.toThrow("3판부터");
    expect(requests).toHaveLength(0);
  });
});
