import type { Conversation } from '@/types';

/** Mirrors SLA_TARGET_HOURS in backend/src/services/dashboard.service.ts. */
export const SLA_TARGET_HOURS = 4;

const MINUTE_MS = 60_000;
const HOUR_MINUTES = 60;
const DAY_MINUTES = 24 * HOUR_MINUTES;

/** A conversation waits on us when it is still open and the customer spoke last. */
export function isAwaitingReply(conversation: Pick<Conversation, 'status' | 'lastMessageDirection'>): boolean {
  return conversation.status !== 'RESOLVED' && conversation.lastMessageDirection === 'INBOUND';
}

export function minutesSince(iso: string, now: number): number {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return 0;
  return Math.max(0, Math.floor((now - then) / MINUTE_MS));
}

/** Compact Indonesian duration: 4m, 2j 10m, 3h (menit, jam, hari). */
export function formatWaiting(minutes: number): string {
  if (minutes < 1) return 'baru';
  if (minutes < HOUR_MINUTES) return `${minutes}m`;
  if (minutes < DAY_MINUTES) {
    const hours = Math.floor(minutes / HOUR_MINUTES);
    const rest = minutes % HOUR_MINUTES;
    return rest > 0 && hours < 10 ? `${hours}j ${rest}m` : `${hours}j`;
  }
  return `${Math.floor(minutes / DAY_MINUTES)}h`;
}

export function isPastSla(minutes: number, targetHours: number = SLA_TARGET_HOURS): boolean {
  return minutes >= targetHours * HOUR_MINUTES;
}
