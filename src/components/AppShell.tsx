import { useState, type ReactNode } from 'react';
import { Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';

interface AppShellProps {
  /** Rendered twice: in the desktop aside and, below `md`, inside the navigation sheet. */
  sidebar: ReactNode;
  /**
   * Changes when the user navigates (e.g. the pathname). The mobile navigation sheet
   * closes when it changes, and stays open for clicks inside it that do not navigate.
   */
  navigationKey?: string;
  /** Right side of the app header (account menu), on every breakpoint. */
  account?: ReactNode;
  topBar?: ReactNode;
  children: ReactNode;
}

export function AppShell({ sidebar, navigationKey, account, topBar, children }: AppShellProps) {
  const [open, setOpen] = useState(false);
  const [lastKey, setLastKey] = useState(navigationKey);
  if (navigationKey !== lastKey) {
    setLastKey(navigationKey);
    setOpen(false);
  }
  return (
    <TooltipProvider delayDuration={300}>
      <a
        href="#main-content"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <div className="flex min-h-svh bg-background">
        <aside
          aria-label="Sidebar"
          className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col border-r bg-sidebar text-sidebar-foreground md:flex"
        >
          {sidebar}
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur md:h-12 md:px-6">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Open navigation"
                  className="size-11 md:hidden"
                >
                  <Menu />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-64 gap-0 bg-sidebar p-0">
                <SheetTitle className="sr-only">Navigation</SheetTitle>
                <SheetDescription className="sr-only">Workspace navigation</SheetDescription>
                <div className="flex h-full flex-col">{sidebar}</div>
              </SheetContent>
            </Sheet>
            <span className="text-sm font-semibold md:hidden">FrameDesk</span>
            {account && <div className="ml-auto flex items-center">{account}</div>}
          </header>
          {topBar}
          <main id="main-content" tabIndex={-1} className="flex-1 p-4 outline-none md:p-6">
            {children}
          </main>
        </div>
      </div>
      <Toaster richColors position="bottom-right" />
    </TooltipProvider>
  );
}
