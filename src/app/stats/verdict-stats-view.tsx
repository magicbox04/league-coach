import { percent } from "@/lib/format";
import type { VerdictSummary } from "@/lib/metrics/verdict-stats";

type Row = { label: string; summary: VerdictSummary };

function Cell({ count, total }: { count: number; total: number }) {
  return (
    <td>
      {count} <span className="muted small">({total > 0 ? percent(count / total) : "-"})</span>
    </td>
  );
}

function CountTable<K extends string>({
  label,
  rows,
  columns,
  pick,
  total,
}: {
  label: string;
  rows: Row[];
  columns: [K, string][];
  pick: (s: VerdictSummary) => Record<K, number>;
  total: (s: VerdictSummary) => number;
}) {
  return (
    <div className="table-scroll">
      <table className="lane-table role-table" aria-label={label}>
        <thead>
          <tr>
            <th />
            {columns.map(([key, name]) => (
              <th key={key}>{name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label: rowLabel, summary }) => (
            <tr key={rowLabel}>
              <th>
                {rowLabel} <span className="muted small">{total(summary)}판</span>
              </th>
              {columns.map(([key]) => (
                <Cell key={key} count={pick(summary)[key]} total={total(summary)} />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 진 판·이긴 판마다 숫자 판정을 모아 보여 준다 */
export function VerdictStatsView({ losses, wins }: { losses: VerdictSummary; wins: VerdictSummary }) {
  const rows: Row[] = [
    { label: "패배", summary: losses },
    { label: "승리", summary: wins },
  ];
  const games = (s: VerdictSummary) => s.games;
  const botDecided = (s: VerdictSummary) => s.decisiveLane.BOTTOM;
  const myBot = (s: VerdictSummary) => s.myBotGames;
  return (
    <>
      <h3>승패에 누가 더 영향을 줬나</h3>
      <CountTable
        label="승패 영향"
        rows={rows}
        columns={[
          ["me", "내 몫이 컸음"],
          ["team", "팀원 몫이 컸음"],
          ["both", "비슷"],
        ]}
        pick={(s) => s.impact}
        total={games}
      />

      <h3>승부를 가른 라인</h3>
      <CountTable
        label="승부를 가른 라인"
        rows={rows}
        columns={[
          ["TOP", "탑"],
          ["JUNGLE", "정글"],
          ["MIDDLE", "미드"],
          ["BOTTOM", "바텀"],
          ["NONE", "차이 없음"],
        ]}
        pick={(s) => s.decisiveLane}
        total={games}
      />

      {rows.some((r) => botDecided(r.summary) > 0) && (
        <>
          <h3>바텀이 승부를 가른 판: 원딜 차이? 서폿 차이?</h3>
          <CountTable
            label="바텀 차이"
            rows={rows}
            columns={[
              ["ADC", "원딜 차이"],
              ["SUPPORT", "서폿 차이"],
              ["BOTH", "둘 다"],
            ]}
            pick={(s) => s.botLaneGap}
            total={botDecided}
          />
        </>
      )}

      {rows.some((r) => myBot(r.summary) > 0) && (
        <>
          <h3>내가 바텀일 때 라인전 책임 (15분까지)</h3>
          <CountTable
            label="내 바텀 라인전 책임"
            rows={rows}
            columns={[
              ["ADC", "원딜 책임"],
              ["SUPPORT", "서폿 책임"],
              ["BOTH", "둘 다"],
              ["EVEN", "뚜렷하지 않음"],
            ]}
            pick={(s) => s.myBotLaneBlame}
            total={myBot}
          />
        </>
      )}
      <p className="muted small">
        판마다 15분 골드 차이와 바텀 라인전 분석으로 낸 숫자 판정을 셉니다. 진 판에서 바텀이 밀렸으면 원딜/서폿 차이는
        데스 순서와 CS 손해로 본 책임을 따릅니다.
      </p>
    </>
  );
}
