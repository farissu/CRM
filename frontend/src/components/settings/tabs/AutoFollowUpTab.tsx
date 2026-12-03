import React, { useEffect, useMemo, useState } from 'react';
import { Check, CheckCircle, XCircle, X } from 'lucide-react';
import { autoFollowUpApi, templateApi } from '@/lib/api';
import type { AutoFollowUpSettings, MessageTemplate } from '@/types';
import Switch from '../Switch';
import {
  BUTTON_PRIMARY,
  CARD,
  CARD_TITLE,
  ICON,
  ICON_BUTTON,
  ICON_STROKE,
  LABEL,
  NOTICE_ERROR,
  NOTICE_SUCCESS,
  SECTION_DESCRIPTION,
  SECTION_TITLE,
  SELECT,
} from '../formStyles';

// Matches the backend: {{1}} is filled with the contact's name, nothing else can be.
const MAX_TEMPLATE_VARIABLES = 1;

// Mirrors backend/src/utils/follow-up.util.ts and autoFollowUp.service.ts — keep in step.
const SEND_RULES = [
  'Kontak berlabel Inbound dan chat lewat WhatsApp',
  'Pesan terakhir adalah balasan bot atau agent atas chat pelanggan',
  'Pelanggan tidak membalas lagi selama 2 jam (dicek tiap 5 menit, jadi bisa sampai sekitar 2 jam 5 menit)',
  'Balasan itu dikirim setelah follow-up otomatis diaktifkan',
];

const SKIP_RULES = [
  'Percakapan sudah diselesaikan (resolve)',
  'Pelanggan yang terakhir chat, karena masih menunggu dibalas',
  'Pesan terakhir berupa broadcast atau balasan otomatis di luar jam kerja',
  'Sudah pernah dikirimi follow-up dan pelanggan belum membalas lagi. Follow-up hanya sekali untuk setiap kali pelanggan diam',
  'Kontak Instagram, karena template hanya bisa dikirim lewat WhatsApp',
];

const NOTES = [
  'Mengaktifkan fitur tidak mengirim ke percakapan lama. Hanya balasan setelah fitur aktif yang dihitung.',
  'Follow-up tercatat di percakapan. Kalau gagal terkirim, pesannya ditandai gagal dan tidak dikirim ulang.',
  'Follow-up tidak dihitung sebagai balasan agent di dashboard (SLA dan waktu respons).',
];

interface RuleListProps {
  title: string;
  items: readonly string[];
  isAllowed: boolean;
}

function RuleList({ title, items, isAllowed }: RuleListProps) {
  const Icon = isAllowed ? CheckCircle : XCircle;
  return (
    <div>
      <h4 className="text-sm font-medium text-ink-2 mb-2">{title}</h4>
      <ul className="space-y-1.5">
        {items.map((item) => (
          <li key={item} className="flex gap-2 text-sm text-ink-2">
            <Icon
              className={`${ICON} flex-shrink-0 mt-0.5 ${isAllowed ? 'text-green-600' : 'text-ink-3'}`}
              strokeWidth={ICON_STROKE}
              aria-hidden="true"
            />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function countBodyVariables(template: MessageTemplate): number {
  const body = template.components.find((c) => c.type === 'BODY');
  return new Set(body?.text?.match(/\{\{\d+\}\}/g) ?? []).size;
}

function getBodyText(template: MessageTemplate | undefined): string {
  return template?.components.find((c) => c.type === 'BODY')?.text ?? '';
}

function getErrorMessage(err: unknown, fallback: string): string {
  const apiError = (err as { response?: { data?: { error?: string } } }).response?.data?.error;
  if (apiError) return apiError;
  return err instanceof Error ? err.message : fallback;
}

export default function AutoFollowUpTab() {
  const [isEnabled, setIsEnabled] = useState(false);
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [savedTemplate, setSavedTemplate] = useState<AutoFollowUpSettings['template']>(null);
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    void loadData();
  }, []);

  const applySettings = (settings: AutoFollowUpSettings) => {
    setIsEnabled(settings.isEnabled);
    setTemplateId(settings.templateId);
    setSavedTemplate(settings.template);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [settingsRes, templatesRes] = await Promise.all([autoFollowUpApi.getSettings(), templateApi.getTemplates()]);
      applySettings(settingsRes.settings);
      setTemplates(templatesRes.templates);
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Gagal memuat pengaturan follow-up otomatis'));
    } finally {
      setLoading(false);
    }
  };

  const usableTemplates = useMemo(
    () => templates.filter((t) => t.status === 'APPROVED' && countBodyVariables(t) <= MAX_TEMPLATE_VARIABLES),
    [templates]
  );
  const selectedTemplate = usableTemplates.find((t) => t.id === templateId);
  // The saved template may have been paused or changed since; say so instead of
  // silently showing an empty picker.
  const isSavedTemplateUnusable = templateId !== null && !selectedTemplate;

  const handleSave = async () => {
    try {
      setSaving(true);
      setError(null);
      setSaved(false);
      const response = await autoFollowUpApi.updateSettings({ isEnabled, templateId: selectedTemplate?.id ?? null });
      applySettings(response.settings);
      setSaved(true);
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Gagal menyimpan pengaturan follow-up otomatis'));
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
        <h2 className={SECTION_TITLE}>Follow-up otomatis</h2>
        <p className={SECTION_DESCRIPTION}>
          Kirim template secara otomatis ke pelanggan yang tidak membalas lagi 2 jam setelah dibalas bot atau agent.
          Baca aturan pengiriman di bawah.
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
        <Switch checked={isEnabled} onChange={setIsEnabled} label="Aktifkan follow-up otomatis" isLabelVisible />

        <div>
          <label htmlFor="auto-follow-up-template" className={LABEL}>Template follow-up</label>
          <select
            id="auto-follow-up-template"
            value={selectedTemplate?.id ?? ''}
            onChange={(e) => setTemplateId(e.target.value || null)}
            className={SELECT}
          >
            <option value="">Pilih template</option>
            {usableTemplates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.language})
              </option>
            ))}
          </select>
          <p className="text-xs text-ink-3 mt-2">
            Hanya template WhatsApp yang sudah disetujui, dengan paling banyak satu variabel. {'{{1}}'} diisi nama kontak.
          </p>
          {isSavedTemplateUnusable && (
            <p className="text-xs text-red-600 mt-1">
              Template tersimpan{savedTemplate ? ` (${savedTemplate.name})` : ''} tidak bisa dipakai lagi. Pilih template lain.
            </p>
          )}
        </div>

        {selectedTemplate && (
          <div>
            <span className={LABEL}>Pratinjau isi</span>
            <p className="whitespace-pre-wrap rounded-lg border border-line bg-surface-raised px-3 py-2 text-sm text-ink-2">
              {getBodyText(selectedTemplate)}
            </p>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving || (isEnabled && !selectedTemplate)}
            className={BUTTON_PRIMARY}
          >
            {saving ? 'Menyimpan…' : 'Simpan pengaturan'}
          </button>
        </div>
      </section>

      <section className={`${CARD} space-y-5`} aria-labelledby="auto-follow-up-rules">
        <h3 id="auto-follow-up-rules" className={CARD_TITLE}>Aturan pengiriman</h3>
        <RuleList title="Dikirim kalau semua ini terpenuhi" items={SEND_RULES} isAllowed />
        <RuleList title="Tidak dikirim kalau" items={SKIP_RULES} isAllowed={false} />
        <div>
          <h4 className="text-sm font-medium text-ink-2 mb-2">Perlu diketahui</h4>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-ink-3">
            {NOTES.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
