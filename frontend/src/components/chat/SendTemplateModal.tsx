import React, { useEffect, useMemo, useState } from 'react';
import { X, ChevronDown, Check, Send, CheckCircle2 } from 'lucide-react';
import type { Contact, MessageTemplate, TemplateCategory } from '@/types';
import { templateApi, broadcastApi } from '@/lib/api';
import { CATEGORIES } from '@/lib/templateConstants';
import TemplateMessagePreview from '../broadcast/TemplateMessagePreview';
import { TemplatePreviewPanel } from '../broadcast/broadcastUi';

interface SendTemplateModalProps {
  contact: Contact;
  isOpen: boolean;
  onClose: () => void;
  onSent: () => void;
}

function extractBodyVariableNumbers(template: MessageTemplate | null): string[] {
  if (!template) return [];
  const body = template.components.find(c => c.type === 'BODY');
  const matches = body?.text?.match(/\{\{(\d+)\}\}/g) ?? [];
  return Array.from(new Set(matches.map(m => m.replace(/\{\{|\}\}/g, '')))).sort((a, b) => Number(a) - Number(b));
}

const ICON_STROKE = 1.5;
const FIELD =
  'w-full h-10 px-3 bg-white border border-line rounded-lg text-sm text-ink placeholder:text-ink-3 focus:border-accent/60 focus:outline-none transition-colors duration-150';
const FIELD_LABEL = 'block text-sm font-medium text-ink mb-1';

function getErrorMessage(err: unknown, fallback: string): string {
  const axiosErr = err as { response?: { data?: { error?: string } } };
  return axiosErr.response?.data?.error ?? (err instanceof Error ? err.message : fallback);
}

