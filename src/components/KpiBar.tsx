import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Hourglass,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { formatHoursFi } from '../engine/schedulingEngine';
import type { DailyKPIs } from '../types/domain';

interface KpiBarProps {
  kpis: DailyKPIs;
}

export function KpiBar({ kpis }: KpiBarProps) {
  const hasExceptions = kpis.openExceptionsCount > 0;
  const hasOvertime = kpis.overtimeRiskCount > 0;

  return (
    <section
      aria-label="Päivän avainmittarit"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* 1. Miehitysaste */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Miehitysaste
          </p>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
            <Users className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            <span>{kpis.occupancyPercent} %</span>
          </span>
        </div>
        <p className="mt-2 text-2xl font-bold text-slate-900">
          {kpis.mannedShifts} / {kpis.totalShifts} vuoroa
        </p>
        <p className="mt-1 text-xs text-slate-600">
          {kpis.occupancyPercent === 100
            ? 'Kaikki päivän vuorot miehitetty'
            : `${kpis.totalShifts - kpis.mannedShifts} vuoroa vaatii järjestelyä`}
        </p>
      </div>

      {/* 2. Avoimet poikkeukset */}
      <div
        className={`rounded-xl border p-4 shadow-sm transition ${
          hasExceptions
            ? 'border-rose-300 bg-rose-50/80 ring-1 ring-rose-200'
            : 'border-emerald-200 bg-emerald-50/40'
        }`}
      >
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            Avoimet poikkeukset
          </p>
          {hasExceptions ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-900">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kriittinen</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-900">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kunnossa</span>
            </span>
          )}
        </div>
        <p
          className={`mt-2 text-2xl font-bold ${
            hasExceptions ? 'text-rose-800' : 'text-emerald-800'
          }`}
        >
          {kpis.openExceptionsCount}{' '}
          {kpis.openExceptionsCount === 1 ? 'avoin vuoro' : 'avointa vuoroa'}
        </p>
        <p className="mt-1 flex items-center gap-1 text-xs text-slate-700">
          {kpis.waitingCustomerCount > 0 ? (
            <>
              <Hourglass className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
              <span>
                Lisäksi {kpis.waitingCustomerCount} odottaa asiakasvahvistusta
              </span>
            </>
          ) : hasExceptions ? (
            <span>Vaatii sijaisen kiinnityksen tai eskaloinnin</span>
          ) : (
            <span>Ei avoimia poikkeuksia jonossa</span>
          )}
        </p>
      </div>

      {/* 3. Päivän suunnitellut tunnit yhteensä */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Suunnitellut tunnit yhteensä
          </p>
          <Clock className="h-4 w-4 text-slate-500" aria-hidden="true" />
        </div>
        <p className="mt-2 text-2xl font-bold text-slate-900">
          {formatHoursFi(kpis.totalPlannedHours)} h
        </p>
        <p className="mt-1 text-xs text-slate-600">
          Miehitetty {formatHoursFi(kpis.mannedHours)} h /{' '}
          {formatHoursFi(kpis.totalPlannedHours)} h
        </p>
      </div>

      {/* 4. Ylityöriski */}
      <div
        className={`rounded-xl border p-4 shadow-sm ${
          hasOvertime
            ? 'border-amber-300 bg-amber-50/70'
            : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Ylityöriski
          </p>
          {hasOvertime ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-950">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ylitys</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              <span>Normaali</span>
            </span>
          )}
        </div>
        <p
          className={`mt-2 text-2xl font-bold ${
            hasOvertime ? 'text-amber-950' : 'text-slate-900'
          }`}
        >
          {kpis.overtimeRiskCount} hlö
        </p>
        <p className="mt-1 truncate text-xs text-slate-700">
          {hasOvertime
            ? `Yli päivärajan: ${kpis.overtimeCleanerNames.join(', ')}`
            : 'Ei yli 8 h / sopimusrajan ylityksiä'}
        </p>
      </div>
    </section>
  );
}
