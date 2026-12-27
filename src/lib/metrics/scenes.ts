import { minutesToClock, signed } from "@/lib/format";
import { LANE_PHASE_MIN } from "./bot-lane";
import { LOST_AFTER_DEATH_MS, type Death } from "./deaths";
import type { GoldPoint } from "./gold";
import type { ObjectiveEvent } from "./objectives";

/** 리플레이에서 다시 볼 장면 */
export interface ReplayScene {
  /** 리플레이를 이 시각(ms)부터 보면 된다 (첫 일보다 조금 앞) */
  start: number;
  /** 그 장면에서 일어난 손해, 시간순 */
  reasons: string[];
}

/** 이만큼 안에 이어진 일은 한 장면으로 묶는다. 데스 목록의 "데스 뒤 잃은 것"과 같은 기준 */
const SCENE_GAP_MS = LOST_AFTER_DEATH_MS;
/** 이어지는 일이 계속돼도 한 장면은 첫 일부터 이만큼까지 */
const MAX_SCENE_MS = 120_000;
/** 장면 시작을 첫 일보다 이만큼 앞으로 */
const LEAD_IN_MS = 15_000;
/** 1분 사이 팀 골드가 이만큼 넘게 줄면 장면 후보 */
const GOLD_SWING = 1_500;
const LANE_PHASE_MS = LANE_PHASE_MIN * 60_000;

interface Moment {
  t: number;
  kind: "death" | "objective" | "gold";
  score: number;
  /** 데스·골드는 설명, 오브젝트는 이름 */
  text: string;
}

/** 데스 한 번에 몇 명이 관여했나 (포탑·미니언 처형이면 0) */
export const enemiesInvolved = (d: Death) => (d.killerChampion ? 1 + d.assistChampions.length : 0);

function deathReason(d: Death): string {
  const n = enemiesInvolved(d);
  if (n === 0) return "내 데스 (포탑·미니언 등)";
  const by = n === 1 ? `${d.killerChampion} 1명에게` : `${d.killerChampion} 외 ${n - 1}명`;
  return `내 데스 (${by}${d.alliesDown.length > 0 ? `, ${d.alliesDown.join("·")}도 함께 죽음` : ""})`;
}

/**
 * 장면 점수: 데스는 모두 더하고, 오브젝트와 골드 손해는 가장 큰 것 하나씩만 더한다.
 * 다 더하면 경기 막판 포탑·억제기가 줄줄이 깨지는 장면이 늘 1등이 된다.
 */
function sceneScore(moments: Moment[]): number {
  const best = (kind: Moment["kind"]) => Math.max(0, ...moments.filter((m) => m.kind === kind).map((m) => m.score));
  const deaths = moments.filter((m) => m.kind === "death").reduce((sum, m) => sum + m.score, 0);
  return deaths + best("objective") + best("gold");
}

/** 오브젝트는 첫 오브젝트 자리에 한 줄로 모은다. 같은 이름이 여러 번이면 ×n */
function sceneReasons(moments: Moment[]): string[] {
  const names = new Map<string, number>();
  for (const m of moments) if (m.kind === "objective") names.set(m.text, (names.get(m.text) ?? 0) + 1);
  const lost = [...names].map(([name, n]) => (n > 1 ? `${name} ×${n}` : name)).join(", ");
  const firstObjective = moments.findIndex((m) => m.kind === "objective");
  return moments.flatMap((m, i) => {
    if (m.kind !== "objective") return [m.text];
    return i === firstObjective ? [`상대가 ${lost} 가져감`] : [];
  });
}

/**
 * 손해가 컸던 장면을 골라 시간순으로. 내 데스, 상대가 가져간 오브젝트·건물, 1분 사이 크게 줄어든 팀 골드를
 * 1분 안에 이어지면 (최대 2분까지) 한 장면으로 묶고, 점수 순으로 limit개를 고른다.
 */
export function replayScenes(
  deaths: Death[],
  objectives: ObjectiveEvent[],
  goldLead: GoldPoint[],
  limit = 5,
): ReplayScene[] {
  const moments: Moment[] = [
    ...deaths.map((d) => ({
      t: d.timestamp,
      kind: "death" as const,
      // 라인전 데스와, 함께 죽은 아군 없이 상대 1명에게 잡힌 데스는 내 플레이를 돌아보기 좋아 조금 더 쳐 준다
      score: 2 + (d.timestamp < LANE_PHASE_MS ? 1 : 0) + (enemiesInvolved(d) === 1 && d.alliesDown.length === 0 ? 1 : 0),
      text: deathReason(d),
    })),
    ...objectives
      .filter((o) => o.takenBy === "enemy")
      .map((o) => ({ t: o.timestamp, kind: "objective" as const, score: o.weight, text: o.name })),
    ...goldLead.slice(1).flatMap((p, i) => {
      const prev = goldLead[i];
      const delta = p.teamGoldDiff - prev.teamGoldDiff;
      if (delta > -GOLD_SWING) return [];
      return [
        {
          t: prev.minute * 60_000,
          kind: "gold" as const,
          score: -delta / 1_000,
          text: `${minutesToClock(prev.minute)}~${minutesToClock(p.minute)} 팀 골드 ${signed(delta)}`,
        },
      ];
    }),
  ].sort((a, b) => a.t - b.t);

  const groups: Moment[][] = [];
  for (const m of moments) {
    const last = groups.at(-1);
    if (last && m.t - last.at(-1)!.t <= SCENE_GAP_MS && m.t - last[0].t <= MAX_SCENE_MS) last.push(m);
    else groups.push([m]);
  }

  return groups
    .map((moments, order) => ({ moments, score: sceneScore(moments), order }))
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, limit)
    .sort((a, b) => a.order - b.order)
    .map((s) => ({
      start: Math.max(0, s.moments[0].t - LEAD_IN_MS),
      reasons: sceneReasons(s.moments),
    }));
}
