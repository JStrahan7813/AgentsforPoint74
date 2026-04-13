import { remote } from "webdriverio";
import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

function stripWrappingQuotes(value) {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }

  return value;
}

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) {
    return;
  }

  const fileContent = readFileSync(filePath, "utf-8");
  const lines = fileContent.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }

    const separatorIndex = line.indexOf("=");
    if (separatorIndex === -1) {
      continue;
    }

    const key = line.slice(0, separatorIndex).trim();
    const value = stripWrappingQuotes(line.slice(separatorIndex + 1).trim());

    if (!key) {
      continue;
    }

    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

const scriptDir = dirname(fileURLToPath(import.meta.url));
const resolvedEnvFile = process.env.RW_ENV_FILE
  ? resolve(process.cwd(), process.env.RW_ENV_FILE)
  : resolve(scriptDir, ".env.local");

loadEnvFile(resolvedEnvFile);

const appPath =
  process.env.RW_APP_PATH ||
  "C:\\Program Files (x86)\\Texthelp\\Read And Write 12\\ReadAndWrite.exe";

const workplaceEmail = process.env.RW_WORKPLACE_EMAIL || "testuser4@testdomain.com";
const workplaceConfirmEmail =
  process.env.RW_WORKPLACE_CONFIRM_EMAIL || "testuser4@testdomain.com";
const workplaceProductCode = process.env.RW_WORKPLACE_PRODUCT_CODE || "7QFZ9AUY";
const workplaceEmailBounds = process.env.RW_WORKPLACE_EMAIL_BOUNDS || "685,603,1230,668";
const workplaceConfirmEmailBounds =
  process.env.RW_WORKPLACE_CONFIRM_EMAIL_BOUNDS || "685,727,1230,791";
const workplaceProductCodeBounds =
  process.env.RW_WORKPLACE_PRODUCT_CODE_BOUNDS || "685,850,1230,914";
const workplaceSignInBounds = process.env.RW_WORKPLACE_SIGNIN_BOUNDS || "1098,928,1235,995";
const forceWorkplaceCoordinate = process.env.RW_FORCE_WORKPLACE_COORDINATE !== "0";
const splashSettleMs = Number(process.env.RW_SPLASH_SETTLE_MS || 12000);
const iconWaitMs = Number(process.env.RW_ICON_WAIT_MS || 30000);
const postIconClickSettleMs = Number(process.env.RW_POST_ICON_CLICK_SETTLE_MS || 3000);
const signInWaitMs = Number(process.env.RW_SIGNIN_WAIT_MS || 60000);
const controlWaitMs = Number(process.env.RW_CONTROL_WAIT_MS || 8000);
const toolbarWaitMs = Number(process.env.RW_TOOLBAR_WAIT_MS || 60000);
const alreadyRunningWaitMs = Number(process.env.RW_ALREADY_RUNNING_WAIT_MS || 8000);

async function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isNoSuchWindowError(error) {
  const message = `${error?.message ?? ""} ${error?.code ?? ""}`.toLowerCase();
  return message.includes("no such window") || message.includes("window has been closed");
}

async function safeClick(element, description) {
  try {
    await element.click();
    return true;
  } catch {
    console.log(`Click failed for ${description}. Continuing.`);
    return false;
  }
}

async function tryFindElement(client, selectors, timeoutMs = 10000) {
  const started = Date.now();

  while (Date.now() - started < timeoutMs) {
    for (const selector of selectors) {
      try {
        const elements = await client.$$(selector);
        if (elements.length > 0) {
          return elements[0];
        }
      } catch (error) {
        if (isNoSuchWindowError(error)) {
          return null;
        }
      }
    }
    await wait(300);
  }

  return null;
}

