import { describe, expect, it } from 'vitest';
import { INITIAL_CLEANERS, INITIAL_SHIFTS } from '../data/mockData';
import type { Cleaner, Shift } from '../types/domain';
import {
  checkTimeConflict,
  computeDailyKPIs,
  evaluateSubstituteCandidate,
  findSubstitutes,
  formatHour,
  formatHoursFi,
  getCleanerDailyHours,
} from './schedulingEngine';

function createCleaner(overrides: Partial<Cleaner> = {}): Cleaner {
  return {
    id: 'c-test',
    name: 'Testi Siivooja',
    phone: '040 000 9999',
    homeArea: 'Espoo',
    capabilities: ['auto', 'avain', 'allergia', 'ikkunapesu'],
    maxDailyHours: 8,
    status: 'active',
    ...overrides,
  };
}

function createShift(overrides: Partial<Shift> = {}): Shift {
  return {
    id: 's-test',
    siteCode: 'Kohde Testi',
    district: 'Tapiola',
    area: 'Espoo',
    startHour: 8.0,
    endHour: 10.0,
    requirements: {
      car: false,
      key: false,
      allergySite: false,
      pets: false,
      windowWash: false,
    },
    priority: 'normaali',
    cleanerId: null,
    status: 'needs_cover',
    ...overrides,
  };
}

describe('formatHour & formatHoursFi', () => {
  it('muuntaa desimaalitunnit HH:MM-muotoon ja suomalaiseen desimaalimuotoon', () => {
    expect(formatHour(7.5)).toBe('07:30');
    expect(formatHour(13.75)).toBe('13:45');
    expect(formatHoursFi(7)).toBe('7,0');
    expect(formatHoursFi(4.75)).toBe('4,75');
  });
});

