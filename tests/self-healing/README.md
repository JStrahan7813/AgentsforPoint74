# Self-Healing Test Sandbox

Use this folder to verify the Test Fixer Agent can repair a predictable Playwright failure.

## Files

- `broken-self-healing.spec.ts`: intentionally failing test (wrong selector).
- `flaky-self-healing.spec.ts`: intentionally failing test (timing/visibility timeout).

## Expected behavior

1. Initial run fails at `#submit-btn` not found.
2. Run the Test Fixer Agent.
3. Agent updates selector to `#submit` (or equivalent stable locator).
4. Re-run test and confirm it passes.

## Suggested command

If `npx playwright ...` fails with `spawn UNKNOWN` or `Could not determine Node.js install directory`, use the local CLI directly.

```powershell
node .\node_modules\@playwright\test\cli.js test tests/self-healing/broken-self-healing.spec.ts --headed --workers=1
```

Run the timing probe:

```powershell
node .\node_modules\@playwright\test\cli.js test tests/self-healing/flaky-self-healing.spec.ts --headed --workers=1
```

Run both probes:

```powershell
node .\node_modules\@playwright\test\cli.js test tests/self-healing --headed --workers=1
```

Alternative via npm script from `C:\Agents\Agents`:

```powershell
npm run test:self-healing
```

## Pass criteria for fixer validation

- Test passes without manual edits.
- Fixer explains what was changed.
- No unrelated files are modified.
