'use client';

import { Area, ComposedChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import DashboardCard, { EmptyState } from './DashboardCard';
import { formatDayLabel, formatFullDay, formatNumber } from './dashboardFormat';
import { AXIS_TICK, CHART_COLORS, TOOLTIP_LABEL_STYLE, TOOLTIP_STYLE } from './chartTheme';
import type { DashboardStats } from '@/types';

const CHART_HEIGHT = 320;
const SERIES_LABEL = { inbound: 'Pesan masuk', outbound: 'Pesan terkirim' } as const;
const TREND_FILL_ID = 'trend-fill-biru-senja';
const TREND_STROKE = '#2f4a66';
const TREND_FILL_TOP = '#597ea3';
const TREND_FILL_BOTTOM = '#8db6dc';

interface MessageTrendChartProps {
  data: DashboardStats['messageTrend'];
  periodLabel: string;
}

/** The dashboard's main chart: replies sent lead in the accent, incoming messages sit beside them in neutral. */
export default function MessageTrendChart({ data, periodLabel }: MessageTrendChartProps) {
  const hasData = data.some((d) => d.inbound > 0 || d.outbound > 0);
  const totalInbound = data.reduce((sum, d) => sum + d.inbound, 0);
  const totalOutbound = data.reduce((sum, d) => sum + d.outbound, 0);

  return (
    <DashboardCard
      title="Grafik pesan"
      subtitle={`Pesan masuk dan terkirim · ${periodLabel}`}
      headerRight={
        <dl className="hidden sm:flex items-start gap-6">
          <LegendFigure label={SERIES_LABEL.outbound} value={totalOutbound} swatchClassName="bg-accent" />
          <LegendFigure label={SERIES_LABEL.inbound} value={totalInbound} swatchClassName="bg-gray-400" />
        </dl>
      }
    >
      {hasData ? (
        <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
          <ComposedChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
            <defs>
              <linearGradient id={TREND_FILL_ID} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={TREND_FILL_TOP} stopOpacity={0.4} />
                <stop offset="100%" stopColor={TREND_FILL_BOTTOM} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={formatDayLabel}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              minTickGap={32}
              dy={8}
            />
            <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} allowDecimals={false} width={40} />
            <Tooltip
              labelFormatter={(label) => formatFullDay(String(label))}
              formatter={(value, name) => [
                formatNumber(Number(value)),
                SERIES_LABEL[name as keyof typeof SERIES_LABEL] ?? name,
              ]}
              contentStyle={TOOLTIP_STYLE}
              labelStyle={TOOLTIP_LABEL_STYLE}
              cursor={{ stroke: CHART_COLORS.neutralSoft, strokeWidth: 1 }}
            />
            <Line
              type="monotone"
              dataKey="inbound"
              stroke={CHART_COLORS.neutral}
              strokeWidth={1.5}
              dot={false}
              activeDot={{ r: 3, strokeWidth: 0, fill: CHART_COLORS.neutral }}
            />
            <Area
              type="monotone"
              dataKey="outbound"
              stroke={TREND_STROKE}
              strokeWidth={2}
              fill={`url(#${TREND_FILL_ID})`}
              fillOpacity={1}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: '#ffffff', fill: TREND_STROKE }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      ) : (
        <EmptyState message="Belum ada pesan pada periode ini" heightClassName="h-[320px]" />
      )}
    </DashboardCard>
  );
}

function LegendFigure({ label, value, swatchClassName }: { label: string; value: number; swatchClassName: string }) {
  return (
    <div className="text-right">
      <dt className="flex items-center justify-end gap-1.5 text-xs text-ink-3">
        <span className={`w-3 h-0.5 rounded-full ${swatchClassName}`} aria-hidden />
        {label}
      </dt>
      <dd className="text-base font-medium text-ink tnum leading-6">{formatNumber(value)}</dd>
    </div>
  );
}
