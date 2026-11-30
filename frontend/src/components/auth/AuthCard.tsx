import type { ReactNode } from 'react';
import { BUTTON_PRIMARY } from '@/components/settings/formStyles';

export const AUTH_SUBMIT = `${BUTTON_PRIMARY} w-full h-10`;

interface AuthCardProps {
  title: string;
  description?: string;
  children: ReactNode;
}

/** The centered card shared by sign-in and first password change: logo and title centered above the form. */
export default function AuthCard({ title, description, children }: AuthCardProps) {
  return (
    <div className="min-h-dvh flex items-center justify-center bg-grad-brand px-4 py-8">
      <div className="w-full max-w-[400px] bg-white rounded-2xl shadow-[0_16px_40px_rgba(31,51,70,0.18)] p-6 sm:p-8">
        <div className="flex flex-col items-center text-center mb-8">
          <img src="/logo.svg" alt="Waku" className="w-14 h-14 mb-4" />
          <h1 className="text-xl font-bold text-ink">{title}</h1>
          {description && <p className="text-sm text-ink-3 mt-1">{description}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}
