import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  PlayCircle,
  Search,
  User,
  X,
} from 'lucide-react';
import { formatHour, formatHoursFi } from '../engine/schedulingEngine';
import { useEscapeClose } from '../hooks/useEscapeClose';
import type { Cleaner, Shift, ShiftStatus } from '../types/domain';
import {
  AreaBadge,
  PriorityBadge,
  RequirementChipList,
  ShiftStatusBadge,
  SubstituteTag,
} from './StatusBadges';

interface ShiftDetailModalProps {
  shift: Shift;
  cleaners: Cleaner[];
  onAdvanceStatus: (shiftId: string, nextStatus: ShiftStatus) => void;
  onFlagNeedsCover: (shiftId: string) => void;
  onOpenSubstituteFinder: (shiftId: string) => void;
  onClose: () => void;
}

export function ShiftDetailModal({
  shift,
  cleaners,
  onAdvanceStatus,
  onFlagNeedsCover,
  onOpenSubstituteFinder,
  onClose,
}: ShiftDetailModalProps) {
  useEscapeClose(true, onClose);

  const assignedCleaner = shift.cleanerId
    ? cleaners.find((c) => c.id === shift.cleanerId) ?? null
    : null;
  const duration = shift.endHour - shift.startHour;
  const isOpenException =
    shift.status === 'needs_cover' || shift.status === 'waiting_customer';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shift-detail-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50 px-5 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <ShiftStatusBadge status={shift.status} />
              {shift.isSubstituteAssigned && <SubstituteTag />}
              <PriorityBadge priority={shift.priority} />
            </div>
            <h2
              id="shift-detail-title"
              className="mt-2 text-lg font-bold text-slate-900"
            >
              {shift.siteCode} – {shift.district}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Sulje kohteen tiedot"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          {/* Core details */}
          <dl className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold text-slate-500">
                Aika &amp; kesto
              </dt>
              <dd className="mt-0.5 flex items-center gap-1.5 font-semibold text-slate-900">
                <Clock className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <span>
                  {formatHour(shift.startHour)}–{formatHour(shift.endHour)} (
                  {formatHoursFi(duration)} h)
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-slate-500">Alue</dt>
              <dd className="mt-1">
                <AreaBadge area={shift.area} />
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-semibold text-slate-500">
                Osoitettu työntekijä
              </dt>
              <dd className="mt-0.5 flex items-center gap-1.5 font-semibold text-slate-900">
                <User className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <span>
                  {assignedCleaner
                    ? `${assignedCleaner.name} (${assignedCleaner.phone})`
                    : 'Ei miehitetty'}
                </span>
              </dd>
            </div>
          </dl>

          {/* Requirements */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
              Kohteen vaatimukset ja erityismerkinnät
            </h3>
            <div className="mt-2">
              <RequirementChipList requirements={shift.requirements} />
            </div>
            {shift.notes && (
              <p className="mt-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                {shift.notes}
              </p>
            )}
            {shift.escalationReason && (
              <p className="mt-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950">
                <strong>Eskalointi:</strong> {shift.escalationReason}
                {shift.proposedRescheduleNote
                  ? ` (${shift.proposedRescheduleNote})`
                  : ''}
              </p>
            )}
          </div>

          {/* Workflow progression */}
          <div className="border-t border-slate-200 pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
              Vuoron tilan eteneminen
            </h3>

            {isOpenException ? (
              <div className="mt-2.5">
                <button
                  type="button"
                  onClick={() => onOpenSubstituteFinder(shift.id)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span>Etsi sijainen / ratkaise poikkeus</span>
                </button>
              </div>
            ) : (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {shift.status === 'scheduled' && (
                  <button
                    type="button"
                    onClick={() => onAdvanceStatus(shift.id, 'in_progress')}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-sky-800"
                  >
                    <PlayCircle className="h-4 w-4" aria-hidden="true" />
                    <span>Merkitse käynnissä olevaksi</span>
                  </button>
                )}
                {shift.status === 'in_progress' && (
                  <button
                    type="button"
                    onClick={() => onAdvanceStatus(shift.id, 'completed')}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Merkitse valmiiksi</span>
                  </button>
                )}
                {shift.status === 'completed' && (
                  <button
                    type="button"
                    onClick={() => onAdvanceStatus(shift.id, 'in_progress')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <span>Palauta käynnissä olevaksi</span>
                  </button>
                )}

                {shift.status !== 'completed' && (
                  <button
                    type="button"
                    onClick={() => {
                      onFlagNeedsCover(shift.id);
                      onOpenSubstituteFinder(shift.id);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-900 hover:bg-rose-100"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Tarvitsee sijaisen</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
          >
            Sulje
          </button>
        </div>
      </div>
    </div>
  );
}
