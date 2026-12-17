import type { MatchDto, MatchParticipant, TimelineDto } from "@/lib/riot/types";
import { frameAt } from "./lane";

/** 라인전으로 보는 구간 (분) */
export const LANE_PHASE_MIN = 15;
/** 이 안에 이어진 바텀 데스는 한 싸움으로 본다 */
export const CHAIN_WINDOW_MS = 30_000;
/** CS 15개 ≈ 킬 한 번 골드. CS 손해를 데스와 같은 단위로 맞춘다 */
export const CS_PER_DEATH = 15;

export type BotRole = "ADC" | "SUPPORT";

/**
 * 데스 책임:
 * - GANK: 정글·미드·탑이 킬이나 어시스트에 끼어 있음
 * - 그 밖에는 그 싸움에서 먼저 죽은 쪽 (서폿이 먼저 죽고 30초 안에 원딜이 죽으면 원딜 데스도 서폿 몫)
 */
export interface BotDeath {
  timestamp: number;
  victim: BotRole;
  owner: BotRole | "GANK";
  killer: string | null;
}

export interface DuoReport {
  adc: string;
  support: string;
  /** 라인전 동안 이 팀 바텀 듀오의 데스 */
  deaths: BotDeath[];
  /** 서폿의 와드 설치·제거 수 (라인전 동안) */
  supportWardsPlaced: number;
  supportWardsKilled: number;
  /** 원딜 CS - 상대 원딜 CS (라인전 끝 시점) */
  adcCsDiff: number;
  /** 그중 서폿이 먼저 죽어 원딜이 혼자였던 분에 벌어진 몫 */
  csDiffWhileSupportDown: number;
  /** 책임 점수: 데스 1 = 1, CS 손해 15 = 1 */
  fault: { adc: number; support: number };
  /** 원딜·서폿 중 책임이 더 큰 쪽. 합이 1 미만이면 EVEN */
  blame: BotRole | "BOTH" | "EVEN";
}

export interface BotLaneAnalysis {
  /** 실제로 본 구간 (15분 전에 끝난 판은 그보다 짧다) */
  untilMin: number;
  ally: DuoReport;
  enemy: DuoReport;
}

const roleOf = (p: MatchParticipant): BotRole | undefined =>
  p.teamPosition === "BOTTOM" ? "ADC" : p.teamPosition === "UTILITY" ? "SUPPORT" : undefined;

function blameOf(fault: DuoReport["fault"]): DuoReport["blame"] {
  const { adc, support } = fault;
  if (adc + support < 1) return "EVEN";
  if (support >= adc * 1.5) return "SUPPORT";
  if (adc >= support * 1.5) return "ADC";
  return "BOTH";
}

/** 이벤트 시각이 몇 분째 프레임 구간에 들어가는지 (frames[m-1] < t <= frames[m]) */
function minuteOf(timeline: TimelineDto, t: number): number {
  const index = timeline.info.frames.findIndex((f) => f.timestamp >= t);
  return index === -1 ? timeline.info.frames.length : index;
}

