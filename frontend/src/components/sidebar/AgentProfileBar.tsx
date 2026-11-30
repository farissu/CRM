import React, { useEffect, useState } from 'react';
import { agentApi } from '@/lib/api';
import { socketClient } from '@/lib/socket';
import clsx from 'clsx';
import Avatar from '@/components/ui/Avatar';
import RoleBadge from '@/components/ui/RoleBadge';
import type { Agent, AgentStatus, AgentStatusSummary } from '@/types';

interface AgentProfileBarProps {
  agent: Agent;
}

export default function AgentProfileBar({ agent }: AgentProfileBarProps) {
  const [status, setStatus] = useState<AgentStatus>(agent.status ?? 'OFFLINE');
  const [toggling, setToggling] = useState(false);

  useEffect(() => {
    if (agent.status) setStatus(agent.status);
  }, [agent.status]);

  useEffect(() => {
    const handleUpdate = (update: AgentStatusSummary) => {
      if (update.id === agent.id) setStatus(update.status);
    };
    socketClient.onAgentStatusUpdated(handleUpdate);
    return () => socketClient.offAgentStatusUpdated(handleUpdate);
  }, [agent.id]);

  const handleToggle = async () => {
    const nextStatus: AgentStatus = status === 'ACTIVE' ? 'OFFLINE' : 'ACTIVE';
    try {
      setToggling(true);
      const response = await agentApi.updateMyStatus(nextStatus);
      setStatus(response.agent.status);
    } catch {
      // Best-effort — the socket broadcast reconciles state if this silently failed.
    } finally {
      setToggling(false);
    }
  };

  const isActive = status === 'ACTIVE';

  return (
    <div className="bg-white border-b border-line px-4 py-3 flex items-center gap-3">
      <div className="relative flex-shrink-0">
        <Avatar name={agent.name} size="sm" />
        <span
          className={clsx(
            'absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white',
            isActive ? 'bg-green-600' : 'bg-gray-400'
          )}
          aria-hidden
        />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <p className="font-medium text-sm text-ink truncate">{agent.name}</p>
          <RoleBadge role={agent.role} />
        </div>
        <p className="text-xs text-ink-3 leading-4">{isActive ? 'Aktif' : 'Offline'}</p>
      </div>

      <button
        type="button"
        onClick={() => void handleToggle()}
        disabled={toggling}
        role="switch"
        aria-checked={isActive}
        aria-label={isActive ? 'Ubah ke offline' : 'Ubah ke aktif'}
        title={isActive ? 'Ubah ke offline' : 'Ubah ke aktif'}
        className={clsx(
          'relative w-9 h-5 rounded-full transition-colors duration-150 ease-out flex-shrink-0 disabled:opacity-50',
          isActive ? 'bg-green-600' : 'bg-gray-300'
        )}
      >
        <span
          className={clsx(
            'absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow-soft-sm transition-transform duration-150 ease-out',
            isActive ? 'translate-x-4' : 'translate-x-0'
          )}
        />
      </button>
    </div>
  );
}
