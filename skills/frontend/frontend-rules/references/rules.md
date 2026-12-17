# Frontend rules

## While writing UI

- **Color** Use the project’s semantic tokens. Avoid raw Tailwind palette colors, including white and black. Omit `dark:` variants when tokens already switch with the theme.
- **Values** Use named utilities in `className`. Do not use arbitrary values and static `style` props.
- **Typography** Inherit base styles. Check whether `text-sm` on `p` or `text-xs` on `span` duplicates the base size. Verify line height before removing it. Use an explicit leading utility if the layout requires it. For deliberate overrides, use the fluid scale directly, e.g. `text-lg`.
- **Shape and actions** Use `rounded-sm` by default (buttons, inputs, dropdowns and menus), `rounded-md` for cards, panels, dialogs and modals, and `rounded-full` for badges, pills and avatars. Do not use bare `rounded`. Always use `btn` and its variant together, e.g. `btn btn-primary`.
- **Types** Scaffold and write Next.js apps in TypeScript. Define component props with interfaces and use `Record<string, T>` for dynamic key maps.

## Choose where styling belongs

Check the global stylesheet for existing tokens and component classes first. Keep one-off combinations in `className`. If a reusable semantic value is missing, define it in `:root`, supply its `.dark` value where needed, and expose it through `@theme inline`.

Trace computed values through their helpers. Map a small set of outputs (like 0–100% in ten-point steps) to complete class names. Use `style` only for continuous geometry that would lose precision with classes (like timeline positions) or properties a library requires. Keep static styling in CSS.

Choose classes by the element's role.

- Reserve `btn` for actions. A clickable card, menu row or chip keeps its own styling even when rendered as a `button`.
- Map categories to `badge-1` through `badge-5` in a `Record<Category, string>`. Pair the variant with `badge` for interactive pills.
- Use `.h1`–`.h6` for heading styles on non-headings. For compact app chrome, use a named class on a `p` or `div`.

## Component reuse

Before building UI, search shared primitives, feature folders and inline JSX by behavior, visible labels and alternate names. A date range picker might be called `PeriodSelector` or appear inline beside “Last 30 days”. Inspect likely matches, their variants and actual call sites.

| What you find | What to do |
| --- | --- |
| An existing component fits | Use it directly. |
| Same responsibility, small difference | Extend it with a prop, slot or variant. Preserve existing defaults. |
| A local component or inline JSX already does the same job | On this **second real use**, move the common implementation to the nearest shared location and use it in both places. |
| Only part of the behavior is shared | Extract that piece and compose it with feature-specific UI. |
| No suitable match | Keep the new component beside its consumer until another use arises. |

Visual similarity alone is insufficient. Keep unrelated responsibilities separate. Prefer composition when supporting both consumers would require a growing list of boolean flags. Design for current uses only.

## CSS reuse and cleanup

- Extract a utility combination into `@layer components` on its **third use** across the project.
- **Cleanup** Remove classes and helpers orphaned by your edits. Search the whole project, including variant selectors, dynamic class names and lookup maps. Remove newly orphaned tokens you introduced from all theme definitions. Preserve shared tokens and flag uncertain references for review.

## Verify the change

Review the diff for new duplicates and missed opportunities to consolidate existing implementations. After extraction, verify both consumers retain their intended behavior.

### Lint after edits

Always run the project's existing lint command for each affected workspace before reporting completion. Find the command in project instructions or package scripts. Use the project's package manager.

- If no linter is configured, run `node <skill-dir>/scripts/check-frontend-rules.mjs <changed-ui-files>` from the app root. Match existing project overrides with `--rule=id:level` where needed. Identify this as a fallback. Leave project tooling unchanged.
- If project lint fails to run, report the blocker. A fallback cannot establish that project lint passed.
- Review errors and warnings. Fix issues introduced by the change, check suspected rule defects against the written guidance, and report unrelated findings separately. Limit unavoidable suppressions to the rule and line and explain why.
- Rerun lint after further edits, including visual fixes. Report the command and final result.

### Browser checks

Open each affected route at desktop and mobile widths. Compare it with the request, check nearby layout, wrapping, overflow and scrolling, and exercise relevant interactions and states (hover, focus, loading, empty, error, disabled). Check the console for new errors and fix regressions.

Use the in-app browser or another browser tool you have.
