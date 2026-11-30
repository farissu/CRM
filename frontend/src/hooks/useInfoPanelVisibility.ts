import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'customerInfoPanel';
/** Keep in sync with the `min-[1200px]:` classes in CustomerInfoPanel: from here the panel sits beside the chat. */
const SIDE_BY_SIDE_QUERY = '(min-width: 1200px)';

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
    const media = window.matchMedia(SIDE_BY_SIDE_QUERY);
    const wasClosed = () => localStorage.getItem(STORAGE_KEY) === 'closed';
    setIsOpen(media.matches && !wasClosed());

    // Widening the window past the breakpoint opens it too, unless the agent closed it.
    const handleChange = (event: MediaQueryListEvent) => {
      if (event.matches && !wasClosed()) setIsOpen(true);
    };
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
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
