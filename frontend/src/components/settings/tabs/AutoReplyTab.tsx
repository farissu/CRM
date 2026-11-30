import React, { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Check, X } from 'lucide-react';
import { autoReplyApi } from '@/lib/api';
import type { AutoReplySettings } from '@/types';
import Switch from '../Switch';
import {
  BUTTON_PRIMARY,
  CARD,
  ICON,
  ICON_BUTTON,
  ICON_STROKE,
  INPUT,
  LABEL,
  NOTICE_ERROR,
  NOTICE_SUCCESS,
  SECTION_DESCRIPTION,
  SECTION_TITLE,
  TEXTAREA,
} from '../formStyles';

const DAY_OPTIONS = [
  { value: 1, label: 'Senin' },
  { value: 2, label: 'Selasa' },
  { value: 3, label: 'Rabu' },
  { value: 4, label: 'Kamis' },
  { value: 5, label: 'Jumat' },
  { value: 6, label: 'Sabtu' },
  { value: 0, label: 'Minggu' },
];

const EMPTY_SETTINGS: AutoReplySettings = {
  isEnabled: false,
  message: '',
  workingDays: [1, 2, 3, 4, 5],
  startTime: '09:00',
  endTime: '17:00',
  updatedAt: null,
};

export default function AutoReplyTab() {
  const [settings, setSettings] = useState<AutoReplySettings>(EMPTY_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    void loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await autoReplyApi.getSettings();
      setSettings(response.settings);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat pengaturan balasan otomatis');
    } finally {
      setLoading(false);
    }
  };

  const toggleDay = (day: number) => {
    setSettings((prev) => ({
      ...prev,
      workingDays: prev.workingDays.includes(day)
        ? prev.workingDays.filter((d) => d !== day)
        : [...prev.workingDays, day],
    }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      setError(null);
      setSaved(false);
      const response = await autoReplyApi.updateSettings({
        isEnabled: settings.isEnabled,
        message: settings.message,
        workingDays: settings.workingDays,
        startTime: settings.startTime,
        endTime: settings.endTime,
      });
      setSettings(response.settings);
      setSaved(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan pengaturan balasan otomatis';
      setError((err as { response?: { data?: { error?: string } } }).response?.data?.error ?? msg);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-ink-3">Memuat pengaturan…</p>;
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className={SECTION_TITLE}>Balasan otomatis di luar jam kerja</h2>
        <p className={SECTION_DESCRIPTION}>
          Pelanggan yang menghubungi di luar jam kerja menerima balasan otomatis. Percakapannya tetap muncul di
          tab Menunggu balasan agar tim bisa menindaklanjuti.
        </p>
      </div>

      {error && (
        <div className={NOTICE_ERROR}>
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => setError(null)} className={ICON_BUTTON} aria-label="Tutup">
            <X className={ICON} strokeWidth={ICON_STROKE} />
          </button>
        </div>
      )}

      {saved && (
        <div className={NOTICE_SUCCESS}>
          <Check className={ICON} strokeWidth={ICON_STROKE} />
          Pengaturan tersimpan
        </div>
      )}

      <section className={`${CARD} space-y-6`}>
        <Switch
          checked={settings.isEnabled}
          onChange={(isEnabled) => setSettings((prev) => ({ ...prev, isEnabled }))}
          label="Aktifkan balasan otomatis"
          isLabelVisible
        />

        <div>
          <span className={LABEL}>Hari kerja</span>
          <div className="flex flex-wrap gap-2">
            {DAY_OPTIONS.map((day) => {
              const isSelected = settings.workingDays.includes(day.value);
              return (
                <button
                  key={day.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => toggleDay(day.value)}
                  className={clsx(
                    'h-8 px-3 rounded-lg text-sm border transition-colors duration-150 ease-out',
                    isSelected
                      ? 'bg-accent-soft text-accent-strong border-accent/30 font-medium'
                      : 'bg-white text-ink-2 border-line hover:bg-surface-raised'
                  )}
                >
                  {day.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="auto-reply-start" className={LABEL}>Jam mulai</label>
              <input
                id="auto-reply-start"
                type="time"
                value={settings.startTime}
                onChange={(e) => setSettings((prev) => ({ ...prev, startTime: e.target.value }))}
                className={`${INPUT} font-mono tnum`}
              />
            </div>
            <div>
              <label htmlFor="auto-reply-end" className={LABEL}>Jam selesai</label>
              <input
                id="auto-reply-end"
                type="time"
                value={settings.endTime}
                onChange={(e) => setSettings((prev) => ({ ...prev, endTime: e.target.value }))}
                className={`${INPUT} font-mono tnum`}
              />
            </div>
          </div>
          <p className="text-xs text-ink-3 mt-2">
            Di luar hari dan jam ini, pesan masuk dibalas otomatis, paling banyak sekali per 24 jam untuk setiap percakapan.
          </p>
        </div>

        <div>
          <label htmlFor="auto-reply-message" className={LABEL}>Pesan balasan otomatis</label>
          <textarea
            id="auto-reply-message"
            value={settings.message}
            onChange={(e) => setSettings((prev) => ({ ...prev, message: e.target.value }))}
            placeholder="Terima kasih telah menghubungi kami. Saat ini di luar jam kerja (09.00–17.00, Senin–Jumat). Tim kami akan membalas secepatnya."
            rows={5}
            className={TEXTAREA}
          />
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving || (settings.isEnabled && !settings.message.trim())}
            className={BUTTON_PRIMARY}
          >
            {saving ? 'Menyimpan…' : 'Simpan pengaturan'}
          </button>
        </div>
      </section>
    </div>
  );
}
