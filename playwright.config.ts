import { defineConfig, devices } from "@playwright/test";
import account from "./tests/fixtures/riot/account.json" with { type: "json" };
import { E2E_DB_PATH } from "./tests/e2e/global-setup";

const PORT = 3100;
const executablePath = process.env.CHROME_PATH;

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run start -- -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    // .env에 실제 키가 있어도 테스트 서버는 외부 API를 부르지 못하게 비운다.
    // 경기는 globalSetup이 픽스처로 채운 DB에서 읽는다.
    env: {
      RIOT_API_KEY: "",
      ANTHROPIC_API_KEY: "",
      RIOT_GAME_NAME: account.gameName,
      RIOT_TAG_LINE: account.tagLine,
      DATABASE_PATH: E2E_DB_PATH,
    },
  },
});
