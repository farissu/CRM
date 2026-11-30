'use client';

import React, { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Megaphone, Search, Filter as FilterIcon, Plus, ChevronLeft, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import type { Broadcast, BroadcastStatus } from '@/types';
import { broadcastApi } from '@/lib/api';
import { socketClient } from '@/lib/socket';
import PageHeader from '@/components/ui/PageHeader';
import CreateBroadcastModal from './CreateBroadcastModal';
import SendBroadcastWizard from './SendBroadcastWizard';
import BroadcastDetail from './BroadcastDetail';
import {
  BROADCAST_STATUS,
  BTN_PRIMARY,
  BTN_SECONDARY,
  CARD_CLASS,
  EmptyState,
  ErrorNotice,
  ICON_BUTTON,
  ICON_STROKE,
  INPUT_CLASS,
  StatusBadge,
  TABLE_HEAD_ROW,
  TD_CLASS,
  TD_MONO_CLASS,
  TD_MUTED_CLASS,
  TD_NUM_CLASS,
  TH_CLASS,
  TH_NUM_CLASS,
  TR_CLASS,
  ViewShell,
  formatCategory,
} from './broadcastUi';

const PAGE_SIZE = 10;

const STATUS_FILTERS: (BroadcastStatus | 'ALL')[] = [
  'ALL',
  'SCHEDULED',
  'PREPARING',
  'ON_QUEUE',
  'SENDING',
  'FINISHED',
  'UNFINISHED',
  'FAILED',
  'CANCELED',
];

function statusFilterLabel(key: BroadcastStatus | 'ALL'): string {
  return key === 'ALL' ? 'Semua' : BROADCAST_STATUS[key].label;
}

export default function OutboundMessageList() {
  const [statusFilter, setStatusFilter] = useState<BroadcastStatus | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [wizardDraft, setWizardDraft] = useState<{ name: string; label: string } | null>(null);
  const [selectedBroadcastId, setSelectedBroadcastId] = useState<string | null>(null);

  const loadBroadcasts = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await broadcastApi.getBroadcasts({
        status: statusFilter,
        search: search || undefined,
        page,
        limit: PAGE_SIZE,
      });
      setBroadcasts(res.broadcasts);
      setTotal(res.total);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat broadcast');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBroadcasts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, search, page]);

  useEffect(() => {
    const handleBroadcastUpdated = () => {
      void loadBroadcasts();
    };
    socketClient.onBroadcastUpdated(handleBroadcastUpdated);
    return () => socketClient.offBroadcastUpdated(handleBroadcastUpdated);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, search, page]);

  if (wizardDraft) {
    return (
      <SendBroadcastWizard
        draft={wizardDraft}
        onBack={() => setWizardDraft(null)}
        onSuccess={() => {
          setWizardDraft(null);
          setPage(1);
          void loadBroadcasts();
        }}
      />
    );
  }

  if (selectedBroadcastId) {
    return <BroadcastDetail broadcastId={selectedBroadcastId} onBack={() => setSelectedBroadcastId(null)} />;
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const isFiltered = Boolean(search) || statusFilter !== 'ALL';

  const newBroadcastButton = (
    <button type="button" onClick={() => setShowModal(true)} className={BTN_PRIMARY}>
      <Plus className="w-4 h-4" strokeWidth={ICON_STROKE} />
      Buat broadcast
    </button>
  );

  return (
    <ViewShell
      header={
        <PageHeader
          title="Broadcast WhatsApp"
          subtitle="Kirim pesan template ke banyak pelanggan sekaligus dan pantau hasilnya"
          actions={newBroadcastButton}
        />
      }
    >
      <div className={clsx(CARD_CLASS, 'overflow-hidden')}>
        <div className="flex items-center gap-1 px-3 pt-3 pb-2 overflow-x-auto" role="tablist" aria-label="Filter status">
          {STATUS_FILTERS.map(key => {
            const isActive = statusFilter === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => { setStatusFilter(key); setPage(1); }}
                className={clsx(
                  'h-8 px-3 rounded-md text-sm whitespace-nowrap transition-colors duration-150 ease-out',
                  isActive ? 'bg-accent-soft text-accent-strong font-medium' : 'text-ink-2 hover:bg-surface-raised hover:text-ink'
                )}
              >
                {statusFilterLabel(key)}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-line flex-wrap">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-3" strokeWidth={ICON_STROKE} />
            <input
              type="text"
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
              placeholder="Cari broadcast"
              aria-label="Cari broadcast"
              className={clsx(INPUT_CLASS, 'pl-9')}
            />
          </div>
          <button type="button" className={BTN_SECONDARY}>
            <FilterIcon className="w-4 h-4" strokeWidth={ICON_STROKE} />
            Filter
          </button>
        </div>

        {error && (
          <div className="px-4">
            <ErrorNotice message={error} />
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-sm text-ink-3 border-t border-line">Memuat broadcast</div>
        ) : broadcasts.length === 0 ? (
          <div className="border-t border-line">
            <EmptyState
              icon={Megaphone}
              title={isFiltered ? 'Tidak ada broadcast yang cocok' : 'Belum ada broadcast'}
              hint={isFiltered ? 'Ubah filter atau kata kunci pencarian' : 'Pilih template yang sudah disetujui, tentukan penerima, lalu kirim sekarang atau jadwalkan'}
              action={!isFiltered && newBroadcastButton}
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className={TABLE_HEAD_ROW}>
                    <th className={TH_CLASS}>Nama broadcast</th>
                    <th className={TH_CLASS}>Nama template</th>
                    <th className={TH_CLASS}>Kategori</th>
                    <th className={TH_CLASS}>Status</th>
                    <th className={TH_CLASS}>Waktu broadcast</th>
                    <th className={TH_CLASS}>Akun</th>
                    <th className={TH_NUM_CLASS}>Terkirim</th>
                    <th className={TH_NUM_CLASS}>Diterima</th>
                    <th className={TH_NUM_CLASS}>Dibaca</th>
                  </tr>
                </thead>
                <tbody>
                  {broadcasts.map(b => {
                    const status = BROADCAST_STATUS[b.status];
                    return (
                      <tr key={b.id} onClick={() => setSelectedBroadcastId(b.id)} className={clsx(TR_CLASS, 'cursor-pointer')}>
                        <td className={clsx(TD_CLASS, 'font-medium')}>{b.name}</td>
                        <td className={TD_MUTED_CLASS}>{b.template?.name ?? '—'}</td>
                        <td className={TD_MUTED_CLASS}>{b.template ? formatCategory(b.template.category) : '—'}</td>
                        <td className="px-4">
                          <StatusBadge tone={status?.tone ?? 'neutral'}>{status?.label ?? b.status}</StatusBadge>
                        </td>
                        <td className={TD_MONO_CLASS}>{format(new Date(b.createdAt), 'dd/MM/yyyy HH:mm')}</td>
                        <td className={TD_MUTED_CLASS}>Sharing Happiness</td>
                        <td className={TD_NUM_CLASS}>{b.sentCount}</td>
                        <td className={TD_NUM_CLASS}>{b.deliveredCount}</td>
                        <td className={TD_NUM_CLASS}>{b.readCount}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-end gap-3 px-4 h-11 border-t border-line">
              <span className="font-mono text-xs tnum text-ink-3">
                {page} / {totalPages} · {total} broadcast
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  aria-label="Halaman sebelumnya"
                  className={ICON_BUTTON}
                >
                  <ChevronLeft className="w-4 h-4" strokeWidth={ICON_STROKE} />
                </button>
                <button
                  type="button"
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  aria-label="Halaman berikutnya"
                  className={ICON_BUTTON}
                >
                  <ChevronRight className="w-4 h-4" strokeWidth={ICON_STROKE} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <CreateBroadcastModal
        isOpen={showModal}
        onCancel={() => setShowModal(false)}
        onNext={draft => { setShowModal(false); setWizardDraft(draft); }}
      />
    </ViewShell>
  );
}
