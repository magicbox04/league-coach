import { percent } from "@/lib/format";
import type { Bucket, DeathPatterns, Phase } from "@/lib/metrics/death-patterns";
import { RiftMap, toSvgY } from "../rift-map";

const PHASE_NAMES: Record<Phase, string> = { lane: "라인전", mid: "중반", late: "후반" };

/** 여러 판의 데스가 언제·몇 명에게·어디서 났는지 */
export function DeathPatternsView({ patterns: p }: { patterns: DeathPatterns }) {
  if (p.deaths === 0) return <p className="muted">데스가 없습니다.</p>;
  return (
    <div className="death-patterns">
      <p>
        판당 데스 <strong>{(p.deaths / p.games).toFixed(1)}회</strong> · 데스 뒤 1분 안에 오브젝트·포탑을 잃은 데스{" "}
        <strong>{percent(p.lostAfter / p.deaths)}</strong> ({p.lostAfter}/{p.deaths})
      </p>
      <div className="deaths">
        <div className="bucket-tables">
          <BucketTable label="언제 죽나" buckets={p.byPhase} total={p.deaths} />
          <BucketTable label="몇 명에게 죽나" buckets={p.byEnemies} total={p.deaths} />
          <BucketTable label="어디서 죽나" buckets={p.byZone.slice(0, 6)} total={p.deaths} />
        </div>
        <div>
          <RiftMap label="최근 데스 위치 지도">
            {p.dots.map((d, i) => (
              <circle key={i} cx={d.x} cy={toSvgY(d.y)} r={170} className={`pattern-dot ${d.phase}`} />
            ))}
          </RiftMap>
          <p className="muted small legend">
            {(Object.keys(PHASE_NAMES) as Phase[]).map((phase) => (
              <span key={phase}>
                <span className={`legend-dot ${phase}`} /> {PHASE_NAMES[phase]}
              </span>
            ))}
            <span>· 우리 진영이 늘 왼쪽 아래</span>
          </p>
        </div>
      </div>
    </div>
  );
}

function BucketTable({ label, buckets, total }: { label: string; buckets: Bucket[]; total: number }) {
  return (
    <table className="bucket-table" aria-label={label}>
      <caption>{label}</caption>
      <tbody>
        {buckets.map((b) => (
          <tr key={b.label}>
            <th>{b.label}</th>
            <td>{b.count}</td>
            <td className="muted">{percent(b.count / total)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
