'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import ExcelJS from 'exceljs';
import clsx from 'clsx';
import { format } from 'date-fns';
import { ChevronDown, Check, Info, Upload, CheckCircle2, X, Download, FileSpreadsheet, Pencil } from 'lucide-react';
import type { MessageTemplate, TemplateCategory } from '@/types';
import { templateApi, broadcastApi } from '@/lib/api';
import { CATEGORIES } from '@/lib/templateConstants';
import PageHeader from '@/components/ui/PageHeader';
import TemplateMessagePreview from './TemplateMessagePreview';
import {
  BTN_GHOST,
  BTN_PRIMARY,
  BTN_SECONDARY,
  BackButton,
  CARD_CLASS,
  DetailList,
  ErrorNotice,
  HINT_CLASS,
  ICON_BUTTON,
  ICON_STROKE,
  INPUT_CLASS,
  LABEL_CLASS,
  PreviewPlaceholder,
  READONLY_FIELD_CLASS,
  TABLE_HEAD_ROW,
  TH_CLASS,
  TemplatePreviewPanel,
  ViewShell,
  WizardSteps,
  optionTileClass,
} from './broadcastUi';

interface SendBroadcastWizardProps {
  draft: { name: string; label: string };
  onBack: () => void;
  onSuccess: () => void;
}

type Step = 'template' | 'audience' | 'schedule';
type AudienceType = 'SINGLE_NUMBER' | 'CSV';

const STEPS: { key: Step; label: string }[] = [
  { key: 'template', label: 'Pilih template' },
  { key: 'audience', label: 'Pilih penerima' },
  { key: 'schedule', label: 'Jadwal dan kirim' },
];

const EXCEL_PREVIEW_ROW_LIMIT = 10;

interface ExcelPreviewRow {
  cells: string[];
  missingPhone: boolean;
  hasEmptyVariable: boolean;
}

interface ExcelSummary {
  rowCount: number;
  headers: string[];
  previewRows: ExcelPreviewRow[];
  missingPhoneCount: number;
  emptyVariableCount: number;
}

function cellToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') {
    if ('richText' in value) {
      return (value as { richText: Array<{ text: string }> }).richText.map(part => part.text).join('').trim();
    }
    if ('error' in value) return '';
    if ('text' in value) return String((value as { text: unknown }).text ?? '').trim();
    if ('result' in value) return String((value as { result: unknown }).result ?? '').trim();
  }
  return String(value).trim();
}

function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(file);
  });
}

function extractBodyVariableNumbers(template: MessageTemplate | null): string[] {
  if (!template) return [];
  const body = template.components.find(c => c.type === 'BODY');
  const matches = body?.text?.match(/\{\{(\d+)\}\}/g) ?? [];
  return Array.from(new Set(matches.map(m => m.replace(/\{\{|\}\}/g, '')))).sort((a, b) => Number(a) - Number(b));
}

function normalizePhoneInput(value: string): string {
  const digitsOnly = value.replace(/\D/g, '');
  return digitsOnly.startsWith('0') ? `62${digitsOnly.slice(1)}` : digitsOnly;
}

function getErrorMessage(err: unknown, fallback: string): string {
  const axiosErr = err as { response?: { data?: { error?: string } } };
  return axiosErr.response?.data?.error ?? (err instanceof Error ? err.message : fallback);
}

