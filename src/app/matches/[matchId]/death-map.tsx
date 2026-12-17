import type { Death } from "@/lib/metrics";
import { minutesToClock } from "@/lib/format";
import { RiftMap, toSvgY } from "../../rift-map";

/** 데스 위치를 협곡 위에 번호 점으로 찍는다. */
export function DeathMap({ deaths }: { deaths: Death[] }) {
  const located = deaths.flatMap((d, i) => (d.position ? [{ ...d.position, n: i + 1, timestamp: d.timestamp }] : []));
  return (
    <RiftMap label="데스 위치 지도">
      {located.map((d) => (
        <g key={d.n} className="death-dot">
          <title>{`${d.n}번째 데스 (${minutesToClock(d.timestamp / 60_000)})`}</title>
          <circle cx={d.x} cy={toSvgY(d.y)} r={380} />
          <text x={d.x} y={toSvgY(d.y)} dy={130} textAnchor="middle">
            {d.n}
          </text>
        </g>
      ))}
    </RiftMap>
  );
}
