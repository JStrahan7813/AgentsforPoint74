import { test, expect } from '@playwright/test';

test('self-healing login test', async ({ page }) => {
  await page.goto('https://practicetestautomation.com/practice-test-login/');

  await page.locator('#submit').click();

  await expect(page).toHaveURL(/logged-in-successfully/);
}); 
