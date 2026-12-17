import { describe, expect, it } from "vitest";
import { findParticipant } from "@/lib/metrics/basic";
import { botLaneAnalysis } from "@/lib/metrics/bot-lane";
import type { TimelineDto, TimelineEvent } from "@/lib/riot/types";
import { parseItemCatalog, toCatalog } from "@/lib/riot/items";
import ddragonItems from "../fixtures/ddragon/item.json";
import { makeMatch } from "../fixtures/make-match";

const catalog = toCatalog(parseItemCatalog(ddragonItems));

// 우리 바텀: 원딜 4 Jinx, 서폿 5 Lulu / 상대: 원딜 9 Caitlyn, 서폿 10 Thresh, 정글 7 LeeSin
const { match, timeline } = makeMatch("KR_7000000001");
const me = findParticipant(match, "test-puuid-me");

function withEvents(events: Partial<TimelineEvent>[], tl: TimelineDto = structuredClone(timeline)) {
  for (const e of events) {
    const frame = tl.info.frames.find((f) => f.timestamp >= e.timestamp!)!;
    frame.events.push({ type: "CHAMPION_KILL", ...e } as TimelineEvent);
  }
  return tl;
}

const kill = (sec: number, victimId: number, killerId: number, assistingParticipantIds: number[] = []) => ({
  timestamp: sec * 1000,
  victimId,
  killerId,
  assistingParticipantIds,
});

/** 상대 원딜 CS를 from분부터 분마다 perMin씩 더 먹게 한다 */
function enemyAdcFarms(tl: TimelineDto, from: number, to: number, perMin: number) {
  tl.info.frames.forEach((f, m) => {
    f.participantFrames["9"].minionsKilled += perMin * Math.max(0, Math.min(m, to) - from + 1);
  });
  return tl;
}

const LV1 = { adc: 1, support: 1, enemyAdc: 1, enemySupport: 1 };
const NO_ITEMS = { adc: [], support: [], enemyAdc: [], enemySupport: [] };

