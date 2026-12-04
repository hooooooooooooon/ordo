import { useEffect, useState } from 'react';
import { applyTheme, nextTheme, readTheme, themeLabels, type ThemePreference } from '../../client/theme.ts';
import { Button } from '../ui/button.tsx';

export function ThemeToggle() {
  const [theme, setTheme] = useState<ThemePreference>('system');
  useEffect(() => {
    const value = readTheme();
    applyTheme(value);
    setTheme(value);
  }, []);
  function cycle() {
    const value = nextTheme(theme);
    applyTheme(value);
    setTheme(value);
  }
  return <Button className="theme-toggle" onClick={cycle} aria-label={'화면 테마: ' + themeLabels[theme]} title="시스템 / 라이트 / 다크 전환">{themeLabels[theme]}</Button>;
}
