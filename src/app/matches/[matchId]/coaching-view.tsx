import type { ItemsVerdict, Verdict } from "@/lib/coach/coach";
import type { StoredCoaching } from "@/lib/db/repository";
import { antiHealLabel, BUILD_NAMES, COMP_NAMES, impactLabel, laneLabel } from "./verdict-labels";

export function CoachingView({ stored, win }: { stored: StoredCoaching; win: boolean }) {
  const { coaching } = stored;
  // 판정 기능 전에 저장된 코칭에는 verdict가 없다.
  const verdict = coaching.verdict as Verdict | undefined;
  // 아이템 판정은 프롬프트 4판부터
  const items = coaching.items as ItemsVerdict | undefined;
  return (
    <div className="coaching">
      <p className="coaching-summary">{coaching.summary}</p>
      {verdict && (
        <div className="verdict" role="group" aria-label="AI 판정">
          <div>
            <div className="muted small">승패에 누가 더 영향을 줬나</div>
            <strong>{impactLabel(verdict.impact, win)}</strong>
            <p>{verdict.impactDetail}</p>
          </div>
          <div>
            <div className="muted small">승부를 가른 라인</div>
            <strong>{laneLabel(verdict.decisiveLane, verdict.botLaneGap)}</strong>
            <p>{verdict.laneDetail}</p>
          </div>
          {/* 조합 판정은 프롬프트 3판부터 */}
          {verdict.compAdvantage && (
            <div>
              <div className="muted small">조합 차이</div>
              <strong>{COMP_NAMES[verdict.compAdvantage]}</strong>
              <p>{verdict.compDetail}</p>
            </div>
          )}
        </div>
      )}
      {items && (
        <div className="verdict" role="group" aria-label="AI 아이템 판정">
          <div>
            <div className="muted small">치감</div>
            <strong>{antiHealLabel(items.antiHealNeeded, items.antiHealBy)}</strong>
            <p>{items.antiHealDetail}</p>
          </div>
          <div>
            <div className="muted small">내 아이템 선택</div>
            <strong>{BUILD_NAMES[items.myBuild]}</strong>
            <p>{items.myBuildDetail}</p>
          </div>
        </div>
      )}
      <div className="coaching-columns">
        <PointList title="잘한 점" className="good" points={coaching.strengths} />
        <PointList title="못한 점" className="bad" points={coaching.weaknesses} />
      </div>
      <div className="next-focus" aria-label="다음 판에 신경 쓸 것">
        <div className="muted small">다음 판에 신경 쓸 것</div>
        <strong>{coaching.nextFocus.title}</strong>
        <p>{coaching.nextFocus.detail}</p>
      </div>
    </div>
  );
}

function PointList({
  title,
  className,
  points,
}: {
  title: string;
  className: string;
  points: { title: string; detail: string }[];
}) {
  return (
    <section className={`coaching-points ${className}`} aria-label={title}>
      <h3>{title}</h3>
      <ul>
        {points.map((p) => (
          <li key={p.title}>
            <strong>{p.title}</strong>
            <p>{p.detail}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
