import { useEffect } from 'react';
import { useUIStore } from '@/stores/ui-store';

export function ThemeWatcher() {
  const theme = useUIStore((s) => s.theme);
  const lang = useUIStore((s) => s.lang);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return null;
}
