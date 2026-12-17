import { describe, expect, it } from "vitest";
import { findParticipant } from "@/lib/metrics/basic";
import { findLaneOpponent, frameAt, laneDiffAt } from "@/lib/metrics/lane";
import { makeMatch } from "../fixtures/make-match";

const { match, timeline } = makeMatch("KR_7000000001");
const me = findParticipant(match, "test-puuid-me");

describe("라인 상대", () => {
  it("같은 포지션의 상대 팀 선수를 찾는다", () => {
    expect(findLaneOpponent(match, me)?.participantId).toBe(8);
  });

  it("포지션이 없으면 상대도 없다", () => {
    expect(findLaneOpponent(match, { ...me, teamPosition: "" })).toBeUndefined();
  });
});

describe("frameAt", () => {
  it("분 단위 프레임을 고른다", () => {
    expect(frameAt(timeline, 10)?.timestamp).toBe(600_037);
  });

  it("경기가 끝난 뒤의 분이면 undefined", () => {
    expect(frameAt(timeline, 30)).toBeUndefined();
  });

  it("마지막 프레임이 그 분보다 이르면 undefined", () => {
    const short = structuredClone(timeline);
    short.info.frames = short.info.frames.slice(0, 15);
    short.info.frames.push({ ...short.info.frames[14], timestamp: 14 * 60_000 + 30_000 }); // 14:30에 끝남
    expect(frameAt(short, 15)).toBeUndefined();
  });
});

describe("laneDiffAt", () => {
  it("10분 차이 (나 - 상대)", () => {
    expect(laneDiffAt(timeline, 3, 8, 10)).toEqual({ minute: 10, cs: 10, gold: 500, xp: 300 });
  });

  it("15분 차이", () => {
    expect(laneDiffAt(timeline, 3, 8, 15)).toEqual({ minute: 15, cs: 15, gold: 750, xp: 450 });
  });

  it("경기가 15분 전에 끝났으면 null", () => {
    const short = structuredClone(timeline);
    short.info.frames = short.info.frames.slice(0, 13);
    expect(laneDiffAt(short, 3, 8, 15)).toBeNull();
  });
});
