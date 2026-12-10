import { useId } from 'react';
import { Loader2, LogOut, UserCog } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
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
}

/**
 * Avatar button + account menu (Radix DropdownMenu: arrow keys, typeahead, Esc, focus
 * return to the trigger). The role is per workspace, so "Switch role" is only enabled
 * once the active workspace's role is known.
 */
export function AccountMenu({ user, role, onRoleChange, pending, onSignOut }: AccountMenuProps) {
  const roleLabelId = useId();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account menu"
        aria-busy={pending || undefined}
        className="relative grid size-11 place-items-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 md:size-9"
      >
        <span
          aria-hidden
          className="grid size-8 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
        >
          {user.initials}
        </span>
        {pending && (
          <Loader2
            aria-hidden
            className="absolute -right-0.5 -bottom-0.5 size-3.5 animate-spin rounded-full bg-background"
          />
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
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
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => onSignOut?.()} className="min-h-11 md:min-h-8">
          <LogOut aria-hidden />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
