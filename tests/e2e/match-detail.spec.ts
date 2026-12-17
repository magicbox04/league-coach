import { expect, test } from "@playwright/test";

test.describe("경기 상세", () => {
  test("목록에서 들어가 라인전·골드 리드·데스를 본다", async ({ page }) => {
    await page.goto("/");
    await page.locator("tbody tr").first().getByRole("link", { name: "Ahri" }).click();

    await expect(page).toHaveURL(/\/matches\/KR_7000000001$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("승리 Ahri vs Syndra");

    const summary = page.getByRole("region", { name: "요약" });
    await expect(summary).toContainText("5 / 2 / 6");
    await expect(summary).toContainText("KDA 5.50");
    await expect(summary).toContainText("분당 8.4");

    const at10 = page.locator(".lane-table tr", { hasText: "10분" });
    await expect(at10).toContainText("+10");
    await expect(at10).toContainText("+500");
    await expect(at10).toContainText("+300");
    await expect(page.locator(".lane-table tr", { hasText: "15분" })).toContainText("+750");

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
