import DashboardCard, { EmptyState } from './DashboardCard';
import Avatar from '@/components/ui/Avatar';
import { formatDuration, formatNumber } from './dashboardFormat';
import { CHART_COLORS } from './chartTheme';
import type { DashboardTopAgent } from '@/types';

interface TopAgentsProps {
  agents: DashboardTopAgent[];
}

/** Ranked list: the leader's bar in the accent, the rest neutral. */
export default function TopAgents({ agents }: TopAgentsProps) {
  const leaderResolved = agents[0]?.resolved ?? 0;

  return (
    <DashboardCard title="Agent teratas" subtitle="Berdasarkan percakapan selesai">
      {agents.length === 0 ? (
        <EmptyState message="Belum ada percakapan yang diselesaikan" heightClassName="h-32" />
      ) : (
        <ol className="space-y-4">
          {agents.map((agent, index) => (
            <li key={agent.id} className="flex items-center gap-3">
              <span className="w-4 font-mono text-xs text-ink-3 text-right shrink-0 tnum">{index + 1}</span>
              <Avatar name={agent.name} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm text-ink truncate">{agent.name}</p>
                  <p className="text-sm font-medium text-ink tnum">{formatNumber(agent.resolved)}</p>
                </div>
                <div className="flex items-center gap-2 mt-1.5">
                  <div className="h-1 flex-1 rounded-full bg-surface-raised overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${leaderResolved > 0 ? (agent.resolved / leaderResolved) * 100 : 0}%`,
                        backgroundColor: index === 0 ? CHART_COLORS.accent : CHART_COLORS.neutralSoft,
                      }}
                    />
                  </div>
                  <span className="font-mono text-[11px] text-ink-3 whitespace-nowrap tnum" title="Rata-rata waktu respon">
                    {formatDuration(agent.avgResponseMinutes)}
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </DashboardCard>
  );
}
