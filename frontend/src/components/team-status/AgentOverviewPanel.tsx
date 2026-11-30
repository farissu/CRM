'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Users, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { dashboardApi } from '@/lib/api';
import Avatar from '@/components/ui/Avatar';
import RoleBadge from '@/components/ui/RoleBadge';
import KpiCard from '@/components/dashboard/KpiCard';
import { formatDuration, formatNumber } from '@/components/dashboard/dashboardFormat';
import { AXIS_TICK, CHART_COLORS, TOOLTIP_LABEL_STYLE, TOOLTIP_STYLE } from '@/components/dashboard/chartTheme';
import type { AgentPerformanceStats, AgentPerformanceRow, DashboardPeriod } from '@/types';

const EMPTY_STATS: AgentPerformanceStats = {
  range: { start: '', end: '' },
  summary: { totalAgents: 0, activeNow: 0, messagesSent: 0, messagesSentByBot: 0, messagesSentByHuman: 0, resolvedInRange: 0, avgResponseMinutes: null, totalActiveHours: 0 },
  agents: [],
};

const PERIOD_OPTIONS: { value: DashboardPeriod; label: string; phrase: string }[] = [
  { value: 'today', label: 'Hari ini', phrase: 'hari ini' },
  { value: 'week', label: 'Minggu ini', phrase: 'minggu ini' },
  { value: 'month', label: 'Bulan ini', phrase: 'bulan ini' },
  { value: 'custom', label: 'Kustom', phrase: '' },
];

const CHART_HEIGHT = 300;
const TOP_AGENT_LIMIT = 8;
const SERIES_LABEL = { Resolved: 'Selesai', Open: 'Terbuka' } as const;

