import Link from "next/link";
import { ConfigError, loadRiotId, type RiotId } from "@/lib/config";
import { minutesToClock, positionName, queueName, shortDateTime, signed } from "@/lib/format";
import { loadMyMatches } from "@/lib/matches";
import type { MatchMetrics } from "@/lib/metrics";
import { getDb } from "@/lib/server";
import { SyncButton } from "./sync-button";

export const dynamic = "force-dynamic";

export default function HomePage() {
  let riotId: RiotId;
  try {
    riotId = loadRiotId();
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    return (
      <main className="container">
        <h1>LoL Coach</h1>
        <p role="alert" className="error">
          {error.message}. <code>.env.example</code>을 참고해 <code>.env</code>를 채워 주세요.
        </p>
      </main>
    );
  }

  const matches = loadMyMatches(getDb(), riotId);

  return (
    <main className="container">
      <header className="page-header">
        <div>
          <h1>LoL Coach</h1>
          <p className="muted">
            {riotId.gameName}#{riotId.tagLine}
          </p>
        </div>
        <SyncButton />
      </header>

      {matches.length === 0 ? (
        <p className="empty">아직 저장된 경기가 없습니다. 동기화를 눌러 최근 경기를 받아 오세요.</p>
      ) : (
        <table className="match-table">
          <thead>
            <tr>
              <th>결과</th>
              <th>챔피언</th>
              <th>K / D / A</th>
              <th>CS/분</th>
              <th>10분 CS·골드</th>
              <th>시야/분</th>
              <th>경기</th>
            </tr>
          </thead>
          <tbody>
            {matches.map((m) => (
              <MatchRow key={m.matchId} m={m} />
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}

function MatchRow({ m }: { m: MatchMetrics }) {
  return (
    <tr className={m.win ? "win" : "loss"}>
      <td>
        <span className="badge">{m.win ? "승" : "패"}</span>
      </td>
      <td>
        <Link href={`/matches/${m.matchId}`}>{m.champion}</Link>
        <div className="muted small">
          {positionName(m.position)}
          {m.opponentChampion && ` vs ${m.opponentChampion}`}
        </div>
      </td>
      <td>
        {m.kills} / {m.deaths} / {m.assists}
        <div className="muted small">KDA {m.kda.toFixed(2)}</div>
      </td>
      <td>{m.csPerMin.toFixed(1)}</td>
      <td>{m.laneAt10 ? `${signed(m.laneAt10.cs)} · ${signed(m.laneAt10.gold)}` : "-"}</td>
      <td>{m.visionPerMin.toFixed(2)}</td>
      <td className="small">
        {queueName(m.queueId)} · {minutesToClock(m.durationMin)}
        <div className="muted">{shortDateTime(m.gameCreation)}</div>
      </td>
    </tr>
  );
}
