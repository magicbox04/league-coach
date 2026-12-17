/** 화면 표시용 포맷 함수. */

const QUEUE_NAMES: Record<number, string> = {
  400: "일반",
  420: "솔로 랭크",
  430: "일반",
  440: "자유 랭크",
  450: "칼바람",
  490: "빠른 대전",
  1700: "아레나",
};

const POSITION_NAMES: Record<string, string> = {
  TOP: "탑",
  JUNGLE: "정글",
  MIDDLE: "미드",
  BOTTOM: "원딜",
  UTILITY: "서폿",
};

export const queueName = (queueId: number) => QUEUE_NAMES[queueId] ?? `큐 ${queueId}`;

export const positionName = (position: string) => POSITION_NAMES[position] ?? "-";

/** 부호를 붙인다. 0은 부호 없이. */
export function signed(value: number, digits = 0): string {
  const text = Math.abs(value).toFixed(digits);
  return value > 0 ? `+${text}` : value < 0 ? `-${text}` : text;
}

/** 0~1 → "67%" */
export const percent = (ratio: number) => `${Math.round(ratio * 100)}%`;

/** 분(소수) → "m:ss" */
export function minutesToClock(minutes: number): string {
  const total = Math.round(minutes * 60);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** epoch ms → "12. 17. 14:05" (한국 시간) */
export function shortDateTime(epochMs: number): string {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Seoul",
  }).format(epochMs);
}
