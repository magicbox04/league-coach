import type { Death } from "@/lib/metrics";
import { minutesToClock } from "@/lib/format";

/** 소환사의 협곡 좌표 범위 (대략 0~15000). */
const MAP_SIZE = 15_000;

/** 데스 위치를 협곡 위에 점으로 찍는다. 왼쪽 아래가 블루 진영. */
export function DeathMap({ deaths }: { deaths: Death[] }) {
  const located = deaths.flatMap((d, i) => (d.position ? [{ ...d.position, n: i + 1, timestamp: d.timestamp }] : []));
  return (
    <svg className="death-map" viewBox={`0 0 ${MAP_SIZE} ${MAP_SIZE}`} role="img" aria-label="데스 위치 지도">
      <rect width={MAP_SIZE} height={MAP_SIZE} className="map-ground" />
      {/* 미드 라인과 강 */}
      <line x1={1000} y1={MAP_SIZE - 1000} x2={MAP_SIZE - 1000} y2={1000} className="map-lane" />
      <line x1={1500} y1={1500} x2={MAP_SIZE - 1500} y2={MAP_SIZE - 1500} className="map-river" />
      {/* 탑·봇 라인 */}
      <polyline points={`1000,${MAP_SIZE - 1000} 1000,1000 ${MAP_SIZE - 1000},1000`} className="map-lane" />
      <polyline points={`1000,${MAP_SIZE - 1000} ${MAP_SIZE - 1000},${MAP_SIZE - 1000} ${MAP_SIZE - 1000},1000`} className="map-lane" />
      {located.map((d) => (
        <g key={d.n} className="death-dot">
          <title>{`${d.n}번째 데스 (${minutesToClock(d.timestamp / 60_000)})`}</title>
          <circle cx={d.x} cy={MAP_SIZE - d.y} r={380} />
          <text x={d.x} y={MAP_SIZE - d.y} dy={130} textAnchor="middle">
            {d.n}
          </text>
        </g>
      ))}
    </svg>
  );
}
