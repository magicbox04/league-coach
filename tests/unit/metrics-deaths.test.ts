import { describe, expect, it } from "vitest";
import { deathsOf } from "@/lib/metrics/deaths";
import { makeMatch } from "../fixtures/make-match";

const { match, timeline } = makeMatch("KR_7000000001");

describe("deathsOf", () => {
  it("내 데스의 시각·위치·가해자를 시간순으로 돌려준다", () => {
    expect(deathsOf(match, timeline, 3)).toEqual([
      { timestamp: 510_000, position: { x: 7000, y: 7000 }, killerChampion: "Syndra", assistChampions: ["LeeSin"], lostAfter: [] },
      { timestamp: 1_260_000, position: { x: 3000, y: 11000 }, killerChampion: "Caitlyn", assistChampions: [], lostAfter: [] },
    ]);
  });

  it("내가 죽인 킬은 데스에 넣지 않는다", () => {
    expect(deathsOf(match, timeline, 8).map((d) => d.timestamp)).toEqual([790_000]);
  });

  it("포탑 처형(killerId 0)이면 가해자 챔피언은 null", () => {
    const t = structuredClone(timeline);
    t.info.frames[20].events.push({ type: "CHAMPION_KILL", timestamp: 1_150_000, killerId: 0, victimId: 3 });
    const deaths = deathsOf(match, t, 3);
    expect(deaths[1]).toEqual({
      timestamp: 1_150_000,
      position: null,
      killerChampion: null,
      assistChampions: [],
      lostAfter: [],
    });
  });

  it("데스 뒤 1분 안에 상대가 가져간 것만 lostAfter에 넣는다", () => {
    const objectives = [
      { timestamp: 500_000, takenBy: "enemy" as const, name: "데스 전 용", weight: 2 },
      { timestamp: 540_000, takenBy: "enemy" as const, name: "바람 용", weight: 2 },
      { timestamp: 550_000, takenBy: "ally" as const, name: "우리가 깬 포탑", weight: 1 },
      { timestamp: 571_000, takenBy: "enemy" as const, name: "1분 넘은 포탑", weight: 1 },
    ];
    expect(deathsOf(match, timeline, 3, objectives)[0].lostAfter).toEqual(["바람 용"]);
  });
});
