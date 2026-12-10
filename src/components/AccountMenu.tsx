import { useId } from 'react';
import { ChevronsUpDown, FlaskConical, Loader2, LogOut, UserCog } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export type Role = 'OWNER' | 'EDITOR' | 'VIEWER';
const ROLES: Role[] = ['OWNER', 'EDITOR', 'VIEWER'];
const LABELS: Record<Role, string> = { OWNER: 'Owner', EDITOR: 'Editor', VIEWER: 'Viewer' };
const isRole = (value: string): value is Role => (ROLES as string[]).includes(value);

export interface AccountUser {
  name: string;
  email: string;
  initials: string;
}

interface AccountMenuProps {
  user: AccountUser;
  /** Role in the active workspace; `null` while loading or outside a workspace. */
  role: Role | null;
  onRoleChange: (role: Role) => void;
  /** A role change is being saved: the role items are disabled and a spinner shows. */
  pending?: boolean;
  onSignOut?: () => void;
  /** Present only when developer tools are enabled: adds a "Developer tools" item. */
  devTools?: { onOpen: () => void };
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const DEVTOOLS_SHORTCUT = isMac ? '⇧⌘D' : 'Ctrl+Shift+D';

/**
 * Sidebar footer row (avatar, name, email, chevrons) + account menu (Radix DropdownMenu: arrow keys, typeahead, Esc, focus
 * return to the trigger). The role is per workspace, so "Switch role" is only enabled
 * once the active workspace's role is known.
 */
export function AccountMenu({
  user,
  role,
  onRoleChange,
  pending,
  onSignOut,
  devTools,
}: AccountMenuProps) {
  const roleLabelId = useId();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account menu"
        aria-busy={pending || undefined}
        className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-left outline-none hover:bg-sidebar-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[state=open]:bg-sidebar-accent md:min-h-10"
      >
        <span
          aria-hidden
          className="relative grid size-8 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
        >
          {user.initials}
          {pending && (
            <Loader2
              aria-hidden
              className="absolute -right-0.5 -bottom-0.5 size-3.5 animate-spin rounded-full bg-background text-foreground"
            />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm leading-tight font-medium">{user.name}</span>
          <span className="block truncate text-xs leading-tight text-muted-foreground">
            {user.email}
          </span>
        </span>
        <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        align="start"
        sideOffset={8}
        className="w-[--radix-dropdown-menu-trigger-width] min-w-56"
      >
        <DropdownMenuLabel className="font-normal">
          <div className="truncate text-sm font-medium">{user.name}</div>
          <div className="truncate text-xs text-muted-foreground">{user.email}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger disabled={!role} className="min-h-11 md:min-h-8">
            <UserCog aria-hidden />
            <span>Switch role</span>
            <span className="ml-auto text-xs text-muted-foreground">
              {role ? LABELS[role] : 'Loading…'}
            </span>
            {pending && <Loader2 aria-label="Switching role" className="size-3 animate-spin" />}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-48">
            <DropdownMenuLabel
              id={roleLabelId}
              className="text-xs font-medium text-muted-foreground"
            >
              Role in this workspace
            </DropdownMenuLabel>
            <DropdownMenuRadioGroup
              aria-labelledby={roleLabelId}
              aria-busy={pending || undefined}
              value={role ?? ''}
              onValueChange={(value) => {
                if (!pending && isRole(value) && value !== role) onRoleChange(value);
              }}
            >
              {ROLES.map((r) => (
                <DropdownMenuRadioItem
                  key={r}
                  value={r}
                  disabled={pending}
                  className="min-h-11 md:min-h-8"
                >
                  {LABELS[r]}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        {devTools && (
          <DropdownMenuItem onSelect={() => devTools.onOpen()} className="min-h-11 md:min-h-8">
            <FlaskConical aria-hidden />
            Developer tools
            <DropdownMenuShortcut>{DEVTOOLS_SHORTCUT}</DropdownMenuShortcut>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => onSignOut?.()} className="min-h-11 md:min-h-8">
          <LogOut aria-hidden />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
