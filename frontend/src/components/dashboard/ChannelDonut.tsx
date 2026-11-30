'use client';

import DashboardCard, { EmptyState } from './DashboardCard';
import ChannelIcon from '@/components/common/ChannelIcon';
import { formatNumber, ratePercent } from './dashboardFormat';
import { CHART_COLORS } from './chartTheme';
import type { Channel, DashboardStats } from '@/types';

/** WhatsApp carries most of the volume, so it leads in the accent. */
const CHANNEL_META: Record<Channel, { label: string; color: string }> = {
  WHATSAPP: { label: 'WhatsApp', color: CHART_COLORS.accent },
  INSTAGRAM: { label: 'Instagram', color: CHART_COLORS.neutralSoft },
};

interface ChannelDonutProps {
  data: DashboardStats['channelDistribution'];
  periodLabel: string;
}

function formatShare(part: number, total: number): string {
  return `${(ratePercent(part, total) ?? 0).toFixed(1).replace('.', ',')}%`;
}

/** Channel share as one stacked bar and a list — a share reads better as a bar than a donut. */
export default function ChannelDonut({ data, periodLabel }: ChannelDonutProps) {
  const total = data.reduce((sum, d) => sum + d.conversations, 0);
  const slices = data.map((d) => ({ ...d, ...CHANNEL_META[d.channel] }));

  return (
    <DashboardCard title="Saluran chat" subtitle={`Percakapan aktif · ${periodLabel}`}>
      {total > 0 ? (
        <div className="min-w-0">
          <p className="text-[28px] leading-8 font-medium text-ink tnum">{formatNumber(total)}</p>
          <p className="text-xs text-ink-3 mt-1">Total percakapan</p>

          <div className="flex h-2 rounded-full overflow-hidden bg-surface-raised mt-5" role="img" aria-label="Pembagian percakapan per saluran">
            {slices
              .filter((s) => s.conversations > 0)
              .map((s) => (
                <span
                  key={s.channel}
                  className="h-full first:rounded-l-full last:rounded-r-full border-r-2 border-white last:border-r-0"
                  style={{ width: `${ratePercent(s.conversations, total) ?? 0}%`, backgroundColor: s.color }}
                  title={`${s.label} · ${formatShare(s.conversations, total)}`}
                />
              ))}
          </div>

          <ul className="mt-5 divide-y divide-line">
            {slices.map((s) => (
              <li key={s.channel} className="flex items-center justify-between gap-3 h-12 text-sm min-w-0">
                <span className="flex items-center gap-2 min-w-0">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.color }} aria-hidden />
                  <ChannelIcon channel={s.channel} className="w-5 h-5 shrink-0" />
                  <span className="text-ink truncate">{s.label}</span>
                </span>
                <span className="flex items-baseline gap-3 shrink-0 tnum">
                  <span className="font-mono text-xs text-ink-3">{formatNumber(s.conversations)}</span>
                  <span className="w-14 text-right font-medium text-ink">{formatShare(s.conversations, total)}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <EmptyState message="Belum ada percakapan pada periode ini" heightClassName="h-[200px]" />
      )}
    </DashboardCard>
  );
}
