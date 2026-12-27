import { describe, expect, it } from "vitest";
import { findParticipant } from "@/lib/metrics/basic";
import { roleMatchups } from "@/lib/metrics/roles";
import { makeMatch } from "../fixtures/make-match";

const { match, timeline } = makeMatch("KR_7000000001");
const me = findParticipant(match, "test-puuid-me");

describe("roleMatchups", () => {
  it("다섯 포지션을 탑부터 서폿 순서로 우리 팀 대 상대 팀으로 놓는다", () => {
    const roles = roleMatchups(match, timeline, me);
    expect(roles.map((r) => [r.position, r.ally.champion, r.enemy.champion])).toEqual([
      ["TOP", "Garen", "Darius"],
      ["JUNGLE", "Vi", "LeeSin"],
      ["MIDDLE", "Ahri", "Syndra"],
      ["BOTTOM", "Jinx", "Caitlyn"],
      ["UTILITY", "Lulu", "Thresh"],
    ]);
    expect(roles.filter((r) => r.isMe).map((r) => r.position)).toEqual(["MIDDLE"]);
  });

  it("내 라인의 10·15분 차이와 최종 골드 차이", () => {
    const mid = roleMatchups(match, timeline, me)[2];
    expect(mid.at10).toEqual({ minute: 10, cs: 10, gold: 500, xp: 300 });
    expect(mid.at15).toEqual({ minute: 15, cs: 15, gold: 750, xp: 450 });
    expect(mid.goldDiff).toBe(10500 - 9250);
  });

  it("킬 관여율과 딜 비중은 각자 팀 기준", () => {
    const mid = roleMatchups(match, timeline, me)[2];
    // 우리 팀 킬 13 = 2+2+5+2+2, 딜 60000 = 20000 + 10000×4
    expect(mid.ally.killParticipation).toBeCloseTo(11 / 13);
    expect(mid.ally.damageShare).toBeCloseTo(20000 / 60000);
    // 상대 팀 킬 10, 딜 55000 = 15000 + 10000×4
    expect(mid.enemy.killParticipation).toBeCloseTo(5 / 10);
    expect(mid.enemy.damageShare).toBeCloseTo(15000 / 55000);
    expect(mid.ally).toMatchObject({ cs: 210, gold: 10500, wardsPlaced: 8, wardsKilled: 2, controlWards: 1 });
  });

  it("다른 라인의 차이도 각자 계산한다 (상대 원딜이 골드 1000 앞선 경우)", () => {
    const tl = structuredClone(timeline);
    for (const frame of tl.info.frames) frame.participantFrames["9"].totalGold += 1000;
    const bot = roleMatchups(match, tl, me)[3];
    expect(bot.at10?.gold).toBe(-1000);
    expect(roleMatchups(match, tl, me)[4].at10?.gold).toBe(0);
  });

  it("15분 뒤 팀 라인 미니언 중 비중, 15분 전에 끝난 판이면 null", () => {
    const tl = structuredClone(timeline);
    const last = tl.info.frames.at(-1)!;
    [10, 20, 30, 40, 100].forEach((cs, i) => {
      last.participantFrames[i + 1].minionsKilled = tl.info.frames[15].participantFrames[i + 1].minionsKilled + cs;
    });
    expect(roleMatchups(match, tl, me).map((r) => r.ally.lateMinionShare)).toEqual([0.05, 0.1, 0.15, 0.2, 0.5]);
    tl.info.frames.length = 14;
    expect(roleMatchups(match, tl, me)[3].ally.lateMinionShare).toBeNull();
  });

  it("레드 팀이면 레드 팀이 우리 팀", () => {
    const opp = findParticipant(match, "test-puuid-opp");
    const mid = roleMatchups(match, timeline, opp)[2];
    expect([mid.ally.champion, mid.enemy.champion, mid.isMe, mid.at10?.gold]).toEqual(["Syndra", "Ahri", true, -500]);
  });

  it("포지션이 없는 모드면 빈 배열", () => {
    const aram = structuredClone(match);
    for (const p of aram.info.participants) p.teamPosition = "";
    expect(roleMatchups(aram, timeline, me)).toEqual([]);
  });
});
