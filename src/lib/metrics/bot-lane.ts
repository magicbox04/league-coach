import type { ItemCatalog } from "@/lib/riot/items";
import type { MatchDto, MatchParticipant, TimelineDto } from "@/lib/riot/types";
import { coreItemHistory, coreItemsAt } from "./items";
import { frameAt } from "./lane";

/** 라인전으로 보는 구간 (분) */
export const LANE_PHASE_MIN = 15;
/** 이 안에 이어진 바텀 데스는 한 싸움으로 본다 */
export const CHAIN_WINDOW_MS = 30_000;

export type BotRole = "ADC" | "SUPPORT";

/**
 * 데스가 들어 있는 싸움의 성격 (사실만, 책임 판정은 하지 않는다):
 * - GANK: 정글·미드·탑이 킬이나 어시스트에 끼어 있음
 * - 그 밖에는 그 싸움(30초 안에 이어진 데스)에서 먼저 죽은 쪽
 */
export interface BotDeath {
  timestamp: number;
  victim: BotRole;
  firstDown: BotRole | "GANK";
  killer: string | null;
  /** 죽은 시점의 레벨: 이 팀 원딜·서폿, 상대 원딜·서폿 */
  levels: BotQuad<number>;
  /** 죽은 시점에 완성해 둔 코어 아이템 (아이템 정보가 없으면 모두 빈 배열) */
  coreItems: BotQuad<string[]>;
}

/** 이 팀 원딜·서폿과 상대 원딜·서폿 */
export interface BotQuad<T> {
  adc: T;
  support: T;
  enemyAdc: T;
  enemySupport: T;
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
  /** 그중 서폿이 먼저 죽은 뒤 2분 동안(원딜이 혼자였던 구간) 벌어진 몫 */
  csDiffWhileSupportDown: number;
}

export interface BotLaneAnalysis {
  /** 실제로 본 구간 (15분 전에 끝난 판은 그보다 짧다) */
  untilMin: number;
  ally: DuoReport;
  enemy: DuoReport;
}

const roleOf = (p: MatchParticipant): BotRole | undefined =>
  p.teamPosition === "BOTTOM" ? "ADC" : p.teamPosition === "UTILITY" ? "SUPPORT" : undefined;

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
  catalog?: ItemCatalog,
): DuoReport | undefined {
  const players = match.info.participants;
  const byId = new Map(players.map((p) => [p.participantId, p]));
  const adc = players.find((p) => p.teamId === teamId && p.teamPosition === "BOTTOM");
  const sup = players.find((p) => p.teamId === teamId && p.teamPosition === "UTILITY");
  const enemyAdc = players.find((p) => p.teamId !== teamId && p.teamPosition === "BOTTOM");
  const enemySup = players.find((p) => p.teamId !== teamId && p.teamPosition === "UTILITY");
  if (!adc || !sup || !enemyAdc || !enemySup) return undefined;

  const until = untilMin * 60_000;
  const events = timeline.info.frames.flatMap((f) => f.events).filter((e) => e.timestamp <= until);
  /** t 시점의 레벨 (LEVEL_UP 이벤트가 없으면 1) */
  const levelAt = (id: number, t: number) =>
    events
      .filter((e) => e.type === "LEVEL_UP" && e.participantId === id && e.timestamp <= t)
      .reduce((level, e) => Math.max(level, e.level ?? 1), 1);
  const quad = <T>(of: (p: MatchParticipant) => T): BotQuad<T> => ({
    adc: of(adc),
    support: of(sup),
    enemyAdc: of(enemyAdc),
    enemySupport: of(enemySup),
  });
  const histories = quad((p) => coreItemHistory(timeline, p.participantId, catalog));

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
      firstDown: gank ? ("GANK" as const) : first,
      killer: byId.get(k.killerId ?? 0)?.championName ?? null,
      levels: quad((p) => levelAt(p.participantId, k.timestamp)),
      coreItems: {
        adc: coreItemsAt(histories.adc, k.timestamp),
        support: coreItemsAt(histories.support, k.timestamp),
        enemyAdc: coreItemsAt(histories.enemyAdc, k.timestamp),
        enemySupport: coreItemsAt(histories.enemySupport, k.timestamp),
      },
    }));
  });

  // 서폿이 먼저 죽은 싸움 직후 두 분은 원딜이 혼자 라인에 있었다고 본다
  const supportDownMinutes = new Set(
    deaths
      .filter((d) => d.firstDown === "SUPPORT")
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
  };
}

/**
 * 라인전(15분까지) 동안 양 팀 바텀 듀오의 데스 순서·CS·와드를 모은다.
 * 누구 책임인지는 정하지 않는다: 조합·레벨·아이템 타이밍·상성을 숫자만으로는 알 수 없어서다.
 * 바텀 포지션이 없는 모드면 null.
 */
export function botLaneAnalysis(
  match: MatchDto,
  timeline: TimelineDto,
  me: MatchParticipant,
  catalog?: ItemCatalog,
): BotLaneAnalysis | null {
  let untilMin = LANE_PHASE_MIN;
  while (untilMin > 1 && !frameAt(timeline, untilMin)) untilMin--;
  const enemyTeamId = match.info.participants.find((p) => p.teamId !== me.teamId)?.teamId;
  if (enemyTeamId === undefined) return null;
  const ally = duoReport(match, timeline, me.teamId, untilMin, catalog);
  const enemy = duoReport(match, timeline, enemyTeamId, untilMin, catalog);
  return ally && enemy ? { untilMin, ally, enemy } : null;
}
