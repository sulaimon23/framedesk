# FrameDesk Design System

A calm, dense, professional UI for media teams managing content across workspaces. Reference points: Linear, Vercel dashboard. Not a marketing site.

## Principles

1. **Calm by default.** Neutral surfaces, one accent, colour reserved for state.
2. **Never lose context.** On refetch, keep the old rows and dim them. Never blank a table that has data.
3. **No layout shift.** Skeletons reserve the exact space (same columns, row height `h-12`) as loaded content.
4. **Honest state.** Uncertain outcomes are shown as uncertain ("Outcome unknown"), never as success or failure.
5. **Motion explains, never decorates.** 120-200ms, `ease-out`, and everything respects reduced motion.
6. **Accessible first.** Keyboard, screen reader and touch parity.

## Tokens

All tokens live in `src/index.css` (`:root` and `.dark`), exposed to Tailwind through `@theme inline`. Use Tailwind classes (`bg-surface`, `text-status-published`); never hard-code colours.

### Colour

| Token                                    | Use                                                   |
| ---------------------------------------- | ----------------------------------------------------- |
| `--background`                           | App canvas                                            |
| `--surface` / `--surface-raised`         | Sidebar, subtle panels / cards, popovers              |
| `--card`, `--popover`                    | shadcn surfaces                                       |
| `--foreground` / `--muted-foreground`    | Primary text / secondary text                         |
| `--border`, `--input`                    | Hairlines, inputs                                     |
| `--primary` (indigo, oklch hue 272)      | The single accent: primary buttons, active indicators |
| `--accent`                               | Subtle indigo tint for hover / selected               |
| `--ring`                                 | Focus ring (3px, 50% alpha)                           |
| `--destructive`                          | Destructive actions                                   |
| `--status-published`                     | Green: published / ready                              |
| `--status-draft`                         | Slate: draft                                          |
| `--status-processing`                    | Amber: processing                                     |
| `--status-failed`                        | Red: failed                                           |
| `--status-unknown`                       | Orange-amber: outcome unknown                         |
| `--shimmer-base` / `--shimmer-highlight` | Skeleton gradient                                     |

Status badges use `bg-status-x/10` with `text-status-x`, so contrast comes from the text token, which is tuned per theme.

### Typography

Geist Variable (`--font-sans`), imported in `index.css`. Page title `text-lg font-semibold tracking-tight`; section headings `text-sm font-semibold`; body `text-sm`; meta/labels `text-xs`; table header `text-xs font-medium text-muted-foreground`.

### Spacing

4px base (Tailwind default scale). Page padding `p-4` mobile, `p-6` desktop. Table rows `h-12`. Gaps between blocks `space-y-3`/`space-y-6`.

### Radius

`--radius: 0.5rem`. `rounded-md` for controls, `rounded-lg` for cards/tables, `rounded-full` for badges.

### Shadow

`--shadow-card` (1px hairline + soft shadow) for raised controls; `--shadow-overlay` for popovers/sheets. Prefer borders over shadows.

### Motion

| Token     | Value                                          |
| --------- | ---------------------------------------------- |
| Fast      | 120ms (`duration.fast` in `src/lib/motion.ts`) |
| Base      | 150ms                                          |
| Slow      | 200ms                                          |
| Easing    | `ease-out` / `[0, 0, 0.2, 1]`                  |
| Indicator | spring 500 / 40 (`indicatorSpring`)            |

CSS utilities: `.shimmer`, `.row-enter` (fade + 4px rise, 120ms), `.animate-progress`. A global `@media (prefers-reduced-motion: reduce)` block in `index.css` neutralises CSS animations and transitions. JS-driven motion must use `useReducedMotionSafe()`.

## Layout

- **Desktop (>= `md`, 768px):** fixed 256px sidebar (`w-64`) + fluid content. There is no desktop header. The sidebar is, top to bottom: brand, workspace menu (dropdown trigger with avatar, name, "Workspace" caption and a chevrons icon), "Sections" nav, then a separator and the account footer row.
- **Mobile (< `md`):** 56px app header (`md:hidden`) with a hamburger that opens the sidebar in a left `Sheet`, and the brand. The account menu is reached from the sheet's footer.
- Developer tools (failure scenarios) are not part of the layout: dev builds only, opened from the account menu ("Developer tools" item, shown only when enabled), Cmd/Ctrl+Shift+D, or `?devtools=1` (`src/devtools/`).
- Content: `TopBar` (title, breadcrumbs, actions) above page body.
- Breakpoints: `md` 768px (sidebar appears, table replaces cards), `lg` 1024px (extra columns appear). Columns opt in with `hideBelow: 'md' | 'lg'`.
- `AppShell` provides `TooltipProvider`, the `Toaster` (bottom-right), a skip-to-content link, and `<main id="main-content">`.

