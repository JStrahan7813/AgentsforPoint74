import { execFile } from "node:child_process";
import { chromium, type Page } from "@playwright/test";

const BA_PORTAL_URL = "https://qaheroes.com/BAPortal/";
const CHROME_PROFILE_EMAIL = process.env.RW_CHROME_PROFILE_EMAIL || "j.strahan@everway.com";
const CHROME_PROFILE_PASSWORD = process.env.RW_CHROME_PROFILE_PASSWORD || "ThomasElenaandMisty1";

function runPowerShell(script: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = execFile(
      "powershell",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script],
      (error) => {
        if (error) {
          reject(new Error(`Chrome automation failed: ${error.message}`));
          return;
        }
        resolve();
      }
    );

    child.stdout?.pipe(process.stdout);
    child.stderr?.pipe(process.stderr);
  });
}

async function withBaPortalPage<T>(action: (page: Page) => Promise<T>): Promise<T> {
  const browser = await chromium.connectOverCDP("http://127.0.0.1:9222");

  try {
    const contexts = browser.contexts();
    const pages = contexts.flatMap((ctx) => ctx.pages());

    let page = pages.find((p) => /qaheroes\.com\/BAPortal\//i.test(p.url()));
    if (!page) {
      page = pages.find((p) => /qaheroes/i.test(p.url()));
    }
    if (!page) {
      page = pages.find((p) => p.url() && p.url() !== "about:blank");
    }

    if (!page) {
      throw new Error("No Chrome page found over CDP for BA Portal selection.");
    }

    await page.bringToFront();
    await page.waitForLoadState("domcontentloaded", { timeout: 20000 }).catch(() => undefined);

    return await action(page);
  } finally {
    await browser.close();
  }
}

async function ensureChromeProfileSignedInAndOpenBaPortal(): Promise<void> {
  const browser = await chromium.connectOverCDP("http://127.0.0.1:9222");

  try {
    const contexts = browser.contexts();
    const context = contexts[0] || (await browser.newContext());
    const pages = context.pages();

    let page = pages.find((p) => /accounts\.google\.com/i.test(p.url()));
    if (!page) {
      page = pages.find((p) => p.url() && p.url() !== "about:blank");
    }
    if (!page) {
      page = await context.newPage();
    }

    await page.bringToFront();
    await page.waitForLoadState("domcontentloaded", { timeout: 20000 }).catch(() => undefined);

    // If we are not already on a Google sign-in/account page, open it to verify profile auth state.
    if (!/accounts\.google\.com/i.test(page.url())) {
      await page.goto("https://accounts.google.com/", { waitUntil: "domcontentloaded", timeout: 30000 });
    }

    // Handle account chooser if presented.
    const accountChoice = page.getByText(CHROME_PROFILE_EMAIL, { exact: false }).first();
    if (await accountChoice.isVisible({ timeout: 2000 }).catch(() => false)) {
      await accountChoice.click();
      await page.waitForTimeout(1200);
    }

    const emailInput = page
      .locator("input#identifierId, input[type='email'], input[name='identifier']")
      .first();
    if (await emailInput.isVisible({ timeout: 2500 }).catch(() => false)) {
      await emailInput.fill(CHROME_PROFILE_EMAIL);

      const emailNext = page
        .locator("#identifierNext button, button:has-text('Next'), input[type='submit']")
        .first();
      if (await emailNext.isVisible({ timeout: 2000 }).catch(() => false)) {
        await emailNext.click();
      } else {
        await emailInput.press("Enter");
      }

      await page.waitForTimeout(1200);
    }

    const passwordInput = page
      .locator("input[type='password'], input[name='Passwd'], input#password")
      .first();
    if (await passwordInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      await passwordInput.fill(CHROME_PROFILE_PASSWORD);

      const passwordNext = page
        .locator("#passwordNext button, button:has-text('Next'), input[type='submit']")
        .first();
      if (await passwordNext.isVisible({ timeout: 2000 }).catch(() => false)) {
        await passwordNext.click();
      } else {
        await passwordInput.press("Enter");
      }

      await page.waitForTimeout(1800);
    }

    await page.goto(BA_PORTAL_URL, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForURL(/qaheroes\.com\/BAPortal\//i, { timeout: 30000 });
    await page.bringToFront();
    await page.waitForTimeout(400);
    console.log("Chrome profile sign-in handled (if required) and BA Portal is loaded.\n");
  } finally {
    await browser.close();
  }
}

export async function openChromeAndPrepareText(): Promise<void> {
  const ps = `
$url = 'https://accounts.google.com/'
if(-not (Test-Path "$env:TEMP\\rw-chrome-cdp")){
  New-Item -Path "$env:TEMP\\rw-chrome-cdp" -ItemType Directory | Out-Null
}

$args = @(
  '--new-window',
  '--remote-debugging-port=9222',
  "--user-data-dir=$env:TEMP\\rw-chrome-cdp",
  $url
)

Start-Process 'chrome.exe' -ArgumentList $args | Out-Null
Start-Sleep -Seconds 2

$deadline = (Get-Date).AddSeconds(12)
$cdpReady = $false
while((Get-Date) -lt $deadline -and -not $cdpReady){
  try {
    $sock = New-Object System.Net.Sockets.TcpClient
    $sock.Connect('127.0.0.1', 9222)
    if($sock.Connected){ $cdpReady = $true }
    $sock.Dispose()
  } catch {
    Start-Sleep -Milliseconds 300
  }
}

if(-not $cdpReady){ throw 'Chrome CDP port 9222 did not become ready.' }

$chromeWin = Get-Process chrome -ErrorAction SilentlyContinue | Where-Object {
  $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -match '(?i)qaheroes|BAPortal|BA Portal'
} | Select-Object -First 1

if(-not $chromeWin){
  $chromeWin = Get-Process chrome -ErrorAction SilentlyContinue | Where-Object {
    $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -notmatch '(?i)Sign In - Read&Write'
  } | Sort-Object StartTime -Descending | Select-Object -First 1
}

if(-not $chromeWin){
  $chromeWin = Get-Process chrome -ErrorAction SilentlyContinue | Where-Object {
    $_.MainWindowHandle -ne 0
  } | Sort-Object StartTime -Descending | Select-Object -First 1
}

$ws = New-Object -ComObject WScript.Shell
if($chromeWin){
  [void]$ws.AppActivate($chromeWin.Id)
}
Start-Sleep -Milliseconds 400
Write-Output 'Chrome opened for profile sign-in preparation.'
`;

  await runPowerShell(ps);
  await ensureChromeProfileSignedInAndOpenBaPortal();
}

export async function selectTextInChrome(): Promise<void> {
  const selectedTitle = await withBaPortalPage(async (page) => {
    return await page.evaluate(() => {
      const trySelectTopHeadingInDocument = (doc: Document): string | null => {
        const selectors = [
          "h1",
          "header h1",
          "main h1",
          "[role='heading'][aria-level='1']",
          "h2",
          "[role='heading']",
          "header h2",
          "main h2"
        ];

        const candidates = Array.from(
          doc.querySelectorAll<HTMLElement>(selectors.join(","))
        ).filter((el) => {
          const rect = el.getBoundingClientRect();
          const text = (el.innerText || el.textContent || "").trim();
          const style = doc.defaultView?.getComputedStyle(el);
          return (
            rect.width > 0 &&
            rect.height > 0 &&
            rect.top >= 0 &&
            rect.top < 350 &&
            text.length >= 2 &&
            style?.visibility !== "hidden" &&
            style?.display !== "none"
          );
        });

        candidates.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);

        const target = candidates[0];
        if (!target) {
          return null;
        }

        target.scrollIntoView({ block: "center", inline: "nearest" });
        target.focus?.();

        const sel = doc.getSelection();
        if (!sel) {
          return null;
        }

        const range = doc.createRange();
        range.selectNodeContents(target);
        sel.removeAllRanges();
        sel.addRange(range);

        const selectedText = (sel.toString() || "").trim();
        return selectedText.length > 0 ? selectedText : null;
      };

      const mainDocSelection = trySelectTopHeadingInDocument(document);
      if (mainDocSelection) {
        return mainDocSelection;
      }

      const iframes = Array.from(document.querySelectorAll("iframe"));
      for (const iframe of iframes) {
        try {
          const frameDoc = iframe.contentDocument;
          if (!frameDoc) {
            continue;
          }
          const frameSelection = trySelectTopHeadingInDocument(frameDoc);
          if (frameSelection) {
            return frameSelection;
          }
        } catch {
          // Cross-origin iframe, skip.
        }
      }

      return null;
    });
  });

  if (!selectedTitle) {
    throw new Error("Could not select the top title/heading on qaheroes BA Portal (document or iframe).");
  }

  console.log(`Selected BA Portal title text: "${selectedTitle}"\n`);
}

export async function focusChromeForPlayback(): Promise<void> {
  await withBaPortalPage(async (page) => {
    await page.bringToFront();
    await page.waitForTimeout(200);
  });

  const ps = `
$chromeWin = Get-Process chrome -ErrorAction SilentlyContinue | Where-Object {
  $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -match '(?i)qaheroes|BAPortal|BA Portal'
} | Select-Object -First 1

if(-not $chromeWin){
  $chromeWin = Get-Process chrome -ErrorAction SilentlyContinue | Where-Object {
    $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -notmatch '(?i)Sign In - Read&Write'
  } | Sort-Object StartTime -Descending | Select-Object -First 1
}

if(-not $chromeWin){
  $chromeWin = Get-Process chrome -ErrorAction SilentlyContinue | Where-Object {
    $_.MainWindowHandle -ne 0
  } | Sort-Object StartTime -Descending | Select-Object -First 1
}

$ws = New-Object -ComObject WScript.Shell
if(-not $chromeWin){ throw 'Could not locate Chrome BA Portal page for playback.' }
if(-not $ws.AppActivate($chromeWin.Id)){ throw 'Could not focus Chrome BA Portal page for playback.' }
Start-Sleep -Milliseconds 350
Write-Output 'Chrome BA Portal page focused for playback.'
`;

  await runPowerShell(ps);
}

export async function waitForChromeSpeechCompletion(): Promise<void> {
  const waitMs = Number(process.env.RW_CHROME_SPEECH_WAIT_MS || "7000");

  const ps = `
Start-Sleep -Milliseconds ${waitMs}
Write-Output 'Waited for Chrome sentence speech completion.'
`;

  await runPowerShell(ps);
}

export async function verifyChromeOutcome(actionName: string): Promise<void> {
  if (actionName !== "Settings") {
    return;
  }

  const ps = `
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

$deadline = (Get-Date).AddSeconds(30)
$found = $false

while((Get-Date) -lt $deadline -and -not $found){
  $root = [System.Windows.Automation.AutomationElement]::RootElement
  $all = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
  foreach($el in $all){
    try {
      if($el.Current.Name -match '(?i)settings' -and (-not $el.Current.IsOffscreen)){
        $found = $true
        break
      }
    } catch {}
  }
  if(-not $found){ Start-Sleep -Milliseconds 300 }
}

if(-not $found){ throw 'Settings outcome was not observed for Chrome scenario.' }
Write-Output 'Chrome scenario: settings outcome verified.'
`;

  await runPowerShell(ps);
}
