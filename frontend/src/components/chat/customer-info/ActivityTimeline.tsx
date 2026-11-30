import { useState, type ComponentType } from 'react';
import { AlertCircle, CalendarPlus, CheckCircle2, MessageCircle, MessagesSquare, Megaphone, Tag, UserRound } from 'lucide-react';
import clsx from 'clsx';
import type { ContactActivity, ContactActivityKind } from '@/types';
import { formatDateTime } from './format';

const INITIAL_VISIBLE = 8;

type IconComponent = ComponentType<{ className?: string; strokeWidth?: number | string }>;

const KIND_STYLES: Record<ContactActivityKind, { icon: IconComponent; tone: string }> = {
  CONTACT_CREATED: { icon: UserRound, tone: 'bg-surface-raised text-ink-2' },
  FIRST_CHAT: { icon: MessageCircle, tone: 'bg-accent-soft text-accent-deep' },
  LAST_INBOUND: { icon: MessageCircle, tone: 'bg-accent-soft text-accent-deep' },
  CONVERSATION_STARTED: { icon: MessagesSquare, tone: 'bg-surface-raised text-ink-2' },
  CONVERSATION_RESOLVED: { icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-700' },
  BROADCAST_RECEIVED: { icon: Megaphone, tone: 'bg-orange-50 text-orange-700' },
  BROADCAST_FAILED: { icon: AlertCircle, tone: 'bg-red-50 text-red-700' },
  LABEL_ADDED: { icon: Tag, tone: 'bg-surface-raised text-ink-2' },
};

const FALLBACK_STYLE = { icon: CalendarPlus, tone: 'bg-surface-raised text-ink-2' };

interface ActivityTimelineProps {
  activities: ContactActivity[];
}

export default function ActivityTimeline({ activities }: ActivityTimelineProps) {
  const [showAll, setShowAll] = useState(false);

  if (activities.length === 0) {
    return <p className="text-sm text-ink-3 py-2">Belum ada aktivitas</p>;
  }

  const visible = showAll ? activities : activities.slice(0, INITIAL_VISIBLE);

  return (
    <div>
      <ol>
        {visible.map((item, index) => {
          const { icon: Icon, tone } = KIND_STYLES[item.kind] ?? FALLBACK_STYLE;
          const isLast = index === visible.length - 1;
          return (
            <li key={item.id} className={clsx('relative flex gap-3', !isLast && 'pb-4')}>
              {!isLast && <span className="absolute left-[13px] top-8 bottom-1 w-px bg-line" aria-hidden="true" />}
              <span className={clsx('w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0', tone)}>
                <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
              </span>
              <div className="flex-1 min-w-0 pt-0.5">
                <p className="text-sm text-ink leading-5 break-words">{item.title}</p>
                {item.detail && (
                  <p className="text-xs text-ink-2 leading-4 mt-0.5 line-clamp-2 break-words">{item.detail}</p>
                )}
                <time dateTime={item.at} className="block text-xs text-ink-3 leading-4 mt-1 tnum">
                  {formatDateTime(item.at)}
                </time>
              </div>
            </li>
          );
        })}
      </ol>
      {activities.length > INITIAL_VISIBLE && (
        <button
          type="button"
          onClick={() => setShowAll(value => !value)}
          className="mt-3 text-sm font-medium text-accent-strong hover:underline underline-offset-2"
        >
          {showAll ? 'Tampilkan lebih sedikit' : `Tampilkan semua (${activities.length})`}
        </button>
      )}
    </div>
  );
}
