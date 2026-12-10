import { createContext, useContext } from 'react';

export interface DevToolsState {
  /** False when developer tools are not available in this build. */
  enabled: boolean;
  open: boolean;
  setOpen: (open: boolean) => void;
}

const DISABLED: DevToolsState = { enabled: false, open: false, setOpen: () => undefined };

/** Panel-free on purpose: product code may import this without pulling in the panel. */
export const DevToolsContext = createContext<DevToolsState>(DISABLED);

export const useDevTools = () => useContext(DevToolsContext);
