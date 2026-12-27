import type { TeamHealing } from "@/lib/metrics";

/** 회복량 상위 몇 명까지 보여 줄까 */
const TOP = 3;

const num = (n: number) => n.toLocaleString("ko-KR");

/** 양 팀 회복량과 치감 아이템 구매. 누가 치감을 갔어야 했는지는 AI 코칭이 판단한다 */
export function HealingTable({ ally, enemy }: { ally: TeamHealing; enemy: TeamHealing }) {
  return (
    <table className="lane-table" aria-label="회복 견제">
      <thead>
        <tr>
          <th>팀</th>
          <th>회복량 상위 (아군 회복 · 아군 보호막)</th>
          <th>치감 아이템</th>
        </tr>
      </thead>
      <tbody>
        <HealingRow label="우리" team={ally} />
        <HealingRow label="상대" team={enemy} />
      </tbody>
    </table>
  );
}

function HealingRow({ label, team }: { label: string; team: TeamHealing }) {
  return (
    <tr>
      <th>{label}</th>
      <td>
        {team.healing.slice(0, TOP).map((h) => (
          <div key={h.champion}>
            {h.champion} {num(h.heal)}
            {h.jungler && <span className="muted small"> 정글링 포함</span>}
            {(h.healOnTeammates > 0 || h.shieldOnTeammates > 0) && (
              <span className="muted small">
                {" "}
                ({num(h.healOnTeammates)} · {num(h.shieldOnTeammates)})
              </span>
            )}
          </div>
        ))}
      </td>
      <td>
        {team.antiHeal.length === 0 ? (
          <span className="minus">아무도 안 감</span>
        ) : (
          team.antiHeal.map((a) => (
            <div key={a.champion}>
              {a.champion} {a.item} ({a.minute}분)
            </div>
          ))
        )}
      </td>
    </tr>
  );
}
