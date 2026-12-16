import { useEffect, useState } from 'react';
import {
  Database,
  Download,
  ExternalLink,
  FileJson,
  FileSpreadsheet,
  FolderOpen,
  HardDrive,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { downloadBackup } from '../../lib/backup';
import { downloadFile, transactionsToCsv } from '../../lib/csv';
import { formatDateMedium, getActiveLocaleTag } from '../../lib/dates';
import {
  chooseAutoBackupFile,
  disableAutoBackup,
  getAutoBackupStatus,
  supportsAutoBackup,
  type AutoBackupStatus,
} from '../../lib/autoBackup';
import { Badge, Button, Card, ConfirmDialog, buttonClasses } from '../../components/ui';
import { RestoreBackupDialog } from '../../components/RestoreBackupDialog';
import { toast } from '../../store/useToast';
import { ImportWizard } from '../import/ImportWizard';
import {
  ANDROID_APK_URL,
  ANDROID_RELEASE_URL,
  getAndroidBridge,
  isRunningInAndroidApp,
  type AndroidUpdatePayload,
} from '../../lib/appLinks';
import { t } from '../../i18n';


function formatBytes(bytes: number): string {
  if (!bytes) return t('data.0-kb');
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return t('data.todavia-no-se-ha-escrito');
  return new Date(iso).toLocaleString(getActiveLocaleTag(), {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function DataSettings() {
  const data = useAppStore((s) => s.data)!;
  const encrypted = useAppStore((s) => s.encrypted);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const resetData = useAppStore((s) => s.resetData);
  const writeAutoBackupNow = useAppStore((s) => s.writeAutoBackupNow);
  const [importWizardOpen, setImportWizardOpen] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null);
  const [autoStatus, setAutoStatus] = useState<AutoBackupStatus | null>(null);
  const [autoBusy, setAutoBusy] = useState(false);
  const [updateBusy, setUpdateBusy] = useState(false);
  const supported = supportsAutoBackup();
  const isAndroid = isRunningInAndroidApp();
  const androidBridge = getAndroidBridge();

  const refreshAuto = async () => {
    try {
      setAutoStatus(await getAutoBackupStatus());
    } catch {
      setAutoStatus({ supported, row: null, permission: 'unknown' });
    }
  };

  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then((estimate) => setStorage({ usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 }))
        .catch(() => undefined);
    }
    void refreshAuto();
  }, []);

  useEffect(() => {
    if (!isAndroid) return;
    (window as Window & { __cfAndroidUpdate?: (s: string, m: string, n: string, nt: string, c: number) => void })
      .__cfAndroidUpdate = (s, m, n, nt) => {
        setUpdateBusy(false);
        if (s === 'upToDate') toast.success(t('data.app-android'), m || t('data.ya-tienes-la-ultima-version'));
        else if (s === 'error') toast.error(t('data.actualizaciones'), m || t('data.no-se-pudo-comprobar-actualizaciones'));
        else if (s === 'available') {
          toast.info(t('data.actualizacion-disponible'), n ? `${n}${nt ? ` · ${nt}` : ''}` : undefined);
        }
        if (s !== 'available') {
          (window as Window & { __cfAndroidUpdate?: unknown }).__cfAndroidUpdate = undefined;
        }
      };
    return () => {
      (window as Window & { __cfAndroidUpdate?: unknown }).__cfAndroidUpdate = undefined;
    };
  }, [isAndroid]);

  const backup = () => {
    downloadBackup(data);
    updateSettings({ lastBackupAt: new Date().toISOString() });
    toast.success(t('data.copia-de-seguridad-descargada'), t('data.guardala-en-un-lugar-seguro'));
  };

  const exportCsv = () => {
    const csv = transactionsToCsv(data.transactions, data.accounts, data.categories, data.tags);
    downloadFile(
      `countfirst-movimientos-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      'text/csv;charset=utf-8',
    );
    toast.success(t('data.movimientos-exportados'), t('data.se-ha-descargado-el-csv-completo'));
  };

  const checkUpdate = () => {
    if (!androidBridge) return;
    setUpdateBusy(true);
    toast.info(t('data.busqueda-actualizaciones'), t('data.comprobando-versiones'));
    androidBridge.checkForUpdate();
  };

  const enableAutoBackup = async () => {
    setAutoBusy(true);
    try {
      await chooseAutoBackupFile();
      await writeAutoBackupNow();
      await refreshAuto();
      toast.success(
        t('data.copia-automatica-activada'),
        t('data.el-archivo-se-actualizara-despues-de-cada-cambio'),
      );
    } catch (err) {
      if (!(err instanceof DOMException) || err.name !== 'AbortError') {
        toast.error(
          t('data.no-se-pudo-activar-la-copia'),
          err instanceof Error ? err.message : t('store.unexpectedError'),
        );
      }
    } finally {
      setAutoBusy(false);
    }
  };

  const writeAutoBackup = async () => {
    setAutoBusy(true);
    try {
      await writeAutoBackupNow();
      await refreshAuto();
    } finally {
      setAutoBusy(false);
    }
  };

  const disableAuto = async () => {
    setAutoBusy(true);
    try {
      await disableAutoBackup();
      await refreshAuto();
      toast.info(
        t('data.copia-automatica-desactivada'),
        t('data.el-archivo-existente-se-conserva-en-tu-disco'),
      );
    } finally {
      setAutoBusy(false);
    }
  };

  const toggleAutoDownload = () => {
    const enabled = !data.settings.autoDownloadBackup;
    updateSettings({ autoDownloadBackup: enabled });
    toast.success(
      enabled ? t('data.weeklyOn') : t('data.weeklyOff'),
      enabled
        ? t('data.se-descargara-una-copia-al-abrir-la-app-si-han-p')
        : t('data.manualStillAvailable'),
    );
  };

  const confirmReset = async () => {
    setResetting(true);
    try {
      await resetData();
      setResetOpen(false);
      await refreshAuto();
      toast.success(t('data.aplicacion-restablecida'), t('data.puedes-empezar-de-cero'));
    } finally {
      setResetting(false);
    }
  };

  const autoRow = autoStatus?.row ?? null;
  const needsPermission =
    Boolean(autoRow) && autoStatus?.permission !== 'granted';

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
            <HardDrive className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-ink-900 dark:text-white">{t('data.almacenamiento-local')}</h3>
            <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
              {t('data.todo-se-guarda-en-la-base-de-datos-del-navegador')}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
              <Badge tone="brand">
                <Database className="h-3 w-3" />{' '}
                {data.transactions.length === 1
                  ? t('tx.countOne', { count: data.transactions.length })
                  : t('tx.countOther', { count: data.transactions.length })}
              </Badge>
              <Badge tone="neutral">
                {data.accounts.length === 1
                  ? t('accounts.countOne', { count: data.accounts.length })
                  : t('accounts.countOther', { count: data.accounts.length })}
              </Badge>
              {storage && (
                <span className="text-ink-500 dark:text-ink-400">
                  {t('data.uso-aproximado')} {formatBytes(storage.usage)} de {formatBytes(storage.quota)}
                </span>
              )}
            </div>
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
            <FolderOpen className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-ink-900 dark:text-white">
                {t('data.copia-automatica-en-disco')}
              </h3>
              {autoRow && (
                <Badge tone={needsPermission ? 'warning' : 'success'}>
                  {needsPermission ? t('data.reconnect') : t('common.active')}
                </Badge>
              )}
              {autoRow && encrypted && <Badge tone="brand">{t('data.cifrada')}</Badge>}
            </div>
            <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
              {t('data.countfirst-actualiza-un-archivo-json-fuera-del-n')}
            </p>

            {!supported ? (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-500/20 dark:bg-amber-500/10">
                <p className="text-xs text-amber-800 dark:text-amber-200">
                  {t('data.este-navegador-no-permite-escribir-archivos-auto')} <strong>{t('data.chrome')}</strong> o <strong>{t('data.edge')}</strong>{t('data.como-alternativa-puedes-activar-una-descarga-de')}
                  {encrypted ? t('data.se-pausa-mientras-el-cifrado-este-activo') : ''}.
                </p>
                <Button
                  variant={data.settings.autoDownloadBackup ? 'primary' : 'outline'}
                  className="mt-3"
                  onClick={toggleAutoDownload}
                  icon={<Download className="h-4 w-4" />}
                >
                  {data.settings.autoDownloadBackup
                    ? t('data.weeklyOn')
                    : t('data.weeklyEnable')}
                </Button>
              </div>
            ) : autoRow ? (
              <div className="mt-4">
                <div className="rounded-xl border border-ink-200/70 bg-ink-50/70 p-3 dark:border-white/[0.07] dark:bg-white/[0.03]">
                  <p className="truncate text-xs font-semibold text-ink-800 dark:text-ink-100">
                    {autoRow.name}
                  </p>
                  <p className="mt-1 text-[11px] text-ink-500 dark:text-ink-400">
                    {t('data.ultima-escritura')} {formatDateTime(autoRow.lastWriteAt)}
                  </p>
                  {needsPermission && (
                    <p className="mt-1 text-[11px] font-medium text-amber-600 dark:text-amber-300">
                      {t('data.el-navegador-necesita-que-vuelvas-a-conceder-per')}
                    </p>
                  )}
                  {autoRow.lastError && (
                    <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-300">
                      {autoRow.lastError}
                    </p>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    onClick={() => void writeAutoBackup()}
                    loading={autoBusy}
                    icon={<RefreshCw className="h-4 w-4" />}
                  >
                    {needsPermission ? t('data.reconectar-y-guardar') : t('data.guardar-ahora')}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => void enableAutoBackup()}
                    disabled={autoBusy}
                  >
                    {t('data.cambiar-archivo')}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => void disableAuto()}
                    disabled={autoBusy}
                  >
                    {t('data.desactivar')}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="mt-4">
                <Button
                  onClick={() => void enableAutoBackup()}
                  loading={autoBusy}
                  icon={<FolderOpen className="h-4 w-4" />}
                >
                  {t('data.elegir-archivo-y-activar')}
                </Button>
              </div>
            )}

            <p className="mt-3 text-[11px] leading-relaxed text-ink-500 dark:text-ink-400">
              {t('data.guarda-el-archivo-en-una-carpeta-segura-por-ejem')}
            </p>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
              <FileJson className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-ink-900 dark:text-white">{t('data.copia-manual')}</h3>
              <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
                {t('data.exporta-todos-tus-datos-en-json-incluye-cuentas')}
              </p>
            </div>
          </div>
          {data.settings.lastBackupAt && (
            <p className="mt-3 text-[11px] text-ink-500 dark:text-ink-400">
              {t('data.ultima-copia')} {formatDateMedium(data.settings.lastBackupAt.slice(0, 10))}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={backup} icon={<Download className="h-4 w-4" />}>
              {t('data.descargar-backup-json')}
            </Button>
            <Button
              variant="outline"
              onClick={() => setRestoreOpen(true)}
              icon={<Upload className="h-4 w-4" />}
            >
              {t('data.restaurar-copia')}
            </Button>
          </div>
          <p className="mt-3 text-[11px] text-ink-500 dark:text-ink-400">
            {t('data.la-restauracion-reemplaza-todos-los-datos-actual')}
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
              <FileSpreadsheet className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-ink-900 dark:text-white">{t('data.csv')}</h3>
              <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
                {t('data.exporta-movimientos-para-excel-o-importa-el-extr')}
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="outline" onClick={exportCsv} icon={<Download className="h-4 w-4" />}>
              {t('data.exportar-movimientos')}
            </Button>
            <Button onClick={() => setImportWizardOpen(true)} icon={<Upload className="h-4 w-4" />}>
              {t('data.importar-csv')}
            </Button>
          </div>
          <p className="mt-3 text-[11px] text-ink-500 dark:text-ink-400">
            {t('data.el-asistente-detecta-fechas-e-importes-automatic')}
          </p>
        </Card>
      </div>

      <Card className="p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
            <Smartphone className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-ink-900 dark:text-white">
              {t('data.app-para-android')}
            </h3>
            <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
              {isAndroid
                ? t('data.tus-datos-se-guardan-en-el-almacenamiento-privado-de-la-ap')
                : t('data.la-misma-app-como-apk-funciona-sin-conexion-sin-p')}
            </p>
            {isAndroid && androidBridge && (
              <p className="mt-2 text-xs text-ink-600 dark:text-ink-300">
                {t('data.version')}: <strong>{androidBridge.getVersionName()}</strong>
              </p>
            )}
          </div>
        </div>
        {isAndroid ? (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={checkUpdate} loading={updateBusy} icon={<RefreshCw className="h-4 w-4" />}>
              {t('data.buscar-actualizaciones')}
            </Button>
          </div>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={ANDROID_APK_URL} target="_blank" rel="noreferrer" className={buttonClasses('primary')}>
                <Download className="h-4 w-4" />
                {t('data.descargar-apk')}
              </a>
              <a href={ANDROID_RELEASE_URL} target="_blank" rel="noreferrer" className={buttonClasses('outline')}>
                <ExternalLink className="h-4 w-4" />
                {t('data.notas-y-versiones')}
              </a>
            </div>
            <p className="mt-3 text-[11px] text-ink-500 dark:text-ink-400">
              {t('data.el-codigo-de-la-app-esta-en-el-repositorio-countfirstandroi')}
            </p>
          </>
        )}
      </Card>

      <Card className="border-rose-200 p-5 dark:border-rose-500/20">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
            <Trash2 className="h-5 w-5" />
          </span>
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-ink-900 dark:text-white">{t('data.zona-de-peligro')}</h3>
            <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
              {t('data.restablece-countfirst-a-su-estado-inicial-se-eli')}
            </p>
            <Button
              variant="danger"
              className="mt-4"
              onClick={() => setResetOpen(true)}
              icon={<RotateCcw className="h-4 w-4" />}
            >
              {t('app.restablecer-aplicacion')}
            </Button>
          </div>
        </div>
      </Card>

      <ImportWizard open={importWizardOpen} onClose={() => setImportWizardOpen(false)} />
      <RestoreBackupDialog open={restoreOpen} onClose={() => setRestoreOpen(false)} />

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => void confirmReset()}
        loading={resetting}
        title={t('data.restablecer-todos-los-datos')}
        confirmLabel={t('data.si-borrar-todo')}
        message={
          <div>
            <p>
              {t('data.se-eliminaran')} <strong>{t('data.todas-tus-cuentas-y-movimientos')}</strong>{t('data.ademas-de-presupuestos-metas-y-deudas')}
            </p>
            <p className="mt-2 text-xs text-ink-500">
              {t('data.las-categorias-y-los-ajustes-se-conservan-la-cop')}
            </p>
            <p className="mt-2 text-xs text-ink-500">
              {data.settings.lastBackupAt
                ? t('data.puedes-restaurar-la-ultima-copia-manual-desde-es')
                : t('data.no-hay-ninguna-copia-de-seguridad-manual-recient')}
            </p>
          </div>
        }
      />

      <p className="sr-only">{t('data.datos-almacenados-localmente')}</p>
    </div>
  );
}
