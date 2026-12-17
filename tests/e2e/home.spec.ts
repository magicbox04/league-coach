import { expect, test } from "@playwright/test";

test.describe("경기 목록", () => {
  test("저장된 경기를 최신순으로 보여 준다", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle("LoL Coach");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("LoL Coach");
    await expect(page.getByText("테스트 소환사#KR1")).toBeVisible();

    const rows = page.locator("tbody tr");
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toContainText("승");
    await expect(rows.nth(0)).toContainText("Ahri");
    await expect(rows.nth(0)).toContainText("vs Syndra");
    await expect(rows.nth(0)).toContainText("5 / 2 / 6");
    await expect(rows.nth(0)).toContainText("+10 · +500");
    await expect(rows.nth(1)).toContainText("패");
    await expect(rows.nth(1)).toContainText("1 / 6 / 2");
  });

  test("동기화 실패 시 이유를 보여 준다", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "동기화" }).click();
    await expect(page.locator(".sync").getByRole("alert")).toContainText("RIOT_API_KEY");
  });
});
