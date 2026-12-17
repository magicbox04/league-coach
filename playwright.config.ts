import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const executablePath = process.env.CHROME_PATH;

export default defineConfig({
  testDir: "tests/e2e",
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
    env: {
      RIOT_API_KEY: "",
      ANTHROPIC_API_KEY: "",
      DATABASE_PATH: "test-results/e2e.db",
    },
  },
});