export default function SendBroadcastWizard({ draft, onBack, onSuccess }: SendBroadcastWizardProps) {
  const [step, setStep] = useState<Step>('template');
  const [broadcastName, setBroadcastName] = useState(draft.name);
  const [editingName, setEditingName] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<'sent' | 'scheduled' | null>(null);

  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [templatesError, setTemplatesError] = useState<string | null>(null);
  const [category, setCategory] = useState<TemplateCategory>('MARKETING');
  const [templateSearch, setTemplateSearch] = useState('');
  const [templateDropdownOpen, setTemplateDropdownOpen] = useState(false);
  const templateDropdownRef = useRef<HTMLDivElement>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<MessageTemplate | null>(null);

  const [audienceType, setAudienceType] = useState<AudienceType>('SINGLE_NUMBER');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [variables, setVariables] = useState<Record<string, string>>({});
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [excelSummary, setExcelSummary] = useState<ExcelSummary | null>(null);
  const [excelErrors, setExcelErrors] = useState<string[]>([]);
  const [isDraggingExcel, setIsDraggingExcel] = useState(false);
  const excelProcessingIdRef = useRef(0);

  const [scheduleMode, setScheduleMode] = useState<'now' | 'later'>('now');
  const [scheduledAt, setScheduledAt] = useState('');

  const [showTestPanel, setShowTestPanel] = useState(false);
  const [testPhone, setTestPhone] = useState('');
  const [testSending, setTestSending] = useState(false);
  const [testSent, setTestSent] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);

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

  useEffect(() => {
    void loadTemplates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (templateDropdownOpen) {
      templateDropdownRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [templateDropdownOpen]);

  const bodyVariableNumbers = useMemo(() => extractBodyVariableNumbers(selectedTemplate), [selectedTemplate]);

  const filteredTemplates = templates.filter(
    t => t.category === category && t.status === 'APPROVED' && t.name.toLowerCase().includes(templateSearch.toLowerCase())
  );

  const stepIndex = STEPS.findIndex(s => s.key === step);

  const goNext = () => {
    setError(null);
    if (step === 'template' && !selectedTemplate) {
      setError('Pilih template terlebih dahulu');
      return;
    }
    if (step === 'audience') {
      if (audienceType === 'SINGLE_NUMBER' && !phoneNumber.trim()) {
        setError('Nomor telepon wajib diisi');
        return;
      }
      if (audienceType === 'CSV' && !excelFile) {
        setError('Unggah file Excel terlebih dahulu');
        return;
      }
      if (audienceType === 'CSV' && excelErrors.length > 0) {
        setError(excelErrors[0]);
        return;
      }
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

  const processExcelFile = async (file: File) => {
    const processingId = ++excelProcessingIdRef.current;
    setExcelFile(file);
    setExcelSummary(null);
    setExcelErrors([]);

    const isStale = () => excelProcessingIdRef.current !== processingId;

    try {
      const arrayBuffer = await readFileAsArrayBuffer(file);
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(arrayBuffer);
      if (isStale()) return;

      const worksheet = workbook.worksheets[0];
      if (!worksheet || worksheet.rowCount === 0) {
        setExcelErrors(['File Excel kosong']);
        return;
      }

      const headers: string[] = [];
      worksheet.getRow(1).eachCell({ includeEmpty: true }, (cell, colNumber) => {
        headers[colNumber - 1] = cellToString(cell.value);
      });
      if (!headers.includes('phone_number')) {
        setExcelErrors(['File Excel tidak memiliki kolom "phone_number"']);
        return;
      }

      const phoneIndex = headers.indexOf('phone_number');
      const variableIndexes = bodyVariableNumbers.map(n => headers.indexOf(`var${n}`));

      let missingPhoneCount = 0;
      let emptyVariableCount = 0;
      let rowCount = 0;
      const previewRows: ExcelPreviewRow[] = [];

      for (let r = 2; r <= worksheet.rowCount; r++) {
        const row = worksheet.getRow(r);
        if (row.actualCellCount === 0) continue;

        const cells = headers.map((_, colIdx) => cellToString(row.getCell(colIdx + 1).value));
        const missingPhone = !cells[phoneIndex];
        const hasEmptyVariable = variableIndexes.some(idx => idx === -1 || !cells[idx]);

        if (missingPhone) missingPhoneCount += 1;
        if (hasEmptyVariable) emptyVariableCount += 1;
        if (rowCount < EXCEL_PREVIEW_ROW_LIMIT) previewRows.push({ cells, missingPhone, hasEmptyVariable });
        rowCount += 1;
      }

      if (isStale()) return;
      setExcelSummary({ rowCount, headers, previewRows, missingPhoneCount, emptyVariableCount });
    } catch {
      if (isStale()) return;
      setExcelErrors(['File bukan Excel (.xlsx) yang valid']);
    }
  };

  const handleExcelFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void processExcelFile(file);
  };

  const handleExcelDragOver = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDraggingExcel(true);
  };

  const handleExcelDragLeave = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDraggingExcel(false);
  };

  const handleExcelDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDraggingExcel(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processExcelFile(file);
  };

  const handleClearExcelFile = () => {
    excelProcessingIdRef.current += 1;
    setExcelFile(null);
    setExcelSummary(null);
    setExcelErrors([]);
  };

  const handleDownloadExcelTemplate = async () => {
    if (!selectedTemplate) return;
    try {
      const blob = await broadcastApi.downloadExcelTemplate(selectedTemplate.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${selectedTemplate.name}_broadcast_template.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Gagal mengunduh template Excel'));
    }
  };

  const handleSendTest = async () => {
    if (!selectedTemplate || !testPhone.trim()) return;
    try {
      setTestSending(true);
      setTestError(null);
      const bodyParams = bodyVariableNumbers.map(n => variables[n] || `Sample ${n}`);
      await broadcastApi.sendTest({ templateId: selectedTemplate.id, to: testPhone.trim(), bodyParams });
      setTestSent(true);
      setTimeout(() => setTestSent(false), 3000);
    } catch (err: unknown) {
      setTestError(getErrorMessage(err, 'Gagal mengirim pesan uji'));
    } finally {
      setTestSending(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedTemplate) return;
    try {
      setSubmitting(true);
      setError(null);

      const formData = new FormData();
      formData.append('name', broadcastName);
      if (draft.label) formData.append('label', draft.label);
      formData.append('templateId', selectedTemplate.id);
      formData.append('audienceType', audienceType);

      if (audienceType === 'SINGLE_NUMBER') {
        formData.append('phoneNumber', phoneNumber.trim());
        if (recipientName.trim()) formData.append('recipientName', recipientName.trim());
        formData.append('variables', JSON.stringify(variables));
      } else if (audienceType === 'CSV' && excelFile) {
        formData.append('excelFile', excelFile);
      }

      if (scheduleMode === 'later' && scheduledAt) {
        formData.append('scheduledAt', new Date(scheduledAt).toISOString());
      }

      await broadcastApi.createBroadcast(formData);
      setSubmitResult(scheduleMode === 'later' ? 'scheduled' : 'sent');
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Gagal mengirim broadcast'));
    } finally {
      setSubmitting(false);
    }
  };

  const categoryLabel = CATEGORIES.find(c => c.value === category)?.label ?? category;
  const audienceLabel = audienceType === 'SINGLE_NUMBER' ? 'Satu nomor' : 'File Excel';
  const recipientCount = audienceType === 'SINGLE_NUMBER' ? (phoneNumber.trim() ? 1 : 0) : excelSummary?.rowCount ?? 0;

  const nowLocal = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const previewTime = format(new Date(), 'HH:mm');

  return (
    <ViewShell
      header={
        <PageHeader
          title="Broadcast baru"
          subtitle="Pilih template, tentukan penerima, lalu kirim atau jadwalkan"
          actions={<BackButton label="Daftar broadcast" onClick={onBack} />}
        />
      }
    >
      <div className={clsx(CARD_CLASS, 'px-5 py-4 mb-6')}>
        <WizardSteps steps={STEPS} currentIndex={stepIndex} />
      </div>

      {error && <ErrorNotice message={error} />}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
        <div className={clsx(CARD_CLASS, 'min-w-0')}>
          <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-line">
            <div className="min-w-0">
              <p className="text-xs text-ink-3">Nama broadcast</p>
              {editingName ? (
                <input
                  autoFocus
                  value={broadcastName}
                  onChange={e => setBroadcastName(e.target.value)}
                  onBlur={() => setEditingName(false)}
                  aria-label="Nama broadcast"
                  className="w-full text-base font-medium text-ink border-b border-accent bg-transparent focus:outline-none"
                />
              ) : (
                <p className="text-base font-medium text-ink truncate">{broadcastName}</p>
              )}
            </div>
            <button type="button" onClick={() => setEditingName(true)} className={BTN_GHOST}>
              <Pencil className="w-3.5 h-3.5" strokeWidth={ICON_STROKE} />
              Ubah nama
            </button>
          </div>

          <div className="px-5 py-5">
            {step === 'template' && (
              <div className="space-y-5">
                <div>
                  <p className={LABEL_CLASS}>Pengirim</p>
                  <div className={READONLY_FIELD_CLASS}>Sharing Happiness</div>
                </div>
                <div>
                  <label htmlFor="broadcast-category" className={LABEL_CLASS}>Kategori template</label>
                  <select
                    id="broadcast-category"
                    value={category}
                    onChange={e => { setCategory(e.target.value as TemplateCategory); setSelectedTemplate(null); }}
                    className={INPUT_CLASS}
                  >
                    {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </div>
                <div className="relative">
                  <p className={LABEL_CLASS}>Nama template</p>
                  <button
                    type="button"
                    onClick={() => {
                      const opening = !templateDropdownOpen;
                      setTemplateDropdownOpen(opening);
                      if (opening) void loadTemplates();
                    }}
                    aria-haspopup="listbox"
                    aria-expanded={templateDropdownOpen}
                    className={clsx(INPUT_CLASS, 'flex items-center justify-between text-left')}
                  >
                    <span className={selectedTemplate ? 'text-ink' : 'text-ink-3'}>
                      {selectedTemplate ? selectedTemplate.name : 'Pilih template'}
                    </span>
                    <ChevronDown
                      className={clsx('w-4 h-4 text-ink-3 transition-transform duration-150 ease-out', templateDropdownOpen && 'rotate-180')}
                      strokeWidth={ICON_STROKE}
                    />
                  </button>

                  {templateDropdownOpen && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setTemplateDropdownOpen(false)} />
                      <div ref={templateDropdownRef} className="absolute z-20 mt-1 w-full bg-white border border-line rounded-lg shadow-float max-h-72 overflow-y-auto">
                        <div className="p-2 sticky top-0 bg-white border-b border-line">
                          <input
                            autoFocus
                            value={templateSearch}
                            onChange={e => setTemplateSearch(e.target.value)}
                            placeholder="Cari template"
                            aria-label="Cari template"
                            className={INPUT_CLASS}
                          />
                        </div>
                        {templatesLoading ? (
                          <p className="px-3 py-3 text-sm text-ink-3">Memuat template</p>
                        ) : templatesError ? (
                          <div className="px-3 py-3">
                            <p className="text-sm text-red-700 mb-1.5">{templatesError}</p>
                            <button type="button" onClick={() => void loadTemplates()} className={clsx(BTN_GHOST, 'h-7 px-1.5 text-xs')}>
                              Coba lagi
                            </button>
                          </div>
                        ) : (
                          <ul role="listbox" className="p-1">
                            {filteredTemplates.map(t => (
                              <li key={t.id}>
                                <button
                                  type="button"
                                  role="option"
                                  aria-selected={selectedTemplate?.id === t.id}
                                  onClick={() => { setSelectedTemplate(t); setVariables({}); setTemplateDropdownOpen(false); setTemplateSearch(''); }}
                                  className="w-full h-9 flex items-center justify-between px-3 rounded-md text-sm text-ink hover:bg-surface-raised transition-colors duration-150"
                                >
                                  <span className="truncate">{t.name}</span>
                                  {selectedTemplate?.id === t.id && <Check className="w-4 h-4 text-accent-strong shrink-0" strokeWidth={ICON_STROKE} />}
                                </button>
                              </li>
                            ))}
                            {filteredTemplates.length === 0 && (
                              <li className="px-3 py-2 text-sm text-ink-3">Belum ada template yang disetujui di kategori ini</li>
                            )}
                          </ul>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {step === 'audience' && (
              <div className="space-y-5">
                <div>
                  <label htmlFor="audience-type" className={LABEL_CLASS}>Jenis penerima</label>
                  <select
                    id="audience-type"
                    value={audienceType}
                    onChange={e => setAudienceType(e.target.value as AudienceType)}
                    className={INPUT_CLASS}
                  >
                    <option value="SINGLE_NUMBER">Satu nomor</option>
                    <option value="CSV">File Excel</option>
                  </select>
                </div>

                {audienceType === 'SINGLE_NUMBER' && (
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="recipient-phone" className={LABEL_CLASS}>Nomor telepon</label>
                      <input
                        id="recipient-phone"
                        type="tel"
                        inputMode="numeric"
                        value={phoneNumber}
                        onChange={e => setPhoneNumber(normalizePhoneInput(e.target.value))}
                        placeholder="62812xxxxxxx"
                        className={clsx(INPUT_CLASS, 'font-mono tnum')}
                      />
                    </div>
                    <div>
                      <label htmlFor="recipient-name" className={LABEL_CLASS}>
                        Nama penerima <span className="font-normal text-ink-3">(opsional)</span>
                      </label>
                      <input
                        id="recipient-name"
                        type="text"
                        value={recipientName}
                        onChange={e => setRecipientName(e.target.value)}
                        placeholder="Contoh: Budi Santoso"
                        className={INPUT_CLASS}
                      />
                      <p className={HINT_CLASS}>Ditampilkan sebagai nama kontak di Percakapan, menggantikan nomor telepon</p>
                    </div>
                    {bodyVariableNumbers.length > 0 && (
                      <div>
                        <p className="text-sm font-medium text-ink-2 mb-2">Nilai variabel</p>
                        <div className="space-y-3">
                          {bodyVariableNumbers.map(n => (
                            <div key={n}>
                              <label htmlFor={`variable-${n}`} className="block font-mono text-xs text-ink-3 mb-1">{`{{${n}}}`}</label>
                              <input
                                id={`variable-${n}`}
                                type="text"
                                value={variables[n] ?? ''}
                                onChange={e => setVariables(p => ({ ...p, [n]: e.target.value }))}
                                placeholder={`Isi untuk {{${n}}}`}
                                className={INPUT_CLASS}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {audienceType === 'CSV' && (
                  <div className="space-y-4">
                    <ul className="space-y-2 text-sm text-ink-2">
                      {[
                        'Kirim broadcast dari file Excel, maksimal 100.000 pelanggan',
                        'Isi setiap penerima di baris dan kolomnya sendiri, jangan tempel satu baris berisi koma ke satu sel',
                        'Gunakan file Excel yang diunduh di bawah, strukturnya sudah disesuaikan dengan template',
                      ].map(line => (
                        <li key={line} className="flex gap-2 items-start">
                          <Info className="w-4 h-4 shrink-0 text-ink-3 mt-0.5" strokeWidth={ICON_STROKE} />
                          {line}
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={() => void handleDownloadExcelTemplate()}
                      disabled={!selectedTemplate}
                      className={BTN_SECONDARY}
                    >
                      <Download className="w-4 h-4" strokeWidth={ICON_STROKE} />
                      Unduh template Excel
                    </button>

                    <div>
                      <p className={LABEL_CLASS}>Unggah file Excel</p>
                      <label
                        onDragOver={handleExcelDragOver}
                        onDragLeave={handleExcelDragLeave}
                        onDrop={handleExcelDrop}
                        className={clsx(
                          'flex flex-col items-center justify-center border border-dashed rounded-lg py-8 cursor-pointer transition-colors duration-150 ease-out',
                          isDraggingExcel ? 'border-accent bg-accent-soft' : 'border-ink-3/40 hover:bg-surface-page'
                        )}
                      >
                        <Upload className="w-5 h-5 text-ink-3 mb-2" strokeWidth={ICON_STROKE} />
                        <span className="text-sm text-ink-2">
                          Tarik file ke sini atau <span className="text-accent-strong font-medium">pilih file</span>
                        </span>
                        <input type="file" accept=".xlsx" className="hidden" onChange={handleExcelFileChange} />
                      </label>
                      <p className={HINT_CLASS}>Format yang didukung: XLSX</p>
                    </div>

                    {excelFile && (
                      <div className="border border-line rounded-lg px-3 py-2.5 text-sm flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2 min-w-0">
                          <FileSpreadsheet className="w-4 h-4 text-ink-3 shrink-0 mt-0.5" strokeWidth={ICON_STROKE} />
                          <div className="min-w-0">
                            <p className="text-ink truncate">{excelFile.name}</p>
                            {excelSummary && (
                              <p className="font-mono text-xs tnum text-ink-3 mt-0.5">{excelSummary.rowCount} penerima terdeteksi</p>
                            )}
                            {excelErrors.length > 0 && <p className="text-xs text-red-700 mt-0.5">{excelErrors[0]}</p>}
                          </div>
                        </div>
                        <button type="button" onClick={handleClearExcelFile} className={ICON_BUTTON} aria-label="Hapus file Excel">
                          <X className="w-4 h-4" strokeWidth={ICON_STROKE} />
                        </button>
                      </div>
                    )}

                    {excelSummary && excelSummary.previewRows.length > 0 && (
                      <div>
                        <div className="flex items-center justify-between gap-3 mb-1.5">
                          <p className="text-sm font-medium text-ink-2">Pratinjau data</p>
                          {(excelSummary.missingPhoneCount > 0 || excelSummary.emptyVariableCount > 0) && (
                            <span className="text-xs text-red-700">
                              {excelSummary.missingPhoneCount > 0 && `${excelSummary.missingPhoneCount} tanpa phone_number`}
                              {excelSummary.missingPhoneCount > 0 && excelSummary.emptyVariableCount > 0 && ' · '}
                              {excelSummary.emptyVariableCount > 0 && `${excelSummary.emptyVariableCount} baris dengan variabel kosong`}
                            </span>
                          )}
                        </div>
                        <div className="border border-line rounded-lg overflow-x-auto">
                          <table className="w-full">
                            <thead>
                              <tr className={TABLE_HEAD_ROW}>
                                <th className={clsx(TH_CLASS, 'h-8 px-3')}>#</th>
                                {excelSummary.headers.map(h => (
                                  <th key={h} className={clsx(TH_CLASS, 'h-8 px-3 font-mono')}>{h}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {excelSummary.previewRows.map((row, i) => {
                                const hasIssue = row.missingPhone || row.hasEmptyVariable;
                                return (
                                  <tr key={i} className={clsx('h-9 border-t border-line', hasIssue && 'bg-red-50')}>
                                    <td className="px-3 font-mono text-xs tnum text-ink-3">{i + 1}</td>
                                    {excelSummary.headers.map((h, colIdx) => (
                                      <td
                                        key={h}
                                        className={clsx('px-3 font-mono text-xs tnum whitespace-nowrap', row.cells[colIdx] ? 'text-ink-2' : 'text-red-700')}
                                      >
                                        {row.cells[colIdx] || 'kosong'}
                                      </td>
                                    ))}
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                        {excelSummary.rowCount > EXCEL_PREVIEW_ROW_LIMIT && (
                          <p className={clsx(HINT_CLASS, 'tnum')}>
                            Menampilkan {EXCEL_PREVIEW_ROW_LIMIT} dari {excelSummary.rowCount} penerima
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {step === 'schedule' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { mode: 'now' as const, title: 'Kirim sekarang', hint: 'Broadcast langsung dikirim setelah Anda konfirmasi' },
                    { mode: 'later' as const, title: 'Jadwalkan', hint: 'Pilih tanggal dan jam, broadcast terkirim otomatis' },
                  ].map(option => (
                    <label key={option.mode} className={clsx(optionTileClass(scheduleMode === option.mode), 'p-4')}>
                      <div className="flex items-center gap-2 mb-1">
                        <input
                          type="radio"
                          name="scheduleMode"
                          checked={scheduleMode === option.mode}
                          onChange={() => setScheduleMode(option.mode)}
                          className="accent-[#416180]"
                        />
                        <span className="font-medium text-sm text-ink">{option.title}</span>
                      </div>
                      <p className="text-sm text-ink-3 pl-5">{option.hint}</p>
                    </label>
                  ))}
                </div>

                {scheduleMode === 'later' && (
                  <div>
                    <label htmlFor="scheduled-at" className={LABEL_CLASS}>Tanggal dan jam kirim</label>
                    <input
                      id="scheduled-at"
                      type="datetime-local"
                      value={scheduledAt}
                      min={nowLocal}
                      onChange={e => setScheduledAt(e.target.value)}
                      className={clsx(INPUT_CLASS, 'font-mono tnum')}
                    />
                  </div>
                )}

                <div className="border border-line rounded-lg overflow-hidden">
                  <DetailList
                    rows={[
                      ['Template', selectedTemplate?.name ?? '—'],
                      ['Kategori', selectedTemplate ? categoryLabel : '—'],
                      ['Jenis penerima', audienceLabel],
                      ['Penerima', <span key="count" className="font-mono text-xs tnum">{recipientCount}</span>],
                    ]}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-between gap-2 px-5 py-4 border-t border-line">
            <button type="button" onClick={goBack} className={BTN_SECONDARY}>
              {stepIndex === 0 ? 'Batal' : 'Kembali'}
            </button>
            {step !== 'schedule' ? (
              <button type="button" onClick={goNext} className={BTN_PRIMARY}>
                Lanjut
              </button>
            ) : (
              <button type="button" onClick={() => void handleSubmit()} disabled={submitting} className={BTN_PRIMARY}>
                {submitting ? 'Mengirim' : scheduleMode === 'later' ? 'Jadwalkan broadcast' : 'Kirim broadcast'}
              </button>
            )}
          </div>
        </div>

        <div className="space-y-4 lg:sticky lg:top-0">
          <div className={clsx(CARD_CLASS, 'p-4')}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-ink">Uji broadcast</p>
                <p className="text-xs text-ink-3 mt-0.5">Kirim satu pesan ke nomor Anda dulu</p>
              </div>
              <button
                type="button"
                onClick={() => setShowTestPanel(v => !v)}
                aria-expanded={showTestPanel}
                className={BTN_GHOST}
              >
                {showTestPanel ? 'Tutup' : 'Coba'}
              </button>
            </div>

            {showTestPanel && (
              <div className="space-y-2 mt-3 pt-3 border-t border-line">
                <input
                  type="tel"
                  inputMode="numeric"
                  value={testPhone}
                  onChange={e => setTestPhone(normalizePhoneInput(e.target.value))}
                  placeholder="62812xxxxxxx"
                  aria-label="Nomor telepon untuk pesan uji"
                  className={clsx(INPUT_CLASS, 'font-mono tnum')}
                />
                <button
                  type="button"
                  onClick={() => void handleSendTest()}
                  disabled={!selectedTemplate || !testPhone.trim() || testSending}
                  className={clsx(BTN_SECONDARY, 'w-full')}
                >
                  {testSending ? 'Mengirim' : 'Kirim pesan uji'}
                </button>
                {testError && <p className="text-xs text-red-700">{testError}</p>}
                {testSent && <p className="text-xs text-green-700">Pesan uji terkirim</p>}
              </div>
            )}
          </div>

          <TemplatePreviewPanel>
            {selectedTemplate ? (
              <TemplateMessagePreview components={selectedTemplate.components} variables={variables} timestamp={previewTime} />
            ) : (
              <PreviewPlaceholder text="Pilih template untuk melihat pratinjau" />
            )}
          </TemplatePreviewPanel>
        </div>
      </div>

      {submitResult && (
        <>
          <div className="fixed inset-0 bg-black/30 z-40" />
          <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
            <div role="dialog" aria-modal="true" className="bg-white rounded-2xl border border-line shadow-float max-w-sm w-full p-6 text-center">
              <div className="w-10 h-10 rounded-full bg-accent-soft flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-5 h-5 text-accent-strong" strokeWidth={ICON_STROKE} />
              </div>
              <h3 className="text-base font-medium text-ink mb-1">
                {submitResult === 'scheduled' ? 'Broadcast dijadwalkan' : 'Broadcast masuk antrean'}
              </h3>
              <p className="text-sm text-ink-3 mb-6">
                {submitResult === 'scheduled'
                  ? 'Broadcast akan terkirim otomatis pada waktu yang Anda pilih.'
                  : 'Broadcast sedang dikirim. Pantau statusnya di daftar broadcast.'}
              </p>
              <button type="button" onClick={onSuccess} className={clsx(BTN_PRIMARY, 'w-full')}>
                Selesai
              </button>
            </div>
          </div>
        </>
      )}
    </ViewShell>
  );
}