function escapePsSingleQuoted(text) {
  return String(text).replace(/'/g, "''");
}

function runCoordinateWorkplaceFallback() {
  const psScript = `
Add-Type -AssemblyName System.Windows.Forms
Add-Type -Namespace Win32 -Name NativeMethods -MemberDefinition @"
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern bool SetCursorPos(int X, int Y);
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, System.UIntPtr dwExtraInfo);
"@

$LEFTDOWN = 0x0002
$LEFTUP = 0x0004

function Click-Point([int]$x, [int]$y) {
  [Win32.NativeMethods]::SetCursorPos($x, $y) | Out-Null
  Start-Sleep -Milliseconds 80
  [Win32.NativeMethods]::mouse_event($LEFTDOWN, 0, 0, 0, [UIntPtr]::Zero)
  [Win32.NativeMethods]::mouse_event($LEFTUP, 0, 0, 0, [UIntPtr]::Zero)
  Start-Sleep -Milliseconds 120
}

function Get-InputPoint([string]$boundsText) {
  $parts = $boundsText.Split(',') | ForEach-Object { [int]($_.Trim()) }
  if ($parts.Count -ne 4) { throw "Invalid bounds: $boundsText" }
  $l = $parts[0]; $t = $parts[1]; $r = $parts[2]; $b = $parts[3]
  $x = [int]($l + [Math]::Max(35, ($r - $l) * 0.12))
  $y = [int](($t + $b) / 2)
  return @($x, $y)
}

function Focus-AndType([string]$boundsText, [string]$value) {
  $point = Get-InputPoint $boundsText
  Click-Point $point[0] $point[1]
  Click-Point $point[0] $point[1]

  Start-Sleep -Milliseconds 80
  [System.Windows.Forms.SendKeys]::SendWait('^a')
  Start-Sleep -Milliseconds 60
  [System.Windows.Forms.SendKeys]::SendWait('{BACKSPACE}')
  Start-Sleep -Milliseconds 60

  Set-Clipboard -Value $value
  Start-Sleep -Milliseconds 60
  [System.Windows.Forms.SendKeys]::SendWait('^v')
  Start-Sleep -Milliseconds 140
}

Focus-AndType '${escapePsSingleQuoted(workplaceEmailBounds)}' '${escapePsSingleQuoted(workplaceEmail)}'
Focus-AndType '${escapePsSingleQuoted(workplaceConfirmEmailBounds)}' '${escapePsSingleQuoted(workplaceConfirmEmail)}'
Focus-AndType '${escapePsSingleQuoted(workplaceProductCodeBounds)}' '${escapePsSingleQuoted(workplaceProductCode)}'

$signInPoint = Get-InputPoint '${escapePsSingleQuoted(workplaceSignInBounds)}'
Click-Point $signInPoint[0] $signInPoint[1]
`;

  execFileSync(
    "powershell",
    ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", psScript],
    { stdio: "inherit" }
  );
}

async function clickShowReadWriteIcon(client, desktopClient) {
  console.log(`Looking for top-right Show Read&Write icon for up to ${iconWaitMs}ms...`);

  const rwIconSelectors = [
    '//*[@Name="Show Read&Write"]',
    '//*[@HelpText="Show Read&Write"]',
  ];

  let rwIcon = await tryFindElement(client, rwIconSelectors, iconWaitMs);
  if (!rwIcon) {
    rwIcon = await tryFindElement(desktopClient, rwIconSelectors, 5000);
  }

  if (!rwIcon) {
    throw new Error('Unable to find top-right "Show Read&Write" icon.');
  }

  await safeClick(rwIcon, "Show Read&Write icon");
  console.log(`Show Read&Write icon clicked. Waiting ${postIconClickSettleMs}ms for sign-in page...`);
  await wait(postIconClickSettleMs);
}

async function dismissAlreadyRunningPromptIfPresent(desktopClient) {
  const prompt = await tryFindElement(
    desktopClient,
    [
      '//*[contains(@Name,"already running")]',
      '//*[contains(@Name,"Read&Write is already running")]',
      '//*[contains(@Name,"Read And Write is already running")]',
    ],
    alreadyRunningWaitMs
  );

  if (!prompt) {
    return;
  }

  console.log("Detected already-running prompt. Dismissing it.");

  const dismissButton = await tryFindElement(
    desktopClient,
    [
      '//*[@Name="OK"]',
      '//*[@Name="Close"]',
      '//*[@Name="Continue"]',
      '//*[@AutomationId="2"]',
      '//*[@ControlType="ControlType.Button"]',
    ],
    5000
  );

  if (!dismissButton) {
    throw new Error("Already-running prompt detected, but no dismiss button was found.");
  }

  await safeClick(dismissButton, "already-running prompt button");
  await wait(700);
}

async function waitForSignInPageAndClickWorkplace(client) {
  console.log(`Waiting up to ${signInWaitMs}ms for the Edge sign-in page...`);

  const signInPageMarker = await tryFindElement(
    client,
    [
      '//*[contains(@Name,"Sign In - Read&Write for Windows")]',
      '//*[contains(@Name,"auth.texthelp.com")]',
      '//*[contains(@Name,"Read&Write for Windows") and contains(@Name,"Sign In")]',
      '//*[@Name="My Workplace email"]',
      '//*[@HelpText="My Workplace email"]',
    ],
    signInWaitMs
  );

  if (!signInPageMarker) {
    throw new Error("Sign-in page was not detected after clicking Show Read&Write icon.");
  }

  const workplaceButton = await tryFindElement(
    client,
    [
      '//*[@Name="My Workplace email"]',
      '//*[@HelpText="My Workplace email"]',
      '//*[@ControlType="ControlType.Button" and contains(@Name,"Workplace")]',
    ],
    controlWaitMs
  );

  if (!workplaceButton) {
    throw new Error('Sign-in page appeared, but "My Workplace email" button was not found.');
  }

  await safeClick(workplaceButton, "My Workplace email button");
  console.log("Clicked My Workplace email button.");
}

async function handleWorkplaceSignInIfPresent(client) {
  console.log("Completing workplace sign-in form.");

  if (forceWorkplaceCoordinate) {
    runCoordinateWorkplaceFallback();
    return true;
  }

  const emailField = await tryFindElement(
    client,
    [
      '//*[@AutomationId="email"]',
      '//*[@Name="Email Address"]',
      '(//*[@ControlType="ControlType.Edit"])[1]',
    ],
    controlWaitMs
  );

  if (!emailField) {
    runCoordinateWorkplaceFallback();
    return true;
  }

  await emailField.setValue(workplaceEmail);

  const confirmEmailField = await tryFindElement(
    client,
    [
      '//*[@AutomationId="confirmEmail"]',
      '//*[@Name="Confirm email address"]',
      '(//*[@ControlType="ControlType.Edit"])[2]',
    ],
    controlWaitMs
  );
  if (confirmEmailField) {
    await confirmEmailField.setValue(workplaceConfirmEmail);
  }

  const productCodeField = await tryFindElement(
    client,
    [
      '//*[@AutomationId="productCode"]',
      '//*[@Name="Product code"]',
      '(//*[@ControlType="ControlType.Edit"])[3]',
    ],
    controlWaitMs
  );

  if (!productCodeField) {
    runCoordinateWorkplaceFallback();
    return true;
  }

  await productCodeField.setValue(workplaceProductCode);

  const signInButton = await tryFindElement(
    client,
    [
      '//*[@Name="Sign in"]',
      '//*[@AutomationId="SignIn"]',
      '//*[@HelpText="Sign in"]',
      '//*[@ControlType="ControlType.Button" and contains(@Name,"Sign in")]',
    ],
    controlWaitMs
  );

  if (signInButton) {
    await safeClick(signInButton, "Workplace Sign in button");
    return true;
  }

  runCoordinateWorkplaceFallback();
  return true;
}

async function assertToolbarVisible(client, desktopClient) {
  const selectors = [
    '//*[@ControlType="ControlType.ToolBar"]',
    '//*[@Name="Read&Write"]',
    '//*[@Name="Read And Write"]',
  ];

  let toolbar = await tryFindElement(client, selectors, toolbarWaitMs);
  if (!toolbar) {
    toolbar = await tryFindElement(desktopClient, selectors, toolbarWaitMs);
  }

  if (!toolbar) {
    throw new Error("Read&Write toolbar was not detected after launch/sign-in.");
  }

  console.log("Toolbar detected.");
}

async function main() {
  const client = await remote({
    hostname: process.env.WINDOWS_DRIVER_HOST || "127.0.0.1",
    port: Number(process.env.WINDOWS_DRIVER_PORT || 4723),
    path: "/",
    capabilities: {
      platformName: "Windows",
      "appium:automationName": "Windows",
      "appium:app": appPath,
      "appium:newCommandTimeout": 120,
    },
    logLevel: process.env.WDIO_LOG_LEVEL || "error",
  });

  const desktopClient = await remote({
    hostname: process.env.WINDOWS_DRIVER_HOST || "127.0.0.1",
    port: Number(process.env.WINDOWS_DRIVER_PORT || 4723),
    path: "/",
    capabilities: {
      platformName: "Windows",
      "appium:automationName": "Windows",
      "appium:app": "Root",
      "appium:newCommandTimeout": 120,
    },
    logLevel: process.env.WDIO_LOG_LEVEL || "error",
  });

  try {
    console.log(`Waiting ${splashSettleMs}ms for Read&Write loading screen to settle...`);
    await wait(splashSettleMs);

    await dismissAlreadyRunningPromptIfPresent(desktopClient);
    await clickShowReadWriteIcon(client, desktopClient);
    await dismissAlreadyRunningPromptIfPresent(desktopClient);
    await waitForSignInPageAndClickWorkplace(desktopClient);
    await handleWorkplaceSignInIfPresent(desktopClient);
    await assertToolbarVisible(client, desktopClient);

    console.log("Desktop hybrid smoke completed.");
  } finally {
    try {
      await desktopClient.deleteSession();
    } catch {
      // Ignore cleanup errors.
    }

    try {
      await client.deleteSession();
    } catch {
      // Ignore cleanup errors.
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