## Component inventory

| Component                           | Use                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AppShell`                          | Once, at the app root. Slots: `sidebar` (rendered in the aside and the mobile sheet), `topBar`, children. The sheet closes when `navigationKey` (the pathname) changes.                                                                                                                                                                                                                                                                                               |
| `TopBar`                            | One per page; owns the `<h1>` (`tabIndex=-1`, focused after in-app navigation via `PageHeader`).                                                                                                                                                                                                                                                                                                                                                                      |
| `WorkspaceSwitcher`                 | Sidebar, top. Dropdown menu: full-width trigger (avatar initials, name, "Workspace" caption, `ChevronsUpDown`; `aria-label="Switch workspace"`, `aria-haspopup="menu"`) opening a `DropdownMenuRadioGroup` of workspaces (checked = active). Choosing the active one is a no-op.                                                                                                                                                                                      |
| `AccountMenu`                       | Sidebar footer row (also in the mobile sheet): avatar, name, email, `ChevronsUpDown`; `aria-label="Account menu"`. Opens a Radix `DropdownMenu` above the row: user name/email, **Switch role** submenu (`DropdownMenuRadioGroup` Owner / Editor / Viewer, labelled "Role in this workspace"), optional **Developer tools** item (only with the `devTools` prop), Sign out. Props-driven; while `pending` the role items are disabled and the trigger is `aria-busy`. |
| `SimulationPanel` (`src/devtools/`) | Not product UI. Developer tools sheet titled "Developer tools — failure scenarios", fully controlled (`open` + flags); one-line explanation per toggle. Never imported by product code; excluded from production builds.                                                                                                                                                                                                                                              |
| `StatusBadge`                       | The only way to show status. Never hand-roll coloured pills.                                                                                                                                                                                                                                                                                                                                                                                                          |
| `EmptyState` / `ErrorState`         | Zero results / failed load. `ErrorState` is `role="alert"` with optional retry.                                                                                                                                                                                                                                                                                                                                                                                       |
| `PageSkeleton` / `TableSkeleton`    | First-load placeholders.                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `DataTable`                         | **The only table.** Do not build ad hoc tables; add column defs.                                                                                                                                                                                                                                                                                                                                                                                                      |
| `DataTablePagination`               | "Showing 11-20 of 42", Prev/Next, page-size select. Rendered by `DataTable` via `pagination`.                                                                                                                                                                                                                                                                                                                                                                         |
| `ProgressBar`                       | 2px indeterminate bar; place in a `relative` container.                                                                                                                                                                                                                                                                                                                                                                                                               |

Rules: components are props-driven and have no data-fetching imports. Compose shadcn primitives from `src/components/ui`; do not edit them. Reach for `Button` variants before custom styles.

### DataTable states

| State                        | Props                         | Result                                                                                   |
| ---------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------- |
| First load                   | `isLoading`, no rows          | Skeleton rows, same columns                                                              |
| Refetch with rows            | `isFetching`, rows present    | Rows kept, opacity 60%, top progress bar, `aria-busy="true"`                             |
| Error, no rows               | `error`, rows empty/undefined | `ErrorState` replaces body                                                               |
| Error, rows present          | `error`, rows present         | Error ignored; rows kept. With `stale`: rows dimmed under a persistent banner with retry |
| Zero rows                    | `rows.length === 0`           | `emptyState`                                                                             |
| Below `md` with `renderCard` | -                             | Card list instead of table; with `onRowClick` each card is a `<button>`                  |

## Status colour semantics

| Meaning           | Colour token        | Badge                                                             |
| ----------------- | ------------------- | ----------------------------------------------------------------- |
| PUBLISHED / READY | `status-published`  | Green                                                             |
| DRAFT             | `status-draft`      | Slate                                                             |
| PROCESSING        | `status-processing` | Amber with pulsing dot                                            |
| FAILED            | `status-failed`     | Red                                                               |
| Outcome unknown   | `status-unknown`    | Orange-amber, indeterminate spinner ring, label "Outcome unknown" |
| Visibility / type | none                | Neutral (`bg-muted`)                                              |

"Outcome unknown" means a mutation may or may not have been applied (for example a timeout after commit). Do not show success or failure; prompt the user to refresh/verify.

## Accessibility rules

- **Focus visible:** every interactive element has a visible focus ring (`focus-visible:ring-[3px] ring-ring/50`). Never `outline-none` without a replacement.
- **Touch targets:** at least 44px on mobile (`min-h-11 md:min-h-8`) for buttons, segmented controls, selects, list items.
- **Labels:** every input, select and switch has a programmatic label; icon-only buttons have `aria-label`.
- **Roles:** `role="alert"` for errors, `menuitemradio` items in a labelled group for the account menu's role switch, `menuitemradio` for the workspace menu (checked = active), `aria-busy` on refetching tables, visually hidden `<caption>` on tables.
- **Clickable rows:** rows keep the native `row` role and are not focusable. Each row has a real link (the title) for keyboard and screen reader users; a click anywhere else on the row is a mouse-only convenience that defers to any link or button it lands on.
- **Focus after navigation:** an in-app route change moves focus to the new page's `<h1>` (not on initial load, not on search-param changes such as filters).
- **Unique ids:** components that can render twice (sidebar in the aside and in the mobile sheet) derive ids and `layoutId`s from `useId`.
- **Escape closes** dialogs, sheets and menus (Radix default); **focus returns** to the trigger.
- Skip-to-content link is the first focusable element.
- Colour is never the only signal: badges always carry text.
- Reduced motion is honoured globally (CSS) and in JS (`useReducedMotionSafe`).

## Micro-interactions catalogue

All durations 120-200ms, `ease-out`, disabled under `prefers-reduced-motion`.

| #   | Interaction         | Spec                                                                                                                                                                                                               |
| --- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Table rows          | Hover background transition 150ms. Rows fade in + 4px rise (`.row-enter`, 120ms) on first load only, not on refetch. During refetch rows dim to 60% opacity (150ms) and a 2px indeterminate top progress bar runs. |
| 2   | Status badge        | Colour cross-fade 200ms (`transition-colors duration-200`). PROCESSING shows a dot pulsing (opacity 1 to 0.4, scale 1 to 0.8) on a 1.4s loop.                                                                      |
| 3   | Buttons             | Pressed `active:scale-[0.98]`. When an action is pending, the icon swaps for a spinner (`Loader2 animate-spin`) and the button is disabled. After a successful publish, show a check icon for 1.2s, then revert.   |
| 4   | Dialogs and sheets  | Fade + 4px rise, 150ms (shadcn defaults via `tw-animate-css`).                                                                                                                                                     |
| 5   | Toasts              | Slide in from bottom-right (Sonner). Mutations that can be reversed include an `Undo` action.                                                                                                                      |
| 6   | Workspace switcher  | Content area cross-fades (fade, 120ms) on switch.                                                                                                                                                                  |
| 7   | Filters             | Active-filter count badge pops in (scale 0.8 to 1, 150ms). "Clear filters" fades in (120ms).                                                                                                                       |
| 8   | Skeleton to content | `.shimmer` gradient loops 1.6s; content replaces it with a 120ms fade; skeleton and content share dimensions, so no layout shift.                                                                                  |
| 9   | Outcome unknown     | Amber indeterminate ring (spinning, 3/4 border) inside the badge.                                                                                                                                                  |
| 10  | Empty state         | Icon + text ease in with `fadeRise` (4px rise, 150ms).                                                                                                                                                             |

Shared variants live in `src/lib/motion.ts`: `fade`, `fadeRise`, `listStagger`, `indicatorSpring`, `useReducedMotionSafe`.

## Extending

1. Add tokens to both `:root` and `.dark` in `src/index.css` and map them in `@theme inline`.
2. Add new tables as `ColumnDef[]` for `DataTable`.
3. Keep new components props-driven, export from `src/components/index.ts`, and add tests under `__tests__`.
4. Exercise new components through the real app in tests: render routes with `renderWithProviders` (`src/test/renderWithProviders.tsx`), or render the component directly with props for presentational ones (see `src/components/__tests__/`).
