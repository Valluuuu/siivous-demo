import { describe, expect, it } from 'vitest';
import {
  buildBaselineSnapshot,
  siivoOpsReducer,
  type SiivoOpsState,
} from './siivoOpsReducer';

function createBaselineState(): SiivoOpsState {
  return {
    ...buildBaselineSnapshot(),
    previousSnapshot: null,
  };
}

describe('siivoOpsReducer – poikkeustilanteet ja työnkulut', () => {
  it('laukaisee klo 07:15 demotilanteen ja siirtää Aino Mäkisen 3 vuoroa kriittiseksi', () => {
    const initial = createBaselineState();
    const afterDemo = siivoOpsReducer(initial, { type: 'TRIGGER_DEMO_0715' });

    const aino = afterDemo.cleaners.find((c) => c.id === 'c1');
    expect(aino?.status).toBe('sick');

    const needsCover = afterDemo.shifts.filter((s) => s.status === 'needs_cover');
    expect(needsCover).toHaveLength(3);
    expect(afterDemo.logs[0].timestamp).toBe('07:15');
    expect(afterDemo.logs[0].category).toBe('absence');
  });

  it('kiinnittää sijaisen, säilyttää tuurausmerkinnän ja kirjaa ylityöpoikkeuksen lokiin', () => {
    const afterDemo = siivoOpsReducer(createBaselineState(), {
      type: 'TRIGGER_DEMO_0715',
    });

    const afterAssign = siivoOpsReducer(afterDemo, {
      type: 'ASSIGN_SUBSTITUTE',
      shiftId: 's2',
      cleanerId: 'c3',
      startHour: 10.5,
      endHour: 13.0,
      isOvertime: true,
      overtimeHours: 1,
      score: 60,
    });

    const s2 = afterAssign.shifts.find((s) => s.id === 's2');
    expect(s2?.cleanerId).toBe('c3');
    expect(s2?.status).toBe('scheduled');
    expect(s2?.isSubstituteAssigned).toBe(true);
    expect(s2?.overtimeApproved).toBe(true);
    expect(afterAssign.logs[0].category).toBe('overtime');
  });

  it('eskaloi miehittämättömän vuoron asiakasvahvistukseen ja tukee kumoamista', () => {
    const afterDemo = siivoOpsReducer(createBaselineState(), {
      type: 'TRIGGER_DEMO_0715',
    });

    const afterEscalate = siivoOpsReducer(afterDemo, {
      type: 'ESCALATE_SHIFT',
      shiftId: 's3',
      reason: 'Kaikki pätevät sijaiset varattu',
      proposedNote: 'Siirretään huomiselle klo 08:00',
    });

    const s3 = afterEscalate.shifts.find((s) => s.id === 's3');
    expect(s3?.status).toBe('waiting_customer');
    expect(s3?.escalationReason).toBe('Kaikki pätevät sijaiset varattu');
    expect(afterEscalate.logs[0].category).toBe('escalation');

    const undone = siivoOpsReducer(afterEscalate, { type: 'UNDO_LAST' });
    expect(undone.shifts.find((s) => s.id === 's3')?.status).toBe('needs_cover');
  });

  it('lisää uuden pikavuoron ja etenee tilasta Suunniteltu -> Käynnissä -> Valmis', () => {
    const initial = createBaselineState();
    const afterAdd = siivoOpsReducer(initial, {
      type: 'ADD_QUICK_SHIFT',
      input: {
        siteCode: 'Pikakohde #999',
        district: 'Kamppi',
        area: 'Helsinki',
        startHour: 14.0,
        endHour: 16.0,
        priority: 'korkea',
        requirements: {
          car: false,
          key: false,
          allergySite: false,
          pets: false,
          windowWash: false,
        },
        cleanerId: 'c2',
      },
    });

    const added = afterAdd.shifts.find((s) => s.siteCode === 'Pikakohde #999');
    expect(added).toBeDefined();
    expect(added?.status).toBe('scheduled');

    const inProgress = siivoOpsReducer(afterAdd, {
      type: 'ADVANCE_SHIFT_STATUS',
      shiftId: added!.id,
      nextStatus: 'in_progress',
    });
    expect(
      inProgress.shifts.find((s) => s.id === added!.id)?.status
    ).toBe('in_progress');

    const completed = siivoOpsReducer(inProgress, {
      type: 'ADVANCE_SHIFT_STATUS',
      shiftId: added!.id,
      nextStatus: 'completed',
    });
    expect(
      completed.shifts.find((s) => s.id === added!.id)?.status
    ).toBe('completed');
  });
});
