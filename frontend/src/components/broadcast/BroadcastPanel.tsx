'use client';

import React, { useState, useEffect } from 'react';
import clsx from 'clsx';
import { Send, LayoutTemplate, RefreshCw, Plus, Trash2, Search } from 'lucide-react';
import type { MessageTemplate } from '@/types';
import { templateApi } from '@/lib/api';
import PageHeader from '@/components/ui/PageHeader';
import CreateTemplateWizard from './CreateTemplateWizard';
import OutboundMessageList from './OutboundMessageList';
import TemplateDetail from './TemplateDetail';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  CARD_CLASS,
  EmptyState,
  ErrorNotice,
  ICON_BUTTON,
  ICON_STROKE,
  INPUT_CLASS,
  LANGUAGE_LABELS,
  StatusBadge,
  TABLE_HEAD_ROW,
  TD_CLASS,
  TD_MUTED_CLASS,
  TEMPLATE_STATUS,
  TH_CLASS,
  TR_CLASS,
  ViewShell,
  formatCategory,
} from './broadcastUi';

type SubView = 'wa-broadcast' | 'wa-templates';

export default function BroadcastPanel() {
  const [activeView, setActiveView] = useState<SubView>('wa-templates');
  const [showWizard, setShowWizard] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<MessageTemplate | null>(null);
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (activeView === 'wa-templates') void loadTemplates();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeView]);

  const loadTemplates = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await templateApi.getTemplates();
      setTemplates(res.templates);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat template');
    } finally {
      setLoading(false);
    }
  };

  const handleSync = async () => {
    try {
      setSyncing(true);
      setError(null);
      const res = await templateApi.syncTemplates();
      setTemplates(res.templates);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menyinkronkan template');
    } finally {
      setSyncing(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Hapus template "${name}"? Tindakan ini tidak bisa dibatalkan.`)) return;
    try {
      setDeletingId(id);
      await templateApi.deleteTemplate(id);
      setTemplates(prev => prev.filter(t => t.id !== id));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus template');
    } finally {
      setDeletingId(null);
    }
  };

  const filtered = templates.filter(t => t.name.toLowerCase().includes(search.toLowerCase()));

  const handleChangeView = (v: SubView) => {
    setActiveView(v);
    setShowWizard(false);
    setSelectedTemplate(null);
  };

  const renderTemplatesView = () => {
    if (showWizard) {
      return (
        <CreateTemplateWizard
          onBack={() => setShowWizard(false)}
          onSuccess={() => { setShowWizard(false); void loadTemplates(); }}
        />
      );
    }
    if (selectedTemplate) {
      return <TemplateDetail template={selectedTemplate} onBack={() => setSelectedTemplate(null)} />;
    }
    return (
      <ViewShell
        header={
          <PageHeader
            title="Template WhatsApp"
            subtitle="Pesan yang disetujui Meta untuk dikirim lewat broadcast"
            actions={
              <>
                <button type="button" onClick={() => void handleSync()} disabled={syncing} className={BTN_SECONDARY}>
                  <RefreshCw className={clsx('w-4 h-4', syncing && 'animate-spin')} strokeWidth={ICON_STROKE} />
                  Sinkronkan
                </button>
                <button type="button" onClick={() => setShowWizard(true)} className={BTN_PRIMARY}>
                  <Plus className="w-4 h-4" strokeWidth={ICON_STROKE} />
                  Buat template
                </button>
              </>
            }
          />
        }
      >
        {error && <ErrorNotice message={error} />}

        <div className={clsx(CARD_CLASS, 'overflow-hidden')}>
          <div className="flex items-center justify-between gap-3 px-4 py-3 flex-wrap">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-3" strokeWidth={ICON_STROKE} />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Cari template"
                aria-label="Cari template"
                className={clsx(INPUT_CLASS, 'pl-9')}
              />
            </div>
            {!loading && templates.length > 0 && (
              <span className="font-mono text-xs tnum text-ink-3">{filtered.length} template</span>
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-ink-3 border-t border-line">
              <RefreshCw className="w-4 h-4 animate-spin" strokeWidth={ICON_STROKE} />
              Memuat template
            </div>
          ) : filtered.length === 0 ? (
            <div className="border-t border-line">
              <EmptyState
                icon={LayoutTemplate}
                title={search ? 'Tidak ada template yang cocok' : 'Belum ada template'}
                hint={search ? 'Coba kata kunci lain' : 'Buat template pertama, lalu kirim lewat broadcast setelah disetujui Meta'}
                action={
                  !search && (
                    <button type="button" onClick={() => setShowWizard(true)} className={BTN_PRIMARY}>
                      <Plus className="w-4 h-4" strokeWidth={ICON_STROKE} />
                      Buat template
                    </button>
                  )
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className={TABLE_HEAD_ROW}>
                    <th className={TH_CLASS}>Nama</th>
                    <th className={TH_CLASS}>Akun WhatsApp</th>
                    <th className={TH_CLASS}>Kategori</th>
                    <th className={TH_CLASS}>Status</th>
                    <th className={TH_CLASS}>Bahasa</th>
                    <th className="w-12" aria-label="Aksi" />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(t => {
                    const status = TEMPLATE_STATUS[t.status];
                    return (
                      <tr key={t.id} className={TR_CLASS}>
                        <td className={TD_CLASS}>
                          <button
                            type="button"
                            onClick={() => setSelectedTemplate(t)}
                            className="font-medium text-ink hover:text-accent-strong transition-colors duration-150 text-left"
                          >
                            {t.name}
                          </button>
                        </td>
                        <td className={TD_MUTED_CLASS}>Sharing Happiness</td>
                        <td className={TD_MUTED_CLASS}>{formatCategory(t.category)}</td>
                        <td className="px-4">
                          {status ? <StatusBadge tone={status.tone}>{status.label}</StatusBadge> : <StatusBadge tone="neutral">{t.status}</StatusBadge>}
                        </td>
                        <td className={TD_MUTED_CLASS}>{LANGUAGE_LABELS[t.language] ?? t.language}</td>
                        <td className="px-2 text-right">
                          <button
                            type="button"
                            onClick={() => void handleDelete(t.id, t.name)}
                            disabled={deletingId === t.id}
                            className={clsx(ICON_BUTTON, 'hover:text-red-600')}
                            aria-label={`Hapus template ${t.name}`}
                            title="Hapus"
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={ICON_STROKE} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </ViewShell>
    );
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col md:flex-row overflow-hidden">
      <SubNav activeView={activeView} onChangeView={handleChangeView} />
      <main className="flex-1 min-w-0 min-h-0 flex flex-col bg-surface-page overflow-hidden">
        {activeView === 'wa-broadcast' ? <OutboundMessageList /> : renderTemplatesView()}
      </main>
    </div>
  );
}

interface SubNavProps {
  activeView: SubView;
  onChangeView: (v: SubView) => void;
}

const SUB_NAV_ITEMS: { view: SubView; section: string; label: string; icon: React.ElementType }[] = [
  { view: 'wa-broadcast', section: 'Broadcast', label: 'Broadcast WhatsApp', icon: Send },
  { view: 'wa-templates', section: 'Template', label: 'Template WhatsApp', icon: LayoutTemplate },
];

function SubNav({ activeView, onChangeView }: SubNavProps) {
  return (
    <>
      {/* Desktop: secondary sidebar */}
      <nav aria-label="Menu broadcast" className="hidden md:flex w-60 bg-white border-r border-line flex-col px-3 py-4 shrink-0">
        <p className="px-3 text-sm font-medium text-ink mb-2">Pesan keluar</p>
        {SUB_NAV_ITEMS.map(item => (
          <div key={item.view}>
            <p className="px-3 pt-6 pb-2 text-xs font-medium text-ink-3">{item.section}</p>
            <NavRow item={item} active={activeView === item.view} onClick={() => onChangeView(item.view)} />
          </div>
        ))}
      </nav>

      {/* Mobile: segmented switch */}
      <nav aria-label="Menu broadcast" className="md:hidden flex gap-1 p-2 bg-white border-b border-line shrink-0">
        {SUB_NAV_ITEMS.map(item => (
          <button
            key={item.view}
            type="button"
            onClick={() => onChangeView(item.view)}
            aria-current={activeView === item.view ? 'page' : undefined}
            className={clsx(
              'flex-1 h-9 rounded-lg text-sm font-medium transition-colors duration-150 ease-out',
              activeView === item.view ? 'bg-accent-soft text-accent-strong' : 'text-ink-2 hover:bg-surface-raised'
            )}
          >
            {item.section}
          </button>
        ))}
      </nav>
    </>
  );
}

function NavRow({ item, active, onClick }: { item: (typeof SUB_NAV_ITEMS)[number]; active: boolean; onClick: () => void }) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={clsx(
        'w-full h-9 flex items-center gap-2.5 px-3 rounded-lg text-sm text-left transition-colors duration-150 ease-out',
        active ? 'bg-accent-soft text-accent-strong font-medium' : 'text-ink-2 hover:bg-surface-raised hover:text-ink'
      )}
    >
      <Icon className={clsx('w-4 h-4 shrink-0', active ? 'text-accent-strong' : 'text-ink-3')} strokeWidth={ICON_STROKE} />
      <span className="truncate">{item.label}</span>
    </button>
  );
}
