import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { useMutation } from '@apollo/client/react';
import { toast } from 'sonner';
import { PublishContentDocument, UnpublishContentDocument } from '@/graphql/generated/graphql';
import { usePermissions } from '@/features/permissions';
import { errorMessage, getErrorCode } from '@/lib/errors';
import { newIdempotencyKey } from '@/lib/ids';
import { IDLE, publishReducer, type PublishAction, type PublishState } from './publishMachine';
import type { ContentItem } from './types';

export const SUCCESS_TICK_MS = 1200;

interface Options {
  /** Re-reads the item from the server (network-only). Used by "Check status". */
  reloadContent: () => Promise<unknown>;
}

/**
 * Publish/unpublish with an explicit state machine (see publishMachine.ts).
 *
 * Gating here is UX only. The server re-checks role and processing state on every call,
 * so FORBIDDEN and INVALID_STATE are handled as normal, expected outcomes.
 *
 * Scenario B: permissions come from `useQuery`, so when the role changes (the role
 * switcher writes the new permissions entity to the cache) `can()` changes and the
 * button re-gates in place, without a reload. If the server rejects anyway, we refetch
 * permissions so the UI catches up with whatever changed server-side.
 */
export function usePublishContent(content: ContentItem, { reloadContent }: Options) {
  const { workspaceId, id } = content;
  const { can, refetch: refetchPermissions } = usePermissions(workspaceId);
  const [state, dispatch] = useReducer(publishReducer, IDLE);
  const [checking, setChecking] = useState(false);

  // Guards double submits between a click and the re-render that disables the button,
  // and lets late callbacks (toast "Undo") see the current state.
  const inFlight = useRef(false);
  const stateRef = useRef<PublishState>(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Lets the toast's "Undo" (which outlives this render) call the latest `send`.
  const sendRef = useRef<(action: PublishAction, key: string) => Promise<void>>(async () => {});

  const [publishMutation] = useMutation(PublishContentDocument);
  const [unpublishMutation] = useMutation(UnpublishContentDocument);

  const send = useCallback(
    async (action: PublishAction, idempotencyKey: string): Promise<void> => {
      const current = stateRef.current;
      if (inFlight.current) return;
      // While an outcome is unknown, only the identical request may be re-sent.
      if (
        current.status === 'unknown' &&
        (current.action !== action || current.idempotencyKey !== idempotencyKey)
      ) {
        return;
      }
      inFlight.current = true;
      dispatch({ type: 'SUBMIT', action, idempotencyKey });
      const mutate = action === 'publish' ? publishMutation : unpublishMutation;
      try {
        await mutate({
          variables: { workspaceId, id, idempotencyKey },
          // No optimisticResponse: the badge changes only once the server confirms.
          //
          // The returned `Content` is normalized by id, so this item updates everywhere
          // (detail view, any list row) on its own. That is not enough for list
          // *membership*: a list filtered by status=DRAFT still references this item and
          // would keep showing it. Refetching active `GetWorkspaceContent` queries fixes
          // that; inactive lists use cache-and-network and revalidate on next mount.
          refetchQueries: ['GetWorkspaceContent'],
        });
        dispatch({ type: 'CONFIRMED' });
        if (action === 'publish') {
          toast.success('Published');
        } else {
          toast.success('Unpublished', {
            action: {
              label: 'Undo',
              // A brand new attempt, so a brand new key.
              onClick: () => void sendRef.current('publish', newIdempotencyKey()),
            },
          });
        }
      } catch (err) {
        const code = getErrorCode(err);
        if (code === 'NETWORK') {
          // The request may or may not have been applied. Never guess, never auto-retry,
          // never flip the badge: Scenario C.
          dispatch({ type: 'NO_CONFIRMATION' });
          return;
        }
        dispatch({ type: 'REJECTED', code });
        toast.error(errorMessage(code));
        if (code === 'FORBIDDEN') {
          // Our view of permissions was stale. Re-sync so the UI re-gates itself.
          refetchPermissions();
        } else if (code === 'INVALID_STATE' || code === 'NOT_FOUND') {
          // The item changed under us (e.g. back to processing); show the truth.
          void reloadContent().catch(() => undefined);
        }
      } finally {
        inFlight.current = false;
      }
    },
    [workspaceId, id, publishMutation, unpublishMutation, refetchPermissions, reloadContent],
  );
  useEffect(() => {
    sendRef.current = send;
  }, [send]);

  // Success tick on the button, then back to idle.
  useEffect(() => {
    if (state.status !== 'success') return;
    const t = setTimeout(() => dispatch({ type: 'RESOLVED' }), SUCCESS_TICK_MS);
    return () => clearTimeout(t);
  }, [state]);

  const action: PublishAction = content.publicationStatus === 'PUBLISHED' ? 'unpublish' : 'publish';

  let disabledReason: string | null = null;
  if (state.status === 'pending') disabledReason = 'Waiting for the server to confirm';
  else if (state.status === 'unknown') disabledReason = 'Check the status before trying again';
  else if (!can(action)) disabledReason = 'Owners only';
  else if (action === 'publish' && content.processingStatus === 'PROCESSING')
    disabledReason = `Publishing is unavailable while the ${content.type.toLowerCase()} is processing`;
  else if (action === 'publish' && content.processingStatus === 'FAILED')
    disabledReason = 'Processing failed; reprocess before publishing';

  const start = useCallback(() => {
    // One key per attempt, generated at click time and kept in state until resolved.
    void send(action, newIdempotencyKey());
  }, [send, action]);

  const retrySafely = useCallback(() => {
    if (state.status !== 'unknown') return;
    void send(state.action, state.idempotencyKey);
  }, [send, state]);

  const checkStatus = useCallback(async () => {
    if (state.status !== 'unknown') return;
    setChecking(true);
    try {
      await reloadContent();
      dispatch({ type: 'RESOLVED' });
    } catch {
      toast.error(errorMessage('NETWORK'));
    } finally {
      setChecking(false);
    }
  }, [reloadContent, state.status]);

  return { state, action, disabledReason, checking, start, retrySafely, checkStatus };
}

export type PublishController = ReturnType<typeof usePublishContent>;
