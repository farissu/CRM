import React from 'react';
import clsx from 'clsx';
import { Instagram, Settings, LogOut, Radio, LayoutDashboard, Users } from 'lucide-react';
import WhatsAppIcon from '@/components/common/WhatsAppIcon';
import type { Role } from '@/types';

type Tab = 'conversations' | 'instagram' | 'dashboard' | 'broadcast' | 'team-status' | 'settings';

interface MainNavigationProps {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
  onLogout: () => void;
  agentName?: string;
  agentRole?: Role;
  hideMobileNav?: boolean;
}

interface NavEntry {
  tab: Tab;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
  isAdminOnly?: boolean;
}

const ICON_CLASS = 'w-5 h-5';
const ICON_STROKE = 1.5;

const NAV_ENTRIES: NavEntry[] = [
  // shortLabel must fit a 1/7 slot of a 360px phone (≈ 50px at 11px Inter 500).
  { tab: 'conversations', label: 'WhatsApp', shortLabel: 'WA', icon: <WhatsAppIcon className={ICON_CLASS} /> },
  { tab: 'instagram', label: 'Instagram', shortLabel: 'IG', icon: <Instagram className={ICON_CLASS} strokeWidth={ICON_STROKE} /> },
  { tab: 'broadcast', label: 'Broadcast', shortLabel: 'Broadcast', icon: <Radio className={ICON_CLASS} strokeWidth={ICON_STROKE} /> },
  {
    tab: 'dashboard',
    label: 'Dashboard',
    shortLabel: 'Dasbor',
    icon: <LayoutDashboard className={ICON_CLASS} strokeWidth={ICON_STROKE} />,
    isAdminOnly: true,
  },
  {
    tab: 'team-status',
    label: 'Dashboard agent',
    shortLabel: 'Agent',
    icon: <Users className={ICON_CLASS} strokeWidth={ICON_STROKE} />,
    isAdminOnly: true,
  },
  { tab: 'settings', label: 'Pengaturan', shortLabel: 'Setelan', icon: <Settings className={ICON_CLASS} strokeWidth={ICON_STROKE} /> },
];

export default function MainNavigation({
  activeTab,
  onTabChange,
  onLogout,
  agentName,
  agentRole,
  hideMobileNav,
}: MainNavigationProps) {
  // AGENT has no access to either dashboard — just the WhatsApp/Instagram inboxes, Broadcast, and Settings.
  const showDashboards = agentRole !== 'AGENT';
  const entries = NAV_ENTRIES.filter((entry) => showDashboards || !entry.isAdminOnly);

  return (
    <>
      {/* Desktop side rail */}
      <nav
        aria-label="Navigasi utama"
        className="hidden md:flex w-16 bg-grad-rail flex-col items-center py-4 gap-1 flex-shrink-0"
      >
        <div className="w-10 h-10 mb-4 flex items-center justify-center">
          <img src="/logo.svg" alt="Waku" className="w-10 h-10" />
        </div>

        {entries.map((entry) => (
          <NavItem
            key={entry.tab}
            icon={entry.icon}
            label={entry.label}
            active={activeTab === entry.tab}
            onClick={() => onTabChange(entry.tab)}
          />
        ))}

        <div className="flex-1" />

        <NavItem
          icon={<LogOut className={ICON_CLASS} strokeWidth={ICON_STROKE} />}
          label={agentName ? `Keluar (${agentName})` : 'Keluar'}
          active={false}
          onClick={onLogout}
        />
      </nav>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Navigasi utama"
        className={clsx(
          'md:hidden order-last w-full bg-white border-t border-line flex items-stretch justify-around flex-shrink-0',
          hideMobileNav && 'hidden'
        )}
      >
        {entries.map((entry) => (
          <MobileNavItem
            key={entry.tab}
            icon={entry.icon}
            label={entry.shortLabel}
            active={activeTab === entry.tab}
            onClick={() => onTabChange(entry.tab)}
          />
        ))}
        <MobileNavItem
          icon={<LogOut className={ICON_CLASS} strokeWidth={ICON_STROKE} />}
          label="Keluar"
          active={false}
          onClick={onLogout}
        />
      </nav>
    </>
  );
}

interface NavItemProps {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
}

function NavItem({ icon, label, active, onClick }: NavItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      className={clsx(
        'w-10 h-10 rounded-lg flex items-center justify-center relative group transition-colors duration-150 ease-out',
        active ? 'bg-white text-accent-deep' : 'text-white/70 hover:bg-white/10 hover:text-white'
      )}
    >
      {icon}
      <span className="absolute left-full ml-2 px-2 py-1 bg-ink text-white text-xs rounded-md opacity-0 group-hover:opacity-100 transition-opacity duration-150 whitespace-nowrap pointer-events-none z-50">
        {label}
      </span>
    </button>
  );
}

interface MobileNavItemProps {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
}

function MobileNavItem({ icon, label, active, onClick }: MobileNavItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={clsx(
        'flex-1 min-w-0 flex flex-col items-center justify-center gap-1 py-2 transition-colors duration-150',
        active ? 'text-accent-strong' : 'text-ink-3'
      )}
    >
      {icon}
      <span className="text-[11px] font-medium leading-none truncate max-w-full px-1">{label}</span>
    </button>
  );
}