type SortKey = 'name' | 'totalConversations' | 'messagesSent' | 'avgResponseMinutes' | 'activeMinutes';
type SortState = { key: SortKey; dir: 'asc' | 'desc' };

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function AgentOverviewPanel() {
  const [stats, setStats] = useState<AgentPerformanceStats>(EMPTY_STATS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState<SortState>({ key: 'totalConversations', dir: 'desc' });
  const [period, setPeriod] = useState<DashboardPeriod>('today');
  const [customStart, setCustomStart] = useState(todayIsoDate());
  const [customEnd, setCustomEnd] = useState(todayIsoDate());

  useEffect(() => {
    if (period === 'custom' && (!customStart || !customEnd)) return;
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period, customStart, customEnd]);

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await dashboardApi.getAgentStats(
        period === 'custom' ? { period, startDate: customStart, endDate: customEnd } : { period }
      );
      setStats(response);
    } catch (err: unknown) {
      console.error('Failed to load agent dashboard:', err);
      setError('Gagal memuat dashboard agent. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  const toggleSort = (key: SortKey) => {
    setSort((prev) => (prev.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'desc' }));
  };

  const sortedAgents = useMemo(() => {
    const dirMultiplier = sort.dir === 'asc' ? 1 : -1;
    return [...stats.agents].sort((a, b) => {
      if (sort.key === 'name') return a.name.localeCompare(b.name) * dirMultiplier;
      const aVal = a[sort.key] ?? -1;
      const bVal = b[sort.key] ?? -1;
      return (aVal - bVal) * dirMultiplier;
    });
  }, [stats.agents, sort]);

  const messagesRanking = useMemo(
    () => [...stats.agents].sort((a, b) => b.messagesSent - a.messagesSent).slice(0, TOP_AGENT_LIMIT),
    [stats.agents]
  );

  const workloadChartData = useMemo(
    () =>
      [...stats.agents]
        .sort((a, b) => b.totalConversations - a.totalConversations)
        .slice(0, TOP_AGENT_LIMIT)
        .map((a) => ({ name: a.name, Open: a.openConversations, Resolved: a.resolvedConversations })),
    [stats.agents]
  );

  const periodLabel =
    period === 'custom' ? `${customStart} – ${customEnd}` : PERIOD_OPTIONS.find((o) => o.value === period)?.phrase ?? '';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1 bg-surface-raised p-1 rounded-lg" role="tablist" aria-label="Periode">
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              role="tab"
              aria-selected={period === opt.value}
              onClick={() => setPeriod(opt.value)}
              className={`h-8 px-3 rounded-md text-sm transition-colors duration-150 ease-out ${
                period === opt.value ? 'bg-white text-ink font-medium shadow-soft' : 'text-ink-2 hover:text-ink'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {period === 'custom' && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={customStart}
              max={customEnd}
              onChange={(e) => setCustomStart(e.target.value)}
              aria-label="Tanggal mulai"
              className="h-9 px-3 bg-white border border-line rounded-lg text-sm text-ink tnum focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
            />
            <span className="text-ink-3 text-sm">sampai</span>
            <input
              type="date"
              value={customEnd}
              min={customStart}
              max={todayIsoDate()}
              onChange={(e) => setCustomEnd(e.target.value)}
              aria-label="Tanggal akhir"
              className="h-9 px-3 bg-white border border-line rounded-lg text-sm text-ink tnum focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
            />
          </div>
        )}
        {loading && <span className="text-xs text-ink-3">Memuat</span>}
      </div>

      {error && <div className="bg-red-50 border border-red-100 text-red-700 rounded-lg px-4 py-3 text-sm">{error}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
        <KpiCard
          isFeatured
          label="Online sekarang"
          value={formatNumber(stats.summary.activeNow)}
          valueSuffix={` / ${formatNumber(stats.summary.totalAgents)}`}
          subtitle="Agent online"
        />
        <KpiCard
          label="Pesan terkirim"
          value={formatNumber(stats.summary.messagesSent)}
          subtitle={`${formatNumber(stats.summary.messagesSentByHuman)} agent · ${formatNumber(stats.summary.messagesSentByBot)} AI`}
        />
        <KpiCard label="Percakapan selesai" value={formatNumber(stats.summary.resolvedInRange)} subtitle={capitalize(periodLabel)} />
        <KpiCard label="Rata-rata respon" value={formatDuration(stats.summary.avgResponseMinutes)} subtitle={capitalize(periodLabel)} />
        <KpiCard
          label="Total jam aktif"
          value={`${formatNumber(stats.summary.totalActiveHours)}j`}
          subtitle={`Semua agent · ${periodLabel}`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-white rounded-xl border border-line p-5 md:p-6 min-w-0">
          <header className="flex items-start justify-between gap-3 mb-5">
            <div>
              <h3 className="text-[15px] leading-6 font-medium text-ink">Beban percakapan</h3>
              <p className="text-xs text-ink-3">Percakapan per agent · {periodLabel}</p>
            </div>
            <div className="hidden sm:flex items-center gap-4 text-xs text-ink-3">
              <LegendSwatch label={SERIES_LABEL.Resolved} color={CHART_COLORS.accent} />
              <LegendSwatch label={SERIES_LABEL.Open} color={CHART_COLORS.neutralSoft} />
            </div>
          </header>
          {workloadChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
              <BarChart data={workloadChartData} margin={{ top: 4, right: 4, left: -8, bottom: 0 }}>
                <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
                <XAxis dataKey="name" tick={AXIS_TICK} tickLine={false} axisLine={false} interval={0} dy={6} />
                <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} allowDecimals={false} width={36} />
                <Tooltip
                  formatter={(value, name) => [
                    formatNumber(Number(value)),
                    SERIES_LABEL[name as keyof typeof SERIES_LABEL] ?? name,
                  ]}
                  contentStyle={TOOLTIP_STYLE}
                  labelStyle={TOOLTIP_LABEL_STYLE}
                  cursor={{ fill: CHART_COLORS.cursorFill }}
                />
                <Bar dataKey="Resolved" stackId="a" fill={CHART_COLORS.accent} maxBarSize={40} />
                <Bar dataKey="Open" stackId="a" fill={CHART_COLORS.neutralSoft} radius={[3, 3, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-ink-3 text-sm text-center py-16">Belum ada percakapan yang ditugaskan</p>
          )}
        </section>

        <MessagesRanking agents={messagesRanking} periodLabel={periodLabel} />
      </div>

      <section className="bg-white rounded-xl border border-line overflow-hidden">
        <header className="px-5 md:px-6 py-4 border-b border-line">
          <h3 className="text-[15px] leading-6 font-medium text-ink">Detail kinerja agent</h3>
          <p className="text-xs text-ink-3">{capitalize(periodLabel)}</p>
        </header>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-ink-3 border-b border-line">
                <SortableHeader label="Agent" sortKey="name" sort={sort} onSort={toggleSort} />
                <th className="px-4 h-10 font-medium">Status</th>
                <th className="px-4 h-10 font-medium text-right">Terbuka</th>
                <th className="px-4 h-10 font-medium text-right">Selesai</th>
                <SortableHeader label="Total" sortKey="totalConversations" sort={sort} onSort={toggleSort} align="right" />
                <SortableHeader label="Pesan" sortKey="messagesSent" sort={sort} onSort={toggleSort} align="right" />
                <SortableHeader label="Rata-rata respon" sortKey="avgResponseMinutes" sort={sort} onSort={toggleSort} align="right" />
                <SortableHeader label="Aktif" sortKey="activeMinutes" sort={sort} onSort={toggleSort} align="right" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {sortedAgents.map((row) => (
                <AgentRow key={row.id} row={row} />
              ))}
            </tbody>
          </table>
        </div>
        {!loading && stats.agents.length === 0 && (
          <div className="text-center py-12">
            <Users className="w-6 h-6 text-ink-3 mx-auto mb-2" strokeWidth={1.5} />
            <p className="text-ink-2 text-sm">Belum ada data agent</p>
          </div>
        )}
      </section>
    </div>
  );
}

function capitalize(text: string): string {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

function LegendSwatch({ label, color }: { label: string; color: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: color }} aria-hidden />
      {label}
    </span>
  );
}

/** Messages sent per agent as a ranked list — smaller and different in kind from the main chart. */
function MessagesRanking({ agents, periodLabel }: { agents: AgentPerformanceRow[]; periodLabel: string }) {
  const leader = agents[0]?.messagesSent ?? 0;
  const hasData = agents.some((a) => a.messagesSent > 0);

  return (
    <section className="bg-white rounded-xl border border-line p-5 md:p-6 min-w-0">
      <header className="mb-5">
        <h3 className="text-[15px] leading-6 font-medium text-ink">Pesan terkirim per agent</h3>
        <p className="text-xs text-ink-3">{capitalize(periodLabel)}</p>
      </header>
      {hasData ? (
        <ol className="space-y-4">
          {agents.map((agent, index) => (
            <li key={agent.id} className="min-w-0">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-ink truncate">{agent.name}</span>
                <span className="font-medium text-ink tnum">{formatNumber(agent.messagesSent)}</span>
              </div>
              <div className="h-1 rounded-full bg-surface-raised mt-1.5 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${leader > 0 ? (agent.messagesSent / leader) * 100 : 0}%`,
                    backgroundColor: index === 0 ? CHART_COLORS.accent : CHART_COLORS.neutralSoft,
                  }}
                />
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-ink-3 text-sm text-center py-16">Belum ada pesan pada periode ini</p>
      )}
    </section>
  );
}

