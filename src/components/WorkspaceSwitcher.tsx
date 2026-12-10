import { ChevronsUpDown } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export interface Workspace {
  id: string;
  name: string;
  slug: string;
}

interface WorkspaceSwitcherProps {
  workspaces: Workspace[];
  activeId: string;
  onChange: (id: string) => void;
  loading?: boolean;
}

const initialsOf = (name: string) => name.trim().charAt(0).toUpperCase();

function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' }) {
  return (
    <span
      aria-hidden
      className={
        (size === 'md' ? 'size-8 text-xs ' : 'size-5 text-[10px] ') +
        'flex shrink-0 items-center justify-center rounded-md bg-primary font-semibold text-primary-foreground'
      }
    >
      {initialsOf(name)}
    </span>
  );
}

/** Workspace picker: a full-width trigger showing the active workspace, opening a menu. */
export function WorkspaceSwitcher({
  workspaces,
  activeId,
  onChange,
  loading,
}: WorkspaceSwitcherProps) {
  if (loading && workspaces.length === 0) {
    return (
      <div className="px-2">
        <div
          aria-busy="true"
          aria-label="Loading workspaces"
          className="h-12 shimmer rounded-md md:h-11"
        />
      </div>
    );
  }

  const active = workspaces.find((w) => w.id === activeId);

  return (
    <div className="px-2">
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Switch workspace"
          aria-busy={loading || undefined}
          className="flex min-h-12 w-full items-center gap-2 rounded-md px-2 text-left outline-none hover:bg-sidebar-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[state=open]:bg-sidebar-accent md:min-h-11"
        >
          <Avatar name={active?.name ?? '?'} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm leading-tight font-medium">
              {active?.name ?? 'Select workspace'}
            </span>
            <span className="block truncate text-xs leading-tight text-muted-foreground">
              Workspace
            </span>
          </span>
          <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          sideOffset={4}
          className="min-w-[--radix-dropdown-menu-trigger-width]"
        >
          <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
            Workspaces
          </DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={activeId}
            onValueChange={(id) => {
              if (id !== activeId) onChange(id);
            }}
          >
            {workspaces.map((w) => (
              <DropdownMenuRadioItem key={w.id} value={w.id} className="min-h-11 md:min-h-8">
                <Avatar name={w.name} size="sm" />
                <span className="truncate">{w.name}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