function duoReport(
  match: MatchDto,
  timeline: TimelineDto,
  teamId: number,
  untilMin: number,
): DuoReport | undefined {
  const players = match.info.participants;
  const byId = new Map(players.map((p) => [p.participantId, p]));
  const adc = players.find((p) => p.teamId === teamId && p.teamPosition === "BOTTOM");
  const sup = players.find((p) => p.teamId === teamId && p.teamPosition === "UTILITY");
  const enemyAdc = players.find((p) => p.teamId !== teamId && p.teamPosition === "BOTTOM");
  if (!adc || !sup || !enemyAdc) return undefined;

  const until = untilMin * 60_000;
  const events = timeline.info.frames.flatMap((f) => f.events).filter((e) => e.timestamp <= until);

  // 우리 바텀 데스를 시간순으로 모아 30초 안에 이어진 것끼리 한 싸움으로 묶는다
  const kills = events
    .filter((e) => e.type === "CHAMPION_KILL" && (e.victimId === adc.participantId || e.victimId === sup.participantId))
    .sort((a, b) => a.timestamp - b.timestamp);
  const fights: (typeof kills)[] = [];
  for (const kill of kills) {
    const last = fights.at(-1);
    if (last && kill.timestamp - last.at(-1)!.timestamp <= CHAIN_WINDOW_MS) last.push(kill);
    else fights.push([kill]);
  }

  const isGanker = (id: number | undefined) => {
    const p = id === undefined ? undefined : byId.get(id);
    return !!p && p.teamId !== teamId && !roleOf(p);
  };
  const deaths: BotDeath[] = fights.flatMap((fight) => {
    const gank = fight.some((k) => isGanker(k.killerId) || (k.assistingParticipantIds ?? []).some(isGanker));
    const first = fight[0].victimId === adc.participantId ? "ADC" : "SUPPORT";
    return fight.map((k) => ({
      timestamp: k.timestamp,
      victim: k.victimId === adc.participantId ? ("ADC" as const) : ("SUPPORT" as const),
      owner: gank ? ("GANK" as const) : first,
      killer: byId.get(k.killerId ?? 0)?.championName ?? null,
    }));
  });

  // 서폿이 먼저 죽은 싸움 직후 두 분은 원딜이 혼자 라인에 있었다고 본다
  const supportDownMinutes = new Set(
    deaths
      .filter((d) => d.owner === "SUPPORT")
      .flatMap((d) => [minuteOf(timeline, d.timestamp), minuteOf(timeline, d.timestamp) + 1]),
  );
  const csAt = (m: number, id: number) => {
    const f = timeline.info.frames[m]?.participantFrames[id];
    return f ? f.minionsKilled + f.jungleMinionsKilled : 0;
  };
  const csDiffAt = (m: number) => csAt(m, adc.participantId) - csAt(m, enemyAdc.participantId);
  let csDiffWhileSupportDown = 0;
  for (let m = 1; m <= untilMin; m++) {
    if (supportDownMinutes.has(m)) csDiffWhileSupportDown += csDiffAt(m) - csDiffAt(m - 1);
  }
  const adcCsDiff = csDiffAt(untilMin);

  const owned = (role: BotRole) => deaths.filter((d) => d.owner === role).length;
  const csLoss = (diff: number) => Math.max(0, -diff) / CS_PER_DEATH;
  const fault = {
    adc: owned("ADC") + csLoss(adcCsDiff - csDiffWhileSupportDown),
    support: owned("SUPPORT") + csLoss(csDiffWhileSupportDown),
  };

  const wards = (type: "WARD_PLACED" | "WARD_KILL") =>
    events.filter(
      (e) =>
        e.type === type &&
        (type === "WARD_PLACED" ? e.creatorId : e.killerId) === sup.participantId &&
        e.wardType !== "UNDEFINED",
    ).length;

  return {
    adc: adc.championName,
    support: sup.championName,
    deaths,
    supportWardsPlaced: wards("WARD_PLACED"),
    supportWardsKilled: wards("WARD_KILL"),
    adcCsDiff,
    csDiffWhileSupportDown,
    fault,
    blame: blameOf(fault),
  };
}

/**
 * 라인전(15분까지) 동안 양 팀 바텀 듀오를 분석한다.
 * 원딜이 밀린 게 원딜 탓인지, 서폿이 먼저 죽어 어쩔 수 없이 밀린 건지 가린다.
 * 바텀 포지션이 없는 모드면 null.
 */
export function botLaneAnalysis(match: MatchDto, timeline: TimelineDto, me: MatchParticipant): BotLaneAnalysis | null {
  let untilMin = LANE_PHASE_MIN;
  while (untilMin > 1 && !frameAt(timeline, untilMin)) untilMin--;
  const enemyTeamId = match.info.participants.find((p) => p.teamId !== me.teamId)?.teamId;
  if (enemyTeamId === undefined) return null;
  const ally = duoReport(match, timeline, me.teamId, untilMin);
  const enemy = duoReport(match, timeline, enemyTeamId, untilMin);
  return ally && enemy ? { untilMin, ally, enemy } : null;
}
