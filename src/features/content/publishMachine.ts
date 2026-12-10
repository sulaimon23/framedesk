import type { ClientErrorCode } from '@/lib/errors';

export type PublishAction = 'publish' | 'unpublish';

/**
 * idle --SUBMIT--> pending --CONFIRMED-------> success --RESOLVED (1.2s)--> idle
 *                          --REJECTED(code)--> rejected --RESOLVED / SUBMIT--> ...
 *                          --NO_CONFIRMATION-> unknown --RESOLVED (status checked)--> idle
 *                                                      --SUBMIT (same key only)--> pending
 *
 * `unknown` remembers the idempotency key of the attempt whose outcome we never saw,
 * so "Retry safely" re-sends exactly that request and the server replays it instead of
 * writing twice. The publication badge is never flipped before CONFIRMED (no
 * optimistic response): showing an outcome we have not seen would be a lie.
 */
export type PublishState =
  | { status: 'idle' }
  | { status: 'pending'; action: PublishAction; idempotencyKey: string }
  | { status: 'success'; action: PublishAction }
  | { status: 'rejected'; action: PublishAction; code: ClientErrorCode }
  | { status: 'unknown'; action: PublishAction; idempotencyKey: string };

export type PublishEvent =
  | { type: 'SUBMIT'; action: PublishAction; idempotencyKey: string }
  | { type: 'CONFIRMED' }
  | { type: 'REJECTED'; code: ClientErrorCode }
  | { type: 'NO_CONFIRMATION' }
  | { type: 'RESOLVED' };

export const IDLE: PublishState = { status: 'idle' };

export function publishReducer(state: PublishState, event: PublishEvent): PublishState {
  switch (event.type) {
    case 'SUBMIT':
      if (state.status === 'pending') return state;
      // From `unknown` the only allowed attempt is the identical request (safe replay).
      if (
        state.status === 'unknown' &&
        (event.action !== state.action || event.idempotencyKey !== state.idempotencyKey)
      ) {
        return state;
      }
      return { status: 'pending', action: event.action, idempotencyKey: event.idempotencyKey };
    case 'CONFIRMED':
      return state.status === 'pending' ? { status: 'success', action: state.action } : state;
    case 'REJECTED':
      return state.status === 'pending'
        ? { status: 'rejected', action: state.action, code: event.code }
        : state;
    case 'NO_CONFIRMATION':
      return state.status === 'pending'
        ? { status: 'unknown', action: state.action, idempotencyKey: state.idempotencyKey }
        : state;
    case 'RESOLVED':
      return state.status === 'pending' ? state : IDLE;
  }
}
