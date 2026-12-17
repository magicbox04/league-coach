import { expect, test } from "@playwright/test";

test.describe("통계", () => {
  test("메뉴에서 들어가 챔피언별·상대별 통계를 본다", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("navigation", { name: "메뉴" }).getByRole("link", { name: "통계" }).click();
    await expect(page).toHaveURL(/\/stats$/);
    await expect(page.getByText("최근 3판 · 2승 1패 (67%)")).toBeVisible();

    // 세 판 모두 미드(나)만 15분 골드 +750, 최종 +1250: 이긴 두 판은 라인전에 미드가 가장 크게 앞섰다
    const lanePhase = page.getByRole("table", { name: "라인전 차이" }).locator("tbody tr");
    await expect(lanePhase.nth(0)).toContainText("패배 (가장 크게 밀린 라인) 1판");
    await expect(lanePhase.nth(0).locator("td").nth(4)).toHaveText("1 (100%)");
    await expect(lanePhase.nth(1).locator("td").nth(2)).toHaveText("2 (100%)");
    const final = page.getByRole("table", { name: "경기 끝 차이" }).locator("tbody tr");
    await expect(final.nth(1).locator("td").nth(4)).toHaveText("2 (100%)");

    // 반복되는 실수: 세 판 모두 데스 8:30(Syndra 외 1명, 미드)·21:00(Caitlyn 1:1, 강). 첫 판만 8:30 데스 뒤 용을 잃음
    await expect(page.getByText("최근 협곡 3판 기준입니다.")).toBeVisible();
    await expect(page.getByText("판당 데스 2.0회")).toBeVisible();
    await expect(page.getByText("17% (1/6)")).toBeVisible();
    const row = (table: string, label: string) =>
      page.getByRole("table", { name: table }).locator("tr").filter({ has: page.locator("th", { hasText: label }) });
    await expect(row("언제 죽나", "라인전")).toContainText("3");
    await expect(row("언제 죽나", "후반")).toContainText("0");
    await expect(row("몇 명에게 죽나", "1:1")).toContainText("3");
    await expect(row("어디서 죽나", "미드 라인")).toContainText("50%");
    await expect(page.getByRole("img", { name: "최근 데스 위치 지도" }).locator("circle")).toHaveCount(6);
    // 이긴 두 판 평균 0.5회, 진 판 0회
    const lostRow = row("이긴 판과 진 판 비교", "데스 뒤 오브젝트를 잃은 데스");
    await expect(lostRow.locator("td")).toHaveText(["0.5", "0.0", "-0.5"]);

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
