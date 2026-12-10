import { useEffect, useEffectEvent, useRef, type ComponentProps } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { TopBar } from '@/components';

/**
 * `TopBar` stretched to the edges of `<main>` (which is padded), with router-aware
 * breadcrumbs.
 *
 * Focus management: after an in-app navigation, focus moves to the page's `<h1>`, so
 * keyboard and screen reader users start at the new page instead of wherever the old
 * page left focus (often a control that no longer exists). Not on the initial load
 * (the browser handles that), and not on search-param changes such as filters (the
 * pathname is unchanged, so focus stays on the filter the user is using).
 */
export function PageHeader(props: Omit<ComponentProps<typeof TopBar>, 'onNavigate'>) {
  const navigate = useNavigate();
  const location = useLocation();
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The initial history entry has key 'default' until the first navigation.
  const isInitialLoad = useEffectEvent(() => location.key === 'default');
  useEffect(() => {
    if (isInitialLoad()) return;
    headingRef.current?.focus({ preventScroll: true });
  }, [location.pathname]);

  return (
    <div className="-mx-4 -mt-4 mb-4 md:-mx-6 md:-mt-6 md:mb-6">
      <TopBar {...props} headingRef={headingRef} onNavigate={(href) => navigate(href)} />
    </div>
  );
}
