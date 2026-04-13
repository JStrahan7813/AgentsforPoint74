import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

type AgentConfig = {
  baseUrl: string;
};

const agentConfig = JSON.parse(
  readFileSync(new URL("../agent-config.json", import.meta.url), "utf-8")
) as AgentConfig;

test("example: load configured base URL", async ({ page }) => {
  await page.goto(agentConfig.baseUrl);
  await expect(page).toHaveURL(new RegExp(agentConfig.baseUrl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});