describe('schedulingEngine – konfliktit, siirtymäpuskuri ja vaatimukset', () => {
  it('löytää selkeän optimaalisen sijaisen samalta alueelta ilman ylityötä', () => {
    const targetShift = INITIAL_SHIFTS.find((s) => s.id === 's1')!;
    const results = findSubstitutes(
      targetShift,
      INITIAL_CLEANERS,
      INITIAL_SHIFTS
    );

    const janne = results.find((r) => r.cleaner.id === 'c4');
    expect(janne).toBeDefined();
    expect(janne?.tier).toBe('ideal');
    expect(janne?.hardBlockers).toHaveLength(0);
    expect(janne?.score).toBeGreaterThanOrEqual(80);
    expect(janne?.summaryLine).toContain('Sama alue (Espoo)');
    expect(janne?.summaryLine).toContain('7,25 / 8,0 h');
  });

  it('estää suoran päällekkäisen vuoron kovana esteenä', () => {
    const cleaner = createCleaner({ id: 'c-overlap' });
    const existing = createShift({
      id: 's-existing',
      siteCode: 'Koti #1',
      area: 'Espoo',
      startHour: 9.0,
      endHour: 11.5,
      cleanerId: 'c-overlap',
      status: 'scheduled',
    });
    const target = createShift({
      id: 's-target',
      area: 'Espoo',
      startHour: 10.5,
      endHour: 12.5,
    });

    const result = evaluateSubstituteCandidate(target, cleaner, [
      existing,
      target,
    ]);
    expect(result.tier).toBe('blocked');
    expect(result.score).toBe(0);
    expect(result.hardBlockers[0]).toContain('Päällekkäinen vuoro');
  });

  it('vaatii 30 min siirtymäpuskurin eri alueiden välillä (Espoo <-> Vantaa)', () => {
    const cleaner = createCleaner({ id: 'c-travel', homeArea: 'Vantaa' });
    const vantaaShift = createShift({
      id: 's-vantaa',
      area: 'Vantaa',
      startHour: 7.5,
      endHour: 10.25,
      cleanerId: 'c-travel',
      status: 'scheduled',
    });
    const espooTooSoon = createShift({
      id: 's-espoo-soon',
      area: 'Espoo',
      startHour: 10.5, // Vain 15 min siirtymä
      endHour: 12.5,
    });
    const espooValidBuffer = createShift({
      id: 's-espoo-ok',
      area: 'Espoo',
      startHour: 10.75, // Tasan 30 min siirtymä
      endHour: 12.5,
    });

    const conflictSoon = checkTimeConflict(espooTooSoon, vantaaShift);
    expect(conflictSoon.hasConflict).toBe(true);
    expect(conflictSoon.type).toBe('travel_buffer');
    expect(conflictSoon.message).toContain('Siirtymäaika alle 30 min');

    const conflictOk = checkTimeConflict(espooValidBuffer, vantaaShift);
    expect(conflictOk.hasConflict).toBe(false);

    const candidateSoon = evaluateSubstituteCandidate(espooTooSoon, cleaner, [
      vantaaShift,
      espooTooSoon,
    ]);
    expect(candidateSoon.tier).toBe('blocked');
  });

  it('sallii lyhyemmän siirtymän (15 min) saman alueen sisällä ilman estettä', () => {
    const cleaner = createCleaner({ id: 'c-same-area', homeArea: 'Espoo' });
    const existing = createShift({
      id: 's-1',
      area: 'Espoo',
      startHour: 8.0,
      endHour: 10.0,
      cleanerId: 'c-same-area',
      status: 'scheduled',
    });
    const nextInSameArea = createShift({
      id: 's-2',
      area: 'Espoo',
      startHour: 10.25, // 15 min samassa kaupungissa
      endHour: 12.0,
    });

    const result = evaluateSubstituteCandidate(nextInSameArea, cleaner, [
      existing,
      nextInSameArea,
    ]);
    expect(result.tier).toBe('ideal');
    expect(result.hardBlockers).toHaveLength(0);
  });

  it('estää työntekijän, jolta puuttuu auton, avaimen tai ikkunapesun vaatimus', () => {
    const noCar = createCleaner({ id: 'c-nocar', capabilities: ['avain'] });
    const noKey = createCleaner({
      id: 'c-nokey',
      capabilities: ['auto', 'ikkunapesu'],
    });
    const target = createShift({
      requirements: {
        car: true,
        key: true,
        allergySite: false,
        pets: false,
        windowWash: true,
      },
    });

    const evalNoCar = evaluateSubstituteCandidate(target, noCar, [target]);
    expect(evalNoCar.tier).toBe('blocked');
    expect(evalNoCar.hardBlockers).toContain('Puuttuu auto (kohde vaatii auton)');
    expect(evalNoCar.hardBlockers).toContain('Puuttuu ikkunapesupätevyys');

    const evalNoKey = evaluateSubstituteCandidate(target, noKey, [target]);
    expect(evalNoKey.tier).toBe('blocked');
    expect(evalNoKey.hardBlockers).toContain(
      'Puuttuu avainhallintaoikeus (yleisavain)'
    );
  });

  it('merkitsee ylityön varoitukseksi (ei kovaksi esteeksi) ja sijoittaa ihanteellisten jälkeen', () => {
    const s2 = INITIAL_SHIFTS.find((s) => s.id === 's2')!;
    const results = findSubstitutes(s2, INITIAL_CLEANERS, INITIAL_SHIFTS);

    const sara = results.find((r) => r.cleaner.id === 'c3');
    expect(sara).toBeDefined();
    expect(sara?.tier).toBe('overtime_warning');
    expect(sara?.projectedHours).toBe(7);
    expect(sara?.overtimeHours).toBe(1);
    expect(sara?.softWarnings.some((w) => w.includes('Ylittää 6,0 h rajan (+1,0 h)'))).toBe(true);
  });

  it('sulkee sairastuneen työntekijän pois sijaisehdokkaista kovalla esteellä', () => {
    const cleanersWithTwoSick = INITIAL_CLEANERS.map((c) =>
      c.id === 'c1' || c.id === 'c4' ? { ...c, status: 'sick' as const } : c
    );
    const s1 = INITIAL_SHIFTS.find((s) => s.id === 's1')!;
    const results = findSubstitutes(s1, cleanersWithTwoSick, INITIAL_SHIFTS);

    // Alkuperäinen vuoron haltija c1 ei ole lainkaan listalla
    expect(results.some((r) => r.cleaner.id === 'c1')).toBe(false);

    // Toinen sairastunut c4 on estetty sairauspoissaolon vuoksi
    const janne = results.find((r) => r.cleaner.id === 'c4');
    expect(janne?.tier).toBe('blocked');
    expect(janne?.hardBlockers).toContain('Työntekijä on sairauspoissaololla');
  });

  it('priorisoi saman kotialueen ja allergiaosaamisen korkeammalle pisteytyksessä', () => {
    const localMatch = createCleaner({
      id: 'c-local',
      name: 'Paikallinen',
      homeArea: 'Espoo',
      capabilities: ['auto', 'avain', 'allergia'],
    });
    const crossAreaMatch = createCleaner({
      id: 'c-cross',
      name: 'Naapurialue',
      homeArea: 'Vantaa',
      capabilities: ['auto', 'avain'],
    });
    const target = createShift({
      area: 'Espoo',
      requirements: {
        car: true,
        key: true,
        allergySite: true,
        pets: false,
        windowWash: false,
      },
    });

    const ranked = findSubstitutes(target, [crossAreaMatch, localMatch], [target]);
    expect(ranked[0].cleaner.id).toBe('c-local');
    expect(ranked[0].score).toBeGreaterThan(ranked[1].score);
    expect(ranked[1].isCrossArea).toBe(true);
  });

  it('varmistaa demotilanteen s3 eskalointitarpeen kun kaikki muut on varattu tai esteellisiä', () => {
    const s3 = INITIAL_SHIFTS.find((s) => s.id === 's3')!;
    const results = findSubstitutes(s3, INITIAL_CLEANERS, INITIAL_SHIFTS);

    expect(results.every((r) => r.tier === 'blocked')).toBe(true);
  });

  it('laskee KPI-mittarit ja päivän tunnit oikein poikkeustilanteessa', () => {
    const shiftsAfterSick = INITIAL_SHIFTS.map((s) =>
      s.cleanerId === 'c1' ? { ...s, status: 'needs_cover' as const } : s
    );

    const kpis = computeDailyKPIs(INITIAL_CLEANERS, shiftsAfterSick);
    expect(kpis.totalShifts).toBe(12);
    expect(kpis.mannedShifts).toBe(9);
    expect(kpis.openExceptionsCount).toBe(3);
    expect(kpis.overtimeRiskCount).toBe(0);
    expect(getCleanerDailyHours('c1', shiftsAfterSick)).toBe(0);
  });
});
