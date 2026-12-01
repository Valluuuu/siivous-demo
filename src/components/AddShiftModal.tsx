import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  X,
} from 'lucide-react';
import type { NewQuickShiftInput } from '../context/siivoOpsReducer';
import {
  findSubstitutes,
  formatHour,
  formatHoursFi,
} from '../engine/schedulingEngine';
import { useEscapeClose } from '../hooks/useEscapeClose';
import type {
  Area,
  Cleaner,
  CustomerPriority,
  Shift,
  ShiftRequirements,
} from '../types/domain';

interface AddShiftModalProps {
  cleaners: Cleaner[];
  allShifts: Shift[];
  onAddShift: (input: NewQuickShiftInput) => void;
  onClose: () => void;
}

const TIME_SLOTS = Array.from({ length: 21 }, (_, idx) => 7 + idx * 0.5);

export function AddShiftModal({
  cleaners,
  allShifts,
  onAddShift,
  onClose,
}: AddShiftModalProps) {
  useEscapeClose(true, onClose);

  const [siteCode, setSiteCode] = useState('Muuttosiivous #410');
  const [district, setDistrict] = useState('Matinkylä');
  const [area, setArea] = useState<Area>('Espoo');
  const [startHour, setStartHour] = useState(11.0);
  const [endHour, setEndHour] = useState(13.0);
  const [priority, setPriority] = useState<CustomerPriority>('korkea');
  const [notes, setNotes] = useState('');
  const [requirements, setRequirements] = useState<ShiftRequirements>({
    car: true,
    key: false,
    allergySite: false,
    pets: false,
    windowWash: false,
  });
  const [selectedCleanerId, setSelectedCleanerId] = useState<string>('');

  const validRange = endHour > startHour;

  const draftShift: Shift = {
    id: '__draft__',
    siteCode,
    district,
    area,
    startHour,
    endHour: validRange ? endHour : startHour + 1,
    requirements,
    priority,
    cleanerId: null,
    status: 'needs_cover',
  };

  const candidates = findSubstitutes(draftShift, cleaners, allShifts);
  const selectedCandidate = candidates.find(
    (c) => c.cleaner.id === selectedCleanerId
  );

  const applyPreset = (type: 'muutto' | 'lisatilaus') => {
    if (type === 'muutto') {
      setSiteCode('Muuttosiivous #410');
      setDistrict('Matinkylä');
      setArea('Espoo');
      setStartHour(10.5);
      setEndHour(13.0);
      setPriority('korkea');
      setRequirements({
        car: true,
        key: true,
        allergySite: false,
        pets: false,
        windowWash: false,
      });
      setNotes('Tyhjä asunto, lopputarkastus klo 13:30.');
    } else {
      setSiteCode('Lisätilaus Toimisto B');
      setDistrict('Pasila');
      setArea('Helsinki');
      setStartHour(14.0);
      setEndHour(16.0);
      setPriority('normaali');
      setRequirements({
        car: false,
        key: true,
        allergySite: true,
        pets: false,
        windowWash: false,
      });
      setNotes('Kokoustilojen pikasiivous ennen vieraita.');
    }
    setSelectedCleanerId('');
  };

  const toggleReq = (key: keyof ShiftRequirements) => {
    setRequirements((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!validRange || !siteCode.trim() || !district.trim()) return;

    const assignCleanerId =
      selectedCandidate && selectedCandidate.tier !== 'blocked'
        ? selectedCandidate.cleaner.id
        : null;

    onAddShift({
      siteCode,
      district,
      area,
      startHour,
      endHour,
      priority,
      requirements,
      notes,
      cleanerId: assignCleanerId,
      overtimeApproved: Boolean(
        selectedCandidate && selectedCandidate.overtimeHours > 0
      ),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-shift-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-slate-200 bg-slate-50 px-5 py-4">
          <div>
            <h2
              id="add-shift-title"
              className="text-lg font-bold text-slate-900"
            >
              Lisää pikavuoro tai lisätilaus
            </h2>
            <p className="text-xs text-slate-600">
              Vuorokone tarkistaa päällekkäisyydet, 30 min siirtymät ja
              vaatimukset reaaliajassa.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Sulje pikavuorolomake"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Quick fill presets */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">
              Pikapohjat:
            </span>
            <button
              type="button"
              onClick={() => applyPreset('muutto')}
              className="rounded-full border border-slate-300 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Muuttosiivous (Espoo)
            </button>
            <button
              type="button"
              onClick={() => applyPreset('lisatilaus')}
              className="rounded-full border border-slate-300 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Toimistolisätilaus (Helsinki)
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="quick-site"
                className="block text-xs font-semibold text-slate-700"
              >
                Kohdekoodi / nimi
              </label>
              <input
                id="quick-site"
                type="text"
                required
                value={siteCode}
                onChange={(e) => setSiteCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="quick-district"
                className="block text-xs font-semibold text-slate-700"
              >
                Kaupunginosa
              </label>
              <input
                id="quick-district"
                type="text"
                required
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="quick-area"
                className="block text-xs font-semibold text-slate-700"
              >
                Alue
              </label>
              <select
                id="quick-area"
                value={area}
                onChange={(e) => setArea(e.target.value as Area)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              >
                <option value="Espoo">Espoo</option>
                <option value="Helsinki">Helsinki</option>
                <option value="Vantaa">Vantaa</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="quick-start"
                className="block text-xs font-semibold text-slate-700"
              >
                Alkaa
              </label>
              <select
                id="quick-start"
                value={startHour}
                onChange={(e) => {
                  const nextStart = Number(e.target.value);
                  setStartHour(nextStart);
                  if (nextStart >= endHour) {
                    setEndHour(Math.min(17, nextStart + 1));
                  }
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              >
                {TIME_SLOTS.slice(0, -1).map((h) => (
                  <option key={h} value={h}>
                    {formatHour(h)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="quick-end"
                className="block text-xs font-semibold text-slate-700"
              >
                Päättyy
              </label>
              <select
                id="quick-end"
                value={endHour}
                onChange={(e) => setEndHour(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              >
                {TIME_SLOTS.slice(1).map((h) => (
                  <option key={h} value={h}>
                    {formatHour(h)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="quick-priority"
                className="block text-xs font-semibold text-slate-700"
              >
                Prioriteetti
              </label>
              <select
                id="quick-priority"
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as CustomerPriority)
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              >
                <option value="normaali">Normaali</option>
                <option value="korkea">Korkea</option>
                <option value="kriittinen">Kriittinen</option>
              </select>
            </div>
          </div>

          {!validRange && (
            <p className="text-xs font-semibold text-rose-700">
              Päättymisajan tulee olla aloitusajan jälkeen.
            </p>
          )}

          {/* Requirements checkboxes */}
          <div>
            <span className="block text-xs font-semibold text-slate-700">
              Kohteen vaatimukset
            </span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {(
                [
                  { key: 'car', label: 'Auto' },
                  { key: 'key', label: 'Avain' },
                  { key: 'allergySite', label: 'Allergiakohde' },
                  { key: 'pets', label: 'Lemmikit' },
                  { key: 'windowWash', label: 'Ikkunapesu' },
                ] as { key: keyof ShiftRequirements; label: string }[]
              ).map((item) => (
                <label
                  key={item.key}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    requirements[item.key]
                      ? 'border-teal-700 bg-teal-50 text-teal-950'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={requirements[item.key]}
                    onChange={() => toggleReq(item.key)}
                    className="accent-teal-700"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Cleaner selection with real-time compatibility check */}
          <div>
            <label
              htmlFor="quick-cleaner"
              className="block text-xs font-semibold text-slate-700"
            >
              Osoita työntekijälle (reaaliaikainen tarkistus)
            </label>
            <select
              id="quick-cleaner"
              value={selectedCleanerId}
              onChange={(e) => setSelectedCleanerId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            >
              <option value="">
                Jätä avoimeksi (siirtyy poikkeusjonoon)
              </option>
              {candidates.map((c) => {
                const statusText =
                  c.tier === 'blocked'
                    ? `ESTETTY: ${c.hardBlockers[0]}`
                    : c.tier === 'overtime_warning'
                      ? `YLITYÖVAROITUS (+${formatHoursFi(c.overtimeHours)} h) • ${c.score} p`
                      : `Sopiva (${c.score} p, ${formatHoursFi(c.projectedHours)}/${formatHoursFi(c.cleaner.maxDailyHours)} h)`;
                return (
                  <option
                    key={c.cleaner.id}
                    value={c.cleaner.id}
                    disabled={c.tier === 'blocked'}
                  >
                    {c.cleaner.name} ({c.cleaner.homeArea}) — {statusText}
                  </option>
                );
              })}
            </select>

            {selectedCandidate && selectedCandidate.tier === 'ideal' && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{selectedCandidate.summaryLine}</span>
              </p>
            )}
            {selectedCandidate &&
              selectedCandidate.tier === 'overtime_warning' && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{selectedCandidate.softWarnings[0]}</span>
                </p>
              )}
          </div>

          <div>
            <label
              htmlFor="quick-notes"
              className="block text-xs font-semibold text-slate-700"
            >
              Lisätiedot työntekijälle (valinnainen)
            </label>
            <input
              id="quick-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="esim. Ovikoodi, avaimen sijainti, erityistoiveet"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
            >
              Peruuta
            </button>
            <button
              type="submit"
              disabled={!validRange}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-teal-800 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Lisää vuoro</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
