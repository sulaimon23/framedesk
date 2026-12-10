import type { ReactNode } from 'react';
import type { ApolloClient } from '@apollo/client';
import { ApolloProvider } from '@apollo/client/react';
import type { Scenarios } from '@/mocks/scenarios';
import { ScenariosContext } from './scenarios';

interface AppProvidersProps {
  client: ApolloClient;
  scenarios: Scenarios;
  children: ReactNode;
}

/**
 * Data-layer providers. The browser passes `createBrowserClient()` + `browserScenarios`;
 * tests pass a fresh client/store/scenarios per test. `AppShell` (tooltips, toaster)
 * is rendered by the root route so the sidebar can use router hooks.
 */
export function AppProviders({ client, scenarios, children }: AppProvidersProps) {
  return (
    <ApolloProvider client={client}>
      <ScenariosContext.Provider value={scenarios}>{children}</ScenariosContext.Provider>
    </ApolloProvider>
  );
}
