# FrameDesk architecture

Audience: engineers reviewing the design. Every claim below points at a file; line-level behaviour is covered by the tests listed in [SCENARIOS.md](./SCENARIOS.md).

## 1. Goals and constraints

- **Timebox: 3 hours.** That forced a mock backend instead of a real one and favoured a small number of well-defended behaviours over breadth. There is one list, one detail page and two mutation types.
- **Reviewable in 60 minutes.** Each reliability concern (stale responses, role changes, uncertain outcomes, conflicts, partial data) lives in one identifiable place and has a named test. The scenarios are reproducible from a developer-tools panel (dev builds only) rather than described in prose.
- **Extensible.** New tables are column definitions for `DataTable`; new data access is a `.graphql` operation plus a hook in `src/features/<area>/`; new failure modes are a flag in `src/mocks/scenarios.ts` plus a branch in the mock link or a resolver.
- **Server is the authority.** The client is written as if the API can reject anything at any time, because it can.

## 2. Layering

```
 src/main.tsx -> src/App.tsx
        |
        v
 +--------------------------------------------------------------+
 | app/        composition root: Apollo client + typePolicies,  |
 |             providers, router, root layout, sidebar,        |
 |             account menu container                          |
 +--------------------------------------------------------------+
        | uses                         | uses
        v                              v
 +-----------------------+     +--------------------------------+
 | features/             |     | components/                    |
 |  content/             |---->|  props-driven UI: DataTable,   |
 |  permissions/         |     |  AccountMenu, StatusBadge,     |
 |  workspaces/          |     |  WorkspaceSwitcher, ui/*       |
 |  layout/              |     |  NO Apollo, NO router data     |
 |  own queries, hooks,  |     +--------------------------------+
 |  state machines       |
 +-----------------------+
        | uses                  | uses
        v                       v
 +----------------+     +-----------------------------------------+
 | graphql/       |     | lib/  errors, ids, dates, motion, utils |
 |  operations/*  |     +-----------------------------------------+
 |  generated/*   |
 +----------------+
        ^
        | executed by (link)
 +--------------------------------------------------------------+
 | mocks/   stand-in server: schema, resolvers, store, scenarios |
 |          flags, createMockLink (the only "network")           |
 +--------------------------------------------------------------+
```

Dependency rules:

- `components/` never imports Apollo, GraphQL documents or feature code. They take data and callbacks as props. (`src/components/data-table/DataTable.tsx` has no data imports; `AccountMenu` is fully controlled.) DESIGN.md states the same rule.
- `features/` owns data: it calls `useQuery` / `useMutation`, maps results to view models, and passes plain props down.
- `app/` is the only place the link and cache are constructed (`createApolloClient({ link })` in `src/app/apollo.ts`). Nothing else knows whether the link is mocked.
- `mocks/` is a stand-in for a server. The only coupling from the client into it is the link and the error-code vocabulary: `src/lib/errors.ts` imports the `ErrorCode` type from `src/mocks/errors.ts`, which a real backend would replace with a shared contract.
- `src/graphql/generated/` is codegen output (`codegen.ts`, `client` preset) and is never edited.

**Developer tools boundary.** The failure-scenario panel is review tooling, not product UI, and lives in `src/devtools/` (`DevToolsProvider`, `DevTools`, `SimulationPanel`). `RootLayout` renders `DevToolsProvider` outside the shell's landmarks. The provider creates its `React.lazy(() => import('./DevTools'))` only when `import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEVTOOLS === 'true'`; Vite replaces that condition with a constant, so in a normal production build the dynamic import is dead code and the panel's chunk is never emitted (verified with `grep -l "Scenario A" dist/assets/*.js`). Nothing in `app/`, `features/` or `components/` imports from `src/devtools/` except that provider.

## 3. Data layer

Apollo Client 4 with `InMemoryCache`. `errorPolicy: 'all'` is the default for both `watchQuery` and `query` (`src/app/apollo.ts`), with the type declared via `ApolloClient.DeclareDefaultOptions` so hooks type-check against it.

### Type policies (`src/app/apollo.ts`)

