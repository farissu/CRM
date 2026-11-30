import { ArrowRight } from 'lucide-react';
import { formatNumber } from './dashboardFormat';

interface AwaitingReplyCardProps {
  total: number;
  unassigned: number;
  onOpenInbox?: () => void;
}

/** Customers waiting on the team, in the same quiet dot-and-mono language as the inbox's waiting stamp. */
export default function AwaitingReplyCard({ total, unassigned, onOpenInbox }: AwaitingReplyCardProps) {
  return (
    <section className="bg-white rounded-xl border border-line p-5 md:p-6 flex flex-col min-w-0">
      <h3 className="text-[15px] leading-6 font-medium text-ink">Belum dibalas</h3>
      <p className="text-xs text-ink-3 leading-4">Pelanggan yang menunggu balasan</p>

      <p className="mt-5 text-[28px] leading-8 font-medium text-ink tnum">{formatNumber(total)}</p>
      <p className="mt-2 inline-flex items-center gap-1.5 font-mono text-xs text-ink-2 tnum">
        <span className="w-1.5 h-1.5 rounded-full bg-accent" aria-hidden />
        {formatNumber(unassigned)} belum ditugaskan
      </p>

      {onOpenInbox && (
        <button
          type="button"
          onClick={onOpenInbox}
          className="mt-auto pt-5 self-start flex items-center gap-1 text-xs font-medium text-accent-strong hover:text-ink transition-colors duration-150 ease-out"
        >
          Buka inbox
          <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
        </button>
      )}
    </section>
  );
}
