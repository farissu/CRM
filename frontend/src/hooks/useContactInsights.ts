import { useCallback, useEffect, useRef, useState } from 'react';
import { contactApi } from '@/lib/api';
import type { ContactInsights } from '@/types';

interface ContactInsightsState {
  insights: ContactInsights | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/**
 * Loads the "Info pelanggan" data for one contact. `refreshKey` lets the caller
 * refetch when something it knows about changed (a new message, a label edit).
 */
export function useContactInsights(contactId: string | null, refreshKey: unknown = null): ContactInsightsState {
  const [insights, setInsights] = useState<ContactInsights | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const latestRequest = useRef(0);

  // Clear stale data as soon as the contact changes, so the panel never shows the previous person.
  useEffect(() => {
    setInsights(null);
  }, [contactId]);

  useEffect(() => {
    if (!contactId) return;

    const requestId = latestRequest.current + 1;
    latestRequest.current = requestId;
    setLoading(true);
    setError(null);

    contactApi
      .getInsights(contactId)
      .then(data => {
        if (latestRequest.current === requestId) setInsights(data);
      })
      .catch((err: unknown) => {
        if (latestRequest.current !== requestId) return;
        console.error('[useContactInsights] failed to load', err);
        setError('Info pelanggan gagal dimuat');
      })
      .finally(() => {
        if (latestRequest.current === requestId) setLoading(false);
      });
  }, [contactId, refreshKey, reloadToken]);

  const reload = useCallback(() => setReloadToken(token => token + 1), []);

  return { insights, loading, error, reload };
}
