import { ApolloClient, ApolloLink, InMemoryCache } from '@apollo/client';
import { createMockLink } from '@/mocks/mockLink';
import { createScenarios } from '@/mocks/scenarios';
import { browserStore } from '@/mocks/store';

declare module '@apollo/client' {
  /* eslint-disable @typescript-eslint/no-namespace */
  namespace ApolloClient {
    namespace DeclareDefaultOptions {
      interface WatchQuery {
        errorPolicy: 'all';
      }
      interface Query {
        errorPolicy: 'all';
      }
    }
  }
  /* eslint-enable @typescript-eslint/no-namespace */
}

export function createApolloClient({ link }: { link: ApolloLink }) {
  return new ApolloClient({
    link,
    cache: new InMemoryCache({
      typePolicies: {
        Content: { keyFields: ['id'] },
        WorkspacePermissions: { keyFields: ['workspaceId'] },
        Query: {
          fields: {
            workspaceContent: { keyArgs: ['workspaceId', 'filter', 'page', 'pageSize'] },
            content: { keyArgs: ['workspaceId', 'id'] },
            workspacePermissions: { keyArgs: ['workspaceId'] },
          },
        },
      },
    }),
    defaultOptions: {
      watchQuery: { errorPolicy: 'all', notifyOnNetworkStatusChange: true },
      query: { errorPolicy: 'all' },
    },
  });
}

export { browserStore };
export const browserScenarios = createScenarios();

export function createBrowserClient() {
  return createApolloClient({
    link: createMockLink({ store: browserStore, scenarios: browserScenarios }),
  });
}
