'use client';

import React from 'react';
import clsx from 'clsx';
import { Check, ChevronLeft } from 'lucide-react';
import type { BroadcastRecipientStatus, BroadcastStatus, TemplateStatus } from '@/types';

// Shared building blocks for the broadcast screens, so every table, form and wizard
// uses the same quiet controls instead of re-typing them per file.

export const ICON_STROKE = 1.5;

export const LABEL_CLASS = 'block text-sm font-medium text-ink-2 mb-1.5';
export const HINT_CLASS = 'text-xs text-ink-3 mt-1';
const FIELD_BASE =
  'w-full rounded-lg border border-line bg-white text-sm text-ink placeholder:text-ink-3 transition-colors duration-150 ease-out focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 disabled:bg-surface-raised disabled:text-ink-2';
export const INPUT_CLASS = `${FIELD_BASE} h-9 px-3`;
export const TEXTAREA_CLASS = `${FIELD_BASE} px-3 py-2 resize-none`;
export const READONLY_FIELD_CLASS = 'w-full h-9 px-3 flex items-center rounded-lg border border-line bg-surface-raised text-sm text-ink-2';

const BUTTON_BASE =
  'inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg text-sm font-medium whitespace-nowrap transition-colors duration-150 ease-out disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]';
export const BTN_PRIMARY = `${BUTTON_BASE} bg-accent-strong bg-grad-button text-white hover:bg-[#36536e]`;
export const BTN_SECONDARY = `${BUTTON_BASE} bg-white text-ink border border-line hover:bg-surface-raised`;
export const BTN_GHOST =
  'inline-flex items-center gap-1.5 h-8 px-2 rounded-md text-sm font-medium text-accent-strong hover:bg-accent-soft transition-colors duration-150 ease-out disabled:opacity-50';
export const ICON_BUTTON =
  'inline-flex items-center justify-center w-8 h-8 rounded-md text-ink-3 hover:bg-surface-raised hover:text-ink transition-colors duration-150 ease-out disabled:opacity-40 disabled:cursor-not-allowed';

export const CARD_CLASS = 'bg-white rounded-xl border border-line';

/** Selectable option tile (radio cards, media type tiles). */
export function optionTileClass(isSelected: boolean): string {
  return clsx(
    'border rounded-lg cursor-pointer transition-colors duration-150 ease-out',
    isSelected ? 'border-accent bg-accent-soft' : 'border-line bg-white hover:bg-surface-page',
  );
}

// ── Tables ───────────────────────────────────────────────────────────────

export const TABLE_HEAD_ROW = 'bg-surface-page';
export const TH_CLASS = 'h-9 px-4 text-left text-xs font-medium text-ink-3 whitespace-nowrap';
export const TH_NUM_CLASS = 'h-9 px-4 text-right text-xs font-medium text-ink-3 whitespace-nowrap';
export const TR_CLASS = 'h-11 border-t border-line transition-colors duration-150 ease-out hover:bg-surface-page';
export const TD_CLASS = 'px-4 text-sm text-ink';
export const TD_MUTED_CLASS = 'px-4 text-sm text-ink-2';
export const TD_MONO_CLASS = 'px-4 font-mono text-xs tnum text-ink-2 whitespace-nowrap';
export const TD_NUM_CLASS = 'px-4 font-mono text-xs tnum text-ink-2 text-right';

// ── Status badges ────────────────────────────────────────────────────────

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'pending' | 'failed';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-surface-raised text-ink-2',
  accent: 'bg-accent-soft text-accent-strong',
  success: 'bg-green-50 text-green-700',
  pending: 'bg-amber-50 text-amber-700',
  failed: 'bg-red-50 text-red-700',
};

export function StatusBadge({ tone, children }: { tone: BadgeTone; children: React.ReactNode }) {
  return (
    <span className={clsx('inline-flex items-center h-5 px-1.5 rounded text-[11px] leading-none font-medium whitespace-nowrap', TONE_CLASSES[tone])}>
      {children}
    </span>
  );
}

interface StatusMeta {
  label: string;
  tone: BadgeTone;
}

export const BROADCAST_STATUS: Record<BroadcastStatus, StatusMeta> = {
  SCHEDULED: { label: 'Terjadwal', tone: 'neutral' },
  PREPARING: { label: 'Disiapkan', tone: 'pending' },
  ON_QUEUE: { label: 'Dalam antrean', tone: 'pending' },
  SENDING: { label: 'Mengirim', tone: 'accent' },
  FINISHED: { label: 'Selesai', tone: 'success' },
  UNFINISHED: { label: 'Belum selesai', tone: 'pending' },
  FAILED: { label: 'Gagal', tone: 'failed' },
  CANCELED: { label: 'Dibatalkan', tone: 'neutral' },
};

export const TEMPLATE_STATUS: Record<TemplateStatus, StatusMeta> = {
  APPROVED: { label: 'Disetujui', tone: 'success' },
  PENDING: { label: 'Ditinjau', tone: 'pending' },
  REJECTED: { label: 'Ditolak', tone: 'failed' },
  PAUSED: { label: 'Dijeda', tone: 'neutral' },
  DISABLED: { label: 'Nonaktif', tone: 'neutral' },
};

