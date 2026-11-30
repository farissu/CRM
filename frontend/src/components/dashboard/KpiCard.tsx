export interface KpiTrend {
  /** Change vs the previous period; null hides the line. */
  change: number | null;
  unit: '%' | ' poin';
  /** Response time: going down is the good direction. */
  isLowerBetter?: boolean;
}

interface KpiCardProps {
  label: string;
  value: string;
  valueSuffix?: string;
  subtitle: string;
  trend?: KpiTrend;
  /** The one card per dashboard that carries the Biru Senja gradient. */
  isFeatured?: boolean;
}

/** A stat card is a number: label, figure, change with what it compares to, context. */
export default function KpiCard({ label, value, valueSuffix, subtitle, trend, isFeatured = false }: KpiCardProps) {
  return (
    <div
      className={
        isFeatured
          ? 'bg-grad-brand text-white rounded-xl p-5 flex flex-col min-w-0 h-full'
          : 'bg-white rounded-xl border border-line p-5 flex flex-col min-w-0 h-full'
      }
    >
      <p className={`text-sm truncate ${isFeatured ? 'text-white/85' : 'text-ink-2'}`}>{label}</p>
      <p className={`mt-2 text-[28px] leading-8 font-medium tnum ${isFeatured ? 'text-white' : 'text-ink'}`}>
        {value}
        {valueSuffix && <span className={`text-base ${isFeatured ? 'text-white/75' : 'text-ink-3'}`}>{valueSuffix}</span>}
      </p>
      {trend && <TrendLine {...trend} isOnGradient={isFeatured} />}
      <p className={`text-xs mt-auto pt-3 truncate ${isFeatured ? 'text-white/75' : 'text-ink-3'}`} title={subtitle}>
        {subtitle}
      </p>
    </div>
  );
}

const COMPARE_LABEL = 'vs periode sebelumnya';

interface TrendLineProps extends KpiTrend {
  isOnGradient?: boolean;
}

function TrendLine({ change, unit, isLowerBetter = false, isOnGradient = false }: TrendLineProps) {
  const quietTone = isOnGradient ? 'text-white/75' : 'text-ink-3';
  if (change === null || !Number.isFinite(change)) {
    return <p className={`text-xs mt-1 ${quietTone}`}>Belum ada pembanding</p>;
  }
  const rounded = Math.round(Math.abs(change));
  if (rounded === 0) {
    return <p className={`text-xs mt-1 tnum ${quietTone}`}>Sama {COMPARE_LABEL}</p>;
  }
  const isUp = change > 0;
  const isGood = isUp !== isLowerBetter;
  // Green and red don't read on the gradient, so there the change sits in a white chip.
  const changeTone = isOnGradient
    ? 'bg-white/20 text-white font-medium rounded px-1'
    : isGood ? 'text-green-600' : 'text-red-600';
  return (
    <p className="text-xs mt-1 tnum" title="Dibanding periode sebelumnya">
      <span className={changeTone}>
        {isUp ? '+' : '−'}
        {rounded}
        {unit}
      </span>{' '}
      <span className={quietTone}>{COMPARE_LABEL}</span>
    </p>
  );
}
