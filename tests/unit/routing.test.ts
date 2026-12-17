import { describe, expect, it } from "vitest";
import { accountRegion, matchRegion } from "@/lib/riot/routing";

describe("matchRegion", () => {
  it.each([
    ["kr", "asia"],
    ["jp1", "asia"],
    ["na1", "americas"],
    ["euw1", "europe"],
    ["oc1", "sea"],
    ["vn2", "sea"],
  ])("%s → %s", (platform, region) => {
    expect(matchRegion(platform)).toBe(region);
  });

  it("대소문자와 공백을 무시한다", () => {
    expect(matchRegion(" KR ")).toBe("asia");
  });

  it("모르는 플랫폼이면 에러를 낸다", () => {
    expect(() => matchRegion("xx9")).toThrow("알 수 없는 RIOT_PLATFORM");
  });
});

describe("accountRegion", () => {
  it("sea 플랫폼은 asia로 보낸다", () => {
    expect(accountRegion("oc1")).toBe("asia");
  });

  it("나머지는 match 지역과 같다", () => {
    expect(accountRegion("euw1")).toBe("europe");
  });
});