export const RECIPIENT_STATUS: Record<BroadcastRecipientStatus, StatusMeta> = {
  PENDING: { label: 'Menunggu', tone: 'pending' },
  SENT: { label: 'Terkirim', tone: 'neutral' },
  DELIVERED: { label: 'Diterima', tone: 'accent' },
  READ: { label: 'Dibaca', tone: 'success' },
  FAILED: { label: 'Gagal', tone: 'failed' },
};

export const QUALITY_STATUS: Record<string, StatusMeta> = {
  GREEN: { label: 'Tinggi', tone: 'success' },
  YELLOW: { label: 'Sedang', tone: 'pending' },
  RED: { label: 'Rendah', tone: 'failed' },
  UNKNOWN: { label: 'Belum dinilai', tone: 'neutral' },
};

export const LANGUAGE_LABELS: Record<string, string> = {
  id: 'Bahasa Indonesia',
  en_US: 'Inggris (AS)',
  en: 'Inggris',
};

/** Meta's own category names (MARKETING → Marketing). */
export function formatCategory(category: string): string {
  return category.charAt(0) + category.slice(1).toLowerCase();
}

// ── Layout pieces ────────────────────────────────────────────────────────

/** A view inside the broadcast area: page header on top, scrolling body below. */
export function ViewShell({ header, children }: { header: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {header}
      <div className="flex-1 overflow-y-auto">
        <div className="px-4 md:px-8 py-6 max-w-[1440px]">{children}</div>
      </div>
    </div>
  );
}

export function BackButton({ label = 'Kembali', onClick }: { label?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={BTN_SECONDARY}>
      <ChevronLeft className="w-4 h-4" strokeWidth={ICON_STROKE} />
      {label}
    </button>
  );
}

export function ErrorNotice({ message }: { message: string }) {
  return <div className="bg-red-50 border border-red-100 rounded-lg px-3 py-2 mb-4 text-sm text-red-700">{message}</div>;
}

interface EmptyStateProps {
  icon: React.ElementType;
  title: string;
  hint: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon: Icon, title, hint, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center text-center px-6 py-16">
      <div className="w-10 h-10 rounded-full bg-surface-raised flex items-center justify-center mb-3">
        <Icon className="w-5 h-5 text-ink-3" strokeWidth={ICON_STROKE} />
      </div>
      <p className="text-sm font-medium text-ink">{title}</p>
      <p className="text-sm text-ink-3 mt-1 max-w-sm">{hint}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Key/value list used by the detail and summary screens. */
export function DetailList({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="text-sm">
      {rows.map(([key, value]) => (
        <div key={key} className="flex gap-4 px-4 py-2.5 border-t border-line first:border-t-0">
          <dt className="w-40 shrink-0 text-ink-3">{key}</dt>
          <dd className="min-w-0 flex-1 text-ink break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

// ── Wizard steps ─────────────────────────────────────────────────────────

/** Quiet numbered steps: current in the accent, done with a check, upcoming muted. */
export function WizardSteps({ steps, currentIndex }: { steps: { key: string; label: string }[]; currentIndex: number }) {
  return (
    <ol className="flex items-center gap-x-6 gap-y-2 flex-wrap">
      {steps.map((s, i) => {
        const isDone = i < currentIndex;
        const isCurrent = i === currentIndex;
        return (
          <li key={s.key} className="flex items-center gap-2" aria-current={isCurrent ? 'step' : undefined}>
            <span
              className={clsx(
                'w-5 h-5 rounded-full flex items-center justify-center font-mono text-[11px] tnum shrink-0 border',
                isCurrent && 'bg-accent-strong bg-grad-button border-accent-strong text-white',
                isDone && 'bg-white border-line text-ink-2',
                !isCurrent && !isDone && 'bg-white border-line text-ink-3',
              )}
            >
              {isDone ? <Check className="w-3 h-3" strokeWidth={2} /> : i + 1}
            </span>
            <span className={clsx('text-sm whitespace-nowrap', isCurrent ? 'text-ink font-medium' : isDone ? 'text-ink-2' : 'text-ink-3')}>
              {s.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

// ── Message preview ──────────────────────────────────────────────────────

interface TemplatePreviewPanelProps {
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

/** The preview moment: the message as the customer will see it, a bubble on a calm panel. */
export function TemplatePreviewPanel({ children, action, className }: TemplatePreviewPanelProps) {
  return (
    <div className={clsx('bg-surface-page border border-line rounded-xl p-4', className)}>
      <div className="flex items-center justify-between h-6 mb-3">
        <p className="text-xs font-medium text-ink-3">Pratinjau</p>
        {action}
      </div>
      <div className="max-w-[300px] bg-white border border-line rounded-xl rounded-tl-[4px] shadow-[0_1px_2px_rgba(0,0,0,0.04)] p-3">
        {children}
      </div>
    </div>
  );
}

export function PreviewPlaceholder({ text }: { text: string }) {
  return <p className="text-sm text-ink-3">{text}</p>;
}
