import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, FileSpreadsheet, Upload, X } from 'lucide-react';
import { useAppStore, makeTransaction } from '../../store/useAppStore';
import {
  downloadFile,
  guessColumns,
  looksLikeHeader,
  parseCsv,
  previewCsvImport,
  sampleCsvTemplate,
  txSignature,
} from '../../lib/csv';
import { buildCategoryOptions } from '../../lib/categoryTree';
import { Button, Field, Input, Modal, Select, Toggle, cn } from '../../components/ui';
import { toast } from '../../store/useToast';

type Step = 1 | 2 | 3;

export function ImportWizard({
  open,
  onClose,
  defaultAccountId,
}: {
  open: boolean;
  onClose: () => void;
  defaultAccountId?: string;
}) {
  const data = useAppStore((s) => s.data)!;
  const mutate = useAppStore((s) => s.mutate);
  const accounts = data.accounts.filter((a) => !a.archived);

  const [step, setStep] = useState<Step>(1);
  const [rows, setRows] = useState<string[][]>([]);
  const [fileName, setFileName] = useState('');
  const [hasHeader, setHasHeader] = useState(true);
  const [dateCol, setDateCol] = useState(0);
  const [amountCol, setAmountCol] = useState(1);
  const [debitCol, setDebitCol] = useState(-1);
  const [creditCol, setCreditCol] = useState(-1);
  const [descriptionCol, setDescriptionCol] = useState(2);
  const [payeeCol, setPayeeCol] = useState(-1);
  const [invertSign, setInvertSign] = useState(false);
  const [defaultKind, setDefaultKind] = useState<'auto' | 'expense' | 'income'>('auto');
  const [accountId, setAccountId] = useState(defaultAccountId ?? accounts[0]?.id ?? '');
  const [expenseCategoryId, setExpenseCategoryId] = useState('');
  const [incomeCategoryId, setIncomeCategoryId] = useState('');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setRows([]);
    setFileName('');
    setError(null);
    setAccountId(defaultAccountId ?? accounts[0]?.id ?? '');
    setSkipDuplicates(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const columns = useMemo(() => {
    const width = Math.max(...rows.map((r) => r.length), 1);
    const header = hasHeader ? rows[0] ?? [] : [];
    return Array.from({ length: width }, (_, index) => {
      const label = header[index]?.trim();
      return {
        value: index,
        label: label ? `${index + 1}. ${label}` : `Columna ${index + 1}`,
      };
    });
  }, [rows, hasHeader]);

  const account = accounts.find((a) => a.id === accountId);
  const base = data.settings.baseCurrency;

  const handleFile = async (file: File) => {
    setLoading(true);
    setError(null);
    try {
      const text = await file.text();
      const parsed = parseCsv(text);
      if (parsed.length === 0) {
        setError('El archivo está vacío o no se pudo leer.');
        return;
      }
      setRows(parsed);
      setFileName(file.name);
      const header = looksLikeHeader(parsed[0]);
      setHasHeader(header);
      const guess = guessColumns(parsed[0]);
      setDateCol(guess.dateCol >= 0 ? guess.dateCol : 0);
      setAmountCol(guess.amountCol >= 0 ? guess.amountCol : 1);
      setDebitCol(guess.debitCol);
      setCreditCol(guess.creditCol);
      setDescriptionCol(guess.descriptionCol >= 0 ? guess.descriptionCol : 2);
      setPayeeCol(guess.payeeCol);
      setStep(2);
    } catch {
      setError('No se pudo leer el archivo.');
    } finally {
      setLoading(false);
    }
  };

  const preview = useMemo(() => {
    if (rows.length === 0 || !account) return [];
    const result = previewCsvImport(
      rows,
      {
        hasHeader,
        dateCol,
        amountCol,
        debitCol,
        creditCol,
        descriptionCol,
        payeeCol,
        invertSign,
        defaultKind,
      },
      account.currency,
    );
    const existing = new Set(
      data.transactions
        .filter((t) => t.accountId === accountId)
        .map((t) => txSignature(t.date, t.amount, t.payee, t.notes)),
    );
    const seen = new Set<string>();
    return result.map((row) => {
      const signature = txSignature(row.date, row.amount, row.payee, row.notes);
      const duplicate = !row.error && (existing.has(signature) || seen.has(signature));
      if (!row.error) seen.add(signature);
      return { ...row, duplicate };
    });
  }, [
    rows,
    account,
    hasHeader,
    dateCol,
    amountCol,
    debitCol,
    creditCol,
    descriptionCol,
    payeeCol,
    invertSign,
    defaultKind,
    data.transactions,
    accountId,
  ]);

  const counts = useMemo(() => {
    const valid = preview.filter((p) => !p.error);
    const duplicates = valid.filter((p) => p.duplicate).length;
    const errors = preview.length - valid.length;
    const importable = valid.filter((p) => !p.duplicate || !skipDuplicates).length;
    return { total: preview.length, valid: valid.length, duplicates, errors, importable };
  }, [preview, skipDuplicates]);

  const canContinue =
    rows.length > 0 && dateCol >= 0 && (amountCol >= 0 || debitCol >= 0 || creditCol >= 0);

  const doImport = () => {
    if (!account) {
      setError('Selecciona una cuenta.');
      return;
    }
    const toImport = preview.filter((p) => !p.error && (!p.duplicate || !skipDuplicates));
    if (toImport.length === 0) {
      setError('No hay movimientos válidos para importar.');
      return;
    }
    mutate((draft) => {
      for (const row of toImport) {
        draft.transactions.push(
          makeTransaction({
            date: row.date,
            accountId: account.id,
            kind: row.kind,
            amount: row.amount,
            categoryId:
              row.kind === 'expense'
                ? expenseCategoryId || null
                : incomeCategoryId || null,
            payee: row.payee,
            notes: row.notes,
          }),
        );
      }
    });
    toast.success(
      'Importación completada',
      `${toImport.length} movimiento${toImport.length === 1 ? '' : 's'} importado${toImport.length === 1 ? '' : 's'} en ${account.name}.`,
    );
    onClose();
  };

  const expenseOptions = buildCategoryOptions(data.categories, 'expense');
  const incomeOptions = buildCategoryOptions(data.categories, 'income');

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Importar desde CSV"
      description="Trae movimientos desde tu banco o desde una hoja de cálculo."
      size="xl"
      footer={
        <>
          {step > 1 && (
            <Button
              variant="ghost"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              icon={<X className="h-4 w-4" />}
            >
              Atrás
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          {step === 1 && (
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-500">
              <Upload className="h-4 w-4" />
              Elegir archivo
              <input
                type="file"
                accept=".csv,.txt,text/csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFile(file);
                }}
              />
            </label>
          )}
          {step === 2 && (
            <Button onClick={() => setStep(3)} disabled={!canContinue}>
              Ver vista previa
            </Button>
          )}
          {step === 3 && (
            <Button
              onClick={doImport}
              disabled={counts.importable === 0}
              icon={<Check className="h-4 w-4" />}
            >
              Importar {counts.importable} movimientos
            </Button>
          )}
        </>
      }
    >
      <div className="mb-5 flex items-center gap-2">
        {[1, 2, 3].map((index) => (
          <div key={index} className="flex flex-1 items-center gap-2">
            <div
              className={cn(
                'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
                step >= index
                  ? 'bg-brand-600 text-white'
                  : 'bg-ink-100 text-ink-400 dark:bg-white/[0.06]',
              )}
            >
              {step > index ? <Check className="h-3.5 w-3.5" /> : index}
            </div>
            <span
              className={cn(
                'text-xs font-medium',
                step >= index ? 'text-ink-800 dark:text-ink-100' : 'text-ink-400',
              )}
            >
              {index === 1 ? 'Archivo' : index === 2 ? 'Columnas' : 'Vista previa'}
            </span>
            {index < 3 && <div className="h-px flex-1 bg-ink-200 dark:bg-white/10" />}
          </div>
        ))}
      </div>

      {step === 1 && (
        <div>
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-ink-200 px-6 py-12 text-center transition hover:border-brand-300 hover:bg-brand-50/30 dark:border-white/10 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/[0.03]">
            <FileSpreadsheet className="h-10 w-10 text-ink-300 dark:text-ink-600" />
            <p className="mt-3 text-sm font-semibold text-ink-800 dark:text-ink-100">
              Arrastra o selecciona un archivo CSV
            </p>
            <p className="mt-1 max-w-md text-xs text-ink-500 dark:text-ink-400">
              Se admiten separadores coma, punto y coma o tabulador, importes con coma decimal y
              distintas fechas. Detectaremos las columnas automáticamente.
            </p>
            <input
              type="file"
              accept=".csv,.txt,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
              }}
            />
          </label>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-ink-500 dark:text-ink-400">
              ¿No tienes un CSV a mano? Descarga una plantilla de ejemplo.
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                downloadFile('countfirst-plantilla.csv', sampleCsvTemplate(), 'text/csv;charset=utf-8')
              }
            >
              Descargar plantilla
            </Button>
          </div>
          {loading && <p className="mt-3 text-xs text-ink-500">Leyendo archivo…</p>}
          {error && (
            <p className="mt-3 flex items-center gap-2 rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertTriangle className="h-4 w-4" /> {error}
            </p>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-ink-50 px-3 py-2 text-xs dark:bg-white/[0.03]">
            <span className="font-medium text-ink-700 dark:text-ink-200">
              {fileName} · {Math.max(0, rows.length - (hasHeader ? 1 : 0))} filas
            </span>
            <Toggle checked={hasHeader} onChange={setHasHeader} label="La primera fila es cabecera" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Cuenta de destino" required>
              <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.currency})
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Significado del importe" hint="Auto: negativo = gasto, positivo = ingreso.">
              <Select value={defaultKind} onChange={(e) => setDefaultKind(e.target.value as typeof defaultKind)}>
                <option value="auto">Automático por signo</option>
                <option value="expense">Todo son gastos</option>
                <option value="income">Todo son ingresos</option>
              </Select>
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Columna de fecha" required>
              <Select value={String(dateCol)} onChange={(e) => setDateCol(Number(e.target.value))}>
                <option value="-1">—</option>
                {columns.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Columna de importe" hint="Con signo (+/-) o formato decimal.">
              <Select value={String(amountCol)} onChange={(e) => setAmountCol(Number(e.target.value))}>
                <option value="-1">—</option>
                {columns.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Columna de cargos (salidas)" hint="Opcional, si el banco separa cargos y abonos.">
              <Select value={String(debitCol)} onChange={(e) => setDebitCol(Number(e.target.value))}>
                <option value="-1">—</option>
                {columns.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Columna de abonos (entradas)">
              <Select value={String(creditCol)} onChange={(e) => setCreditCol(Number(e.target.value))}>
                <option value="-1">—</option>
                {columns.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Columna de concepto">
              <Select value={String(descriptionCol)} onChange={(e) => setDescriptionCol(Number(e.target.value))}>
                <option value="-1">—</option>
                {columns.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Columna de comercio / beneficiario">
              <Select value={String(payeeCol)} onChange={(e) => setPayeeCol(Number(e.target.value))}>
                <option value="-1">—</option>
                {columns.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <Toggle checked={invertSign} onChange={setInvertSign} label="Invertir el signo de los importes" />
            <span className="text-[11px] text-ink-500">
              {preview.length} filas detectadas · {counts.valid} válidas · {counts.errors} con errores
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Categoría para gastos" hint="Opcional; puedes asignarla después.">
              <Select value={expenseCategoryId} onChange={(e) => setExpenseCategoryId(e.target.value)}>
                <option value="">Sin categoría</option>
                {expenseOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {'· '.repeat(c.depth)}
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Categoría para ingresos">
              <Select value={incomeCategoryId} onChange={(e) => setIncomeCategoryId(e.target.value)}>
                <option value="">Sin categoría</option>
                {incomeOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {'· '.repeat(c.depth)}
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </p>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: 'Filas', value: counts.total, tone: 'neutral' },
              { label: 'Válidas', value: counts.valid, tone: 'success' },
              { label: 'Duplicadas', value: counts.duplicates, tone: 'warning' },
              { label: 'Con errores', value: counts.errors, tone: 'danger' },
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl border border-ink-100 p-3 dark:border-white/[0.06]">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-400">{stat.label}</p>
                <p
                  className={cn(
                    'mt-0.5 text-lg font-bold',
                    stat.tone === 'success'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : stat.tone === 'warning'
                        ? 'text-amber-600 dark:text-amber-400'
                        : stat.tone === 'danger'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-ink-900 dark:text-white',
                  )}
                >
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ink-50 px-3 py-2.5 dark:bg-white/[0.03]">
            <Toggle
              checked={skipDuplicates}
              onChange={setSkipDuplicates}
              label="Omitir movimientos duplicados ya existentes"
            />
            <span className="text-xs font-semibold text-ink-600 dark:text-ink-300">
              Se importarán {counts.importable}
            </span>
          </div>

          <div className="max-h-[320px] overflow-auto rounded-xl border border-ink-100 dark:border-white/[0.06]">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-ink-50 text-left dark:bg-[#151b2c]">
                <tr className="text-[10px] uppercase tracking-wide text-ink-400">
                  <th className="px-3 py-2 font-semibold">Fecha</th>
                  <th className="px-3 py-2 font-semibold">Tipo</th>
                  <th className="px-3 py-2 font-semibold">Importe</th>
                  <th className="px-3 py-2 font-semibold">Concepto</th>
                  <th className="px-3 py-2 text-right font-semibold">Estado</th>
                </tr>
              </thead>
              <tbody>
                {preview.slice(0, 100).map((row, index) => (
                  <tr key={index} className="border-t border-ink-100 dark:border-white/[0.04]">
                    <td className="whitespace-nowrap px-3 py-1.5 text-ink-700 dark:text-ink-200">{row.date || '—'}</td>
                    <td className="px-3 py-1.5">
                      <span className={cn('font-medium', row.kind === 'income' ? 'text-emerald-600' : 'text-rose-500')}>
                        {row.kind === 'income' ? 'Ingreso' : 'Gasto'}
                      </span>
                    </td>
                    <td className="px-3 py-1.5 font-semibold text-ink-800 dark:text-ink-100">
                      {row.kind === 'income' ? '+' : '−'}
                      {row.amount.toFixed(2)} {account?.currency}
                    </td>
                    <td className="max-w-[240px] truncate px-3 py-1.5 text-ink-500 dark:text-ink-400">
                      {row.payee || row.notes || '—'}
                    </td>
                    <td className="px-3 py-1.5 text-right">
                      {row.error ? (
                        <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
                          {row.error}
                        </span>
                      ) : row.duplicate ? (
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-600 dark:bg-amber-500/10 dark:text-amber-300">
                          Duplicado
                        </span>
                      ) : (
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300">
                          Listo
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {preview.length > 100 && (
            <p className="text-center text-[11px] text-ink-400">
              Mostrando las primeras 100 filas de {preview.length}.
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}
