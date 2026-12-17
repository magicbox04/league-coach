/** 협곡 좌표 대략 0~14800. 블루 본진이 왼쪽 아래(0,0) 쪽, 레드 본진이 오른쪽 위. */
const MAP_DIAGONAL = 14_800;

/** 위치를 코칭에 쓸 구역 이름으로 바꾼다. myTeamId 100 = 블루. */
export function mapZone(position: { x: number; y: number }, myTeamId: number): string {
  const { x, y } = position;
  const blueSide = x + y < MAP_DIAGONAL;
  const side = (blue: boolean) => (blue === (myTeamId === 100) ? "우리" : "상대");

  if (x + y < 5_000 || x + y > 2 * MAP_DIAGONAL - 5_000) return `${side(blueSide)} 본진`;
  if (x < 2_500 || y > 12_500) return "탑 라인";
  if (y < 2_500 || x > 12_500) return "봇 라인";
  if (Math.abs(x - y) < 1_500) return "미드 라인";
  if (Math.abs(x + y - MAP_DIAGONAL) < 1_500) return "강";
  return `${side(blueSide)} 정글`;
}
