import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';

interface DashboardCardProps {
  title: string;
  subtitle?: string;
  action?: { label: string; onClick: () => void };
  headerRight?: ReactNode;
  className?: string;
  children: ReactNode;
}

export default function DashboardCard({ title, subtitle, action, headerRight, className = '', children }: DashboardCardProps) {
  return (
    <section className={`bg-white rounded-xl border border-line p-5 md:p-6 min-w-0 ${className}`}>
      <header className="flex items-start justify-between gap-3 mb-5">
        <div className="min-w-0">
          <h3 className="text-[15px] leading-6 font-medium text-ink">{title}</h3>
          {subtitle && <p className="text-xs text-ink-3 leading-4">{subtitle}</p>}
        </div>
        {headerRight}
        {action && (
          <button
            type="button"
            onClick={action.onClick}
            className="flex items-center gap-1 text-xs font-medium text-accent-strong hover:text-ink whitespace-nowrap transition-colors duration-150 ease-out"
          >
            {action.label}
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>
        )}
      </header>
      {children}
    </section>
  );
}

export function EmptyState({ message, heightClassName = 'h-40' }: { message: string; heightClassName?: string }) {
  return (
    <div className={`flex items-center justify-center ${heightClassName}`}>
      <p className="text-sm text-ink-3">{message}</p>
    </div>
  );
}
