import type { PublishAction } from './publishMachine';

/**
 * Publish attempts whose outcome this tab has not seen yet, per item.
 *
 * The state machine lives in a component, but "we sent this request and never heard
 * back" is a fact about the item, not about the component: navigating away and back (or
 * reloading the tab) must not forget it, or the user could start a fresh attempt with a
 * new key and the server could apply the change twice. An attempt is recorded when it
 * is sent and cleared once its outcome is known (confirmed, rejected, or status checked).
 *
 * Backed by sessionStorage (per tab, survives reloads); falls back to memory when
 * storage is unavailable (SSR, privacy modes, quota errors).
 */
export interface PublishAttempt {
  action: PublishAction;
  idempotencyKey: string;
}

const STORAGE_KEY = 'framedesk:publish-attempts';

let attempts: Map<string, PublishAttempt> | null = null;

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function isAttempt(v: unknown): v is PublishAttempt {
  if (typeof v !== 'object' || v === null) return false;
  const { action, idempotencyKey } = v as Record<string, unknown>;
  return (action === 'publish' || action === 'unpublish') && typeof idempotencyKey === 'string';
}

function load(): Map<string, PublishAttempt> {
  if (attempts) return attempts;
  attempts = new Map();
  try {
    const raw = storage()?.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object') {
      for (const [k, v] of Object.entries(parsed)) if (isAttempt(v)) attempts.set(k, v);
    }
  } catch {
    // Corrupt or unreadable storage: start empty.
  }
  return attempts;
}

function persist(map: Map<string, PublishAttempt>) {
  try {
    const s = storage();
    if (!s) return;
    if (map.size === 0) s.removeItem(STORAGE_KEY);
    else s.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(map)));
  } catch {
    // Quota or privacy mode: the in-memory copy still covers in-app navigation.
  }
}

const keyOf = (workspaceId: string, id: string) => `${workspaceId}/${id}`;

export function getPublishAttempt(workspaceId: string, id: string): PublishAttempt | undefined {
  return load().get(keyOf(workspaceId, id));
}

export function setPublishAttempt(workspaceId: string, id: string, attempt: PublishAttempt) {
  const map = load();
  map.set(keyOf(workspaceId, id), attempt);
  persist(map);
}

export function clearPublishAttempt(workspaceId: string, id: string) {
  const map = load();
  if (map.delete(keyOf(workspaceId, id))) persist(map);
}

/** Forget everything (tests; the in-memory copy would otherwise outlive storage.clear()). */
export function resetPublishAttempts() {
  attempts = new Map();
  persist(attempts);
}
