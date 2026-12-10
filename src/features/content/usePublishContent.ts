import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation } from '@apollo/client/react';
import { toast } from 'sonner';
import { PublishContentDocument, UnpublishContentDocument } from '@/graphql/generated/graphql';
import { usePermissions } from '@/features/permissions';
import { errorMessage, getErrorCode, isDefinitiveRejection } from '@/lib/errors';
import { newIdempotencyKey } from '@/lib/ids';
import { evictContentLists } from './contentCache';
import { clearPublishAttempt, getPublishAttempt, setPublishAttempt } from './publishAttempts';
import {
  IDLE,
  publishReducer,
  type PublishAction,
  type PublishEvent,
  type PublishState,
} from './publishMachine';
import type { ContentItem } from './types';

export const SUCCESS_TICK_MS = 1200;

interface Options {
  /** Re-reads the item from the server (network-only). Used by "Check status". */
  reloadContent: () => Promise<ContentItem | null | undefined>;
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
 *
 * Scenario C: an attempt is recorded in `publishAttempts` when sent and cleared only
 * once its outcome is known, so an unknown outcome survives navigation and reloads.
 */
export function usePublishContent(content: ContentItem, { reloadContent }: Options) {
  const { workspaceId, id } = content;
  const {
    can,
    loading: permissionsLoading,
    refetch: refetchPermissions,
  } = usePermissions(workspaceId);

  // Rehydrate: an attempt we never heard back about is still unknown after a remount.
  const [state, setState] = useState<PublishState>(() => {
    const attempt = getPublishAttempt(workspaceId, id);
    return attempt ? { status: 'unknown', ...attempt } : IDLE;
  });
  const [checking, setChecking] = useState(false);

  // The reducer is the single decision point. `stateRef` is updated synchronously so a
  // second click in the same tick (before React re-renders) is judged against the state
  // the first click produced, and late callbacks (toast "Undo") see the current state.
  const stateRef = useRef<PublishState>(state);
  const transition = useCallback((event: PublishEvent): boolean => {
    const prev = stateRef.current;
    const next = publishReducer(prev, event);
    if (next === prev) return false;
    stateRef.current = next;
    setState(next);
    return true;
  }, []);

  // Lets the toast's "Undo" (which outlives this render) call the latest `send`.
  const sendRef = useRef<(action: PublishAction, key: string) => Promise<void>>(async () => {});

  const [publishMutation] = useMutation(PublishContentDocument);
  const [unpublishMutation] = useMutation(UnpublishContentDocument);

  const send = useCallback(
    async (action: PublishAction, idempotencyKey: string, replay = false): Promise<void> => {
      // Refused (already pending; or a new attempt while an outcome is unknown): no-op.
      if (!transition({ type: 'SUBMIT', action, idempotencyKey })) return;
      setPublishAttempt(workspaceId, id, { action, idempotencyKey });

      const mutate = action === 'publish' ? publishMutation : unpublishMutation;
      try {
        await mutate({
          variables: { workspaceId, id, idempotencyKey },
          // No optimisticResponse: the badge changes only once the server confirms.
          update: evictContentLists,
        });
      } catch (err) {
        const code = getErrorCode(err);
        if (!isDefinitiveRejection(code)) {
          // Timeout, dropped connection, 5xx, anything unrecognised: the write may or may
          // not have been applied. Never guess, never auto-retry, never flip the badge.
          // The attempt stays recorded so "Retry safely" can replay the same key.
          transition({ type: 'NO_CONFIRMATION' });
          return;
        }
        clearPublishAttempt(workspaceId, id);
        transition({ type: 'REJECTED', code });
        toast.error(errorMessage(code));
        if (code === 'FORBIDDEN') {
          // Our view of permissions was stale. Re-sync so the UI re-gates itself.
          refetchPermissions();
        } else if (code === 'INVALID_STATE' || code === 'NOT_FOUND') {
          // The item changed under us (e.g. back to processing); show the truth.
          void reloadContent().catch(() => undefined);
        }
        return;
      }

      clearPublishAttempt(workspaceId, id);

      if (replay) {
        // A replay returns the response recorded when the key was first committed, which
        // may be older than the item now (someone else changed it since). Re-read it so
        // the cache holds the live record, and do not claim a success we cannot see.
        const target = action === 'publish' ? 'PUBLISHED' : 'DRAFT';
        const latest = await reloadContent().catch(() => undefined);
        if (latest && latest.publicationStatus !== target) {
          transition({ type: 'CONFIRMED' });
          transition({ type: 'RESOLVED' });
          toast.info('Server state has moved on; showing the latest');
          return;
        }
      }

      transition({ type: 'CONFIRMED' });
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
    },
    [
      transition,
      workspaceId,
      id,
      publishMutation,
      unpublishMutation,
      refetchPermissions,
      reloadContent,
    ],
  );
  useEffect(() => {
    sendRef.current = send;
  }, [send]);

  // Success tick on the button, then back to idle.
  useEffect(() => {
    if (state.status !== 'success') return;
    const t = setTimeout(() => transition({ type: 'RESOLVED' }), SUCCESS_TICK_MS);
    return () => clearTimeout(t);
  }, [state, transition]);

  const action: PublishAction = content.publicationStatus === 'PUBLISHED' ? 'unpublish' : 'publish';

  let disabledReason: string | null = null;
  if (state.status === 'pending') disabledReason = 'Waiting for the server to confirm';
  else if (state.status === 'unknown') disabledReason = 'Check the status before trying again';
  else if (!can(action))
    disabledReason = permissionsLoading ? 'Checking permissions…' : 'Owners only';
  else if (action === 'publish' && content.processingStatus === 'PROCESSING')
    disabledReason = `Publishing is unavailable while the ${content.type.toLowerCase()} is processing`;
  else if (action === 'publish' && content.processingStatus === 'FAILED')
    disabledReason = 'Processing failed; reprocess before publishing';

  const start = useCallback(() => {
    // One key per attempt, generated at click time and kept until the outcome is known.
    void send(action, newIdempotencyKey());
  }, [send, action]);

  const retrySafely = useCallback(() => {
    const current = stateRef.current;
    if (current.status !== 'unknown') return;
    void send(current.action, current.idempotencyKey, true);
  }, [send]);

  const checkStatus = useCallback(async () => {
    if (stateRef.current.status !== 'unknown') return;
    setChecking(true);
    try {
      await reloadContent();
      clearPublishAttempt(workspaceId, id);
      transition({ type: 'RESOLVED' });
    } catch {
      // Still unknown: keep the panel and the recorded attempt.
      toast.error(errorMessage('NETWORK'));
    } finally {
      setChecking(false);
    }
  }, [reloadContent, transition, workspaceId, id]);

  return { state, action, disabledReason, checking, start, retrySafely, checkStatus };
}

export type PublishController = ReturnType<typeof usePublishContent>;
