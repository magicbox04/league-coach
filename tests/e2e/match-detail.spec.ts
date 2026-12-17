import { expect, test } from "@playwright/test";

test.describe("경기 상세", () => {
  test("목록에서 들어가 라인전·골드 리드·데스를 본다", async ({ page }) => {
    const laneRow = (label: string) =>
      page.locator(".lane-table tr").filter({ has: page.locator("th", { hasText: new RegExp(`^${label}$`) }) });
    await page.goto("/");
    await page.locator("tbody tr").first().getByRole("link", { name: "Ahri" }).click();

    await expect(page).toHaveURL(/\/matches\/KR_7000000001$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("승리 Ahri vs Syndra");

    const summary = page.getByRole("region", { name: "요약" });
    await expect(summary).toContainText("5 / 2 / 6");
    await expect(summary).toContainText("KDA 5.50");
    await expect(summary).toContainText("분당 8.4");
    // 최근 3판 평균 KDA: (5+1+5 + 6+2+6) / (2+6+2) = 2.5
    await expect(summary).toContainText("내 평균 2.50 (+3.00)");
    await expect(page.getByText("평균은 최근 3판 기준입니다")).toBeVisible();
    await expect(laneRow("내 평균 10분")).toContainText("+10.0");

    const at10 = laneRow("10분");
    await expect(at10).toContainText("+10");
    await expect(at10).toContainText("+500");
    await expect(at10).toContainText("+300");
    await expect(laneRow("15분")).toContainText("+750");

    // AI 코칭 없이 숫자로 판정한다: 미드만 15분 골드 +750
    const verdict = page.getByRole("group", { name: "숫자로 본 판정" });
    await expect(verdict).toContainText("내가 이끈 판");
    await expect(verdict).toContainText("5명 중 가장 크게 앞섰습니다");
    await expect(verdict).toContainText("미드 차이");
    await expect(verdict).toContainText("탑 0 · 정글 0 · 미드 +750 · 바텀 0");

    const roles = page.getByRole("table", { name: "포지션별 비교" });
    await expect(roles.locator("tbody tr")).toHaveCount(5);
    const mid = roles.locator("tr.me");
    await expect(mid).toContainText("미드 (나)");
    await expect(mid).toContainText("Ahri 5/2/6");
    await expect(mid).toContainText("Syndra 2/4/3");
    await expect(mid).toContainText("+1250");
    await expect(mid).toContainText("33% / 27%");
    await expect(roles.locator("tbody tr").nth(3)).toContainText("Jinx");
    // 미리 넣어 둔 아이템 정보로 경기 끝 코어 아이템을 보여 준다
    await expect(roles.locator("tbody tr").nth(3)).toContainText("크라켄 학살자 · 무한의 대검");

    // 픽스처에는 라인전 바텀 데스가 없다
    const bot = page.getByRole("table", { name: "바텀 라인전" });
    await expect(bot.locator("tbody tr").first()).toContainText("Jinx · Lulu");
    await expect(bot.locator("tbody tr").nth(1)).toContainText("Caitlyn · Thresh");

    await expect(page.getByLabel("골드 리드 그래프").locator(".recharts-line")).toHaveCount(2);

    await expect(page.getByRole("heading", { name: "데스 2회" })).toBeVisible();
    const deaths = page.locator(".death-list li");
    await expect(deaths.nth(0)).toContainText("8:30 Syndra (도움: LeeSin)");
    await expect(deaths.nth(1)).toContainText("21:00 Caitlyn");
    await expect(page.getByRole("img", { name: "데스 위치 지도" }).locator("circle")).toHaveCount(2);
  });

  test("없는 경기는 404", async ({ page }) => {
    const res = await page.goto("/matches/KR_404");
    expect(res?.status()).toBe(404);
  });
});
