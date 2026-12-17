import type { Coaching } from "@/lib/coach/coach";
import type { WeeklyReport } from "@/lib/coach/weekly-report";

/** 테스트용 코칭 결과. 실제 Claude 응답이 아니다. */
export const sampleCoaching: Coaching = {
  summary: "라인전에서 꾸준히 앞서며 이긴 판입니다.",
  verdict: {
    impact: "me",
    impactDetail: "다른 라인은 골드 차이가 0인데 미드만 최종 골드 +1250, 킬 관여 85%였습니다.",
    decisiveLane: "MIDDLE",
    botLaneGap: null,
    laneDetail: "10분 CS +10, 골드 +500으로 미드가 가장 크게 앞섰습니다.",
    compAdvantage: "even",
    compDetail: "양 팀 모두 물리·마법 딜이 섞여 있고 CC 시간도 80초 대 85초로 비슷했습니다.",
  },
  strengths: [{ title: "라인전 우위", detail: "10분 CS +10, 골드 +500으로 상대보다 앞섰습니다." }],
  weaknesses: [{ title: "8:30 미드 데스", detail: "정글러가 합류한 2:1 상황에서 죽었습니다." }],
  items: {
    antiHealNeeded: "no",
    antiHealBy: null,
    antiHealDetail: "상대 회복량이 우리 팀과 비슷하고 회복이 핵심인 챔피언이 없었습니다.",
    myBuild: "good",
    myBuildDetail: "상대 딜이 섞여 있어 공격 아이템을 먼저 간 선택이 무난했습니다.",
  },
  nextFocus: { title: "상대 정글 위치 확인", detail: "8분 전후 상대 정글이 안 보이면 웨이브를 밀고 물러나세요." },
};

/** 테스트용 주간 리포트. 실제 Claude 응답이 아니다. */
export const sampleWeeklyReport: WeeklyReport = {
  summary: "2판 1승 1패로, 라인전은 앞섰지만 중반 데스가 많았던 주입니다.",
  patterns: [
    { title: "10분 라인전 우위", detail: "두 판 모두 10분 골드 +500으로 앞섰습니다." },
    { title: "강가 데스 반복", detail: "데스 4번 중 2번이 강에서 나왔습니다." },
  ],
  nextWeekFocus: { title: "강 진입 전 와드", detail: "강으로 이동하기 전에 와드를 먼저 놓으세요." },
};
