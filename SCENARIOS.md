# Scenarios

Each scenario below is a failure mode the UI is built to survive. For each: what it protects, how to reproduce it in the running app (`npm run dev`), what you should see, what would go wrong without the safeguard, where the code is, and which automated test covers it.

Conventions:

- Toggle and control names are quoted exactly as they appear in `src/devtools/SimulationPanel.tsx`. Open **Developer tools** via the account menu (bottom of the sidebar) → **Developer tools**, with `Cmd/Ctrl+Shift+D`, or with `?devtools=1` in the URL. They exist only in the dev server or a build made with `VITE_ENABLE_DEVTOOLS=true` (see README, "Developer tools").
- Role changes go through the **account menu** (footer row at the bottom of the sidebar, avatar "ST"): **Switch role** → Owner / Editor / Viewer. The role applies to the active workspace.
- Seeded items come from `src/mocks/store.ts`. Northwind Media (`ws-northwind`) items are `nw-1` to `nw-8`, Studio Loft (`ws-studio`) items are `sl-1` to `sl-8`. Both workspaces start with the role Owner.

| Id   | Item                   | Type  | Publication | Processing |
| ---- | ---------------------- | ----- | ----------- | ---------- |
| nw-3 | Keynote 2026           | VIDEO | DRAFT       | PROCESSING |
| nw-5 | Behind the Scenes Reel | VIDEO | DRAFT       | FAILED     |
| nw-6 | Team Offsite Photos    | IMAGE | DRAFT       | READY      |
| nw-1 | Spring Brand Film      | VIDEO | PUBLISHED   | READY      |

`nw-6` is the item used for anything that needs a publishable draft. Detail URL: `/w/ws-northwind/content/nw-6`.

## Reset

- **Reset to defaults** (panel footer) resets the scenario flags (latency and toggles) only. It does not touch server data or the cache.
- **Reload the page** resets everything: the mock store (`browserStore` is a module-level singleton in `src/mocks/store.ts`, so reloading re-creates it), roles (all Owner), published/edited state, the Apollo cache and the flags. There is no persistence.
- Several toggles are one-shot and clear themselves after firing: `rejectNextPublish` (in the resolver) and `timeoutAfterCommit` (in the link). The others stay on until switched off.

---

## Scenario A: switching workspaces while a request is in flight

**Purpose.** A slow response for workspace A must never appear while workspace B is selected.

**Reproduce.**

1. Open `/w/ws-northwind`. Open Developer tools (Cmd/Ctrl+Shift+D), group "Scenario A — Workspace switching", set **Northwind Media latency** to `4000 ms`. Close the panel.
2. Change any list filter, for example Type to Video. This is a new query (new cache key), so it takes 4 seconds. The previous rows stay dimmed with a progress bar.
3. Immediately open the workspace menu at the top of the sidebar and choose **Studio Loft**.

**Expected.** The URL becomes `/w/ws-studio`. A skeleton shows, then Studio Loft's rows (for example "Studio Tour 360"). No Northwind title (for example "Spring Brand Film", "Keynote 2026") appears at any point, including after the 4 seconds elapse. Switching back to Northwind Media shows its cached rows immediately and revalidates.

You can also set **Default latency** (applies to every request) to see skeletons on every navigation.

**Without the safeguard.** A single shared "current list" (component state, or a cache field keyed only by filter) would be overwritten by the late Northwind response, so the Studio Loft page would show Northwind content. Or `previousData` would paint Northwind rows, dimmed, as "loading" under the Studio Loft heading, which is the same bug with a loading style.

**Implementation.** Three independent layers, documented in the comment on `ContentListRoute` in `src/features/content/ContentListPage.tsx`:

1. Cache keys: `Query.workspaceContent.keyArgs` includes `workspaceId` (`src/app/apollo.ts`). A late response lands under its own key.
2. Remount per workspace: the route wrapper around `ContentListPage` is rendered with `key={workspace.id}` (the single remount point), so `useQuery`'s `previousData` cannot cross workspaces.
3. Unmount unsubscribes, and `createMockLink` in `src/mocks/mockLink.ts` drops results for cancelled operations (`cancelled` flag). The fade is enter-only so an exiting WS-A subtree is never kept mounted with a live query.

