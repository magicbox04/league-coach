import type { MatchDto, TimelineDto, TimelineEvent } from "@/lib/riot/types";
import { levelAt } from "./lane";
import { lostWithin, type ObjectiveEvent } from "./objectives";
import { onOwnSide } from "./zone";

/** 데스 뒤 이만큼 안에 상대가 가져간 것을 "데스 뒤 잃은 것"으로 본다 */
export const LOST_AFTER_DEATH_MS = 60_000;

/** 이 시간·거리 안에서 죽은 아군은 같은 싸움에서 함께 죽었다고 본다 */
const SAME_FIGHT_MS = 15_000;
const SAME_FIGHT_RANGE = 3_000;

export interface Death {
  /** 경기 시작부터 ms */
  timestamp: number;
  position: { x: number; y: number } | null;
  /** 포탑·미니언 등 챔피언이 아닌 처형이면 null */
  killerChampion: string | null;
  assistChampions: string[];
  /** 이 데스 뒤 1분 안에 상대가 가져간 오브젝트·건물 */
  lostAfter: string[];
  /** 앞뒤 15초 안에 근처에서 함께 죽은 아군. 비어 있어도 혼자였다는 뜻은 아니다 (살아 있던 아군은 알 수 없다) */
  alliesDown: string[];
  /** 우리 진영 쪽 절반에서 죽었나. 위치가 없으면 null */
  ownSide: boolean | null;
  /** 죽인 챔피언이 나보다 앞선 골드(직전 1분 기록)와 레벨. 챔피언이 아니면 null */
  killerLead: { gold: number; level: number } | null;
}

/** 죽인 상대가 이만큼 앞섰으면 실력보다 이미 벌어진 성장 차이로 본다 */
const FAR_AHEAD_GOLD = 1_500;
const FAR_AHEAD_LEVEL = 2;

/** 죽인 상대가 나보다 크게 앞서 있었나. 챔피언에게 죽은 게 아니거나 기록이 없으면 null */
export const killerFarAhead = ({ killerLead }: Death): boolean | null =>
  killerLead && (killerLead.gold >= FAR_AHEAD_GOLD || killerLead.level >= FAR_AHEAD_LEVEL);

/** participantId가 죽은 CHAMPION_KILL 이벤트를 시간순으로. */
export function deathsOf(
  match: MatchDto,
  timeline: TimelineDto,
  participantId: number,
  objectives: ObjectiveEvent[] = [],
): Death[] {
  const champion = new Map(match.info.participants.map((p) => [p.participantId, p.championName]));
  const teamOf = new Map(match.info.participants.map((p) => [p.participantId, p.teamId]));
  const myTeam = teamOf.get(participantId)!;
  const kills = timeline.info.frames.flatMap((frame) => frame.events).filter((e) => e.type === "CHAMPION_KILL");

  const alliesDown = (death: TimelineEvent) =>
    kills
      .filter(
        (k) =>
          k.victimId !== participantId &&
          teamOf.get(k.victimId ?? 0) === myTeam &&
          Math.abs(k.timestamp - death.timestamp) <= SAME_FIGHT_MS &&
          k.position &&
          death.position &&
          Math.hypot(k.position.x - death.position.x, k.position.y - death.position.y) <= SAME_FIGHT_RANGE,
      )
      .flatMap((k) => champion.get(k.victimId ?? 0) ?? []);

  const killerLead = ({ killerId, timestamp }: TimelineEvent): Death["killerLead"] => {
    const frames = timeline.info.frames.findLast((f) => f.timestamp <= timestamp)?.participantFrames;
    const [mine, theirs] = [frames?.[participantId], frames?.[killerId ?? 0]];
    if (!killerId || !mine || !theirs) return null;
    return {
      gold: theirs.totalGold - mine.totalGold,
      level: levelAt(timeline, killerId, timestamp) - levelAt(timeline, participantId, timestamp),
    };
  };

  return kills
    .filter((e) => e.victimId === participantId)
    .sort((a, b) => a.timestamp - b.timestamp)
    .map((e) => ({
      timestamp: e.timestamp,
      position: e.position ?? null,
      killerChampion: champion.get(e.killerId ?? 0) ?? null,
      assistChampions: (e.assistingParticipantIds ?? []).flatMap((id) => champion.get(id) ?? []),
      lostAfter: lostWithin(objectives, e.timestamp, LOST_AFTER_DEATH_MS),
      alliesDown: alliesDown(e),
      ownSide: e.position ? onOwnSide(e.position, myTeam) : null,
      killerLead: killerLead(e),
    }));
}
