import type { BroadcastDeliveryStatus, ContactSource } from '@/types';

const DATE_FORMAT: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };
const TIME_FORMAT: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' };

/** "27 Nov 2026" */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('id-ID', DATE_FORMAT);
}

/** "27 Nov 2026, 14.32" */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return `${date.toLocaleDateString('id-ID', DATE_FORMAT)}, ${date.toLocaleTimeString('id-ID', TIME_FORMAT)}`;
}

/** "14.32" today, otherwise the full date and time. */
export function formatExpiry(iso: string): string {
  const date = new Date(iso);
  const isToday = date.toDateString() === new Date().toDateString();
  return isToday ? date.toLocaleTimeString('id-ID', TIME_FORMAT) : formatDateTime(iso);
}

export const SOURCE_LABELS: Record<ContactSource, string> = {
  BROADCAST: 'Broadcast',
  CUSTOMER: 'Pelanggan chat duluan',
  AGENT: 'Tim chat duluan',
  UNKNOWN: 'Belum ada pesan',
};

export const BROADCAST_STATUS: Record<BroadcastDeliveryStatus, { label: string; className: string }> = {
  PENDING: { label: 'Antre', className: 'bg-surface-raised text-ink-2' },
  SENT: { label: 'Terkirim', className: 'bg-surface-raised text-ink-2' },
  DELIVERED: { label: 'Diterima', className: 'bg-accent-soft text-accent-deep' },
  READ: { label: 'Dibaca', className: 'bg-emerald-50 text-emerald-700' },
  FAILED: { label: 'Gagal', className: 'bg-red-50 text-red-700' },
};
