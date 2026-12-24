import { defineConfig } from "@playwright/test"
export default defineConfig({
  testDir: "e2e",
  workers: 1,
  timeout: 180000,
  expect: { timeout: 90000 },
  use: {
    baseURL: "http://127.0.0.1:3210",
    channel: process.env.PLAYWRIGHT_CHANNEL || "msedge",
    viewport: { width: 1440, height: 980 },
  },
  webServer: {
    command: "node scripts/test-server.mjs",
    url: "http://127.0.0.1:3210/api/work",
    reuseExistingServer: false,
    timeout: 180000,
  },
})
