import type { ThemeMode } from '../types';

export function resolveDark(theme: ThemeMode): boolean {
  if (theme === 'dark') return true;
  if (theme === 'light') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function applyTheme(theme: ThemeMode): void {
  const dark = resolveDark(theme);
  document.documentElement.classList.toggle('dark', dark);
  localStorage.setItem('cf-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#070a14' : '#6366f1');
}

export function watchTheme(theme: ThemeMode): () => void {
  if (theme !== 'system') return () => {};
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const handler = () => applyTheme('system');
  mq.addEventListener('change', handler);
  return () => mq.removeEventListener('change', handler);
}

export function nextTheme(current: ThemeMode): ThemeMode {
  if (current === 'light') return 'dark';
  if (current === 'dark') return 'system';
  return 'light';
}
