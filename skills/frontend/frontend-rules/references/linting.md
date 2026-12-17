# Set up frontend linting

Use the package manager, workspace and dependency versions appropriate to the target app. Paths under `scripts/` below are relative to this skill.

## Default checks

All checks are enabled by default. `radius` warns and every other rule reports errors.

| Rule | What it checks |
| --- | --- |
| `palette-color` | Raw Tailwind palette utilities like `bg-red-500`. Custom token names need no configuration and are not validated against the theme. |
| `arbitrary-value` | Arbitrary Tailwind values |
| `inline-style` | Inline styles. See **Inline styles** below. |
| `dark-variant` | Explicit `dark:` variants |
| `redundant-base-class` | `text-sm` on paragraphs and `text-xs` on spans |
| `btn-without-base` | A `btn-*` variant without `btn` |
| `bare-rounded` | Bare `rounded` |
| `radius` | Direct `rounded-md` and `rounded-lg` utilities |
| `typescript` | JavaScript UI files in Next.js (standalone only) |

Optional per-rule settings accept `off`, `warn` or `error` via ESLint’s `frontendRules({ files, rules })` or the standalone checker’s `--rule=id:level`.

## New project

1. Check what the scaffold generated. If it includes linting, follow **Existing project** to extend it.
2. Otherwise use **Install ESLint** and **Verify** below.

## Existing project

1. Inspect package scripts, lint configs, ignores, workspace boundaries and CI. Run the current checks first to identify pre-existing failures. For ESLint, capture `eslint --print-config <file>` for a real TSX file in each affected scope.
2. Choose the matching integration below, then **Verify**. Keep unrelated cleanup out of the setup change.

| Current setup | Action |
| --- | --- |
| No linter | Follow **Install ESLint**. |
| ESLint flat config | Reuse the current config, presets, parsers, ignores and scripts. Add the starter once using **Merge rules**. |
| Already using this starter | Diff project copies against the skill. Merge only changes, preserving local edits, scopes and registrations. |
| Legacy ESLint or another linter | Extend compatible native rules where possible. For missing coverage, use **Standalone checker** alongside the current command. Avoid replacing the linter or migrating config formats unless requested. |

## Install ESLint

Install ESLint as a dev dependency with a compatible TSX parser or framework preset. For Next.js prefer the matching `eslint-config-next` flat presets for Core Web Vitals and TypeScript. For React with TypeScript, install `typescript-eslint` and ensure TypeScript is available.

Copy `scripts/eslint-config.mjs` and `scripts/patterns.mjs` together into `eslint/frontend-rules/` in the app. Keep imports project-local. A minimal React TypeScript `eslint.config.mjs` is shown below.

```js
import tseslint from 'typescript-eslint';
import frontendRules from './eslint/frontend-rules/eslint-config.mjs';

export default [
  { ignores: ['dist/**', 'build/**', 'coverage/**'] },
  ...tseslint.configs.recommended,
  ...frontendRules({ files: ['**/*.{ts,tsx}'] }),
];
```

Use the app's actual source globs. Add a `lint` script running `eslint .` if absent. Preserve any existing checks when wiring in the command.

## Merge rules

Use the files and import above. Place the starter after applicable presets, scoped to frontend files. Preserve overrides and exclusions. ESLint replaces earlier `no-restricted-syntax` options when later entries provide options.

| Existing restrictions | Integration per scope |
| --- | --- |
| None | Spread `...frontendRules({ files })` once. |
| Error-level array named `restrictions` | Pass existing selectors and messages via `...frontendRules({ files, extraRestrictedSyntax: restrictions.slice(1) })`. |
| Different severities | Merge `...restrictedSyntax({ rules })` into each applicable rule array at its original severity. Add `...pluginChecks(files, { rules })` for inline styles, radius and warning overrides. Import these helpers from the starter. |

Avoid duplicate selectors on updates. Use the standalone checker for gaps if merging would weaken coverage or change scope.

## Review findings

Before adding a disable comment, ignore, override or severity reduction, evaluate each finding in order.

1. **Fix the code when possible.** Trace helpers to their output range. Check tokens, reusable classes and components. Verify intended behavior against requirements, tests and the rendered UI. A computed value may have only a few states. A line-height change alone does not prove the old spacing is required.
2. **Check the rule.** Compare the finding with the written guidance and actual CSS. Reproduce false positives with a minimal example. Correct the rule and add a regression test when in scope, otherwise report the mismatch.
3. **Allow an exception only when necessary.** Limit it to the affected rule and line. State the required behavior and why classes or a rule correction cannot address it. Never disable unrelated checks to make lint pass.

For lint-only work, report proposed app fixes and failing checks separately. Never suppress baseline violations to make lint pass.

## Inline styles

The starter enables `frontend-rules/no-static-inline-style` by default. Reassess old style suppressions targeting `no-restricted-syntax` individually when upgrading.

ESLint rejects static values and recognizable finite choices. It accepts direct runtime geometry and flags opaque helpers, spreads and design properties for review as errors. Syntax cannot prove a variable's range. Inspect its source before accepting it or granting an exception. The standalone checker scans text and cannot distinguish runtime geometry from static styles.

## Standalone checker

For persistent checks, copy `scripts/check-frontend-rules.mjs` and its sibling `patterns.mjs` into `eslint/frontend-rules/`. Add a separate package script and include it in the existing lint workflow. For a one-time audit, run the original script by absolute path without copying it.

```sh
node eslint/frontend-rules/check-frontend-rules.mjs src
```

Run from the app root with actual source paths. Use `--json` for structured output. Exit codes are 0 for no errors (including warnings only), 1 for errors and 2 for usage errors.

## Verify

- Review intentional radius warnings. ESLint fails on warnings with `--max-warnings=0`.
- Recheck effective config and run project lint. Confirm prior rules, overrides and ignores still apply.
- Test a temporary in-scope TSX example with `className="mt-[13px]"`, then `className="mt-2"`. Confirm only the first triggers the arbitrary-value rule. If settings changed, verify unrelated checks still fire. By default `bg-red-500` and bare `rounded` both fail. Remove temporary examples.
- Inspect the diff for every new suppression and repeat the review above. Check that unrelated rules still fire. Verify UI behavior after any authorized styling changes.
- Report the number of new exceptions (including zero), the location and justification for each, and any unresolved violations or coverage gaps.
