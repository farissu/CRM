import { useCallback, useEffect, useState } from 'react';

/** Keep in sync with the `min-[1200px]:` classes in CustomerInfoPanel: from here the panel sits beside the chat. */
const SIDE_BY_SIDE_QUERY = '(min-width: 1200px)';

interface InfoPanelVisibility {
  isOpen: boolean;
  open: () => void;
  close: () => void;
}

/**
 * The customer info panel opens by default on every page load when it fits beside the chat.
 * Closing it with the X only lasts for the current visit; smaller screens start closed so it
 * never covers the conversation.
 */
export function useInfoPanelVisibility(): InfoPanelVisibility {
  const [isOpen, setIsOpen] = useState(false);
  const [wasClosedByAgent, setWasClosedByAgent] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(SIDE_BY_SIDE_QUERY);
    if (media.matches && !wasClosedByAgent) setIsOpen(true);

    // Widening the window past the breakpoint opens it too, unless the agent closed it.
    const handleChange = (event: MediaQueryListEvent) => {
      if (event.matches && !wasClosedByAgent) setIsOpen(true);
    };
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, [wasClosedByAgent]);

  const open = useCallback(() => {
    setWasClosedByAgent(false);
    setIsOpen(true);
  }, []);

  const close = useCallback(() => {
    setWasClosedByAgent(true);
    setIsOpen(false);
  }, []);

  return { isOpen, open, close };
}
