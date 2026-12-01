import { useEffect, useReducer, type ReactNode } from 'react';
import {
  loadInitialState,
  siivoOpsReducer,
  STORAGE_KEY,
  type SiivoOpsSnapshot,
} from './siivoOpsReducer';
import { SiivoOpsContext } from './useSiivoOps';

export function SiivoOpsProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(siivoOpsReducer, undefined, loadInitialState);

  useEffect(() => {
    try {
      const toPersist: SiivoOpsSnapshot = {
        cleaners: state.cleaners,
        shifts: state.shifts,
        logs: state.logs,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toPersist));
    } catch {
      // Ignore storage quota errors in restricted browser modes
    }
  }, [state.cleaners, state.shifts, state.logs]);

  return (
    <SiivoOpsContext.Provider value={{ state, dispatch }}>
      {children}
    </SiivoOpsContext.Provider>
  );
}
