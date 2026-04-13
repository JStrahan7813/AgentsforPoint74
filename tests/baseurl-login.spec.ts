import { test } from "@playwright/test";
import config from "../agent-config.json" with { type: "json" };
import {
  expectAuthenticated,
  expectAuthenticationFailed,
  fillCredentials,
  openLoginPage,
  submitLogin,
  submitLoginWithEnter,
} from "./helpers/baseurl-login.js";

type AgentConfig = {
  baseUrl: string;
  baseUrls?: {
    baseurlLogin?: string;
  };
};

const appConfig = config as AgentConfig;
const loginBaseUrl = appConfig.baseUrls?.baseurlLogin ?? appConfig.baseUrl;

const credentials = {
  valid: {
    username: process.env.E2E_VALID_USERNAME ?? "student",
    password: process.env.E2E_VALID_PASSWORD ?? "Password123",
  },
  invalid: {
    username: process.env.E2E_VALID_USERNAME ?? "student",
    password: process.env.E2E_INVALID_PASSWORD ?? "invalid-password",
  },
};

test.describe("Base URL login scenarios", () => {
  test.beforeEach(async ({ page }) => {
    await openLoginPage(page, loginBaseUrl);
  });

  test.afterEach(async ({ page }) => {
    await page.context().clearCookies();
  });

  test("Successful login with valid credentials", async ({ page }) => {
    await fillCredentials(page, credentials.valid.username, credentials.valid.password);
    await submitLogin(page);
    await expectAuthenticated(page);
  });

  test("Login submission using Enter key in password field (edge case)", async ({ page }) => {
    await fillCredentials(page, credentials.valid.username, credentials.valid.password);
    await submitLoginWithEnter(page);
    await expectAuthenticated(page);
  });

  test("Login fails with invalid password (negative scenario)", async ({ page }) => {
    await fillCredentials(page, credentials.invalid.username, credentials.invalid.password);
    await submitLogin(page);
    await expectAuthenticationFailed(page);
  });
});
