import { useEffect, useRef, useState } from 'react';
import {
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  HardDrive,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AppData } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { downloadBackup, parseBackupJson } from '../../lib/backup';
import { downloadFile, transactionsToCsv } from '../../lib/csv';
import { formatDate } from '../../lib/dates';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Modal,
  cn,
} from '../../components/ui';
import { toast } from '../../store/useToast';
import { ImportWizard } from '../import/ImportWizard';

function formatBytes(bytes: number): string {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DataSettings() {
  const data = useAppStore((s) => s.data)!;
  const updateSettings = useAppStore((s) => s.updateSettings);
  const replaceData = useAppStore((s) => s.replaceData);
  const resetData = useAppStore((s) => s.resetData);
  const [importWizardOpen, setImportWizardOpen] = useState(false);
  const [pendingImport, setPendingImport] = useState<{ data: AppData; name: string } | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then((estimate) =>
          setStorage({ usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 }),
        )
        .catch(() => undefined);
    }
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

  const handleImportFile = async (file: File) => {
    setError(null);
    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      setPendingImport({ data: parsed, name: file.name });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo leer la copia.';
      setError(message);
      toast.error('Copia no válida', message);
    }
  };

  const pendingCounts = pendingImport
    ? {
        accounts: pendingImport.data.accounts.length,
        transactions: pendingImport.data.transactions.length,
        categories: pendingImport.data.categories.length,
      }
    : null;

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

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
              <FileJson className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-ink-900 dark:text-white">Copia de seguridad</h3>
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
              onClick={() => fileRef.current?.click()}
              icon={<Upload className="h-4 w-4" />}
            >
              Restaurar copia
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImportFile(file);
                e.target.value = '';
              }}
            />
          </div>
          <p className="mt-3 text-[11px] text-ink-500 dark:text-ink-400">
            La restauración reemplaza todos los datos actuales.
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

      {error && (
        <p className="rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </p>
      )}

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

      <Modal
        open={Boolean(pendingImport)}
        onClose={() => setPendingImport(null)}
        title="Restaurar copia de seguridad"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPendingImport(null)}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                if (!pendingImport) return;
                replaceData(pendingImport.data);
                setPendingImport(null);
                toast.success('Copia restaurada', 'Todos los datos se han reemplazado.');
              }}
            >
              Reemplazar datos
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-600 dark:text-ink-300">
          Vas a restaurar <strong>{pendingImport?.name}</strong>. Los datos actuales se
          reemplazarán por:
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[
            { label: 'Cuentas', value: pendingCounts?.accounts ?? 0 },
            { label: 'Movimientos', value: pendingCounts?.transactions ?? 0 },
            { label: 'Categorías', value: pendingCounts?.categories ?? 0 },
          ].map((item) => (
            <div key={item.label} className="rounded-xl bg-ink-50 p-3 text-center dark:bg-white/[0.03]">
              <p className="text-lg font-bold text-ink-900 dark:text-white">{item.value}</p>
              <p className="text-[10px] uppercase tracking-wide text-ink-400">{item.label}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
          Esta acción no se puede deshacer. Exporta primero una copia de los datos actuales si la
          necesitas.
        </p>
      </Modal>

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => {
          resetData();
          setResetOpen(false);
          toast.success('Aplicación restablecida', 'Puedes empezar de cero.');
        }}
        title="Restablecer todos los datos"
        confirmLabel="Sí, borrar todo"
        message={
          <div>
            <p>
              Se eliminarán <strong>todas tus cuentas y movimientos</strong>, además de
              presupuestos, metas y deudas.
            </p>
            <p className="mt-2 text-xs text-ink-500">
              Las categorías y los ajustes se conservan. {data.settings.lastBackupAt ? '' : 'No hay ninguna copia de seguridad reciente.'}
            </p>
          </div>
        }
      />

      <p className={cn('sr-only')}>Datos almacenados localmente.</p>
    </div>
  );
}
