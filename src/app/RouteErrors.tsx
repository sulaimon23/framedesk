import { Link, isRouteErrorResponse, useRouteError } from 'react-router';
import { Compass } from 'lucide-react';
import { EmptyState, ErrorState } from '@/components';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  return (
    <EmptyState
      icon={<Compass />}
      title="Page not found"
      description="The address may be mistyped, or the page may have moved."
      action={
        <Button asChild variant="outline" size="sm">
          <Link to="/">Go to your workspace</Link>
        </Button>
      }
    />
  );
}

/** Last-resort boundary for render errors; never a blank screen. */
export function RouteErrorBoundary() {
  const error = useRouteError();
  const description = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : 'An unexpected error occurred while rendering this page.';
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <ErrorState
        title="Something went wrong"
        description={description}
        onRetry={() => window.location.reload()}
      />
    </main>
  );
}
