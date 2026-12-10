import type { ComponentProps } from 'react';
import { useNavigate } from 'react-router';
import { TopBar } from '@/components';

/** `TopBar` stretched to the edges of `<main>` (which is padded), with router-aware breadcrumbs. */
export function PageHeader(props: Omit<ComponentProps<typeof TopBar>, 'onNavigate'>) {
  const navigate = useNavigate();
  return (
    <div className="-mx-4 -mt-4 mb-4 md:-mx-6 md:-mt-6 md:mb-6">
      <TopBar {...props} onNavigate={(href) => navigate(href)} />
    </div>
  );
}
