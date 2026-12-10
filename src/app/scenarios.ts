import { createContext, useContext } from 'react';
import type { Scenarios } from '@/mocks/scenarios';

/** The scenario flags driving the mock link. Injected so tests can use their own instance. */
export const ScenariosContext = createContext<Scenarios | null>(null);

export function useScenarios(): Scenarios {
  const value = useContext(ScenariosContext);
  if (!value) throw new Error('useScenarios must be used inside AppProviders');
  return value;
}
