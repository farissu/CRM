'use client';

import React, { useState, useRef, useEffect } from 'react';
import clsx from 'clsx';
import { format } from 'date-fns';
import { Plus, Image as ImageIcon, Video as VideoIcon, FileText, X, Upload, Reply } from 'lucide-react';
import type { TemplateCategory, TemplateComponent } from '@/types';
import { templateApi } from '@/lib/api';
import { CATEGORIES, MARKETING_MESSAGE_TYPES, type MarketingMessageType } from '@/lib/templateConstants';
import PageHeader from '@/components/ui/PageHeader';
import {
  BTN_GHOST,
  BTN_PRIMARY,
  BTN_SECONDARY,
  CARD_CLASS,
  DetailList,
  ErrorNotice,
  HINT_CLASS,
  ICON_BUTTON,
  ICON_STROKE,
  INPUT_CLASS,
  LABEL_CLASS,
  READONLY_FIELD_CLASS,
  TEXTAREA_CLASS,
  TemplatePreviewPanel,
  ViewShell,
  WizardSteps,
  optionTileClass,
} from './broadcastUi';

interface CreateTemplateWizardProps {
  onBack: () => void;
  onSuccess: () => void;
}

type Step = 'basic' | 'header' | 'body' | 'footer' | 'buttons' | 'carousel' | 'summary';

const GENERAL_STEPS: { key: Step; label: string }[] = [
  { key: 'basic', label: 'Info template' },
  { key: 'header', label: 'Header' },
  { key: 'body', label: 'Body' },
  { key: 'footer', label: 'Footer' },
  { key: 'buttons', label: 'Tombol' },
  { key: 'summary', label: 'Ringkasan' },
];

const CAROUSEL_STEPS: { key: Step; label: string }[] = [
  { key: 'basic', label: 'Info template' },
  { key: 'body', label: 'Body' },
  { key: 'carousel', label: 'Carousel' },
  { key: 'summary', label: 'Ringkasan' },
];

function isCarouselFlow(category: TemplateCategory, messageType: MarketingMessageType): boolean {
  return category === 'MARKETING' && messageType === 'CAROUSEL';
}

const LANGUAGES = [
  { value: 'id', label: 'Bahasa Indonesia' },
  { value: 'en_US', label: 'Inggris (AS)' },
  { value: 'en', label: 'Inggris' },
];

type HeaderMediaType = 'IMAGE' | 'VIDEO' | 'DOCUMENT';

const HEADER_MEDIA_ACCEPT: Record<HeaderMediaType, string> = {
  IMAGE: 'image/jpeg,image/png',
  VIDEO: 'video/mp4,video/3gpp',
  DOCUMENT: 'application/pdf',
};

const HEADER_MEDIA_HINT: Record<HeaderMediaType, string> = {
  IMAGE: 'Pilih file JPG atau PNG',
  VIDEO: 'Pilih file MP4 atau 3GP',
  DOCUMENT: 'Pilih file PDF',
};

const MEDIA_TYPES: { value: HeaderMediaType; label: string; icon: typeof ImageIcon }[] = [
  { value: 'IMAGE', label: 'Gambar', icon: ImageIcon },
  { value: 'VIDEO', label: 'Video', icon: VideoIcon },
  { value: 'DOCUMENT', label: 'Dokumen', icon: FileText },
];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type CarouselHeaderFormat = 'IMAGE' | 'VIDEO';
type CarouselButtonFormat = 'URL' | 'QUICK_REPLY';

interface CarouselCard {
  id: string;
  headerFile: File | null;
  headerHandle: string | null;
  headerPreviewUrl: string | null;
  bodyText: string;
  buttonText: string;
  buttonUrl: string;
}

function createCarouselCard(): CarouselCard {
  return {
    id: Math.random().toString(36).slice(2),
    headerFile: null,
    headerHandle: null,
    headerPreviewUrl: null,
    bodyText: '',
    buttonText: '',
    buttonUrl: '',
  };
}

interface FormState {
  name: string;
  category: TemplateCategory;
  messageType: MarketingMessageType;
  language: string;
  headerType: 'NONE' | 'TEXT' | 'MEDIA';
  headerText: string;
  headerMediaType: HeaderMediaType;
  headerMediaFile: File | null;
  headerMediaHandle: string | null;
  headerMediaPreviewUrl: string | null;
  bodyText: string;
  bodySamples: Record<string, string>;
  footerText: string;
  buttonType: 'NONE' | 'QUICK_REPLY' | 'CALL_TO_ACTION';
  buttons: Array<{ text: string; url?: string; phone?: string; actionType?: 'URL' | 'PHONE' }>;
  carouselHeaderFormat: CarouselHeaderFormat;
  carouselButtonFormat: CarouselButtonFormat;
  carouselCards: CarouselCard[];
  carouselActiveCardId: string;
}

function createInitialForm(): FormState {
  const carouselCards = [createCarouselCard()];
  return {
    name: '', category: 'MARKETING', messageType: 'GENERAL', language: 'id',
    headerType: 'NONE', headerText: '',
    headerMediaType: 'IMAGE', headerMediaFile: null, headerMediaHandle: null, headerMediaPreviewUrl: null,
    bodyText: '', bodySamples: {},
    footerText: '',
    buttonType: 'NONE', buttons: [],
    carouselHeaderFormat: 'IMAGE', carouselButtonFormat: 'URL',
    carouselCards,
    carouselActiveCardId: carouselCards[0].id,
  };
}