| Policy                                                                  | Why it exists                                                                                                                                                                                                                                                                               |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Content: { keyFields: ['id'] }`                                        | One entity per item across list, detail and mutation results. A publish or edit returns the full `Content`; every view of that item updates without manual cache writes. Ids are globally unique in the store (`nw-*`, `sl-*`), and the workspace is enforced server-side by the resolvers. |
| `WorkspacePermissions: { keyFields: ['workspaceId'] }`                  | The type has no `id`. Keying by `workspaceId` gives one entity per workspace, so `_simulateSetRole` (which returns `WorkspacePermissions`) overwrites the same entity that every `usePermissions` watcher reads. See section 5.                                                             |
| `Query.workspaceContent.keyArgs: [workspaceId, filter, page, pageSize]` | Results are cached per argument set. A late response for workspace A is written under A's key and cannot satisfy B's query (Scenario A, layer 1). It also means switching back to a visited workspace and filter combination is instant.                                                    |
| `Query.content.keyArgs: [workspaceId, id]`                              | The detail field is workspace-scoped. The same id requested under another workspace is a different cache entry (and resolves to `null` on the server).                                                                                                                                      |
| `Query.workspacePermissions.keyArgs: [workspaceId]`                     | One permissions field per workspace.                                                                                                                                                                                                                                                        |

There is no `merge` function for `workspaceContent`: pages are replaced, not appended, because the UI is paginated rather than infinite. Adding infinite scroll would need `keyArgs` without `page` and a `merge`.

### Fetch policies

| Query                                           | Policy                  | Reason                                                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GetWorkspaceContent` (`ContentListPage.tsx`)   | `cache-and-network`     | List membership changes server-side (publishes, edits elsewhere). Show cached rows immediately and revalidate. Also what makes inactive lists self-heal after a mutation.                                                                                                                                                                                                                         |
| `GetContent` (`ContentDetailPage.tsx`)          | `cache-and-network`     | A cached item renders at once and is revalidated, so a status changed elsewhere (or by a write we never saw confirmed) shows up on revisit. Renders `data ?? previousData`; a failed revalidation keeps the item under a dismissible banner. Explicit refreshes ("Check status", "Reload latest") use a one-off `client.query` (`network-only`) so their failure never disturbs the page's query. |
| `GetWorkspacePermissions` (`usePermissions.ts`) | `cache-and-network`     | Permissions are cheap and must not stay wrong. Render from cache, then confirm. `refetch()` after any `FORBIDDEN`.                                                                                                                                                                                                                                                                                |
| `GetWorkspaces` (`RootLayout.tsx`)              | default (`cache-first`) | Loaded once; the whole app is gated on it.                                                                                                                                                                                                                                                                                                                                                        |

### Partial responses

With `errorPolicy: 'all'`, a resolver error on a nullable field returns `data` plus `error`. The mock can fail `Content.thumbnailUrl` (`partialThumbnail` flag; the field is nullable in `schema.graphql`).

- Detail page: `ContentDetailPage` renders if `data` (or `previousData`) exists, passes `partial={!!error && !!data}`, and shows an inline notice instead of a failure screen. A network failure drops `data`, so it is shown as a refresh failure, not as a partial response.
- List: rows render with placeholder thumbnails. The error is deliberately not surfaced as a refresh failure: `refreshFailed` requires `!data && previousData`, i.e. a failed query, not a partial one.

### Mutations