describe("botLaneAnalysis", () => {
  it("라인전 바텀 데스가 없으면 빈 기록", () => {
    const { ally, enemy, untilMin } = botLaneAnalysis(match, timeline, me)!;
    expect(untilMin).toBe(15);
    expect([ally.adc, ally.support, enemy.adc, enemy.support]).toEqual(["Jinx", "Lulu", "Caitlyn", "Thresh"]);
    expect(ally).toMatchObject({ deaths: [], adcCsDiff: 0 });
    // 픽스처: 1분 프레임까지는 본진, 2분 프레임부터 바텀 듀오가 함께 봇 라인. 구간 양 끝이 다 라인이어야 하므로 3분부터
    expect(ally.csSplit).toEqual({
      together: { minutes: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], csDiff: 0 },
      supportAway: { minutes: [], csDiff: 0 },
      adcAway: { minutes: [1, 2], csDiff: 0 },
    });
  });

  it("30초 안에 이어진 데스는 한 싸움: 서폿이 먼저 죽었다고 기록한다", () => {
    const tl = withEvents([kill(300, 5, 10, [9]), kill(315, 4, 9, [10])]);
    expect(botLaneAnalysis(match, tl, me)!.ally.deaths).toEqual([
      { timestamp: 300_000, victim: "SUPPORT", firstDown: "SUPPORT", killer: "Thresh", levels: LV1, coreItems: NO_ITEMS },
      { timestamp: 315_000, victim: "ADC", firstDown: "SUPPORT", killer: "Caitlyn", levels: LV1, coreItems: NO_ITEMS },
    ]);
  });

  it("30초가 지나 죽은 건 다른 싸움으로 본다", () => {
    const tl = withEvents([kill(360, 4, 9), kill(400, 5, 10)]);
    expect(botLaneAnalysis(match, tl, me)!.ally.deaths.map((d) => d.firstDown)).toEqual(["ADC", "SUPPORT"]);
  });

  it("정글이 끼어 있으면 갱", () => {
    const tl = withEvents([kill(420, 4, 7, [9])]);
    expect(botLaneAnalysis(match, tl, me)!.ally.deaths[0].firstDown).toBe("GANK");
  });

  it("죽은 시점의 양 팀 바텀 레벨 (상대만 6레벨인 싸움)", () => {
    const tl = withEvents([kill(400, 5, 10, [9])]);
    const up = (sec: number, participantId: number, level: number) =>
      tl.info.frames[7].events.push({ type: "LEVEL_UP", timestamp: sec * 1000, participantId, level });
    up(380, 4, 5);
    up(390, 5, 4);
    up(395, 9, 6);
    up(396, 10, 6);
    up(405, 4, 6); // 죽은 뒤에 오른 레벨은 세지 않는다
    expect(botLaneAnalysis(match, tl, me)!.ally.deaths[0].levels).toEqual({
      adc: 5,
      support: 4,
      enemyAdc: 6,
      enemySupport: 6,
    });
  });

  it("죽은 시점에 양 팀 바텀이 완성해 둔 코어 아이템 (상대 원딜 1코어 직후)", () => {
    const tl = withEvents([kill(600, 5, 10, [9])]);
    tl.info.frames[10].events.push(
      { type: "ITEM_PURCHASED", timestamp: 580_000, participantId: 9, itemId: 6672 },
      { type: "ITEM_PURCHASED", timestamp: 590_000, participantId: 9, itemId: 1055 },
      { type: "ITEM_PURCHASED", timestamp: 610_000, participantId: 4, itemId: 6672 },
    );
    const death = botLaneAnalysis(match, tl, me, catalog)!.ally.deaths[0];
    expect(death.coreItems).toEqual({ adc: [], support: [], enemyAdc: ["크라켄 학살자"], enemySupport: [] });
  });

  it("원딜 CS 차이를 서폿과 함께 / 서폿 없음 / 원딜 없음으로 나눈다", () => {
    // 6:40 서폿 사망, 9분에 서폿이 미드로 로밍, 14분에 원딜 귀환
    // 상대 원딜은 9~10분에 10개씩, 12분에 5개 더 먹는다
    const tl = enemyAdcFarms(enemyAdcFarms(withEvents([kill(400, 5, 10, [9])]), 9, 10, 10), 12, 12, 5);
    tl.info.frames[9].participantFrames["5"].position = { x: 7000, y: 7000 };
    tl.info.frames[14].participantFrames["4"].position = { x: 554, y: 581 };
    const { ally } = botLaneAnalysis(match, tl, me)!;
    expect(ally.adcCsDiff).toBe(-25);
    expect(ally.csSplit).toEqual({
      together: { minutes: [3, 4, 5, 6, 8, 11, 12, 13], csDiff: -5 },
      // 7분: 그 구간에 서폿이 죽음, 9·10분: 양 끝 중 한쪽에서 서폿이 미드에 있었음
      supportAway: { minutes: [7, 9, 10], csDiff: -20 },
      adcAway: { minutes: [1, 2, 14, 15], csDiff: 0 },
    });
  });

  it("15분 뒤 데스는 보지 않고, 서폿 와드는 15분까지 센다", () => {
    const tl = withEvents([kill(1000, 4, 9)]);
    tl.info.frames[3].events.push(
      { type: "WARD_PLACED", timestamp: 170_000, creatorId: 5, wardType: "YELLOW_TRINKET" },
      { type: "WARD_PLACED", timestamp: 171_000, creatorId: 5, wardType: "UNDEFINED" },
      { type: "WARD_KILL", timestamp: 172_000, killerId: 5, wardType: "CONTROL_WARD" },
    );
    tl.info.frames[20].events.push({ type: "WARD_PLACED", timestamp: 1_150_000, creatorId: 5, wardType: "YELLOW_TRINKET" });
    const { ally } = botLaneAnalysis(match, tl, me)!;
    expect(ally.deaths).toEqual([]);
    expect([ally.supportWardsPlaced, ally.supportWardsKilled]).toEqual([1, 1]);
  });

  it("상대 바텀 데스는 상대 쪽 기록에 들어간다", () => {
    const tl = withEvents([kill(500, 10, 4, [5]), kill(510, 9, 5, [4])]);
    const { enemy, ally } = botLaneAnalysis(match, tl, me)!;
    expect(enemy.deaths.map((d) => [d.victim, d.firstDown])).toEqual([
      ["SUPPORT", "SUPPORT"],
      ["ADC", "SUPPORT"],
    ]);
    expect(ally.deaths).toEqual([]);
  });

  it("바텀 포지션이 없는 모드면 null", () => {
    const aram = structuredClone(match);
    for (const p of aram.info.participants) p.teamPosition = "";
    expect(botLaneAnalysis(aram, timeline, me)).toBeNull();
  });
});
