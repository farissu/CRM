import React, { useState, useEffect } from 'react';
import { Check, X } from 'lucide-react';
import type { Agent } from '@/types';
import { agentApi } from '@/lib/api';
import Avatar from '@/components/ui/Avatar';
import RoleBadge from '@/components/ui/RoleBadge';
import { formatPhoneNumber } from '../settingsUtils';
import {
  BUTTON_PRIMARY,
  CARD,
  CARD_DESCRIPTION,
  CARD_TITLE,
  ICON,
  ICON_BUTTON,
  ICON_STROKE,
  INPUT,
  INPUT_ERROR,
  LABEL,
  NOTICE_ERROR,
  NOTICE_SUCCESS,
  SECTION_DESCRIPTION,
  SECTION_TITLE,
} from '../formStyles';

interface ProfileTabProps {
  agent?: Agent;
  onProfileUpdate?: () => void;
}

const SAVED_NOTICE_MS = 3000;
const MIN_PASSWORD_LENGTH = 6;
// The backend's exact message for a wrong current password; shown inline under that field.
const WRONG_CURRENT_PASSWORD = 'Current password is incorrect';

const ROLE_DESCRIPTIONS: Record<Agent['role'], string> = {
  SUPER_ADMIN: 'Dapat mengelola semua workspace dan pengaturan',
  ADMIN: 'Dapat mengelola anggota tim dan pengaturan',
  AGENT: 'Dapat membalas pesan dan mengelola label',
};

export default function ProfileTab({ agent, onProfileUpdate }: ProfileTabProps) {
  const [profileData, setProfileData] = useState({
    name: agent?.name || '',
    email: agent?.email || '',
    phone: agent?.phone || '',
  });

  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentPasswordError, setCurrentPasswordError] = useState<string | null>(null);
  const [passwordChangeSuccess, setPasswordChangeSuccess] = useState(false);

  useEffect(() => {
    if (agent) {
      setProfileData({
        name: agent.name || '',
        email: agent.email || '',
        phone: formatPhoneNumber(agent.phone || ''),
      });
    }
  }, [agent]);

  const handleUpdateProfile = async () => {
    try {
      setLoading(true);
      setError(null);
      setSuccess(false);
      await agentApi.updateProfile({
        ...profileData,
        phone: formatPhoneNumber(profileData.phone),
      });
      setSuccess(true);
      setTimeout(() => setSuccess(false), SAVED_NOTICE_MS);
      onProfileUpdate?.();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal memperbarui profil';
      setError((err as { response?: { data?: { error?: string } } }).response?.data?.error ?? msg);
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async () => {
    setCurrentPasswordError(null);
    setPasswordChangeSuccess(false);
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setError('Konfirmasi kata sandi tidak cocok');
      return;
    }
    if (passwordData.newPassword.length < MIN_PASSWORD_LENGTH) {
      setError(`Kata sandi minimal ${MIN_PASSWORD_LENGTH} karakter`);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      setSuccess(false);
      await agentApi.changePassword({
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword,
      });
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setSuccess(true);
      setPasswordChangeSuccess(true);
      setTimeout(() => setSuccess(false), SAVED_NOTICE_MS);
      setTimeout(() => setPasswordChangeSuccess(false), SAVED_NOTICE_MS);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal mengganti kata sandi';
      const apiMessage = (err as { response?: { data?: { error?: string } } }).response?.data?.error ?? msg;
      if (apiMessage === WRONG_CURRENT_PASSWORD) {
        setCurrentPasswordError(apiMessage);
      } else {
        setError(apiMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  const role = agent?.role || 'AGENT';

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className={SECTION_TITLE}>Akun</h2>
        <p className={SECTION_DESCRIPTION}>Informasi akun dan kata sandi Anda</p>
      </div>

      {success && (
        <div className={NOTICE_SUCCESS}>
          <Check className={ICON} strokeWidth={ICON_STROKE} />
          Perubahan tersimpan
        </div>
      )}

      {error && (
        <div className={NOTICE_ERROR}>
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => setError(null)} className={ICON_BUTTON} aria-label="Tutup">
            <X className={ICON} strokeWidth={ICON_STROKE} />
          </button>
        </div>
      )}

      <section className={CARD}>
        <div className="flex items-center gap-4 pb-6 mb-6 border-b border-line">
          <Avatar name={agent?.name || 'A'} size="lg" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-medium text-ink truncate">{agent?.name || 'Agent'}</h3>
              <RoleBadge role={role} />
            </div>
            <p className="text-sm text-ink-3 mt-0.5">{ROLE_DESCRIPTIONS[role]}</p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="profile-name" className={LABEL}>Nama lengkap</label>
            <input
              id="profile-name"
              type="text"
              value={profileData.name}
              onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
              className={INPUT}
            />
          </div>
          <div>
            <label htmlFor="profile-email" className={LABEL}>Email</label>
            <input
              id="profile-email"
              type="email"
              value={profileData.email}
              onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
              className={INPUT}
              placeholder="nama@perusahaan.com"
            />
          </div>
          <div>
            <label htmlFor="profile-phone" className={LABEL}>Nomor telepon</label>
            <input
              id="profile-phone"
              type="tel"
              value={profileData.phone}
              onChange={(e) => setProfileData({ ...profileData, phone: formatPhoneNumber(e.target.value) })}
              className={`${INPUT} font-mono tnum`}
              placeholder="081299998888"
            />
          </div>
          <div className="flex justify-end pt-2">
            <button type="button" onClick={() => void handleUpdateProfile()} disabled={loading} className={BUTTON_PRIMARY}>
              {loading ? 'Menyimpan…' : 'Simpan perubahan'}
            </button>
          </div>
        </div>
      </section>

      <section className={CARD}>
        <div className="mb-6">
          <h3 className={CARD_TITLE}>Kata sandi</h3>
          <p className={CARD_DESCRIPTION}>Ganti kata sandi untuk menjaga akun tetap aman</p>
        </div>
        <div className="space-y-4">
          <div>
            <label htmlFor="current-password" className={LABEL}>Kata sandi saat ini</label>
            <input
              id="current-password"
              type="password"
              autoComplete="current-password"
              value={passwordData.currentPassword}
              onChange={(e) => {
                setPasswordData({ ...passwordData, currentPassword: e.target.value });
                setCurrentPasswordError(null);
              }}
              className={currentPasswordError ? INPUT_ERROR : INPUT}
            />
            {currentPasswordError && (
              <p className="mt-1.5 text-sm text-red-600">
                {currentPasswordError === WRONG_CURRENT_PASSWORD ? 'Kata sandi saat ini salah' : currentPasswordError}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="new-password" className={LABEL}>Kata sandi baru</label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={passwordData.newPassword}
              onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
              className={INPUT}
              placeholder={`Minimal ${MIN_PASSWORD_LENGTH} karakter`}
            />
          </div>
          <div>
            <label htmlFor="confirm-password" className={LABEL}>Konfirmasi kata sandi</label>
            <input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={passwordData.confirmPassword}
              onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
              className={INPUT}
            />
          </div>
          <div className="flex items-center justify-end gap-3 pt-2">
            {passwordChangeSuccess && <p className="text-sm text-green-700">Kata sandi diperbarui</p>}
            <button
              type="button"
              onClick={() => void handleChangePassword()}
              disabled={loading || !passwordData.currentPassword || !passwordData.newPassword || !passwordData.confirmPassword}
              className={BUTTON_PRIMARY}
            >
              {loading ? 'Memperbarui…' : 'Ganti kata sandi'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
