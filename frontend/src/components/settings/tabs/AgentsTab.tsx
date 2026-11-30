import React, { useState, useEffect } from 'react';
import { Plus, X, Pencil, Users, Trash2 } from 'lucide-react';
import type { Agent, Company, Role } from '@/types';
import { agentApi, companyApi } from '@/lib/api';
import Avatar from '@/components/ui/Avatar';
import RoleBadge from '@/components/ui/RoleBadge';
import { formatPhoneNumber } from '../settingsUtils';
import {
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  CARD,
  CARD_TITLE,
  ICON,
  ICON_BUTTON,
  ICON_BUTTON_DANGER,
  ICON_STROKE,
  INPUT,
  LABEL,
  NOTICE_ERROR,
  SECTION_DESCRIPTION,
  SECTION_TITLE,
  SELECT,
} from '../formStyles';

interface AgentsTabProps {
  agent?: Agent;
}

interface AgentFormState {
  id: string | null;
  name: string;
  email: string;
  password: string;
  phone: string;
  role: Role;
  companyId: string;
  isActive: boolean;
  isBot: boolean;
}

const EMPTY_AGENT_FORM: AgentFormState = {
  id: null, name: '', email: '', password: '', phone: '', role: 'AGENT', companyId: '', isActive: true, isBot: false,
};

const QUIET_TAG = 'inline-flex items-center h-5 px-1.5 rounded text-[11px] leading-none font-medium border bg-surface-raised text-ink-2 border-line flex-shrink-0';

