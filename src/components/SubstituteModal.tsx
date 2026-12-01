import { useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CalendarClock,
  CheckCircle2,
  Clock,
  Hourglass,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import {
  findSubstitutes,
  formatHour,
  formatHoursFi,
} from '../engine/schedulingEngine';
import { useEscapeClose } from '../hooks/useEscapeClose';
import type { Cleaner, Shift, SubstituteCandidate } from '../types/domain';
import {
  AreaBadge,
  CapabilityChipList,
  PriorityBadge,
  RequirementChipList,
} from './StatusBadges';

interface SubstituteModalProps {
  shift: Shift;
  cleaners: Cleaner[];
  allShifts: Shift[];
  onAssign: (params: {
    shiftId: string;
    cleanerId: string;
    startHour: number;
    endHour: number;
    isOvertime: boolean;
    overtimeHours: number;
    score: number;
  }) => void;
  onEscalate: (params: {
    shiftId: string;
    reason: string;
    proposedNote?: string;
    startHour?: number;
    endHour?: number;
  }) => void;
  onClose: () => void;
}

const ESCALATION_PRESETS = [
  'Kaikki pätevät sijaiset varattu',
  'Puuttuva erikoispätevyys tai avainhallinta',
  'Sovitaan asiakkaan kanssa siirto seuraavaan vapaaseen ikkunaan',
];

export function SubstituteModal({
  shift,
  cleaners,
  allShifts,
  onAssign,
  onEscalate,
  onClose,
}: SubstituteModalProps) {
  useEscapeClose(true, onClose);

  const duration = Math.round((shift.endHour - shift.startHour) * 100) / 100;
  const [proposedStart, setProposedStart] = useState(shift.startHour);
  const proposedEnd = Math.round((proposedStart + duration) * 100) / 100;
  const timeChanged = proposedStart !== shift.startHour;

  const [pendingOvertimeCandidateId, setPendingOvertimeCandidateId] = useState<
    string | null
  >(null);

  const previewShift: Shift = {
    ...shift,
    startHour: proposedStart,
    endHour: proposedEnd,
  };

  const candidates = findSubstitutes(previewShift, cleaners, allShifts);
  const availableCandidates = candidates.filter((c) => c.tier !== 'blocked');
  const blockedCandidates = candidates.filter((c) => c.tier === 'blocked');

  const [showEscalationForm, setShowEscalationForm] = useState(
    availableCandidates.length === 0
  );
  const [escalationReason, setEscalationReason] = useState(
    availableCandidates.length === 0
      ? 'Kaikki pätevät sijaiset varattu tai vaatimukset eivät täyty'
      : ESCALATION_PRESETS[0]
  );
  const [proposedNote, setProposedNote] = useState('');

  const adjustTime = (delta: number) => {
    const nextStart = Math.round((proposedStart + delta) * 100) / 100;
    if (nextStart >= 6.5 && nextStart + duration <= 20) {
      setProposedStart(nextStart);
      setPendingOvertimeCandidateId(null);
    }
  };

  const handleCandidateSelect = (candidate: SubstituteCandidate) => {
    if (candidate.tier === 'overtime_warning') {
      if (pendingOvertimeCandidateId !== candidate.cleaner.id) {
        setPendingOvertimeCandidateId(candidate.cleaner.id);
        return;
      }
    }

    onAssign({
      shiftId: shift.id,
      cleanerId: candidate.cleaner.id,
      startHour: proposedStart,
      endHour: proposedEnd,
      isOvertime: candidate.overtimeHours > 0,
      overtimeHours: candidate.overtimeHours,
      score: candidate.score,
    });
  };

  const handleEscalateSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const cleanedReason =
      escalationReason.trim() || 'Vaatii asiakasvahvistuksen uudesta ajasta';
    const autoTimeNote = timeChanged
      ? `Uusi ehdotettu aika ${formatHour(proposedStart)}–${formatHour(proposedEnd)}`
      : '';
    const finalNote = [autoTimeNote, proposedNote.trim()]
      .filter(Boolean)
      .join(' • ');

    onEscalate({
      shiftId: shift.id,
      reason: cleanedReason,
      proposedNote: finalNote || undefined,
      startHour: proposedStart,
      endHour: proposedEnd,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="substitute-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50 px-5 py-4 sm:px-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-900">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sijaishaku &amp; päätöksentuki</span>
              </span>
              <PriorityBadge priority={shift.priority} />
            </div>

            <h2
              id="substitute-modal-title"
              className="mt-2 text-lg font-bold text-slate-900"
            >
              {shift.siteCode} – {shift.district}
            </h2>

            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-700 sm:text-sm">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                <Clock className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <span>
                  {formatHour(proposedStart)}–{formatHour(proposedEnd)} (
                  {formatHoursFi(duration)} h)
                </span>
              </span>
              <AreaBadge area={shift.area} />
            </div>

            <div className="mt-2.5">
              <RequirementChipList requirements={shift.requirements} />
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Sulje sijaishakuikkuna"
            className="rounded-lg p-1.5 text-slate-600 transition hover:bg-slate-200 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Interactive time shift simulation bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-sky-50/70 px-5 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-800 sm:text-sm">
            <CalendarClock
              className="h-4 w-4 text-sky-700"
              aria-hidden="true"
            />
            <span className="font-semibold">Testaa vuoron ajan siirtoa:</span>
            {timeChanged && (
              <span className="rounded-md border border-sky-300 bg-white px-2 py-0.5 text-xs font-bold text-sky-900">
                Simuloitu aika {formatHour(proposedStart)}–
                {formatHour(proposedEnd)}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { label: '-1 h', delta: -1 },
              { label: '-30 min', delta: -0.5 },
              { label: '+30 min', delta: 0.5 },
              { label: '+1 h', delta: 1 },
            ].map((btn) => (
              <button
                key={btn.label}
                type="button"
                onClick={() => adjustTime(btn.delta)}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                {btn.label}
              </button>
            ))}
            {timeChanged && (
              <button
                type="button"
                onClick={() => {
                  setProposedStart(shift.startHour);
                  setPendingOvertimeCandidateId(null);
                }}
                className="ml-1 text-xs font-semibold text-sky-800 underline hover:text-sky-950"
              >
                Palauta ({formatHour(shift.startHour)})
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 sm:px-6">
          {/* No available candidates alert */}
          {availableCandidates.length === 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
              <div className="flex items-start gap-2.5">
                <ShieldAlert
                  className="mt-0.5 h-5 w-5 shrink-0 text-amber-800"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-bold">
                    Kohdetta ei voida miehittää suoraan tähän aikaikkunaan.
                  </p>
                  <p className="mt-1 text-xs text-amber-900">
                    Kokeile yllä vuoron ajan siirtoa tai merkitse vuoro
                    eskaloitavaksi asiakasvahvistusta varten alta.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Eligible & Overtime Warning candidates */}
          {availableCandidates.length > 0 && (
            <section aria-label="Soveltuvat sijaisehdokkaat" className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                Suositellut sijaiset ({availableCandidates.length})
              </h3>

              {availableCandidates.map((candidate) => {
                const isOvertime = candidate.tier === 'overtime_warning';
                const awaitingConfirm =
                  pendingOvertimeCandidateId === candidate.cleaner.id;

                return (
                  <div
                    key={candidate.cleaner.id}
                    className={`rounded-xl border p-4 transition ${
                      isOvertime
                        ? 'border-amber-300 bg-amber-50/60'
                        : 'border-emerald-300 bg-emerald-50/40'
                    }`}
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-bold text-slate-900">
                            {candidate.cleaner.name}
                          </span>
                          <span className="inline-flex items-center rounded-md border border-slate-300 bg-white px-2 py-0.5 text-xs font-bold text-slate-900">
                            {candidate.score} / 100 p
                          </span>
                          {isOvertime ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-950">
                              <AlertTriangle
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>Ylityövaroitus</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
                              <CheckCircle2
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>Optimaalinen</span>
                            </span>
                          )}
                          <AreaBadge area={candidate.cleaner.homeArea} />
                        </div>

                        {/* Clear human-readable rationale */}
                        <p className="text-sm font-medium text-slate-800">
                          {candidate.summaryLine}
                        </p>

                        {/* Transparent score breakdown */}
                        <div className="flex flex-wrap gap-1.5">
                          {candidate.scoreBreakdown.map((factor) => (
                            <span
                              key={factor.label}
                              className="rounded border border-slate-200 bg-white/90 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                            >
                              {factor.label}:{' '}
                              <strong className="text-slate-900">
                                {factor.points}/{factor.maxPoints} p
                              </strong>
                            </span>
                          ))}
                        </div>

                        <CapabilityChipList
                          capabilities={candidate.cleaner.capabilities}
                        />

                        {candidate.softWarnings.length > 0 && (
                          <ul className="space-y-1 pt-1 text-xs font-semibold text-amber-950">
                            {candidate.softWarnings.map((warning) => (
                              <li key={warning} className="flex items-start gap-1.5">
                                <AlertTriangle
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700"
                                  aria-hidden="true"
                                />
                                <span>{warning}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="shrink-0 sm:text-right">
                        {!isOvertime ? (
                          <button
                            type="button"
                            onClick={() => handleCandidateSelect(candidate)}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:w-auto"
                          >
                            <UserCheck className="h-4 w-4" aria-hidden="true" />
                            <span>Valitse sijainen</span>
                          </button>
                        ) : awaitingConfirm ? (
                          <div className="flex flex-col gap-1.5 rounded-lg border border-amber-400 bg-white p-2.5 shadow-xs">
                            <p className="text-xs font-bold text-amber-950">
                              Vahvista +{formatHoursFi(candidate.overtimeHours)} h ylityö?
                            </p>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleCandidateSelect(candidate)}
                                className="rounded-md bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
                              >
                                Vahvista kiinnitys
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingOvertimeCandidateId(null)}
                                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                Peru
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleCandidateSelect(candidate)}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 sm:w-auto"
                          >
                            <AlertTriangle
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                            <span>Valitse (ylityövaroitus)</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {/* Blocked candidates with transparent hard blockers */}
          {blockedCandidates.length > 0 && (
            <section aria-label="Estetyt työntekijät" className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                Ei käytettävissä – kovat esteet ({blockedCandidates.length})
              </h3>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {blockedCandidates.map((candidate) => (
                  <div
                    key={candidate.cleaner.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-800">
                        {candidate.cleaner.name}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        <Ban className="h-3 w-3 text-rose-700" aria-hidden="true" />
                        <span>Estetty</span>
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Kotialue: {candidate.cleaner.homeArea} • Kuorma:{' '}
                      {formatHoursFi(candidate.currentHours)} /{' '}
                      {formatHoursFi(candidate.cleaner.maxDailyHours)} h
                    </p>
                    <ul className="mt-2 space-y-1 text-xs font-medium text-rose-800">
                      {candidate.hardBlockers.map((blocker) => (
                        <li key={blocker} className="flex items-start gap-1.5">
                          <span aria-hidden="true">•</span>
                          <span>{blocker}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Second-level exception: Customer escalation / reschedule */}
          <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Hourglass
                  className="h-4 w-4 text-amber-800"
                  aria-hidden="true"
                />
                <h3 className="text-sm font-bold text-slate-900">
                  Toisen tason polku: Eskalointi tai asiakkaan ajan siirto
                </h3>
              </div>
              {!showEscalationForm && (
                <button
                  type="button"
                  onClick={() => setShowEscalationForm(true)}
                  className="rounded-lg border border-amber-400 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100"
                >
                  Siirrä asiakkaan aikaa / Merkitse eskaloitavaksi
                </button>
              )}
            </div>

            {showEscalationForm && (
              <form onSubmit={handleEscalateSubmit} className="mt-3 space-y-3">
                <div>
                  <p className="text-xs font-semibold text-slate-700">
                    Valitse tai kirjoita syy asiakasyhteydenottoa varten:
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {ESCALATION_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setEscalationReason(preset)}
                        className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                          escalationReason === preset
                            ? 'border-amber-700 bg-amber-100 text-amber-950'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="escalation-reason"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Eskaloinnin syy
                    </label>
                    <input
                      id="escalation-reason"
                      type="text"
                      value={escalationReason}
                      onChange={(e) => setEscalationReason(e.target.value)}
                      required
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="escalation-note"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Ehdotus asiakkaalle (valinnainen)
                    </label>
                    <input
                      id="escalation-note"
                      type="text"
                      placeholder="esim. Huomenna klo 08:00 tai avainluovutus"
                      value={proposedNote}
                      onChange={(e) => setProposedNote(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  {availableCandidates.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowEscalationForm(false)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Piilota eskalointi
                    </button>
                  )}
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-amber-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700"
                  >
                    <Hourglass className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Siirrä asiakkaan aikaa / Merkitse eskaloitavaksi
                    </span>
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3 sm:px-6">
          <p className="text-xs text-slate-600">
            Siirtymäsääntö: vähintään 30 min puskuri eri alueiden (Espoo,
            Helsinki, Vantaa) välillä.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 sm:text-sm"
          >
            Sulje
          </button>
        </div>
      </div>
    </div>
  );
}
