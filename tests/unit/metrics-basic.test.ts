import { describe, expect, it } from "vitest";
import { findParticipant, gameMinutes, kda, perMinute, totalCs } from "@/lib/metrics/basic";
import type { MatchParticipant } from "@/lib/riot/types";
import { makeMatch } from "../fixtures/make-match";

const { match } = makeMatch("KR_7000000001");
const me = findParticipant(match, "test-puuid-me");

describe("기본 지표", () => {
  it("puuid로 나를 찾는다", () => {
    expect(me.participantId).toBe(3);
    expect(() => findParticipant(match, "nobody")).toThrow("해당 플레이어가 없습니다");
  });

  it("KDA = (킬+어시) / 데스", () => {
    expect(kda(me)).toBe(5.5); // (5+6)/2
  });

  it("노데스면 데스를 1로 본다", () => {
    expect(kda({ ...me, deaths: 0 } as MatchParticipant)).toBe(11);
  });

  it("CS는 미니언과 정글 몬스터를 합친다", () => {
    expect(totalCs(me)).toBe(210);
  });

  it("분당 CS와 분당 시야", () => {
    const minutes = gameMinutes(match);
    expect(minutes).toBe(25);
    expect(perMinute(totalCs(me), minutes)).toBeCloseTo(8.4);
    expect(perMinute(me.visionScore, minutes)).toBeCloseTo(1.0);
  });

  it("경기 시간이 0이면 0을 돌려준다", () => {
    expect(perMinute(10, 0)).toBe(0);
  });
});
