import { test, expect } from "@playwright/test";

// Self-healing probe: this test fails because content appears after a delay.
test("self-healing probe - fixer should repair timing issue", async ({ page }) => {
  const html = [
    "<html><body>",
    "<main>",
    '<h1>Timing Probe</h1>',
    '<div id="status">Loading</div>',
    "</main>",
    "<script>",
    "setTimeout(function () {",
    "  const delayedButton = document.createElement('button');",
    "  delayedButton.id = 'delayed-submit';",
    "  delayedButton.textContent = 'Continue';",
    "  delayedButton.addEventListener('click', function () {",
    "    document.getElementById('status').textContent = 'Clicked';",
    "  });",
    "  document.body.appendChild(delayedButton);",
    "}, 1500);",
    "</script>",
    "</body></html>",
  ].join("");

  await page.goto(`data:text/html,${encodeURIComponent(html)}`);

  // Intentional timing issue: this timeout is too short for delayed content.
  const delayedButton = page.locator("#delayed-submit");
  await expect(delayedButton).toBeVisible({ timeout: 500 });
  await delayedButton.click();

  await expect(page.locator("#status")).toHaveText("Clicked");
});