export default function SendTemplateModal({ contact, isOpen, onClose, onSent }: SendTemplateModalProps) {
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [templatesError, setTemplatesError] = useState<string | null>(null);
  const [category, setCategory] = useState<TemplateCategory>('MARKETING');
  const [templateSearch, setTemplateSearch] = useState('');
  const [templateDropdownOpen, setTemplateDropdownOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<MessageTemplate | null>(null);
  const [variables, setVariables] = useState<Record<string, string>>({});

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const bodyVariableNumbers = useMemo(() => extractBodyVariableNumbers(selectedTemplate), [selectedTemplate]);

  const filteredTemplates = templates.filter(
    t => t.category === category && t.status === 'APPROVED' && t.name.toLowerCase().includes(templateSearch.toLowerCase())
  );

  useEffect(() => {
    if (!isOpen) return;
    setSelectedTemplate(null);
    setVariables({});
    setError(null);
    setSent(false);
    setTemplateSearch('');

    const loadTemplates = async () => {
      try {
        setTemplatesLoading(true);
        setTemplatesError(null);
        const res = await templateApi.getTemplates();
        setTemplates(res.templates);
      } catch (err: unknown) {
        setTemplatesError(getErrorMessage(err, 'Gagal memuat template'));
      } finally {
        setTemplatesLoading(false);
      }
    };
    void loadTemplates();
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSend = async () => {
    if (!selectedTemplate) {
      setError('Pilih template dulu');
      return;
    }
    try {
      setSubmitting(true);
      setError(null);

      const formData = new FormData();
      formData.append('name', `Quick message to ${contact.name || contact.phoneNumber}`);
      formData.append('templateId', selectedTemplate.id);
      formData.append('audienceType', 'SINGLE_NUMBER');
      formData.append('phoneNumber', contact.phoneNumber);
      if (contact.name) formData.append('recipientName', contact.name);
      formData.append('variables', JSON.stringify(variables));

      await broadcastApi.createBroadcast(formData);
      setSent(true);
      onSent();
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Gagal mengirim pesan'));
    } finally {
      setSubmitting(false);
    }
  };

  const bodyComponent = selectedTemplate?.components.find(c => c.type === 'BODY');
  const headerComponent = selectedTemplate?.components.find(c => c.type === 'HEADER');
  const carouselComponent = selectedTemplate?.components.find(c => c.type === 'CAROUSEL');

  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-40" onClick={onClose} />
      <div className="fixed inset-0 flex items-center justify-center z-50 p-4 pointer-events-none">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="send-template-title"
          className="pointer-events-auto bg-white rounded-2xl border border-line shadow-float max-w-md w-full max-h-[85vh] overflow-hidden flex flex-col"
        >
          <div className="px-6 h-16 border-b border-line flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <h2 id="send-template-title" className="text-base font-medium text-ink leading-6">Kirim template</h2>
              <p className="text-xs text-ink-3 truncate">{contact.name || contact.phoneNumber}</p>
            </div>
            <button
              onClick={onClose}
              className="w-9 h-9 flex items-center justify-center text-ink-2 hover:bg-surface-raised rounded-lg transition-colors duration-150"
              aria-label="Tutup"
            >
              <X className="w-5 h-5" strokeWidth={ICON_STROKE} />
            </button>
          </div>

          {sent ? (
            <div className="p-8 text-center">
              <CheckCircle2 className="w-8 h-8 text-green-600 mx-auto mb-4" strokeWidth={ICON_STROKE} />
              <h3 className="text-base font-medium text-ink mb-1">Pesan terkirim</h3>
              <p className="text-sm text-ink-2 mb-6">Template sedang dikirim ke {contact.name || contact.phoneNumber}</p>
              <button
                onClick={onClose}
                className="w-full h-10 bg-accent-strong bg-grad-button text-white rounded-lg text-sm font-medium hover:bg-saas-800 transition-colors duration-150 ease-out"
              >
                Selesai
              </button>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {error && (
                  <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-sm text-red-700">{error}</div>
                )}

                <div>
                  <label className={FIELD_LABEL}>Kategori template</label>
                  <select
                    value={category}
                    onChange={e => { setCategory(e.target.value as TemplateCategory); setSelectedTemplate(null); }}
                    className={FIELD}
                  >
                    {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </div>

                <div className="relative">
                  <label className={FIELD_LABEL}>Template</label>
                  <button
                    type="button"
                    onClick={() => setTemplateDropdownOpen(v => !v)}
                    className={`${FIELD} flex items-center justify-between`}
                  >
                    <span className={selectedTemplate ? 'text-ink' : 'text-ink-3'}>
                      {selectedTemplate ? selectedTemplate.name : 'Pilih template'}
                    </span>
                    <ChevronDown className={`w-4 h-4 text-ink-3 transition-transform duration-150 ${templateDropdownOpen ? 'rotate-180' : ''}`} strokeWidth={ICON_STROKE} />
                  </button>

                  {templateDropdownOpen && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setTemplateDropdownOpen(false)} />
                      <div className="absolute z-20 mt-1 w-full bg-white border border-line rounded-xl shadow-float max-h-56 overflow-y-auto p-1">
                        <div className="p-1 pb-2 sticky top-0 bg-white">
                          <input
                            autoFocus
                            value={templateSearch}
                            onChange={e => setTemplateSearch(e.target.value)}
                            placeholder="Cari template"
                            className="w-full h-9 px-3 bg-surface-raised border border-transparent rounded-lg text-sm text-ink placeholder:text-ink-3 focus:bg-white focus:border-accent/60 focus:outline-none transition-colors duration-150"
                          />
                        </div>
                        {templatesLoading ? (
                          <p className="px-3 py-2 text-sm text-ink-3">Memuat template</p>
                        ) : templatesError ? (
                          <p className="px-3 py-2 text-sm text-red-600">{templatesError}</p>
                        ) : (
                          <>
                            {filteredTemplates.map(t => (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => { setSelectedTemplate(t); setVariables({}); setTemplateDropdownOpen(false); setTemplateSearch(''); setError(null); }}
                                className="w-full flex items-center justify-between h-9 px-3 rounded-lg text-sm text-ink hover:bg-surface-raised transition-colors duration-150"
                              >
                                <span className="truncate">{t.name}</span>
                                {selectedTemplate?.id === t.id && <Check className="w-4 h-4 text-accent-strong flex-shrink-0" strokeWidth={ICON_STROKE} />}
                              </button>
                            ))}
                            {filteredTemplates.length === 0 && (
                              <p className="px-3 py-2 text-sm text-ink-3">Belum ada template yang disetujui di kategori ini</p>
                            )}
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {bodyVariableNumbers.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium text-ink mb-2">Isi variabel</h4>
                    <div className="space-y-2">
                      {bodyVariableNumbers.map(n => (
                        <div key={n}>
                          <label className="block font-mono text-xs text-ink-3 mb-1">{`{{${n}}}`}</label>
                          <input
                            type="text"
                            value={variables[n] ?? ''}
                            onChange={e => setVariables(p => ({ ...p, [n]: e.target.value }))}
                            placeholder={`Nilai untuk {{${n}}}`}
                            className={FIELD}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {selectedTemplate && (headerComponent || bodyComponent?.text || carouselComponent) && (
                  <TemplatePreviewPanel>
                    <TemplateMessagePreview components={selectedTemplate.components} variables={variables} />
                  </TemplatePreviewPanel>
                )}
              </div>

              <div className="px-6 py-3 border-t border-line shrink-0">
                <button
                  onClick={() => void handleSend()}
                  disabled={!selectedTemplate || submitting}
                  className="w-full h-10 flex items-center justify-center gap-2 bg-accent-strong bg-grad-button text-white rounded-lg text-sm font-medium hover:bg-saas-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-150 ease-out"
                >
                  <Send className="w-4 h-4" strokeWidth={ICON_STROKE} />
                  {submitting ? 'Mengirim' : 'Kirim'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
