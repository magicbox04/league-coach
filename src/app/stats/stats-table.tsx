import { percent, signed } from "@/lib/format";
import type { GroupStats } from "@/lib/metrics/aggregate";

/** 그룹별 평균 지표 표. 판 수가 많은 순으로 받는다. */
export function StatsTable({ label, groups }: { label: string; groups: GroupStats[] }) {
  return (
    <table className="match-table stats-table" aria-label={label}>
      <thead>
        <tr>
          <th>{label}</th>
          <th>판</th>
          <th>승률</th>
          <th>KDA</th>
          <th>평균 데스</th>
          <th>CS/분</th>
          <th>10분 CS·골드</th>
          <th>시야/분</th>
        </tr>
      </thead>
      <tbody>
        {groups.map(({ key, stats: s }) => (
          <tr key={key}>
            <td>{key}</td>
            <td>{s.games}</td>
            <td>
              {percent(s.winRate)} <span className="muted small">({s.wins}승 {s.games - s.wins}패)</span>
            </td>
            <td>{s.kda.toFixed(2)}</td>
            <td>{s.avgDeaths.toFixed(1)}</td>
            <td>{s.csPerMin.toFixed(1)}</td>
            <td>
              {s.csDiff10 !== null && s.goldDiff10 !== null
                ? `${signed(s.csDiff10, 1)} · ${signed(s.goldDiff10)}`
                : "-"}
            </td>
            <td>{s.visionPerMin.toFixed(2)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
