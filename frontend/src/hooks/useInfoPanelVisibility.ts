import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'customerInfoPanel';
/** Matches Tailwind's `xl`, where the panel sits beside the chat instead of covering it. */
const SIDE_BY_SIDE_QUERY = '(min-width: 1280px)';

interface InfoPanelVisibility {
  isOpen: boolean;
  open: () => void;
  close: () => void;
}

function persist(value: 'open' | 'closed') {
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch (err: unknown) {
    // Storage can be unavailable (private mode, quota); the panel still works for this session.
    console.error('[useInfoPanelVisibility] could not save preference', err);
  }
}

/**
 * The customer info panel opens by default on wide screens, where it doesn't cover the chat.
 * Closing it with the X is remembered, so it stays closed after a reload until opened again.
 */
export function useInfoPanelVisibility(): InfoPanelVisibility {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const isWide = window.matchMedia(SIDE_BY_SIDE_QUERY).matches;
    const wasClosed = localStorage.getItem(STORAGE_KEY) === 'closed';
    setIsOpen(isWide && !wasClosed);
  }, []);

  const open = useCallback(() => {
    setIsOpen(true);
    persist('open');
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
    persist('closed');
  }, []);

  return { isOpen, open, close };
}
