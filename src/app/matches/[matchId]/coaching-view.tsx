import type { StoredCoaching } from "@/lib/db/repository";

export function CoachingView({ stored }: { stored: StoredCoaching }) {
  const { coaching } = stored;
  return (
    <div className="coaching">
      <p className="coaching-summary">{coaching.summary}</p>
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
