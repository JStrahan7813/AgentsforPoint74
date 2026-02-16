# Project Structure

This document describes the folders and files created by running the Test Setup agent (.github/agents/test_setup.agent.md). It reflects the current state after execution f the setup agent.

## Overview
- [package.json](../package.json): Project scripts and devDependencies.
  - Scripts: `test`, `test:headed`, `test:ui`, `install:browsers`, `codegen`.
  - Dev deps: `@playwright/test`, `playwright`, `typescript`, `ts-node`.
- [agent-config.json](../agent-config.json): Shared test configuration.
  - `baseUrl`: https://everway.com
  - `testDir`: ./tests
  - `featureDir`: ./features
- [playwright.config.ts](../playwright.config.ts): Playwright configuration.
  - Loads `baseUrl` and `testDir` from `agent-config.json`.
  - Sets `use.baseURL` for tests and `globalSetup: './tests/setup/global.setup.ts'`.
  - ESM-safe resolution for project root.
- [tests](../tests): Test sources.
  - [example.spec.ts](../tests/example.spec.ts): Sample test that navigates to `/` using the configured base URL and tolerates host redirects (e.g., www).
  - [setup/global.setup.ts](../tests/setup/global.setup.ts): Place holder global setup that runs once before all tests.
- [features](../features): Placeholder for feature files or higher-level specs.
- [documentation](./): Project documentation.
  - [agents-usage.md](./agents-usage.md): Agent usage notes.
  - [README.md](./README.md): This document.
- [.github/agents/test_setup.agent.md](../.github/agents/test_setup.agent.md): Test Setup agent definition that orchestrates initialization.

## File Details
- [package.json](../package.json)
  - `type: module` via Node ESM; scripts use Playwright CLI.
- [agent-config.json](../agent-config.json)
  - Central point to change `baseUrl` for all tests without touching code.
- [playwright.config.ts](../playwright.config.ts)
  - Reads `agent-config.json`; configures `testDir`, reporter, retries, and tracing on first retry.
- [tests/example.spec.ts](../tests/example.spec.ts)
  - Verifies the home page is reachable; compares hostnames to allow redirects.
- [tests/setup/global.setup.ts](../tests/setup/global.setup.ts)
  - Hook for pre-run logic (e.g., login, seeding, storage state preparation).

## Expected Layout
```
AI_Test_Creator/
├─ package.json
├─ agent-config.json
├─ playwright.config.ts
├─ documentation/
│  ├─ agents-usage.md
│  └─ README.md  ← (this file)
├─ features/
├─ tests/
│  ├─ example.spec.ts
│  └─ setup/
│     └─ global.setup.ts
└─ .github/
   └─ agents/
      └─ test_setup.agent.md
```

## Usage
- Install browsers (first time): `npm run install:browsers`
- Run tests headless: `npm test`
- Run tests headed: `npm run test:headed`

## Next Steps
- Add domain-specific tests under [tests](../tests).
- Add feature specifications under [features](../features) if applicable.
- Implement pre-run logic in [tests/setup/global.setup.ts](../tests/setup/global.setup.ts) (e.g., authenticated storage state).
