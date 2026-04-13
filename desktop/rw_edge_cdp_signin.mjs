import { chromium } from "playwright";

const cdpUrl = process.env.RW_EDGE_CDP_URL || "http://127.0.0.1:9222";
const authUrlContains = process.env.RW_AUTH_URL_CONTAINS || "auth.texthelp.com";
const workplaceEmail = process.env.RW_WORKPLACE_EMAIL || "testuser4@testdomain.com";
const workplaceConfirmEmail = process.env.RW_WORKPLACE_CONFIRM_EMAIL || "testuser4@testdomain.com";
const workplaceProductCode = process.env.RW_WORKPLACE_PRODUCT_CODE || "7QFZ9AUY";
const timeoutMs = Number(process.env.RW_WEB_TIMEOUT_MS || 120000);

async function firstVisibleLocator(page, selectors) {
  for (const selector of selectors) {
    const locator = page.locator(selector).first();
    try {
      if (await locator.isVisible({ timeout: 1200 })) {
        return locator;
      }
    } catch {
      // Try next selector.
    }
  }
  return null;
}

async function firstFillable(page, selectors) {
  for (const selector of selectors) {
    const locator = page.locator(selector).first();
    try {
      if (await locator.count()) {
        return locator;
      }
    } catch {
      // Try next selector.
    }
  }
  return null;
}

async function findAuthPage(contexts) {
  for (const ctx of contexts) {
    for (const page of ctx.pages()) {
      const url = page.url() || "";
      if (url.includes(authUrlContains)) {
        return page;
      }
    }
  }

  for (const ctx of contexts) {
    for (const page of ctx.pages()) {
      const title = await page.title().catch(() => "");
      if (title.toLowerCase().includes("auth.texthelp.com") || title.toLowerCase().includes("sign in")) {
        return page;
      }
    }
  }

  return null;
}

async function waitForAuthPage(browser, timeout) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const page = await findAuthPage(browser.contexts());
    if (page) {
      return page;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return null;
}

async function clickWorkplaceLink(page) {
  const candidates = [
    "a:has-text('My workplace email')",
    "a:has-text('My Workplace email')",
    "a:has-text('Workplace email')",
    "text=My workplace email",
    "text=My Workplace email",
  ];

  const link = await firstVisibleLocator(page, candidates);
  if (!link) {
    throw new Error("Could not find My workplace email hyperlink on auth page.");
  }

  await link.click({ timeout: 5000 });
  console.log("Clicked My workplace email hyperlink via Playwright.");
}

async function fillWorkplaceForm(page) {
  const emailSelectors = [
    "#email",
    "input[name='email']",
    "input[autocomplete='email']",
    "input[aria-label*='Email Address' i]",
    "input[placeholder*='Email Address' i]",
  ];

  const confirmSelectors = [
    "#confirmEmail",
    "input[name='confirmEmail']",
    "input[aria-label*='Confirm Email' i]",
    "input[placeholder*='Confirm Email' i]",
  ];

  const productSelectors = [
    "#productCode",
    "input[name='productCode']",
    "input[aria-label*='Product Code' i]",
    "input[placeholder*='Product Code' i]",
  ];

  const signInSelectors = [
    "button:has-text('Sign In')",
    "button:has-text('Sign in')",
    "input[type='submit']",
    "button[type='submit']",
  ];

  const email = await firstFillable(page, emailSelectors);
  if (!email) {
    throw new Error("Email Address field not found in web form.");
  }
  await email.fill(workplaceEmail);

  const confirm = await firstFillable(page, confirmSelectors);
  if (!confirm) {
    throw new Error("Confirm Email Address field not found in web form.");
  }
  await confirm.fill(workplaceConfirmEmail);

  const product = await firstFillable(page, productSelectors);
  if (!product) {
    throw new Error("Product Code field not found in web form.");
  }
  await product.fill(workplaceProductCode);

  const signIn = await firstVisibleLocator(page, signInSelectors);
  if (!signIn) {
    throw new Error("Sign In button not found in web form.");
  }
  await signIn.click({ timeout: 5000 });

  console.log("Submitted workplace sign-in form via Playwright.");
}

async function main() {
  const browser = await chromium.connectOverCDP(cdpUrl);
  try {
    const page = await waitForAuthPage(browser, timeoutMs);
    if (!page) {
      throw new Error("Auth page not found in existing Edge contexts.");
    }

    await page.bringToFront();
    await clickWorkplaceLink(page);

    await page.waitForTimeout(1200);
    await fillWorkplaceForm(page);

    console.log("Playwright handoff complete.");
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error?.message || error);
  process.exit(1);
});
