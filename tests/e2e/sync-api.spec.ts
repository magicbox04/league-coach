import { expect, test } from "@playwright/test";

// E2E 서버는 Riot 키 없이 뜬다(playwright.config.ts). 실제 Riot API를 부르지 않는다.
test("키가 없으면 /api/sync가 빠진 변수 이름을 알려 준다", async ({ request }) => {
  const res = await request.post("/api/sync");
  expect(res.status()).toBe(500);
  expect((await res.json()).error).toContain("RIOT_API_KEY");
});
