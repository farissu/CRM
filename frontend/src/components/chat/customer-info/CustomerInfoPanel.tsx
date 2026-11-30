import { useEffect } from 'react';
import { History, Megaphone, Radio, RefreshCw, SquareUser, Tag, X } from 'lucide-react';
import clsx from 'clsx';
import type { Conversation, ContactInsights } from '@/types';
import { useContactInsights } from '@/hooks/useContactInsights';
import Avatar from '../../ui/Avatar';
import ChannelIcon from '../../common/ChannelIcon';
import InfoSection from './InfoSection';
import InfoRow from './InfoRow';
import ActivityTimeline from './ActivityTimeline';
import BroadcastHistoryList from './BroadcastHistoryList';
import { SOURCE_LABELS, formatDate, formatExpiry } from './format';

const ICON_STROKE = 1.5;

const CHANNEL_NAMES = { WHATSAPP: 'WhatsApp', INSTAGRAM: 'Instagram' } as const;

const CONVERSATION_STATUS_LABELS: Record<Conversation['status'], string> = {
  OPEN: 'Terbuka',
  PENDING: 'Tertunda',
  RESOLVED: 'Selesai',
};

interface CustomerInfoPanelProps {
  conversation: Conversation;
  onClose: () => void;
  onManageLabels: () => void;
}

export default function CustomerInfoPanel({ conversation, onClose, onManageLabels }: CustomerInfoPanelProps) {
  const { contact } = conversation;
  // Refetch when a new message lands or labels change, so the session and history stay current.
  const refreshKey = `${conversation.lastMessageAt}|${(contact.labels ?? []).map(label => label.id).join(',')}`;
  const { insights, loading, error, reload } = useContactInsights(contact.id, refreshKey);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const displayName = contact.name || contact.phoneNumber;

  return (
    <aside
      aria-label="Info pelanggan"
      className={clsx(
        'absolute inset-0 z-30 flex flex-col bg-white',
        'md:left-auto md:w-[360px] md:border-l md:border-line md:shadow-float',
        'min-[1200px]:static min-[1200px]:z-auto min-[1200px]:h-full min-[1200px]:flex-shrink-0 min-[1200px]:shadow-none',
      )}
    >
      <div className="h-16 px-5 border-b border-line flex items-center justify-between gap-3 flex-shrink-0">
        <h2 className="text-base font-medium text-ink">Info pelanggan</h2>
        <button
          type="button"
          onClick={onClose}
          className="w-9 h-9 flex items-center justify-center text-ink-2 hover:bg-surface-raised rounded-lg transition-colors duration-150"
          aria-label="Tutup info pelanggan"
        >
          <X className="w-5 h-5" strokeWidth={ICON_STROKE} />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="px-5 py-5 border-b border-line">
          <div className="flex items-center gap-3">
            <div className="relative flex-shrink-0">
              <Avatar name={displayName} size="lg" />
              <div className="absolute -bottom-1 -right-1">
                <ChannelIcon channel={contact.channel} className="w-5 h-5" />
              </div>
            </div>
            <div className="min-w-0">
              <p className="text-base font-medium text-ink leading-6 truncate">{displayName}</p>
              {contact.name && <p className="font-mono text-xs text-ink-3 leading-4 truncate tnum">{contact.phoneNumber}</p>}
            </div>
          </div>
          {insights && <StatsRow stats={insights.stats} />}
        </div>

        {error && !insights ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !insights ? (
          <LoadingState />
        ) : (
          <InsightSections
            insights={insights}
            conversation={conversation}
            isRefreshing={loading}
            onManageLabels={onManageLabels}
          />
        )}
      </div>
    </aside>
  );
}

function StatsRow({ stats }: { stats: ContactInsights['stats'] }) {
  const items = [
    { label: 'Percakapan', value: stats.conversations },
    { label: 'Pesan masuk', value: stats.inboundMessages },
    { label: 'Pesan keluar', value: stats.outboundMessages },
  ];
  return (
    <dl className="grid grid-cols-3 gap-2 mt-4">
      {items.map(item => (
        <div key={item.label} className="rounded-lg bg-surface-page border border-line px-3 py-2 flex flex-col-reverse">
          <dt className="text-[11px] text-ink-3 leading-4">{item.label}</dt>
          <dd className="text-base font-medium text-ink tnum">{item.value.toLocaleString('id-ID')}</dd>
        </div>
      ))}
    </dl>
  );
}

