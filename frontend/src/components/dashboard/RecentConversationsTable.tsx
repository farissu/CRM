'use client';

import { formatDistanceToNow } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import DashboardCard, { EmptyState } from './DashboardCard';
import ChannelIcon from '@/components/common/ChannelIcon';
import Avatar from '@/components/ui/Avatar';
import WaitingStamp from '@/components/ui/WaitingStamp';
import { isAwaitingReply } from '@/lib/waiting';
import type { Channel, Conversation } from '@/types';

const MAX_ROWS = 6;
const CHANNEL_LABEL: Record<Channel, string> = { WHATSAPP: 'WhatsApp', INSTAGRAM: 'Instagram' };

/** "11 menit lalu" / "1 jam lalu" — date-fns' "sekitar 1 jam yang lalu" is too wide for the column. */
function timeAgo(iso: string): string {
  const distance = formatDistanceToNow(new Date(iso), { locale: idLocale }).replace(/^sekitar /, '');
  return `${distance} lalu`;
}

/** Status as quiet text with a dot; only meaning gets color. */
function statusBadge(conv: Conversation): { label: string; dotClassName: string } {
  if (conv.status === 'RESOLVED') return { label: 'Selesai', dotClassName: 'bg-green-600' };
  if (conv.status === 'PENDING') return { label: 'Tertunda', dotClassName: 'bg-gray-400' };
  if (conv.lastMessageDirection === 'INBOUND') return { label: 'Menunggu', dotClassName: 'bg-accent' };
  return { label: 'Terbuka', dotClassName: 'bg-gray-300' };
}

interface RecentConversationsTableProps {
  conversations: Conversation[];
  onViewAll?: () => void;
}

export default function RecentConversationsTable({ conversations, onViewAll }: RecentConversationsTableProps) {
  const rows = conversations.slice(0, MAX_ROWS);

  return (
    <DashboardCard
      title="Percakapan terakhir"
      action={onViewAll ? { label: 'Lihat semua', onClick: onViewAll } : undefined}
    >
      {rows.length === 0 ? (
        <EmptyState message="Belum ada percakapan" />
      ) : (
        // table-fixed keeps the table inside the card at any width: the message column takes
        // whatever is left and truncates, and the channel shows as a badge on the avatar.
        <table className="w-full table-fixed text-sm">
          <thead>
            <tr className="text-left text-xs font-medium text-ink-3 border-b border-line">
              <th className="h-9 pr-3 font-medium w-[38%] sm:w-[30%]">Pelanggan</th>
              <th className="h-9 px-3 font-medium hidden sm:table-cell">Pesan terakhir</th>
              <th className="h-9 px-3 font-medium w-28">Status</th>
              <th className="h-9 px-3 font-medium w-24 hidden md:table-cell">Agent</th>
              <th className="h-9 pl-3 font-medium w-28 text-right">Waktu</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((conv) => (
              <ConversationRow key={conv.id} conv={conv} />
            ))}
          </tbody>
        </table>
      )}
    </DashboardCard>
  );
}

function ConversationRow({ conv }: { conv: Conversation }) {
  const name = conv.contact?.name || conv.contact?.phoneNumber || 'Tanpa nama';
  const channel = conv.contact?.channel ?? 'WHATSAPP';
  const badge = statusBadge(conv);

  return (
    <tr className="align-middle">
      <td className="py-2.5 pr-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative shrink-0" title={CHANNEL_LABEL[channel]}>
            <Avatar name={name} size="sm" />
            <ChannelIcon channel={channel} className="w-4 h-4 absolute -bottom-1 -right-1" />
          </div>
          <div className="min-w-0">
            <p className="text-ink truncate">{name}</p>
            {conv.contact?.name && (
              <p className="font-mono text-[11px] text-ink-3 truncate">{conv.contact.phoneNumber}</p>
            )}
          </div>
        </div>
      </td>
      <td className="py-2.5 px-3 hidden sm:table-cell">
        <p className="text-ink-2 truncate" title={conv.lastMessageText ?? ''}>
          {conv.lastMessageText || <span className="text-ink-3">Media</span>}
        </p>
      </td>
      <td className="py-2.5 px-3">
        <span className="inline-flex items-center gap-1.5 text-xs text-ink-2 whitespace-nowrap">
          <span className={`w-1.5 h-1.5 rounded-full ${badge.dotClassName}`} aria-hidden />
          {badge.label}
        </span>
      </td>
      <td className="py-2.5 px-3 text-ink-2 truncate hidden md:table-cell" title={conv.assignedAgent?.name}>
        {conv.assignedAgent?.name ?? <span className="text-ink-3">—</span>}
      </td>
      <td className="py-2.5 pl-3 text-right">
        {isAwaitingReply(conv) ? (
          <WaitingStamp since={conv.lastMessageAt} />
        ) : (
          <span className="font-mono text-[11px] text-ink-3 truncate block">{timeAgo(conv.lastMessageAt)}</span>
        )}
      </td>
    </tr>
  );
}
