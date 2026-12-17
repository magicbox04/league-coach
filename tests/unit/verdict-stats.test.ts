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
  });

  it("바텀 합이 크게 밀린 진 판은 바텀으로 센다", () => {
    const lost = metrics(false, "test-puuid-me", ({ timeline }) => {
      for (const f of timeline.info.frames) f.participantFrames["9"].totalGold += 2000;
    });
    const s = summarizeVerdicts([lost]);
    expect(s.decisiveLane.BOTTOM).toBe(1);
    expect(s).not.toHaveProperty("botLaneGap");
  });

  it("포지션 없는 모드는 세지 않는다", () => {
    const aram = metrics(true, "test-puuid-me", ({ match }) => {
      for (const p of match.info.participants) p.teamPosition = "";
    });
    expect(summarizeVerdicts([aram]).games).toBe(0);
  });
});
