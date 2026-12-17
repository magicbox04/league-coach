import { describe, expect, it } from "vitest";
import { buildWeeklyInput, getOrCreateWeeklyReport, isStale, WEEKLY_SYSTEM_PROMPT } from "@/lib/coach/weekly-report";
import { openDatabase } from "@/lib/db/database";
import { getWeeklyReport, saveCoaching, saveMatch } from "@/lib/db/repository";
import { computeMatchMetrics } from "@/lib/metrics";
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
    saveCoaching(db, "KR_1", { coaching: sampleCoaching, model: "claude-sonnet-5-5", createdAt: 1, promptVersion: 2 });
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
    expect(JSON.stringify(input)).not.toContain("puuid");
  });
});

describe("getOrCreateWeeklyReport", () => {
  it("리포트를 받아 그 주 경기 목록과 함께 저장한다", async () => {
    const { db, week } = setup(["KR_1", "KR_2"]);
    const { client, requests } = fakeAnthropic({ text: JSON.stringify(sampleWeeklyReport) });
    const result = await getOrCreateWeeklyReport(db, client, week, () => 99);

    expect(result).toEqual({
      report: sampleWeeklyReport,
      model: "claude-sonnet-5-5",
      createdAt: 99,
      matchIds: ["KR_2", "KR_1"],
    });
    expect(getWeeklyReport(db, MONDAY)).toEqual(result);
    expect(requests[0].body.system).toBe(WEEKLY_SYSTEM_PROMPT);
  });

  it("경기가 그대로면 다시 부르지 않는다", async () => {
    const { db, week } = setup(["KR_1"]);
    const { client, requests } = fakeAnthropic({ text: JSON.stringify(sampleWeeklyReport) });
    await getOrCreateWeeklyReport(db, client, week);
    await getOrCreateWeeklyReport(db, client, week);
    expect(requests).toHaveLength(1);
  });

  it("경기가 더 들어오면 낡은 리포트로 보고 새로 만든다", async () => {
    const before = setup(["KR_1"]);
    const { client, requests } = fakeAnthropic({ text: JSON.stringify(sampleWeeklyReport) });
    const stored = await getOrCreateWeeklyReport(before.db, client, before.week);

    const after = setup(["KR_1", "KR_2"]);
    expect(isStale(stored, before.week)).toBe(false);
    expect(isStale(stored, after.week)).toBe(true);

    await getOrCreateWeeklyReport(before.db, client, after.week);
    expect(requests).toHaveLength(2);
  });

  it("경기가 없는 주는 요청하지 않는다", async () => {
    const { db } = setup([]);
    const { client, requests } = fakeAnthropic({ text: "{}" });
    await expect(getOrCreateWeeklyReport(db, client, buildWeeklySummary([], MONDAY))).rejects.toThrow("경기가 없습니다");
    expect(requests).toHaveLength(0);
  });
});
