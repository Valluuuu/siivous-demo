import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Hourglass,
  LayoutList,
  PlayCircle,
  SlidersHorizontal,
  Table2,
  UserCheck,
  UserX,
} from 'lucide-react';
import {
  formatHour,
  formatHoursFi,
  getCleanerDailyHours,
  TIMELINE_END_HOUR,
  TIMELINE_START_HOUR,
} from '../engine/schedulingEngine';
import type {
  AreaFilter,
  Cleaner,
  Shift,
  ShiftStatus,
  StatusFilter,
} from '../types/domain';
import {
  AreaBadge,
  CapabilityChipList,
  PriorityBadge,
  RequirementChipList,
  ShiftStatusBadge,
  SubstituteTag,
} from './StatusBadges';

interface TimelineBoardProps {
  cleaners: Cleaner[];
  shifts: Shift[];
  areaFilter: AreaFilter;
  statusFilter: StatusFilter;
  onAreaFilterChange: (area: AreaFilter) => void;
  onStatusFilterChange: (status: StatusFilter) => void;
  onSelectShift: (shiftId: string) => void;
  onOpenSubstituteFinder: (shiftId: string) => void;
  onAdvanceShiftStatus: (shiftId: string, nextStatus: ShiftStatus) => void;
  onToggleSick: (cleaner: Cleaner) => void;
}

const TOTAL_HOURS = TIMELINE_END_HOUR - TIMELINE_START_HOUR;
const HOUR_MARKS = Array.from(
  { length: TOTAL_HOURS + 1 },
  (_, index) => TIMELINE_START_HOUR + index
);

const AREA_OPTIONS: { value: AreaFilter; label: string }[] = [
  { value: 'all', label: 'Kaikki alueet' },
  { value: 'Espoo', label: 'Espoo' },
  { value: 'Helsinki', label: 'Helsinki' },
  { value: 'Vantaa', label: 'Vantaa' },
];

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Kaikki' },
  { value: 'critical', label: 'Kriittiset' },
  { value: 'scheduled', label: 'Suunniteltu' },
  { value: 'in_progress', label: 'Käynnissä' },
  { value: 'completed', label: 'Valmis' },
];

function matchesStatusFilter(shift: Shift, filter: StatusFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'critical') {
    return shift.status === 'needs_cover' || shift.status === 'waiting_customer';
  }
  return shift.status === filter;
}

function packShiftsIntoLanes(shifts: Shift[]): Shift[][] {
  const sorted = [...shifts].sort((a, b) => a.startHour - b.startHour);
  const lanes: Shift[][] = [];

  for (const shift of sorted) {
    let placed = false;
    for (const lane of lanes) {
      const last = lane[lane.length - 1];
      if (last.endHour <= shift.startHour) {
        lane.push(shift);
        placed = true;
        break;
      }
    }
    if (!placed) {
      lanes.push([shift]);
    }
  }
  return lanes.length > 0 ? lanes : [[]];
}

function getTimelineCardStyle(status: ShiftStatus): string {
  switch (status) {
    case 'needs_cover':
      return 'border-2 border-dashed border-rose-500 bg-rose-50 text-rose-950 hover:bg-rose-100';
    case 'waiting_customer':
      return 'border-2 border-dashed border-amber-500 bg-amber-50 text-amber-950 hover:bg-amber-100';
    case 'in_progress':
      return 'border border-sky-400 bg-sky-50 text-sky-950 hover:border-sky-600 hover:bg-sky-100/70';
    case 'completed':
      return 'border border-emerald-300 bg-emerald-50/80 text-emerald-950 hover:border-emerald-500';
    case 'scheduled':
    default:
      return 'border border-slate-300 bg-white text-slate-900 shadow-xs hover:border-teal-600 hover:bg-teal-50/30';
  }
}

function getStatusIcon(status: ShiftStatus) {
  switch (status) {
    case 'needs_cover':
      return <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-700" aria-hidden="true" />;
    case 'waiting_customer':
      return <Hourglass className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />;
    case 'in_progress':
      return <PlayCircle className="h-3.5 w-3.5 shrink-0 text-sky-700" aria-hidden="true" />;
    case 'completed':
      return <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />;
    case 'scheduled':
    default:
      return <Clock className="h-3.5 w-3.5 shrink-0 text-slate-600" aria-hidden="true" />;
  }
}

