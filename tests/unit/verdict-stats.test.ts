import { describe, expect, it } from "vitest";
import { computeMatchMetrics } from "@/lib/metrics";
import { summarizeVerdicts } from "@/lib/metrics/verdict-stats";
import { makeMatch } from "../fixtures/make-match";

// 픽스처: 미드(나)만 15분 골드 +750, 나머지 포지션은 0
function metrics(win: boolean, puuid = "test-puuid-me", edit?: (t: ReturnType<typeof makeMatch>) => void) {
  const game = makeMatch("KR_1");
  for (const p of game.match.info.participants) p.win = p.teamId === 100 ? win : !win;
  edit?.(game);
  return computeMatchMetrics(game.match, game.timeline, puuid);
}

describe("summarizeVerdicts", () => {
  it("승패 영향과 승부를 가른 라인을 센다", () => {
    const wins = summarizeVerdicts([metrics(true), metrics(true)]);
    expect(wins.games).toBe(2);
    expect(wins.impact).toEqual({ me: 2, team: 0, both: 0 });
    expect(wins.decisiveLane).toMatchObject({ MIDDLE: 2, NONE: 0 });

    // 미드가 앞섰는데 졌다 → 팀원 몫, 크게 밀린 라인은 없음
    const losses = summarizeVerdicts([metrics(false)]);
    expect(losses.impact).toEqual({ me: 0, team: 1, both: 0 });
    expect(losses.decisiveLane).toMatchObject({ NONE: 1 });
    expect(losses.myBotGames).toBe(0);
  });

  it("내가 원딜인 진 판은 바텀 라인전 책임과 원딜/서폿 차이를 센다", () => {
    // 우리 원딜(4)로 보고, 서폿(5)이 먼저 죽고 원딜이 이어 죽은 판. 상대 원딜 골드 +2000
    const lost = metrics(false, "test-puuid-4", ({ timeline }) => {
      timeline.info.frames[6].events.push(
        { type: "CHAMPION_KILL", timestamp: 300_000, victimId: 5, killerId: 10 },
        { type: "CHAMPION_KILL", timestamp: 315_000, victimId: 4, killerId: 9 },
      );
      for (const f of timeline.info.frames) if (f.timestamp > 315_000) f.participantFrames["9"].totalGold += 2000;
    });
    const s = summarizeVerdicts([lost]);
    expect(s.decisiveLane.BOTTOM).toBe(1);
    expect(s.botLaneGap).toEqual({ ADC: 0, SUPPORT: 1, BOTH: 0 });
    expect(s.impact.team).toBe(1);
    expect(s.myBotGames).toBe(1);
    expect(s.myBotLaneBlame.SUPPORT).toBe(1);
  });

  it("포지션 없는 모드는 세지 않는다", () => {
    const aram = metrics(true, "test-puuid-me", ({ match }) => {
      for (const p of match.info.participants) p.teamPosition = "";
    });
    expect(summarizeVerdicts([aram]).games).toBe(0);
  });
});
