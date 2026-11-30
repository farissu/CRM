'use client';

import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronDown } from 'lucide-react';
import type { DashboardDateRange } from '@/types';
import { businessToday, formatRange, matchPreset, RANGE_PRESETS, validateRange } from './dashboardDateRange';

const INPUT_CLASS =
  'mt-1 w-full h-9 px-2 bg-white border border-line rounded-lg text-sm text-ink tnum focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20';

interface DateRangePickerProps {
  value: DashboardDateRange;
  onChange: (range: DashboardDateRange) => void;
}

export default function DateRangePicker({ value, onChange }: DateRangePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState<DashboardDateRange>(value);
  const rootRef = useRef<HTMLDivElement>(null);
  const today = businessToday();
  const activePreset = matchPreset(value, today);
  const draftError = validateRange(draft, today);

  // Close on a click outside the picker or on Escape.
  useEffect(() => {
    if (!isOpen) return;
    const handlePointer = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setIsOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  const open = () => {
    setDraft(value);
    setIsOpen(true);
  };

  const apply = (range: DashboardDateRange) => {
    onChange(range);
    setIsOpen(false);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => (isOpen ? setIsOpen(false) : open())}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className="h-9 flex items-center gap-2 text-sm bg-white border border-line text-ink rounded-lg px-3 hover:bg-surface-raised transition-colors duration-150 ease-out"
      >
        <CalendarDays className="w-4 h-4 text-ink-3 shrink-0" strokeWidth={1.5} />
        <span className="whitespace-nowrap tnum">{formatRange(value)}</span>
        {activePreset && <span className="hidden sm:inline text-xs text-ink-3">{activePreset.label}</span>}
        <ChevronDown
          className={`w-4 h-4 text-ink-3 transition-transform duration-150 ease-out ${isOpen ? 'rotate-180' : ''}`}
          strokeWidth={1.5}
        />
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Pilih rentang tanggal"
          className="absolute z-30 mt-2 left-0 sm:left-auto sm:right-0 w-[320px] max-w-[calc(100vw-2rem)] bg-white rounded-xl border border-line shadow-float p-4 text-ink"
        >
          <p className="text-xs font-medium text-ink-3 mb-2">Pilihan cepat</p>
          <div className="grid grid-cols-2 gap-2 mb-4">
            {RANGE_PRESETS.map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={() => apply(preset.resolve(today))}
                className={`h-9 text-sm px-3 rounded-lg border text-left transition-colors duration-150 ease-out ${
                  activePreset?.key === preset.key
                    ? 'border-accent/40 bg-accent-soft text-accent-strong font-medium'
                    : 'border-line text-ink hover:bg-surface-raised'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <p className="text-xs font-medium text-ink-3 mb-2">Rentang khusus</p>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-ink-2">
              Dari
              <input
                type="date"
                value={draft.startDate}
                max={draft.endDate || today}
                onChange={(e) => setDraft((d) => ({ ...d, startDate: e.target.value }))}
                className={INPUT_CLASS}
              />
            </label>
            <label className="text-xs text-ink-2">
              Sampai
              <input
                type="date"
                value={draft.endDate}
                min={draft.startDate}
                max={today}
                onChange={(e) => setDraft((d) => ({ ...d, endDate: e.target.value }))}
                className={INPUT_CLASS}
              />
            </label>
          </div>
          {draftError && <p className="text-xs text-red-600 mt-2">{draftError}</p>}

          <div className="flex justify-end gap-2 mt-4">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="h-9 text-sm font-medium px-3 rounded-lg text-ink-2 hover:bg-surface-raised transition-colors duration-150 ease-out"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => apply(draft)}
              disabled={draftError !== null}
              className="h-9 text-sm font-medium px-4 rounded-lg bg-accent-strong bg-grad-button text-white hover:bg-saas-800 disabled:opacity-50 transition-colors duration-150 ease-out"
            >
              Terapkan
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
