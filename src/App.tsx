import { useState } from 'react';
import { Info, X } from 'lucide-react';
import { AddShiftModal } from './components/AddShiftModal';
import { ExceptionsSidebar } from './components/ExceptionsSidebar';
import { HeaderBar } from './components/HeaderBar';
import { KpiBar } from './components/KpiBar';
import { ShiftDetailModal } from './components/ShiftDetailModal';
import { SubstituteModal } from './components/SubstituteModal';
import { TimelineBoard } from './components/TimelineBoard';
import { SiivoOpsProvider } from './context/SiivoOpsContext';
import { useSiivoOps } from './context/useSiivoOps';
import { computeDailyKPIs } from './engine/schedulingEngine';
import type { AreaFilter, Cleaner, StatusFilter } from './types/domain';

function SiivoOpsWorkspace() {
  const { state, dispatch } = useSiivoOps();

  const [areaFilter, setAreaFilter] = useState<AreaFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [detailShiftId, setDetailShiftId] = useState<string | null>(null);
  const [substituteShiftId, setSubstituteShiftId] = useState<string | null>(
    null
  );
  const [isAddShiftOpen, setIsAddShiftOpen] = useState(false);
  const [showGuideBanner, setShowGuideBanner] = useState(true);

  const kpis = computeDailyKPIs(state.cleaners, state.shifts);
  const detailShift =
    state.shifts.find((s) => s.id === detailShiftId) ?? null;
  const substituteShift =
    state.shifts.find((s) => s.id === substituteShiftId) ?? null;

  const handleToggleSick = (cleaner: Cleaner) => {
    if (cleaner.status === 'active') {
      dispatch({ type: 'REPORT_SICK', cleanerId: cleaner.id });
    } else {
      dispatch({ type: 'RECOVER_CLEANER', cleanerId: cleaner.id });
    }
  };

  const handleTriggerDemo0715 = () => {
    setAreaFilter('all');
    setStatusFilter('all');
    setDetailShiftId(null);
    setSubstituteShiftId(null);
    dispatch({ type: 'TRIGGER_DEMO_0715' });
  };

  const handleResetDemo = () => {
    setAreaFilter('all');
    setStatusFilter('all');
    setDetailShiftId(null);
    setSubstituteShiftId(null);
    dispatch({ type: 'RESET_DEMO' });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <HeaderBar
        canUndo={state.previousSnapshot !== null}
        onTriggerDemo0715={handleTriggerDemo0715}
        onOpenAddShift={() => setIsAddShiftOpen(true)}
        onUndo={() => dispatch({ type: 'UNDO_LAST' })}
        onReset={handleResetDemo}
      />

      <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
        {showGuideBanner && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-3 text-xs text-teal-950 sm:text-sm">
            <div className="flex items-start gap-2.5">
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                aria-hidden="true"
              />
              <p>
                {kpis.openExceptionsCount > 0 ? (
                  <>
                    <strong>Poikkeustilanne käynnissä:</strong> Klikkaa{' '}
                    <strong>Etsi sijainen</strong> oikean reunan{' '}
                    <em>Avoimet poikkeukset</em> -paneelista vertaillaksesi
                    läpinäkyviä sijaissuosituksia, ylityövaroitusta ja
                    eskalointipolkua.
                  </>
                ) : (
                  <>
                    <strong>Työnjohtajan pikakokeilu:</strong> Paina yläpalkista{' '}
                    <strong>Kokeile demotilannetta: Klo 07:15 sairastuminen</strong>{' '}
                    tai ilmoita minkä tahansa työntekijän riviltä poissaolo
                    testataksesi sijaissuosituksia.
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowGuideBanner(false)}
              aria-label="Sulje ohjepalkki"
              className="rounded p-1 text-teal-800 hover:bg-teal-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <KpiBar kpis={kpis} />

        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
          <div className="xl:col-span-8">
            <TimelineBoard
              cleaners={state.cleaners}
              shifts={state.shifts}
              areaFilter={areaFilter}
              statusFilter={statusFilter}
              onAreaFilterChange={setAreaFilter}
              onStatusFilterChange={setStatusFilter}
              onSelectShift={(shiftId) => setDetailShiftId(shiftId)}
              onOpenSubstituteFinder={(shiftId) =>
                setSubstituteShiftId(shiftId)
              }
              onAdvanceShiftStatus={(shiftId, nextStatus) =>
                dispatch({ type: 'ADVANCE_SHIFT_STATUS', shiftId, nextStatus })
              }
              onToggleSick={handleToggleSick}
            />
          </div>

          <div className="xl:col-span-4">
            <ExceptionsSidebar
              shifts={state.shifts}
              cleaners={state.cleaners}
              logs={state.logs}
              onFindSubstitute={(shiftId) => setSubstituteShiftId(shiftId)}
              onSelectShift={(shiftId) => setDetailShiftId(shiftId)}
            />
          </div>
        </div>
      </main>

      {detailShift && (
        <ShiftDetailModal
          shift={detailShift}
          cleaners={state.cleaners}
          onAdvanceStatus={(shiftId, nextStatus) =>
            dispatch({ type: 'ADVANCE_SHIFT_STATUS', shiftId, nextStatus })
          }
          onFlagNeedsCover={(shiftId) =>
            dispatch({ type: 'FLAG_SHIFT_NEEDS_COVER', shiftId })
          }
          onOpenSubstituteFinder={(shiftId) => {
            setDetailShiftId(null);
            setSubstituteShiftId(shiftId);
          }}
          onClose={() => setDetailShiftId(null)}
        />
      )}

      {substituteShift && (
        <SubstituteModal
          shift={substituteShift}
          cleaners={state.cleaners}
          allShifts={state.shifts}
          onAssign={(params) => {
            dispatch({ type: 'ASSIGN_SUBSTITUTE', ...params });
            setSubstituteShiftId(null);
          }}
          onEscalate={(params) => {
            dispatch({ type: 'ESCALATE_SHIFT', ...params });
            setSubstituteShiftId(null);
          }}
          onClose={() => setSubstituteShiftId(null)}
        />
      )}

      {isAddShiftOpen && (
        <AddShiftModal
          cleaners={state.cleaners}
          allShifts={state.shifts}
          onAddShift={(input) => dispatch({ type: 'ADD_QUICK_SHIFT', input })}
          onClose={() => setIsAddShiftOpen(false)}
        />
      )}
    </div>
  );
}

export function App() {
  return (
    <SiivoOpsProvider>
      <SiivoOpsWorkspace />
    </SiivoOpsProvider>
  );
}

export default App;
