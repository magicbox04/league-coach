import type { TimelineDto, TimelineEvent } from "@/lib/riot/types";

/** 오브젝트나 건물을 한 팀이 가져간 일 */
export interface ObjectiveEvent {
  timestamp: number;
  /** 가져간 쪽 */
  takenBy: "ally" | "enemy";
  name: string;
  /** 리플레이 장면을 고를 때 쓰는 대략적인 크기 (용 = 2) */
  weight: number;
}

const DRAGONS: Record<string, string> = {
  FIRE_DRAGON: "화염 용",
  WATER_DRAGON: "바다 용",
  EARTH_DRAGON: "대지 용",
  AIR_DRAGON: "바람 용",
  HEXTECH_DRAGON: "마법공학 용",
  CHEMTECH_DRAGON: "화학공학 용",
  ELDER_DRAGON: "장로 용",
};

const MONSTERS: Record<string, { name: string; weight: number }> = {
  BARON_NASHOR: { name: "바론", weight: 4 },
  RIFTHERALD: { name: "전령", weight: 1.5 },
  HORDE: { name: "공허 유충", weight: 0.5 },
  ATAKHAN: { name: "아타칸", weight: 2 },
};

const LANES: Record<string, string> = { TOP_LANE: "탑", MID_LANE: "미드", BOT_LANE: "봇" };

const TOWERS: Record<string, { name: string; weight: number }> = {
  OUTER_TURRET: { name: "1차 포탑", weight: 1 },
  INNER_TURRET: { name: "2차 포탑", weight: 1.5 },
  BASE_TURRET: { name: "3차 포탑", weight: 2 },
  NEXUS_TURRET: { name: "쌍둥이 포탑", weight: 2 },
};

function monster(e: TimelineEvent): { name: string; weight: number } | null {
  if (e.monsterType === "DRAGON") {
    const elder = e.monsterSubType === "ELDER_DRAGON";
    return { name: DRAGONS[e.monsterSubType ?? ""] ?? "용", weight: elder ? 4 : 2 };
  }
  return MONSTERS[e.monsterType ?? ""] ?? null;
}

function building(e: TimelineEvent): { name: string; weight: number } | null {
  const lane = LANES[e.laneType ?? ""] ?? "";
  if (e.buildingType === "INHIBITOR_BUILDING") return { name: `${lane} 억제기`.trim(), weight: 2.5 };
  const tower = TOWERS[e.towerType ?? ""];
  if (!tower) return null;
  // 쌍둥이 포탑은 라인이 없다
  return { name: e.towerType === "NEXUS_TURRET" ? tower.name : `${lane} ${tower.name}`.trim(), weight: tower.weight };
}

/** 에픽 몬스터와 포탑·억제기를 어느 팀이 언제 가져갔는지 시간순으로. */
export function objectiveEvents(timeline: TimelineDto, myTeamId: number): ObjectiveEvent[] {
  return timeline.info.frames
    .flatMap((frame) => frame.events)
    .flatMap((e): ObjectiveEvent[] => {
      if (e.type === "ELITE_MONSTER_KILL") {
        const m = monster(e);
        if (!m || e.killerTeamId === undefined) return [];
        return [{ timestamp: e.timestamp, takenBy: e.killerTeamId === myTeamId ? "ally" : "enemy", ...m }];
      }
      if (e.type === "BUILDING_KILL") {
        const b = building(e);
        if (!b || e.teamId === undefined) return [];
        // teamId는 건물 주인이라 가져간 쪽은 반대 팀이다
        return [{ timestamp: e.timestamp, takenBy: e.teamId === myTeamId ? "enemy" : "ally", ...b }];
      }
      return [];
    })
    .sort((a, b) => a.timestamp - b.timestamp);
}

/** from 이후 withinMs 안에 상대가 가져간 것들의 이름 */
export function lostWithin(objectives: ObjectiveEvent[], from: number, withinMs: number): string[] {
  return objectives
    .filter((o) => o.takenBy === "enemy" && o.timestamp >= from && o.timestamp <= from + withinMs)
    .map((o) => o.name);
}
