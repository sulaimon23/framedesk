import { createBrowserRouter, type RouteObject } from 'react-router';
import { ContentDetailRoute } from '@/features/content/ContentDetailPage';
import { ContentListRoute } from '@/features/content/ContentListPage';
import { WorkspaceRoute } from '@/features/workspaces/WorkspaceRoute';
import { RedirectToFirstWorkspace, RootLayout } from './RootLayout';
import { NotFoundPage, RouteErrorBoundary } from './RouteErrors';

/** Shared by the browser router and the memory router used in tests. */
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <RootLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <RedirectToFirstWorkspace /> },
      {
        path: 'w/:workspaceId',
        element: <WorkspaceRoute />,
        children: [
          { index: true, element: <ContentListRoute /> },
          { path: 'content/:contentId', element: <ContentDetailRoute /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export function createAppRouter() {
  return createBrowserRouter(routes);
}
