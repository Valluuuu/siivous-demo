import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Car,
  CheckCircle2,
  Clock,
  Grid2x2,
  Hourglass,
  KeyRound,
  MapPin,
  PawPrint,
  PlayCircle,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type {
  Area,
  Capability,
  CustomerPriority,
  ShiftRequirements,
  ShiftStatus,
} from '../types/domain';

interface ShiftStatusConfig {
  label: string;
  shortLabel: string;
  className: string;
  Icon: typeof Clock;
}

const SHIFT_STATUS_MAP: Record<ShiftStatus, ShiftStatusConfig> = {
  scheduled: {
    label: 'Suunniteltu',
    shortLabel: 'Suunniteltu',
    className: 'border-slate-300 bg-slate-100 text-slate-800',
    Icon: Clock,
  },
  in_progress: {
    label: 'Käynnissä',
    shortLabel: 'Käynnissä',
    className: 'border-sky-300 bg-sky-50 text-sky-900',
    Icon: PlayCircle,
  },
  completed: {
    label: 'Valmis',
    shortLabel: 'Valmis',
    className: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    Icon: CheckCircle2,
  },
  needs_cover: {
    label: 'Kriittinen – vaatii sijaisen',
    shortLabel: 'Kriittinen',
    className: 'border-rose-400 bg-rose-50 text-rose-900',
    Icon: AlertTriangle,
  },
  waiting_customer: {
    label: 'Odottaa asiakasvahvistusta',
    shortLabel: 'Odottaa asiakasta',
    className: 'border-amber-400 bg-amber-50 text-amber-950',
    Icon: Hourglass,
  },
};

export function ShiftStatusBadge({
  status,
  compact = false,
}: {
  status: ShiftStatus;
  compact?: boolean;
}) {
  const cfg = SHIFT_STATUS_MAP[status];
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${cfg.className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{compact ? cfg.shortLabel : cfg.label}</span>
    </span>
  );
}

export function SubstituteTag() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-teal-300 bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-900">
      <UserCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>Tuuraus</span>
    </span>
  );
}

const PRIORITY_MAP: Record<
  CustomerPriority,
  { label: string; className: string; Icon: typeof AlertCircle | null }
> = {
  normaali: {
    label: 'Normaali',
    className: 'border-slate-200 bg-white text-slate-700',
    Icon: null,
  },
  korkea: {
    label: 'Korkea prioriteetti',
    className: 'border-amber-300 bg-amber-50 text-amber-950',
    Icon: ArrowUpRight,
  },
  kriittinen: {
    label: 'Kriittinen kohde',
    className: 'border-rose-300 bg-rose-50 text-rose-900',
    Icon: AlertCircle,
  },
};

export function PriorityBadge({ priority }: { priority: CustomerPriority }) {
  const cfg = PRIORITY_MAP[priority];
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${cfg.className}`}
    >
      {Icon && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      <span>{cfg.label}</span>
    </span>
  );
}

export function AreaBadge({ area }: { area: Area }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700">
      <MapPin className="h-3 w-3 shrink-0 text-slate-500" aria-hidden="true" />
      <span>{area}</span>
    </span>
  );
}

interface RequirementDescriptor {
  key: keyof ShiftRequirements;
  label: string;
  Icon: typeof Car;
}

const REQUIREMENT_DESCRIPTORS: RequirementDescriptor[] = [
  { key: 'car', label: 'Auto', Icon: Car },
  { key: 'key', label: 'Avain', Icon: KeyRound },
  { key: 'allergySite', label: 'Allergiakohde', Icon: Sparkles },
  { key: 'pets', label: 'Lemmikit', Icon: PawPrint },
  { key: 'windowWash', label: 'Ikkunapesu', Icon: Grid2x2 },
];

export function RequirementChipList({
  requirements,
}: {
  requirements: ShiftRequirements;
}) {
  const active = REQUIREMENT_DESCRIPTORS.filter((d) => requirements[d.key]);
  if (active.length === 0) {
    return (
      <span className="text-xs text-slate-500">Ei erityisvaatimuksia</span>
    );
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {active.map(({ key, label, Icon }) => (
        <span
          key={key}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-800"
        >
          <Icon className="h-3.5 w-3.5 shrink-0 text-slate-600" aria-hidden="true" />
          <span>{label}</span>
        </span>
      ))}
    </div>
  );
}

const CAPABILITY_DESCRIPTORS: {
  id: Capability;
  label: string;
  Icon: typeof Car;
}[] = [
  { id: 'auto', label: 'Auto', Icon: Car },
  { id: 'avain', label: 'Avain', Icon: KeyRound },
  { id: 'allergia', label: 'Allergia', Icon: Sparkles },
  { id: 'ikkunapesu', label: 'Ikkunapesu', Icon: Grid2x2 },
];

export function CapabilityChipList({
  capabilities,
}: {
  capabilities: Capability[];
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {CAPABILITY_DESCRIPTORS.filter((c) => capabilities.includes(c.id)).map(
        ({ id, label, Icon }) => (
          <span
            key={id}
            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-700"
          >
            <Icon className="h-3 w-3 shrink-0 text-slate-500" aria-hidden="true" />
            <span>{label}</span>
          </span>
        )
      )}
    </div>
  );
}
