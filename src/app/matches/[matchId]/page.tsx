import Link from "next/link";
import { notFound } from "next/navigation";
import { loadRiotId } from "@/lib/config";
import { getCoaching } from "@/lib/db/repository";
import { ensureMatchItemCatalog } from "@/lib/item-catalog";
import { minutesToClock, positionName, queueName, shortDateTime, signed } from "@/lib/format";
import { loadMyAverage, loadMyMatch } from "@/lib/matches";
import type { LaneDiff } from "@/lib/metrics";
import { numberVerdict } from "@/lib/metrics/verdict";
import { getDb } from "@/lib/server";
import { AiRequestButton } from "../../ai-request-button";
import { CoachingView } from "./coaching-view";
import { DeathMap } from "./death-map";
import { GoldLeadChart } from "./gold-lead-chart";
import { NumberVerdictView, VERDICT_NOTE } from "./number-verdict-view";
import { BotLaneView } from "./bot-lane-view";
import { RoleTable } from "./role-table";

export const dynamic = "force-dynamic";

export default async function MatchPage({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  const db = getDb();
  const riotId = loadRiotId();
  // 이 판 패치의 아이템 정보가 없으면 Data Dragon에서 한 번 받아 둔다
  await ensureMatchItemCatalog(db, matchId);
  const m = loadMyMatch(db, riotId, matchId);
  if (!m) notFound();
  const coaching = getCoaching(db, matchId);
  const avg = loadMyAverage(db, riotId);
  const verdict = numberVerdict(m.roles, m.win);

  return (
    <main className="container">
      <p>
        <Link href="/">← 경기 목록</Link>
      </p>

      <header className={`match-header ${m.win ? "win" : "loss"}`}>
        <h1>
          <span className="badge">{m.win ? "승리" : "패배"}</span> {m.champion}
          {m.opponentChampion && <span className="muted"> vs {m.opponentChampion}</span>}
        </h1>
        <p className="muted">
          {positionName(m.position)} · {queueName(m.queueId)} · {minutesToClock(m.durationMin)} ·{" "}
          {shortDateTime(m.gameCreation)}
        </p>
      </header>

      <section className="stats" aria-label="요약">
        <Stat
          label="K / D / A"
          value={`${m.kills} / ${m.deaths} / ${m.assists}`}
          sub={`KDA ${m.kda.toFixed(2)}`}
          compare={avg && { average: avg.kda, value: m.kda, digits: 2 }}
        />
        <Stat
          label="CS"
          value={String(m.cs)}
          sub={`분당 ${m.csPerMin.toFixed(1)}`}
          compare={avg && { average: avg.csPerMin, value: m.csPerMin, digits: 1 }}
        />
        <Stat
          label="시야 점수"
          value={String(m.visionScore)}
          sub={`분당 ${m.visionPerMin.toFixed(2)}`}
          compare={avg && { average: avg.visionPerMin, value: m.visionPerMin, digits: 2 }}
        />
      </section>
      {avg && <p className="muted small">평균은 최근 {avg.games}판 기준입니다 (이 판 포함).</p>}

      {verdict && (
        <section>
          <h2>누구 차이였나</h2>
          <NumberVerdictView v={verdict} win={m.win} />
          <p className="muted small">{VERDICT_NOTE}</p>
        </section>
      )}

      <section>
        <h2>AI 코칭</h2>
        {coaching ? <CoachingView stored={coaching} win={m.win} /> : <AiRequestButton url={`/api/matches/${m.matchId}/coach`} label="AI 코칭 받기" />}
      </section>

      <section>
        <h2>라인전</h2>
        {m.opponentChampion ? (
          <table className="lane-table">
            <thead>
              <tr>
                <th>시점</th>
                <th>CS 차이</th>
                <th>골드 차이</th>
                <th>XP 차이</th>
              </tr>
            </thead>
            <tbody>
              <LaneRow label="10분" diff={m.laneAt10} />
              <LaneRow label="15분" diff={m.laneAt15} />
              {avg && avg.csDiff10 !== null && avg.goldDiff10 !== null && (
                <tr className="muted">
                  <th>내 평균 10분</th>
                  <td>{signed(avg.csDiff10, 1)}</td>
                  <td>{signed(avg.goldDiff10)}</td>
                  <td>-</td>
                </tr>
              )}
            </tbody>
          </table>
        ) : (
          <p className="muted">라인 상대가 없는 모드입니다.</p>
        )}
        <p className="muted small">모두 나 - {m.opponentChampion ?? "상대"} 기준입니다.</p>
      </section>

      {m.roles.length > 0 && (
        <section>
          <h2>포지션별 비교</h2>
          <RoleTable roles={m.roles} />
          <p className="muted small">
            골드 차이는 우리 - 상대, 딜 비중·킬 관여·시야는 우리 / 상대입니다. 시야 · 와드는 시야 점수 · 와드 설치 수.
          </p>
        </section>
      )}

      {m.botLane && (
        <section>
          <h2>바텀 라인전</h2>
          <BotLaneView lane={m.botLane} />
        </section>
      )}

      <section>
        <h2>골드 리드</h2>
        <GoldLeadChart data={m.goldLead} hasOpponent={m.opponentChampion !== null} />
      </section>

      <section>
        <h2>데스 {m.deathEvents.length}회</h2>
        {m.deathEvents.length === 0 ? (
          <p className="muted">한 번도 죽지 않았습니다.</p>
        ) : (
          <div className="deaths">
            <ol className="death-list">
              {m.deathEvents.map((d) => (
                <li key={d.timestamp}>
                  <strong>{minutesToClock(d.timestamp / 60_000)}</strong> {d.killerChampion ?? "포탑·미니언 등"}
                  {d.assistChampions.length > 0 && (
                    <span className="muted"> (도움: {d.assistChampions.join(", ")})</span>
                  )}
                </li>
              ))}
            </ol>
            <DeathMap deaths={m.deathEvents} />
          </div>
        )}
      </section>
    </main>
  );
}

interface Compare {
  value: number;
  average: number;
  digits: number;
}

function Stat({ label, value, sub, compare }: { label: string; value: string; sub: string; compare?: Compare }) {
  const diff = compare && compare.value - compare.average;
  return (
    <div className="stat">
      <div className="muted small">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="muted small">{sub}</div>
      {compare && diff !== undefined && (
        <div className="small">
          <span className="muted">내 평균 {compare.average.toFixed(compare.digits)} </span>
          <span className={diff > 0 ? "plus" : diff < 0 ? "minus" : "muted"}>({signed(diff, compare.digits)})</span>
        </div>
      )}
    </div>
  );
}

function LaneRow({ label, diff }: { label: string; diff: LaneDiff | null }) {
  if (!diff) {
    return (
      <tr>
        <th>{label}</th>
        <td colSpan={3} className="muted">
          경기가 그 전에 끝났습니다.
        </td>
      </tr>
    );
  }
  return (
    <tr>
      <th>{label}</th>
      {[diff.cs, diff.gold, diff.xp].map((v, i) => (
        <td key={i} className={v > 0 ? "plus" : v < 0 ? "minus" : undefined}>
          {signed(v)}
        </td>
      ))}
    </tr>
  );
}