Switching also navigates to a clean `/w/<id>` (`Sidebar.tsx`), so WS-A's filters are not applied to WS-B.

**Tests** (`src/features/__tests__/scenarioA.test.tsx`):

- `never shows Northwind rows under Studio, even when Northwind answers late` (800 ms latency on Northwind, switch immediately, wait past it)
- `does not keep Northwind rows on screen (as stale previousData) while Studio loads`
- `keeps showing Northwind rows when switching back (cache keyed by workspace)`
- `never paints a Northwind row while Studio loads, not even for one commit` (a `MutationObserver` checks every DOM commit between the switch and Studio's rows; fails when the remount key is removed)

---

## Scenario B: role changes while the page is open

**Purpose.** Permission-gated UI must follow the server's idea of the role, and a `FORBIDDEN` from the server is an expected outcome, not a crash.

**Reproduce (client-visible role change).**

1. Open `/w/ws-northwind/content/nw-6` (Team Offsite Photos, Draft). **Publish** and **Edit** are enabled.
2. In the account menu choose **Switch role** → **Editor**. **Publish** becomes disabled in place (no reload, the page does not remount); hover or focus it for the reason "Owners only". **Edit** remains.
3. Account menu → **Switch role** → **Viewer**. **Edit** disappears.
4. Switch back to **Owner** to restore.

**Reproduce (server rejects a publish).**

1. As Owner on `nw-6`, open Developer tools (Cmd/Ctrl+Shift+D), group "Scenario B — Role & publish rejection", switch on **Reject next publish**. Close the panel.
2. Click **Publish**.

**Expected.** An error toast: "You no longer have permission to do this. Your access may have changed." The badge stays **Draft**; nothing was applied. The app refetches permissions; because the server role is still Owner, the Publish button becomes available again. The toggle clears itself after firing.

**Not reproducible by hand.** The case where the role is demoted on the server without the UI hearing about it (the account menu's role switch always syncs the client). It is covered by a test that changes `store.roles` directly (below).

**Without the safeguard.** The button would stay enabled and clickable after a demotion, and a rejected request would either surface as a generic crash or leave a spinner or optimistic "Published" badge in place. Without refetching permissions on `FORBIDDEN`, the UI would keep offering an action the server has just refused.

**Implementation.**

- Gating from server booleans: `usePermissions` in `src/features/permissions/usePermissions.ts` (`cache-and-network`), `can()` in `permissions.ts`, `Can.tsx`.
- Propagation: `WorkspacePermissions` is normalized by `workspaceId` (`src/app/apollo.ts`). `WorkspaceAccountMenu` in `src/app/AccountMenuContainer.tsx` runs `SimulateSetRoleDocument`, whose result is written to the same entity every watcher reads.
- `FORBIDDEN` handling: `send` in `src/features/content/usePublishContent.ts` dispatches `REJECTED`, toasts `errorMessage('FORBIDDEN')` (`src/lib/errors.ts`) and calls `refetchPermissions()`. Edit has the equivalent path in `EditMetadataDialog.tsx` (`onForbidden`).
- Server authority: `changePublication` and `permissionsFor` in `src/mocks/resolvers.ts`.

**Tests** (`src/features/__tests__/scenarioB.test.tsx`):

- `re-gates Publish in place when the role changes, without a remount`
- `treats a FORBIDDEN publish as an expected outcome: toast, no change, permissions refetched`
- `re-gates after a FORBIDDEN caused by a demotion the UI never heard about`

Also `on FORBIDDEN: toast, close, and re-gate the Edit button` in `src/features/__tests__/editConflict.test.tsx`, and `authorization` in `src/mocks/__tests__/mocks.test.ts` for the server side.

---

## Scenario C: the request timed out after the server committed

**Purpose.** When the client cannot know whether a write happened, it must say so, must not guess, and must offer a retry that cannot double-apply.

**Reproduce.**

1. Open `/w/ws-northwind/content/nw-6` as Owner.
2. Open Developer tools (Cmd/Ctrl+Shift+D), group "Scenario C — Uncertain outcome", switch on **Timeout after commit**. Close the panel.
3. Click **Publish**.

**Expected.**

- After the delay, a region "Outcome unknown" appears with the text "We didn't get a confirmation. The change may or may not have been applied." The Publication badge in the metadata grid reads **Outcome unknown**, not Draft and not Published. The Publish button is disabled ("Check the status before trying again").
- **Check status** re-reads the item from the server (one `GetContent` request). The badge shows the real state, **Published** (the server did commit), and the button becomes **Unpublish**.
- Alternatively **Retry safely** re-sends the identical request with the same idempotency key. The server replays the stored result; the item is published exactly once.
- Nothing retries on its own. The toggle is one-shot, so the retry succeeds.
- Navigate to the list and back (or reload the tab) before resolving: the page still shows "Outcome unknown" and still gates Publish, and "Retry safely" reuses the same key. The attempt is kept per item in `sessionStorage` until its outcome is known.
- If "Check status" itself fails, the page and the panel stay; an error toast says the status couldn't be confirmed.

To see "not applied" semantics you cannot use this toggle (it always commits first). The mock link only models commit-then-timeout.

**Without the safeguard.** Treating the timeout as failure would show "Draft" and an error while the item is actually published, inviting a second click. Treating it as success would be a guess in the other direction. An automatic or fresh-key retry could publish twice or, for non-idempotent operations, duplicate side effects.

**Implementation.**

- Classification: `getErrorCode` in `src/lib/errors.ts` maps transport errors (including `MockNetworkTimeoutError` from `src/mocks/mockLink.ts`, `AbortError`, `TimeoutError`) to `NETWORK`. For publish/unpublish only `isDefinitiveRejection` codes (`FORBIDDEN | INVALID_STATE | NOT_FOUND | CONFLICT`) count as rejected; everything else is "outcome unknown".
- State machine: `NO_CONFIRMATION` moves `pending` to `unknown` and keeps the key (`publishReducer` in `src/features/content/publishMachine.ts`). While `unknown`, only the identical `(action, key)` pair may be submitted.
- Hook: `send`, `retrySafely`, `checkStatus` in `src/features/content/usePublishContent.ts`. There is no optimistic response, so the badge never flipped. The attempt is persisted by `src/features/content/publishAttempts.ts` and rehydrated on mount. "Check status" uses a one-off `network-only` `client.query` (`reloadContent` in `ContentDetailPage.tsx`), so a failure cannot unmount the page; the detail query itself is `cache-and-network` and renders `data ?? previousData`.
- UI: `OutcomeUnknownPanel` and `PublicationBadge` in `src/features/content/PublishControls.tsx` (`aria-live="polite"` region always mounted).
- Server: `changePublication` stores `{op, id, snapshot}` in `store.idempotency` under `workspaceId:key`, replays the snapshot, and returns `CONFLICT` if the key is reused for another operation or item; the link commits then errors (`timeoutAfterCommit` in `mockLink.ts`, only when the mutation succeeded).

**Tests** (`src/features/__tests__/scenarioC.test.tsx`):

- `shows "Outcome unknown", never PUBLISHED, and blocks fresh attempts`
- `"Check status" re-reads the item and shows the real status`
- `"Retry safely" replays the same idempotency key: no second write` (asserts `store.writeCount` unchanged and the idempotency key set unchanged)
- `never retries on its own`
- `keeps the unknown outcome across navigation; "Retry safely" still reuses the key`
- `a failed "Check status" keeps the page and the unknown state`
- `revalidates a cached item on revisit; a failed revalidation keeps it with a dismissible banner`
- `treats an AbortError / a TimeoutError / an unrecognised error during publish as "outcome unknown", not a rejection`
- `a double click sends exactly one mutation` and `"Undo" while an outcome is unknown does not send a mutation`
- `a replay whose recorded result is out of date shows the latest, not a success`

Reducer-level: `keeps the key when the outcome is unknown and only allows replaying it` in `src/features/__tests__/publish.test.tsx`. Server-level: `replays without a second write and without consuming rejectNextPublish`, `replays the response recorded at commit time, not the live record`, `refuses a key reused for a different operation or item, writing nothing`, `timeoutAfterCommit commits then errors, and the flag resets` and `timeoutAfterCommit does not fire on an errored mutation and stays armed` in `src/mocks/__tests__/mocks.test.ts`.

---

## Scenario D: publishing an item that is still processing

**Purpose.** Do not offer an action that cannot succeed, say why, and still handle the server disagreeing.

**Reproduce.**

1. Open `/w/ws-northwind/content/nw-3` (Keynote 2026, video, PROCESSING). A **Processing** badge sits next to the actions. **Publish** is disabled; hover or focus it: "Publishing is unavailable while the video is processing".
2. Open `/w/ws-northwind/content/nw-5` (Behind the Scenes Reel, FAILED). **Publish** is disabled: "Processing failed; reprocess before publishing".
3. Compare with `nw-6`, which is READY and publishable.

The button uses `aria-disabled`, not `disabled`, so keyboard users can focus it and get the reason.

**Not reproducible by hand.** The server returning `INVALID_STATE` for an item the UI thought was READY (no panel toggle changes processing state). It is covered by a test that flips `processingStatus` in the store behind the UI.

**Without the safeguard.** Either a clickable Publish that fails with an opaque error, or a silently disabled button with no explanation. Without the server check, a stale client could publish unprocessed media.

**Implementation.**

- UI gate and reasons: `disabledReason` in `src/features/content/usePublishContent.ts`; tooltip and `aria-describedby` in `PublishButton` (`PublishControls.tsx`); processing badge in `ContentDetailPage.tsx`.
- Server rule: `changePublication` returns `INVALID_STATE` unless `processingStatus === 'READY'` (`src/mocks/resolvers.ts`).
- Client handling of `INVALID_STATE`: toast `errorMessage('INVALID_STATE')`, then `reloadContent()` so the real state is shown and the button re-gates.

**Tests** (`src/features/__tests__/scenarioD.test.tsx`):

- `disables Publish with the processing reason and shows the PROCESSING badge`
- `explains failed processing`
- `handles INVALID_STATE from the server when the UI thought it was publishable`

Server-level: `publishing a PROCESSING item is INVALID_STATE` in `src/mocks/__tests__/mocks.test.ts`.

---

## Edit conflict

**Purpose.** Two writers must not silently overwrite each other (optimistic concurrency).

**Reproduce.** The mock store lives in one tab, so there is no second user. A conflict can still be produced in one tab by making the client's copy stale (this path is derived from the code and the tests; I have not run it by hand in a browser):

1. Open `/w/ws-northwind/content/nw-6`. In Developer tools (Cmd/Ctrl+Shift+D) switch on **Timeout after commit**.
2. Click **Publish**. The server commits (bumping `updatedAt`) but the client gets "Outcome unknown" and its cached item still has the old `updatedAt`.
3. Without using Check status, click **Edit**, change the title, click **Save**.

**Expected.** The dialog stays open with your edits and shows an alert, "This item was changed elsewhere", with **Reload latest**. **Save** is disabled while the alert is shown. **Reload latest** re-reads the item from the server and re-seeds the form with the current values (your unsaved edits are replaced, as the alert warns). Saving against the reloaded version succeeds, shows "Saved", and the heading and any list row update through cache normalization.

**Without the safeguard.** Last write wins: the user overwrites a change they never saw. A subtler variant: sending the cache's `updatedAt` at submit time instead of the seed-time value would pass the server check after any background refresh, with the same result.

**Implementation.**

- Version captured at seed time: `FormState.baseUpdatedAt` and `seed()` in `src/features/content/EditMetadataDialog.tsx`; sent as `expectedUpdatedAt` by `useUpdateMetadata` (`src/features/content/useUpdateMetadata.ts`).
- Server check: `updateContentMetadata` in `src/mocks/resolvers.ts` returns `CONFLICT` and applies nothing if `expectedUpdatedAt !== item.updatedAt`.
- UI: `conflict` state, the alert and `reloadLatest` in `EditMetadataDialog.tsx`; `reloadContent` (one-off `network-only` `client.query`) from `ContentDetailPage.tsx`.

**Tests.**

- `src/features/__tests__/editConflict.test.tsx`: `surfaces a CONFLICT inline, keeps the dialog open, and "Reload latest" re-seeds the form` (asserts no write happened on conflict, then a successful save after reload).
- `src/mocks/__tests__/mocks.test.ts`: `stale expectedUpdatedAt is CONFLICT and applies nothing`.

---

## Partial response

**Purpose.** A failure in one nullable field must not take the whole screen down.

**Reproduce.**

1. Open Developer tools (Cmd/Ctrl+Shift+D), group "Scenario D — Processing items" (the panel files it there), switch on **Partial thumbnail data**.
2. Open an item you have not opened yet in this session, for example `/w/ws-northwind/content/nw-1` (detail data is cached after the first visit; reload the page and set the toggle before opening it if unsure).
3. In the list, thumbnails fail on any new fetch, for example after changing a filter.

**Expected.** The detail page renders title, description and metadata, with a placeholder in place of the thumbnail and a status line: "Some details couldn't be loaded. The thumbnail is unavailable right now." The list renders all rows with placeholder thumbnails and no error toast or alert.

**Without the safeguard.** With Apollo's default `errorPolicy: 'none'`, any GraphQL error discards `data`, so one failing thumbnail resolver would blank the whole page or list into an error state.

**Implementation.**

- `errorPolicy: 'all'` as the client default (`src/app/apollo.ts`), so `data` and `error` coexist.
- Detail: `ContentDetailPage` renders if `data` exists and passes `partial={!!error && !!data}` to show the notice.
- List: `refreshFailed` in `ContentListPage.tsx` requires `!data`, so partial errors do not trigger the "Couldn't refresh the list" banner.
- Server: `Content.thumbnailUrl` resolver throws when `partialThumbnail` is set (`src/mocks/resolvers.ts`); the field is nullable in `schema.graphql`.

**Tests.**

- `src/features/__tests__/editConflict.test.tsx` (describe "Partial responses and isolation"): `renders the item when only the thumbnail failed, with an inline notice` and `renders list rows with placeholder thumbnails when thumbnails fail`.
- `src/mocks/__tests__/mocks.test.ts`: `partialThumbnail yields null thumbnail and one error`.

---

## List error

**Purpose.** A failed list load must be recoverable, and a failed refresh must not discard what the user is looking at.

**Reproduce (nothing to keep).**

1. Open `/w/ws-northwind`. Open Developer tools (Cmd/Ctrl+Shift+D), group "Scenario A — Workspace switching", switch on **Fail workspace content**.
2. Click **Studio Loft** (not yet loaded in this session).

**Expected.** The table area shows "Couldn't load content" with "Something went wrong on our side. Please try again." and a **Try again** button. Switch **Fail workspace content** off and click **Try again**: the rows load.

**Reproduce (rows kept).** With the toggle off, load a workspace, then switch it on and change a filter. The previous rows stay on screen, dimmed, under a persistent banner "Couldn't refresh the list. Showing the previous results." with **Try again**. If the previous result was empty (for example a search with no matches), the full "Couldn't load content" error state shows instead of "No results". The panel text says this toggle applies to "the selected workspace"; in the mock it applies to all workspaces' list queries.

**Without the safeguard.** A blank page or perpetual skeleton on first failure, and for refresh failures, an empty table replacing data the user was reading.

**Implementation.**

- `DataTable` contract: `error` renders only when there are no rows (`src/components/data-table/DataTable.tsx`, `types.ts`).
- `DataTable` `stale` prop: rows kept, dimmed (`data-stale`), banner with retry.
- Page wiring: `error`/`onRetry`/`stale` props driven by `refreshFailed` in `src/features/content/ContentListPage.tsx`.
- Server: `failWorkspaceContent` throws `INTERNAL` in the `workspaceContent` resolver (`src/mocks/resolvers.ts`).

**Tests.**

- `src/features/__tests__/editConflict.test.tsx`: `shows an error state with retry when the list fails with nothing to keep` (covers the no-rows case and the retry).
- `src/components/__tests__/DataTable.test.tsx`: `shows the error when there are no rows` and `does not show the error when rows exist`.
- `src/mocks/__tests__/mocks.test.ts`: `INTERNAL when failWorkspaceContent`.
- `src/features/__tests__/urlState.test.tsx`: `keeps the previous rows dimmed under a banner when a new filter fails to load` and `shows the error state, not "No results", when the previous result was empty`.
- `src/components/__tests__/DataTable.test.tsx`: `keeps stale rows dimmed under a persistent banner with retry`.
