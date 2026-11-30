import React, { useState, useEffect } from 'react';
import clsx from 'clsx';
import { Check, X, Instagram } from 'lucide-react';
import WhatsAppIcon from '@/components/common/WhatsAppIcon';
import type { Agent, Company } from '@/types';
import { companyApi, messageApi } from '@/lib/api';
import {
  BUTTON_PRIMARY,
  CARD,
  CARD_DESCRIPTION,
  CARD_TITLE,
  ICON,
  ICON_BUTTON,
  ICON_STROKE,
  INPUT,
  LABEL,
  NOTICE_ERROR,
  NOTICE_SUCCESS,
  SECTION_DESCRIPTION,
  SECTION_TITLE,
} from '../formStyles';

interface ApiIntegrationTabProps {
  agent?: Agent;
}

const SAVED_NOTICE_MS = 3000;

export default function ApiIntegrationTab({ agent }: ApiIntegrationTabProps) {
  const [webhookData, setWebhookData] = useState({ webhookUrl: '', webhookCallbackUrl: '' });
  const [webhookLoading, setWebhookLoading] = useState(false);
  const [webhookSuccess, setWebhookSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [channelsStatus, setChannelsStatus] = useState<{ whatsapp: boolean; instagram: boolean } | null>(null);

  useEffect(() => {
    void loadWebhookData();
  }, [agent?.companyId]);

  useEffect(() => {
    messageApi.getChannelsStatus().then(setChannelsStatus).catch(() => setChannelsStatus(null));
  }, []);

  const loadWebhookData = async () => {
    if (!agent?.companyId) return;
    try {
      setError(null);
      const response = await companyApi.getAllCompanies();
      const userCompany = (response.companies as Company[]).find(c => c.id === agent.companyId);
      if (userCompany) {
        setWebhookData({ webhookUrl: userCompany.webhookUrl || '', webhookCallbackUrl: userCompany.webhookCallbackUrl || '' });
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat konfigurasi webhook');
    }
  };

  const handleSaveWebhook = async () => {
    if (!agent?.companyId) { setError('Akun Anda belum terhubung ke perusahaan'); return; }
    try {
      setWebhookLoading(true);
      setError(null);
      setWebhookSuccess(false);
      await companyApi.updateWebhook(agent.companyId, webhookData);
      setWebhookSuccess(true);
      setTimeout(() => setWebhookSuccess(false), SAVED_NOTICE_MS);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi webhook';
      setError((err as { response?: { data?: { error?: string } } }).response?.data?.error ?? msg);
    } finally {
      setWebhookLoading(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className={SECTION_TITLE}>Integrasi API</h2>
        <p className={SECTION_DESCRIPTION}>Status kanal dan URL webhook untuk WhatsApp Business API atau platform pesan lain</p>
      </div>

      <ul className="bg-white rounded-xl border border-line divide-y divide-line">
        <ChannelStatusRow
          icon={<WhatsAppIcon className="w-4 h-4" />}
          name="WhatsApp"
          connected={channelsStatus?.whatsapp ?? null}
        />
        <ChannelStatusRow
          icon={<Instagram className={ICON} strokeWidth={ICON_STROKE} />}
          name="Instagram DM"
          connected={channelsStatus?.instagram ?? null}
        />
      </ul>

      {error && (
        <div className={NOTICE_ERROR}>
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => setError(null)} className={ICON_BUTTON} aria-label="Tutup">
            <X className={ICON} strokeWidth={ICON_STROKE} />
          </button>
        </div>
      )}

      {webhookSuccess && (
        <div className={NOTICE_SUCCESS}>
          <Check className={ICON} strokeWidth={ICON_STROKE} />
          Konfigurasi webhook tersimpan
        </div>
      )}

      <section className={`${CARD} space-y-6`}>
        <div>
          <h3 className={CARD_TITLE}>Webhook</h3>
          <p className={CARD_DESCRIPTION}>Endpoint harus menerima permintaan POST berisi JSON. Gunakan HTTPS.</p>
        </div>
        <div>
          <label htmlFor="webhook-url" className={LABEL}>URL webhook pesan masuk</label>
          <input
            id="webhook-url"
            type="url"
            value={webhookData.webhookUrl}
            onChange={(e) => setWebhookData({ ...webhookData, webhookUrl: e.target.value })}
            className={`${INPUT} font-mono`}
            placeholder="https://domain-anda.com/api/webhook/incoming"
          />
          <p className="text-xs text-ink-3 mt-1.5">Menerima pesan dari pelanggan lewat WhatsApp atau platform lain</p>
        </div>
        <div>
          <label htmlFor="webhook-callback-url" className={LABEL}>URL callback status</label>
          <input
            id="webhook-callback-url"
            type="url"
            value={webhookData.webhookCallbackUrl}
            onChange={(e) => setWebhookData({ ...webhookData, webhookCallbackUrl: e.target.value })}
            className={`${INPUT} font-mono`}
            placeholder="https://domain-anda.com/api/webhook/status"
          />
          <p className="text-xs text-ink-3 mt-1.5">Menerima status terkirim, diterima, dan dibaca untuk pesan yang Anda kirim</p>
        </div>
        <div className="flex justify-end">
          <button type="button" onClick={() => void handleSaveWebhook()} disabled={webhookLoading} className={BUTTON_PRIMARY}>
            {webhookLoading ? 'Menyimpan…' : 'Simpan konfigurasi'}
          </button>
        </div>
      </section>
    </div>
  );
}

interface ChannelStatusRowProps {
  icon: React.ReactNode;
  name: string;
  connected: boolean | null;
}

function ChannelStatusRow({ icon, name, connected }: ChannelStatusRowProps) {
  const status =
    connected === null
      ? { text: 'Memeriksa…', dot: 'bg-gray-300', tone: 'text-ink-3' }
      : connected
        ? { text: 'Terhubung', dot: 'bg-green-600', tone: 'text-ink-2' }
        : { text: 'Belum terhubung, tambahkan kredensial di .env', dot: 'bg-amber-500', tone: 'text-amber-700' };

  return (
    <li className="h-12 flex items-center gap-3 px-4">
      <span className="text-ink-3 flex-shrink-0">{icon}</span>
      <span className="text-sm font-medium text-ink flex-shrink-0">{name}</span>
      <span className={clsx('ml-auto flex items-center gap-2 text-sm min-w-0', status.tone)}>
        <span className={clsx('w-1.5 h-1.5 rounded-full flex-shrink-0', status.dot)} aria-hidden />
        <span className="truncate">{status.text}</span>
      </span>
    </li>
  );
}
