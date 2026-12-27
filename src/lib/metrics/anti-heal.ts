import type { ItemCatalog } from "@/lib/riot/items";
import type { MatchDto, MatchParticipant, TimelineDto } from "@/lib/riot/types";
import { itemHistory } from "./items";

export interface HealLine {
  champion: string;
  /** 정글러의 heal은 정글 몬스터를 잡으며 얻은 회복이 섞여 다른 포지션보다 늘 크다 */
  jungler: boolean;
  /** 흡혈·자가 회복·아군 회복을 모두 더한 회복량 */
  heal: number;
  /** 그중 아군에게 준 회복 */
  healOnTeammates: number;
  /** 아군에게 씌운 보호막 (치감으로 줄지 않는다) */
  shieldOnTeammates: number;
}

export interface AntiHealPurchase {
  champion: string;
  /** 처음 산 치감 아이템 (하위 아이템 포함) */
  item: string;
  /** 산 시각(분, 소수 첫째 자리) */
  minute: number;
}

export interface TeamHealing {
  /** 회복량 많은 순 */
  healing: HealLine[];
  /** 치감 아이템을 산 선수, 산 순서대로. 아무도 안 샀으면 빈 배열 */
  antiHeal: AntiHealPurchase[];
}

function teamHealing(players: MatchParticipant[], timeline: TimelineDto, catalog: ItemCatalog): TeamHealing {
  const healing = players
    .map((p) => ({
      champion: p.championName,
      jungler: p.teamPosition === "JUNGLE",
      heal: p.totalHeal,
      healOnTeammates: p.totalHealsOnTeammates,
      shieldOnTeammates: p.totalDamageShieldedOnTeammates,
    }))
    .sort((a, b) => b.heal - a.heal);
  const antiHeal = players
    .flatMap((p) => {
      const first = itemHistory(timeline, p.participantId, catalog, (i) => i.antiHeal)[0];
      return first ? [{ champion: p.championName, item: first.name, minute: Math.round(first.at / 6_000) / 10 }] : [];
    })
    .sort((a, b) => a.minute - b.minute);
  return { healing, antiHeal };
}

/** 양 팀의 회복량과 치감 아이템 구매 기록. 아이템 정보가 없으면 null */
export function antiHealReport(
  match: MatchDto,
  timeline: TimelineDto,
  me: MatchParticipant,
  catalog?: ItemCatalog,
): { ally: TeamHealing; enemy: TeamHealing } | null {
  if (!catalog) return null;
  const team = (mine: boolean) =>
    teamHealing(
      match.info.participants.filter((p) => (p.teamId === me.teamId) === mine),
      timeline,
      catalog,
    );
  return { ally: team(true), enemy: team(false) };
}
