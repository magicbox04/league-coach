import type { StoredWeeklyReport } from "@/lib/db/repository";

export function WeeklyReportView({ stored }: { stored: StoredWeeklyReport }) {
  const { report } = stored;
  return (
    <div className="coaching">
      <p className="coaching-summary">{report.summary}</p>
      <section className="coaching-points" aria-label="반복된 패턴">
        <h3>반복된 패턴</h3>
        <ul>
          {report.patterns.map((p) => (
            <li key={p.title}>
              <strong>{p.title}</strong>
              <p>{p.detail}</p>
            </li>
          ))}
        </ul>
      </section>
      <div className="next-focus" aria-label="다음 주에 집중할 것">
        <div className="muted small">다음 주에 집중할 것</div>
        <strong>{report.nextWeekFocus.title}</strong>
        <p>{report.nextWeekFocus.detail}</p>
      </div>
    </div>
  );
}
