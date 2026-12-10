import type { ApolloCache } from '@apollo/client';

/**
 * Mutation `update` for writes that can change which filtered lists contain an item.
 *
 * The returned `Content` is normalized by id, so the item updates everywhere it is shown
 * on its own. List *membership* is different: a list filtered by status=DRAFT still
 * references an item that was just published. Evicting every cached `workspaceContent`
 * result fixes that for all filters and pages at once:
 *  - a mounted list loses its data and Apollo refetches it;
 *  - an unmounted list (the usual case: writes happen on the detail page) refetches on
 *    its next mount instead of flashing a stale page first.
 *
 * Preferred over `refetchQueries: ['GetWorkspaceContent']`, which only reaches *active*
 * queries and makes Apollo warn when none is mounted (always, from the detail page).
 */
export function evictContentLists(cache: ApolloCache): void {
  cache.evict({ id: 'ROOT_QUERY', fieldName: 'workspaceContent' });
  cache.gc();
}
