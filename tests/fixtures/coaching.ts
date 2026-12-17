import type { Coaching } from "@/lib/coach/coach";

/** 테스트용 코칭 결과. 실제 Claude 응답이 아니다. */
export const sampleCoaching: Coaching = {
  summary: "라인전에서 꾸준히 앞서며 이긴 판입니다.",
  strengths: [{ title: "라인전 우위", detail: "10분 CS +10, 골드 +500으로 상대보다 앞섰습니다." }],
  weaknesses: [{ title: "8:30 미드 데스", detail: "정글러가 합류한 2:1 상황에서 죽었습니다." }],
  nextFocus: { title: "상대 정글 위치 확인", detail: "8분 전후 상대 정글이 안 보이면 웨이브를 밀고 물러나세요." },
};
