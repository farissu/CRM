'use client';

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import DashboardCard, { EmptyState } from './DashboardCard';
import { formatNumber, ratePercent } from './dashboardFormat';
import { AXIS_TICK, CHART_COLORS, TOOLTIP_LABEL_STYLE, TOOLTIP_STYLE } from './chartTheme';
import type { DashboardStats } from '@/types';

const PEAK_CHART_HEIGHT = 200;

/** Incoming messages per hour: neutral bars, the busiest hour in the accent. */
export function PeakHoursChart({ data, periodLabel }: { data: DashboardStats['peakHours']; periodLabel: string }) {
  const hasData = data.some((d) => d.messages > 0);
  const peak = hasData ? data.reduce((best, d) => (d.messages > best.messages ? d : best), data[0]) : null;

  return (
    <DashboardCard
      title="Jam sibuk"
      subtitle={peak ? `Tersibuk pukul ${peak.hour} · ${periodLabel}` : `Pesan masuk per jam · ${periodLabel}`}
    >
      {hasData ? (
        <ResponsiveContainer width="100%" height={PEAK_CHART_HEIGHT}>
          <BarChart data={data} margin={{ top: 4, right: 4, left: -8, bottom: 0 }}>
            <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
            <XAxis dataKey="hour" tick={AXIS_TICK} tickLine={false} axisLine={false} minTickGap={16} dy={6} />
            <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} allowDecimals={false} width={36} />
            <Tooltip
              formatter={(value) => [formatNumber(Number(value)), 'Pesan masuk']}
              labelFormatter={(label) => `Pukul ${label}`}
              contentStyle={TOOLTIP_STYLE}
              labelStyle={TOOLTIP_LABEL_STYLE}
              cursor={{ fill: CHART_COLORS.cursorFill }}
            />
            <Bar dataKey="messages" radius={[3, 3, 0, 0]} maxBarSize={24}>
              {data.map((d) => (
                <Cell key={d.hour} fill={d.hour === peak?.hour ? CHART_COLORS.accent : CHART_COLORS.neutralSoft} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      ) : (
        <EmptyState message="Belum ada pesan masuk pada periode ini" heightClassName="h-[200px]" />
      )}
    </DashboardCard>
  );
}

/** Contacts per label as a ranked list with thin bars; the label color is only the dot. */
export function LabelDistributionChart({ data }: { data: DashboardStats['labelDistribution'] }) {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const ranked = [...data].sort((a, b) => b.value - a.value);
  const leaderValue = ranked[0]?.value ?? 0;

  return (
    <DashboardCard title="Distribusi label" subtitle="Jumlah kontak per label">
      {ranked.length > 0 ? (
        <ul className="space-y-4 max-h-[200px] overflow-y-auto pr-1">
          {ranked.map((entry, index) => (
            <li key={entry.id} className="min-w-0">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 min-w-0">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: entry.color }} aria-hidden />
                  <span className="text-ink truncate">{entry.name}</span>
                </span>
                <span className="flex items-baseline gap-3 shrink-0 tnum">
                  <span className="font-mono text-xs text-ink-3">{formatNumber(entry.value)}</span>
                  <span className="w-10 text-right text-ink-2">{Math.round(ratePercent(entry.value, total) ?? 0)}%</span>
                </span>
              </div>
              <div className="h-1 rounded-full bg-surface-raised mt-2 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${leaderValue > 0 ? (entry.value / leaderValue) * 100 : 0}%`,
                    backgroundColor: index === 0 ? CHART_COLORS.accent : CHART_COLORS.neutralSoft,
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState message="Belum ada label yang dipasang ke kontak" heightClassName="h-[200px]" />
      )}
    </DashboardCard>
  );
}
