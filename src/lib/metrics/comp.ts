import type { MatchDto, MatchParticipant } from "@/lib/riot/types";
import { POSITIONS } from "./roles";

/** 한 팀 조합을 이 판 기록으로 본 사실. 유불리 판단은 AI가 한다 */
export interface TeamComp {
  /** 탑·정글·미드·원딜·서폿 순 (포지션 없는 모드면 참가 순) */
  champions: string[];
  /** 챔피언에게 준 피해 중 물리·마법·고정 비율 (0~1) */
  damageMix: { physical: number; magic: number; true: number };
  /** 다른 챔피언에게 건 CC 시간 합(초) */
  ccSeconds: number;
  /** 받은 피해 + 줄인 피해 합. 앞에서 얼마나 버텼나 */
  damageAbsorbed: number;
}

const positionOrder = (p: MatchParticipant) => {
  const i = POSITIONS.indexOf(p.teamPosition as (typeof POSITIONS)[number]);
  return i === -1 ? POSITIONS.length + p.participantId : i;
};

function teamComp(players: MatchParticipant[]): TeamComp {
  const sum = (pick: (p: MatchParticipant) => number) => players.reduce((acc, p) => acc + pick(p), 0);
  const physical = sum((p) => p.physicalDamageDealtToChampions);
  const magic = sum((p) => p.magicDamageDealtToChampions);
  const trueDamage = sum((p) => p.trueDamageDealtToChampions);
  const total = physical + magic + trueDamage;
  const share = (n: number) => (total > 0 ? n / total : 0);
  return {
    champions: [...players].sort((a, b) => positionOrder(a) - positionOrder(b)).map((p) => p.championName),
    damageMix: { physical: share(physical), magic: share(magic), true: share(trueDamage) },
    ccSeconds: sum((p) => p.timeCCingOthers),
    damageAbsorbed: sum((p) => p.totalDamageTaken + p.damageSelfMitigated),
  };
}

/** 우리 팀과 상대 팀의 조합 기록 */
export function teamComps(match: MatchDto, me: MatchParticipant): { ally: TeamComp; enemy: TeamComp } {
  const players = match.info.participants;
  return {
    ally: teamComp(players.filter((p) => p.teamId === me.teamId)),
    enemy: teamComp(players.filter((p) => p.teamId !== me.teamId)),
  };
}
