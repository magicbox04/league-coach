import { minutesToClock, signed } from "@/lib/format";
import type { BotLaneAnalysis } from "@/lib/metrics";
import { CHAIN_WINDOW_MS, DUO_RANGE, type BotDeath, type CsWindow, type DuoReport } from "@/lib/metrics/bot-lane";

const FIRST_DOWN_NAMES: Record<BotDeath["firstDown"], string> = {
  ADC: "이 싸움에서 원딜이 먼저 죽음",
  SUPPORT: "이 싸움에서 서폿이 먼저 죽음",
  GANK: "갱",
};

const ROLE_NAMES = { ADC: "원딜", SUPPORT: "서폿" } as const;

/** 라인전 동안 바텀 듀오의 데스 순서·CS·와드. 누구 책임인지는 정하지 않는다 */
export function BotLaneView({ lane }: { lane: BotLaneAnalysis }) {
  return (
    <>
      <div className="table-scroll">
        <table className="lane-table role-table" aria-label="바텀 라인전">
          <thead>
            <tr>
              <th>팀</th>
              <th>원딜 · 서폿</th>
              <th>원딜 CS 차이</th>
              <th>서폿과 함께</th>
              <th>서폿 없을 때</th>
              <th>원딜 없을 때</th>
              <th>데스 (갱)</th>
              <th>서폿 와드 설치 · 제거</th>
            </tr>
          </thead>
          <tbody>
            <DuoRow label="우리" duo={lane.ally} />
            <DuoRow label="상대" duo={lane.enemy} />
          </tbody>
        </table>
      </div>
      {lane.ally.csSplit.supportAway.minutes.length > 0 && (
        <p className="small">
          우리 서폿이 원딜 곁에 없던 구간: {minuteRanges(lane.ally.csSplit.supportAway.minutes)} (이때 원딜 CS 차이{" "}
          {signed(lane.ally.csSplit.supportAway.csDiff)})
        </p>
      )}
      {lane.ally.deaths.length > 0 && (
        <ul className="zone-list" aria-label="우리 바텀 데스">
          {lane.ally.deaths.map((d) => (
            <li key={d.timestamp}>
              {minutesToClock(d.timestamp / 60_000)} {ROLE_NAMES[d.victim]}(
              {d.victim === "ADC" ? lane.ally.adc : lane.ally.support}) 사망
              {d.killer && <span className="muted"> ← {d.killer}</span>} · {FIRST_DOWN_NAMES[d.firstDown]}{" "}
              <span className="muted small">
                (레벨 {d.levels.adc}·{d.levels.support} vs {d.levels.enemyAdc}·{d.levels.enemySupport}, 코어{" "}
                {d.coreItems.adc.length}·{d.coreItems.support.length} vs {d.coreItems.enemyAdc.length}·
                {d.coreItems.enemySupport.length})
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="muted small">
        {lane.untilMin}분까지 봅니다. {CHAIN_WINDOW_MS / 1000}초 안에 이어진 데스는 한 싸움으로 보고, 정글·미드·탑이
        끼면 갱으로 셉니다. 원딜 CS 차이는 1분마다 찍히는 위치로 나눴습니다: 원딜·서폿이 {DUO_RANGE} 거리 안에 함께
        있었을 때, 원딜만 봇 쪽에 있고 서폿이 사망·귀환·로밍으로 떨어져 있었을 때, 원딜이 사망·귀환으로 라인에 없었을
        때. 위치가 1분 간격이라 대략적입니다. 누가 먼저
        죽었는지와 레벨·코어 아이템 수(우리 원딜·서폿 vs 상대 원딜·서폿)는 사실일 뿐, 누구 책임인지는 조합·레벨·아이템 타이밍·상성까지 봐야 알 수 있습니다.
      </p>
    </>
  );
}

function DuoRow({ label, duo }: { label: string; duo: DuoReport }) {
  const count = (pred: (d: BotDeath) => boolean) => duo.deaths.filter(pred).length;
  return (
    <tr>
      <th>{label}</th>
      <td>
        {duo.adc} · {duo.support}
      </td>
      <td>{signed(duo.adcCsDiff)}</td>
      <td>
        <Window w={duo.csSplit.together} />
      </td>
      <td>
        <Window w={duo.csSplit.supportAway} />
      </td>
      <td>
        <Window w={duo.csSplit.adcAway} />
      </td>
      <td>
        원딜 {count((d) => d.victim === "ADC")} · 서폿 {count((d) => d.victim === "SUPPORT")}{" "}
        <span className="muted">({count((d) => d.firstDown === "GANK")})</span>
      </td>
      <td>
        {duo.supportWardsPlaced} · {duo.supportWardsKilled}
      </td>
    </tr>
  );
}

/** CS 차이와 그 구간 길이 */
function Window({ w }: { w: CsWindow }) {
  return (
    <>
      {signed(w.csDiff)} <span className="muted small">({w.minutes.length}분)</span>
    </>
  );
}

/** 분 구간 번호를 시각 범위로: [7, 9, 10] → "6~7분, 8~10분" (m은 (m-1)분~m분 구간) */
function minuteRanges(minutes: number[]): string {
  const ranges: [number, number][] = [];
  for (const m of minutes) {
    const last = ranges.at(-1);
    if (last && m === last[1] + 1) last[1] = m;
    else ranges.push([m, m]);
  }
  return ranges.map(([a, b]) => `${a - 1}~${b}분`).join(", ");
}
