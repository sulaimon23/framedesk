export interface ScenarioFlags {
  latencyMs: Record<string, number>;
  defaultLatencyMs: number;
  rejectNextPublish: boolean;
  timeoutAfterCommit: boolean;
  partialThumbnail: boolean;
  failWorkspaceContent: boolean;
}

export interface Scenarios {
  get(): ScenarioFlags;
  set(patch: Partial<ScenarioFlags>): void;
  subscribe(fn: () => void): () => void;
  reset(): void;
}

function defaults(): ScenarioFlags {
  return {
    latencyMs: {},
    defaultLatencyMs: 250,
    rejectNextPublish: false,
    timeoutAfterCommit: false,
    partialThumbnail: false,
    failWorkspaceContent: false,
  };
}

export function createScenarios(initial: Partial<ScenarioFlags> = {}): Scenarios {
  const make = (): ScenarioFlags => ({ ...defaults(), ...initial });
  let flags = make();
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((fn) => fn());
  return {
    // A new object is created on every change so it works with useSyncExternalStore.
    get: () => flags,
    set(patch) {
      flags = { ...flags, ...patch };
      emit();
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    reset() {
      flags = make();
      emit();
    },
  };
}
