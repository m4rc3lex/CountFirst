import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  BarChart3,
  CalendarClock,
  HandCoins,
  LayoutDashboard,
  Lock,
  Menu,
  Moon,
  PiggyBank,
  Plus,
  Settings,
  ShieldCheck,
  Sun,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import clsx from 'clsx';
import { useAppStore } from '../../store/useAppStore';
import { applyTheme, nextTheme } from '../../lib/theme';
import { Button, Tooltip } from '../ui';
import { t } from '../../i18n';


const NAV_ITEMS = [
  { to: '/', labelKey: 'nav.dashboard', icon: LayoutDashboard, end: true },
  { to: '/transactions', labelKey: 'nav.transactions', icon: ArrowLeftRight },
  { to: '/accounts', labelKey: 'common.accounts', icon: Wallet },
  { to: '/budgets', labelKey: 'nav.budgets', icon: PiggyBank },
  { to: '/recurring', labelKey: 'nav.recurring', icon: CalendarClock },
  { to: '/goals', labelKey: 'nav.goals', icon: Target },
  { to: '/debts', labelKey: 'nav.debts', icon: HandCoins },
  { to: '/reports', labelKey: 'nav.reports', icon: BarChart3 },
  { to: '/settings', labelKey: 'nav.settings', icon: Settings },
];

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <img src="./favicon.svg" alt="" className="h-9 w-9 rounded-xl shadow-lg shadow-brand-900/30" />
      {!compact && (
        <div className="leading-none">
          <p className="text-[15px] font-bold tracking-tight text-white">
            Count<span className="text-brand-300">First</span>
          </p>
          <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.16em] text-ink-400">
            {t('app.tagline')}
          </p>
        </div>
      )}
    </div>
  );
}

function NavContent({ onNavigate }: { onNavigate?: () => void }) {
  const encrypted = useAppStore((s) => s.encrypted);
  const lock = useAppStore((s) => s.lock);
  const data = useAppStore((s) => s.data);
  const theme = data?.settings.theme ?? 'system';
  const updateSettings = useAppStore((s) => s.updateSettings);

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Logo />
      </div>

      <nav className="mt-3 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {NAV_ITEMS.map(({ to, labelKey, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              clsx(
                'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                isActive
                  ? 'bg-white/[0.09] text-white shadow-sm ring-1 ring-white/[0.06]'
                  : 'text-ink-300 hover:bg-white/[0.05] hover:text-white',
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={clsx(
                    'h-[18px] w-[18px] transition',
                    isActive ? 'text-brand-300' : 'text-ink-400 group-hover:text-ink-200',
                  )}
                />
                {t(labelKey)}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="space-y-3 border-t border-white/[0.07] p-3">
        <div className="rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/[0.05]">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            {encrypted ? t('shell.encryptedData') : t('shell.local100')}
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-400">
            {t('shell.tus-datos-viven-en-este-navegador-nada-se-envia')}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              const next = nextTheme(theme);
              applyTheme(next);
              updateSettings({ theme: next });
            }}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg px-2 py-2 text-xs font-medium text-ink-300 transition hover:bg-white/[0.06] hover:text-white"
            title={t('shell.cambiar-tema')}
          >
            {theme === 'dark' || (theme === 'system' && typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) ? (
              <Moon className="h-4 w-4" />
            ) : (
              <Sun className="h-4 w-4" />
            )}
            {t('common.theme')}
          </button>
          {encrypted && (
            <button
              type="button"
              onClick={() => void lock()}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg px-2 py-2 text-xs font-medium text-ink-300 transition hover:bg-white/[0.06] hover:text-white"
              title={t('shell.bloquear-la-aplicacion')}
            >
              <Lock className="h-4 w-4" />
              {t('shell.bloquear')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /input|textarea|select/i.test(target.tagName)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'n') {
        event.preventDefault();
        navigate('/transactions?new=1');
      } else if (event.key === 't') {
        event.preventDefault();
        navigate('/transactions?transfer=1');
      } else if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] border-r border-white/[0.06] bg-[#0b0f1e] lg:block">
        <NavContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-ink-950/60 backdrop-blur-sm animate-fade-in"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative flex h-full w-[280px] flex-col bg-[#0b0f1e] shadow-2xl animate-slide-in">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-2 text-ink-400 hover:bg-white/10 hover:text-white"
              aria-label={t('shell.cerrar-menu')}
            >
              <X className="h-5 w-5" />
            </button>
            <NavContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-ink-200/60 bg-ink-50/80 px-4 backdrop-blur-xl dark:border-white/[0.06] dark:bg-[#070a14]/80 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-2 text-ink-600 hover:bg-ink-200/60 dark:text-ink-300 dark:hover:bg-white/10"
            aria-label={t('shell.abrir-menu')}
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <img src="./favicon.svg" alt="" className="h-7 w-7 rounded-lg" />
            <span className="text-sm font-bold text-ink-900 dark:text-white">
              Count<span className="text-brand-500">First</span>
            </span>
          </div>
          <div className="flex items-center gap-1">
            <Tooltip label={t('shell.nuevo-movimiento-n')} align="end">
              <button
                type="button"
                onClick={() => navigate('/transactions?new=1')}
                className="rounded-lg bg-brand-600 p-2 text-white shadow-sm"
                aria-label={t('shell.nuevo-movimiento')}
              >
                <Plus className="h-4 w-4" />
              </button>
            </Tooltip>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1500px] px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pb-16 lg:pt-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
