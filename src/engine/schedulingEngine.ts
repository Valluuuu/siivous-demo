import type {
  CandidateTier,
  Cleaner,
  DailyKPIs,
  ScoreFactor,
  Shift,
  SubstituteCandidate,
} from '../types/domain';

export const TRAVEL_BUFFER_MINUTES = 30;
export const TIMELINE_START_HOUR = 7;
export const TIMELINE_END_HOUR = 17;

/** Converts decimal hours (e.g. 7.5) to integer minutes to avoid float rounding issues. */
export function toMinutes(hour: number): number {
  return Math.round(hour * 60);
}

/** Formats decimal hours (e.g. 7.5 -> "07:30"). */
export function formatHour(hour: number): string {
  const totalMinutes = toMinutes(hour);
  const wholeHours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(wholeHours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/** Formats duration or daily hours with Finnish decimal comma (e.g. 7 -> "7,0", 2.25 -> "2,25"). */
export function formatHoursFi(hours: number): string {
  const rounded = Math.round(hours * 100) / 100;
  const decimals = Math.round(rounded * 100) % 10 === 0 ? 1 : 2;
  return rounded.toFixed(decimals).replace('.', ',');
}

/** Returns shifts actively assigned to a cleaner (excluding open/escalated shifts). */
export function getActiveCleanerShifts(
  cleanerId: string,
  allShifts: Shift[],
  excludeShiftId?: string
): Shift[] {
  return allShifts
    .filter(
      (shift) =>
        shift.cleanerId === cleanerId &&
        shift.status !== 'needs_cover' &&
        shift.status !== 'waiting_customer' &&
        shift.id !== excludeShiftId
    )
    .sort((a, b) => a.startHour - b.startHour);
}

/** Computes total daily scheduled hours for a cleaner. */
export function getCleanerDailyHours(
  cleanerId: string,
  allShifts: Shift[],
  excludeShiftId?: string
): number {
  const sum = getActiveCleanerShifts(cleanerId, allShifts, excludeShiftId).reduce(
    (acc, shift) => acc + (shift.endHour - shift.startHour),
    0
  );
  return Math.round(sum * 100) / 100;
}

export interface TimeConflictResult {
  hasConflict: boolean;
  type: 'overlap' | 'travel_buffer' | null;
  message: string | null;
}

/**
 * Checks whether assigning targetShift conflicts with existingShift.
 * Applies a 30-minute travel buffer only between different areas (Espoo/Helsinki/Vantaa).
 */
export function checkTimeConflict(
  targetShift: Shift,
  existingShift: Shift
): TimeConflictResult {
  const tStart = toMinutes(targetShift.startHour);
  const tEnd = toMinutes(targetShift.endHour);
  const eStart = toMinutes(existingShift.startHour);
  const eEnd = toMinutes(existingShift.endHour);

  const directOverlap = tStart < eEnd && tEnd > eStart;
  if (directOverlap) {
    return {
      hasConflict: true,
      type: 'overlap',
      message: `Päällekkäinen vuoro: ${existingShift.siteCode} (${formatHour(existingShift.startHour)}–${formatHour(existingShift.endHour)})`,
    };
  }

  if (existingShift.area !== targetShift.area) {
    const violatesTravelBuffer =
      tStart < eEnd + TRAVEL_BUFFER_MINUTES &&
      tEnd + TRAVEL_BUFFER_MINUTES > eStart;

    if (violatesTravelBuffer) {
      return {
        hasConflict: true,
        type: 'travel_buffer',
        message: `Siirtymäaika alle 30 min eri alueiden välillä (${existingShift.area} → ${targetShift.area}, vuoro ${formatHour(existingShift.startHour)}–${formatHour(existingShift.endHour)})`,
      };
    }
  }

  return { hasConflict: false, type: null, message: null };
}

/** Checks mandatory operational requirements against cleaner capabilities. */
export function checkMandatoryRequirements(
  targetShift: Shift,
  cleaner: Cleaner
): string[] {
  const missing: string[] = [];

  if (targetShift.requirements.car && !cleaner.capabilities.includes('auto')) {
    missing.push('Puuttuu auto (kohde vaatii auton)');
  }
  if (targetShift.requirements.key && !cleaner.capabilities.includes('avain')) {
    missing.push('Puuttuu avainhallintaoikeus (yleisavain)');
  }
  if (
    targetShift.requirements.windowWash &&
    !cleaner.capabilities.includes('ikkunapesu')
  ) {
    missing.push('Puuttuu ikkunapesupätevyys');
  }

  return missing;
}

/** Evaluates a single cleaner's suitability, blockers, warnings, and 0–100 score for a shift. */
export function evaluateSubstituteCandidate(
  targetShift: Shift,
  cleaner: Cleaner,
  allShifts: Shift[]
): SubstituteCandidate {
  const hardBlockers: string[] = [];
  const softWarnings: string[] = [];
  const reasons: string[] = [];

  if (cleaner.status === 'sick') {
    hardBlockers.push('Työntekijä on sairauspoissaololla');
  }

  hardBlockers.push(...checkMandatoryRequirements(targetShift, cleaner));

  const cleanerShifts = getActiveCleanerShifts(
    cleaner.id,
    allShifts,
    targetShift.id
  );

  for (const existing of cleanerShifts) {
    const conflict = checkTimeConflict(targetShift, existing);
    if (conflict.hasConflict && conflict.message) {
      hardBlockers.push(conflict.message);
    }
  }

  const shiftDuration =
    Math.round((targetShift.endHour - targetShift.startHour) * 100) / 100;
  const currentHours = getCleanerDailyHours(
    cleaner.id,
    allShifts,
    targetShift.id
  );
  const projectedHours = Math.round((currentHours + shiftDuration) * 100) / 100;
  const overtimeHours =
    projectedHours > cleaner.maxDailyHours
      ? Math.round((projectedHours - cleaner.maxDailyHours) * 100) / 100
      : 0;

  const isCrossArea = cleaner.homeArea !== targetShift.area;
  const worksInTargetAreaToday = cleanerShifts.some(
    (s) => s.area === targetShift.area
  );

  if (overtimeHours > 0) {
    softWarnings.push(
      `Ylittää ${formatHoursFi(cleaner.maxDailyHours)} h rajan (+${formatHoursFi(overtimeHours)} h) – vaatii työnjohtajan vahvistuksen`
    );
  }

  if (isCrossArea) {
    softWarnings.push(
      `Aluevaihdos: kotialue ${cleaner.homeArea} → ${targetShift.area} (väh. 30 min siirtymä huomioitu)`
    );
  }

  let score = 0;
  const scoreBreakdown: ScoreFactor[] = [];

  if (hardBlockers.length === 0) {
    // 1. Area & travel match (max 35 pts)
    let areaPoints = 10;
    let areaLabel = `Aluevaihdos (${cleaner.homeArea} → ${targetShift.area})`;
    if (!isCrossArea) {
      areaPoints = 35;
      areaLabel = `Sama kotialue (${targetShift.area})`;
    } else if (worksInTargetAreaToday) {
      areaPoints = 22;
      areaLabel = `Jo kohteessa alueella ${targetShift.area}`;
    }
    scoreBreakdown.push({ label: areaLabel, points: areaPoints, maxPoints: 35 });

    // 2. Daily capacity margin (max 40 pts)
    let capacityPoints = 0;
    let capacityLabel = `Ylittää ${formatHoursFi(cleaner.maxDailyHours)} h työaikarajan`;
    if (overtimeHours === 0) {
      const remainingAfter = Math.max(0, cleaner.maxDailyHours - projectedHours);
      capacityPoints =
        25 + Math.round((remainingAfter / cleaner.maxDailyHours) * 15);
      capacityLabel = `Työaikakapasiteetti (${formatHoursFi(projectedHours)} / ${formatHoursFi(cleaner.maxDailyHours)} h)`;
    }
    scoreBreakdown.push({
      label: capacityLabel,
      points: capacityPoints,
      maxPoints: 40,
    });

    // 3. Skill & site profile match (max 25 pts)
    let profilePoints: number;
    let profileLabel: string;
    if (targetShift.requirements.allergySite) {
      if (cleaner.capabilities.includes('allergia')) {
        profilePoints = 25;
        profileLabel = 'Allergiasiivousosaaminen vastaa kohdetta';
      } else {
        profilePoints = 12;
        profileLabel = 'Allergiakohde: ei erillistä allergiamerkintää profiilissa';
        softWarnings.push(
          'Kohteessa allergiamerkintä – varmista hajusteettomat aineet'
        );
      }
    } else {
      profilePoints = 25;
      profileLabel = 'Osaamisprofiili täsmää kohteeseen';
    }
    scoreBreakdown.push({
      label: profileLabel,
      points: profilePoints,
      maxPoints: 25,
    });

    score = Math.min(100, areaPoints + capacityPoints + profilePoints);

    // Human-readable reasoning lines
    reasons.push(
      !isCrossArea
        ? `Sama alue (${targetShift.area})`
        : worksInTargetAreaToday
          ? `Alueella ${targetShift.area} tänään (kotialue ${cleaner.homeArea})`
          : `Eri kotialue (${cleaner.homeArea} → ${targetShift.area})`
    );
    reasons.push('Ei päällekkäisyyttä');
    reasons.push(
      `Päivän tunnit tämän jälkeen ${formatHoursFi(projectedHours)} / ${formatHoursFi(cleaner.maxDailyHours)} h`
    );
    if (
      targetShift.requirements.allergySite &&
      cleaner.capabilities.includes('allergia')
    ) {
      reasons.push('Allergiakohde-osaaminen');
    }
    if (
      targetShift.requirements.windowWash &&
      cleaner.capabilities.includes('ikkunapesu')
    ) {
      reasons.push('Ikkunapesupätevyys');
    }
  }

  const tier: CandidateTier =
    hardBlockers.length > 0
      ? 'blocked'
      : overtimeHours > 0
        ? 'overtime_warning'
        : 'ideal';

  const summaryLine =
    hardBlockers.length > 0
      ? hardBlockers.join(' • ')
      : reasons.slice(0, 3).join(' • ');

  return {
    cleaner,
    tier,
    score,
    currentHours,
    shiftDuration,
    projectedHours,
    overtimeHours,
    isCrossArea,
    hardBlockers,
    softWarnings,
    reasons,
    summaryLine,
    scoreBreakdown,
  };
}

const TIER_RANK: Record<CandidateTier, number> = {
  ideal: 0,
  overtime_warning: 1,
  blocked: 2,
};

/** Evaluates and ranks all eligible and blocked substitute candidates for a shift. */
export function findSubstitutes(
  targetShift: Shift,
  cleaners: Cleaner[],
  allShifts: Shift[]
): SubstituteCandidate[] {
  const candidates = cleaners
    .filter((cleaner) => cleaner.id !== targetShift.cleanerId)
    .map((cleaner) =>
      evaluateSubstituteCandidate(targetShift, cleaner, allShifts)
    );

  return candidates.sort((a, b) => {
    if (TIER_RANK[a.tier] !== TIER_RANK[b.tier]) {
      return TIER_RANK[a.tier] - TIER_RANK[b.tier];
    }
    if (a.tier !== 'blocked') {
      if (b.score !== a.score) return b.score - a.score;
      if (a.projectedHours !== b.projectedHours) {
        return a.projectedHours - b.projectedHours;
      }
      return a.cleaner.name.localeCompare(b.cleaner.name, 'fi');
    }
    // Sort blocked candidates: non-sick first, fewer blockers first
    const aSick = a.cleaner.status === 'sick' ? 1 : 0;
    const bSick = b.cleaner.status === 'sick' ? 1 : 0;
    if (aSick !== bSick) return aSick - bSick;
    if (a.hardBlockers.length !== b.hardBlockers.length) {
      return a.hardBlockers.length - b.hardBlockers.length;
    }
    return a.cleaner.name.localeCompare(b.cleaner.name, 'fi');
  });
}

/** Computes real-time KPI metrics for the dashboard header. */
export function computeDailyKPIs(
  cleaners: Cleaner[],
  shifts: Shift[]
): DailyKPIs {
  const totalShifts = shifts.length;
  const mannedList = shifts.filter(
    (s) =>
      s.cleanerId !== null &&
      s.status !== 'needs_cover' &&
      s.status !== 'waiting_customer'
  );
  const mannedShifts = mannedList.length;
  const occupancyPercent =
    totalShifts > 0 ? Math.round((mannedShifts / totalShifts) * 100) : 100;

  const openExceptionsCount = shifts.filter(
    (s) => s.status === 'needs_cover'
  ).length;
  const waitingCustomerCount = shifts.filter(
    (s) => s.status === 'waiting_customer'
  ).length;

  const totalPlannedHours =
    Math.round(
      shifts.reduce((sum, s) => sum + (s.endHour - s.startHour), 0) * 100
    ) / 100;
  const mannedHours =
    Math.round(
      mannedList.reduce((sum, s) => sum + (s.endHour - s.startHour), 0) * 100
    ) / 100;

  const overtimeCleanerNames = cleaners
    .filter((c) => getCleanerDailyHours(c.id, shifts) > c.maxDailyHours)
    .map((c) => c.name);

  return {
    mannedShifts,
    totalShifts,
    occupancyPercent,
    openExceptionsCount,
    waitingCustomerCount,
    totalPlannedHours,
    mannedHours,
    overtimeRiskCount: overtimeCleanerNames.length,
    overtimeCleanerNames,
  };
}
