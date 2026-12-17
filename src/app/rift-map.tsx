import type { ReactNode } from "react";

/** 소환사의 협곡 좌표 범위 (대략 0~15000). */
export const MAP_SIZE = 15_000;

/** 라인과 강만 그린 협곡 지도. 왼쪽 아래가 블루 진영. children은 협곡 좌표 그대로 (y는 toSvgY로 뒤집는다) */
export function RiftMap({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg className="death-map" viewBox={`0 0 ${MAP_SIZE} ${MAP_SIZE}`} role="img" aria-label={label}>
      <rect width={MAP_SIZE} height={MAP_SIZE} className="map-ground" />
      {/* 미드 라인과 강 */}
      <line x1={1000} y1={MAP_SIZE - 1000} x2={MAP_SIZE - 1000} y2={1000} className="map-lane" />
      <line x1={1500} y1={1500} x2={MAP_SIZE - 1500} y2={MAP_SIZE - 1500} className="map-river" />
      {/* 탑·봇 라인 */}
      <polyline points={`1000,${MAP_SIZE - 1000} 1000,1000 ${MAP_SIZE - 1000},1000`} className="map-lane" />
      <polyline points={`1000,${MAP_SIZE - 1000} ${MAP_SIZE - 1000},${MAP_SIZE - 1000} ${MAP_SIZE - 1000},1000`} className="map-lane" />
      {children}
    </svg>
  );
}

/** 협곡 y(아래가 0) → SVG y(위가 0) */
export const toSvgY = (y: number) => MAP_SIZE - y;
