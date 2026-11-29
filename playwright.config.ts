import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
// Locally you can point at a system Chrome: PW_CHROME_PATH=/usr/bin/google-chrome
const executablePath = process.env.PW_CHROME_PATH;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], launchOptions: { executablePath } } },
    { name: "mobile", use: { ...devices["Pixel 7"], launchOptions: { executablePath } } },
  ],
  webServer: {
    command: `npm run start -- -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    env: { ADMIN_KEY: "test-key-0123456789", VT3_INSECURE_COOKIE: "1", VT3_LOGIN_LIMIT: "500", VT3_EVENT_LIMIT: "100000", VT3_AGENT_LIMIT: "100000" },
    timeout: 60_000,
  },
});
