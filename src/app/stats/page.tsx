import { ConfigError, loadRiotId } from "@/lib/config";
import { percent } from "@/lib/format";
import { loadMyMatches } from "@/lib/matches";
import { aggregate, aggregateBy } from "@/lib/metrics/aggregate";
import { summarizeLaneGaps } from "@/lib/metrics/lane-gap-stats";
import { getDb } from "@/lib/server";
import { StatsTable } from "./stats-table";
import { LaneGapStatsView } from "./lane-gap-stats-view";

export const dynamic = "force-dynamic";

/** 최근 이만큼의 판으로 통계를 낸다. */
const STATS_GAMES = 200;

export default function StatsPage() {
  let matches;
  try {
    matches = loadMyMatches(getDb(), loadRiotId(), STATS_GAMES);
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    return (
      <main className="container">
        <h1>통계</h1>
        <p role="alert" className="error">
          {error.message}
        </p>
      </main>
    );
  }

  if (matches.length === 0) {
    return (
      <main className="container">
        <h1>통계</h1>
        <p className="empty">아직 저장된 경기가 없습니다.</p>
      </main>
    );
  }

  const all = aggregate(matches);
  return (
    <main className="container">
      <h1>통계</h1>
      <p className="muted">
        최근 {all.games}판 · {all.wins}승 {all.games - all.wins}패 ({percent(all.winRate)}) · KDA {all.kda.toFixed(2)} ·
        CS/분 {all.csPerMin.toFixed(1)}
      </p>

      <section>
        <h2>라인별 차이</h2>
        <LaneGapStatsView
          losses={summarizeLaneGaps(matches.filter((m) => !m.win))}
          wins={summarizeLaneGaps(matches.filter((m) => m.win))}
        />
      </section>

      <section>
        <h2>챔피언별</h2>
        <StatsTable label="챔피언" groups={aggregateBy(matches, (m) => m.champion)} />
      </section>

      <section>
        <h2>라인 상대별</h2>
        <StatsTable label="상대 챔피언" groups={aggregateBy(matches, (m) => m.opponentChampion)} />
      </section>
    </main>
  );
}