function SortableHeader({
  label, sortKey, sort, onSort, align = 'left',
}: { label: string; sortKey: SortKey; sort: SortState; onSort: (key: SortKey) => void; align?: 'left' | 'right' }) {
  const active = sort.key === sortKey;
  const Icon = !active ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th className={`px-4 h-10 font-medium ${align === 'right' ? 'text-right' : 'text-left'}`} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-1 hover:text-ink transition-colors duration-150 ease-out ${active ? 'text-ink' : ''}`}
      >
        {label}
        <Icon className="w-3 h-3" strokeWidth={1.5} />
      </button>
    </th>
  );
}

function AgentRow({ row }: { row: AgentPerformanceRow }) {
  const isOnline = row.status === 'ACTIVE';
  return (
    <tr className="hover:bg-surface-page transition-colors duration-150 ease-out">
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <Avatar name={row.name} size="sm" />
          <div className="min-w-0">
            <p className="text-ink truncate">{row.name}</p>
            <div className="flex items-center gap-1 mt-0.5">
              <RoleBadge role={row.role} />
              {row.isBot && (
                <span className="inline-flex items-center h-5 px-1.5 rounded text-[11px] leading-none font-medium border bg-surface-raised text-ink-2 border-line">
                  AI
                </span>
              )}
            </div>
          </div>
        </div>
      </td>
      <td className="px-4 py-3">
        <span className="inline-flex items-center gap-1.5 text-ink-2">
          <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-green-600' : 'bg-gray-400'}`} aria-hidden />
          {isOnline ? 'Online' : 'Offline'}
        </span>
      </td>
      <td className="px-4 py-3 text-right tnum text-ink-2">{formatNumber(row.openConversations)}</td>
      <td className="px-4 py-3 text-right tnum text-ink-2">{formatNumber(row.resolvedConversations)}</td>
      <td className="px-4 py-3 text-right tnum font-medium text-ink">{formatNumber(row.totalConversations)}</td>
      <td className="px-4 py-3 text-right tnum text-ink-2">{formatNumber(row.messagesSent)}</td>
      <td className="px-4 py-3 text-right tnum text-ink-2">{formatDuration(row.avgResponseMinutes)}</td>
      <td className="px-4 py-3 text-right tnum text-ink-2">{formatDuration(row.activeMinutes)}</td>
    </tr>
  );
}
