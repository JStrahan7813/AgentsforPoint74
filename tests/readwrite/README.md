# Read&Write Desktop Test Scaffold

This folder is a clean starter structure for cross-app Read&Write testing.

## Structure

- `config`: environment and timing settings.
- `data`: reusable users, text fixtures, and expected outcomes.
- `controls`: reusable app and toolbar interaction helpers.
- `flows`: reusable end-to-end step sequences.
- `specs`: app-specific smoke and feature tests.

## Suggested test order 

1. Run `specs/word/word-smoke.spec.ts`.
2. Run `specs/chrome/chrome-smoke.spec.ts`.
3. Run `specs/edge/edge-smoke.spec.ts`.

## Run commands 

- Single command for all smoke tests:
	- `npm run test:rw:smoke-all`
- Individual commands:
	- `npm run test:rw:word-smoke`
	- `npm run test:rw:chrome-smoke`
	- `npm run test:rw:edge-smoke`

## Word Focus Stabilization Checklist

1. Confirm sign-in succeeded and the toolbar is ready.
2. Close the sign-in or thank-you browser tab/window immediately.
3. Wait briefly for desktop focus to settle.
4. Bring Word to the foreground explicitly.
5. Re-select the target sentence in Word even if it looks selected.
6. Wait briefly after selection.
7. Click `Play` on the Read&Write toolbar.
8. Verify active reading signal is visible (for example Pause/Stop/Playing state).
9. If reading signal is missing, re-focus Word, reselect text, and click `Play` once more.
10. Continue with normal teardown sequence.

## Rules

- Keep selectors and UI mappings in `controls`.
- Keep business steps in `flows`.
- Keep assertions explicit in `specs`.
- Use coordinate fallbacks only when stable selectors are unavailable.
