import { useEffect, useState } from 'react';
import {
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  FolderOpen,
  HardDrive,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { downloadBackup } from '../../lib/backup';
import { downloadFile, transactionsToCsv } from '../../lib/csv';
import { formatDate } from '../../lib/dates';
import {
  chooseAutoBackupFile,
  disableAutoBackup,
  getAutoBackupStatus,
  supportsAutoBackup,
  type AutoBackupStatus,
} from '../../lib/autoBackup';
import { Badge, Button, Card, ConfirmDialog } from '../../components/ui';
import { RestoreBackupDialog } from '../../components/RestoreBackupDialog';
import { toast } from '../../store/useToast';
import { ImportWizard } from '../import/ImportWizard';

function formatBytes(bytes: number): string {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return 'Todavía no se ha escrito';
  return new Date(iso).toLocaleString('es-ES', {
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
  const supported = supportsAutoBackup();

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
        .then((estimate) =>
          setStorage({ usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 }),
        )
        .catch(() => undefined);
    }
    void refreshAuto();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const backup = () => {
    downloadBackup(data);
    updateSettings({ lastBackupAt: new Date().toISOString() });
    toast.success('Copia de seguridad descargada', 'Guárdala en un lugar seguro.');
  };

  const exportCsv = () => {
    const csv = transactionsToCsv(data.transactions, data.accounts, data.categories, data.tags);
    downloadFile(
      `countfirst-movimientos-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      'text/csv;charset=utf-8',
    );
    toast.success('Movimientos exportados', 'Se ha descargado el CSV completo.');
  };

  const enableAutoBackup = async () => {
    setAutoBusy(true);
    try {
      await chooseAutoBackupFile();
      await writeAutoBackupNow();
      await refreshAuto();
      toast.success(
        'Copia automática activada',
        'El archivo se actualizará después de cada cambio.',
      );
    } catch (err) {
      if (!(err instanceof DOMException) || err.name !== 'AbortError') {
        toast.error(
          'No se pudo activar la copia',
          err instanceof Error ? err.message : 'Ha ocurrido un error inesperado.',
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
        'Copia automática desactivada',
        'El archivo existente se conserva en tu disco.',
      );
    } finally {
      setAutoBusy(false);
    }
  };

  const toggleAutoDownload = () => {
    const enabled = !data.settings.autoDownloadBackup;
    updateSettings({ autoDownloadBackup: enabled });
    toast.success(
      enabled ? 'Descarga semanal activada' : 'Descarga semanal desactivada',
      enabled
        ? 'Se descargará una copia al abrir la app si han pasado 7 días.'
        : 'Puedes seguir descargando copias manualmente.',
    );
  };

  const confirmReset = async () => {
    setResetting(true);
    try {
      await resetData();
      setResetOpen(false);
      await refreshAuto();
      toast.success('Aplicación restablecida', 'Puedes empezar de cero.');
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
            <h3 className="text-sm font-semibold text-ink-900 dark:text-white">Almacenamiento local</h3>
            <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
              Todo se guarda en la base de datos del navegador. Borrar los datos del navegador
              elimina la aplicación.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
              <Badge tone="brand">
                <Database className="h-3 w-3" /> {data.transactions.length} movimientos
              </Badge>
              <Badge tone="neutral">{data.accounts.length} cuentas</Badge>
              {storage && (
                <span className="text-ink-500 dark:text-ink-400">
                  Uso aproximado: {formatBytes(storage.usage)} de {formatBytes(storage.quota)}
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
                Copia automática en disco
              </h3>
              {autoRow && (
                <Badge tone={needsPermission ? 'warning' : 'success'}>
                  {needsPermission ? 'Reconectar' : 'Activa'}
                </Badge>
              )}
              {autoRow && encrypted && <Badge tone="brand">Cifrada</Badge>}
            </div>
            <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
              CountFirst actualiza un archivo JSON fuera del navegador después de cada cambio. El
              archivo sobrevive aunque borres los datos del navegador.
            </p>

            {!supported ? (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-500/20 dark:bg-amber-500/10">
                <p className="text-xs text-amber-800 dark:text-amber-200">
                  Este navegador no permite escribir archivos automáticamente. Para la copia
                  automática usa <strong>Chrome</strong> o <strong>Edge</strong>. Como alternativa
                  puedes activar una descarga de seguridad cada 7 días
                  {encrypted ? ' (se pausa mientras el cifrado esté activo)' : ''}.
                </p>
                <Button
                  variant={data.settings.autoDownloadBackup ? 'primary' : 'outline'}
                  className="mt-3"
                  onClick={toggleAutoDownload}
                  icon={<Download className="h-4 w-4" />}
                >
                  {data.settings.autoDownloadBackup
                    ? 'Descarga semanal activada'
                    : 'Activar descarga semanal'}
                </Button>
              </div>
            ) : autoRow ? (
              <div className="mt-4">
                <div className="rounded-xl border border-ink-200/70 bg-ink-50/70 p-3 dark:border-white/[0.07] dark:bg-white/[0.03]">
                  <p className="truncate text-xs font-semibold text-ink-800 dark:text-ink-100">
                    {autoRow.name}
                  </p>
                  <p className="mt-1 text-[11px] text-ink-500 dark:text-ink-400">
                    Última escritura: {formatDateTime(autoRow.lastWriteAt)}
                  </p>
                  {needsPermission && (
                    <p className="mt-1 text-[11px] font-medium text-amber-600 dark:text-amber-300">
                      El navegador necesita que vuelvas a conceder permiso al archivo.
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
                    {needsPermission ? 'Reconectar y guardar' : 'Guardar ahora'}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => void enableAutoBackup()}
                    disabled={autoBusy}
                  >
                    Cambiar archivo
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => void disableAuto()}
                    disabled={autoBusy}
                  >
                    Desactivar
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
                  Elegir archivo y activar
                </Button>
              </div>
            )}

            <p className="mt-3 text-[11px] leading-relaxed text-ink-500 dark:text-ink-400">
              Guarda el archivo en una carpeta segura (por ejemplo, Documentos). Si borras todos los
              datos del navegador, vuelve a CountFirst y restaura la copia una vez. La copia
              automática sigue el cifrado de la app.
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
              <h3 className="text-sm font-semibold text-ink-900 dark:text-white">Copia manual</h3>
              <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
                Exporta todos tus datos en JSON. Incluye cuentas, movimientos, categorías,
                presupuestos, metas, deudas y tasas.
              </p>
            </div>
          </div>
          {data.settings.lastBackupAt && (
            <p className="mt-3 text-[11px] text-ink-500 dark:text-ink-400">
              Última copia: {formatDate(data.settings.lastBackupAt.slice(0, 10), "d 'de' MMMM 'de' yyyy")}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={backup} icon={<Download className="h-4 w-4" />}>
              Descargar backup JSON
            </Button>
            <Button
              variant="outline"
              onClick={() => setRestoreOpen(true)}
              icon={<Upload className="h-4 w-4" />}
            >
              Restaurar copia
            </Button>
          </div>
          <p className="mt-3 text-[11px] text-ink-500 dark:text-ink-400">
            La restauración reemplaza todos los datos actuales. Las copias manuales no están
            cifradas, aunque el cifrado esté activo.
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
              <FileSpreadsheet className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-ink-900 dark:text-white">CSV</h3>
              <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
                Exporta movimientos para Excel o importa el extracto de tu banco con el asistente
                de columnas.
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="outline" onClick={exportCsv} icon={<Download className="h-4 w-4" />}>
              Exportar movimientos
            </Button>
            <Button onClick={() => setImportWizardOpen(true)} icon={<Upload className="h-4 w-4" />}>
              Importar CSV
            </Button>
          </div>
          <p className="mt-3 text-[11px] text-ink-500 dark:text-ink-400">
            El asistente detecta fechas e importes automáticamente y evita duplicados.
          </p>
        </Card>
      </div>

      <Card className="border-rose-200 p-5 dark:border-rose-500/20">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
            <Trash2 className="h-5 w-5" />
          </span>
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-ink-900 dark:text-white">Zona de peligro</h3>
            <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
              Restablece CountFirst a su estado inicial. Se eliminarán todas las cuentas,
              movimientos, presupuestos, metas y deudas.
            </p>
            <Button
              variant="danger"
              className="mt-4"
              onClick={() => setResetOpen(true)}
              icon={<RotateCcw className="h-4 w-4" />}
            >
              Restablecer aplicación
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
        title="Restablecer todos los datos"
        confirmLabel="Sí, borrar todo"
        message={
          <div>
            <p>
              Se eliminarán <strong>todas tus cuentas y movimientos</strong>, además de
              presupuestos, metas y deudas.
            </p>
            <p className="mt-2 text-xs text-ink-500">
              Las categorías y los ajustes se conservan. La copia automática se desactivará, pero el
              archivo existente no se borrará.
            </p>
            <p className="mt-2 text-xs text-ink-500">
              {data.settings.lastBackupAt
                ? 'Puedes restaurar la última copia manual desde este panel.'
                : 'No hay ninguna copia de seguridad manual reciente.'}
            </p>
          </div>
        }
      />

      <p className="sr-only">Datos almacenados localmente.</p>
    </div>
  );
}
