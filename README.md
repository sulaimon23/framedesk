# FrameDesk

FrameDesk is a multi-workspace content management console for media teams: a filterable, paginated content list per workspace, a detail page, metadata editing, and publish/unpublish gated by role. It runs entirely in the browser against an in-process GraphQL server (executable schema, in-memory store, fault injection), so there is nothing to deploy and every failure mode can be reproduced on demand.

The repo is a frontend assessment submission. It demonstrates GraphQL client and cache design (Apollo Client 4, normalized entities, explicit fetch policies, partial responses), server-state versus UI-state separation (URL as the source of truth for list state), and handling of unreliable networks and changing permissions (stale responses on workspace switch, role changes mid-session, uncertain mutation outcomes, optimistic-concurrency conflicts).

**Live preview:** https://framedesk-drab.vercel.app/w/ws-northwind

Docs: [ARCHITECTURE.md](./ARCHITECTURE.md) (design and trade-offs), [SCENARIOS.md](./SCENARIOS.md) (how to reproduce and verify each reliability scenario), [DESIGN.md](./DESIGN.md) (design system and component contracts).

## Stack

| Concern        | Choice                                                                        | Version (package.json)                    |
| -------------- | ----------------------------------------------------------------------------- | ----------------------------------------- |
| Framework      | React                                                                         | ^19.3.1                                   |
| Language       | TypeScript                                                                    | ~5.9                                      |
| Build / dev    | Vite (`@vitejs/plugin-react`)                                                 | ^8.4.0                                    |
| GraphQL client | Apollo Client                                                                 | ^4.3.9                                    |
| Codegen        | GraphQL Code Generator (`client` preset)                                      | @graphql-codegen/cli ^8.0.0               |
| Mock backend   | `graphql` execute + `@graphql-tools/schema`                                   | graphql ^16.15.0, tools/schema ^11.0.10   |
| Styling        | Tailwind CSS (tokens in `src/index.css`)                                      | ^4.3.5                                    |
| Components     | shadcn/ui on Radix (`radix-ui`), lucide, sonner                               | radix-ui ^1.8.4, sonner ^2.0.8            |
| Motion         | motion                                                                        | ^15.0.2                                   |
| Routing        | React Router (data router, `createBrowserRouter`)                             | ^8.5.4                                    |
| Testing        | Vitest, Testing Library, jsdom                                                | vitest ^5.1.2, @testing-library/react ^16 |
| Lint / format  | ESLint (typescript-eslint, react-hooks, jsx-a11y), Prettier + tailwind plugin | eslint ^9.39.5, prettier ^3.10.2          |

## Install and run

Requires Node 22.12+ (Vite 8 alone accepts 20.19+, but Vitest 5 declares `^22.12 || ^24 || >=26` in its `engines`).

```bash
npm install
npm run dev              # dev server with HMR
npm run build && npm run preview   # type-check, production build, serve it
npm run test             # vitest run (jsdom)
npm run lint             # eslint .
npm run typecheck        # tsc -b --noEmit
npm run codegen          # regenerate src/graphql/generated from schema.graphql + operations
npm run format           # prettier --write .
```

`npm run format:check` and `npm run test:watch` also exist. Generated GraphQL types are committed, so `codegen` is only needed after editing `schema.graphql` or `src/graphql/operations/*.graphql`.

## Using the app

- **Workspace menu** (top of the sidebar): a button showing the active workspace with a chevrons icon; it opens a menu listing Northwind Media (`ws-northwind`) and Studio Loft (`ws-studio`). Switching navigates to a clean `/w/<id>`; filters belong to the workspace you left.
- **Sidebar**: product navigation only. Brand, workspace menu, and a "Sections" nav (Content; Analytics and Settings are inert "Coming soon" entries).
- **Account menu** (footer row at the bottom of the sidebar, also in the mobile sheet: avatar "ST", name, email and a chevrons icon): shows the demo user, **Switch role** (Owner / Editor / Viewer for the active workspace) and **Sign out** (a no-op in this demo). Roles are per workspace; the menu shows "Loading…" until the active workspace's role is known. Switching calls the mock server's `_simulateSetRole` mutation, so the role changes on the "server" and the UI re-gates through the Apollo cache.
- **URL-driven list state**: search, type, status, visibility, page and page size live in the query string, so views are shareable and Back/Forward work. Example: `/w/ws-northwind?status=PUBLISHED&type=VIDEO&page=1`. Unrecognised values are dropped, not sent to the API. Search is debounced (250 ms) and replaces the history entry; other filter changes push.
- **Detail page**: click a row, or Tab to its title link and press Enter, to open `/w/<workspace>/content/<id>`. On mobile each card is a button. Shows thumbnail, metadata, processing and publication state.
- **Edit**: "Edit" (Owner and Editor) opens a dialog for title, description and visibility. Saves use optimistic concurrency (`expectedUpdatedAt`).
- **Publish / Unpublish**: Owner only. The badge changes only after the server confirms. Unpublish offers an "Undo" toast.

