import { lazy, Suspense } from 'react';
import { Button } from '@/components/ui/button';

const ComponentsPreview = lazy(() => import('@/components/__preview__/ComponentsPreview'));

export default function App() {
  if (window.location.hash === '#preview') {
    return (
      <Suspense fallback={null}>
        <ComponentsPreview />
      </Suspense>
    );
  }
  return (
    <main className="p-8">
      <Button>FrameDesk</Button>
    </main>
  );
}
