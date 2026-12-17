import type { Verdict } from "@/lib/coach/coach";
import type { StoredCoaching } from "@/lib/db/repository";

const LANE_NAMES: Record<Verdict["decisiveLane"], string> = {
  TOP: "탑 차이",
  JUNGLE: "정글 차이",
  MIDDLE: "미드 차이",
  BOTTOM: "바텀 차이",
  NONE: "뚜렷한 라인 차이 없음",
};

const BOT_GAP_NAMES: Record<NonNullable<Verdict["botLaneGap"]>, string> = {
  ADC: "원딜 차이",
  SUPPORT: "서폿 차이",
  BOTH: "원딜·서폿 둘 다",
};

function impactLabel(impact: Verdict["impact"], win: boolean): string {
  switch (impact) {
    case "me":
      return win ? "내가 이끈 판" : "내 몫이 컸던 패배";
    case "team":
      return win ? "팀이 이끈 판" : "팀원 몫이 컸던 패배";
    case "both":
      return "나와 팀 영향이 비슷";
    case "unclear":
      return "판단하기 어려움";
  }
}

export function CoachingView({ stored, win }: { stored: StoredCoaching; win: boolean }) {
  const { coaching } = stored;
  // 판정 기능 전에 저장된 코칭에는 verdict가 없다.
  const verdict = coaching.verdict as Verdict | undefined;
  return (
    <div className="coaching">
      <p className="coaching-summary">{coaching.summary}</p>
      {verdict && (
        <div className="verdict" role="group" aria-label="판정">
          <div>
            <div className="muted small">승패에 누가 더 영향을 줬나</div>
            <strong>{impactLabel(verdict.impact, win)}</strong>
            <p>{verdict.impactDetail}</p>
          </div>
          <div>
            <div className="muted small">승부를 가른 라인</div>
            <strong>
              {LANE_NAMES[verdict.decisiveLane]}
              {verdict.decisiveLane === "BOTTOM" && verdict.botLaneGap && ` (${BOT_GAP_NAMES[verdict.botLaneGap]})`}
            </strong>
            <p>{verdict.laneDetail}</p>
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
