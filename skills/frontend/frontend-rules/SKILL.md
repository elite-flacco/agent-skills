---
name: frontend-rules
description: Use when writing, updating, or reviewing React, Next.js or Tailwind UI, scaffolding a frontend project, or installing, updating or troubleshooting frontend design-system linting rules.
---

# Frontend Rules

Choose by the requested work. A new component, page, or feature counts as everyday development.

## Everyday development and review (default)

Read [the written rules](references/rules.md) in full. Skip setup guides, lint configuration files and script source. Run checks without loading their implementation into context.

1. Before implementing UI, follow the [component reuse search](references/rules.md#component-reuse), including feature-local components and inline JSX. Inspect the global stylesheet (often `globals.css` or `src/index.css`).
2. Use the project’s semantic colors and avoid raw Tailwind palette utilities, arbitrary values and static inline styles. Follow local conventions for theming, typography, buttons, badges and radii.
3. After UI edits, follow [Verify the change](references/rules.md#verify-the-change), including lint and browser checks. For review-only requests, report findings with file locations and identify unverified behavior.

When delegating UI work, include the reuse search, any candidates found, the applicable written rules, stylesheet location and verification steps in the handoff.

## Lint setup and troubleshooting

Read the linting guide only for these tasks.

- **New project** — Follow [New project](references/linting.md#new-project) after scaffolding.
- **Existing project** — Follow [Existing project](references/linting.md#existing-project) when asked to add, update or troubleshoot linting. Preserve project conventions.

For either path, [review findings](references/linting.md#review-findings) before adding any suppression. For lint-only requests, leave app code and styling untouched. For combined requests, complete setup once, then follow everyday development.
