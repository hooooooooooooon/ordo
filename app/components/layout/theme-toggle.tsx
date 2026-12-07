import { useEffect, useState } from 'react';
import { Monitor, Sun, Moon } from 'lucide-react';
import {
  applyTheme,
  nextTheme,
  readTheme,
  themeLabels,
  type ThemePreference,
} from '../../client/theme.ts';
import { Button } from '../ui/button.tsx';

export function ThemeToggle() {
  const [theme, setTheme] = useState<ThemePreference>('system');
  useEffect(() => {
    const value = readTheme();
    applyTheme(value);
    setTheme(value);
  }, []);
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    const sync = () => {
      if (theme === 'system') applyTheme('system');
    };
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [theme]);
  const Icon = theme === 'system' ? Monitor : theme === 'light' ? Sun : Moon;
  function cycle() {
    const value = nextTheme(theme);
    applyTheme(value);
    setTheme(value);
  }
  return (
    <Button
      className="theme-toggle"
      onClick={cycle}
      aria-label={'화면 테마: ' + themeLabels[theme]}
      title="시스템 / 라이트 / 다크 전환"
    >
      <Icon aria-hidden="true" />
      {themeLabels[theme]}
    </Button>
  );
}
