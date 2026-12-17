import { describe, expect, it } from "vitest";
import { computeMatchMetrics } from "@/lib/metrics";
import { summarizeLaneGaps } from "@/lib/metrics/lane-gap-stats";
import { makeMatch } from "../fixtures/make-match";

// 픽스처: 미드(나)만 15분 골드 +750, 최종 골드 +1250, 나머지 포지션은 0
function metrics(win: boolean, edit?: (t: ReturnType<typeof makeMatch>) => void) {
  const game = makeMatch("KR_1");
  for (const p of game.match.info.participants) p.win = p.teamId === 100 ? win : !win;
  edit?.(game);
  return computeMatchMetrics(game.match, game.timeline, "test-puuid-me");
}

describe("summarizeLaneGaps", () => {
  it("라인전과 경기 끝에 가장 크게 벌어진 라인을 센다", () => {
    const wins = summarizeLaneGaps([metrics(true), metrics(true)]);
    expect(wins.games).toBe(2);
    expect(wins.lanePhase).toMatchObject({ MIDDLE: 2 });
    // 최종 +1250은 1500 기준보다 작다
    expect(wins.final).toMatchObject({ NONE: 2 });
    expect(summarizeLaneGaps([metrics(false)]).lanePhase).toMatchObject({ NONE: 1 });
  });

  it("진 판에서 바텀이 크게 밀리면 바텀으로 센다", () => {
    const lost = metrics(false, ({ match, timeline }) => {
      for (const f of timeline.info.frames) f.participantFrames["9"].totalGold += 2000;
      match.info.participants[8].goldEarned += 3000;
    });
    const s = summarizeLaneGaps([lost]);
    expect([s.lanePhase.BOTTOM, s.final.BOTTOM]).toEqual([1, 1]);
  });

  it("포지션 없는 모드는 세지 않는다", () => {
    const aram = metrics(true, ({ match }) => {
      for (const p of match.info.participants) p.teamPosition = "";
    });
    expect(summarizeLaneGaps([aram]).games).toBe(0);
  });
});
