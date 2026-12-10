import type { MouseEvent, ReactNode, Ref } from 'react';
import { ChevronRight } from 'lucide-react';

export interface Breadcrumb {
  label: string;
  href?: string;
}

interface TopBarProps {
  title: string;
  breadcrumbs?: Breadcrumb[];
  actions?: ReactNode;
  /**
   * Client-side navigation for breadcrumb links. Without it, breadcrumbs are plain anchors
   * (full page load); a router-based app passes its `navigate` here.
   */
  onNavigate?: (href: string) => void;
  /** The `<h1>` is programmatically focusable (tabIndex -1) for route-change focus. */
  headingRef?: Ref<HTMLHeadingElement>;
}

export function TopBar({ title, breadcrumbs, actions, onNavigate, headingRef }: TopBarProps) {
  function onLinkClick(e: MouseEvent<HTMLAnchorElement>, href: string) {
    if (!onNavigate || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onNavigate(href);
  }

  return (
    <div className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b px-4 py-3 md:px-6">
      <div className="min-w-0">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-0.5">
            <ol className="flex items-center gap-1 text-xs text-muted-foreground">
              {breadcrumbs.map((b, i) => (
                <li key={`${b.label}-${i}`} className="flex items-center gap-1">
                  {i > 0 && <ChevronRight aria-hidden className="size-3" />}
                  {b.href ? (
                    <a
                      href={b.href}
                      onClick={(e) => onLinkClick(e, b.href as string)}
                      className="rounded-sm hover:text-foreground"
                    >
                      {b.label}
                    </a>
                  ) : (
                    <span aria-current={i === breadcrumbs.length - 1 ? 'page' : undefined}>
                      {b.label}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="truncate text-lg font-semibold tracking-tight outline-none"
        >
          {title}
        </h1>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
