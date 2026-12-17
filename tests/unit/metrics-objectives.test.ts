import { describe, expect, it } from "vitest";
import { lostWithin, objectiveEvents } from "@/lib/metrics/objectives";
import type { TimelineDto, TimelineEvent } from "@/lib/riot/types";
import { makeMatch } from "../fixtures/make-match";

const { timeline } = makeMatch("KR_7000000001");

function withEvents(events: TimelineEvent[]): TimelineDto {
  const tl = structuredClone(timeline);
  for (const e of events) tl.info.frames.find((f) => f.timestamp >= e.timestamp)!.events.push(e);
  return tl;
}

describe("objectiveEvents", () => {
  // 나는 블루(100)
  const tl = withEvents([
    { type: "ELITE_MONSTER_KILL", timestamp: 420_000, killerTeamId: 200, monsterType: "DRAGON", monsterSubType: "AIR_DRAGON" },
    { type: "ELITE_MONSTER_KILL", timestamp: 300_000, killerTeamId: 100, monsterType: "HORDE" },
    { type: "ELITE_MONSTER_KILL", timestamp: 1_200_000, killerTeamId: 200, monsterType: "DRAGON", monsterSubType: "ELDER_DRAGON" },
    // teamId는 건물 주인: 우리 포탑이 깨짐 = 상대가 가져감
    { type: "BUILDING_KILL", timestamp: 700_000, teamId: 100, buildingType: "TOWER_BUILDING", towerType: "OUTER_TURRET", laneType: "BOT_LANE" },
    { type: "BUILDING_KILL", timestamp: 800_000, teamId: 200, buildingType: "INHIBITOR_BUILDING", laneType: "MID_LANE" },
    { type: "BUILDING_KILL", timestamp: 900_000, teamId: 100, buildingType: "TOWER_BUILDING", towerType: "NEXUS_TURRET", laneType: "MID_LANE" },
    { type: "ELITE_MONSTER_KILL", timestamp: 950_000, killerTeamId: 200, monsterType: "SOMETHING_NEW" },
  ]);

  it("가져간 팀과 한국어 이름을 시간순으로 돌려준다", () => {
    expect(objectiveEvents(tl, 100)).toEqual([
      { timestamp: 300_000, takenBy: "ally", name: "공허 유충", weight: 0.5 },
      { timestamp: 420_000, takenBy: "enemy", name: "바람 용", weight: 2 },
      { timestamp: 700_000, takenBy: "enemy", name: "봇 1차 포탑", weight: 1 },
      { timestamp: 800_000, takenBy: "ally", name: "미드 억제기", weight: 2.5 },
      { timestamp: 900_000, takenBy: "enemy", name: "쌍둥이 포탑", weight: 2 },
      { timestamp: 1_200_000, takenBy: "enemy", name: "장로 용", weight: 4 },
    ]);
  });

  it("레드 팀이면 가져간 쪽이 반대로 된다", () => {
    expect(objectiveEvents(tl, 200).map((o) => o.takenBy)).toEqual(["enemy", "ally", "ally", "enemy", "ally", "ally"]);
  });

  it("lostWithin은 기간 안에 상대가 가져간 것만", () => {
    const events = objectiveEvents(tl, 100);
    expect(lostWithin(events, 400_000, 300_000)).toEqual(["바람 용", "봇 1차 포탑"]);
    expect(lostWithin(events, 800_000, 60_000)).toEqual([]);
  });
});