function SessionBadge({ session }: { session: ContactInsights['session'] }) {
  if (session.isActive && session.expiresAt) {
    return (
      <span className="inline-flex items-center gap-1.5 h-6 px-2 rounded-md bg-emerald-50 text-emerald-700 text-xs font-medium">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
        Sesi aktif sampai {formatExpiry(session.expiresAt)}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 h-6 px-2 rounded-md bg-red-50 text-red-700 text-xs font-medium">
      <span className="w-1.5 h-1.5 rounded-full bg-red-500" aria-hidden="true" />
      Sesi berakhir
    </span>
  );
}

interface InsightSectionsProps {
  insights: ContactInsights;
  conversation: Conversation;
  isRefreshing: boolean;
  onManageLabels: () => void;
}

function InsightSections({ insights, conversation, isRefreshing, onManageLabels }: InsightSectionsProps) {
  const { contact, session } = insights;
  const labels = conversation.contact.labels ?? [];
  const isWhatsApp = contact.channel === 'WHATSAPP';

  return (
    <div className={clsx('transition-opacity duration-150', isRefreshing && 'opacity-70')}>
      <InfoSection title="Profil pelanggan" icon={SquareUser}>
        <InfoRow label={isWhatsApp ? 'Nomor telepon' : 'ID Instagram'} copyValue={contact.phoneNumber}>
          <span className="font-mono tnum">{contact.phoneNumber}</span>
        </InfoRow>
        {contact.email && (
          <InfoRow label="Email" copyValue={contact.email}>
            {contact.email}
          </InfoRow>
        )}
        <InfoRow label="Kontak sejak">{formatDate(contact.createdAt)}</InfoRow>
      </InfoSection>

      <InfoSection title="Channel & sesi" icon={Radio}>
        <InfoRow label="Menghubungi lewat">
          <span className="inline-flex items-center gap-2">
            <ChannelIcon channel={contact.channel} className="w-4 h-4" />
            {CHANNEL_NAMES[contact.channel]}
          </span>
        </InfoRow>
        <InfoRow label="Sumber">{SOURCE_LABELS[insights.source]}</InfoRow>
        <InfoRow label="Status sesi">
          <div className="pt-0.5">
            <SessionBadge session={session} />
          </div>
          <p className="text-xs text-ink-3 mt-1">
            {session.lastInboundAt
              ? 'Balasan bebas bisa dikirim sampai 24 jam setelah pesan terakhir pelanggan.'
              : 'Pelanggan belum pernah mengirim pesan.'}
          </p>
        </InfoRow>
        <InfoRow label="Ditangani oleh">{insights.assignedAgent?.name ?? 'Belum ada agen'}</InfoRow>
        <InfoRow label="Status percakapan">{CONVERSATION_STATUS_LABELS[conversation.status]}</InfoRow>
      </InfoSection>

      <InfoSection
        title="Label"
        icon={Tag}
        count={labels.length}
        action={
          <button
            type="button"
            onClick={onManageLabels}
            className="h-8 px-2.5 rounded-lg text-sm font-medium text-accent-strong hover:bg-surface-raised transition-colors duration-150"
          >
            Kelola
          </button>
        }
      >
        {labels.length === 0 ? (
          <p className="text-sm text-ink-3 py-2">Belum ada label</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {labels.map(label => (
              <span
                key={label.id}
                className="inline-flex items-center gap-1.5 h-6 px-2 rounded-md bg-surface-raised border border-line text-xs text-ink-2"
              >
                <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: label.color }} />
                {label.name}
              </span>
            ))}
          </div>
        )}
      </InfoSection>

      <InfoSection title="Aktivitas pelanggan" icon={History} count={insights.activities.length}>
        <ActivityTimeline activities={insights.activities} />
      </InfoSection>

      {isWhatsApp && (
        <InfoSection title="Riwayat broadcast" icon={Megaphone} count={insights.broadcasts.length}>
          <BroadcastHistoryList broadcasts={insights.broadcasts} />
        </InfoSection>
      )}
    </div>
  );
}

function LoadingState() {
  return (
    <div className="flex items-center justify-center py-16" role="status">
      <div className="animate-spin rounded-full h-6 w-6 border-2 border-accent border-t-transparent" />
      <span className="sr-only">Memuat info pelanggan</span>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="px-5 py-12 text-center">
      <p className="text-sm text-ink">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 h-9 px-3 rounded-lg bg-white border border-line text-ink text-sm font-medium inline-flex items-center gap-2 hover:bg-surface-raised transition-colors duration-150"
      >
        <RefreshCw className="w-4 h-4 text-ink-2" strokeWidth={ICON_STROKE} />
        Coba lagi
      </button>
    </div>
  );
}
