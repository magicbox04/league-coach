import { describe, expect, it } from "vitest";
import { deathsOf } from "@/lib/metrics/deaths";
import { makeMatch } from "../fixtures/make-match";

const { match, timeline } = makeMatch("KR_7000000001");

describe("deathsOf", () => {
  it("내 데스의 시각·위치·가해자를 시간순으로 돌려준다", () => {
    expect(deathsOf(match, timeline, 3)).toMatchObject([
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
      alliesDown: [],
      ownSide: null,
      killerLead: null,
    });
  });

  it("15초 안에 가까이서 죽은 아군만 alliesDown에 넣는다", () => {
    const t = structuredClone(timeline);
    const kill = (sec: number, victimId: number, x: number, y: number) =>
      t.info.frames[8].events.push({ type: "CHAMPION_KILL", timestamp: sec * 1000, killerId: 8, victimId, position: { x, y } });
    kill(500, 5, 7500, 7500); // 10초 전, 근처
    kill(515, 1, 1000, 13000); // 5초 뒤, 먼 곳
    kill(530, 2, 7000, 7000); // 20초 뒤
    kill(512, 7, 7000, 7000); // 상대 팀
    expect(deathsOf(match, t, 3)[0].alliesDown).toEqual(["Lulu"]);
  });

  it("어느 진영에서 죽었는지는 내 팀 기준", () => {
    expect(deathsOf(match, timeline, 3)[0].ownSide).toBe(true);
    const t = structuredClone(timeline);
    for (const e of t.info.frames.flatMap((f) => f.events)) if (e.victimId === 3) e.position = { x: 9000, y: 9000 };
    expect(deathsOf(match, t, 3)[0].ownSide).toBe(false);
  });

  it("killerLead는 죽인 상대의 골드·레벨에서 내 것을 뺀 값", () => {
    const t = structuredClone(timeline);
    t.info.frames[8].participantFrames["3"].totalGold = 3000;
    t.info.frames[8].participantFrames["8"].totalGold = 5000;
    t.info.frames[7].events.push(
      { type: "LEVEL_UP", timestamp: 430_000, participantId: 3, level: 6 },
      { type: "LEVEL_UP", timestamp: 440_000, participantId: 8, level: 8 },
    );
    expect(deathsOf(match, t, 3)[0].killerLead).toEqual({ gold: 2000, level: 2 });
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
