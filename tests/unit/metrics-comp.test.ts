import { describe, expect, it } from "vitest";
import { findParticipant } from "@/lib/metrics/basic";
import { teamComps } from "@/lib/metrics/comp";
import { makeMatch } from "../fixtures/make-match";

const { match } = makeMatch("KR_7000000001");
const me = findParticipant(match, "test-puuid-me");

describe("teamComps", () => {
  it("팀별 딜 구성 비율·CC 시간·버틴 피해를 합친다", () => {
    const { ally, enemy } = teamComps(match, me);
    expect(ally.damageMix.physical).toBeCloseTo(25_500 / 60_000);
    expect(ally.damageMix.magic).toBeCloseTo(28_500 / 60_000);
    expect(ally.damageMix.true).toBeCloseTo(6_000 / 60_000);
    expect(ally.ccSeconds).toBe(80);
    expect(enemy).toMatchObject({ ccSeconds: 85, damageAbsorbed: 151_500 });
  });

  it("챔피언은 탑·정글·미드·원딜·서폿 순, 포지션이 없으면 참가 순으로 뒤에", () => {
    const m = structuredClone(match);
    m.info.participants[0].teamPosition = "";
    m.info.participants[4].teamPosition = "TOP";
    expect(teamComps(m, me).ally.champions).toEqual(["Lulu", "Vi", "Ahri", "Jinx", "Garen"]);
  });

  it("딜이 0이면 비율도 0", () => {
    const m = structuredClone(match);
    for (const p of m.info.participants) {
      Object.assign(p, { physicalDamageDealtToChampions: 0, magicDamageDealtToChampions: 0, trueDamageDealtToChampions: 0 });
    }
    expect(teamComps(m, me).ally.damageMix).toEqual({ physical: 0, magic: 0, true: 0 });
  });
});
