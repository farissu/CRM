'use client';

import React, { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Copy, Check } from 'lucide-react';
import type { MessageTemplate } from '@/types';
import { templateApi } from '@/lib/api';
import PageHeader from '@/components/ui/PageHeader';
import TemplateMessagePreview from './TemplateMessagePreview';
import {
  BTN_GHOST,
  BackButton,
  CARD_CLASS,
  DetailList,
  ICON_STROKE,
  LANGUAGE_LABELS,
  QUALITY_STATUS,
  StatusBadge,
  TEMPLATE_STATUS,
  TemplatePreviewPanel,
  ViewShell,
  formatCategory,
} from './broadcastUi';

interface TemplateDetailProps {
  template: MessageTemplate;
  onBack: () => void;
}

const COPIED_RESET_MS = 2000;

export default function TemplateDetail({ template, onBack }: TemplateDetailProps) {
  const [wabaId, setWabaId] = useState<string | null>(null);
  const [namespace, setNamespace] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void templateApi.getWabaInfo().then(res => {
      if (!cancelled) {
        setWabaId(res.wabaId);
        setNamespace(res.namespace);
      }
    }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const header = template.components.find(c => c.type === 'HEADER');

  const headerMediaUrl =
    header?.format && header.format !== 'TEXT'
      ? header.example?.header_handle?.[0]
      : undefined;
  const isResolvableMediaUrl = Boolean(headerMediaUrl?.startsWith('http'));

  const handleCopyMediaLink = () => {
    if (!headerMediaUrl) return;
    void navigator.clipboard.writeText(headerMediaUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), COPIED_RESET_MS);
    });
  };

  const quality = QUALITY_STATUS[template.qualityScore ?? 'UNKNOWN'] ?? QUALITY_STATUS.UNKNOWN;
  const status = TEMPLATE_STATUS[template.status];
  const mono = (value: string | null) => <span className="font-mono text-xs tnum">{value ?? '—'}</span>;

  const rows: [string, React.ReactNode][] = [
    ['Status', <StatusBadge key="status" tone={status?.tone ?? 'neutral'}>{status?.label ?? template.status}</StatusBadge>],
    ['WABA ID', mono(wabaId)],
    ['Kategori', formatCategory(template.category)],
    ['Bahasa', LANGUAGE_LABELS[template.language] ?? template.language],
    ['Kualitas', <StatusBadge key="quality" tone={quality.tone}>{quality.label}</StatusBadge>],
    ['Harga broadcast', '—'],
    ['Namespace', mono(namespace)],
    ['Diperiksa oleh', '—'],
    ['Dibuat oleh', 'Sharing Happiness'],
    ['Alasan ditolak', template.rejectedReason ?? '—'],
  ];

  return (
    <ViewShell
      header={
        <PageHeader
          title={template.name}
          subtitle="Detail template WhatsApp"
          actions={<BackButton label="Daftar template" onClick={onBack} />}
        />
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
        <div className={clsx(CARD_CLASS, 'overflow-hidden')}>
          <DetailList rows={rows} />
        </div>

        <TemplatePreviewPanel
          className="lg:sticky lg:top-0"
          action={
            isResolvableMediaUrl && (
              <button type="button" onClick={handleCopyMediaLink} className={clsx(BTN_GHOST, 'h-6 text-xs')}>
                {copied ? <Check className="w-3.5 h-3.5" strokeWidth={ICON_STROKE} /> : <Copy className="w-3.5 h-3.5" strokeWidth={ICON_STROKE} />}
                {copied ? 'Tersalin' : 'Salin tautan media'}
              </button>
            )
          }
        >
          <TemplateMessagePreview components={template.components} />
        </TemplatePreviewPanel>
      </div>
    </ViewShell>
  );
}
