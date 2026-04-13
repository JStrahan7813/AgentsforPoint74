import { defineConfig } from "@playwright/test";
import { readFileSync } from "node:fs";

type AgentConfig = {
  baseUrl: string;
  testDir: string;
  featureDir: string;
};

const agentConfig = JSON.parse(
  readFileSync(new URL("./agent-config.json", import.meta.url), "utf-8")
) as AgentConfig;

export default defineConfig({
  testDir: agentConfig.testDir,
  globalSetup: "./tests/setup/global.setup.ts",
  timeout: 30_000,
  expect: {
    timeout: 5_000,
  },
  reporter: [["list"], ["allure-playwright", { outputFolder: "allure-results" }]],
  use: {
    baseURL: agentConfig.baseUrl,
    headless: true,
  },
});
