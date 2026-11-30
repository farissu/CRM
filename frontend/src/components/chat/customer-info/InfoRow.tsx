import { useEffect, useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';

const COPIED_FEEDBACK_MS = 1500;

interface InfoRowProps {
  label: string;
  children: ReactNode;
  /** When set, shows a copy button that copies this text. */
  copyValue?: string;
}

export default function InfoRow({ label, children, copyValue }: InfoRowProps) {
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (!isCopied) return;
    const id = window.setTimeout(() => setIsCopied(false), COPIED_FEEDBACK_MS);
    return () => window.clearTimeout(id);
  }, [isCopied]);

  const handleCopy = () => {
    if (!copyValue) return;
    navigator.clipboard
      .writeText(copyValue)
      .then(() => setIsCopied(true))
      .catch((err: unknown) => console.error('[InfoRow] copy failed', err));
  };

  return (
    <div className="flex items-center gap-3 py-2.5 border-b border-line last:border-b-0">
      <div className="flex-1 min-w-0">
        <p className="text-xs text-ink-3 leading-4">{label}</p>
        <div className="text-sm text-ink leading-5 mt-0.5 break-words">{children}</div>
      </div>
      {copyValue && (
        <button
          type="button"
          onClick={handleCopy}
          className="w-8 h-8 flex items-center justify-center rounded-lg text-ink-3 hover:text-ink hover:bg-surface-raised transition-colors duration-150 flex-shrink-0"
          aria-label={isCopied ? `${label} disalin` : `Salin ${label.toLowerCase()}`}
          title={isCopied ? 'Disalin' : 'Salin'}
        >
          {isCopied ? (
            <Check className="w-4 h-4 text-emerald-600" strokeWidth={1.5} />
          ) : (
            <Copy className="w-4 h-4" strokeWidth={1.5} />
          )}
        </button>
      )}
    </div>
  );
}
