import clsx from 'clsx';

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  /** Show the label next to the switch; otherwise it is only announced. */
  isLabelVisible?: boolean;
  disabled?: boolean;
}

/** A small on/off switch. The accent marks "on", nothing else. */
export default function Switch({ checked, onChange, label, isLabelVisible = false, disabled = false }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={isLabelVisible ? undefined : label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
    >
      <span
        className={clsx(
          'relative inline-flex w-8 h-5 rounded-full transition-colors duration-150 ease-out flex-shrink-0',
          checked ? 'bg-accent-strong bg-grad-button' : 'bg-gray-300'
        )}
      >
        <span
          className={clsx(
            'absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-150 ease-out',
            checked && 'translate-x-3'
          )}
        />
      </span>
      {isLabelVisible && <span className="text-sm text-ink">{label}</span>}
    </button>
  );
}
