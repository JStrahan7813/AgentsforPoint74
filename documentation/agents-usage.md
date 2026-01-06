# AI Test Creator – Agents Usage Guide

> Last updated: 2026-01-06

This guide explains the purpose of each agent, how to run them, and how to use them together in a clean, repeatable workflow.

## Table of Contents
- [Overview](#overview)
- [Prerequisites](#prerequisites)
- [MCP Installation & Verification](#mcp-installation--verification)
- [Running Agents](#running-agents)
- [Setup Agent](#setup-agent)
- [Analyst Agent](#analyst-agent)
- [Test Scripter Agent](#test-scripter-agent)
- [Test Fixer Agent](#test-fixer-agent)
- [Test Runner Agent](#test-runner-agent)
- [Orchestrated Workflow](#orchestrated-workflow)
- [Quick Start](#quick-start)
- [Troubleshooting](#troubleshooting)
- [Reference Commands](#reference-commands)

## Overview
The AI Test Creator pipeline uses five agents:

1. Setup Agent – prepares the local test environment.
2. Analyst Agent – converts an Azure DevOps PBI to Gherkin.
3. Test Scripter Agent – turns Gherkin into Playwright tests.
4. Test Fixer Agent – adjusts tests to make them pass reliably.
5. Test Runner Agent – executes tests and applies self-healing.

Each agent can be run individually or chained in sequence.

## Prerequisites
- Node.js (LTS) and npm installed.
- Playwright installed and browsers set up.
- Azure DevOps MCP installed and enabled.
- Playwright MCP installed and enabled.

Install Playwright (if not already):

```powershell
npx playwright install
```

MCP setup (required for agents):

- Azure DevOps MCP: install and enable the DevOps MCP in your environment (VS Code or your agent runner). Authentication is handled via browser on first invocation; no PAT is required.
- Playwright MCP: install and enable the Playwright MCP to allow agents to generate, fix, and run tests.
- Verify both MCPs are active before running agents.

## MCP Installation & Verification
Ensure both MCPs are installed and enabled prior to running agents.

Common test commands (validated in this repo):

```powershell
npm test
npm run test:headed
npx playwright test
npx playwright test --headed
```

## Running Agents
Agents are defined under `.github/agents/*.md.agent.md`. You can run them via your configured agent runner or inside VS Code using Copilot Agents (depending on your setup).

- VS Code: open the desired `.md.agent.md` file and use your agent runner integration to execute it.
- CLI: if you have a script/runner wired up, run it against the `.md.agent.md` file for the agent you want.

Example (existing runner file reference):
- Test Runner agent file: [.github/agents/test_runner-agent.md.agent.md](../.github/agents/test_runner-agent.md.agent.md)

> Note: Exact run integration may vary by environment. If you have npm scripts like `agent:setup`, `agent:analyst`, etc., prefer those.

## Setup Agent
**Purpose:** Initialize and validate the local Playwright testing environment.

**Input Prompt:**
- Setup the test enviroment.
**Outputs:**
- Installed browsers, validated project structure, ready-to-run example test.
**Input Prompt:**
- base url is https://someurl.com
**Outputs:**
- Base url updated in global.setup.ts

## Analyst Agent
**Purpose:** Generate Gherkin scenarios from an Azure DevOps PBI using a user-provided ID.

**Input Prompt:**
- Create for Product Backlog Item 67842
- Note ensure the PBI in Devops has a good description and acceptance criteria. 
**Outputs:**
- Gherkin feature file(s), typically under `features`.


## Test Scripter Agent
**Purpose:** Convert Gherkin scenarios into executable Playwright test files.

**Inputs: (No prompt needed)**
- Gherkin feature file(s) from the Analyst Agent
**Outputs:**
- Playwright test files (e.g., under `tests/`)


## Test Fixer Agent
**Purpose:** Make generated Playwright tests robust and passing.

**What it does:**
- Adjusts selectors, add waits as needed, stabilizes navigation flows
- May re-run tests and iterate until stable
**Inputs: (No prompt needed)**
- Playwright test files produced by the Test Scripter Agent
**Outputs:**
- Updated Playwright tests with improved reliability



## Test Runner Agent
**Purpose:** Execute tests and apply self‑healing on failures.

**Inputs: (No prompt needed)**
- Final Playwright tests
**Outputs:**
- Test results, reports, and updated tests if self‑healing applies



## Orchestrated Workflow
Use the agents in this order:

1. [Setup Agent](#setup-agent)
   - Initialize browsers and environment.
2. [Analyst Agent](#analyst-agent)
   - Provide `PBI_ID` and ADO context. Generates Gherkin.
3. [Test Scripter Agent](#test-scripter-agent)
   - Converts Gherkin into Playwright tests.
4. [Test Fixer Agent](#test-fixer-agent)
   - Stabilizes tests until they pass locally.
5. [Test Runner Agent](#test-runner-agent)
   - Runs tests; applies self‑healing on failures.

> Tip: Commit artifacts after each stage to keep a clear history of generated Gherkin, raw scripts, and stabilized tests.

## Quick Start
- Ensure prerequisites are met.
- Run the agents in sequence:
  1. Setup Agent
  2. Analyst Agent (input: `PBI_ID`) (input: 'base test url' when prompted)
  3. Test Scripter Agent
  4. Test Fixer Agent
  5. Test Runner Agent
- Validate with headed run for debugging:


## Troubleshooting
- Playwright not installed: run `npx playwright install`.
- Azure DevOps auth: on first use the DevOps MCP opens a browser window to authenticate; ensure the DevOps MCP is installed and enabled.
- Flaky tests: re‑run the Test Fixer Agent to stabilize selectors/waits.
- Headless vs headed differences: test with `--headed` to observe UI timing.

## Reference Commands
Useful local commands that are known to work here:

```powershell
npm test
npm run test:headed
npx playwright test
npx playwright test --headed
```
