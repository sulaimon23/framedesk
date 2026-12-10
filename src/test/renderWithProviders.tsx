import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApolloLink } from '@apollo/client';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { createApolloClient } from '@/app/apollo';
import { AppProviders } from '@/app/providers';
import { routes } from '@/app/router';
import { createMockLink } from '@/mocks/mockLink';
import { createScenarios, type ScenarioFlags } from '@/mocks/scenarios';
import { createStore, type Store } from '@/mocks/store';

interface Options {
  route: string;
  store?: Store;
  /** Merged over `{ defaultLatencyMs: 0 }`. */
  scenarios?: Partial<ScenarioFlags>;
  /**
   * Runs between the operation recorder and the mock server, e.g. to fail or delay one
   * operation at the transport level without changing mock semantics.
   */
  link?: ApolloLink;
}

/**
 * Renders the real routes against the real mock link, with a fresh store, scenario
 * flags, Apollo cache and memory router per call. `operations` records every operation
 * name sent to the link, in order, so tests can assert refetches happened.
 */
export function renderWithProviders({
  route,
  store = createStore(),
  scenarios: flags,
  link: extraLink,
}: Options) {
  const scenarios = createScenarios({ defaultLatencyMs: 0, ...flags });
  const operations: string[] = [];
  const recorder = new ApolloLink((operation, forward) => {
    operations.push(operation.operationName ?? 'anonymous');
    return forward(operation);
  });
  const client = createApolloClient({
    link: ApolloLink.from([
      recorder,
      ...(extraLink ? [extraLink] : []),
      createMockLink({ store, scenarios }),
    ]),
  });
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  const user = userEvent.setup();

  const utils = render(
    <AppProviders client={client} scenarios={scenarios}>
      <RouterProvider router={router} />
    </AppProviders>,
  );

  return { ...utils, store, scenarios, user, router, client, operations };
}

type User = ReturnType<typeof userEvent.setup>;
type RoleLabel = 'Owner' | 'Editor' | 'Viewer';

/** Opens the account menu's "Switch role" submenu and returns its radio group. */
export async function openRoleMenu(user: User) {
  // findBy: right after a pick the page stays aria-hidden until the menu unmounts.
  await user.click(await screen.findByRole('button', { name: 'Account menu' }));
  await user.click(await screen.findByRole('menuitem', { name: /Switch role/ }));
  return screen.findByRole('group', { name: 'Role in this workspace' });
}

/**
 * Clicks a role in the open submenu. `skipHover`: jsdom has no layout, so the pointer
 * moving off "Switch role" fails Radix's submenu grace-area check (zero-size rects) and
 * closes the submenu before the click lands. Real browsers do not hit this; keyboard
 * selection is covered separately in AccountMenu.test.tsx.
 */
export async function pickRole(group: HTMLElement, role: RoleLabel) {
  await userEvent
    .setup({ skipHover: true })
    .click(within(group).getByRole('menuitemradio', { name: role }));
}

/** Account menu → Switch role → `role`, the way a user changes their role. */
export async function switchRole(user: User, role: RoleLabel) {
  await pickRole(await openRoleMenu(user), role);
}

/** Opens the workspace menu at the top of the sidebar and chooses `name`. */
export async function switchWorkspace(user: User, name: string) {
  await user.click(await screen.findByRole('button', { name: 'Switch workspace' }));
  await user.click(await screen.findByRole('menuitemradio', { name }));
}
