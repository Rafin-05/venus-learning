'use client';
import {useEffect,useState} from 'react';
import {Moon,Sun} from 'lucide-react';

export const THEME_KEY = 'venus-theme';
export type Theme = 'dark' | 'light';

export function getStoredTheme(): Theme {
  if (typeof window === 'undefined') return 'dark';
  try { return window.localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark'; } catch { return 'dark'; }
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try { window.localStorage.setItem(THEME_KEY, theme); } catch { /* private mode: theme still applies for this visit */ }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#f8f7fc' : '#070b1a');
}

/* Theme toggle — sun / moon symbol at the far right end of the floating
   pill nav, beside Sign in / Sign out, like the light/dark switch in
   Messenger. Dark (Starfield) stays the default;
   the choice is stored in localStorage and read before first paint by
   the inline script in layout.tsx, so there is no theme flash. */
export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>('dark');
  useEffect(() => { setTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'); }, []);
  const next = theme === 'light' ? 'dark' : 'light';
  function toggle() { applyTheme(next); setTheme(next); }
  return <button type="button" className="theme-toggle" onClick={toggle} aria-label={`Switch to ${next} theme`} title={`Switch to ${next} theme`}>
    {theme === 'light' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
  </button>;
}
