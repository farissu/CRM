import { useState } from 'react';
import clsx from 'clsx';
import type { ContactBroadcastEntry } from '@/types';
import { BROADCAST_STATUS, formatDate } from './format';

const INITIAL_VISIBLE = 5;

interface BroadcastHistoryListProps {
  broadcasts: ContactBroadcastEntry[];
}

export default function BroadcastHistoryList({ broadcasts }: BroadcastHistoryListProps) {
  const [showAll, setShowAll] = useState(false);

  if (broadcasts.length === 0) {
    return <p className="text-sm text-ink-3 py-2">Belum pernah menerima broadcast</p>;
  }

  const visible = showAll ? broadcasts : broadcasts.slice(0, INITIAL_VISIBLE);

  return (
    <div>
      <ul>
        {visible.map(entry => {
          const status = BROADCAST_STATUS[entry.status] ?? BROADCAST_STATUS.SENT;
          return (
            <li key={entry.id} className="py-2.5 border-b border-line last:border-b-0">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-medium text-accent-strong leading-5 break-all">{entry.broadcastName}</p>
                <span
                  className={clsx('inline-flex items-center h-5 px-1.5 rounded-md text-[11px] font-medium flex-shrink-0', status.className)}
                >
                  {status.label}
                </span>
              </div>
              <p className="text-xs text-ink-3 leading-4 mt-0.5 truncate">
                <span className="tnum">{formatDate(entry.at)}</span> · {entry.templateName}
              </p>
              {entry.error && <p className="text-xs text-red-700 leading-4 mt-1 break-words">{entry.error}</p>}
            </li>
          );
        })}
      </ul>
      {broadcasts.length > INITIAL_VISIBLE && (
        <button
          type="button"
          onClick={() => setShowAll(value => !value)}
          className="mt-3 text-sm font-medium text-accent-strong hover:underline underline-offset-2"
        >
          {showAll ? 'Tampilkan lebih sedikit' : `Tampilkan semua (${broadcasts.length})`}
        </button>
      )}
    </div>
  );
}
