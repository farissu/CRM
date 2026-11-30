import React from 'react';
import clsx from 'clsx';

interface TabButtonProps {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
}

export default function TabButton({ icon, label, active, onClick }: TabButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={clsx(
        'flex-shrink-0 md:w-full h-9 flex items-center gap-2.5 px-3 rounded-lg text-sm text-left whitespace-nowrap transition-colors duration-150 ease-out',
        active ? 'bg-accent-soft text-accent-strong font-medium' : 'text-ink-2 hover:bg-surface-raised hover:text-ink'
      )}
    >
      <span className={clsx('flex-shrink-0', active ? 'text-accent-strong' : 'text-ink-3')}>{icon}</span>
      <span>{label}</span>
    </button>
  );
}
