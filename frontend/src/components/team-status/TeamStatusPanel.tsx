'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Users, History } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { agentApi } from '@/lib/api';
import { socketClient } from '@/lib/socket';
import PageHeader from '@/components/ui/PageHeader';
import Avatar from '@/components/ui/Avatar';
import RoleBadge from '@/components/ui/RoleBadge';
import StatusHistoryModal from './StatusHistoryModal';
import AgentOverviewPanel from './AgentOverviewPanel';
import type { Agent, AgentStatusSummary } from '@/types';

function mergeStatus(agents: Agent[], update: AgentStatusSummary): Agent[] {
  return agents.map((a) => (a.id === update.id ? { ...a, status: update.status, statusUpdatedAt: update.statusUpdatedAt } : a));
}

export default function TeamStatusPanel() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [historyAgent, setHistoryAgent] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    void loadAgents();
  }, []);

  useEffect(() => {
    const handleUpdate = (update: AgentStatusSummary) => setAgents((prev) => mergeStatus(prev, update));
    socketClient.onAgentStatusUpdated(handleUpdate);
    return () => socketClient.offAgentStatusUpdated(handleUpdate);
  }, []);

  const loadAgents = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await agentApi.getAllAgents();
      setAgents(response.agents as Agent[]);
    } catch (err: unknown) {
      console.error('Failed to load agents:', err);
      setError('Gagal memuat data agent. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  const sortedAgents = useMemo(() => {
    return [...agents].sort((a, b) => {
      if (a.status !== b.status) return a.status === 'ACTIVE' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  }, [agents]);

  const activeCount = agents.filter((a) => a.status === 'ACTIVE').length;

  return (
    <div className="flex-1 min-w-0 flex flex-col bg-surface-page overflow-y-auto overflow-x-hidden">
      <PageHeader title="Dashboard agent" subtitle={`${activeCount} dari ${agents.length} agent online`} />

      <div className="w-full max-w-[1600px] mx-auto p-4 md:p-8 space-y-8">
        <AgentOverviewPanel />

        <section className="space-y-3">
          <h2 className="text-[15px] leading-6 font-medium text-ink">Status sekarang</h2>

          {error && (
            <div className="bg-red-50 border border-red-100 text-red-700 rounded-lg px-4 py-3 text-sm">{error}</div>
          )}

          {loading && <p className="text-ink-3 text-sm">Memuat data agent</p>}

          {sortedAgents.length > 0 && (
            <ul className="bg-white rounded-xl border border-line divide-y divide-line">
              {sortedAgents.map((item) => (
                <AgentStatusRow
                  key={item.id}
                  agent={item}
                  onShowHistory={() => setHistoryAgent({ id: item.id, name: item.name })}
                />
              ))}
            </ul>
          )}

          {!loading && agents.length === 0 && (
            <div className="text-center py-12 bg-white rounded-xl border border-line">
              <Users className="w-6 h-6 text-ink-3 mx-auto mb-2" strokeWidth={1.5} />
              <p className="text-sm text-ink-2">Belum ada agent</p>
            </div>
          )}
        </section>
      </div>

      {historyAgent && (
        <StatusHistoryModal agentId={historyAgent.id} agentName={historyAgent.name} onClose={() => setHistoryAgent(null)} />
      )}
    </div>
  );
}

function AgentStatusRow({ agent, onShowHistory }: { agent: Agent; onShowHistory: () => void }) {
  const isOnline = agent.status === 'ACTIVE';
  return (
    <li className="flex items-center justify-between gap-4 px-4 md:px-5 h-16">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <div className="relative flex-shrink-0">
          <Avatar name={agent.name} size="md" />
          <span
            className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${
              isOnline ? 'bg-green-600' : 'bg-gray-400'
            }`}
            aria-hidden
          />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium text-ink truncate">{agent.name}</p>
            <RoleBadge role={agent.role} />
          </div>
          <p className="text-xs text-ink-3">
            {isOnline ? 'Online' : 'Offline'}
            {agent.statusUpdatedAt && (
              <> · sejak {formatDistanceToNow(new Date(agent.statusUpdatedAt), { addSuffix: true, locale: idLocale })}</>
            )}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onShowHistory}
        className="h-8 flex items-center gap-1.5 px-3 rounded-lg border border-line bg-white text-sm text-ink-2 hover:bg-surface-raised hover:text-ink transition-colors duration-150 ease-out flex-shrink-0"
      >
        <History className="w-4 h-4" strokeWidth={1.5} />
        Riwayat
      </button>
    </li>
  );
}
