import { percent } from "@/lib/format";
import type { VerdictLane } from "@/lib/metrics/lane-gaps";
import type { LaneGapSummary } from "@/lib/metrics/lane-gap-stats";

const COLUMNS: [VerdictLane | "NONE", string][] = [
  ["TOP", "탑"],
  ["JUNGLE", "정글"],
  ["MIDDLE", "미드"],
  ["BOTTOM", "바텀"],
  ["NONE", "크게 벌어진 라인 없음"],
];

function LaneCountTable({
  label,
  rows,
  pick,
}: {
  label: string;
  rows: { label: string; summary: LaneGapSummary }[];
  pick: (s: LaneGapSummary) => LaneGapSummary["final"];
}) {
  return (
    <div className="table-scroll">
      <table className="lane-table role-table" aria-label={label}>
        <thead>
          <tr>
            <th />
            {COLUMNS.map(([key, name]) => (
              <th key={key}>{name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label: rowLabel, summary }) => (
            <tr key={rowLabel}>
              <th>
                {rowLabel} <span className="muted small">{summary.games}판</span>
              </th>
              {COLUMNS.map(([key]) => {
                const count = pick(summary)[key];
                return (
                  <td key={key}>
                    {count}{" "}
                    <span className="muted small">({summary.games > 0 ? percent(count / summary.games) : "-"})</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 진 판은 가장 크게 밀린 라인, 이긴 판은 가장 크게 앞선 라인을 라인전과 경기 끝으로 나눠 센다 */
export function LaneGapStatsView({ losses, wins }: { losses: LaneGapSummary; wins: LaneGapSummary }) {
  const rows = [
    { label: "패배 (가장 크게 밀린 라인)", summary: losses },
    { label: "승리 (가장 크게 앞선 라인)", summary: wins },
  ];
  return (
    <>
      <h3>라인전 (15분 골드)</h3>
      <LaneCountTable label="라인전 차이" rows={rows} pick={(s) => s.lanePhase} />
      <h3>경기 끝 (최종 골드)</h3>
      <LaneCountTable label="경기 끝 차이" rows={rows} pick={(s) => s.final} />
      <p className="muted small">
        바텀은 원딜+서폿 합입니다. 라인전에 밀려도 후반에 강해지는 챔피언이 있어 두 시점을 나눠 봅니다. 누구
        책임이었는지는 세지 않습니다.
      </p>
    </>
  );
}