State is in memory. A page reload resets the mock store, the Apollo cache and the scenario flags. The one exception is an unconfirmed publish attempt (Scenario C), which is kept in `sessionStorage` so the "Outcome unknown" state survives navigation and reloads.

### Developer tools (for the technical review)

The failure-scenario controls (latency per workspace and toggles that inject failures, each explained in [SCENARIOS.md](./SCENARIOS.md)) are developer tooling, not product UI. They live in `src/devtools/` and are hidden from the product chrome.

- **When they exist:** in every build. The app runs against an in-browser mock backend, so the tools ship with it; they are reachable only from the account menu, the shortcut or `?devtools=1`, never from the product chrome.
- **How to open:** account menu (sidebar footer) → **Developer tools**; `Cmd+Shift+D` (macOS) / `Ctrl+Shift+D` toggles the panel; adding `?devtools=1` to the URL opens it on load. The menu item exists only when developer tools are enabled.
- **Production builds exclude them.** A plain `npm run build` does not ship the panel or its code: the dynamic import sits behind a condition Vite replaces with `false`, so the chunk is never emitted (`grep -l "Scenario A" dist/assets/*.js` finds nothing).

### Permissions

| Role   | View | Edit | Publish | Unpublish |
| ------ | ---- | ---- | ------- | --------- |
| Owner  | yes  | yes  | yes     | yes       |
| Editor | yes  | yes  | no      | no        |
| Viewer | yes  | no   | no      | no        |

The mock server enforces this independently of the UI (`permissionsFor` in `src/mocks/resolvers.ts`): mutations return `FORBIDDEN` regardless of what the client rendered, and the client treats that as a normal outcome. The UI reads the server's own `canEdit` / `canPublish` / ... booleans; `ROLE_CAPABILITIES` in `src/features/permissions/permissions.ts` exists only as documentation and is tested against the server.

## Testing

```bash
npm run test
```

Current result: **15 test files, 104 tests, all passing**. Workers are capped at 2 in `vite.config.ts`.

