import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  History,
  Hourglass,
  PlusCircle,
  Search,
  ShieldAlert,
  UserCheck,
  UserX,
} from 'lucide-react';
import { formatHour, formatHoursFi } from '../engine/schedulingEngine';
import type {
  AuditLogCategory,
  AuditLogEntry,
  Cleaner,
  Shift,
} from '../types/domain';
import {
  AreaBadge,
  PriorityBadge,
  RequirementChipList,
  ShiftStatusBadge,
} from './StatusBadges';

interface ExceptionsSidebarProps {
  shifts: Shift[];
  cleaners: Cleaner[];
  logs: AuditLogEntry[];
  onFindSubstitute: (shiftId: string) => void;
  onSelectShift: (shiftId: string) => void;
}

function getLogIcon(category: AuditLogCategory) {
  switch (category) {
    case 'absence':
      return <UserX className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />;
    case 'substitute':
      return <UserCheck className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />;
    case 'overtime':
      return <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />;
    case 'escalation':
      return <Hourglass className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />;
    case 'quick_shift':
      return <PlusCircle className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />;
    case 'shift_update':
      return <CheckCircle2 className="h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />;
    case 'system':
    default:
      return <Clock className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />;
  }
}

export function ExceptionsSidebar({
  shifts,
  cleaners,
  logs,
  onFindSubstitute,
  onSelectShift,
}: ExceptionsSidebarProps) {
  const cleanerMap = new Map(cleaners.map((c) => [c.id, c.name]));

  const criticalShifts = shifts
    .filter((s) => s.status === 'needs_cover')
    .sort((a, b) => a.startHour - b.startHour);

  const escalatedShifts = shifts
    .filter((s) => s.status === 'waiting_customer')
    .sort((a, b) => a.startHour - b.startHour);

  return (
    <aside className="space-y-6" aria-label="Poikkeukset ja tapahtumaloki">
      {/* Avoimet poikkeukset */}
      <section
        className={`rounded-xl border p-4 shadow-sm sm:p-5 ${
          criticalShifts.length > 0
            ? 'border-rose-300 bg-rose-50/70'
            : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {criticalShifts.length > 0 ? (
              <AlertTriangle
                className="h-5 w-5 text-rose-700"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2
                className="h-5 w-5 text-emerald-700"
                aria-hidden="true"
              />
            )}
            <h2 className="text-base font-bold text-slate-900">
              Avoimet poikkeukset
            </h2>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
              criticalShifts.length > 0
                ? 'bg-rose-700 text-white'
                : 'bg-emerald-100 text-emerald-900'
            }`}
          >
            {criticalShifts.length} kriittistä
          </span>
        </div>

        {criticalShifts.length === 0 && escalatedShifts.length === 0 ? (
          <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50/60 p-4 text-sm text-emerald-950">
            <p className="font-semibold">Kaikki päivän vuorot miehitetty.</p>
            <p className="mt-1 text-xs text-emerald-800">
              Kun ilmoitat työntekijälle poissaolon tai kokeilet klo 07:15
              demotilannetta, siirtyvät vuorot nousevat tähän toimintolistalle.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {criticalShifts.map((shift) => {
              const originalName =
                (shift.originalCleanerId &&
                  cleanerMap.get(shift.originalCleanerId)) ||
                (shift.cleanerId && cleanerMap.get(shift.cleanerId)) ||
                'Ei osoitettu';
              const duration = shift.endHour - shift.startHour;

              return (
                <article
                  key={shift.id}
                  className="rounded-xl border border-rose-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <ShiftStatusBadge status={shift.status} compact />
                        {shift.priority !== 'normaali' && (
                          <PriorityBadge priority={shift.priority} />
                        )}
                      </div>
                      <h3 className="mt-2 text-sm font-bold text-slate-900">
                        {shift.siteCode} – {shift.district}
                      </h3>
                    </div>
                    <AreaBadge area={shift.area} />
                  </div>

                  <p className="mt-1 text-xs font-semibold text-slate-700">
                    {formatHour(shift.startHour)}–{formatHour(shift.endHour)} (
                    {formatHoursFi(duration)} h) • Alkuperäinen: {originalName}
                  </p>

                  <div className="mt-2.5">
                    <RequirementChipList requirements={shift.requirements} />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onFindSubstitute(shift.id)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
                    >
                      <Search className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Etsi sijainen</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectShift(shift.id)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                    >
                      Tiedot
                    </button>
                  </div>
                </article>
              );
            })}

            {escalatedShifts.length > 0 && (
              <div className="space-y-2.5 pt-2">
                <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-900">
                  <Hourglass className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Odottaa asiakasvahvistusta ({escalatedShifts.length})</span>
                </h3>
                {escalatedShifts.map((shift) => (
                  <article
                    key={shift.id}
                    className="rounded-xl border border-amber-300 bg-amber-50/70 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">
                          {shift.siteCode} – {shift.district}
                        </h4>
                        <p className="text-xs text-slate-700">
                          {formatHour(shift.startHour)}–{formatHour(shift.endHour)} •{' '}
                          {shift.area}
                        </p>
                      </div>
                      <ShiftStatusBadge status={shift.status} compact />
                    </div>
                    {shift.escalationReason && (
                      <p className="mt-2 rounded bg-white/80 px-2.5 py-1.5 text-xs text-slate-800">
                        <span className="font-semibold">Syy:</span>{' '}
                        {shift.escalationReason}
                        {shift.proposedRescheduleNote
                          ? ` (${shift.proposedRescheduleNote})`
                          : ''}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => onFindSubstitute(shift.id)}
                      className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100/70"
                    >
                      <Search className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Kokeile uudelleen / etsi sijainen</span>
                    </button>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Tapahtumaloki */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-slate-600" aria-hidden="true" />
            <h2 className="text-sm font-bold text-slate-900">
              Tapahtumaloki (vuoronvaihtohistoria)
            </h2>
          </div>
          <span className="text-xs font-medium text-slate-500">
            {logs.length} merkintää
          </span>
        </div>

        <ol className="mt-3 max-h-96 space-y-2.5 overflow-y-auto pr-1">
          {logs.map((entry) => (
            <li
              key={entry.id}
              className="flex items-start gap-2.5 rounded-lg border border-slate-100 bg-slate-50/70 p-2.5 text-xs"
            >
              <div className="mt-0.5">{getLogIcon(entry.category)}</div>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-semibold text-slate-900">{entry.message}</p>
                  <span className="shrink-0 font-mono text-[11px] font-semibold text-slate-500">
                    {entry.timestamp}
                  </span>
                </div>
                {entry.details && (
                  <p className="mt-0.5 text-slate-600">{entry.details}</p>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </aside>
  );
}
