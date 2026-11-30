import { useId, useState, type ComponentType, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import clsx from 'clsx';

interface InfoSectionProps {
  title: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number | string }>;
  count?: number;
  action?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}

/** One collapsible block of the customer info panel. */
export default function InfoSection({ title, icon: Icon, count, action, defaultOpen = true, children }: InfoSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const contentId = useId();

  return (
    <section className="border-b border-line">
      <div className="flex items-center gap-2 pr-3">
        <button
          type="button"
          onClick={() => setIsOpen(open => !open)}
          aria-expanded={isOpen}
          aria-controls={contentId}
          className="flex-1 min-w-0 flex items-center gap-3 h-14 pl-5 text-left hover:bg-surface-page transition-colors duration-150"
        >
          <span className="w-8 h-8 rounded-lg bg-surface-raised flex items-center justify-center flex-shrink-0">
            <Icon className="w-4 h-4 text-ink-2" strokeWidth={1.5} />
          </span>
          <span className="flex-1 min-w-0 text-sm font-medium text-ink truncate">{title}</span>
          {count !== undefined && (
            <span className="min-w-5 h-5 px-1.5 rounded-full bg-surface-raised text-[11px] font-medium text-ink-2 flex items-center justify-center tnum">
              {count}
            </span>
          )}
          <ChevronDown
            className={clsx('w-4 h-4 text-ink-3 transition-transform duration-150', isOpen && 'rotate-180')}
            strokeWidth={1.5}
          />
        </button>
        {action}
      </div>
      {isOpen && (
        <div id={contentId} className="px-5 pb-4">
          {children}
        </div>
      )}
    </section>
  );
}
