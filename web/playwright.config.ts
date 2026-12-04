import { existsSync } from "node:fs";
import { defineConfig } from "@playwright/test";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  testDir: "tests/system",
  timeout: 60_000,
  // One at a time: the CM-12 and CM-17 tests both use test account B and reset its data.
  workers: 1,
  use: {
    baseURL: "http://localhost:3000",
    channel: "chrome", // the installed Google Chrome, so no browser download
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000/login",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
