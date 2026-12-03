import React, { useState } from 'react';
import { User, Bell, Tag, Building2, Users, Zap, MessageSquareText, Clock, Repeat } from 'lucide-react';
import type { Agent } from '@/types';
import PageHeader from '@/components/ui/PageHeader';
import TabButton from './TabButton';
import ProfileTab from './tabs/ProfileTab';
import CompaniesTab from './tabs/CompaniesTab';
import AgentsTab from './tabs/AgentsTab';
import LabelsTab from './tabs/LabelsTab';
import QuickReplyTab from './tabs/QuickReplyTab';
import ApiIntegrationTab from './tabs/ApiIntegrationTab';
import AutoReplyTab from './tabs/AutoReplyTab';
import AutoFollowUpTab from './tabs/AutoFollowUpTab';
import { CARD, ICON, ICON_STROKE, SECTION_DESCRIPTION, SECTION_TITLE } from './formStyles';

type SettingsTab = 'profile' | 'companies' | 'agents' | 'labels' | 'quick-reply' | 'auto-reply' | 'auto-follow-up' | 'api-integration' | 'notifications';

interface SettingsPanelProps {
  agentName?: string;
  agent?: Agent;
  onProfileUpdate?: () => void;
  defaultTab?: SettingsTab;
}

interface TabEntry {
  tab: SettingsTab;
  label: string;
  icon: React.ReactNode;
  isAdminOnly: boolean;
  /** Not shown in the menu yet; flip to false once the feature exists. */
  isHidden?: boolean;
}

const TAB_ENTRIES: TabEntry[] = [
  { tab: 'profile', label: 'Akun', icon: <User className={ICON} strokeWidth={ICON_STROKE} />, isAdminOnly: true },
  { tab: 'companies', label: 'Perusahaan', icon: <Building2 className={ICON} strokeWidth={ICON_STROKE} />, isAdminOnly: true },
  { tab: 'agents', label: 'Agent', icon: <Users className={ICON} strokeWidth={ICON_STROKE} />, isAdminOnly: true },
  { tab: 'labels', label: 'Label', icon: <Tag className={ICON} strokeWidth={ICON_STROKE} />, isAdminOnly: false },
  { tab: 'quick-reply', label: 'Balasan cepat', icon: <MessageSquareText className={ICON} strokeWidth={ICON_STROKE} />, isAdminOnly: false },
  { tab: 'auto-reply', label: 'Balasan otomatis', icon: <Clock className={ICON} strokeWidth={ICON_STROKE} />, isAdminOnly: false },
  { tab: 'auto-follow-up', label: 'Follow-up otomatis', icon: <Repeat className={ICON} strokeWidth={ICON_STROKE} />, isAdminOnly: false },
  { tab: 'api-integration', label: 'Integrasi API', icon: <Zap className={ICON} strokeWidth={ICON_STROKE} />, isAdminOnly: true },
  { tab: 'notifications', label: 'Notifikasi', icon: <Bell className={ICON} strokeWidth={ICON_STROKE} />, isAdminOnly: true, isHidden: true },
];

export default function SettingsPanel({ agent, onProfileUpdate, defaultTab }: SettingsPanelProps) {
  // AGENT only manages the day-to-day inbox settings — everything administrative
  // (own profile, companies, agents, API keys, notifications) stays ADMIN+ only.
  const isPlainAgent = agent?.role === 'AGENT';
  const [activeTab, setActiveTab] = useState<SettingsTab>(defaultTab || (isPlainAgent ? 'labels' : 'profile'));
  const entries = TAB_ENTRIES.filter((entry) => !entry.isHidden && (!isPlainAgent || !entry.isAdminOnly));

  return (
    <div className="flex-1 min-w-0 flex flex-col bg-surface-page">
      <PageHeader title="Pengaturan" />

      <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
        <nav
          aria-label="Bagian pengaturan"
          className="md:w-60 flex-shrink-0 bg-white border-b md:border-b-0 md:border-r border-line p-2 md:p-3 overflow-x-auto"
        >
          <div className="flex md:flex-col gap-1 md:gap-0.5">
            {entries.map((entry) => (
              <TabButton
                key={entry.tab}
                icon={entry.icon}
                label={entry.label}
                active={activeTab === entry.tab}
                onClick={() => setActiveTab(entry.tab)}
              />
            ))}
          </div>
        </nav>

        <div className="flex-1 min-w-0 overflow-y-auto p-4 md:p-8">
          {!isPlainAgent && activeTab === 'profile' && <ProfileTab agent={agent} onProfileUpdate={onProfileUpdate} />}
          {!isPlainAgent && activeTab === 'companies' && <CompaniesTab agent={agent} />}
          {!isPlainAgent && activeTab === 'agents' && <AgentsTab agent={agent} />}
          {activeTab === 'labels' && <LabelsTab />}
          {activeTab === 'quick-reply' && <QuickReplyTab />}
          {activeTab === 'auto-reply' && <AutoReplyTab />}
          {activeTab === 'auto-follow-up' && <AutoFollowUpTab />}
          {!isPlainAgent && activeTab === 'api-integration' && <ApiIntegrationTab agent={agent} />}
          {!isPlainAgent && activeTab === 'notifications' && (
            <div className="max-w-3xl space-y-6">
              <div>
                <h2 className={SECTION_TITLE}>Notifikasi</h2>
                <p className={SECTION_DESCRIPTION}>Atur kapan Waku memberi tahu Anda</p>
              </div>
              <div className={CARD}>
                <p className="text-sm text-ink-3">Pengaturan notifikasi belum tersedia</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
