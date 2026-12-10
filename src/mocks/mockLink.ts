import { ApolloLink } from '@apollo/client';
import { Observable } from '@apollo/client/utilities';
import { execute, getOperationAST } from 'graphql';
import type { MockContext } from './resolvers';
import { schema } from './schema';

export class MockNetworkTimeoutError extends Error {
  constructor(message = 'Network timeout') {
    super(message);
    this.name = 'MockNetworkTimeoutError';
  }
}

const PUBLISH_FIELDS = new Set(['publishContent', 'unpublishContent']);

function rootFields(operation: ApolloLink.Operation): string[] {
  const def = getOperationAST(operation.query, operation.operationName ?? undefined);
  if (!def) return [];
  return def.selectionSet.selections.flatMap((s) => (s.kind === 'Field' ? [s.name.value] : []));
}

export function createMockLink(ctx: MockContext): ApolloLink {
  return new ApolloLink((operation) => {
    return new Observable((observer) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let cancelled = false;

      const fields = rootFields(operation);
      const flags = ctx.scenarios.get();
      const workspaceId = (operation.variables as { workspaceId?: string }).workspaceId;
      let delay = flags.defaultLatencyMs;
      if (fields.includes('workspaceContent') && workspaceId !== undefined) {
        delay += flags.latencyMs[workspaceId] ?? 0;
      }

      timer = setTimeout(() => {
        timer = undefined;
        if (cancelled) return;
        void Promise.resolve(
          execute({
            schema,
            document: operation.query,
            variableValues: operation.variables,
            operationName: operation.operationName ?? undefined,
            contextValue: ctx,
          }),
        ).then(
          (result) => {
            if (cancelled) return;
            // "Timeout after commit" only makes sense if something was committed: an
            // errored mutation is returned as-is and the flag stays armed for the next one.
            if (
              !result.errors &&
              fields.some((f) => PUBLISH_FIELDS.has(f)) &&
              ctx.scenarios.get().timeoutAfterCommit
            ) {
              ctx.scenarios.set({ timeoutAfterCommit: false });
              observer.error(new MockNetworkTimeoutError());
              return;
            }
            observer.next(JSON.parse(JSON.stringify(result)));
            observer.complete();
          },
          (err: unknown) => {
            if (!cancelled) observer.error(err);
          },
        );
      }, delay);

      return () => {
        cancelled = true;
        if (timer !== undefined) clearTimeout(timer);
      };
    });
  });
}
