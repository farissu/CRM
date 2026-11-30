import clsx from 'clsx';
import type { Role } from '@/types';
import { getRoleLabel } from '@/components/settings/settingsUtils';

interface RoleBadgeProps {
  role: Role;
  className?: string;
}

/** Quiet text badge. Only the super admin is marked in the accent. */
export default function RoleBadge({ role, className }: RoleBadgeProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center h-5 px-1.5 rounded text-[11px] leading-none font-medium border flex-shrink-0',
        role === 'SUPER_ADMIN'
          ? 'bg-accent-soft text-accent-strong border-accent/20'
          : 'bg-surface-raised text-ink-2 border-line',
        className,
      )}
    >
      {getRoleLabel(role)}
    </span>
  );
}
