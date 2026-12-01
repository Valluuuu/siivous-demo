import {
  DEMO_SICK_CLEANER_ID,
  INITIAL_CLEANERS,
  INITIAL_LOGS,
  INITIAL_SHIFTS,
} from '../data/mockData';
import { formatHour, formatHoursFi } from '../engine/schedulingEngine';
import type {
  Area,
  AuditLogCategory,
  AuditLogEntry,
  Cleaner,
  CustomerPriority,
  Shift,
  ShiftRequirements,
  ShiftStatus,
} from '../types/domain';

export const STORAGE_KEY = 'siivoops_demo_state_v1';

export interface SiivoOpsSnapshot {
  cleaners: Cleaner[];
  shifts: Shift[];
  logs: AuditLogEntry[];
}

export interface SiivoOpsState extends SiivoOpsSnapshot {
  previousSnapshot: SiivoOpsSnapshot | null;
}

export interface NewQuickShiftInput {
  siteCode: string;
  district: string;
  area: Area;
  startHour: number;
  endHour: number;
  priority: CustomerPriority;
  requirements: ShiftRequirements;
  notes?: string;
  cleanerId: string | null;
  overtimeApproved?: boolean;
}

export type SiivoOpsAction =
  | { type: 'REPORT_SICK'; cleanerId: string; customTimestamp?: string }
  | { type: 'RECOVER_CLEANER'; cleanerId: string }
  | { type: 'TRIGGER_DEMO_0715' }
  | { type: 'FLAG_SHIFT_NEEDS_COVER'; shiftId: string }
  | {
      type: 'ASSIGN_SUBSTITUTE';
      shiftId: string;
      cleanerId: string;
      startHour: number;
      endHour: number;
      isOvertime: boolean;
      overtimeHours: number;
      score: number;
    }
  | {
      type: 'ESCALATE_SHIFT';
      shiftId: string;
      reason: string;
      proposedNote?: string;
      startHour?: number;
      endHour?: number;
    }
  | { type: 'ADVANCE_SHIFT_STATUS'; shiftId: string; nextStatus: ShiftStatus }
  | { type: 'ADD_QUICK_SHIFT'; input: NewQuickShiftInput }
  | { type: 'UNDO_LAST' }
  | { type: 'RESET_DEMO' };

