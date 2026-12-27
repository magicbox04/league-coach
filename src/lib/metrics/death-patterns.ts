import { LANE_PHASE_MIN } from "./bot-lane";
import { killerFarAhead, type Death } from "./deaths";
import type { MatchMetrics } from "./index";
import { enemiesInvolved } from "./scenes";
import { mapZone } from "./zone";

export interface Bucket {
  label: string;
  count: number;
}

export type Phase = "lane" | "mid" | "late";

export interface DeathDot {
  x: number;
  y: number;
  phase: Phase;
}

export interface DeathPatterns {
  games: number;
  deaths: number;
  /** 라인전(~15분), 중반(15~25분), 후반(25분~) */
  byPhase: Bucket[];
  /** 상대 1명, 2명, 3명 이상, 포탑·미니언 등 */
  byEnemies: Bucket[];
  /** 구역별, 많은 순 */
  byZone: Bucket[];
  /** 데스 뒤 1분 안에 오브젝트·포탑을 잃은 데스 수 */
  lostAfter: number;
  /** 지도에 찍을 데스 위치. 레드 판은 뒤집어 우리 진영이 늘 왼쪽 아래 (라인은 그대로) */
  dots: DeathDot[];
}

const PHASES: { phase: Phase; label: string; until: number }[] = [
  { phase: "lane", label: "라인전 (~15분)", until: LANE_PHASE_MIN },
  { phase: "mid", label: "중반 (15~25분)", until: 25 },
  { phase: "late", label: "후반 (25분~)", until: Infinity },
];

const phaseOf = (timestamp: number) => PHASES.find((p) => timestamp / 60_000 < p.until)!;

const ENEMIES = ["1명", "2명", "3명 이상", "포탑·미니언 등"] as const;

function enemiesLabel(n: number): (typeof ENEMIES)[number] {
  if (n === 0) return "포탑·미니언 등";
  if (n === 1) return "1명";
  return n === 2 ? "2명" : "3명 이상";
}

/** 협곡 좌표 대략 0~14800 */
const MAP_MAX = 14_800;

/** 협곡은 왼쪽 위-오른쪽 아래 대각선을 기준으로 대칭이다. 이 대각선으로 뒤집으면 진영만 바뀌고 봇 라인은 봇 라인으로 남는다 */
const mirror = ({ x, y }: { x: number; y: number }) => ({ x: MAP_MAX - y, y: MAP_MAX - x });

/** 여러 판의 데스를 시간대·관여 인원·구역별로 센다. */
export function deathPatterns(matches: MatchMetrics[]): DeathPatterns {
  const deaths = matches.flatMap((m) => m.deathEvents.map((d) => ({ d, teamId: m.teamId })));
  const count = (labels: readonly string[], pick: (i: (typeof deaths)[number]) => string): Bucket[] =>
    labels.map((label) => ({ label, count: deaths.filter((i) => pick(i) === label).length }));

  const zones = new Map<string, number>();
  for (const { d, teamId } of deaths) {
    if (!d.position) continue;
    const zone = mapZone(d.position, teamId);
    zones.set(zone, (zones.get(zone) ?? 0) + 1);
  }

  return {
    games: matches.length,
    deaths: deaths.length,
    byPhase: count(
      PHASES.map((p) => p.label),
      ({ d }) => phaseOf(d.timestamp).label,
    ),
    byEnemies: count(ENEMIES, ({ d }) => enemiesLabel(enemiesInvolved(d))),
    byZone: [...zones].map(([label, n]) => ({ label, count: n })).sort((a, b) => b.count - a.count),
    lostAfter: deaths.filter(({ d }) => d.lostAfter.length > 0).length,
    dots: deaths.flatMap(({ d, teamId }) => {
      if (!d.position) return [];
      const { x, y } = teamId === 100 ? d.position : mirror(d.position);
      return [{ x, y, phase: phaseOf(d.timestamp).phase }];
    }),
  };
}

/** 조건에 맞는 데스 수와, 그런 데스가 나온 판 수 */
export interface DeathTally {
  deaths: number;
  games: number;
}

/** 반복된 실수인지 가리려고, 데스를 그때 상황별로 몇 번·몇 판에서 나왔는지 센다. */
export function deathTallies(matches: MatchMetrics[]) {
  const tally = (test: (d: Death) => boolean): DeathTally => {
    const perGame = matches.map((m) => m.deathEvents.filter(test).length);
    return { deaths: perGame.reduce((a, b) => a + b, 0), games: perGame.filter((n) => n > 0).length };
  };
  const similarKiller = (d: Death) => killerFarAhead(d) === false;
  return {
    total: tally(() => true),
    before10Min: tally((d) => d.timestamp < 10 * 60_000),
    /** 크게 앞서지 않은 상대에게 죽은 데스 */
    similarKiller: tally(similarKiller),
    similarKillerOnEnemySide: tally((d) => similarKiller(d) && d.ownSide === false),
    /** 이미 크게 앞선 상대에게 죽은 데스 */
    farAheadKiller: tally((d) => killerFarAhead(d) === true),
    withAlliesDown: tally((d) => d.alliesDown.length > 0),
    lostObjectiveAfter: tally((d) => d.lostAfter.length > 0),
  };
}
