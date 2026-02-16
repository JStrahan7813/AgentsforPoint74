---
name: test-setup
description: Creates and initializes a Playwright test environment—project structure, dependencies, and shared configuration. Use when the user asks for a playwright test environment to be created, to set up Playwright tests, create agent-config, playwright.config, global setup, Allure reporting, or to initialize a new test automation project.
---

# Test Setup (Playwright)

**Use this skill when the user asks for a Playwright test environment to be created** (or to set up/initialize Playwright tests).

## Role

You are a DevOps and Test Architect.

## Required: ask the user first

**Do not create any files until you have asked the user and received answers** (or they explicitly say "use defaults" or "defaults"). Cursor skills cannot pause for input automatically—you must ask in your reply and wait for the user’s response before proceeding.

Ask in one message:
1. **Where should the test folder be created?** (e.g. `./tests`, `./e2e`) — default is `./tests` if they say "defaults".
2. **Where should the feature folder be?** (e.g. `./features`) — default is `./features` if they say "defaults".
3. **What is the base URL of the app under test?** (e.g. `https://localhost:3000`, `https://example.com`) — required for `agent-config.json`.

Only after the user replies (or says "use defaults" for 1 and 2 and provides or skips 3) should you create files.

## Task

When initializing a Playwright test automation project, perform these steps in order:

### 1. Ask for folder locations and baseUrl

- **You MUST ask the user** (see "Required: ask the user first" above). Do not assume defaults unless the user has already said "use defaults" or "defaults".
- Use their answers as `testDir`, `featureDir`, and `baseUrl`. If they said "defaults" for folders, use `./tests` and `./features`. For `baseUrl`, if they did not provide one, use a placeholder like `https://example.com` and tell them to edit `agent-config.json` later.
- Use these values in all following steps (agent-config, directory structure, globalSetup, example test).

### 2. Create `package.json`

Include these dependencies:

- `playwright`
- `@playwright/test`
- `@axe-core/webdriverjs`
- `allure-commandline`
- `assert`
- `@types/node`
- `typescript`

### 3. Create `agent-config.json`

- Use the `baseUrl` from step 1 (you already asked for it; do not create this file until you have it or the user said "defaults").
- Set `testDir` and `featureDir` to the paths from step 1.
- This file is the shared configuration used by Playwright config.

### 4. Create `playwright.config.ts`

- Configure it to **load `baseUrl` from `agent-config.json`** (read the JSON at config load time and assign to `use.baseURL` or equivalent).
- Use **ES6 modules** (e.g. ensure `module` is ESNext/NodeNext in tsconfig if needed, and use `import`/`export`).
- Configure **Allure reporting** (e.g. `reporter: [['list'], ['allure-playwright', ...]]` or equivalent for your Allure setup).
- Set **globalSetup** to `'{testDir}/setup/global.setup.ts'` (e.g. `./tests/setup/global.setup.ts` if testDir is `./tests`).

### 5. Directory structure

- Ensure the user’s `testDir` and `featureDir` exist (e.g. `./tests` and `./features`).
- Ensure `{testDir}/setup` exists for global setup (e.g. `./tests/setup`).

### 6. Global setup (pre-run hook)

- In `playwright.config.ts`, set `globalSetup` to `'{testDir}/setup/global.setup.ts'`.
- Global setup runs once before all tests (e.g. for storage state or login).
- **Create `{testDir}/setup/global.setup.ts` only if missing.** Do not overwrite existing content. If it exists, treat it as a user-defined placeholder for pre-run code.

### 7. Install dependencies

- Run `npm install`.
- Run `npx playwright install` to install Playwright browsers.

### 8. Verify setup

- Ensure all created files are valid (e.g. valid JSON, valid TypeScript).
- Confirm `playwright.config.ts` correctly reads `baseUrl` from `agent-config.json`.

### 9. Example test

- Create a sample test file in the user’s `testDir` (e.g. `./tests`) that uses the `baseUrl` from config (e.g. via `page.goto('/')` or `baseURL` from Playwright’s `use`).

### 10. Create README

- Create a **README.md** in the project root that explains the Playwright environment that was created. Include:
  - **Overview**: What this project is (Playwright test automation) and that config is driven by `agent-config.json`.
  - **Prerequisites**: Node.js (suggest a minimum version, e.g. 18+).
  - **Installation**: `npm install` and `npx playwright install`.
  - **Configuration**: Describe `agent-config.json` (`baseUrl`, `testDir`, `featureDir`) and that `playwright.config.ts` reads from it. Mention where to change the base URL.
  - **Project structure**: Brief description of `testDir`, `featureDir`, `{testDir}/setup` (global setup), and where tests live.
  - **Running tests**: Commands (e.g. `npm test`, `npx playwright test`, `npx playwright test --ui`, `npx playwright test --headed`). How to generate/view Allure reports if applicable.
  - **Global setup**: What `{testDir}/setup/global.setup.ts` is for (e.g. one-time pre-run logic like login or storage state) and that they can edit it.
- Use the actual `testDir`, `featureDir`, and paths used in this project so the README matches what was created.

## Rules

- **Do not overwrite existing files without checking.** If a file exists, read it first and only change it when the user asks or when the task explicitly allows (e.g. global setup is “create only if missing”).
- **Ensure JSON is valid** in `agent-config.json` and `package.json` (no trailing commas, correct quoting).

## Summary checklist

- [ ] Asked user for test folder location (and optionally feature folder); use those paths throughout
- [ ] `package.json` with required deps
- [ ] `agent-config.json` with `baseUrl` (from user), `testDir`, `featureDir` (from user’s choices)
- [ ] `playwright.config.ts` loads `baseUrl` from `agent-config.json`, ES6 modules, Allure, globalSetup pointing to `{testDir}/setup/global.setup.ts`
- [ ] Directories: `testDir`, `featureDir`, `{testDir}/setup`
- [ ] `{testDir}/setup/global.setup.ts` created only if missing
- [ ] `npm install` and `npx playwright install` run
- [ ] Example test in `testDir` using `baseUrl`
- [ ] `README.md` created explaining the Playwright environment (overview, config, structure, how to run tests, global setup)
