export type ThemePreference = 'system' | 'light' | 'dark';

export const themeLabels: Record<ThemePreference, string> = {
  system: '시스템',
  light: '라이트',
  dark: '다크',
};

export function readTheme(): ThemePreference {
  try {
    const value = localStorage.getItem('ordo-theme');
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
}

export function applyTheme(value: ThemePreference): void {
  document.documentElement.classList.toggle(
    'dark',
    value === 'dark' || (value === 'system' && matchMedia('(prefers-color-scheme: dark)').matches),
  );
  if (value === 'system') {
    delete document.documentElement.dataset.theme;
  } else {
    document.documentElement.dataset.theme = value;
  }
  try {
    localStorage.setItem('ordo-theme', value);
  } catch {
    // Preference storage is optional.
  }
}

export function nextTheme(value: ThemePreference): ThemePreference {
  return value === 'system' ? 'light' : value === 'light' ? 'dark' : 'system';
}

// Shared first-paint bootstrap for SSR and the standalone Vite entry.
export const THEME_BOOTSTRAP = `(()=>{let t='system';try{const v=localStorage.getItem('ordo-theme');if(v==='light'||v==='dark')t=v}catch{};const r=document.documentElement;if(t==='system')delete r.dataset.theme;else r.dataset.theme=t;r.classList.toggle('dark',t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches))})()`;
