import { ApolloLink } from '@apollo/client';
import { Observable } from '@apollo/client/utilities';

/**
 * Transport-level fault injection for tests: fail or delay the next operation with a
 * given name, without touching the mock server's semantics. Each fault is one-shot.
 */
export function createFaultLink() {
  const failures = new Map<string, () => unknown>();
  const delays = new Map<string, number>();

  const link = new ApolloLink((operation, forward) => {
    const name = operation.operationName ?? '';
    const makeError = failures.get(name);
    if (makeError) {
      failures.delete(name);
      return new Observable((observer) => observer.error(makeError()));
    }
    const ms = delays.get(name);
    if (ms !== undefined) {
      delays.delete(name);
      return new Observable((observer) => {
        let sub: { unsubscribe(): void } | undefined;
        const timer = setTimeout(() => {
          sub = forward(operation).subscribe(observer);
        }, ms);
        return () => {
          clearTimeout(timer);
          sub?.unsubscribe();
        };
      });
    }
    return forward(operation);
  });

  return {
    link,
    failNext(operationName: string, makeError: () => unknown) {
      failures.set(operationName, makeError);
    },
    delayNext(operationName: string, ms: number) {
      delays.set(operationName, ms);
    },
  };
}
