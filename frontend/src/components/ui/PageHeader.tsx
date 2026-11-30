import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

/** The one page header for every screen: neutral, 64 tall, title names the context. */
export default function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <header className="bg-white border-b border-line px-4 md:px-8 py-3 min-h-16 flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
      <div className="min-w-0">
        <h1 className="text-xl font-medium text-ink leading-7 truncate">{title}</h1>
        {subtitle && <p className="text-sm text-ink-3 leading-5 truncate">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  );
}
