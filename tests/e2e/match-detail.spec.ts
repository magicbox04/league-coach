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
    // 최근 4판 평균 KDA: (5+1+5+5 + 6+2+6+6) / (2+6+2+2) = 3
    await expect(summary).toContainText("내 평균 3.00 (+2.50)");
    await expect(page.getByText("평균은 최근 4판 기준입니다")).toBeVisible();
    await expect(laneRow("내 평균 10분")).toContainText("+10.0");

    const at10 = laneRow("10분");
    await expect(at10).toContainText("+10");
    await expect(at10).toContainText("+500");
    await expect(at10).toContainText("+300");
    await expect(laneRow("15분")).toContainText("+750");

    // AI 코칭 없이 라인별 차이를 보여 준다: 미드만 15분 골드 +750, 최종 +1250 (1500 기준 미만)
    const gaps = page.getByRole("group", { name: "라인별 차이" });
    await expect(gaps).toContainText("미드가 가장 크게 앞섬");
    await expect(gaps).toContainText("탑 0 · 정글 0 · 미드 +750 · 바텀 0");
    await expect(gaps).toContainText("크게 앞선 라인 없음");
    await expect(gaps).toContainText("미드 +1250");

    const comp = page.getByRole("table", { name: "조합" }).locator("tbody tr");
    await expect(comp.nth(0)).toContainText("Garen · Vi · Ahri · Jinx · Lulu");
    await expect(comp.nth(0)).toContainText("43% · 48% · 10%");
    await expect(comp.nth(0)).toContainText("80초");
    await expect(comp.nth(1)).toContainText("Darius · LeeSin · Syndra · Caitlyn · Thresh");
    await expect(comp.nth(1)).toContainText("151,500");

    // 픽스처 타임라인에는 아이템 구매가 없다
    const healing = page.getByRole("table", { name: "회복 견제" }).locator("tbody tr");
    await expect(healing.nth(0)).toContainText("Garen 9,000");
    await expect(healing.nth(0)).toContainText("Lulu 9,000 (7,000 · 9,000)");
    await expect(healing.nth(1)).toContainText("Darius 12,000");
    await expect(healing.nth(1)).toContainText("아무도 안 감");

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
    // 픽스처: 3분 구간부터 15분까지 함께, 처음 2분은 원딜이 본진
    await expect(bot.locator("tbody tr").first().locator("td")).toContainText(["0 (13분)", "0 (0분)", "0 (2분)"]);
    await expect(bot.locator("tbody tr").nth(1)).toContainText("Caitlyn · Thresh");

    const scenes = page.getByRole("list", { name: "다시 볼 장면" }).getByRole("listitem");
    await expect(scenes).toHaveCount(2);
    await expect(scenes.nth(0)).toContainText("8:15부터 내 데스 (Syndra 외 1명) · 상대가 바람 용 가져감");
    await expect(scenes.nth(1)).toContainText("20:45부터 내 데스 (Caitlyn 1명에게)");

    await expect(page.getByLabel("골드 리드 그래프").locator(".recharts-line")).toHaveCount(2);

    await expect(page.getByRole("heading", { name: "데스 2회" })).toBeVisible();
    const deaths = page.locator(".death-list li");
    await expect(deaths.nth(0)).toContainText("8:30 Syndra (도움: LeeSin) · 우리 진영 · 나보다 골드 -400, 레벨 0 → 1분 안에 바람 용 잃음");
    await expect(deaths.nth(1)).toContainText("21:00 Caitlyn");
    await expect(page.getByRole("img", { name: "데스 위치 지도" }).locator("circle")).toHaveCount(2);
  });

  test("없는 경기는 404", async ({ page }) => {
    const res = await page.goto("/matches/KR_404");
    expect(res?.status()).toBe(404);
  });
});
