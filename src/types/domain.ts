export type Area = 'Espoo' | 'Helsinki' | 'Vantaa';

export type Capability = 'auto' | 'avain' | 'allergia' | 'ikkunapesu';

export type CleanerStatus = 'active' | 'sick';

export interface Cleaner {
  id: string;
  name: string;
  phone: string;
  homeArea: Area;
  capabilities: Capability[];
  maxDailyHours: number;
  status: CleanerStatus;
}

export type ShiftStatus =
  | 'scheduled'
  | 'in_progress'
  | 'completed'
  | 'needs_cover'
  | 'waiting_customer';

export type CustomerPriority = 'normaali' | 'korkea' | 'kriittinen';

export interface ShiftRequirements {
  car: boolean;
  key: boolean;
  allergySite: boolean;
  pets: boolean;
  windowWash: boolean;
}

export interface Shift {
  id: string;
  siteCode: string;
  district: string;
  area: Area;
  startHour: number;
  endHour: number;
  requirements: ShiftRequirements;
  priority: CustomerPriority;
  notes?: string;
  cleanerId: string | null;
  originalCleanerId?: string | null;
  status: ShiftStatus;
  isSubstituteAssigned?: boolean;
  overtimeApproved?: boolean;
  escalationReason?: string;
  proposedRescheduleNote?: string;
}

export type AuditLogCategory =
  | 'system'
  | 'absence'
  | 'substitute'
  | 'overtime'
  | 'escalation'
  | 'shift_update'
  | 'quick_shift';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  category: AuditLogCategory;
  message: string;
  details?: string;
}

export type CandidateTier = 'ideal' | 'overtime_warning' | 'blocked';

export interface ScoreFactor {
  label: string;
  points: number;
  maxPoints: number;
}

export interface SubstituteCandidate {
  cleaner: Cleaner;
  tier: CandidateTier;
  score: number;
  currentHours: number;
  shiftDuration: number;
  projectedHours: number;
  overtimeHours: number;
  isCrossArea: boolean;
  hardBlockers: string[];
  softWarnings: string[];
  reasons: string[];
  summaryLine: string;
  scoreBreakdown: ScoreFactor[];
}

export interface DailyKPIs {
  mannedShifts: number;
  totalShifts: number;
  occupancyPercent: number;
  openExceptionsCount: number;
  waitingCustomerCount: number;
  totalPlannedHours: number;
  mannedHours: number;
  overtimeRiskCount: number;
  overtimeCleanerNames: string[];
}

export type StatusFilter =
  | 'all'
  | 'critical'
  | 'scheduled'
  | 'in_progress'
  | 'completed';

export type AreaFilter = 'all' | Area;
