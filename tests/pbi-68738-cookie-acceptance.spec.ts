import { test, expect } from '@playwright/test';
import config from '../agent-config.json';

// Robust selectors using ARIA roles and accessible names
const selectors = {
  banner: 'role=dialog[name="This website uses cookies"]',
  acceptButton: 'role=button[name="Accept all"]',
  rejectButton: 'role=button[name="Reject All"]',
};

// Helpers
async function resetVisitorState(page: typeof test extends never ? never : import('@playwright/test').Page) {
  await page.context().clearCookies();
  await page.addInitScript(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
}

async function goHome(page: import('@playwright/test').Page) {
  await page.goto(config.baseUrl);
}

// PBI 68738 - Cookie Acceptance Screen

test.describe('PBI 68738 - Cookie Acceptance Screen', () => {
  test('Display cookie banner on first visit', async ({ page }) => {
    await resetVisitorState(page);
    await goHome(page);

    await expect(page.locator(selectors.banner)).toBeVisible();
    await expect(page.locator(selectors.acceptButton)).toBeVisible();
    await expect(page.locator(selectors.rejectButton)).toBeVisible();
  });

  test('Accepting hides the banner and persists consent', async ({ page }) => {
    await resetVisitorState(page);
    await goHome(page);

    await page.locator(selectors.acceptButton).click();
    await expect(page.locator(selectors.banner)).toBeHidden();

    await page.reload();
    await expect(page.locator(selectors.banner)).toBeHidden();
  });

  test('Rejecting hides the banner and persists rejection', async ({ page }) => {
    await resetVisitorState(page);
    await goHome(page);

    await page.locator(selectors.rejectButton).click();
    await expect(page.locator(selectors.banner)).toBeHidden();

    await page.reload();
    await expect(page.locator(selectors.banner)).toBeHidden();
  });

  test('Banner does not show when a prior decision exists', async ({ page }) => {
    await resetVisitorState(page);
    await goHome(page);
    // Ensure prior decision exists by accepting once
    await page.locator(selectors.acceptButton).click();
    await page.reload();
    await expect(page.locator(selectors.banner)).toBeHidden();
  });
});
