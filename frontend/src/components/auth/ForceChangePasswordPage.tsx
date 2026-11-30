'use client';

import React, { useState } from 'react';
import { agentApi } from '@/lib/api';
import { INPUT, LABEL, NOTICE_ERROR } from '@/components/settings/formStyles';
import AuthCard, { AUTH_SUBMIT } from './AuthCard';

interface ForceChangePasswordPageProps {
  onPasswordChanged: () => void;
}

const MIN_PASSWORD_LENGTH = 8;

export default function ForceChangePasswordPage({ onPasswordChanged }: ForceChangePasswordPageProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setError(`Kata sandi baru minimal ${MIN_PASSWORD_LENGTH} karakter`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak cocok');
      return;
    }

    setLoading(true);
    try {
      await agentApi.changePassword({ currentPassword, newPassword });
      onPasswordChanged();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Gagal mengganti kata sandi');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard
      title="Buat kata sandi baru"
      description="Akun ini masih memakai kata sandi sementara. Ganti dengan kata sandi Anda sendiri sebelum lanjut."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <div className={NOTICE_ERROR}>{error}</div>}

        <div>
          <label htmlFor="currentPassword" className={LABEL}>
            Kata sandi sementara
          </label>
          <input
            id="currentPassword"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className={INPUT}
            required
            disabled={loading}
          />
        </div>

        <div>
          <label htmlFor="newPassword" className={LABEL}>
            Kata sandi baru
          </label>
          <input
            id="newPassword"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className={INPUT}
            placeholder={`Minimal ${MIN_PASSWORD_LENGTH} karakter`}
            required
            disabled={loading}
          />
        </div>

        <div>
          <label htmlFor="confirmPassword" className={LABEL}>
            Konfirmasi kata sandi
          </label>
          <input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className={INPUT}
            required
            disabled={loading}
          />
        </div>

        <button type="submit" disabled={loading} className={AUTH_SUBMIT}>
          {loading ? 'Menyimpan…' : 'Simpan dan lanjutkan'}
        </button>
      </form>
    </AuthCard>
  );
}
