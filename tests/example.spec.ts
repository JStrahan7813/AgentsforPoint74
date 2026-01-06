import { test, expect } from '@playwright/test';

// This test relies on baseURL configured in playwright.config.ts, loaded from agent-config.json
// It navigates to '/' which resolves against the configured baseUrl.

test('home page is reachable', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/everway\.com/);
});