export default function CreateTemplateWizard({ onBack, onSuccess }: CreateTemplateWizardProps) {
  const [step, setStep] = useState<Step>('basic');
  const [form, setForm] = useState<FormState>(createInitialForm);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [headerMediaUploading, setHeaderMediaUploading] = useState(false);
  const [headerMediaError, setHeaderMediaError] = useState<string | null>(null);
  const [carouselUploading, setCarouselUploading] = useState<Record<string, boolean>>({});
  const [carouselMediaError, setCarouselMediaError] = useState<Record<string, string | null>>({});
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const STEPS = isCarouselFlow(form.category, form.messageType) ? CAROUSEL_STEPS : GENERAL_STEPS;

  useEffect(() => {
    return () => {
      if (form.headerMediaPreviewUrl) URL.revokeObjectURL(form.headerMediaPreviewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleHeaderMediaFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (form.headerMediaPreviewUrl) URL.revokeObjectURL(form.headerMediaPreviewUrl);
    const previewUrl = form.headerMediaType === 'IMAGE' || form.headerMediaType === 'VIDEO' ? URL.createObjectURL(file) : null;

    setHeaderMediaError(null);
    setForm(p => ({ ...p, headerMediaFile: file, headerMediaHandle: null, headerMediaPreviewUrl: previewUrl }));

    try {
      setHeaderMediaUploading(true);
      const res = await templateApi.uploadHeaderMedia(file);
      setForm(p => ({ ...p, headerMediaHandle: res.handle }));
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      setHeaderMediaError(axiosErr.response?.data?.error ?? (err instanceof Error ? err.message : 'Gagal mengunggah media'));
      setForm(p => ({ ...p, headerMediaFile: null, headerMediaPreviewUrl: null }));
    } finally {
      setHeaderMediaUploading(false);
    }
  };

  const removeHeaderMedia = () => {
    if (form.headerMediaPreviewUrl) URL.revokeObjectURL(form.headerMediaPreviewUrl);
    setHeaderMediaError(null);
    setForm(p => ({ ...p, headerMediaFile: null, headerMediaHandle: null, headerMediaPreviewUrl: null }));
  };

  const handleCarouselCardFileChange = async (cardId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const existing = form.carouselCards.find(c => c.id === cardId);
    if (existing?.headerPreviewUrl) URL.revokeObjectURL(existing.headerPreviewUrl);
    const previewUrl = URL.createObjectURL(file);

    setCarouselMediaError(p => ({ ...p, [cardId]: null }));
    setForm(p => ({
      ...p,
      carouselCards: p.carouselCards.map(c => c.id === cardId ? { ...c, headerFile: file, headerHandle: null, headerPreviewUrl: previewUrl } : c),
    }));

    try {
      setCarouselUploading(p => ({ ...p, [cardId]: true }));
      const res = await templateApi.uploadHeaderMedia(file);
      setForm(p => ({
        ...p,
        carouselCards: p.carouselCards.map(c => c.id === cardId ? { ...c, headerHandle: res.handle } : c),
      }));
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      setCarouselMediaError(p => ({ ...p, [cardId]: axiosErr.response?.data?.error ?? (err instanceof Error ? err.message : 'Gagal mengunggah media') }));
      setForm(p => ({
        ...p,
        carouselCards: p.carouselCards.map(c => c.id === cardId ? { ...c, headerFile: null, headerPreviewUrl: null } : c),
      }));
    } finally {
      setCarouselUploading(p => ({ ...p, [cardId]: false }));
    }
  };

  const addCarouselCard = () => {
    setForm(p => {
      if (p.carouselCards.length >= 10) return p;
      const card = createCarouselCard();
      return { ...p, carouselCards: [...p.carouselCards, card], carouselActiveCardId: card.id };
    });
  };

  const removeCarouselCard = (cardId: string) => {
    setForm(p => {
      if (p.carouselCards.length <= 1) return p;
      const removed = p.carouselCards.find(c => c.id === cardId);
      if (removed?.headerPreviewUrl) URL.revokeObjectURL(removed.headerPreviewUrl);
      const remaining = p.carouselCards.filter(c => c.id !== cardId);
      const carouselActiveCardId = p.carouselActiveCardId === cardId ? remaining[0].id : p.carouselActiveCardId;
      return { ...p, carouselCards: remaining, carouselActiveCardId };
    });
  };

  const updateCarouselCard = (cardId: string, patch: Partial<CarouselCard>) => {
    setForm(p => ({ ...p, carouselCards: p.carouselCards.map(c => c.id === cardId ? { ...c, ...patch } : c) }));
  };

  const activeCarouselCard = form.carouselCards.find(c => c.id === form.carouselActiveCardId) ?? form.carouselCards[0];

  const bodyVariables = Array.from(
    new Set((form.bodyText.match(/\{\{(\d+)\}\}/g) ?? []).map(v => v.replace(/\{\{|\}\}/g, '')))
  ).sort((a, b) => Number(a) - Number(b));

  const insertVariable = () => {
    const textarea = bodyRef.current;
    const existing = (form.bodyText.match(/\{\{\d+\}\}/g) ?? []).length;
    const varNum = existing + 1;
    const varText = `{{${varNum}}}`;

    if (textarea) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const newText = form.bodyText.slice(0, start) + varText + form.bodyText.slice(end);
      setForm(p => ({ ...p, bodyText: newText }));
      // Restore cursor after the inserted variable
      requestAnimationFrame(() => {
        textarea.selectionStart = start + varText.length;
        textarea.selectionEnd = start + varText.length;
        textarea.focus();
      });
    } else {
      setForm(p => ({ ...p, bodyText: p.bodyText + varText }));
    }
  };

  const stepIndex = STEPS.findIndex(s => s.key === step);

  const goNext = () => {
    setError(null);
    if (step === 'basic') {
      if (!form.name) { setError('Nama template wajib diisi'); return; }
      if (!/^[a-z0-9_]+$/.test(form.name)) { setError('Nama hanya boleh berisi huruf kecil, angka, dan garis bawah'); return; }
    }
    if (step === 'header' && form.headerType === 'MEDIA' && !form.headerMediaHandle) {
      setError('Unggah media sebelum lanjut ke langkah berikutnya');
      return;
    }
    if (step === 'body') {
      if (!form.bodyText) { setError('Isi pesan wajib diisi'); return; }
      if (bodyVariables.some(n => !form.bodySamples[n]?.trim())) {
        setError('Isi contoh untuk setiap variabel');
        return;
      }
    }
    if (step === 'carousel') {
      if (form.carouselCards.length < 1) { setError('Template carousel butuh minimal 1 kartu'); return; }
      const incomplete = form.carouselCards.find(c =>
        !c.headerHandle || !c.bodyText.trim() || !c.buttonText.trim() || (form.carouselButtonFormat === 'URL' && !c.buttonUrl.trim())
      );
      if (incomplete) { setError('Lengkapi header, body, dan tombol di setiap kartu carousel'); return; }
    }
    const next = STEPS[stepIndex + 1];
    if (next) setStep(next.key);
  };

  const goBack = () => {
    setError(null);
    const prev = STEPS[stepIndex - 1];
    if (prev) setStep(prev.key);
    else onBack();
  };

  const handleSubmit = async () => {
    const components: TemplateComponent[] = [];

    if (isCarouselFlow(form.category, form.messageType)) {
      components.push({
        type: 'BODY',
        text: form.bodyText,
        ...(bodyVariables.length > 0 && {
          example: { body_text: [bodyVariables.map(n => form.bodySamples[n] ?? '')] },
        }),
      });
      components.push({
        type: 'CAROUSEL',
        cards: form.carouselCards.map(card => ({
          components: [
            {
              type: 'HEADER' as const,
              format: form.carouselHeaderFormat,
              example: { header_handle: [card.headerHandle ?? ''] },
            },
            { type: 'BODY' as const, text: card.bodyText },
            {
              type: 'BUTTONS' as const,
              buttons: form.carouselButtonFormat === 'URL'
                ? [{ type: 'URL' as const, text: card.buttonText, url: card.buttonUrl }]
                : [{ type: 'QUICK_REPLY' as const, text: card.buttonText }],
            },
          ],
        })),
      });
    } else {
      if (form.headerType === 'TEXT' && form.headerText) {
        components.push({ type: 'HEADER', format: 'TEXT', text: form.headerText });
      }
      if (form.headerType === 'MEDIA' && form.headerMediaHandle) {
        components.push({
          type: 'HEADER',
          format: form.headerMediaType,
          example: { header_handle: [form.headerMediaHandle] },
        });
      }
      components.push({
        type: 'BODY',
        text: form.bodyText,
        ...(bodyVariables.length > 0 && {
          example: { body_text: [bodyVariables.map(n => form.bodySamples[n] ?? '')] },
        }),
      });
      if (form.footerText) {
        components.push({ type: 'FOOTER', text: form.footerText });
      }
      if (form.buttonType !== 'NONE' && form.buttons.length > 0) {
        components.push({
          type: 'BUTTONS',
          buttons: form.buttons.map(b =>
            form.buttonType === 'QUICK_REPLY'
              ? { type: 'QUICK_REPLY' as const, text: b.text }
              : b.actionType === 'URL'
                ? { type: 'URL' as const, text: b.text, url: b.url ?? '' }
                : { type: 'PHONE_NUMBER' as const, text: b.text, phone_number: b.phone ?? '' }
          ),
        });
      }
    }

    try {
      setSubmitting(true);
      setError(null);
      await templateApi.createTemplate({ name: form.name, language: form.language, category: form.category, components });
      onSuccess();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } } };
      setError(axiosErr.response?.data?.error ?? (err instanceof Error ? err.message : 'Gagal mengajukan template'));
    } finally {
      setSubmitting(false);
    }
  };

  const categoryLabel = CATEGORIES.find(c => c.value === form.category)?.label ?? form.category;
  const messageTypeLabel = MARKETING_MESSAGE_TYPES.find(m => m.value === form.messageType)?.label ?? form.messageType;
  const languageLabel = LANGUAGES.find(l => l.value === form.language)?.label ?? form.language;

  const isCarousel = isCarouselFlow(form.category, form.messageType);
  const filledButtons = form.buttons.filter(b => b.text);
  const previewTime = format(new Date(), 'HH:mm');

  return (
    <ViewShell
      header={
        <PageHeader
          title="Template baru"
          subtitle="Susun template pesan, lalu ajukan ke Meta untuk ditinjau"
        />
      }
    >
      <div className={clsx(CARD_CLASS, 'px-5 py-4 mb-6')}>
        <WizardSteps steps={STEPS} currentIndex={stepIndex} />
      </div>

      {error && <ErrorNotice message={error} />}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
        <div className={clsx(CARD_CLASS, 'min-w-0')}>
          <div className="px-5 py-5">
            {step === 'basic' && (
              <div className="space-y-5">
                <div>
                  <p className={LABEL_CLASS}>Akun WhatsApp</p>
                  <div className={READONLY_FIELD_CLASS}>Sharing Happiness</div>
                </div>
                <div>
                  <label htmlFor="template-name" className={LABEL_CLASS}>Nama template</label>
                  <input
                    id="template-name"
                    type="text"
                    value={form.name}
                    onChange={e => setForm(p => ({ ...p, name: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') }))}
                    placeholder="contoh: promo_akhir_tahun"
                    className={clsx(INPUT_CLASS, 'font-mono')}
                  />
                  <p className={HINT_CLASS}>Hanya huruf kecil, angka, dan garis bawah</p>
                </div>
                <fieldset>
                  <legend className={LABEL_CLASS}>Kategori</legend>
                  <div className="space-y-2">
                    {CATEGORIES.map(cat => (
                      <div key={cat.value}>
                        <label className={clsx(optionTileClass(form.category === cat.value), 'flex items-start gap-3 p-3')}>
                          <input
                            type="radio"
                            name="category"
                            value={cat.value}
                            checked={form.category === cat.value}
                            onChange={() => setForm(p => ({ ...p, category: cat.value, messageType: cat.value === 'MARKETING' ? p.messageType : 'GENERAL' }))}
                            className="mt-0.5 accent-[#416180]"
                          />
                          <div>
                            <div className="font-medium text-sm text-ink">{cat.label}</div>
                            <div className="text-sm text-ink-3 mt-0.5">{cat.description}</div>
                          </div>
                        </label>
                        {cat.value === 'MARKETING' && form.category === 'MARKETING' && (
                          <div className="ml-4 mt-2 space-y-2 border-l border-line pl-4">
                            {MARKETING_MESSAGE_TYPES.map(mt => (
                              <label key={mt.value} className={clsx(optionTileClass(form.messageType === mt.value), 'flex items-start gap-3 p-3')}>
                                <input
                                  type="radio"
                                  name="messageType"
                                  value={mt.value}
                                  checked={form.messageType === mt.value}
                                  onChange={() => setForm(p => ({ ...p, messageType: mt.value }))}
                                  className="mt-0.5 accent-[#416180]"
                                />
                                <div>
                                  <div className="font-medium text-sm text-ink">{mt.label}</div>
                                  <div className="text-sm text-ink-3 mt-0.5">{mt.description}</div>
                                </div>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </fieldset>
                <div>
                  <label htmlFor="template-language" className={LABEL_CLASS}>Bahasa</label>
                  <select
                    id="template-language"
                    value={form.language}
                    onChange={e => setForm(p => ({ ...p, language: e.target.value }))}
                    className={INPUT_CLASS}
                  >
                    {LANGUAGES.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
                  </select>
                </div>
              </div>
            )}

            {step === 'header' && (
              <div>
                <StepIntro title="Header" optional hint="Tambahkan judul, atau pilih jenis media yang tampil di atas pesan" />
                <select
                  value={form.headerType}
                  onChange={e => {
                    const headerType = e.target.value as FormState['headerType'];
                    if (form.headerMediaPreviewUrl) URL.revokeObjectURL(form.headerMediaPreviewUrl);
                    setHeaderMediaError(null);
                    setForm(p => ({ ...p, headerType, headerMediaFile: null, headerMediaHandle: null, headerMediaPreviewUrl: null }));
                  }}
                  aria-label="Jenis header"
                  className={clsx(INPUT_CLASS, 'mb-3')}
                >
                  <option value="NONE">Tidak ada</option>
                  <option value="TEXT">Teks</option>
                  <option value="MEDIA">Media</option>
                </select>

                {form.headerType === 'TEXT' && (
                  <input
                    type="text"
                    value={form.headerText}
                    onChange={e => setForm(p => ({ ...p, headerText: e.target.value }))}
                    placeholder="Teks header"
                    aria-label="Teks header"
                    maxLength={60}
                    className={INPUT_CLASS}
                  />
                )}

                {form.headerType === 'MEDIA' && (
                  <div>
                    <div className="grid grid-cols-3 gap-3 mb-3">
                      {MEDIA_TYPES.map(mt => {
                        const isSelected = form.headerMediaType === mt.value;
                        return (
                          <button
                            key={mt.value}
                            type="button"
                            onClick={() => {
                              if (mt.value === form.headerMediaType) return;
                              if (form.headerMediaPreviewUrl) URL.revokeObjectURL(form.headerMediaPreviewUrl);
                              setHeaderMediaError(null);
                              setForm(p => ({ ...p, headerMediaType: mt.value, headerMediaFile: null, headerMediaHandle: null, headerMediaPreviewUrl: null }));
                            }}
                            aria-pressed={isSelected}
                            className={clsx(optionTileClass(isSelected), 'flex flex-col items-center gap-2 py-5')}
                          >
                            <mt.icon className={clsx('w-5 h-5', isSelected ? 'text-accent-strong' : 'text-ink-3')} strokeWidth={ICON_STROKE} />
                            <span className={clsx('text-sm', isSelected ? 'text-accent-strong font-medium' : 'text-ink-2')}>{mt.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {!form.headerMediaFile && !headerMediaUploading && (
                      <p className="text-sm text-ink-3 mb-3">Unggah media sebelum lanjut ke langkah berikutnya</p>
                    )}

                    <label className={clsx(BTN_SECONDARY, 'w-full cursor-pointer')}>
                      <Upload className="w-4 h-4" strokeWidth={ICON_STROKE} />
                      {HEADER_MEDIA_HINT[form.headerMediaType]}
                      <input type="file" accept={HEADER_MEDIA_ACCEPT[form.headerMediaType]} className="hidden" onChange={e => void handleHeaderMediaFileChange(e)} />
                    </label>

                    {headerMediaError && <p className="text-xs text-red-700 mt-2">{headerMediaError}</p>}

                    {(form.headerMediaFile || headerMediaUploading) && (
                      <div className="flex items-center justify-between gap-3 border border-line rounded-lg px-3 py-2.5 mt-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <FileText className="w-4 h-4 text-ink-3 shrink-0" strokeWidth={ICON_STROKE} />
                          <div className="min-w-0">
                            <p className="text-sm text-ink truncate">{form.headerMediaFile?.name ?? 'Mengunggah'}</p>
                            <p className="font-mono text-xs tnum text-ink-3">
                              {headerMediaUploading ? 'Mengunggah' : form.headerMediaFile ? formatFileSize(form.headerMediaFile.size) : ''}
                            </p>
                          </div>
                        </div>
                        {!headerMediaUploading && (
                          <button type="button" onClick={removeHeaderMedia} className={clsx(ICON_BUTTON, 'hover:text-red-600')} aria-label="Hapus media">
                            <X className="w-4 h-4" strokeWidth={ICON_STROKE} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {step === 'body' && (
              <div>
                <StepIntro title="Body" hint="Tulis isi pesan dalam bahasa yang Anda pilih" />
                <div className="border border-line rounded-lg overflow-hidden transition-colors duration-150 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20">
                  <textarea
                    ref={bodyRef}
                    value={form.bodyText}
                    onChange={e => setForm(p => ({ ...p, bodyText: e.target.value }))}
                    placeholder="Contoh: Hai {{1}}, pesanan kamu dengan nomor {{2}} sudah kami proses."
                    aria-label="Isi pesan"
                    rows={5}
                    maxLength={1024}
                    className="w-full px-3 py-2 focus:outline-none text-sm text-ink placeholder:text-ink-3 resize-none"
                  />
                  <div className="flex items-center justify-between px-2 h-10 border-t border-line bg-surface-page">
                    <button type="button" onClick={insertVariable} className={clsx(BTN_GHOST, 'h-7 text-xs')}>
                      <Plus className="w-3.5 h-3.5" strokeWidth={ICON_STROKE} />
                      Tambah variabel
                    </button>
                    <span className="font-mono text-[11px] tnum text-ink-3 pr-1">{form.bodyText.length}/1024</span>
                  </div>
                </div>
                {bodyVariables.length > 0 && (
                  <div className="mt-5">
                    <p className="text-sm font-medium text-ink-2">Contoh isi variabel</p>
                    <p className="text-sm text-ink-3 mt-0.5 mb-3">Bantu Meta meninjau template dengan contoh isi. Jangan pakai data pelanggan asli.</p>
                    <div className="space-y-3">
                      {bodyVariables.map(num => (
                        <div key={num}>
                          <label htmlFor={`sample-${num}`} className="block font-mono text-xs text-ink-3 mb-1">{`{{${num}}}`}</label>
                          <input
                            id={`sample-${num}`}
                            type="text"
                            value={form.bodySamples[num] ?? ''}
                            onChange={e => setForm(p => ({ ...p, bodySamples: { ...p.bodySamples, [num]: e.target.value } }))}
                            placeholder={`Contoh isi untuk {{${num}}}`}
                            className={INPUT_CLASS}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {step === 'footer' && (
              <div>
                <StepIntro title="Footer" optional hint="Tambahkan satu baris pendek di bagian bawah pesan" />
                <input
                  type="text"
                  value={form.footerText}
                  onChange={e => setForm(p => ({ ...p, footerText: e.target.value }))}
                  placeholder="Teks footer"
                  aria-label="Teks footer"
                  maxLength={60}
                  className={INPUT_CLASS}
                />
                <p className="font-mono text-[11px] tnum text-ink-3 text-right mt-1">{form.footerText.length}/60</p>
              </div>
            )}

            {step === 'buttons' && (
              <div>
                <StepIntro title="Tombol" optional hint="Buat tombol agar pelanggan bisa membalas atau mengambil tindakan" />
                <select
                  value={form.buttonType}
                  onChange={e => {
                    const bt = e.target.value as FormState['buttonType'];
                    setForm(p => ({ ...p, buttonType: bt, buttons: bt === 'NONE' ? [] : bt === 'QUICK_REPLY' ? [{ text: '' }] : [{ text: '', actionType: 'URL' as const, url: '' }] }));
                  }}
                  aria-label="Jenis tombol"
                  className={clsx(INPUT_CLASS, 'mb-4')}
                >
                  <option value="NONE">Tidak ada</option>
                  <option value="CALL_TO_ACTION">Call to action</option>
                  <option value="QUICK_REPLY">Quick reply</option>
                </select>
                {form.buttonType === 'QUICK_REPLY' && (
                  <div className="space-y-2">
                    {form.buttons.map((btn, i) => (
                      <div key={i} className="flex gap-2 items-center">
                        <input
                          type="text"
                          value={btn.text}
                          onChange={e => setForm(p => ({ ...p, buttons: p.buttons.map((b, bi) => bi === i ? { ...b, text: e.target.value } : b) }))}
                          placeholder="Teks tombol"
                          aria-label={`Teks tombol ${i + 1}`}
                          maxLength={25}
                          className={clsx(INPUT_CLASS, 'flex-1')}
                        />
                        <button
                          type="button"
                          onClick={() => setForm(p => ({ ...p, buttons: p.buttons.filter((_, bi) => bi !== i) }))}
                          className={clsx(ICON_BUTTON, 'hover:text-red-600')}
                          aria-label={`Hapus tombol ${i + 1}`}
                        >
                          <X className="w-4 h-4" strokeWidth={ICON_STROKE} />
                        </button>
                      </div>
                    ))}
                    {form.buttons.length < 3 && (
                      <button type="button" onClick={() => setForm(p => ({ ...p, buttons: [...p.buttons, { text: '' }] }))} className={BTN_GHOST}>
                        <Plus className="w-4 h-4" strokeWidth={ICON_STROKE} />
                        Tambah tombol
                      </button>
                    )}
                  </div>
                )}
                {form.buttonType === 'CALL_TO_ACTION' && (
                  <div className="space-y-3">
                    {form.buttons.map((btn, i) => (
                      <div key={i} className="border border-line rounded-lg p-3 space-y-2">
                        <select
                          value={btn.actionType}
                          onChange={e => setForm(p => ({ ...p, buttons: p.buttons.map((b, bi) => bi === i ? { ...b, actionType: e.target.value as 'URL' | 'PHONE' } : b) }))}
                          aria-label={`Jenis aksi tombol ${i + 1}`}
                          className={INPUT_CLASS}
                        >
                          <option value="URL">Kunjungi situs</option>
                          <option value="PHONE">Telepon</option>
                        </select>
                        <input
                          type="text"
                          value={btn.text}
                          onChange={e => setForm(p => ({ ...p, buttons: p.buttons.map((b, bi) => bi === i ? { ...b, text: e.target.value } : b) }))}
                          placeholder="Teks tombol"
                          aria-label={`Teks tombol ${i + 1}`}
                          maxLength={25}
                          className={INPUT_CLASS}
                        />
                        {btn.actionType === 'URL' && (
                          <input
                            type="url"
                            value={btn.url ?? ''}
                            onChange={e => setForm(p => ({ ...p, buttons: p.buttons.map((b, bi) => bi === i ? { ...b, url: e.target.value } : b) }))}
                            placeholder="https://"
                            aria-label={`URL tombol ${i + 1}`}
                            className={clsx(INPUT_CLASS, 'font-mono')}
                          />
                        )}
                        {btn.actionType === 'PHONE' && (
                          <input
                            type="tel"
                            value={btn.phone ?? ''}
                            onChange={e => setForm(p => ({ ...p, buttons: p.buttons.map((b, bi) => bi === i ? { ...b, phone: e.target.value } : b) }))}
                            placeholder="+62"
                            aria-label={`Nomor telepon tombol ${i + 1}`}
                            className={clsx(INPUT_CLASS, 'font-mono tnum')}
                          />
                        )}
                      </div>
                    ))}
                    {form.buttons.length < 2 && (
                      <button type="button" onClick={() => setForm(p => ({ ...p, buttons: [...p.buttons, { text: '', actionType: 'URL', url: '' }] }))} className={BTN_GHOST}>
                        <Plus className="w-4 h-4" strokeWidth={ICON_STROKE} />
                        Tambah tombol
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {step === 'carousel' && (
              <div>
                <StepIntro title="Pengaturan carousel" hint="Format header dan tombol berlaku sama untuk semua kartu di template ini" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                  <div>
                    <label htmlFor="carousel-header-format" className={LABEL_CLASS}>Format header</label>
                    <select
                      id="carousel-header-format"
                      value={form.carouselHeaderFormat}
                      onChange={e => {
                        const carouselHeaderFormat = e.target.value as CarouselHeaderFormat;
                        setForm(p => {
                          p.carouselCards.forEach(c => { if (c.headerPreviewUrl) URL.revokeObjectURL(c.headerPreviewUrl); });
                          return {
                            ...p,
                            carouselHeaderFormat,
                            carouselCards: p.carouselCards.map(c => ({ ...c, headerFile: null, headerHandle: null, headerPreviewUrl: null })),
                          };
                        });
                      }}
                      className={INPUT_CLASS}
                    >
                      <option value="IMAGE">Gambar</option>
                      <option value="VIDEO">Video</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="carousel-button-format" className={LABEL_CLASS}>Tombol</label>
                    <select
                      id="carousel-button-format"
                      value={form.carouselButtonFormat}
                      onChange={e => setForm(p => ({ ...p, carouselButtonFormat: e.target.value as CarouselButtonFormat }))}
                      className={INPUT_CLASS}
                    >
                      <option value="URL">Tombol URL</option>
                      <option value="QUICK_REPLY">Tombol quick reply</option>
                    </select>
                  </div>
                </div>

                <StepIntro title="Kartu carousel" hint="Maksimal 10 kartu per template" />
                <div className="flex flex-wrap items-center gap-2 mb-4">
                  {form.carouselCards.map((card, i) => {
                    const isActive = form.carouselActiveCardId === card.id;
                    return (
                      <div
                        key={card.id}
                        className={clsx(
                          'inline-flex items-center h-8 rounded-md border text-sm transition-colors duration-150 ease-out',
                          isActive ? 'bg-accent-soft text-accent-strong border-accent/30 font-medium' : 'bg-white text-ink-2 border-line hover:bg-surface-page'
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => setForm(p => ({ ...p, carouselActiveCardId: card.id }))}
                          aria-pressed={isActive}
                          className="h-full px-3"
                        >
                          Kartu {i + 1}
                        </button>
                        {form.carouselCards.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeCarouselCard(card.id)}
                            className="h-full pr-2 -ml-1 text-ink-3 hover:text-red-600 transition-colors duration-150"
                            aria-label={`Hapus kartu ${i + 1}`}
                          >
                            <X className="w-3.5 h-3.5" strokeWidth={ICON_STROKE} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {form.carouselCards.length < 10 && (
                    <button type="button" onClick={addCarouselCard} className={clsx(BTN_GHOST, 'h-8')}>
                      <Plus className="w-3.5 h-3.5" strokeWidth={ICON_STROKE} />
                      Tambah kartu
                    </button>
                  )}
                </div>

                {activeCarouselCard && (
                  <div className="border border-line rounded-lg p-4 space-y-4">
                    <div>
                      <p className={LABEL_CLASS}>Header</p>
                      <label className={clsx(BTN_SECONDARY, 'w-full cursor-pointer')}>
                        <Upload className="w-4 h-4 shrink-0" strokeWidth={ICON_STROKE} />
                        <span className="truncate">
                          {activeCarouselCard.headerFile
                            ? activeCarouselCard.headerFile.name
                            : `Pilih file ${form.carouselHeaderFormat === 'IMAGE' ? 'JPG atau PNG' : 'MP4 atau 3GP'}`}
                        </span>
                        <input
                          type="file"
                          accept={form.carouselHeaderFormat === 'IMAGE' ? HEADER_MEDIA_ACCEPT.IMAGE : HEADER_MEDIA_ACCEPT.VIDEO}
                          className="hidden"
                          onChange={e => void handleCarouselCardFileChange(activeCarouselCard.id, e)}
                        />
                      </label>
                      {carouselMediaError[activeCarouselCard.id] && (
                        <p className="text-xs text-red-700 mt-2">{carouselMediaError[activeCarouselCard.id]}</p>
                      )}
                      {carouselUploading[activeCarouselCard.id] && <p className="text-xs text-ink-3 mt-2">Mengunggah</p>}
                    </div>

                    <div>
                      <label htmlFor="card-body" className={LABEL_CLASS}>Body</label>
                      <textarea
                        id="card-body"
                        value={activeCarouselCard.bodyText}
                        onChange={e => updateCarouselCard(activeCarouselCard.id, { bodyText: e.target.value })}
                        rows={3}
                        maxLength={160}
                        placeholder="Teks isi kartu"
                        className={TEXTAREA_CLASS}
                      />
                      <p className="font-mono text-[11px] tnum text-ink-3 text-right mt-1">{activeCarouselCard.bodyText.length}/160</p>
                    </div>

                    <div>
                      <p className={LABEL_CLASS}>{form.carouselButtonFormat === 'URL' ? 'Tombol URL' : 'Tombol quick reply'}</p>
                      <div className="space-y-3">
                        <div>
                          <label htmlFor="card-button-text" className="block text-xs text-ink-3 mb-1">Teks tombol</label>
                          <input
                            id="card-button-text"
                            type="text"
                            value={activeCarouselCard.buttonText}
                            onChange={e => updateCarouselCard(activeCarouselCard.id, { buttonText: e.target.value })}
                            placeholder="Teks tombol"
                            maxLength={25}
                            className={INPUT_CLASS}
                          />
                        </div>
                        {form.carouselButtonFormat === 'URL' && (
                          <div>
                            <label htmlFor="card-button-url" className="block text-xs text-ink-3 mb-1">URL situs</label>
                            <input
                              id="card-button-url"
                              type="url"
                              value={activeCarouselCard.buttonUrl}
                              onChange={e => updateCarouselCard(activeCarouselCard.id, { buttonUrl: e.target.value })}
                              placeholder="https://"
                              className={clsx(INPUT_CLASS, 'font-mono')}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {step === 'summary' && (
              <div>
                <StepIntro title="Ringkasan template" hint="Periksa struktur template sebelum diajukan ke Meta" />
                <div className="border border-line rounded-lg overflow-hidden">
                  <DetailList
                    rows={[
                      ['Akun WhatsApp', 'Sharing Happiness'],
                      ['Nama template', <span key="name" className="font-mono text-xs">{form.name}</span>],
                      ['Kategori', categoryLabel],
                      ...(form.category === 'MARKETING' ? [['Jenis pesan', messageTypeLabel] as [string, React.ReactNode]] : []),
                      ['Bahasa', languageLabel],
                    ]}
                  />
                  <div className="border-t border-line px-4 py-3">
                    <p className="text-xs text-ink-3 mb-2">Isi pesan</p>
                    {isCarousel ? (
                      <>
                        <p className="text-sm text-ink whitespace-pre-wrap mb-3">{form.bodyText}</p>
                        <div className="flex gap-2 overflow-x-auto pb-1">
                          {form.carouselCards.map((card, i) => (
                            <CarouselCardThumb key={card.id} card={card} index={i} headerFormat={form.carouselHeaderFormat} />
                          ))}
                        </div>
                      </>
                    ) : (
                      <>
                        {form.headerType === 'TEXT' && form.headerText && <p className="text-sm font-medium text-ink mb-1">{form.headerText}</p>}
                        {form.headerType === 'MEDIA' && form.headerMediaFile && (
                          <div className="flex items-center gap-2 bg-surface-page border border-line rounded-lg px-3 py-2 mb-2">
                            <HeaderMediaIcon type={form.headerMediaType} className="w-4 h-4 text-ink-3 shrink-0" />
                            <span className="text-xs text-ink-2 truncate">{form.headerMediaFile.name}</span>
                          </div>
                        )}
                        <p className="text-sm text-ink whitespace-pre-wrap">{form.bodyText}</p>
                        {form.footerText && <p className="text-xs text-ink-3 mt-2">{form.footerText}</p>}
                        {filledButtons.length > 0 && (
                          <div className="flex gap-2 mt-3 flex-wrap">
                            {filledButtons.map((b, i) => (
                              <span key={i} className="inline-flex items-center h-6 px-2 rounded-md border border-line text-xs text-ink-2">{b.text}</span>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-between gap-2 px-5 py-4 border-t border-line">
            <button type="button" onClick={goBack} className={BTN_SECONDARY}>
              {stepIndex === 0 ? 'Batal' : 'Kembali'}
            </button>
            {step !== 'summary' ? (
              <button type="button" onClick={goNext} className={BTN_PRIMARY}>Lanjut</button>
            ) : (
              <button type="button" onClick={() => void handleSubmit()} disabled={submitting} className={BTN_PRIMARY}>
                {submitting ? 'Mengajukan' : 'Ajukan template'}
              </button>
            )}
          </div>
        </div>

        <TemplatePreviewPanel className="lg:sticky lg:top-0">
          {isCarousel ? (
            <>
              <p className="text-sm text-ink whitespace-pre-wrap leading-5 mb-3">{form.bodyText || <span className="text-ink-3">—</span>}</p>
              <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                {form.carouselCards.map((card, i) => (
                  <CarouselCardThumb key={card.id} card={card} index={i} headerFormat={form.carouselHeaderFormat} />
                ))}
              </div>
              <p className="text-right font-mono text-[11px] tnum text-ink-3 mt-1">{previewTime}</p>
            </>
          ) : (
            <>
              {form.headerType === 'TEXT' && form.headerText && <p className="font-medium text-ink text-sm mb-1">{form.headerText}</p>}
              {form.headerType === 'MEDIA' && (
                <div className="mb-2">
                  {form.headerMediaType === 'IMAGE' && form.headerMediaPreviewUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={form.headerMediaPreviewUrl} alt="" className="w-full rounded-lg max-h-40 object-cover" />
                  )}
                  {form.headerMediaType === 'VIDEO' && form.headerMediaPreviewUrl && (
                    <video src={form.headerMediaPreviewUrl} className="w-full rounded-lg max-h-40" controls />
                  )}
                  {form.headerMediaType === 'DOCUMENT' && form.headerMediaFile && (
                    <div className="flex items-center gap-2 bg-surface-page border border-line rounded-lg px-3 py-2.5">
                      <FileText className="w-4 h-4 text-ink-3 shrink-0" strokeWidth={ICON_STROKE} />
                      <span className="text-xs text-ink-2 truncate">{form.headerMediaFile.name}</span>
                    </div>
                  )}
                  {!form.headerMediaFile && (
                    <div className="flex items-center justify-center bg-surface-raised rounded-lg h-24 text-ink-3">
                      <HeaderMediaIcon type={form.headerMediaType} className="w-5 h-5" />
                    </div>
                  )}
                </div>
              )}
              <p className="text-sm text-ink whitespace-pre-wrap leading-5">{form.bodyText || <span className="text-ink-3">—</span>}</p>
              {form.footerText && <p className="text-xs text-ink-3 mt-2">{form.footerText}</p>}
              <p className="text-right font-mono text-[11px] tnum text-ink-3 mt-1">{previewTime}</p>
              {filledButtons.length > 0 && (
                <div className="mt-2 -mb-1">
                  {filledButtons.map((b, i) => (
                    <div key={i} className="flex items-center justify-center gap-1.5 h-9 border-t border-line text-sm font-medium text-accent-strong">
                      <Reply className="w-3.5 h-3.5" strokeWidth={ICON_STROKE} />
                      {b.text}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </TemplatePreviewPanel>
      </div>
    </ViewShell>
  );
}

function StepIntro({ title, hint, optional }: { title: string; hint: string; optional?: boolean }) {
  return (
    <div className="mb-4">
      <h3 className="text-sm font-medium text-ink">
        {title}
        {optional && <span className="font-normal text-ink-3"> (opsional)</span>}
      </h3>
      <p className="text-sm text-ink-3 mt-0.5">{hint}</p>
    </div>
  );
}

function HeaderMediaIcon({ type, className }: { type: HeaderMediaType; className: string }) {
  const Icon = type === 'VIDEO' ? VideoIcon : type === 'DOCUMENT' ? FileText : ImageIcon;
  return <Icon className={className} strokeWidth={ICON_STROKE} />;
}

function CarouselCardThumb({ card, index, headerFormat }: { card: CarouselCard; index: number; headerFormat: CarouselHeaderFormat }) {
  return (
    <div className="shrink-0 w-32 border border-line rounded-lg overflow-hidden bg-white">
      <div className="h-16 bg-surface-raised flex items-center justify-center">
        {card.headerPreviewUrl ? (
          headerFormat === 'IMAGE' ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={card.headerPreviewUrl} alt="" className="w-full h-full object-cover" />
          ) : (
            <video src={card.headerPreviewUrl} className="w-full h-full object-cover" />
          )
        ) : (
          <ImageIcon className="w-5 h-5 text-ink-3" strokeWidth={ICON_STROKE} />
        )}
      </div>
      <div className="p-2">
        <p className="text-[11px] text-ink truncate">{card.bodyText || `Kartu ${index + 1}`}</p>
        {card.buttonText && <p className="text-[11px] text-accent-strong font-medium truncate mt-1">{card.buttonText}</p>}
      </div>
    </div>
  );
}
