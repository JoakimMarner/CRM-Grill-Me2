import { defineConfig, devices } from "@playwright/test"
import path from "node:path"

// Own ports, so the suite can run while `pnpm dev` is up.
const API_PORT = "3101"
const WEB_PORT = "5174"

// Each run resets this file to the seed before the API starts. (webServer
// starts before globalSetup, so the reset is part of the API's command.)
const DATA_FILE = path.join(import.meta.dirname, ".tmp", "data.json")

export default defineConfig({
  testDir: "./tests",
  // One API and one data file are shared by all tests: run them serially,
  // and give records each test creates unique names.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  use: { baseURL: `http://localhost:${WEB_PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      name: "api",
      command: "pnpm --filter @crm/api reset && pnpm --filter @crm/api start",
      url: `http://127.0.0.1:${API_PORT}/api/users`,
      env: { API_PORT, DATA_FILE },
      reuseExistingServer: false
    },
    {
      name: "web",
      command: "pnpm --filter @crm/web exec vite",
      url: `http://localhost:${WEB_PORT}`,
      env: { API_PORT, WEB_PORT },
      reuseExistingServer: false
    }
  ]
})
