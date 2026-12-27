import { percent, positionName, signed } from "@/lib/format";
import type { LaneDiff, PlayerLine, RoleMatchup } from "@/lib/metrics";

/** 포지션별 우리 팀 대 상대 팀. 차이는 모두 (우리 - 상대) */
export function RoleTable({ roles }: { roles: RoleMatchup[] }) {
  return (
    <div className="table-scroll">
      <table className="lane-table role-table" aria-label="포지션별 비교">
        <thead>
          <tr>
            <th>포지션</th>
            <th>우리</th>
            <th>상대</th>
            <th>10분 골드</th>
            <th>15분 골드</th>
            <th>최종 골드</th>
            <th>딜 비중</th>
            <th>킬 관여</th>
            <th>15분 뒤 미니언</th>
            <th>시야 · 와드</th>
          </tr>
        </thead>
        <tbody>
          {roles.map((r) => (
            <tr key={r.position} className={r.isMe ? "me" : undefined}>
              <th>
                {positionName(r.position)}
                {r.isMe && <span className="muted small"> (나)</span>}
              </th>
              <td>
                <Player p={r.ally} />
              </td>
              <td>
                <Player p={r.enemy} />
              </td>
              <td>
                <Diff value={r.at10} />
              </td>
              <td>
                <Diff value={r.at15} />
              </td>
              <td>
                <Signed value={r.goldDiff} />
              </td>
              <td>
                {percent(r.ally.damageShare)} <span className="muted">/ {percent(r.enemy.damageShare)}</span>
              </td>
              <td>
                {percent(r.ally.killParticipation)} <span className="muted">/ {percent(r.enemy.killParticipation)}</span>
              </td>
              <td>
                <Share value={r.ally.lateMinionShare} />{" "}
                <span className="muted">
                  / <Share value={r.enemy.lateMinionShare} />
                </span>
              </td>
              <td>
                {r.ally.visionScore} · {r.ally.wardsPlaced}{" "}
                <span className="muted">
                  / {r.enemy.visionScore} · {r.enemy.wardsPlaced}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Player({ p }: { p: PlayerLine }) {
  return (
    <>
      {p.champion}{" "}
      <span className="muted small">
        {p.kills}/{p.deaths}/{p.assists}
      </span>
      {p.coreItems.length > 0 && (
        <div className="muted small core-items">
          {p.coreItems.map((i) => (i.minute === null ? i.name : `${i.name} ${i.minute}분`)).join(" · ")}
        </div>
      )}
    </>
  );
}

function Share({ value }: { value: number | null }) {
  return <>{value === null ? "-" : percent(value)}</>;
}

function Diff({ value }: { value: LaneDiff | null }) {
  return value ? <Signed value={value.gold} /> : <span className="muted">-</span>;
}

function Signed({ value }: { value: number }) {
  return <span className={value > 0 ? "plus" : value < 0 ? "minus" : undefined}>{signed(value)}</span>;
}
