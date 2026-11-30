import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, FileWarning, Megaphone } from 'lucide-react';
import DashboardCard from './DashboardCard';
import { formatNumber } from './dashboardFormat';
import type { DashboardAlerts } from '@/types';

/** App tabs the dashboard can link to. */
export type DashboardLinkTab = 'conversations' | 'broadcast';

const TEMPLATE_STATUS_LABEL: Record<string, string> = {
  REJECTED: 'ditolak',
  PAUSED: 'dijeda',
  DISABLED: 'dinonaktifkan',
};

const ICON_CLASS = 'w-4 h-4';
const ICON_STROKE = 1.5;

interface AlertItem {
  key: string;
  tone: 'danger' | 'warning';
  icon: ReactNode;
  title: string;
  detail: string;
  actionLabel: string;
  tab: DashboardLinkTab;
}

const TONE_STYLES = {
  danger: { row: 'bg-red-50 border-red-100', icon: 'text-red-600', title: 'text-red-700' },
  warning: { row: 'bg-amber-50 border-amber-100', icon: 'text-amber-600', title: 'text-amber-800' },
};

function buildAlerts(alerts: DashboardAlerts, periodLabel: string): AlertItem[] {
  const items: AlertItem[] = [];
  if (alerts.failedMessages > 0) {
    items.push({
      key: 'failed-messages',
      tone: 'danger',
      icon: <AlertTriangle className={ICON_CLASS} strokeWidth={ICON_STROKE} />,
      title: `${formatNumber(alerts.failedMessages)} pesan gagal terkirim`,
      detail: `Periode ${periodLabel}`,
      actionLabel: 'Lihat inbox',
      tab: 'conversations',
    });
  }
  if (alerts.problemTemplateCount > 0) {
    const names = alerts.problemTemplates
      .map((t) => `${t.name} (${TEMPLATE_STATUS_LABEL[t.status] ?? t.status.toLowerCase()})`)
      .join(', ');
    const more = alerts.problemTemplateCount - alerts.problemTemplates.length;
    items.push({
      key: 'templates',
      tone: 'warning',
      icon: <FileWarning className={ICON_CLASS} strokeWidth={ICON_STROKE} />,
      title: `${formatNumber(alerts.problemTemplateCount)} template WhatsApp bermasalah`,
      detail: more > 0 ? `${names}, +${more} lainnya` : names,
      actionLabel: 'Periksa',
      tab: 'broadcast',
    });
  }
  if (alerts.failedBroadcasts > 0) {
    items.push({
      key: 'broadcasts',
      tone: 'danger',
      icon: <Megaphone className={ICON_CLASS} strokeWidth={ICON_STROKE} />,
      title: `${formatNumber(alerts.failedBroadcasts)} broadcast dengan pengiriman gagal`,
      detail: `${formatNumber(alerts.failedBroadcastRecipients)} penerima gagal · ${periodLabel}`,
      actionLabel: 'Lihat detail',
      tab: 'broadcast',
    });
  }
  return items;
}

interface ChannelAlertsProps {
  alerts: DashboardAlerts;
  periodLabel: string;
  onNavigate?: (tab: DashboardLinkTab) => void;
}

export default function ChannelAlerts({ alerts, periodLabel, onNavigate }: ChannelAlertsProps) {
  const items = buildAlerts(alerts, periodLabel);

  return (
    <DashboardCard title="Peringatan saluran dan integrasi">
      {items.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-ink-2">
          <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" strokeWidth={ICON_STROKE} />
          Semua saluran berjalan normal
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => {
            const tone = TONE_STYLES[item.tone];
            return (
              <li key={item.key} className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border ${tone.row}`}>
                <span className={`shrink-0 ${tone.icon}`}>{item.icon}</span>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-medium ${tone.title}`}>{item.title}</p>
                  <p className="text-xs text-ink-2 truncate" title={item.detail}>{item.detail}</p>
                </div>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate(item.tab)}
                    className="h-8 text-xs font-medium px-3 rounded-lg border border-line bg-white text-ink whitespace-nowrap hover:bg-surface-raised transition-colors duration-150 ease-out"
                  >
                    {item.actionLabel}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}