| File                                                  | Tests | Covers                                                                                                                                                                                                                                                                                                                 |
| ----------------------------------------------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/features/__tests__/scenarioA.test.tsx`           | 4     | Slow response from the previous workspace never renders under the new one; no stale rows while loading (including a per-commit DOM observer); cache is per workspace.                                                                                                                                                  |
| `src/features/__tests__/scenarioB.test.tsx`           | 4     | Role change re-gates Publish in place; "Checking permissions…" while loading; `FORBIDDEN` publish is an expected outcome (toast, no change, permissions refetched); demotion the UI never heard about.                                                                                                                 |
| `src/features/__tests__/scenarioC.test.tsx`           | 13    | Timeout after commit shows "Outcome unknown"; Check status; Retry safely replays the same key; no automatic retry; unknown survives navigation; failed Check status keeps the page; revalidation with dismissible banner; abort/timeout/unrecognised errors fail safe; double click; Undo while unknown; stale replay. |
| `src/features/__tests__/scenarioD.test.tsx`           | 3     | Publish disabled with a reason while PROCESSING / FAILED; server `INVALID_STATE` when the UI was stale.                                                                                                                                                                                                                |
| `src/features/__tests__/editConflict.test.tsx`        | 8     | `CONFLICT` handling and re-seed; title validation; `FORBIDDEN` on save; partial response (thumbnail); cross-workspace id; unknown workspace; list error with retry.                                                                                                                                                    |
| `src/features/__tests__/publish.test.tsx`             | 7     | `publishReducer` transitions; `ROLE_CAPABILITIES` matches server; publish success tick; Undo uses a new key; cached lists evicted after publish.                                                                                                                                                                       |
| `src/features/__tests__/urlState.test.tsx`            | 10    | URL to filters, rows kept during refetch, clear; invalid params dropped; debounced search with history replace; row click and keyboard link; focus after navigation; page bounds; failed refresh keeps rows under a banner.                                                                                            |
| `src/mocks/__tests__/mocks.test.ts`                   | 16    | Mock server contract: authorization, state rules, `CONFLICT`, idempotency (snapshot replay, key bound to operation/item, per workspace), isolation, filtering/pagination, fault-injection link, `getErrorCode`, `isDefinitiveRejection`.                                                                               |
| `src/components/__tests__/DataTable.test.tsx`         | 15    | Skeleton, refetch (rows kept, `aria-busy`, progress bar), empty, error-without-rows, mouse-only rows, inner links, card buttons, stale banner, pagination label.                                                                                                                                                       |
| `src/components/__tests__/AccountMenu.test.tsx`       | 7     | Radio group reflects the role, `onRoleChange` (not for the current role), keyboard operation, pending (busy, items disabled, picks ignored), disabled until the role loads, sign out, "Developer tools" item only with the `devTools` prop.                                                                            |
| `src/components/__tests__/WorkspaceSwitcher.test.tsx` | 6     | Trigger label and `aria-haspopup`, menu lists workspaces with the active one checked, `onChange` once (not for the active one), keyboard, loading placeholder.                                                                                                                                                         |
| `src/components/__tests__/AppShell.test.tsx`          | 3     | Mobile sheet stays open for non-navigating clicks, closes on workspace navigation, no duplicate ids; sidebar has no role or developer controls; sidebar-footer account menu switches the active workspace's role, no desktop header; role pick keeps the sheet open.                                                   |
| `src/devtools/__tests__/DevTools.test.tsx`            | 2     | The account menu item, panel and Ctrl/Cmd+Shift+D work and the panel sets scenario flags; `?devtools=1` opens on load.                                                                                                                                                                                                 |
| `src/lib/__tests__/dates.test.ts`                     | 5     | Date formatting helpers.                                                                                                                                                                                                                                                                                               |
| `src/App.test.tsx`                                    | 1     | App boots with the browser client and lands on the first workspace.                                                                                                                                                                                                                                                    |

### `renderWithProviders`

`src/test/renderWithProviders.tsx` renders the real route table (`routes` from `src/app/router.tsx`) in a memory router, with a fresh store, scenario flags and Apollo cache per call. The link chain is a recorder, an optional test link (`createFaultLink` in `src/test/faultLink.ts` fails or delays one named operation at the transport level), then the real `createMockLink`, with `defaultLatencyMs: 0` unless overridden. Tests get back `store` (to mutate server state "behind the UI's back"), `scenarios` (to flip flags), `operations` (ordered operation names, to assert refetches), `router`, `client` and a `userEvent` instance. There is no network mocking layer: tests exercise the same code path as the browser. Scenario tests set flags through `scenarios` (or the `scenarios` option), never through the developer tools panel; only `DevTools.test.tsx` drives the panel. `switchWorkspace(user, 'Studio Loft')` opens the workspace menu and picks an item. `switchRole(user, 'Editor')` changes the role the way a user does (account menu → Switch role → Editor); `openRoleMenu` and `pickRole` are its building blocks.

## AI-assisted development disclosure

This implementation was AI-assisted. I used Claude Code, orchestrated with subagents, with me directing the architecture, reviewing every change and verifying behaviour. All code was reviewed and all tests were run locally (`npm run test`: 104 passing). Passing tests were treated as evidence, not proof: the scenario behaviour was checked against the code paths the tests exercise.

## Scope and known limitations

- **No real backend or auth.** The "server" is an in-process mock (`src/mocks/`). Roles are simulated per workspace. There is no session, token handling or user identity.
- **Offset pagination.** The schema uses `page` / `pageSize` and returns `totalCount`. Offset pagination can skip or repeat rows when data changes between page loads; cursor pagination would be the production choice (see ARCHITECTURE.md).
- **No image upload, no i18n.** Thumbnails are remote placeholder URLs. Strings are inline English; dates use a small formatter in `src/lib/dates.ts`.
- **No Playwright / E2E.** Coverage is integration tests in jsdom through the real Apollo link. Real-browser concerns (focus behaviour in Radix, layout, scroll) are not exercised.
- **Bundle is not code-split.** `@graphql-tools/schema` and `graphql` execution ship in the client bundle because the mock server runs in the browser. A real backend removes them; until then they could be lazy-loaded.
- **An attempt still in flight when you leave the page comes back as "Outcome unknown".** Attempts are recorded per item (`publishAttempts.ts`) when sent and cleared when their outcome arrives. If you navigate away while a publish is pending and return before it answers, the remounted page cannot see that request and shows "Outcome unknown" (safe: "Retry safely" replays the same key, "Check status" re-reads). The persisted attempt outlives a page reload, but the in-browser mock store does not, so after a reload a retry is applied as a first attempt.
- **Whole-row click is mouse-only.** Rows keep their native `row` role and are not tab stops; keyboard and screen reader users open an item through the title link in each row (`TitleCell` in `ContentCells.tsx`). Clicking anywhere else on a row is a mouse convenience (`DataTable.tsx`).
- **Mobile layout was verified structurally and in tests, not on devices.** Below `md` the table becomes a card list and touch targets are 44 px (`min-h-11`); I did not test on physical devices or real mobile browsers.
- **Scenario flags are global, not scoped.** `failWorkspaceContent` applies to every workspace's list query even though the developer tools panel text says "for the selected workspace" (`workspaceContent` resolver in `src/mocks/resolvers.ts` does not check the id). Per-workspace latency is the only per-workspace flag.
- **The `Retry safely` path depends on the server honouring idempotency keys.** The mock does (`store.idempotency`, keyed by workspace and key, bound to the operation and item, replaying a snapshot of the original response). A real API would need the same contract.
- **Edit retries are safe only because of `expectedUpdatedAt`.** A network failure on save shows a generic error; retrying an applied write returns `CONFLICT` rather than double-applying. The user then sees the conflict panel instead of a "your change was saved" message (`EditMetadataDialog.tsx`).
- **No error boundary per route beyond the root.** `RouteErrorBoundary` is attached to the root route only (`src/app/router.tsx`).
- **No telemetry** for unknown outcomes, `FORBIDDEN` after a permission change, or conflicts.
