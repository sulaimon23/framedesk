import { RouterProvider } from 'react-router/dom';
import { browserScenarios, createBrowserClient } from '@/app/apollo';
import { AppProviders } from '@/app/providers';
import { createAppRouter } from '@/app/router';

const client = createBrowserClient();
const router = createAppRouter();

export default function App() {
  return (
    <AppProviders client={client} scenarios={browserScenarios}>
      <RouterProvider router={router} />
    </AppProviders>
  );
}
