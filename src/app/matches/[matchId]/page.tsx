import Link from "next/link";
import { notFound } from "next/navigation";
import { loadRiotId } from "@/lib/config";
import { isOutdated } from "@/lib/coach/service";
import { getCoaching } from "@/lib/db/repository";
import { ensureMatchItemCatalog } from "@/lib/item-catalog";
import { minutesToClock, positionName, queueName, shortDateTime, signed } from "@/lib/format";
import { loadMyAverage, loadMyMatch } from "@/lib/matches";
import type { LaneDiff } from "@/lib/metrics";
import { laneGaps } from "@/lib/metrics/lane-gaps";
import { getDb } from "@/lib/server";
import { AiRequestButton } from "../../ai-request-button";
import { CoachingView } from "./coaching-view";
import { CompTable } from "./comp-table";
import { DeathMap } from "./death-map";
import { GoldLeadChart } from "./gold-lead-chart";
import { HealingTable } from "./healing-table";
import { LANE_GAPS_NOTE, LaneGapsView } from "./lane-gaps-view";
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
  const gaps = laneGaps(m.roles, m.win);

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

      {gaps && (
        <section>
          <h2>라인별 차이</h2>
          <LaneGapsView gaps={gaps} win={m.win} />
          <p className="muted small">{LANE_GAPS_NOTE}</p>
        </section>
      )}

      <section>
        <h2>AI 코칭</h2>
        {coaching && isOutdated(coaching) && (
          <div className="notice small">
            <p>예전 판정 기준으로 만든 코칭입니다. 다시 분석하면 지금 기준으로 새로 받습니다 (한 번 요청 비용이 듭니다).</p>
            <AiRequestButton url={`/api/matches/${m.matchId}/coach`} label="다시 분석" />
          </div>
        )}
        {coaching ? (
          <CoachingView stored={coaching} win={m.win} />
        ) : (
          <AiRequestButton url={`/api/matches/${m.matchId}/coach`} label="AI 코칭 받기" />
        )}
      </section>

      <section>
        <h2>다시 볼 장면</h2>
        {m.scenes.length === 0 ? (
          <p className="muted">크게 손해 본 장면이 없습니다.</p>
        ) : (
          <ol className="scene-list" aria-label="다시 볼 장면">
            {m.scenes.map((s) => (
              <li key={s.start}>
                <strong>{minutesToClock(s.start / 60_000)}부터</strong> {s.reasons.join(" · ")}
              </li>
            ))}
          </ol>
        )}
        <p className="muted small">
          내 데스, 상대가 가져간 오브젝트·포탑, 1분 사이 크게 줄어든 팀 골드를 묶어 손해가 컸던 장면을 최대 5개 골랐습니다.
          리플레이에서 이 시각으로 넘겨 보세요.
        </p>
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

      <section>
        <h2>조합</h2>
        <CompTable ally={m.comps.ally} enemy={m.comps.enemy} />
        <p className="muted small">
          이 판 기록입니다. 버틴 피해는 받은 피해 + 방어력·보호막으로 줄인 피해. 이니시·상성·강해지는 시점 같은 조합 유불리는
          숫자로 나오지 않아 AI 코칭이 판단합니다.
        </p>
      </section>

      {m.healing && (
        <section>
          <h2>회복 견제</h2>
          <HealingTable ally={m.healing.ally} enemy={m.healing.enemy} />
          <p className="muted small">
            회복량은 흡혈·자가 회복·아군 회복을 모두 더한 값이고, 정글러는 몬스터를 잡으며 얻은 회복도 들어가 크게 나옵니다. 보호막은 치감으로 줄지 않습니다. 치감 아이템은 처음 산
            것(처형인의 대검·망각의 구 같은 하위 아이템 포함)과 시각입니다. 누가 갔어야 했는지는 AI 코칭이 판단합니다.
          </p>
        </section>
      )}

      {m.roles.length > 0 && (
        <section>
          <h2>포지션별 비교</h2>
          <RoleTable roles={m.roles} />
          <p className="muted small">
            골드 차이는 우리 - 상대, 딜 비중·킬 관여·미니언·시야는 우리 / 상대입니다. 15분 뒤 미니언은 팀이 먹은 라인 미니언 중 비중. 시야 · 와드는 시야 점수 · 와드 설치 수.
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
                  <span className="muted small">
                    {d.ownSide !== null && ` · ${d.ownSide ? "우리" : "상대"} 진영`}
                    {d.killerLead && ` · 나보다 골드 ${signed(d.killerLead.gold)}, 레벨 ${signed(d.killerLead.level)}`}
                    {d.alliesDown.length > 0 && ` · ${d.alliesDown.join(", ")}도 함께 죽음`}
                  </span>
                  {d.lostAfter.length > 0 && <span className="minus"> → 1분 안에 {d.lostAfter.join(", ")} 잃음</span>}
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
