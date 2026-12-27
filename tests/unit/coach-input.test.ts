import { describe, expect, it } from "vitest";
import { buildCoachingInput } from "@/lib/coach/input";
import { computeMatchMetrics } from "@/lib/metrics";
import { aggregate } from "@/lib/metrics/aggregate";
import { parseItemCatalog, toCatalog } from "@/lib/riot/items";
import ddragonItems from "../fixtures/ddragon/item.json";
import { makeMatch } from "../fixtures/make-match";

const catalog = toCatalog(parseItemCatalog(ddragonItems));

describe("buildCoachingInput", () => {
  const { match, timeline } = makeMatch("KR_7000000001");
  const input = buildCoachingInput(computeMatchMetrics(match, timeline, "test-puuid-me"));

  it("요약 지표만 담는다", () => {
    expect(input).toMatchObject({
      champion: "Ahri",
      position: "미드",
      laneOpponent: "Syndra",
      result: "승리",
      queue: "솔로 랭크",
      durationMin: 25,
      kda: { kills: 5, deaths: 2, assists: 6, ratio: 5.5 },
      csPerMin: 8.4,
      visionPerMin: 1,
      laneDiffAt10: { cs: 10, gold: 500, xp: 300 },
      laneDiffAt15: { cs: 15, gold: 750, xp: 450 },
    });
  });

  it("골드 리드는 5분 단위와 마지막 시점만", () => {
    expect(input.goldLead.map((p) => p.minute)).toEqual([5, 10, 15, 20, 25]);
    expect(input.goldLead[1]).toEqual({ minute: 10, team: 500, lane: 500 });
  });

  it("데스는 시각·가해자·구역·데스 뒤 잃은 것과 그때 상황으로", () => {
    expect(input.deaths).toEqual([
      {
        time: "8:30",
        killer: "Syndra",
        assists: ["LeeSin"],
        zone: "미드 라인",
        lostAfter: [],
        side: "우리 진영",
        alliesDown: [],
        killerLead: { gold: -400, level: 0 },
      },
      {
        time: "21:00",
        killer: "Caitlyn",
        assists: [],
        zone: "강",
        lostAfter: [],
        side: "우리 진영",
        alliesDown: [],
        killerLead: { gold: -2000, level: 0 },
      },
    ]);
  });

  it("양 팀 조합 기록을 반올림해 넣는다", () => {
    // 픽스처 우리 팀 딜: 물리 25500 · 마법 28500 · 고정 6000
    expect(input.teamComps.ally).toEqual({
      champions: ["Garen", "Vi", "Ahri", "Jinx", "Lulu"],
      damageMix: { physical: 0.42, magic: 0.47, true: 0.1 }, // 0.425·0.475는 부동소수점이라 내림
      ccSeconds: 80,
      damageAbsorbed: 137000,
    });
    expect(input.teamComps.enemy.champions).toEqual(["Darius", "LeeSin", "Syndra", "Caitlyn", "Thresh"]);
    expect(input.objectives).toEqual([]);
  });

  it("회복 기록은 아이템 정보가 있을 때만 넣는다", () => {
    expect(input.healing).toBeNull();
    const withItems = buildCoachingInput(computeMatchMetrics(match, timeline, "test-puuid-me", catalog));
    expect(withItems.healing?.enemy.healing[0]).toMatchObject({ champion: "Darius", heal: 12_000 });
    expect(withItems.healing?.ally.antiHeal).toEqual([]);
  });

  it("원본 타임라인 프레임이나 puuid는 들어가지 않는다", () => {
    const text = JSON.stringify(input);
    expect(text).not.toContain("puuid");
    expect(text).not.toContain("participantFrames");
    expect(text.length).toBeLessThan(5000);
  });

  it("포지션별 양 팀 비교를 반올림해 넣는다", () => {
    expect(input.teamComparison.map((r) => [r.position, r.isMe])).toEqual([
      ["탑", false],
      ["정글", false],
      ["미드", true],
      ["원딜", false],
      ["서폿", false],
    ]);
    expect(input.teamComparison[2]).toEqual({
      position: "미드",
      isMe: true,
      ally: {
        champion: "Ahri",
        kda: "5/2/6",
        cs: 210,
        gold: 10500,
        damageShare: 0.33,
        killParticipation: 0.85,
        visionScore: 25,
        wardsPlaced: 8,
        wardsKilled: 2,
        controlWards: 1,
        coreItems: [], // 아이템 정보 없이 계산
        lateMinionShare: 0.25,
      },
      enemy: expect.objectContaining({ champion: "Syndra", kda: "2/4/3", damageShare: 0.27, killParticipation: 0.5 }),
      diffAt10: { cs: 10, gold: 500, xp: 300 },
      diffAt15: { cs: 15, gold: 750, xp: 450 },
      finalGoldDiff: 1250,
      finalGoldRatio: 1.14, // 10500 / 9250
    });
  });

  it("바텀 2:2 골드 차이는 원딜과 서폿의 합", () => {
    const tl = structuredClone(timeline);
    for (const frame of tl.info.frames) {
      frame.participantFrames["9"].totalGold += 700; // 상대 원딜
      frame.participantFrames["5"].totalGold += 200; // 우리 서폿
    }
    const bot = buildCoachingInput(computeMatchMetrics(match, tl, "test-puuid-me")).botLaneGoldDiff;
    expect(bot).toEqual({ at10: -500, at15: -500, final: 0 });
  });

  it("바텀 라인전은 데스 시각·순서·레벨 같은 사실만 넣는다", () => {
    const tl = structuredClone(timeline);
    tl.info.frames[6].events.push(
      { type: "CHAMPION_KILL", timestamp: 300_000, victimId: 5, killerId: 10, assistingParticipantIds: [9] },
      { type: "CHAMPION_KILL", timestamp: 315_000, victimId: 4, killerId: 9, assistingParticipantIds: [10] },
    );
    const bot = buildCoachingInput(computeMatchMetrics(match, tl, "test-puuid-me")).botLane;
    expect(bot?.untilMin).toBe(15);
    expect(bot?.ally).toMatchObject({
      adc: "Jinx",
      support: "Lulu",
      deaths: [
        { time: "5:00", victim: "SUPPORT", firstDown: "SUPPORT", killer: "Thresh", levels: expect.any(Object) },
        { time: "5:15", victim: "ADC", firstDown: "SUPPORT", killer: "Caitlyn", levels: expect.any(Object) },
      ],
    });
    // 5:00 서폿 사망 → 4~5분 구간은 서폿 없음
    expect(bot?.ally.csSplit).toEqual({
      together: { minutes: 12, csDiff: 0 },
      supportAway: { minutes: 1, csDiff: 0, at: ["4~5분"] },
      adcAway: { minutes: 2, csDiff: 0 },
    });
    // 코드는 책임을 정하지 않는다: 결론은 AI가 조합·레벨·상성까지 보고 낸다
    expect(bot?.ally).not.toHaveProperty("blame");
    expect(bot?.ally).not.toHaveProperty("fault");
  });

  it("포지션이 없는 모드면 비교가 비고 바텀 차이는 null", () => {
    const aram = structuredClone(match);
    for (const p of aram.info.participants) p.teamPosition = "";
    const noRoles = buildCoachingInput(computeMatchMetrics(aram, timeline, "test-puuid-me"));
    expect(noRoles.teamComparison).toEqual([]);
    expect(noRoles.botLaneGoldDiff).toBeNull();
    expect(noRoles.botLane).toBeNull();
  });

  it("평균이 없으면 myRecentAverage는 null", () => {
    expect(input.myRecentAverage).toBeNull();
  });

  it("최근 평균을 반올림해 넣는다", () => {
    const metrics = computeMatchMetrics(match, timeline, "test-puuid-me");
    const withAverage = buildCoachingInput(metrics, aggregate([metrics, { ...metrics, win: false, deaths: 5 }]));
    expect(withAverage.myRecentAverage).toEqual({
      games: 2,
      winRate: 0.5,
      kda: 3.14, // (10+12)/7
      deaths: 3.5,
      csPerMin: 8.4,
      visionPerMin: 1,
      csDiffAt10: 10,
      goldDiffAt10: 500,
    });
  });
});
