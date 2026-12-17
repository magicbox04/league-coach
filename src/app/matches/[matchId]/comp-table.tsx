import { percent } from "@/lib/format";
import type { TeamComp } from "@/lib/metrics";

/** 양 팀 조합의 이 판 기록. 유불리는 AI 코칭이 판단한다 */
export function CompTable({ ally, enemy }: { ally: TeamComp; enemy: TeamComp }) {
  return (
    <table className="lane-table" aria-label="조합">
      <thead>
        <tr>
          <th>팀</th>
          <th>챔피언</th>
          <th>딜 구성 (물리 · 마법 · 고정)</th>
          <th>CC 시간</th>
          <th>버틴 피해</th>
        </tr>
      </thead>
      <tbody>
        <CompRow label="우리" comp={ally} />
        <CompRow label="상대" comp={enemy} />
      </tbody>
    </table>
  );
}

function CompRow({ label, comp }: { label: string; comp: TeamComp }) {
  const { physical, magic, true: trueDamage } = comp.damageMix;
  return (
    <tr>
      <th>{label}</th>
      <td>{comp.champions.join(" · ")}</td>
      <td>
        {percent(physical)} · {percent(magic)} · {percent(trueDamage)}
      </td>
      <td>{comp.ccSeconds}초</td>
      <td>{comp.damageAbsorbed.toLocaleString("ko-KR")}</td>
    </tr>
  );
}
