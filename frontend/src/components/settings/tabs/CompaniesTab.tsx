import React, { useState, useEffect } from 'react';
import { Building2, Pencil, X } from 'lucide-react';
import type { Agent, Company } from '@/types';
import { companyApi } from '@/lib/api';
import { formatPhoneNumber } from '../settingsUtils';
import {
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  CARD,
  CARD_TITLE,
  ICON,
  ICON_BUTTON,
  ICON_STROKE,
  INPUT,
  LABEL,
  NOTICE_ERROR,
  SECTION_DESCRIPTION,
  SECTION_TITLE,
} from '../formStyles';

interface CompaniesTabProps {
  agent?: Agent;
}

const EMPTY_FORM = { name: '', brand: '', address: '', businessEntities: '', businessType: '', email: '', phone: '' };

type CompanyForm = typeof EMPTY_FORM;

interface FieldConfig {
  key: keyof CompanyForm;
  label: string;
  placeholder: string;
  type?: 'text' | 'email' | 'tel';
  isWide?: boolean;
}

const FIELDS: FieldConfig[] = [
  { key: 'name', label: 'Nama perusahaan', placeholder: 'PT Sinar Abadi' },
  { key: 'brand', label: 'Merek', placeholder: 'Sinar' },
  { key: 'address', label: 'Alamat', placeholder: 'Jl. Sudirman No. 12, Jakarta', isWide: true },
  { key: 'businessEntities', label: 'Badan usaha', placeholder: 'PT, CV' },
  { key: 'businessType', label: 'Jenis usaha', placeholder: 'Ritel, teknologi' },
  { key: 'email', label: 'Email', placeholder: 'kontak@perusahaan.com', type: 'email' },
  { key: 'phone', label: 'Nomor telepon', placeholder: '081299998888', type: 'tel' },
];

export default function CompaniesTab({ agent }: CompaniesTabProps) {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void loadCompanies();
  }, []);

  const loadCompanies = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await companyApi.getAllCompanies();
      setCompanies(response.companies as Company[]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat perusahaan');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (company: Company) => {
    setFormData({
      name: company.name,
      brand: company.brand || '',
      address: company.address || '',
      businessEntities: company.businessEntities || '',
      businessType: company.businessType || '',
      email: company.email || '',
      phone: formatPhoneNumber(company.phone || ''),
    });
    setEditingId(company.id);
    setIsEditing(true);
  };

  const handleUpdate = async () => {
    if (!formData.name.trim()) { setError('Nama perusahaan wajib diisi'); return; }
    if (!editingId) return;
    try {
      setLoading(true);
      setError(null);
      const response = await companyApi.updateCompany(editingId, {
        ...formData,
        phone: formatPhoneNumber(formData.phone),
      });
      setCompanies(companies.map(c => c.id === editingId ? response.company as Company : c));
      setFormData(EMPTY_FORM);
      setEditingId(null);
      setIsEditing(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal memperbarui perusahaan';
      setError((err as { response?: { data?: { error?: string } } }).response?.data?.error ?? msg);
    } finally {
      setLoading(false);
    }
  };

  const cancelEdit = () => { setIsEditing(false); setEditingId(null); setFormData(EMPTY_FORM); };

  const updateField = (key: keyof CompanyForm, value: string) =>
    setFormData({ ...formData, [key]: key === 'phone' ? formatPhoneNumber(value) : value });

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className={SECTION_TITLE}>Perusahaan</h2>
        <p className={SECTION_DESCRIPTION}>
          {agent?.role === 'SUPER_ADMIN' ? 'Kelola semua perusahaan dan workspace' : 'Informasi perusahaan Anda'}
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

      {isEditing && editingId && (
        <section className={CARD}>
          <h3 className={`${CARD_TITLE} mb-4`}>Ubah perusahaan</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {FIELDS.map((field) => (
              <div key={field.key} className={field.isWide ? 'sm:col-span-2' : undefined}>
                <label htmlFor={`company-${field.key}`} className={LABEL}>{field.label}</label>
                <input
                  id={`company-${field.key}`}
                  type={field.type ?? 'text'}
                  value={formData[field.key]}
                  onChange={(e) => updateField(field.key, e.target.value)}
                  placeholder={field.placeholder}
                  className={field.type === 'tel' ? `${INPUT} font-mono tnum` : INPUT}
                />
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-6">
            <button type="button" onClick={cancelEdit} className={BUTTON_SECONDARY}>Batal</button>
            <button type="button" onClick={() => void handleUpdate()} disabled={loading} className={BUTTON_PRIMARY}>
              {loading ? 'Menyimpan…' : 'Simpan perubahan'}
            </button>
          </div>
        </section>
      )}

      <div className="space-y-4">
        {companies.map((company) => (
          <section key={company.id} className={CARD}>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className={`${CARD_TITLE} truncate`}>{company.name}</h3>
                  <span className={`text-xs ${company.isActive ? 'text-green-700' : 'text-ink-3'}`}>
                    {company.isActive ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>
                {company.brand && <p className="text-sm text-ink-3 mt-0.5">{company.brand}</p>}
              </div>
              {agent?.role === 'SUPER_ADMIN' && (
                <button type="button" onClick={() => handleEdit(company)} className={ICON_BUTTON} aria-label="Ubah perusahaan" title="Ubah perusahaan">
                  <Pencil className={ICON} strokeWidth={ICON_STROKE} />
                </button>
              )}
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-x-4 gap-y-2 mt-4 pt-4 border-t border-line text-sm">
              {company.address && <DetailRow label="Alamat" value={company.address} />}
              {company.businessEntities && <DetailRow label="Badan usaha" value={company.businessEntities} />}
              {company.businessType && <DetailRow label="Jenis usaha" value={company.businessType} />}
              {company.email && <DetailRow label="Email" value={company.email} />}
              {company.phone && <DetailRow label="Telepon" value={formatPhoneNumber(company.phone)} isMono />}
            </dl>
          </section>
        ))}
      </div>

      {companies.length === 0 && !loading && (
        <div className="text-center py-12 bg-white rounded-xl border border-dashed border-line">
          <Building2 className="w-6 h-6 text-ink-3 mx-auto mb-3" strokeWidth={ICON_STROKE} />
          <p className="text-sm font-medium text-ink">Belum ada perusahaan</p>
          <p className="text-sm text-ink-3 mt-1">Hubungi administrator untuk menyiapkan perusahaan</p>
        </div>
      )}
    </div>
  );
}

function DetailRow({ label, value, isMono = false }: { label: string; value: string; isMono?: boolean }) {
  return (
    <>
      <dt className="text-ink-3">{label}</dt>
      <dd className={isMono ? 'text-ink font-mono tnum' : 'text-ink'}>{value}</dd>
    </>
  );
}
