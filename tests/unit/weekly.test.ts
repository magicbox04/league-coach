import { describe, expect, it } from "vitest";
import { computeMatchMetrics, type MatchMetrics } from "@/lib/metrics";
import { buildWeeklySummary, listWeekKeys, parseWeekKey, weekKey, weekStartOf } from "@/lib/weekly";
import { makeMatch } from "../fixtures/make-match";

const kst = (iso: string) => Date.parse(`${iso}+09:00`);
const MONDAY = kst("2025-12-01T00:00:00");

describe("주 계산 (한국 시간, 월요일 시작)", () => {
  it.each([
    ["2025-12-06T14:46:00", MONDAY], // 토요일
    ["2025-12-01T00:00:00", MONDAY], // 월요일 0시 정각
    ["2025-12-07T23:59:59", MONDAY], // 일요일 밤
    ["2025-11-30T23:59:59", kst("2025-11-24T00:00:00")], // 전 주 일요일 밤
    ["2025-12-08T00:00:00", kst("2025-12-08T00:00:00")], // 다음 주 월요일
  ])("%s → 그 주 월요일", (time, start) => {
    expect(weekStartOf(kst(time))).toBe(start);
  });

  it("주 키는 한국 시간 월요일 날짜", () => {
    expect(weekKey(MONDAY)).toBe("2025-12-01");
    expect(parseWeekKey("2025-12-01")).toBe(MONDAY);
  });

  it("월요일이 아니거나 형식이 틀린 키는 받지 않는다", () => {
    expect(parseWeekKey("2025-12-02")).toBeUndefined();
    expect(parseWeekKey("2025-13-01")).toBeUndefined();
    expect(parseWeekKey("../etc")).toBeUndefined();
  });
});

describe("buildWeeklySummary", () => {
  const metricsAt = (id: string, time: string, patch: Partial<MatchMetrics> = {}): MatchMetrics => {
    const { match, timeline } = makeMatch(id, kst(time));
    return { ...computeMatchMetrics(match, timeline, "test-puuid-me"), ...patch };
  };
  const all = [
    metricsAt("KR_1", "2025-12-06T14:46:00"),
    metricsAt("KR_2", "2025-12-03T20:00:00", { win: false, champion: "Orianna" }),
    metricsAt("KR_0", "2025-11-29T20:00:00", { win: false }),
    metricsAt("KR_9", "2025-12-09T20:00:00"),
  ];

  it("그 주 경기만 최신순으로 묶고 전 주와 비교한다", () => {
    const week = buildWeeklySummary(all, MONDAY);
    expect(week.weekKey).toBe("2025-12-01");
    expect(week.matches.map((m) => m.matchId)).toEqual(["KR_1", "KR_2"]);
    expect(week.stats).toMatchObject({ games: 2, wins: 1 });
    expect(week.previousWeek).toMatchObject({ games: 1, wins: 0 });
    expect(week.champions.map((c) => c.key)).toEqual(["Ahri", "Orianna"]);
  });

  it("데스 구역을 많은 순으로 센다", () => {
    // 픽스처 한 판에 미드 라인 1, 강 1 → 두 판이면 각 2
    expect(buildWeeklySummary(all, MONDAY).deathZones).toEqual([
      { zone: "강", count: 2 },
      { zone: "미드 라인", count: 2 },
    ]);
  });

  it("경기가 있는 주를 최근 주부터 나열한다", () => {
    expect(listWeekKeys(all)).toEqual(["2025-12-08", "2025-12-01", "2025-11-24"]);
  });
});
