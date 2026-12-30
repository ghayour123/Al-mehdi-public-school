import { defineConfig } from "@playwright/test";

const url = "postgresql://almehdi@127.0.0.1:5439/almehdi_test";
export default defineConfig({
  testDir: "tests/e2e", workers: 1, timeout: 90_000, reporter: "line",
  globalSetup: "./tests/e2e/setup.ts",
  use: { baseURL: "http://localhost:3111", actionTimeout: 15_000 },
  webServer: {
    command: "npx next start -p 3111", url: "http://localhost:3111", reuseExistingServer: false,
    env: { DATABASE_URL: url, COOKIE_SECURE: "false", STORAGE_DIR: "./storage/test" },
  },
});
