import type { MatchDto, TimelineDto } from "@/lib/riot/types";
import { lostWithin, type ObjectiveEvent } from "./objectives";

/** 데스 뒤 이만큼 안에 상대가 가져간 것을 "데스 뒤 잃은 것"으로 본다 */
export const LOST_AFTER_DEATH_MS = 60_000;

export interface Death {
  /** 경기 시작부터 ms */
  timestamp: number;
  position: { x: number; y: number } | null;
  /** 포탑·미니언 등 챔피언이 아닌 처형이면 null */
  killerChampion: string | null;
  assistChampions: string[];
  /** 이 데스 뒤 1분 안에 상대가 가져간 오브젝트·건물 */
  lostAfter: string[];
}

/** participantId가 죽은 CHAMPION_KILL 이벤트를 시간순으로. */
export function deathsOf(
  match: MatchDto,
  timeline: TimelineDto,
  participantId: number,
  objectives: ObjectiveEvent[] = [],
): Death[] {
  const champion = new Map(match.info.participants.map((p) => [p.participantId, p.championName]));
  return timeline.info.frames
    .flatMap((frame) => frame.events)
    .filter((e) => e.type === "CHAMPION_KILL" && e.victimId === participantId)
    .sort((a, b) => a.timestamp - b.timestamp)
    .map((e) => ({
      timestamp: e.timestamp,
      position: e.position ?? null,
      killerChampion: champion.get(e.killerId ?? 0) ?? null,
      assistChampions: (e.assistingParticipantIds ?? []).flatMap((id) => champion.get(id) ?? []),
      lostAfter: lostWithin(objectives, e.timestamp, LOST_AFTER_DEATH_MS),
    }));
}
