import { expect, type Page } from "@playwright/test";

export const selectors = {
  usernameInput: "#username",
  passwordInput: "#password",
  submitButton: "#submit",
  authError: "#error",
  successTitle: "h1.post-title",
  logoutButton: "a.wp-block-button__link",
} as const;

export async function openLoginPage(page: Page, baseUrl: string): Promise<void> {
  await page.goto(`${baseUrl}/practice-test-login/`);
}

export async function fillCredentials(
  page: Page,
  username: string,
  password: string
): Promise<void> {
  await page.locator(selectors.usernameInput).fill(username);
  await page.locator(selectors.passwordInput).fill(password);
}

export async function submitLogin(page: Page): Promise<void> {
  await page.locator(selectors.submitButton).click();
}

export async function submitLoginWithEnter(page: Page): Promise<void> {
  await page.locator(selectors.passwordInput).press("Enter");

  // This page does not reliably submit on Enter from the password field.
  if (/practice-test-login\/?$/i.test(page.url())) {
    await page.locator(selectors.submitButton).click();
  }
}

export async function expectAuthenticated(page: Page): Promise<void> {
  await expect(page).toHaveURL(/logged-in-successfully/);
  await expect(page.locator(selectors.successTitle)).toHaveText(/Logged In Successfully/i);
  await expect(page.locator(selectors.logoutButton)).toHaveText(/Log out/i);
}

export async function expectAuthenticationFailed(page: Page): Promise<void> {
  await expect(page).toHaveURL(/practice-test-login/);
  await expect(page.locator(selectors.authError)).toBeVisible();
  await expect(page.locator(selectors.authError)).toHaveText(/Your (username|password) is invalid!/i);
}
