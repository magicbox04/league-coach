import { expect, test } from "@playwright/test";

test.describe("주간 리포트", () => {
  test("메뉴에서 들어가면 가장 최근 주를 보여 준다", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("navigation", { name: "메뉴" }).getByRole("link", { name: "주간 리포트" }).click();

    await expect(page.getByRole("navigation", { name: "주 이동" })).toContainText("2025-12-01 주");
    const summary = page.getByRole("region", { name: "이번 주 요약" });
    await expect(summary).toContainText("1승 1패");
    // 이번 주 KDA (5+1+6+2)/(2+6) = 1.75, 지난주 5.5 → -3.75
    await expect(summary).toContainText("1.75 (-3.75)");

    await expect(page.getByText("라인전은 앞섰지만 중반 데스가 많았던 주입니다.")).toBeVisible();
    await expect(page.getByRole("region", { name: "반복된 패턴" })).toContainText("강가 데스 반복");
    await expect(page.getByLabel("다음 주에 집중할 것")).toContainText("강 진입 전 와드");
    await expect(page.getByRole("button", { name: /AI 주간 리포트 받기|다시 분석/ })).toHaveCount(0);

    await expect(page.locator(".zone-list").first()).toContainText("강 2회");
  });

  test("지난주로 이동하면 리포트 버튼이 있고, 키가 없으면 이유를 알려 준다", async ({ page }) => {
    await page.goto("/weekly");
    await page.getByRole("link", { name: "← 2025-11-24 주" }).click();
    await expect(page).toHaveURL(/week=2025-11-24/);
    await expect(page.getByRole("table", { name: "챔피언", exact: true })).toContainText("Orianna");

    await page.getByRole("button", { name: "AI 주간 리포트 받기" }).click();
    await expect(page.locator(".ai-request").getByRole("alert")).toContainText("ANTHROPIC_API_KEY");
  });

  test("잘못된 주 키", async ({ page, request }) => {
    await page.goto("/weekly?week=2025-12-02");
    await expect(page.getByText("주를 찾을 수 없습니다.")).toBeVisible();
    expect((await request.post("/api/weekly/2025-12-02/report")).status()).toBe(404);
  });
});
