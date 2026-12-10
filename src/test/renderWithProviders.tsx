import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApolloLink } from '@apollo/client';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { createApolloClient } from '@/app/apollo';
import { AppProviders } from '@/app/providers';
import { routes } from '@/app/router';
import { createMockLink } from '@/mocks/mockLink';
import { createScenarios, type ScenarioFlags } from '@/mocks/scenarios';
import { createStore, type Store } from '@/mocks/store';

interface Options {
  route: string;
  store?: Store;
  /** Merged over `{ defaultLatencyMs: 0 }`. */
  scenarios?: Partial<ScenarioFlags>;
  /**
   * Runs between the operation recorder and the mock server, e.g. to fail or delay one
   * operation at the transport level without changing mock semantics.
   */
  link?: ApolloLink;
}

/**
 * Renders the real routes against the real mock link, with a fresh store, scenario
 * flags, Apollo cache and memory router per call. `operations` records every operation
 * name sent to the link, in order, so tests can assert refetches happened.
 */
export function renderWithProviders({
  route,
  store = createStore(),
  scenarios: flags,
  link: extraLink,
}: Options) {
  const scenarios = createScenarios({ defaultLatencyMs: 0, ...flags });
  const operations: string[] = [];
  const recorder = new ApolloLink((operation, forward) => {
    operations.push(operation.operationName ?? 'anonymous');
    return forward(operation);
  });
  const client = createApolloClient({
    link: ApolloLink.from([
      recorder,
      ...(extraLink ? [extraLink] : []),
      createMockLink({ store, scenarios }),
    ]),
  });
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  const user = userEvent.setup();

  const utils = render(
    <AppProviders client={client} scenarios={scenarios}>
      <RouterProvider router={router} />
    </AppProviders>,
  );

  return { ...utils, store, scenarios, user, router, client, operations };
}