function getStatusShortLabel(status: ShiftStatus): string {
  switch (status) {
    case 'needs_cover':
      return 'Kriittinen';
    case 'waiting_customer':
      return 'Odottaa asiakasta';
    case 'in_progress':
      return 'Käynnissä';
    case 'completed':
      return 'Valmis';
    case 'scheduled':
    default:
      return 'Suunniteltu';
  }
}

export function TimelineBoard({
  cleaners,
  shifts,
  areaFilter,
  statusFilter,
  onAreaFilterChange,
  onStatusFilterChange,
  onSelectShift,
  onOpenSubstituteFinder,
  onAdvanceShiftStatus,
  onToggleSick,
}: TimelineBoardProps) {
  const [viewMode, setViewMode] = useState<'timeline' | 'table'>('timeline');

  const filteredShifts = shifts.filter(
    (s) =>
      (areaFilter === 'all' || s.area === areaFilter) &&
      matchesStatusFilter(s, statusFilter)
  );

  const unassignedShifts = filteredShifts.filter((s) => s.cleanerId === null);

  const visibleCleaners = cleaners.filter((cleaner) => {
    const cleanerShifts = filteredShifts.filter((s) => s.cleanerId === cleaner.id);
    if (statusFilter !== 'all') {
      return cleanerShifts.length > 0;
    }
    if (areaFilter !== 'all') {
      return cleaner.homeArea === areaFilter || cleanerShifts.length > 0;
    }
    return true;
  });

  const cleanerNameMap = new Map(cleaners.map((c) => [c.id, c.name]));

  const areaCounts: Record<AreaFilter, number> = {
    all: shifts.length,
    Espoo: shifts.filter((s) => s.area === 'Espoo').length,
    Helsinki: shifts.filter((s) => s.area === 'Helsinki').length,
    Vantaa: shifts.filter((s) => s.area === 'Vantaa').length,
  };

  const statusCounts: Record<StatusFilter, number> = {
    all: shifts.filter((s) => areaFilter === 'all' || s.area === areaFilter).length,
    critical: shifts.filter(
      (s) =>
        (areaFilter === 'all' || s.area === areaFilter) &&
        (s.status === 'needs_cover' || s.status === 'waiting_customer')
    ).length,
    scheduled: shifts.filter(
      (s) =>
        (areaFilter === 'all' || s.area === areaFilter) && s.status === 'scheduled'
    ).length,
    in_progress: shifts.filter(
      (s) =>
        (areaFilter === 'all' || s.area === areaFilter) && s.status === 'in_progress'
    ).length,
    completed: shifts.filter(
      (s) =>
        (areaFilter === 'all' || s.area === areaFilter) && s.status === 'completed'
    ).length,
  };

  return (
    <section
      aria-label="Päivän vuorosuunnitelma"
      className="rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      {/* Toolbar & Filters */}
      <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Päivän aikajana ja henkilöstö (klo 07:00–17:00)
            </h2>
            <p className="text-xs text-slate-600">
              Klikkaa vuoroa nähdäksesi kohdetiedot ja muuttaaksesi tilaa.
            </p>
          </div>

          <div
            role="group"
            aria-label="Näkymän valinta"
            className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              aria-pressed={viewMode === 'timeline'}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                viewMode === 'timeline'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Aikajana</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                viewMode === 'table'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Vuorotaulukko</span>
            </button>
          </div>
        </div>

        {/* Filter pills */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Alue:</span>
            </span>
            {AREA_OPTIONS.map((opt) => {
              const active = areaFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onAreaFilterChange(opt.value)}
                  aria-pressed={active}
                  className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                    active
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {opt.label} ({areaCounts[opt.value]})
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold text-slate-600">Tila:</span>
            {STATUS_OPTIONS.map((opt) => {
              const active = statusFilter === opt.value;
              const isCriticalHighlight =
                opt.value === 'critical' && statusCounts.critical > 0 && !active;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onStatusFilterChange(opt.value)}
                  aria-pressed={active}
                  className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : isCriticalHighlight
                        ? 'border-rose-300 bg-rose-50 text-rose-900 hover:bg-rose-100'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {opt.label} ({statusCounts[opt.value]})
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Empty filter state */}
      {visibleCleaners.length === 0 && unassignedShifts.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-semibold text-slate-800">
            Valituilla suodattimilla ei löytynyt vuoroja.
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Vaihda aluetta tai vuoron tilaa nähdäksesi kaikki päivän kohteet.
          </p>
          <button
            type="button"
            onClick={() => {
              onAreaFilterChange('all');
              onStatusFilterChange('all');
            }}
            className="mt-3 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            Näytä kaikki vuorot
          </button>
        </div>
      ) : viewMode === 'timeline' ? (
        <div className="divide-y divide-slate-200">
          {/* Desktop timeline header */}
          <div className="hidden border-b border-slate-200 bg-slate-50 md:flex">
            <div className="w-64 shrink-0 border-r border-slate-200 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-600 lg:w-72">
              Työntekijä &amp; profiili
            </div>
            <div className="relative flex-1 px-2 py-2.5">
              <div className="relative h-4">
                {HOUR_MARKS.map((hour, idx) => {
                  const leftPercent = (idx / TOTAL_HOURS) * 100;
                  const alignClass =
                    idx === 0
                      ? 'translate-x-0'
                      : idx === HOUR_MARKS.length - 1
                        ? '-translate-x-full'
                        : '-translate-x-1/2';
                  return (
                    <span
                      key={hour}
                      style={{ left: `${leftPercent}%` }}
                      className={`absolute top-0 text-[11px] font-semibold text-slate-600 ${alignClass}`}
                    >
                      {formatHour(hour)}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Unassigned quick shifts row if any */}
          {unassignedShifts.length > 0 && (
            <div className="flex flex-col bg-rose-50/40 md:flex-row">
              <div className="border-b border-slate-200 px-4 py-3 md:w-64 md:shrink-0 md:border-r md:border-b-0 lg:w-72">
                <div className="flex items-center gap-1.5 text-sm font-bold text-rose-900">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Miehittämättömät pikavuorot</span>
                </div>
                <p className="mt-1 text-xs text-rose-800">
                  Odottaa työntekijän kiinnitystä poikkeuspaneelista.
                </p>
              </div>
              <div className="flex-1 p-3">
                <div className="flex flex-wrap gap-2">
                  {unassignedShifts.map((shift) => (
                    <button
                      key={shift.id}
                      type="button"
                      onClick={() => onSelectShift(shift.id)}
                      className={`rounded-lg px-3 py-2 text-left text-xs transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${getTimelineCardStyle(shift.status)}`}
                    >
                      <div className="flex items-center gap-1.5 font-bold">
                        {getStatusIcon(shift.status)}
                        <span>{shift.siteCode}</span>
                      </div>
                      <p className="mt-0.5 text-[11px]">
                        {formatHour(shift.startHour)}–{formatHour(shift.endHour)} •{' '}
                        {shift.area}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Cleaner rows */}
          {visibleCleaners.map((cleaner) => {
            const isSick = cleaner.status === 'sick';
            const cleanerShifts = filteredShifts.filter(
              (s) => s.cleanerId === cleaner.id
            );
            const dailyHours = getCleanerDailyHours(cleaner.id, shifts);
            const isOvertime = dailyHours > cleaner.maxDailyHours;
            const lanes = packShiftsIntoLanes(cleanerShifts);
            const hoursPercent = Math.min(
              100,
              Math.round((dailyHours / cleaner.maxDailyHours) * 100)
            );

            return (
              <div
                key={cleaner.id}
                className={`flex flex-col md:flex-row ${
                  isSick ? 'bg-rose-50/35' : 'bg-white'
                }`}
              >
                {/* Cleaner info column */}
                <div className="flex flex-col justify-between gap-2.5 border-b border-slate-200 px-4 py-3.5 md:w-64 md:shrink-0 md:border-r md:border-b-0 lg:w-72">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-sm font-bold text-slate-900">
                            {cleaner.name}
                          </h3>
                          {isSick ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-900">
                              <UserX className="h-3 w-3" aria-hidden="true" />
                              <span>Sairas</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                              <UserCheck className="h-3 w-3" aria-hidden="true" />
                              <span>Töissä</span>
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <AreaBadge area={cleaner.homeArea} />
                          {cleaner.maxDailyHours < 8 && (
                            <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                              Osa-aikainen ({cleaner.maxDailyHours} h)
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="mt-2">
                      <CapabilityChipList capabilities={cleaner.capabilities} />
                    </div>

                    {/* Daily capacity bar */}
                    <div className="mt-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-600">
                          Päivän kuorma
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 font-bold ${
                            isOvertime ? 'text-amber-900' : 'text-slate-800'
                          }`}
                        >
                          {isOvertime && (
                            <AlertTriangle
                              className="h-3.5 w-3.5 text-amber-700"
                              aria-hidden="true"
                            />
                          )}
                          <span>
                            {formatHoursFi(dailyHours)} /{' '}
                            {formatHoursFi(cleaner.maxDailyHours)} h
                          </span>
                        </span>
                      </div>
                      <div
                        className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
                        aria-hidden="true"
                      >
                        <div
                          style={{ width: `${hoursPercent}%` }}
                          className={`h-full rounded-full transition-all ${
                            isOvertime
                              ? 'bg-amber-500'
                              : isSick
                                ? 'bg-rose-300'
                                : 'bg-teal-600'
                          }`}
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => onToggleSick(cleaner)}
                      aria-label={
                        isSick
                          ? `Palauta työntekijä töihin: ${cleaner.name}`
                          : `Ilmoita poissaolo / Sairastuminen: ${cleaner.name}`
                      }
                      className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                        isSick
                          ? 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'border-rose-300 bg-white text-rose-800 hover:bg-rose-50'
                      }`}
                    >
                      {isSick ? (
                        <>
                          <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Palauta töihin</span>
                        </>
                      ) : (
                        <>
                          <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Ilmoita poissaolo / Sairastuminen</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Desktop horizontal timeline track */}
                <div className="relative hidden flex-1 px-2 py-3 md:block">
                  {/* Hour grid lines */}
                  <div
                    className="pointer-events-none absolute inset-y-0 right-2 left-2"
                    aria-hidden="true"
                  >
                    {HOUR_MARKS.map((hour, idx) => (
                      <div
                        key={hour}
                        style={{ left: `${(idx / TOTAL_HOURS) * 100}%` }}
                        className="absolute inset-y-0 border-l border-slate-100"
                      />
                    ))}
                  </div>

                  {cleanerShifts.length === 0 ? (
                    <div className="flex h-full min-h-[84px] items-center justify-center">
                      <span className="text-xs italic text-slate-500">
                        Ei suodatuksen mukaisia vuoroja
                      </span>
                    </div>
                  ) : (
                    <div className="relative flex min-h-[84px] flex-col justify-center gap-2">
                      {lanes.map((lane, laneIdx) => (
                        <div key={laneIdx} className="relative h-20 w-full">
                          {lane.map((shift) => {
                            const clampedStart = Math.max(
                              TIMELINE_START_HOUR,
                              shift.startHour
                            );
                            const clampedEnd = Math.min(
                              TIMELINE_END_HOUR,
                              shift.endHour
                            );
                            const leftPct =
                              ((clampedStart - TIMELINE_START_HOUR) / TOTAL_HOURS) *
                              100;
                            const widthPct = Math.max(
                              8,
                              ((clampedEnd - clampedStart) / TOTAL_HOURS) * 100
                            );

                            return (
                              <button
                                key={shift.id}
                                type="button"
                                onClick={() => onSelectShift(shift.id)}
                                style={{
                                  left: `${leftPct}%`,
                                  width: `${widthPct}%`,
                                }}
                                title={`${shift.siteCode} (${formatHour(shift.startHour)}–${formatHour(shift.endHour)}) • ${shift.district}, ${shift.area}`}
                                aria-label={`${shift.siteCode}, ${shift.district}, ${shift.area}, ${formatHour(shift.startHour)}–${formatHour(shift.endHour)}, tila: ${getStatusShortLabel(shift.status)}`}
                                className={`absolute top-0 bottom-0 flex flex-col justify-between overflow-hidden rounded-lg px-2.5 py-2 text-left transition focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${getTimelineCardStyle(shift.status)}`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="inline-flex items-center gap-1 truncate text-[11px] font-bold">
                                    {getStatusIcon(shift.status)}
                                    <span className="truncate">
                                      {getStatusShortLabel(shift.status)}
                                    </span>
                                  </span>
                                  {shift.isSubstituteAssigned && (
                                    <span className="shrink-0 rounded bg-teal-700 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                      Tuuraus
                                    </span>
                                  )}
                                </div>

                                <div className="min-w-0">
                                  <p className="truncate text-xs font-bold leading-tight">
                                    {shift.siteCode}
                                  </p>
                                  <p className="truncate text-[11px] opacity-85">
                                    {formatHour(shift.startHour)}–
                                    {formatHour(shift.endHour)} • {shift.district}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Mobile / Narrow card list */}
                <div className="space-y-2 p-3 md:hidden">
                  {cleanerShifts.length === 0 ? (
                    <p className="text-xs italic text-slate-500">
                      Ei suodatuksen mukaisia vuoroja
                    </p>
                  ) : (
                    cleanerShifts.map((shift) => (
                      <button
                        key={shift.id}
                        type="button"
                        onClick={() => onSelectShift(shift.id)}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg p-3 text-left transition ${getTimelineCardStyle(shift.status)}`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold">
                              {formatHour(shift.startHour)}–
                              {formatHour(shift.endHour)}
                            </span>
                            <span className="truncate text-sm font-bold">
                              {shift.siteCode}
                            </span>
                            {shift.isSubstituteAssigned && <SubstituteTag />}
                          </div>
                          <p className="mt-0.5 text-xs opacity-85">
                            {shift.district} • {shift.area}
                          </p>
                        </div>
                        <ShiftStatusBadge status={shift.status} compact />
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Table view */
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <th className="px-4 py-3">Aika</th>
                <th className="px-4 py-3">Kohde &amp; Alue</th>
                <th className="px-4 py-3">Työntekijä</th>
                <th className="px-4 py-3">Vaatimukset</th>
                <th className="px-4 py-3">Tila</th>
                <th className="px-4 py-3 text-right">Toiminnot</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {[...filteredShifts]
                .sort((a, b) => a.startHour - b.startHour)
                .map((shift) => {
                  const cleanerName = shift.cleanerId
                    ? cleanerNameMap.get(shift.cleanerId) ?? 'Tuntematon'
                    : 'Avoin';
                  const duration = shift.endHour - shift.startHour;

                  return (
                    <tr key={shift.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                        <div>
                          {formatHour(shift.startHour)}–{formatHour(shift.endHour)}
                        </div>
                        <div className="text-xs text-slate-500">
                          {formatHoursFi(duration)} h
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectShift(shift.id)}
                            className="font-bold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-teal-700"
                          >
                            {shift.siteCode}
                          </button>
                          {shift.priority !== 'normaali' && (
                            <PriorityBadge priority={shift.priority} />
                          )}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                          <span>{shift.district}</span>
                          <span>•</span>
                          <AreaBadge area={shift.area} />
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium text-slate-800">
                            {cleanerName}
                          </span>
                          {shift.isSubstituteAssigned && <SubstituteTag />}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <RequirementChipList requirements={shift.requirements} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <ShiftStatusBadge status={shift.status} compact />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {shift.status === 'needs_cover' && (
                            <button
                              type="button"
                              onClick={() => onOpenSubstituteFinder(shift.id)}
                              className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                            >
                              Etsi sijainen
                            </button>
                          )}
                          {shift.status === 'scheduled' && (
                            <button
                              type="button"
                              onClick={() =>
                                onAdvanceShiftStatus(shift.id, 'in_progress')
                              }
                              className="rounded-lg border border-sky-300 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-900 hover:bg-sky-100"
                            >
                              Aloita
                            </button>
                          )}
                          {shift.status === 'in_progress' && (
                            <button
                              type="button"
                              onClick={() =>
                                onAdvanceShiftStatus(shift.id, 'completed')
                              }
                              className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                            >
                              Valmis
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onSelectShift(shift.id)}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Tiedot
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
