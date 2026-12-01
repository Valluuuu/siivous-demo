import { createContext, useContext } from 'react';
import type { SiivoOpsAction, SiivoOpsState } from './siivoOpsReducer';

export interface SiivoOpsContextValue {
  state: SiivoOpsState;
  dispatch: React.Dispatch<SiivoOpsAction>;
}

export const SiivoOpsContext = createContext<SiivoOpsContextValue | null>(null);

export function useSiivoOps(): SiivoOpsContextValue {
  const ctx = useContext(SiivoOpsContext);
  if (!ctx) {
    throw new Error('useSiivoOps must be used inside SiivoOpsProvider');
  }
  return ctx;
}
