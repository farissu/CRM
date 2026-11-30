'use client';

import React, { useState } from 'react';
import { authApi } from '@/lib/auth';

interface LoginPageProps {
  onLoginSuccess: (agentId: string, agentName: string) => void;
}

// The original Waku login look: brand blues from #597ea3 to #94bce3.
const PAGE_BACKGROUND = 'bg-gradient-to-br from-[#597ea3] via-[#749dc4] to-[#94bce3]';
const FIELD_LABEL = 'block text-ink font-semibold mb-2';
const FIELD_INPUT =
  'w-full px-5 py-4 border-2 border-line rounded-2xl text-base font-medium text-ink placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-[#597ea3] focus:border-transparent transition-colors duration-150 disabled:opacity-60';
const SUBMIT_BUTTON =
  'w-full py-4 rounded-2xl bg-gradient-to-br from-[#597ea3] to-[#749dc4] text-white font-bold shadow-[0_2px_8px_rgba(31,51,70,0.06)] transition-[filter] duration-150 hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed';

export default function LoginPage({ onLoginSuccess }: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await authApi.login({ email, password });

      // Save auth data
      authApi.setAuth(response.token, response.agent);

      // Notify parent component
      onLoginSuccess(response.agent.id, response.agent.name);
    } catch (err: any) {
      console.error('Login error:', err);
      if (err.response?.status === 429) {
        setError('Terlalu banyak percobaan masuk. Coba lagi dalam 15 menit.');
      } else {
        setError(err.response?.data?.error || 'Gagal masuk, coba lagi');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`min-h-dvh flex items-center justify-center px-4 py-8 ${PAGE_BACKGROUND}`}>
      <div className="bg-white rounded-3xl shadow-[0_8px_24px_rgba(31,51,70,0.08)] p-6 sm:p-10 w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 sm:w-24 sm:h-24">
            <img src="/logo.svg" alt="Waku" className="w-full h-full object-cover" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-ink mb-2">Waku</h1>
          <p className="text-gray-600 font-semibold">Agent Login</p>
        </div>

        <form onSubmit={handleSubmit}>
          {error && (
            <div className="bg-red-50 border-2 border-red-200 text-red-700 px-4 py-3 rounded-2xl mb-6 font-medium">
              {error}
            </div>
          )}

          <div className="mb-5">
            <label htmlFor="email" className={FIELD_LABEL}>
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={FIELD_INPUT}
              placeholder="admin@example.com"
              required
              disabled={loading}
            />
          </div>

          <div className="mb-7">
            <label htmlFor="password" className={FIELD_LABEL}>
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={FIELD_INPUT}
              placeholder="Enter your password"
              required
              disabled={loading}
            />
          </div>

          <button type="submit" disabled={loading} className={SUBMIT_BUTTON}>
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>
      </div>
    </div>
  );
}
