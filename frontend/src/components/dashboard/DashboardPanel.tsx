'use client';

import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { conversationApi, dashboardApi, labelApi } from '@/lib/api';
import type { Conversation, DashboardDateRange, DashboardStats, Label } from '@/types';
import PageHeader from '@/components/ui/PageHeader';
import KpiCard from './KpiCard';
import MessageTrendChart from './MessageTrendChart';
import ChannelDonut from './ChannelDonut';
import RecentConversationsTable from './RecentConversationsTable';
import ChannelAlerts, { DashboardLinkTab } from './ChannelAlerts';
import TopAgents from './TopAgents';
import AwaitingReplyCard from './AwaitingReplyCard';
import { LabelDistributionChart, PeakHoursChart } from './InsightCharts';
import RecentContacts from './RecentContacts';
import { formatDuration, formatNumber, percentChange, ratePercent } from './dashboardFormat';
import DateRangePicker from './DateRangePicker';
import { defaultDateRange, describeRange } from './dashboardDateRange';

// Enough recent conversations to fill the table and the recent-contacts list.
const RECENT_CONVERSATION_LIMIT = 100;

interface DashboardPanelProps {
  onNavigate?: (tab: DashboardLinkTab) => void;
}

export default function DashboardPanel({ onNavigate }: DashboardPanelProps) {
  // Defaults to the last 30 days, matching the backend's default.
  const [dateRange, setDateRange] = useState<DashboardDateRange>(() => defaultDateRange());
  const [reloadKey, setReloadKey] = useState(0);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [labels, setLabels] = useState<Label[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Ignore a slower response for a range the user has already switched away from.
    let isCurrent = true;
    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const [statsResponse, convResponse, labelsResponse] = await Promise.all([
          dashboardApi.getStats(dateRange),
          conversationApi.getConversations({ limit: RECENT_CONVERSATION_LIMIT }),
          labelApi.getLabels(),
        ]);
        if (!isCurrent) return;
        setStats(statsResponse);
        setConversations(convResponse.conversations);
        setLabels(labelsResponse.labels);
      } catch (err) {
        console.error('Failed to load dashboard data:', err);
        if (isCurrent) setError('Gagal memuat data dashboard. Silakan coba lagi.');
      } finally {
        if (isCurrent) setLoading(false);
      }
    };
    load();
    return () => {
      isCurrent = false;
    };
  }, [dateRange, reloadKey]);

  const periodLabel = describeRange(dateRange);
  const reload = () => setReloadKey((k) => k + 1);

  if (!stats) {
    return (
      <div className="flex-1 flex items-center justify-center bg-surface-page">
        {error ? (
          <ErrorBanner message={error} onRetry={reload} />
        ) : (
          <div className="flex items-center gap-3 text-sm text-ink-3">
            <span className="w-5 h-5 rounded-full border-2 border-line border-t-accent animate-spin" aria-hidden />
            Memuat dashboard
          </div>
        )}
      </div>
    );
  }

  return (
    // min-w-0 lets this flex child shrink to the viewport instead of growing to its widest
    // card; overflow-x-hidden is a backstop so nothing can ever add a sideways scrollbar.
    <div className="flex-1 min-w-0 flex flex-col bg-surface-page overflow-y-auto overflow-x-hidden">
      <PageHeader
        title="Dashboard"
        subtitle={`Ringkasan layanan pelanggan · ${periodLabel}`}
        actions={
          <>
            <DateRangePicker value={dateRange} onChange={setDateRange} />
            <button
              type="button"
              onClick={reload}
              disabled={loading}
              aria-label="Muat ulang"
              title="Muat ulang"
              className="w-9 h-9 rounded-lg bg-white border border-line text-ink-2 hover:bg-surface-raised hover:text-ink flex items-center justify-center disabled:opacity-60 transition-colors duration-150 ease-out"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.5} />
            </button>
          </>
        }
      />

      <div
        className={`w-full max-w-[1600px] mx-auto p-4 md:p-8 space-y-6 transition-opacity duration-150 ease-out ${
          loading ? 'opacity-60' : ''
        }`}
      >
        {error && <ErrorBanner message={error} onRetry={reload} />}

        <KpiRow stats={stats} />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 min-w-0">
            <MessageTrendChart data={stats.messageTrend} periodLabel={periodLabel} />
          </div>
          <ChannelDonut data={stats.channelDistribution} periodLabel={periodLabel} />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-7 min-w-0">
            <RecentConversationsTable
              conversations={conversations}
              onViewAll={onNavigate ? () => onNavigate('conversations') : undefined}
            />
          </div>
          <div className="xl:col-span-5 space-y-6 min-w-0">
            <ChannelAlerts alerts={stats.alerts} periodLabel={periodLabel} onNavigate={onNavigate} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <TopAgents agents={stats.topAgents} />
              <AwaitingReplyCard
                total={stats.awaitingReply.total}
                unassigned={stats.awaitingReply.unassigned}
                onOpenInbox={onNavigate ? () => onNavigate('conversations') : undefined}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <PeakHoursChart data={stats.peakHours} periodLabel={periodLabel} />
          <LabelDistributionChart data={stats.labelDistribution} />
        </div>

        <RecentContacts
          conversations={conversations}
          labels={labels}
          totalContacts={stats.contacts.total}
          newContacts={stats.contacts.newInRange}
          periodLabel={periodLabel}
        />
      </div>
    </div>
  );
}

function KpiRow({ stats }: { stats: DashboardStats }) {
  const { kpis } = stats;
  const { sla } = kpis;
  const slaRate = ratePercent(sla.met, sla.total);
  const prevSlaRate = ratePercent(sla.prevMet, sla.prevTotal);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
      <KpiCard
        isFeatured
        label="Rata-rata waktu respon"
        value={formatDuration(kpis.avgResponseMinutes)}
        subtitle="Waktu balas agent"
        trend={{ change: percentChange(kpis.avgResponseMinutes, kpis.prevAvgResponseMinutes), unit: '%', isLowerBetter: true }}
      />
      <KpiCard
        label="Percakapan selesai"
        value={formatNumber(kpis.resolvedConversations)}
        subtitle={`Dari ${formatNumber(kpis.activeConversations)} percakapan aktif`}
        trend={{ change: percentChange(kpis.resolvedConversations, kpis.prevResolvedConversations), unit: '%' }}
      />
      <KpiCard
        label={`SLA tercapai (≤ ${sla.targetHours} jam)`}
        value={slaRate === null ? '—' : `${slaRate.toFixed(1).replace('.', ',')}%`}
        subtitle={
          sla.total > 0
            ? `${formatNumber(sla.met)} dari ${formatNumber(sla.total)} tepat waktu`
            : 'Belum ada data'
        }
        trend={{ change: slaRate !== null && prevSlaRate !== null ? slaRate - prevSlaRate : null, unit: ' poin' }}
      />
      <KpiCard
        label="Agent online"
        value={formatNumber(kpis.agents.online)}
        valueSuffix={` / ${formatNumber(kpis.agents.total)}`}
        subtitle="Sedang aktif sekarang"
      />
    </div>
  );
}

function ErrorBanner({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="bg-red-50 border border-red-100 text-red-700 rounded-lg px-4 py-3 text-sm flex items-center justify-between gap-3">
      <span>{message}</span>
      <button type="button" onClick={onRetry} className="font-medium underline underline-offset-2 whitespace-nowrap">
        Coba lagi
      </button>
    </div>
  );
}
