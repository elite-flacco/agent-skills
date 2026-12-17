---
name: setup-tailwind-design-system
description: Use when scaffolding a new frontend project on Tailwind CSS v4, when globals.css doesn't exist yet, or when the user wants to set up a v4 design system with semantic tokens, fluid typography, a badge color palette, and component classes.
---

# Set Up Tailwind v4 Design System

## Instructions

1. Confirm Tailwind v4 is installed. For Next.js use `@tailwindcss/postcss` — no `tailwind.config.*` needed.
2. Locate the global CSS file (`src/app/globals.css` for Next.js, `src/index.css` for Vite).
3. Use [the CSS template](templates/globals.css) for the token definitions and component classes. Copy it for a new stylesheet or merge it into an existing one. Adapt colors and fonts.
4. Import the stylesheet in the app entry if not already imported.

## Constraints

- Define theme values in `:root` and `.dark`. Expose semantic utilities through `@theme inline`.
- **Fluid typography**: all font sizes use `clamp()` — no static px values
- **No `dark:` utility variants** — dark mode works via CSS variable swapping on `.dark`
- **No inline styles, no Tailwind arbitrary values, no raw hex/rgba inside component classes** — component classes use `var(--token)` only
- **`@layer base`** for element resets and typography
- **`@layer components`** for reusable UI patterns
- **Global `*:focus-visible`** defined once in base — not repeated per component
- **`prefers-reduced-motion`** respected
- **Corner radius** Use `rounded-sm` by default (buttons, inputs, dropdowns and menus), `rounded-md` for cards, panels, dialogs and modals, and `rounded-full` for badges, pills and avatars.
- **Badge colors**: only use the 5 semantic badge tokens (`--badge-{1-5}`) — never raw Tailwind palette colors for badges or category indicators
