import {
  CalendarCheck2,
  Plus,
  RotateCcw,
  ShieldCheck,
  Undo2,
  Zap,
} from 'lucide-react';

interface HeaderBarProps {
  canUndo: boolean;
  onTriggerDemo0715: () => void;
  onOpenAddShift: () => void;
  onUndo: () => void;
  onReset: () => void;
}

export function HeaderBar({
  canUndo,
  onTriggerDemo0715,
  onOpenAddShift,
  onUndo,
  onReset,
}: HeaderBarProps) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        {/* Brand + Demo badge */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
              <CalendarCheck2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-slate-900">
                  SiivoOps
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                  <ShieldCheck
                    className="h-3.5 w-3.5 text-teal-700"
                    aria-hidden="true"
                  />
                  <span>Demoympäristö – kuvitteelliset tiedot</span>
                </span>
              </div>
              <p className="text-xs text-slate-600 sm:text-sm">
                Aamuvuoron työnjohto (klo 07:00) • Vuorojen &amp; poikkeusten hallinta
              </p>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onTriggerDemo0715}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950 transition hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:text-sm"
          >
            <Zap className="h-4 w-4 text-amber-700" aria-hidden="true" />
            <span>Kokeile demotilannetta: Klo 07:15 sairastuminen</span>
          </button>

          <button
            type="button"
            onClick={onOpenAddShift}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:text-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Lisää pikavuoro</span>
          </button>

          {canUndo && (
            <button
              type="button"
              onClick={onUndo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:text-sm"
            >
              <Undo2 className="h-4 w-4" aria-hidden="true" />
              <span>Kumoa</span>
            </button>
          )}

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:text-sm"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Palauta demotiedot</span>
          </button>
        </div>
      </div>
    </header>
  );
}
