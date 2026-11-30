import { useCallback } from 'react';
import { useLocation } from 'react-router-dom';

export function useAdminSection(id: string) {
  const { hash } = useLocation();
  return useCallback((section: HTMLElement | null) => {
    if (section && hash === `#${id}`) section.scrollIntoView({ block: 'start' });
  }, [hash, id]);
}