function createLogId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `log-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function getCurrentTimeString(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function makeLog(
  category: AuditLogCategory,
  message: string,
  details?: string,
  timestamp?: string
): AuditLogEntry {
  return {
    id: createLogId(),
    timestamp: timestamp ?? getCurrentTimeString(),
    category,
    message,
    details,
  };
}

export function buildBaselineSnapshot(): SiivoOpsSnapshot {
  return {
    cleaners: INITIAL_CLEANERS.map((c) => ({
      ...c,
      capabilities: [...c.capabilities],
    })),
    shifts: INITIAL_SHIFTS.map((s) => ({
      ...s,
      requirements: { ...s.requirements },
    })),
    logs: INITIAL_LOGS.map((l) => ({ ...l })),
  };
}

export function loadInitialState(): SiivoOpsState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SiivoOpsSnapshot>;
      if (
        Array.isArray(parsed.cleaners) &&
        Array.isArray(parsed.shifts) &&
        Array.isArray(parsed.logs) &&
        parsed.cleaners.length > 0
      ) {
        return {
          cleaners: parsed.cleaners,
          shifts: parsed.shifts,
          logs: parsed.logs,
          previousSnapshot: null,
        };
      }
    }
  } catch {
    // Ignore invalid localStorage payload and fall back to defaults
  }

  return {
    ...buildBaselineSnapshot(),
    previousSnapshot: null,
  };
}

function snapshotOf(state: SiivoOpsState): SiivoOpsSnapshot {
  return {
    cleaners: state.cleaners,
    shifts: state.shifts,
    logs: state.logs,
  };
}

function applySickLeave(
  snapshot: SiivoOpsSnapshot,
  cleanerId: string,
  customTimestamp?: string
): { next: SiivoOpsSnapshot; changed: boolean } {
  const cleaner = snapshot.cleaners.find((c) => c.id === cleanerId);
  if (!cleaner || cleaner.status === 'sick') {
    return { next: snapshot, changed: false };
  }

  let affectedCount = 0;
  const updatedCleaners = snapshot.cleaners.map((c) =>
    c.id === cleanerId ? { ...c, status: 'sick' as const } : c
  );

  const updatedShifts = snapshot.shifts.map((shift) => {
    if (shift.cleanerId === cleanerId && shift.status !== 'completed') {
      affectedCount += 1;
      return {
        ...shift,
        status: 'needs_cover' as const,
        originalCleanerId: shift.originalCleanerId ?? cleanerId,
      };
    }
    return shift;
  });

  const entry = makeLog(
    'absence',
    `${cleaner.name} ilmoitti sairauspoissaolosta – ${affectedCount} ${affectedCount === 1 ? 'vuoro' : 'vuoroa'} siirretty kriittiseksi.`,
    affectedCount > 0
      ? `Alue: ${cleaner.homeArea}. Avoimet vuorot vaativat sijaisen.`
      : 'Ei avoimia kesken olevia vuoroja.',
    customTimestamp
  );

  return {
    changed: true,
    next: {
      cleaners: updatedCleaners,
      shifts: updatedShifts,
      logs: [entry, ...snapshot.logs],
    },
  };
}

export function siivoOpsReducer(
  state: SiivoOpsState,
  action: SiivoOpsAction
): SiivoOpsState {
  switch (action.type) {
    case 'REPORT_SICK': {
      const { next, changed } = applySickLeave(
        snapshotOf(state),
        action.cleanerId,
        action.customTimestamp
      );
      if (!changed) return state;
      return { ...next, previousSnapshot: snapshotOf(state) };
    }

    case 'RECOVER_CLEANER': {
      const cleaner = state.cleaners.find((c) => c.id === action.cleanerId);
      if (!cleaner || cleaner.status === 'active') return state;

      let restoredCount = 0;
      const updatedCleaners = state.cleaners.map((c) =>
        c.id === action.cleanerId ? { ...c, status: 'active' as const } : c
      );
      const updatedShifts = state.shifts.map((shift) => {
        if (
          shift.cleanerId === action.cleanerId &&
          (shift.status === 'needs_cover' || shift.status === 'waiting_customer')
        ) {
          restoredCount += 1;
          return {
            ...shift,
            status: 'scheduled' as const,
            escalationReason: undefined,
            proposedRescheduleNote: undefined,
          };
        }
        return shift;
      });

      const entry = makeLog(
        'absence',
        `${cleaner.name} palautettu aktiiviseksi työntekijäksi.`,
        restoredCount > 0
          ? `${restoredCount} avointa vuoroa palautettu suunnitelluksi.`
          : undefined
      );

      return {
        cleaners: updatedCleaners,
        shifts: updatedShifts,
        logs: [entry, ...state.logs],
        previousSnapshot: snapshotOf(state),
      };
    }

    case 'TRIGGER_DEMO_0715': {
      const baseline = buildBaselineSnapshot();
      const { next } = applySickLeave(
        baseline,
        DEMO_SICK_CLEANER_ID,
        '07:15'
      );
      return {
        ...next,
        previousSnapshot: snapshotOf(state),
      };
    }

    case 'FLAG_SHIFT_NEEDS_COVER': {
      const shift = state.shifts.find((s) => s.id === action.shiftId);
      if (!shift) return state;

      const updatedShifts = state.shifts.map((s) =>
        s.id === action.shiftId
          ? {
              ...s,
              status: 'needs_cover' as const,
              originalCleanerId: s.originalCleanerId ?? s.cleanerId,
            }
          : s
      );

      const entry = makeLog(
        'absence',
        `Vuoro ${shift.siteCode} (${shift.district}) siirretty sijaishakuun.`,
        `Aika: ${formatHour(shift.startHour)}–${formatHour(shift.endHour)}.`
      );

      return {
        ...state,
        shifts: updatedShifts,
        logs: [entry, ...state.logs],
        previousSnapshot: snapshotOf(state),
      };
    }

    case 'ASSIGN_SUBSTITUTE': {
      const shift = state.shifts.find((s) => s.id === action.shiftId);
      const substitute = state.cleaners.find((c) => c.id === action.cleanerId);
      if (!shift || !substitute) return state;

      const timeChanged =
        action.startHour !== shift.startHour || action.endHour !== shift.endHour;

      const updatedShifts = state.shifts.map((s) =>
        s.id === action.shiftId
          ? {
              ...s,
              cleanerId: action.cleanerId,
              originalCleanerId: s.originalCleanerId ?? s.cleanerId,
              startHour: action.startHour,
              endHour: action.endHour,
              status: 'scheduled' as const,
              isSubstituteAssigned: true,
              overtimeApproved: action.isOvertime,
              escalationReason: undefined,
              proposedRescheduleNote: undefined,
            }
          : s
      );

      const timeInfo = timeChanged
        ? ` • Uusi aika ${formatHour(action.startHour)}–${formatHour(action.endHour)}`
        : '';
      const overtimeInfo = action.isOvertime
        ? ` • Ylityöpoikkeus vahvistettu (+${formatHoursFi(action.overtimeHours)} h)`
        : '';

      const entry = makeLog(
        action.isOvertime ? 'overtime' : 'substitute',
        `Sijainen kiinnitetty: ${shift.siteCode} → ${substitute.name}`,
        `Soveltuvuus ${action.score}/100 p${timeInfo}${overtimeInfo}`
      );

      return {
        ...state,
        shifts: updatedShifts,
        logs: [entry, ...state.logs],
        previousSnapshot: snapshotOf(state),
      };
    }

    case 'ESCALATE_SHIFT': {
      const shift = state.shifts.find((s) => s.id === action.shiftId);
      if (!shift) return state;

      const nextStart = action.startHour ?? shift.startHour;
      const nextEnd = action.endHour ?? shift.endHour;

      const updatedShifts = state.shifts.map((s) =>
        s.id === action.shiftId
          ? {
              ...s,
              startHour: nextStart,
              endHour: nextEnd,
              status: 'waiting_customer' as const,
              escalationReason: action.reason,
              proposedRescheduleNote: action.proposedNote,
            }
          : s
      );

      const noteText = action.proposedNote
        ? ` • Ehdotus: ${action.proposedNote}`
        : '';
      const entry = makeLog(
        'escalation',
        `Eskaloitu asiakasvahvistukseen: ${shift.siteCode} (${shift.district})`,
        `Syy: ${action.reason}${noteText}`
      );

      return {
        ...state,
        shifts: updatedShifts,
        logs: [entry, ...state.logs],
        previousSnapshot: snapshotOf(state),
      };
    }

    case 'ADVANCE_SHIFT_STATUS': {
      const shift = state.shifts.find((s) => s.id === action.shiftId);
      if (!shift || shift.status === action.nextStatus) return state;

      const statusLabels: Record<ShiftStatus, string> = {
        scheduled: 'Suunniteltu',
        in_progress: 'Käynnissä',
        completed: 'Valmis',
        needs_cover: 'Kriittinen – vaatii sijaisen',
        waiting_customer: 'Odottaa asiakasvahvistusta',
      };

      const updatedShifts = state.shifts.map((s) =>
        s.id === action.shiftId ? { ...s, status: action.nextStatus } : s
      );

      const entry = makeLog(
        'shift_update',
        `Vuoron ${shift.siteCode} tila päivitetty: ${statusLabels[action.nextStatus]}.`
      );

      return {
        ...state,
        shifts: updatedShifts,
        logs: [entry, ...state.logs],
        previousSnapshot: snapshotOf(state),
      };
    }

    case 'ADD_QUICK_SHIFT': {
      const { input } = action;
      const cleaner = input.cleanerId
        ? state.cleaners.find((c) => c.id === input.cleanerId)
        : null;

      const newShift: Shift = {
        id: `s-${Date.now().toString(36)}`,
        siteCode: input.siteCode.trim(),
        district: input.district.trim(),
        area: input.area,
        startHour: input.startHour,
        endHour: input.endHour,
        priority: input.priority,
        requirements: { ...input.requirements },
        notes: input.notes?.trim() || undefined,
        cleanerId: cleaner ? cleaner.id : null,
        status: cleaner ? 'scheduled' : 'needs_cover',
        overtimeApproved: input.overtimeApproved,
      };

      const entry = makeLog(
        'quick_shift',
        `Pikavuoro lisätty: ${newShift.siteCode} (${newShift.area}, ${formatHour(newShift.startHour)}–${formatHour(newShift.endHour)})`,
        cleaner
          ? `Osoitettu työntekijälle ${cleaner.name}${input.overtimeApproved ? ' (ylityö vahvistettu)' : ''}.`
          : 'Jätetty avoimeksi – siirretty poikkeusjonoon.'
      );

      return {
        ...state,
        shifts: [...state.shifts, newShift],
        logs: [entry, ...state.logs],
        previousSnapshot: snapshotOf(state),
      };
    }

    case 'UNDO_LAST': {
      if (!state.previousSnapshot) return state;
      return {
        ...state.previousSnapshot,
        previousSnapshot: null,
      };
    }

    case 'RESET_DEMO': {
      const baseline = buildBaselineSnapshot();
      const resetLog = makeLog(
        'system',
        'Demotiedot palautettu aamuvuoron alkutilaan.',
        'Paikallinen selainmuisti (localStorage) nollattu.'
      );
      return {
        cleaners: baseline.cleaners,
        shifts: baseline.shifts,
        logs: [resetLog, ...baseline.logs],
        previousSnapshot: null,
      };
    }

    default:
      return state;
  }
}
