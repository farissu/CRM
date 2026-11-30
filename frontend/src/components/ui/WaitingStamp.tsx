'use client';

import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { formatWaiting, isPastSla, minutesSince, SLA_TARGET_HOURS } from '@/lib/waiting';

const TICK_MS = 60_000;

interface WaitingStampProps {
  /** ISO time the customer's unanswered message arrived. */
  since: string;
  targetHours?: number;
  className?: string;
}

/**
 * Waku's signature: how long a customer has been waiting on us, in mono.
 * Quiet while inside the SLA, red once it is past it.
 */
export default function WaitingStamp({ since, targetHours = SLA_TARGET_HOURS, className }: WaitingStampProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(id);
  }, []);

  const minutes = minutesSince(since, now);
  const isLate = isPastSla(minutes, targetHours);

  return (
    <span
      className={clsx(
        'inline-flex items-center h-5 px-1.5 rounded-md font-mono text-[11px] leading-4 tnum whitespace-nowrap',
        isLate ? 'bg-red-50 text-red-700' : 'bg-accent-soft text-accent-deep',
        className,
      )}
      title={isLate ? `Menunggu balasan, lewat SLA ${targetHours} jam` : 'Menunggu balasan'}
    >
      {formatWaiting(minutes)}
    </span>
  );
}
