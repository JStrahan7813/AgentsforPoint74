import { test, expect } from "@playwright/test";

// Self-healing probe: this test fails because the selector is intentionally wrong.
test("self-healing probe - fixer should repair selector", async ({ page }) => {
  const html = [
    "<html><body>",
    "<main>",
    '<h1 data-testid="title">Self-Healing Probe</h1>',
    '<button id="submit">Continue</button>',
    '<p id="status">Not clicked</p>',
    "</main>",
    "<script>",
    "document.getElementById('submit').addEventListener('click', function () {",
    "  document.getElementById('status').textContent = 'Clicked';",
    "});",
    "</script>",
    "</body></html>",
  ].join("");

  await page.goto(`data:text/html,${encodeURIComponent(html)}`);

  // Intentional break: element is '#submit', not '#submit-btn'.
  const continueButton = page.locator("#submit-btn");
  await expect(continueButton).toBeVisible();
  await continueButton.click(); 

  await expect(page.locator("#status")).toHaveText("Clicked");
});
