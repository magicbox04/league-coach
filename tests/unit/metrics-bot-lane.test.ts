import { describe, expect, it } from "vitest";
import { findParticipant } from "@/lib/metrics/basic";
import { botLaneAnalysis } from "@/lib/metrics/bot-lane";
import type { TimelineDto, TimelineEvent } from "@/lib/riot/types";
import { makeMatch } from "../fixtures/make-match";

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

describe("botLaneAnalysis", () => {
  it("데스도 CS 차이도 없으면 책임 없음", () => {
    const { ally, enemy, untilMin } = botLaneAnalysis(match, timeline, me)!;
    expect(untilMin).toBe(15);
    expect([ally.adc, ally.support, enemy.adc, enemy.support]).toEqual(["Jinx", "Lulu", "Caitlyn", "Thresh"]);
    expect(ally).toMatchObject({ deaths: [], adcCsDiff: 0, fault: { adc: 0, support: 0 }, blame: "EVEN" });
  });

  it("서폿이 먼저 죽고 30초 안에 원딜이 죽으면 둘 다 서폿 몫", () => {
    const tl = withEvents([kill(300, 5, 10, [9]), kill(315, 4, 9, [10])]);
    const { ally } = botLaneAnalysis(match, tl, me)!;
    expect(ally.deaths).toEqual([
      { timestamp: 300_000, victim: "SUPPORT", owner: "SUPPORT", killer: "Thresh" },
      { timestamp: 315_000, victim: "ADC", owner: "SUPPORT", killer: "Caitlyn" },
    ]);
    expect(ally.fault).toEqual({ adc: 0, support: 2 });
    expect(ally.blame).toBe("SUPPORT");
  });

  it("원딜이 먼저 죽으면 원딜 몫, 30초가 지나 죽은 건 따로 본다", () => {
    const tl = withEvents([kill(360, 4, 9), kill(400, 5, 10)]);
    const { ally } = botLaneAnalysis(match, tl, me)!;
    expect(ally.deaths.map((d) => d.owner)).toEqual(["ADC", "SUPPORT"]);
    expect(ally.blame).toBe("BOTH");
  });

  it("정글이 끼어 있으면 갱으로 보고 원딜·서폿 책임에서 뺀다", () => {
    const tl = withEvents([kill(420, 4, 7, [9])]);
    const { ally } = botLaneAnalysis(match, tl, me)!;
    expect(ally.deaths[0].owner).toBe("GANK");
    expect(ally.fault).toEqual({ adc: 0, support: 0 });
  });

  it("서폿이 죽은 뒤 두 분 동안 벌어진 CS 차이는 서폿 몫", () => {
    // 5:10 서폿 사망 → 6분, 7분 구간에 상대 원딜이 분마다 CS 10개 더
    const tl = enemyAdcFarms(withEvents([kill(310, 5, 10)]), 6, 7, 10);
    const { ally } = botLaneAnalysis(match, tl, me)!;
    expect(ally.adcCsDiff).toBe(-20);
    expect(ally.csDiffWhileSupportDown).toBe(-20);
    expect(ally.fault.adc).toBe(0);
    expect(ally.fault.support).toBeCloseTo(1 + 20 / 15);
    expect(ally.blame).toBe("SUPPORT");
  });

  it("서폿이 살아 있을 때 벌어진 CS 차이는 원딜 몫", () => {
    const tl = enemyAdcFarms(structuredClone(timeline), 3, 12, 3);
    const { ally } = botLaneAnalysis(match, tl, me)!;
    expect(ally.adcCsDiff).toBe(-30);
    expect(ally.fault).toEqual({ adc: 2, support: 0 });
    expect(ally.blame).toBe("ADC");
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

  it("상대 바텀도 같은 방식으로 본다", () => {
    const tl = withEvents([kill(500, 10, 4, [5]), kill(510, 9, 5, [4])]);
    const { enemy, ally } = botLaneAnalysis(match, tl, me)!;
    expect(enemy.blame).toBe("SUPPORT");
    expect(ally.deaths).toEqual([]);
  });

  it("바텀 포지션이 없는 모드면 null", () => {
    const aram = structuredClone(match);
    for (const p of aram.info.participants) p.teamPosition = "";
    expect(botLaneAnalysis(aram, timeline, me)).toBeNull();
  });
});
