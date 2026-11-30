import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  HeartHandshake,
  XCircle,
} from 'lucide-react';
import type { RequestStatus } from '../types';

interface StatusBadgeProps {
  status: RequestStatus | 'declined';
  size?: 'sm' | 'md';
  labelOverride?: string;
}

const STATUS_STYLES: Record<
  string,
  {
    label: string;
    classes: string;
    Icon: typeof Clock;
  }
> = {
  pending: {
    label: 'Pending',
    classes: 'bg-amber-50 text-amber-800 border-amber-300',
    Icon: Clock,
  },
  accepted: {
    label: 'Accepted',
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-300',
    Icon: CheckCircle2,
  },
  rejected: {
    label: 'Rejected',
    classes: 'bg-[#FCEBED] text-[#C91F37] border-[#F5C2C7]',
    Icon: XCircle,
  },
  declined: {
    label: 'Rejected',
    classes: 'bg-[#FCEBED] text-[#C91F37] border-[#F5C2C7]',
    Icon: XCircle,
  },
  cancelled: {
    label: 'Cancelled',
    classes: 'bg-orange-50 text-orange-800 border-orange-300',
    Icon: Ban,
  },
  completed: {
    label: 'Completed',
    classes: 'bg-blue-600 text-white border-blue-600',
    Icon: HeartHandshake,
  },
  failed: {
    label: 'Failed',
    classes: 'bg-rose-950 text-rose-50 border-rose-950',
    Icon: AlertTriangle,
  },
};

export function StatusBadge({ status, size = 'sm', labelOverride }: StatusBadgeProps) {
  const cfg = STATUS_STYLES[status] ?? STATUS_STYLES.pending;
  const { Icon } = cfg;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border font-semibold whitespace-nowrap ${
        size === 'md' ? 'px-3 py-1 text-xs' : 'px-2.5 py-0.5 text-xs'
      } ${cfg.classes}`}
    >
      <Icon className={size === 'md' ? 'w-3.5 h-3.5 shrink-0' : 'w-3 h-3 shrink-0'} aria-hidden="true" />
      {labelOverride ?? cfg.label}
    </span>
  );
}
