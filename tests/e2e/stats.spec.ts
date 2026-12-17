import { expect, test } from "@playwright/test";

test.describe("통계", () => {
  test("메뉴에서 들어가 챔피언별·상대별 통계를 본다", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("navigation", { name: "메뉴" }).getByRole("link", { name: "통계" }).click();
    await expect(page).toHaveURL(/\/stats$/);
    await expect(page.getByText("최근 3판 · 2승 1패 (67%)")).toBeVisible();

    // 세 판 모두 미드(나)만 15분 골드 +750: 이긴 두 판은 내가 이끌었고, 진 판은 크게 밀린 라인이 없다
    const impact = page.getByRole("table", { name: "승패 영향" }).locator("tbody tr");
    await expect(impact.nth(0)).toContainText("패배 1판");
    await expect(impact.nth(0).locator("td").nth(1)).toHaveText("1 (100%)");
    await expect(impact.nth(1)).toContainText("승리 2판");
    await expect(impact.nth(1).locator("td").nth(0)).toHaveText("2 (100%)");
    const lanes = page.getByRole("table", { name: "승부를 가른 라인" }).locator("tbody tr");
    await expect(lanes.nth(0).locator("td").nth(4)).toHaveText("1 (100%)");
    await expect(lanes.nth(1).locator("td").nth(2)).toHaveText("2 (100%)");
    // 바텀이 승부를 가른 판도, 내가 바텀인 판도 없다
    await expect(page.getByRole("table", { name: "바텀 차이" })).toHaveCount(0);
    await expect(page.getByRole("table", { name: "내 바텀 라인전 책임" })).toHaveCount(0);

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
