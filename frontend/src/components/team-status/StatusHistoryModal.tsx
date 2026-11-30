import React, { useEffect, useState } from 'react';
import { X, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { formatDistanceStrict, format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { agentApi } from '@/lib/api';
import type { AgentStatusLog } from '@/types';

interface StatusHistoryModalProps {
  agentId: string;
  agentName: string;
  onClose: () => void;
}

const PAGE_SIZE = 20;
const ICON_STROKE = 1.5;

function formatDuration(startedAt: string, endedAt: string | null): string {
  const end = endedAt ? new Date(endedAt) : new Date();
  return formatDistanceStrict(new Date(startedAt), end, { locale: idLocale });
}

export default function StatusHistoryModal({ agentId, agentName, onClose }: StatusHistoryModalProps) {
  const [logs, setLogs] = useState<AgentStatusLog[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await agentApi.getStatusHistory(agentId, page, PAGE_SIZE);
        if (cancelled) return;
        setLogs(response.logs);
        setTotal(response.total);
      } catch (err: unknown) {
        console.error('Failed to load status history:', err);
        if (!cancelled) setError('Gagal memuat riwayat. Silakan coba lagi.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [agentId, page]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Riwayat aktivitas ${agentName}`}
        className="bg-white rounded-2xl border border-line shadow-float max-w-lg w-full max-h-[80vh] flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-line">
          <div className="min-w-0">
            <h3 className="text-[15px] leading-6 font-medium text-ink">Riwayat aktivitas</h3>
            <p className="text-xs text-ink-3 truncate">{agentName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-8 h-8 flex items-center justify-center rounded-lg text-ink-3 hover:bg-surface-raised hover:text-ink transition-colors duration-150 ease-out"
          >
            <X className="w-4 h-4" strokeWidth={ICON_STROKE} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-2">
          {error && <p className="text-red-600 text-sm py-4">{error}</p>}

          {loading && <p className="text-ink-3 text-sm py-4">Memuat riwayat</p>}

          {!loading && logs.length === 0 && !error && (
            <div className="text-center py-10">
              <Clock className="w-6 h-6 text-ink-3 mx-auto mb-2" strokeWidth={ICON_STROKE} />
              <p className="text-ink-2 text-sm">Belum ada riwayat status</p>
            </div>
          )}

          <ul className="divide-y divide-line">
            {logs.map((log) => (
              <li key={log.id} className="flex items-center gap-3 h-14">
                <span
                  className={`w-2 h-2 rounded-full flex-shrink-0 ${log.status === 'ACTIVE' ? 'bg-green-600' : 'bg-gray-400'}`}
                  aria-hidden
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm text-ink">{log.status === 'ACTIVE' ? 'Online' : 'Offline'}</span>
                    <span className="text-xs text-ink-3">{log.source === 'MANUAL' ? 'manual' : 'otomatis'}</span>
                  </div>
                  <p className="font-mono text-[11px] text-ink-3 tnum">
                    {format(new Date(log.startedAt), 'dd MMM yyyy, HH:mm', { locale: idLocale })}
                    {log.endedAt ? ` – ${format(new Date(log.endedAt), 'HH:mm')}` : ' – sekarang'}
                  </p>
                </div>
                <span className="font-mono text-xs text-ink-2 flex-shrink-0 tnum">
                  {formatDuration(log.startedAt, log.endedAt)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-3 border-t border-line">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              aria-label="Halaman sebelumnya"
              className="w-8 h-8 flex items-center justify-center rounded-lg border border-line text-ink-2 disabled:opacity-40 hover:bg-surface-raised transition-colors duration-150 ease-out"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={ICON_STROKE} />
            </button>
            <span className="text-xs text-ink-2 tnum">Halaman {page} dari {totalPages}</span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              aria-label="Halaman berikutnya"
              className="w-8 h-8 flex items-center justify-center rounded-lg border border-line text-ink-2 disabled:opacity-40 hover:bg-surface-raised transition-colors duration-150 ease-out"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={ICON_STROKE} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
