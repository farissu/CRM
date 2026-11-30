'use client';

import React, { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Download, Users } from 'lucide-react';
import { format } from 'date-fns';
import type { Broadcast, TemplateComponent } from '@/types';
import { broadcastApi } from '@/lib/api';
import { socketClient } from '@/lib/socket';
import PageHeader from '@/components/ui/PageHeader';
import TemplateMessagePreview from './TemplateMessagePreview';
import {
  BROADCAST_STATUS,
  BTN_SECONDARY,
  BackButton,
  CARD_CLASS,
  DetailList,
  EmptyState,
  ErrorNotice,
  ICON_STROKE,
  PreviewPlaceholder,
  RECIPIENT_STATUS,
  StatusBadge,
  TABLE_HEAD_ROW,
  TD_CLASS,
  TD_MONO_CLASS,
  TH_CLASS,
  TR_CLASS,
  TemplatePreviewPanel,
  ViewShell,
  formatCategory,
} from './broadcastUi';

interface BroadcastDetailProps {
  broadcastId: string;
  onBack: () => void;
}

const AUDIENCE_LABELS: Record<string, string> = {
  SINGLE_NUMBER: 'Satu nomor',
  CSV: 'File Excel',
  CONDITION: 'Berdasarkan kondisi',
};

/** English status label, kept for the CSV export so existing consumers of the file keep working. */
function formatStatusLabel(status: string): string {
  return status
    .split('_')
    .map(w => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ');
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

const numberFormat = new Intl.NumberFormat('id-ID');

export default function BroadcastDetail({ broadcastId, onBack }: BroadcastDetailProps) {
  const [broadcast, setBroadcast] = useState<Broadcast | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadBroadcast = async () => {
      try {
        setError(null);
        const res = await broadcastApi.getBroadcast(broadcastId);
        if (!cancelled) setBroadcast(res.broadcast);
      } catch (err: unknown) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Gagal memuat broadcast');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    setLoading(true);
    void loadBroadcast();

    // Broadcast sending runs in a background worker — re-fetch on its progress/status
    // signal so Sent/Delivered/Read/Failed and the status badge update live.
    const handleBroadcastUpdated = (data: { broadcastId: string }) => {
      if (data.broadcastId === broadcastId) void loadBroadcast();
    };
    socketClient.onBroadcastUpdated(handleBroadcastUpdated);

    return () => {
      cancelled = true;
      socketClient.offBroadcastUpdated(handleBroadcastUpdated);
    };
  }, [broadcastId]);

  const recipients = broadcast?.recipients ?? [];
  // deliveredCount is already a cumulative "reached delivered-or-better" total — a read
  // message was necessarily delivered first, so it's counted there too. Adding readCount
  // on top double-counts every recipient who progressed past delivered to read.
  const successful = broadcast?.deliveredCount ?? 0;
  const failed = broadcast?.failedCount ?? 0;
  // failedCount recipients were already excluded from sentCount when they failed (moved
  // out via decrement), so subtracting `failed` again here would double-subtract them.
  const inProgress = Math.max(0, (broadcast?.sentCount ?? 0) - successful);

  const handleDownloadLog = () => {
    if (!broadcast) return;
    const headers = ['Customer Name', 'Phone Number', 'Broadcast Time', 'Status', 'Reason', 'Variable', 'WhatsApp Message ID'];
    const rows = recipients.map(r => [
      r.name ?? '',
      r.phoneNumber,
      r.sentAt ? format(new Date(r.sentAt), 'dd/MM/yyyy HH:mm') : '',
      formatStatusLabel(r.status),
      r.error ?? '',
      r.variables ? Object.values(r.variables).join(', ') : '',
      r.message?.metadata?.waMessageId ?? '',
    ]);
    const csv = [headers, ...rows].map(row => row.map(csvEscape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${broadcast.name}_log.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const status = broadcast ? BROADCAST_STATUS[broadcast.status] : null;

  return (
    <ViewShell
      header={
        <PageHeader
          title={broadcast?.name ?? 'Detail broadcast'}
          subtitle="Broadcast WhatsApp"
          actions={<BackButton label="Daftar broadcast" onClick={onBack} />}
        />
      }
    >
      {loading && <div className="text-sm text-ink-3 py-16 text-center">Memuat broadcast</div>}
      {error && <ErrorNotice message={error} />}

      {broadcast && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
            <div className="space-y-6 min-w-0">
              <div className={clsx(CARD_CLASS, 'overflow-hidden')}>
                <DetailList
                  rows={[
                    ['Status', <StatusBadge key="status" tone={status?.tone ?? 'neutral'}>{status?.label ?? broadcast.status}</StatusBadge>],
                    ['Nama template', broadcast.template?.name ?? '—'],
                    ['Kategori template', broadcast.template ? formatCategory(broadcast.template.category) : '—'],
                    ['Waktu kirim', <span key="sent" className="font-mono text-xs tnum">{format(new Date(broadcast.createdAt), 'dd/MM/yyyy HH:mm')}</span>],
                    [
                      'Jadwal broadcast',
                      <span key="schedule" className="font-mono text-xs tnum">
                        {format(new Date(broadcast.scheduledAt ?? broadcast.createdAt), 'dd/MM/yyyy HH:mm')}
                      </span>,
                    ],
                    ['Dikirim oleh', 'Sharing Happiness'],
                    ['Jenis penerima', AUDIENCE_LABELS[broadcast.audienceType] ?? broadcast.audienceType],
                  ]}
                />
              </div>

              <BroadcastMetrics
                successful={successful}
                failed={failed}
                inProgress={inProgress}
                sent={broadcast.sentCount}
                delivered={broadcast.deliveredCount}
                read={broadcast.readCount}
              />
            </div>

            <TemplatePreviewPanel className="lg:sticky lg:top-0">
              {broadcast.template ? (
                <TemplateMessagePreview
                  components={(broadcast.template as unknown as { components: TemplateComponent[] }).components}
                  timestamp={format(new Date(broadcast.createdAt), 'HH:mm')}
                />
              ) : (
                <PreviewPlaceholder text="Template tidak tersedia" />
              )}
            </TemplatePreviewPanel>
          </div>

          <div className={clsx(CARD_CLASS, 'overflow-hidden mt-6')}>
            <div className="flex items-center justify-between gap-3 px-4 h-14">
              <div className="flex items-baseline gap-2">
                <h3 className="text-sm font-medium text-ink">Log broadcast</h3>
                <span className="font-mono text-xs tnum text-ink-3">{recipients.length} penerima</span>
              </div>
              <button type="button" onClick={handleDownloadLog} className={BTN_SECONDARY}>
                <Download className="w-4 h-4" strokeWidth={ICON_STROKE} />
                Unduh log
              </button>
            </div>
            {recipients.length === 0 ? (
              <div className="border-t border-line">
                <EmptyState icon={Users} title="Belum ada penerima" hint="Penerima muncul di sini setelah broadcast mulai dikirim" />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className={TABLE_HEAD_ROW}>
                      <th className={TH_CLASS}>No</th>
                      <th className={TH_CLASS}>Nama pelanggan</th>
                      <th className={TH_CLASS}>Nomor telepon</th>
                      <th className={TH_CLASS}>Waktu broadcast</th>
                      <th className={TH_CLASS}>Status</th>
                      <th className={TH_CLASS}>Alasan</th>
                      <th className={TH_CLASS}>Variabel</th>
                      <th className={TH_CLASS}>ID pesan WhatsApp</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recipients.map((r, i) => {
                      const recipientStatus = RECIPIENT_STATUS[r.status];
                      return (
                        <tr key={r.id} className={TR_CLASS}>
                          <td className={clsx(TD_MONO_CLASS, 'text-ink-3')}>{i + 1}</td>
                          <td className={TD_CLASS}>{r.name ?? '—'}</td>
                          <td className={TD_MONO_CLASS}>{r.phoneNumber}</td>
                          <td className={TD_MONO_CLASS}>{r.sentAt ? format(new Date(r.sentAt), 'dd/MM/yyyy HH:mm') : '—'}</td>
                          <td className="px-4">
                            <StatusBadge tone={recipientStatus?.tone ?? 'neutral'}>{recipientStatus?.label ?? r.status}</StatusBadge>
                          </td>
                          <td className="px-4 text-xs text-red-700 max-w-[160px] truncate" title={r.error ?? ''}>{r.error ?? '—'}</td>
                          <td className="px-4 text-xs text-ink-2 max-w-[200px] truncate">
                            {r.variables ? Object.values(r.variables).join(', ') : '—'}
                          </td>
                          <td className={clsx(TD_MONO_CLASS, 'text-ink-3 max-w-[160px] truncate')} title={r.message?.metadata?.waMessageId ?? ''}>
                            {r.message?.metadata?.waMessageId ?? '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </ViewShell>
  );
}

interface BroadcastMetricsProps {
  successful: number;
  failed: number;
  inProgress: number;
  sent: number;
  delivered: number;
  read: number;
}

/** Three key figures, then the delivery funnel as a ranked list with thin bars. Read is the one in the accent. */
function BroadcastMetrics({ successful, failed, inProgress, sent, delivered, read }: BroadcastMetricsProps) {
  const funnel = [
    { label: 'Terkirim', value: sent, isKey: false },
    { label: 'Diterima', value: delivered, isKey: false },
    { label: 'Dibaca', value: read, isKey: true },
    { label: 'Gagal', value: failed, isKey: false },
  ];
  const max = Math.max(1, ...funnel.map(f => f.value));

  return (
    <div className={clsx(CARD_CLASS, 'p-5')}>
      <h3 className="text-sm font-medium text-ink mb-4">Hasil broadcast</h3>
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: 'Berhasil', value: successful },
          { label: 'Gagal', value: failed },
          { label: 'Sedang diproses', value: inProgress },
        ].map(figure => (
          <div key={figure.label}>
            <p className="text-sm text-ink-3">{figure.label}</p>
            <p className="text-2xl font-medium text-ink tnum leading-8 mt-1">{numberFormat.format(figure.value)}</p>
          </div>
        ))}
      </div>
      <ul className="space-y-3">
        {funnel.map(row => (
          <li key={row.label}>
            <div className="flex items-center justify-between text-sm mb-1">
              <span className={row.isKey ? 'text-ink font-medium' : 'text-ink-2'}>{row.label}</span>
              <span className="font-mono text-xs tnum text-ink-2">{numberFormat.format(row.value)}</span>
            </div>
            <div className="h-1 rounded-full bg-surface-raised overflow-hidden">
              <div
                className={clsx('h-full rounded-full', row.isKey ? 'bg-accent' : 'bg-ink-3/40')}
                style={{ width: `${(row.value / max) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
