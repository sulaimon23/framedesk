import type { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router';
import { BarChart3, FileVideo, Settings } from 'lucide-react';
import { WorkspaceSwitcher } from '@/components';
import type { WorkspaceSummary } from '@/features/workspaces/WorkspaceContext';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

const itemClass =
  'flex min-h-11 items-center gap-2 rounded-md px-2 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 md:min-h-9 [&_svg]:size-4 [&_svg]:shrink-0';

function ComingSoon({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <li>
      {/* Focusable but inert, so keyboard and screen reader users still find it. */}
      <button
        type="button"
        aria-disabled="true"
        className={cn(itemClass, 'w-full cursor-not-allowed text-muted-foreground')}
      >
        {icon}
        {label}
        <span className="ml-auto text-[11px]">Coming soon</span>
      </button>
    </li>
  );
}

interface SidebarProps {
  workspaces: WorkspaceSummary[];
  activeId: string | undefined;
  loading: boolean;
  /** Footer slot, pinned to the bottom (the account menu). */
  footer?: ReactNode;
}

/** Brand, workspace menu, sections, and the account footer. */
export function Sidebar({ workspaces, activeId, loading, footer }: SidebarProps) {
  const navigate = useNavigate();
  const active = workspaces.find((w) => w.id === activeId);

  return (
    <div className="flex h-full flex-col gap-4 py-4">
      <div className="px-4 text-sm font-semibold tracking-tight">FrameDesk</div>
      <WorkspaceSwitcher
        workspaces={workspaces}
        activeId={active?.id ?? ''}
        loading={loading}
        // A new workspace starts from a clean URL: filters/pages belong to the old one.
        onChange={(id) => navigate(`/w/${id}`)}
      />
      {active && (
        <nav aria-label="Sections" className="px-2">
          <ul className="space-y-0.5">
            <li>
              <NavLink
                to={`/w/${active.id}`}
                className={({ isActive }) =>
                  cn(
                    itemClass,
                    isActive
                      ? 'bg-sidebar-accent font-medium text-sidebar-accent-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )
                }
              >
                <FileVideo aria-hidden />
                Content
              </NavLink>
            </li>
            <ComingSoon icon={<BarChart3 aria-hidden />} label="Analytics" />
            <ComingSoon icon={<Settings aria-hidden />} label="Settings" />
          </ul>
        </nav>
      )}
      {footer && (
        <div className="mt-auto space-y-2 px-2">
          <Separator />
          {footer}
        </div>
      )}
    </div>
  );
}
