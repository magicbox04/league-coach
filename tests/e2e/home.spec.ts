import { expect, test } from "@playwright/test";

test("홈 화면이 뜬다", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("LoL Coach");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("LoL Coach");
});
