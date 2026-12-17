import { expect, test } from "@playwright/test";

// E2E 서버에는 Claude 키가 없어서 실제 Claude API를 부르지 않는다.
test.describe("AI 코칭", () => {
  test("저장된 코칭을 보여 준다", async ({ page }) => {
    await page.goto("/matches/KR_7000000001");
    await expect(page.getByText("라인전에서 꾸준히 앞서며 이긴 판입니다.")).toBeVisible();
    await expect(page.getByRole("region", { name: "잘한 점" })).toContainText("10분 CS +10");
    await expect(page.getByRole("region", { name: "못한 점" })).toContainText("8:30 미드 데스");
    await expect(page.getByLabel("다음 판에 신경 쓸 것")).toContainText("상대 정글 위치 확인");
    await expect(page.getByRole("button", { name: "AI 코칭 받기" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "다시 분석" })).toHaveCount(0);

    const verdict = page.getByRole("group", { name: "AI 판정" });
    await expect(verdict).toContainText("내가 이끈 판");
    await expect(verdict).toContainText("미드 차이");
    await expect(verdict).toContainText("킬 관여 85%");
    await expect(verdict).toContainText("조합 차이 없음");
    const items = page.getByRole("group", { name: "AI 아이템 판정" });
    await expect(items).toContainText("치감 필요 없었음");
    await expect(items).toContainText("맞는 선택");
  });

  test("코칭이 없는 판은 버튼을 보여 주고, 키가 없으면 이유를 알려 준다", async ({ page }) => {
    await page.goto("/matches/KR_7000000002");
    await page.getByRole("button", { name: "AI 코칭 받기" }).click();
    await expect(page.locator(".ai-request").getByRole("alert")).toContainText("ANTHROPIC_API_KEY");
  });

  test("예전 기준으로 만든 코칭은 그대로 보여 주고 다시 분석 버튼을 띄운다", async ({ page }) => {
    await page.goto("/matches/KR_7000000003");
    await expect(page.getByText("예전 판정 기준으로 만든 코칭입니다")).toBeVisible();
    await expect(page.getByText("라인전에서 꾸준히 앞서며 이긴 판입니다.")).toBeVisible();
    await page.getByRole("button", { name: "다시 분석" }).click();
    await expect(page.locator(".ai-request").getByRole("alert")).toContainText("ANTHROPIC_API_KEY");
  });

  test("없는 경기의 코칭 요청은 404", async ({ request }) => {
    const res = await request.post("/api/matches/KR_404/coach");
    expect(res.status()).toBe(404);
  });
});
