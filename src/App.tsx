import { useEffect, useRef } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AlertTriangle, Loader2, RotateCcw } from 'lucide-react';
import { useAppStore } from './store/useAppStore';
import { applyTheme, watchTheme } from './lib/theme';
import { downloadBackup } from './lib/backup';
import { toast } from './store/useToast';
import { AppShell } from './components/layout/AppShell';
import { LockScreen } from './components/LockScreen';
import { Onboarding } from './components/Onboarding';
import { DashboardPage } from './pages/DashboardPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { AccountsPage } from './pages/AccountsPage';
import { BudgetsPage } from './pages/BudgetsPage';
import { RecurringPage } from './pages/RecurringPage';
import { GoalsPage } from './pages/GoalsPage';
import { DebtsPage } from './pages/DebtsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { Button, Card, Toasts } from './components/ui';

function Splash() {
  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#070a14] px-4">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-32 top-0 h-96 w-96 rounded-full bg-brand-600/25 blur-[120px]" />
        <div className="absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-emerald-500/15 blur-[120px]" />
      </div>
      <div className="relative flex flex-col items-center gap-4 text-center">
        <img src="./favicon.svg" alt="CountFirst" className="h-16 w-16 rounded-2xl shadow-2xl shadow-brand-900/40" />
        <div>
          <p className="text-2xl font-bold text-white">
            Count<span className="text-brand-300">First</span>
          </p>
          <p className="mt-1 text-sm text-ink-400">Preparando tu espacio financiero…</p>
        </div>
        <Loader2 className="h-5 w-5 animate-spin text-brand-300" />
      </div>
    </div>
  );
}

function ErrorScreen() {
  const error = useAppStore((s) => s.error);
  const wipeAndReset = useAppStore((s) => s.wipeAndReset);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-ink-50 px-4 dark:bg-[#070a14]">
      <Card className="w-full max-w-md p-6 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
          <AlertTriangle className="h-6 w-6" />
        </span>
        <h1 className="mt-4 text-lg font-bold text-ink-900 dark:text-white">
          No se pudieron cargar los datos
        </h1>
        <p className="mt-2 text-sm text-ink-500 dark:text-ink-400">
          {error ?? 'Ha ocurrido un error inesperado al leer el almacenamiento local.'}
        </p>
        <p className="mt-2 text-xs text-ink-400">
          Restablecer borrará esta base de datos local. Si tienes una copia de seguridad, podrás
          restaurarla después desde Ajustes.
        </p>
        <Button
          className="mt-5"
          variant="danger"
          onClick={() => void wipeAndReset()}
          icon={<RotateCcw className="h-4 w-4" />}
        >
          Restablecer aplicación
        </Button>
      </Card>
    </div>
  );
}

function MainApp() {
  const status = useAppStore((s) => s.status);
  const data = useAppStore((s) => s.data);
  const encrypted = useAppStore((s) => s.encrypted);
  const runAutoPost = useAppStore((s) => s.runAutoPost);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const autoPosted = useRef(false);
  const autoDownloaded = useRef(false);

  const theme = data?.settings.theme ?? 'system';

  useEffect(() => {
    applyTheme(theme);
    return watchTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (status !== 'unlocked' || !data || autoPosted.current) return;
    autoPosted.current = true;
    runAutoPost();
  }, [status, data, runAutoPost]);

  useEffect(() => {
    if (
      status !== 'unlocked' ||
      !data?.settings.onboarded ||
      !data.settings.autoDownloadBackup ||
      encrypted ||
      autoDownloaded.current
    ) {
      return;
    }
    const last = data.settings.lastBackupAt
      ? new Date(data.settings.lastBackupAt).getTime()
      : 0;
    if (Date.now() - last < 7 * 24 * 60 * 60 * 1000) return;
    autoDownloaded.current = true;
    downloadBackup(data);
    updateSettings({ lastBackupAt: new Date().toISOString() });
    toast.info(
      'Copia de seguridad semanal',
      'Se ha descargado una copia automática en tu carpeta de descargas.',
    );
  }, [status, data, encrypted, updateSettings]);

  if (status === 'loading') return <Splash />;
  if (status === 'error') return <ErrorScreen />;
  if (status === 'locked') return <LockScreen />;
  if (!data) return <Splash />;
  if (!data.settings.onboarded) {
    return (
      <>
        <Onboarding />
        <Toasts />
      </>
    );
  }

  return (
    <HashRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="transactions" element={<TransactionsPage />} />
          <Route path="accounts" element={<AccountsPage />} />
          <Route path="budgets" element={<BudgetsPage />} />
          <Route path="recurring" element={<RecurringPage />} />
          <Route path="goals" element={<GoalsPage />} />
          <Route path="debts" element={<DebtsPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}

export default function App() {
  const init = useAppStore((s) => s.init);
  const flush = useAppStore((s) => s.flush);

  useEffect(() => {
    void init();
  }, [init]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') void flush();
    };
    window.addEventListener('pagehide', onVisibility);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', onVisibility);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [flush]);

  return (
    <>
      <MainApp />
      <Toasts />
    </>
  );
}
