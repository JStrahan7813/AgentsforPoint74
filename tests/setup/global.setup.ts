import { chromium, type FullConfig } from "@playwright/test";

export default async function globalSetup(config: FullConfig): Promise<void> {
  const storageStatePath = "tests/setup/storageState.json";
  const browser = await chromium.launch();
  const page = await browser.newPage();

  // Placeholder hook for user-defined pre-run actions (for example, login).
  await page.goto(config.projects[0]?.use?.baseURL ?? "about:blank");

  await page.context().storageState({ path: storageStatePath });
  await browser.close();
}