- **Return full objects.** `publishContent`, `unpublishContent` and `updateContentMetadata` all return `Content`. Normalization updates every view of the item with no `update` function.
- **Evict cached lists** on all three (`evictContentLists` in `src/features/content/contentCache.ts`, passed as the mutation `update`). Normalization fixes the _fields_ of rows but not list _membership_ or counts: a list filtered `status=DRAFT` still references an item that has just been published. Evicting `ROOT_QUERY.workspaceContent` (every filter/page at once, since the combinations are unbounded) and `gc()` means a mounted list refetches and an unmounted one reloads on next mount instead of flashing stale membership. `refetchQueries: ['GetWorkspaceContent']` was dropped: it only reaches active queries, and writes happen on the detail page where none is mounted, so Apollo warned on every publish.
- **No optimistic response on publish** (`usePublishContent.ts`). The bad outcomes of an optimistic flip are worse than latency: a rolled-back "Published" badge, and, when the request times out, a badge asserting something nobody confirmed. The button shows pending state; the badge changes on confirmation. Edits are also not optimistic, because they can be rejected with `CONFLICT` and the dialog stays open on failure.
- **Idempotency keys** on publish/unpublish (`newIdempotencyKey()` in `src/lib/ids.ts`, one key per attempt, held in state and in `publishAttempts.ts` until the outcome is known). The server stores `{op, id, snapshot}` by `workspaceId:key`, replays the snapshot, and rejects a key reused for another operation or item with `CONFLICT` (`changePublication` in `src/mocks/resolvers.ts`). Because a replay can be older than the item, the client re-reads the item after a "Retry safely" and says "Server state has moved on; showing the latest" instead of claiming success when they differ.
- **Conflict detection on edit.** `updateContentMetadata` takes `expectedUpdatedAt`. The dialog captures `baseUpdatedAt` when the form is seeded (`seed()` in `EditMetadataDialog.tsx`) and sends that, never the current cache value. If the cache is refreshed while the user types, using the cache value at submit time would silently pass the check and overwrite a change the user never saw. The server compares with the stored `updatedAt` and returns `CONFLICT`; the dialog stays open with the user's edits and offers "Reload latest", which re-reads from the network and re-seeds the form.

### Error classification

