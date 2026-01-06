# AI Test Creator - Playwright Setup

This repository is configured for Playwright + TypeScript E2E tests.

## Configuration
- Shared config: see `agent-config.json` for:
  - `baseUrl`: target app URL (currently https://everway.com)
  - `testDir`: default `./tests`
  - `featureDir`: default `./features`

## Install

```bash
npm install
npm run pw:install
```

## Run Tests

```bash
npm test
# Or run the UI test runner
npm run test:ui
```

## Notes
- `playwright.config.ts` reads `agent-config.json` to set `use.baseURL` and `testDir`.
- The sample test in `./tests/example.spec.ts` uses `page.goto('/')`, which resolves to the configured `baseUrl`.
