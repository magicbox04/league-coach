import { expect, test } from "@playwright/test";

test.describe("통계", () => {
  test("메뉴에서 들어가 챔피언별·상대별 통계를 본다", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("navigation", { name: "메뉴" }).getByRole("link", { name: "통계" }).click();
    await expect(page).toHaveURL(/\/stats$/);
    await expect(page.getByText("최근 3판 · 2승 1패 (67%)")).toBeVisible();

    const champions = page.getByRole("table", { name: "챔피언", exact: true }).locator("tbody tr");
    await expect(champions).toHaveCount(2);
    await expect(champions.nth(0)).toContainText("Ahri");
    await expect(champions.nth(0)).toContainText("50% (1승 1패)");
    await expect(champions.nth(1)).toContainText("Orianna");
    await expect(champions.nth(1)).toContainText("100% (1승 0패)");

    const opponents = page.getByRole("table", { name: "상대 챔피언" }).locator("tbody tr");
    await expect(opponents.nth(0)).toContainText("Syndra");
    await expect(opponents.nth(1)).toContainText("Zed");
  });
});
