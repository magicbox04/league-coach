import { signed } from "@/lib/format";
import type { WinLossRow } from "@/lib/metrics/win-loss";

/** 이긴 판과 진 판의 내 지표 평균. 진 판이 나쁜 쪽이면 차이를 빨갛게 */
export function WinLossTable({ rows }: { rows: WinLossRow[] }) {
  return (
    <table className="lane-table" aria-label="이긴 판과 진 판 비교">
      <thead>
        <tr>
          <th>지표</th>
          <th>이긴 판</th>
          <th>진 판</th>
          <th>차이 (진 판 - 이긴 판)</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          // 보이는 자릿수로 반올림해야 "+0.0"이 색칠되지 않는다
          const diff = r.wins !== null && r.losses !== null ? Number((r.losses - r.wins).toFixed(r.digits)) : null;
          const worse = diff !== null && (r.higherIsBetter ? diff < 0 : diff > 0);
          return (
            <tr key={r.label}>
              <th>{r.label}</th>
              <td>{r.wins === null ? "-" : r.wins.toFixed(r.digits)}</td>
              <td>{r.losses === null ? "-" : r.losses.toFixed(r.digits)}</td>
              <td className={diff === null || diff === 0 ? "muted" : worse ? "minus" : "plus"}>
                {diff === null ? "-" : signed(diff, r.digits)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
