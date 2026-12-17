import { minutesToClock, signed } from "@/lib/format";
import type { BotLaneAnalysis } from "@/lib/metrics";
import { CHAIN_WINDOW_MS, CS_PER_DEATH, type BotDeath, type DuoReport } from "@/lib/metrics/bot-lane";

export const BLAME_NAMES: Record<DuoReport["blame"], string> = {
  ADC: "원딜 책임",
  SUPPORT: "서폿 책임",
  BOTH: "둘 다",
  EVEN: "뚜렷하지 않음",
};

const OWNER_NAMES: Record<BotDeath["owner"], string> = {
  ADC: "원딜이 먼저 무너짐",
  SUPPORT: "서폿이 먼저 무너짐",
  GANK: "갱",
};

const ROLE_NAMES = { ADC: "원딜", SUPPORT: "서폿" } as const;

/** 라인전 동안 바텀 듀오의 데스 순서·CS·와드와 원딜/서폿 책임 */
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
              <th>그중 서폿 없을 때</th>
              <th>데스 (갱)</th>
              <th>서폿 와드 설치 · 제거</th>
              <th>책임 원딜 / 서폿</th>
              <th>판정</th>
            </tr>
          </thead>
          <tbody>
            <DuoRow label="우리" duo={lane.ally} />
            <DuoRow label="상대" duo={lane.enemy} />
          </tbody>
        </table>
      </div>
      {lane.ally.deaths.length > 0 && (
        <ul className="zone-list" aria-label="우리 바텀 데스">
          {lane.ally.deaths.map((d) => (
            <li key={d.timestamp}>
              {minutesToClock(d.timestamp / 60_000)} {ROLE_NAMES[d.victim]}(
              {d.victim === "ADC" ? lane.ally.adc : lane.ally.support}) 사망
              {d.killer && <span className="muted"> ← {d.killer}</span>} · {OWNER_NAMES[d.owner]}
            </li>
          ))}
        </ul>
      )}
      <p className="muted small">
        {lane.untilMin}분까지 봅니다. {CHAIN_WINDOW_MS / 1000}초 안에 이어진 데스는 한 싸움으로 보고 먼저 죽은
        쪽 책임으로, 정글·미드·탑이 끼면 갱으로 셉니다. 서폿이 먼저 죽은 뒤 2분 동안 벌어진 원딜 CS 차이는 서폿
        몫입니다. 책임 점수는 데스 1 = 1, CS {CS_PER_DEATH}개 = 1.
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
      <td>{signed(duo.csDiffWhileSupportDown)}</td>
      <td>
        원딜 {count((d) => d.victim === "ADC")} · 서폿 {count((d) => d.victim === "SUPPORT")}{" "}
        <span className="muted">({count((d) => d.owner === "GANK")})</span>
      </td>
      <td>
        {duo.supportWardsPlaced} · {duo.supportWardsKilled}
      </td>
      <td>
        {duo.fault.adc.toFixed(1)} / {duo.fault.support.toFixed(1)}
      </td>
      <td>
        <strong>{BLAME_NAMES[duo.blame]}</strong>
      </td>
    </tr>
  );
}