export default function AgentsTab({ agent }: AgentsTabProps) {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formData, setFormData] = useState<AgentFormState>(EMPTY_AGENT_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSuperAdmin = agent?.role === 'SUPER_ADMIN';
  const isEditing = formData.id !== null;

  useEffect(() => {
    void Promise.all([loadAgents(), loadCompanies()]);
  }, []);

  const loadAgents = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await agentApi.getAllAgents();
      setAgents(response.agents as Agent[]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat agent');
    } finally {
      setLoading(false);
    }
  };

  const loadCompanies = async () => {
    try {
      const response = await companyApi.getAllCompanies();
      setCompanies(response.companies as Company[]);
    } catch {
      // non-critical, dropdown will be empty
    }
  };

  const getErrorMessage = (err: unknown, fallback: string): string =>
    (err as { response?: { data?: { error?: string } } }).response?.data?.error ?? (err instanceof Error ? err.message : fallback);

  const startCreate = () => {
    setFormData(EMPTY_AGENT_FORM);
    setIsFormOpen(true);
  };

  const startEdit = (agentItem: Agent) => {
    setFormData({
      id: agentItem.id,
      name: agentItem.name,
      email: agentItem.email,
      password: '',
      phone: agentItem.phone ?? '',
      role: agentItem.role,
      companyId: agentItem.companyId,
      isActive: agentItem.isActive ?? true,
      isBot: agentItem.isBot ?? false,
    });
    setIsFormOpen(true);
  };

  const cancelForm = () => {
    setIsFormOpen(false);
    setFormData(EMPTY_AGENT_FORM);
  };

  const handleSave = async () => {
    if (!formData.name.trim() || !formData.email.trim()) {
      setError('Nama dan email wajib diisi');
      return;
    }
    if (!isEditing && !formData.password) {
      setError('Kata sandi wajib diisi');
      return;
    }
    if (!formData.companyId) { setError('Perusahaan wajib dipilih'); return; }

    try {
      setLoading(true);
      setError(null);
      if (isEditing && formData.id) {
        const response = await agentApi.updateAgent(formData.id, {
          name: formData.name,
          email: formData.email,
          phone: formatPhoneNumber(formData.phone),
          role: formData.role,
          companyId: formData.companyId,
          isActive: formData.isActive,
          isBot: formData.isBot,
        });
        setAgents((prev) => prev.map((a) => (a.id === formData.id ? (response.agent as Agent) : a)));
      } else {
        const response = await agentApi.createAgent({
          name: formData.name,
          email: formData.email,
          password: formData.password,
          phone: formatPhoneNumber(formData.phone),
          role: formData.role,
          companyId: formData.companyId,
          isBot: formData.isBot,
        });
        setAgents([response.agent as Agent, ...agents]);
      }
      cancelForm();
    } catch (err: unknown) {
      setError(getErrorMessage(err, isEditing ? 'Gagal memperbarui agent' : 'Gagal menambah agent'));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (agentId: string) => {
    if (!confirm('Hapus agent ini? Tindakan ini tidak bisa dibatalkan.')) return;
    try {
      setLoading(true);
      setError(null);
      await agentApi.deleteAgent(agentId);
      setAgents(agents.filter(a => a.id !== agentId));
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Gagal menghapus agent'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className={SECTION_TITLE}>Agent</h2>
          <p className={SECTION_DESCRIPTION}>
            {isSuperAdmin ? 'Kelola semua agent dan aksesnya' : 'Anggota tim di perusahaan Anda'}
          </p>
        </div>
        {!isFormOpen && isSuperAdmin && (
          <button type="button" onClick={startCreate} className={BUTTON_PRIMARY}>
            <Plus className={ICON} strokeWidth={ICON_STROKE} />
            Tambah agent
          </button>
        )}
      </div>

      {error && (
        <div className={NOTICE_ERROR}>
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => setError(null)} className={ICON_BUTTON} aria-label="Tutup">
            <X className={ICON} strokeWidth={ICON_STROKE} />
          </button>
        </div>
      )}

      {isFormOpen && isSuperAdmin && (
        <section className={CARD}>
          <h3 className={`${CARD_TITLE} mb-4`}>{isEditing ? 'Ubah agent' : 'Agent baru'}</h3>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="agent-name" className={LABEL}>Nama</label>
                <input id="agent-name" type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="Rina Wulandari" className={INPUT} />
              </div>
              <div>
                <label htmlFor="agent-email" className={LABEL}>Email</label>
                <input id="agent-email" type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} placeholder="rina@perusahaan.com" className={INPUT} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {!isEditing && (
                <div>
                  <label htmlFor="agent-password" className={LABEL}>Kata sandi</label>
                  <input id="agent-password" type="password" autoComplete="new-password" value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} placeholder="Minimal 6 karakter" className={INPUT} />
                </div>
              )}
              <div>
                <label htmlFor="agent-phone" className={LABEL}>Nomor telepon</label>
                <input id="agent-phone" type="tel" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: formatPhoneNumber(e.target.value) })} placeholder="081299998888" className={`${INPUT} font-mono tnum`} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="agent-role" className={LABEL}>Peran</label>
                <select id="agent-role" value={formData.role} onChange={(e) => setFormData({ ...formData, role: e.target.value as Role })} className={SELECT}>
                  <option value="AGENT">Agent</option>
                  <option value="ADMIN">Admin</option>
                  <option value="SUPER_ADMIN">Super Admin</option>
                </select>
              </div>
              <div>
                <label htmlFor="agent-company" className={LABEL}>Perusahaan</label>
                <select id="agent-company" value={formData.companyId} onChange={(e) => setFormData({ ...formData, companyId: e.target.value })} className={SELECT}>
                  <option value="">Pilih perusahaan</option>
                  {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
                </select>
              </div>
            </div>
            <div className="flex items-center gap-6">
              <label className="flex items-center gap-2 cursor-pointer w-fit">
                <input
                  type="checkbox"
                  checked={formData.isBot}
                  onChange={(e) => setFormData({ ...formData, isBot: e.target.checked })}
                  className="w-4 h-4 accent-accent-strong"
                />
                <span className="text-sm text-ink-2">Bot AI</span>
              </label>
              {isEditing && (
                <label className="flex items-center gap-2 cursor-pointer w-fit">
                  <input
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                    className="w-4 h-4 accent-accent-strong"
                  />
                  <span className="text-sm text-ink-2">Aktif</span>
                </label>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={cancelForm} className={BUTTON_SECONDARY}>Batal</button>
              <button type="button" onClick={() => void handleSave()} disabled={loading} className={BUTTON_PRIMARY}>
                {loading ? 'Menyimpan…' : isEditing ? 'Simpan perubahan' : 'Tambah agent'}
              </button>
            </div>
          </div>
        </section>
      )}

      {agents.length > 0 && (
        <ul className="bg-white rounded-xl border border-line divide-y divide-line">
          {agents.map((agentItem) => (
            <li key={agentItem.id} className="flex items-center gap-3 px-4 py-3">
              <Avatar name={agentItem.name} size="sm" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium text-ink truncate">{agentItem.name}</span>
                  <RoleBadge role={agentItem.role} />
                  {agentItem.isBot && <span className={QUIET_TAG}>Bot AI</span>}
                  {agentItem.company && <span className="text-xs text-ink-3 truncate">{agentItem.company.name}</span>}
                </div>
                <div className="flex items-center gap-3 text-xs text-ink-3 mt-0.5 min-w-0">
                  <span className="truncate">{agentItem.email}</span>
                  {agentItem.phone && <span className="font-mono tnum whitespace-nowrap">{formatPhoneNumber(agentItem.phone)}</span>}
                </div>
              </div>
              {isSuperAdmin && (
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button type="button" onClick={() => startEdit(agentItem)} className={ICON_BUTTON} aria-label="Ubah agent" title="Ubah agent">
                    <Pencil className={ICON} strokeWidth={ICON_STROKE} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(agentItem.id)}
                    disabled={agentItem.id === agent?.id}
                    className={`${ICON_BUTTON_DANGER} disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent`}
                    aria-label="Hapus agent"
                    title={agentItem.id === agent?.id ? 'Tidak bisa menghapus akun sendiri' : 'Hapus agent'}
                  >
                    <Trash2 className={ICON} strokeWidth={ICON_STROKE} />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {agents.length === 0 && !loading && (
        <div className="text-center py-12 bg-white rounded-xl border border-dashed border-line">
          <Users className="w-6 h-6 text-ink-3 mx-auto mb-3" strokeWidth={ICON_STROKE} />
          <p className="text-sm font-medium text-ink">Belum ada agent</p>
          <p className="text-sm text-ink-3 mt-1">Tambahkan agent pertama untuk mulai membalas percakapan</p>
        </div>
      )}
    </div>
  );
}
