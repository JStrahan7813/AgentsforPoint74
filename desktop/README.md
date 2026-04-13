# Read&Write Desktop Hybrid Smoke

This project includes a starter smoke runner for the Read&Write Windows desktop app where sign-in may appear in Microsoft browser/WebView UI.

## File

- `desktop/readwrite-hybrid-smoke.mjs`

## What it does

1. Launches Read&Write via Windows Appium session.
2. Waits for the loading/splash phase to settle.
3. Looks for the small RW icon and clicks it to trigger sign-in.
4. Detects sign-in UI if it appears.
5. Performs AAD email/password flow when credentials are provided.
6. Waits for toolbar presence and reports success/failure.

## Prerequisites

1. Install Node dependencies:
   - `npm install`
2. Install and run Appium server with Windows automation support.
3. Ensure Windows driver endpoint is available (default `http://127.0.0.1:4723/`).
4. Confirm app path exists:
   - `C:\Program Files (x86)\Texthelp\Read And Write 12\ReadAndWrite.exe`

## Environment variables

- `RW_APP_PATH` (optional): override app executable path.
- `RW_SIGNIN_USER` (required if login prompt appears)
- `RW_SIGNIN_PASSWORD` (required if login prompt appears)
- `RW_WORKPLACE_EMAIL` (optional, default `testuser4@testdomain.com`)
- `RW_WORKPLACE_CONFIRM_EMAIL` (optional, default `testuser4@testdomain.com`)
- `RW_WORKPLACE_PRODUCT_CODE` (optional, default `7QFZ9AUY`)
- `RW_WORKPLACE_EMAIL_BOUNDS` (optional, default `685,603,1230,668`)
- `RW_WORKPLACE_CONFIRM_EMAIL_BOUNDS` (optional, default `685,727,1230,791`)
- `RW_WORKPLACE_PRODUCT_CODE_BOUNDS` (optional, default `685,850,1230,914`)
- `RW_WORKPLACE_SIGNIN_BOUNDS` (optional, default `1098,928,1235,995`)
- `RW_FORCE_WORKPLACE_COORDINATE` (optional, default `1`)
- `WINDOWS_DRIVER_HOST` (optional, default `127.0.0.1`)
- `WINDOWS_DRIVER_PORT` (optional, default `4723`)
- `WDIO_LOG_LEVEL` (optional, default `error`)
- `RW_SPLASH_SETTLE_MS` (optional, default `15000`)
- `RW_ICON_WAIT_MS` (optional, default `45000`)
- `RW_POST_ICON_CLICK_SETTLE_MS` (optional, default `6000`)
- `RW_ICON_BOUNDS` (optional, format `left,top,right,bottom`)
- `RW_SIGNIN_WAIT_MS` (optional, default `90000`)
- `RW_CONTROL_WAIT_MS` (optional, default `20000`)
- `RW_TOOLBAR_WAIT_MS` (optional, default `90000`)
- `RW_ALREADY_RUNNING_WAIT_MS` (optional, default `8000`)
- `RW_SCREENSHOTS` (optional, default enabled; set `0` to disable)
- `RW_SCREENSHOT_DIR` (optional, default `desktop/artifacts/screenshots`)
- `RW_WORD_PLAYBACK_FLOW` (optional, default enabled; set `0` to skip Word playback validation)
- `RW_WORD_LAUNCH_WAIT_MS` (optional, default `15000`)
- `RW_PLAYBACK_STATE_WAIT_MS` (optional, default `12000`)

### Local env file (recommended)

The desktop runner automatically loads values from:

- `desktop/.env.local`

Edit this file with your credentials, then run the automation command.

To use a different file path, set:

- `RW_ENV_FILE`

Example:

```powershell
$env:RW_ENV_FILE="desktop/.env.local"
npm run desktop:rw:all
```

## Run

From project root:

- `npm run desktop:rw:smoke`

## Automated Appium startup

From project root:

- `npm run appium:start`

This command will:

1. Check that Appium can be executed through npx.
2. Ensure Appium Windows driver is installed.
3. Start Appium on `http://127.0.0.1:4723` when not already running.
4. Wait until the Appium status endpoint is ready.

To start Appium and immediately run the desktop smoke in one step:

- `npm run desktop:rw:auto`
- `npm run desktop:rw:all`

## One-command full flow (what you asked for)

This single command performs all steps in one automation:

1. Ensure Appium is installed and running.
2. Launch Read&Write in Windows.
3. Detect Microsoft sign-in UI if shown.
4. Sign in using provided credentials.
5. Wait for toolbar visibility.
6. Open Microsoft Word, type sample text, mouse-drag to select text, press Play on Read&Write toolbar, and validate active playback state.

PowerShell example:

```powershell
npm run desktop:rw:all
```

## Notes

- The desktop runner now uses a single-instance lock file at `desktop/artifacts/rw-automation.lock` to prevent overlapping runs that can relaunch Read&Write repeatedly.
- If a run is interrupted abruptly and you are sure no run is active, delete `desktop/artifacts/rw-automation.lock` before retrying.
- Toolbar selectors are starter values and should be tightened using your actual UI Automation names/automation IDs.
- If your tenant uses MFA/conditional access, you may need a manual step in the sign-in flow.
- If automation reaches the loading screen and sign-in appears late, increase `RW_SPLASH_SETTLE_MS` and `RW_SIGNIN_WAIT_MS` in `desktop/.env.local`.
- If sign-in is only available after clicking a small RW icon, increase `RW_ICON_WAIT_MS` and `RW_POST_ICON_CLICK_SETTLE_MS`.
- If the icon is visible but selector matching is unreliable, set `RW_ICON_BOUNDS` from Inspect/Accessibility Insights (for example `1445,6,1505,66`).
- If Workplace web fields are not exposed to WinAppDriver, the runner will use coordinate fallback based on the `RW_WORKPLACE_*_BOUNDS` values.
- Set `RW_FORCE_WORKPLACE_COORDINATE=1` to skip slow UIA probing and use the faster coordinate path immediately.
- If you see a "Read&Write is already running" prompt, keep `RW_ALREADY_RUNNING_WAIT_MS` enabled so the script dismisses it and continues against the existing instance.
- The runner now captures screenshots at key workflow steps; check `desktop/artifacts/screenshots/<timestamp>/` after each run.