`src/lib/errors.ts` maps whatever Apollo throws to one of `FORBIDDEN | INVALID_STATE | CONFLICT | NOT_FOUND | INTERNAL | NETWORK | UNKNOWN`, reading `extensions.code` from `CombinedGraphQLErrors`. Transport errors (`TypeError`, `ServerError`, `ServerParseError`, `AbortError`, `TimeoutError`, or the mock's `MockNetworkTimeoutError`) become `NETWORK`. For writes the classification fails safe: only definitive server refusals (`FORBIDDEN | INVALID_STATE | NOT_FOUND | CONFLICT`, `isDefinitiveRejection`) prove nothing was written; everything else, including `INTERNAL` and `UNKNOWN`, means "outcome unknown". Message text is centralised in `errorMessage`, so wording is consistent across toasts and panels.

## 4. Server state versus UI state

**Server state** lives in the Apollo cache and nowhere else. Components never copy query results into `useState`.

**List state lives in the URL** (`useContentQueryParams.ts`): `q`, `type`, `status`, `visibility`, `page`, `pageSize`. Nothing is mirrored into React state, so there is no sync problem and links, reloads and Back/Forward all work.

- Parsing is strict (`parseContentQueryParams`): enums must match the allowed list, page numbers must be positive integers, page size must be one of `PAGE_SIZES`. Anything else is dropped before it reaches the API, so a hand-edited URL cannot produce an invalid query.
- Any filter change resets `page` to 1.
- **replace vs push:** `setFilter` replaces the history entry when the patch includes `q` (typing in search), and pushes otherwise. One history entry per debounced keystroke would make Back useless; discrete filter changes (select a type) are things the user expects Back to undo. Page changes push.
- **Debounced search** (`ContentFilters.tsx`, `SEARCH_DEBOUNCE_MS = 250`): the raw text is React state because it changes faster than the URL should. It commits to `q` after 250 ms of quiet. The effect compares against the URL value so a parent re-render (a refetch finishing) does not restart the timer, and an external URL change (Clear filters, Back) is adopted back into the input.

**React state that remains, and why:**

| State                                   | Where                                                                                   | Why it is not server or URL state                                                                                                                                 |
| --------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Publish state machine + idempotency key | `usePublishContent.ts` (`publishReducer` via a ref-tracked state), `publishAttempts.ts` | Describes the client's own attempt. The unconfirmed attempt is persisted per item (memory + `sessionStorage`) so "Outcome unknown" survives remounts and reloads. |
| Search text                             | `ContentFilters.tsx`                                                                    | Pre-debounce input.                                                                                                                                               |
| Edit dialog open, form fields, conflict | `ContentDetailPage.tsx`, `EditMetadataDialog.tsx`                                       | Ephemeral UI. The form is remounted on every open (Radix unmounts closed content), so it re-seeds.                                                                |
| Scenario flags                          | `src/mocks/scenarios.ts`, read with `useSyncExternalStore`                              | External store shared with the link, which runs outside React.                                                                                                    |

## 5. Permissions model

- **Frontend gating is UX.** `Can` and `usePermissions` hide or disable controls and explain why (`aria-disabled` plus a tooltip, so keyboard users get the reason). Unknown permissions (loading, failed) deny by default (`can()` in `src/features/permissions/permissions.ts`).
- **The server is the authority.** `changePublication` and `updateContentMetadata` re-check role on every call (`permissionsFor` in `src/mocks/resolvers.ts`) and return `FORBIDDEN`. Publish additionally returns `INVALID_STATE` unless `processingStatus === 'READY'`.
- **The UI reads the server's booleans**, not its own role table. A server-side policy change needs no client release. `ROLE_CAPABILITIES` is documentation, and `publish.test.tsx` asserts it matches the server for each role.
- **`FORBIDDEN` is a first-class flow, not an exception path.** In `usePublishContent`: reducer goes to `rejected`, an error toast shows `errorMessage('FORBIDDEN')`, and permissions are refetched so the UI catches up with the change it missed. In `EditMetadataDialog`: toast, `onForbidden` (refetch permissions), close the dialog.
- **Propagation of role changes.** `usePermissions` is a `useQuery` on `workspacePermissions` normalized by `workspaceId`. The account menu's **Switch role** runs the `_simulateSetRole` mutation, which returns `WorkspacePermissions`, so Apollo writes the new values into the same entity every watcher reads. The Publish button, the Edit button and the account menu itself re-render from cache with no refetch and no remount (the test asserts the same DOM node survives). `WorkspaceAccountMenu` is keyed by workspace id in `src/app/AccountMenuContainer.tsx`.

What is not covered: the client does not learn about server-side role changes unless it makes a request that fails or refetches permissions. See section 10.

## 6. Mock backend

`src/mocks/` is a complete stand-in server, not a fixture file:

- **Executable schema** (`schema.ts`): `makeExecutableSchema` from `schema.graphql` (the same file codegen reads, so client types and the "server" cannot drift) plus `resolvers.ts`.
- **In-memory store** (`store.ts`): workspaces, content, per-workspace roles, an idempotency map and `writeCount`. `createStore()` builds a fresh one; `browserStore` is the browser singleton.
- **Deterministic clock** (`store.clock.next()`): `updatedAt` is `2026-12-10T09:00:00Z` plus one minute per write. Tests never depend on wall time, and conflicts are exact string comparisons.
- **Idempotency map**: `workspaceId:idempotencyKey` to `{op, id, result}`, where `result` is a snapshot taken at commit time. A replay returns the snapshot without re-checking permissions or consuming one-shot flags; the same key with a different operation or item is `CONFLICT`.
- **Fault-injection link** (`mockLink.ts`): an `ApolloLink` that applies latency (default plus per-workspace on `workspaceContent`), executes against the schema, and for `timeoutAfterCommit` runs the mutation to completion and then errors with `MockNetworkTimeoutError`. The flag is one-shot and only fires on a mutation that succeeded (an errored one is returned as-is and leaves the flag armed). Resolver-level faults: `rejectNextPublish` (one-shot `FORBIDDEN`), `partialThumbnail` (field error on `Content.thumbnailUrl`), `failWorkspaceContent` (`INTERNAL`).
- **Typed errors** (`errors.ts`): `GraphQLError` with `extensions.code`, matching what a real API would send.
- Results go through `JSON.parse(JSON.stringify(result))`, so the client gets plain data like it would off the wire and cannot mutate the store's objects.

**Why in-process rather than MSW.** MSW would add a service worker (or a Node interceptor in tests), HTTP serialization, and a second place to express the schema. Here the link boundary is the network boundary the client actually depends on, the schema is executed rather than hand-answered per operation, and the same code runs in the browser and in Vitest with no setup. The cost, stated in section 10, is that server code ships in the client bundle, and that nothing exercises `fetch` or HTTP-level behaviour (aborts, status codes). Swapping to a real endpoint is a change to `createBrowserClient` in `src/app/apollo.ts`.

**How tests reuse it.** `renderWithProviders` builds the same client via `createApolloClient({ link })` with a recorder link in front of `createMockLink`, and a fresh store and scenario object per test. Tests mutate `store` directly to simulate other users ("someone renamed it elsewhere", "role was demoted on the server").

## 7. The publish state machine

From `src/features/content/publishMachine.ts`:

```
idle --SUBMIT--> pending --CONFIRMED-------> success --RESOLVED (1.2s)--> idle
                         --REJECTED(code)--> rejected --RESOLVED / SUBMIT--> ...
                         --NO_CONFIRMATION-> unknown --RESOLVED (status checked)--> idle
                                                     --SUBMIT (same key only)--> pending
```

A pure reducer (`publishReducer`) with no side effects; `usePublishContent` performs the mutation and applies the events. The reducer is the single decision point: `send` computes the next state from a ref-tracked current state and does nothing if the reducer refuses the `SUBMIT`.

| Transition                  | Trigger                                                                                                                                                             | Notes                                                                                                                                                                                                                              |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `idle -> pending`           | Click Publish/Unpublish. A new idempotency key is generated at click time and stored in state.                                                                      | `SUBMIT` while already `pending` is ignored (double click). The state ref is updated synchronously, which closes the gap between click and re-render. The attempt is recorded in `publishAttempts`.                                |
| `pending -> success`        | Mutation resolved.                                                                                                                                                  | Toast; Unpublish toast carries "Undo", which starts a new attempt with a **new** key. After 1.2 s (`SUCCESS_TICK_MS`) `RESOLVED` returns to `idle`.                                                                                |
| `pending -> rejected(code)` | Server answered with a GraphQL error (`FORBIDDEN`, `INVALID_STATE`, `NOT_FOUND`, ...).                                                                              | The server definitely did not apply the change, so it is safe to show the error and allow a fresh attempt. `FORBIDDEN` refetches permissions; `INVALID_STATE` / `NOT_FOUND` re-read the item.                                      |
| `pending -> unknown`        | Any error that is not a definitive rejection (`NETWORK`, `INTERNAL`, `UNKNOWN`): the request may or may not have been applied.                                      | The idempotency key is kept in the state and in `publishAttempts`; a remount rehydrates `unknown`. The badge shows "Outcome unknown". Nothing is retried automatically.                                                            |
| `unknown -> idle`           | "Check status": `reloadContent` (a one-off `network-only` `client.query`) succeeded, `RESOLVED` is applied and the attempt cleared. A failed check stays `unknown`. | The user then sees the real status from the server.                                                                                                                                                                                |
| `unknown -> pending`        | "Retry safely": `send(state.action, state.idempotencyKey)`.                                                                                                         | **Same key only.** The reducer rejects any other action/key while `unknown` (including the Undo toast). After a replay the item is re-read; if it no longer matches the target, an informational toast replaces the success state. |

**Why "same key only".** From `unknown`, a fresh attempt with a new key could write twice if the first request did commit. Re-sending the identical request is safe by construction: if the first applied, the server replays the stored result; if not, it applies once. Allowing a different key (or the opposite action) would reintroduce exactly the ambiguity the state exists to contain. The Publish button is disabled with "Check the status before trying again" while `unknown`.

## 8. Reusable table

`DataTable<T>` (`src/components/data-table/`) is generic and props-driven: `columns: ColumnDef<T>[]`, `rows`, `rowKey`, `emptyState`, optional `onRowClick`, `renderCard` (below `md`), `pagination`. State contract:

| Situation                   | Props                      | Result                                                                                                |
| --------------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------- |
| First load, nothing to show | `isLoading`, no rows       | Skeleton with the same columns and row height (no layout shift)                                       |
| Refresh with rows on screen | `isFetching`, rows present | Rows kept at 60% opacity, progress bar, `aria-busy="true"`                                            |
| Error with nothing to keep  | `error`, no rows           | `ErrorState` with retry                                                                               |
| Error with rows on screen   | `error`, rows present      | Error ignored by the table; rows stay. Pass `stale` to dim them under a persistent banner with retry. |
| Zero rows                   | `rows: []`                 | `emptyState` (caller supplies "No results" vs "No content yet")                                       |

`isLoading` means "no data yet", `isFetching` means "data on screen is being revalidated", and `error` is only rendered when there is nothing to show. **Rows never disappear during a refetch** because a table that blanks on every filter change or after a mutation-triggered refetch loses the user's place and flickers.

How `ContentListPage` supplies those: `rows = (data ?? previousData)`; `isLoading = loading && !rows`; `isFetching = !!rows && (loading || refetch || setVariables)`. If a refresh fails outright while old rows are shown, the page passes `stale` and the table keeps the rows dimmed under a "Couldn't refresh the list" banner with a retry; if the previous result was empty, the full error state shows instead of "No results". A `page` past the end shows "This page is out of range" with "Go to first page". Keeping `previousData` is safe only because the page is keyed by workspace (see Scenario A, layer 2, in [SCENARIOS.md](./SCENARIOS.md)): a new workspace is a new hook instance with no `previousData`.

## 9. Testing strategy

- **Integration over unit.** The valuable behaviours (stale responses, re-gating, replay without a second write) are emergent from Apollo cache, router, hooks and the server contract together. Mocking any of those would test the mock. So tests render the real routes with the real client against the real mock link (`renderWithProviders`), with `defaultLatencyMs: 0` and explicit per-test latency where the race matters.
- **Scenario flags** are the same ones the developer tools panel sets; a test that proves a scenario and a reviewer reproducing it by hand exercise the same code.
- **The `operations` log** (recorder link) lets tests assert network behaviour rather than just DOM: that `GetWorkspacePermissions` was refetched after `FORBIDDEN`, that "Check status" sent exactly `['GetContent']`, that `PublishContent` was sent twice but `store.writeCount` stayed at 1.
- **Server state is asserted directly** (`store.content.get(id)`, `store.idempotency`, `store.writeCount`), which is how "no second write" and "nothing applied" are proven rather than inferred from the UI.
- **Mock server contract tests** (`src/mocks/__tests__/mocks.test.ts`) pin the server behaviours the client depends on, so a change to the mock cannot silently invalidate a scenario test.
- **Pure logic is unit-tested** where it is a reducer or a parser: `publishReducer`, `getErrorCode`, `paginationLabel`, date helpers.
- **Deliberately not unit-tested:** presentational shadcn wrappers in `src/components/ui/`, motion and animation timing, CSS/layout and the responsive breakpoints, individual column renderers, and Apollo itself. There is no visual regression or E2E layer (see section 10). Passing tests are evidence of the logic; they say nothing about real-browser rendering.

## 10. Trade-offs and what I would do next

| Item                               | Current state                                                                                                                                   | Next step                                                                                                                                                      |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mock server in the client bundle   | `graphql` execution and `@graphql-tools/schema` ship to every user.                                                                             | Lazy-load `src/mocks` behind a dynamic import in `createBrowserClient`, or drop it once a real endpoint exists. Route-level code-splitting for detail.         |
| Offset pagination                  | `page`/`pageSize`/`totalCount`. Rows can shift between page loads when data changes.                                                            | Cursor pagination (`pageInfo`, `after`), `keyArgs` without the cursor and a `merge`/`read` pair, with a stable sort key.                                       |
| Permissions only refresh on demand | `cache-and-network` on mount plus refetch after `FORBIDDEN`. A role change made elsewhere is invisible until the next failed action or remount. | Polling with a low interval, or a subscription / SSE for `WorkspacePermissions`, writing to the same normalized entity so the existing gating needs no change. |
| No E2E                             | jsdom integration tests only.                                                                                                                   | Playwright for the browser-only risks: Radix focus management, sheet/dialog behaviour, responsive layout, and the scenarios against a real network layer.      |
| One error boundary                 | `RouteErrorBoundary` on the root route (`src/app/router.tsx`).                                                                                  | Per-route `errorElement`s so a failure on the detail page keeps the sidebar and list usable.                                                                   |
| No telemetry                       | Unknown outcomes, `FORBIDDEN` after demotion and `CONFLICT` are handled but not recorded.                                                       | Emit events for those three: they are the signals of real reliability or permission-sync problems, and unknown outcomes need a server-side follow-up rate.     |
| Retries                            | None automatic, by design for writes. Reads rely on the manual "Try again".                                                                     | Bounded retry with backoff for idempotent reads at the link level; never for writes without an idempotency key.                                                |
| Scenario flag scoping              | `failWorkspaceContent` is global; the panel text says "selected workspace".                                                                     | Scope the flag by workspace id, like latency.                                                                                                                  |
