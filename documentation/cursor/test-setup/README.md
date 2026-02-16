# Test Setup (Playwright) — Skill README

This Cursor **skill** sets up a full Playwright test automation environment in your project. The agent will create the config, folders, dependencies, an example test, and a project README.

---

## What this skill does

- Creates **package.json** with Playwright, TypeScript, Allure, axe-core, and related dependencies  
- Creates **agent-config.json** with your chosen `baseUrl`, test folder, and feature folder  
- Creates **playwright.config.ts** that loads settings from `agent-config.json` (ES modules, Allure, global setup)  
- Creates the **directory structure** (test dir, feature dir, `{testDir}/setup`)  
- Adds a **global setup** placeholder (`{testDir}/setup/global.setup.ts`) for pre-run logic (e.g. login)  
- Installs dependencies (`npm install`, `npx playwright install`)  
- Adds an **example test** that uses the configured base URL  
- Creates a **README.md** in the project root explaining the environment  

---

## How to use it

### 1. Trigger the skill

In Cursor, ask in natural language. The agent will use this skill when you say things like:

- *"Create a Playwright test environment"*
- *"Set up a playwright test environment"*
- *"I need a Playwright test environment setup"*
- *"Initialize Playwright tests"*

### 2. Answer the questions

The agent **will ask you** before creating anything:

| Question | What to provide | Default if you say "defaults" |
|----------|-----------------|--------------------------------|
| **Where should the test folder be created?** | e.g. `./tests`, `./tests/e2e`, `./e2e` | `./tests` |
| **Where should the feature folder be?** | e.g. `./features`, `./tests/e2e/features` | `./features` |
| **What is the base URL of the app under test?** | e.g. `https://localhost:3000`, `https://www.example.com` | (use a placeholder; you can edit `agent-config.json` later) |

You can reply with specific paths and URL, or say **"use defaults"** (or **"defaults"**) for the first two and optionally give a base URL.

### 3. Let the agent run

After you answer, the agent will create all files, run `npm install` and `npx playwright install`, and optionally run a quick test to verify. You’ll get a summary of what was created and how to run tests.

---

## What gets created

| Item | Purpose |
|------|---------|
| `package.json` | Dependencies (Playwright, Allure, TypeScript, etc.) and npm scripts |
| `agent-config.json` | Shared config: `baseUrl`, `testDir`, `featureDir` (Playwright config reads this) |
| `playwright.config.ts` | Playwright config; loads from `agent-config.json`, sets Allure and global setup |
| `tsconfig.json` | TypeScript/ES module config |
| `{testDir}/setup/global.setup.ts` | Placeholder for one-time pre-run code (e.g. login) |
| `{testDir}/example.spec.ts` | Sample test using the base URL |
| `README.md` | Explains the Playwright environment (install, config, structure, how to run tests) |

Folders: your chosen `testDir`, `featureDir`, and `{testDir}/setup`.

---

## Where this skill lives

- **Project skill** (this repo): `.cursor/skills/test-setup/`  
  Only available in this project.

- **Personal skill** (all projects): Copy the whole `test-setup` folder to  
  `%USERPROFILE%\.cursor\skills\test-setup\` (Windows) or `~/.cursor/skills/test-setup/` (Mac/Linux).  
  Then you can ask for a Playwright test environment in any repo.

---

## Full instructions (for the agent)

The exact steps and rules the agent follows are in **[SKILL.md](SKILL.md)** in this folder. This README is for humans; SKILL.md is what Cursor uses to run the skill.
