import { defineConfig, devices } from "@playwright/test";

const apiBaseUrl = process.env.E2E_REAL_API_BASE_URL ?? "http://localhost:5012/api";
const signalRBaseUrl = process.env.E2E_REAL_SIGNALR_BASE_URL ?? "http://localhost:5012";

export default defineConfig({
  testDir: "./e2e-integration",
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  workers: 1,
  reporter: "line",
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  use: {
    baseURL: "http://localhost:5173",
    trace: "retain-on-failure",
    ...devices["Desktop Chrome"],
  },
  webServer: {
    command: "npm run dev -- --host localhost --port 5173",
    url: "http://localhost:5173",
    env: {
      ...process.env,
      VITE_API_BASE_URL: apiBaseUrl,
      VITE_SIGNALR_BASE_URL: signalRBaseUrl,
      VITE_STRIPE_PUBLISHABLE_KEY: "",
    },
    reuseExistingServer: false,
  },
});
