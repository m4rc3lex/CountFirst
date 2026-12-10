import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ArrowRightLeft, CalendarDays } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { todayISO } from '../../lib/dates';
import { parseAmount, toAmountInput, formatMoney } from '../../lib/money';
import { accountBalance } from '../../lib/finance';
import { Button, Field, Input, Modal, Select, Textarea } from '../../components/ui';
import { toast } from '../../store/useToast';
import { t } from '../../i18n';


export function TransferForm({
  open,
  onClose,
  transferId,
  defaultFromAccountId,
  defaultToAccountId,
}: {
  open: boolean;
  onClose: () => void;
  transferId?: string | null;
  defaultFromAccountId?: string;
  defaultToAccountId?: string;
}) {
  const data = useAppStore((s) => s.data);
  const upsertTransfer = useAppStore((s) => s.upsertTransfer);
  const accounts = useMemo(
    () => (data?.accounts ?? []).filter((a) => !a.archived),
    [data?.accounts],
  );

  const existing = useMemo(() => {
    if (!transferId || !data) return null;
    return (
      data.transactions.find(
        (t) => t.transferId === transferId && t.transferDirection === 'out',
      ) ?? null
    );
  }, [transferId, data]);

  const [date, setDate] = useState(todayISO());
  const [fromAccountId, setFromAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [fromAmount, setFromAmount] = useState('');
  const [toAmount, setToAmount] = useState('');
  const [fee, setFee] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (existing) {
      setDate(existing.date);
      setFromAccountId(existing.accountId);
      setToAccountId(existing.transferPeerId ? peerAccountId(existing.transferPeerId) ?? '' : '');
      setFromAmount(toAmountInput(existing.amount - (existing.fee ?? 0)));
      setToAmount(toAmountInput(existing.transferAmount ?? existing.amount));
      setFee(existing.fee ? toAmountInput(existing.fee) : '');
      setNotes(existing.notes);
    } else {
      setDate(todayISO());
      setFromAccountId(defaultFromAccountId ?? accounts[0]?.id ?? '');
      setToAccountId(
        defaultToAccountId ??
          accounts.find((a) => a.id !== (defaultFromAccountId ?? accounts[0]?.id))?.id ??
          '',
      );
      setFromAmount('');
      setToAmount('');
      setFee('');
      setNotes('');
    }
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, transferId]);

  function peerAccountId(peerId: string): string | null {
    const peer = data?.transactions.find((t) => t.id === peerId);
    return peer?.accountId ?? null;
  }

  const fromAccount = accounts.find((a) => a.id === fromAccountId);
  const toAccount = accounts.find((a) => a.id === toAccountId);
  const sameCurrency = fromAccount?.currency === toAccount?.currency;
  const parsedFrom = parseAmount(fromAmount) ?? 0;
  const parsedFee = parseAmount(fee) ?? 0;
  const parsedTo = sameCurrency ? parsedFrom : parseAmount(toAmount) ?? 0;

  const updateFromAmount = (value: string) => {
    setFromAmount(value);
    if (sameCurrency) setToAmount(value);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!data) return;
    if (!fromAccount || !toAccount) {
      setError(t('transfer.selecciona-las-cuentas-de-origen-y-destino'));
      return;
    }
    if (fromAccount.id === toAccount.id) {
      setError(t('transfer.las-cuentas-de-origen-y-destino-deben-ser-distin'));
      return;
    }
    if (parsedFrom <= 0) {
      setError(t('goals.introduce-un-importe-mayor-que-cero'));
      return;
    }
    if (parsedFee < 0) {
      setError(t('transfer.la-comision-no-puede-ser-negativa'));
      return;
    }
    if (parsedTo <= 0) {
      setError(t('transfer.el-importe-recibido-debe-ser-mayor-que-cero'));
      return;
    }
    upsertTransfer({
      transferId: existing?.transferId,
      date,
      fromAccountId,
      toAccountId,
      fromAmount: parsedFrom,
      toAmount: parsedTo,
      fee: parsedFee,
      notes: notes.trim(),
    });
    toast.success(existing ? 'Transferencia actualizada' : 'Transferencia realizada');
    onClose();
  };

  const includesFee = parsedFee > 0 && fromAccount;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={existing ? t('transfer.editar-transferencia') : t('transfer.nueva-transferencia')}
      description={t('transfer.mueve-dinero-entre-tus-cuentas-sin-afectar-a-tus')}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="transfer-form" icon={<ArrowRightLeft className="h-4 w-4" />}>
            {existing ? t('categories.guardar-cambios') : 'Transferir'}
          </Button>
        </>
      }
    >
      <form id="transfer-form" onSubmit={submit} className="space-y-5">
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
          <Field label={t('rates.desde')}>
            <Select value={fromAccountId} onChange={(e) => setFromAccountId(e.target.value)}>
              <option value="">{t('transfer.cuenta-origen')}</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.currency})
                </option>
              ))}
            </Select>
          </Field>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-500 dark:bg-brand-500/10 dark:text-brand-300">
            <ArrowRight className="h-4 w-4" />
          </div>
          <Field label={t('rates.hacia')}>
            <Select value={toAccountId} onChange={(e) => setToAccountId(e.target.value)}>
              <option value="">{t('recurringPage.cuenta-destino')}</option>
              {accounts
                .filter((a) => a.id !== fromAccountId)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.currency})
                  </option>
                ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`${t('transfer.sentAmount')}${fromAccount ? ` (${fromAccount.currency})` : ''}`} required>
            <Input
              inputMode="decimal"
              value={fromAmount}
              onChange={(e) => updateFromAmount(e.target.value)}
              placeholder="0,00"
              autoFocus
            />
          </Field>
          <Field
            label={`${t('transfer.receivedAmount')}${toAccount ? ` (${toAccount.currency})` : ''}`}
            hint={sameCurrency ? t('transfer.misma-moneda-se-calcula-automaticamente') : t('transfer.indica-la-conversion-aplicada')}
          >
            <Input
              inputMode="decimal"
              value={sameCurrency ? fromAmount : toAmount}
              onChange={(e) => setToAmount(e.target.value)}
              disabled={sameCurrency}
              placeholder="0,00"
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('common.date')} required>
            <div className="relative">
              <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="pl-9"
              />
            </div>
          </Field>
          <Field label={`${t('transfer.fee')}${fromAccount ? ` (${fromAccount.currency})` : ''}`} hint={t('transfer.opcional-se-descuenta-del-origen')}>
            <Input
              inputMode="decimal"
              value={fee}
              onChange={(e) => setFee(e.target.value)}
              placeholder="0,00"
            />
          </Field>
        </div>

        <Field label={t('common.notes')}>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('transfer.motivo-de-la-transferencia')}
            rows={2}
          />
        </Field>

        {fromAccount && toAccount && fromAccount.id !== toAccount.id && (
          <div className="rounded-xl bg-ink-50 p-3.5 text-xs text-ink-600 dark:bg-white/[0.03] dark:text-ink-300">
            <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
              <span className="font-semibold">{fromAccount.name}:</span>
              <span>
                {formatMoney(
                  accountBalance(fromAccount, data?.transactions ?? []) -
                    parsedFrom -
                    (includesFee ? parsedFee : 0),
                  fromAccount.currency,
                )}
              </span>
              <span className="text-ink-400">→</span>
              <span className="font-semibold">{toAccount.name}:</span>
              <span>
                {formatMoney(
                  accountBalance(toAccount, data?.transactions ?? []) + parsedTo,
                  toAccount.currency,
                )}
              </span>
            </p>
            <p className="mt-1 text-[11px] text-ink-400">
              {t('transfer.saldos-estimados-despues-de-la-transferencia')}
              {includesFee ? t('transfer.incluye-la-comision') : ''}.
            </p>
          </div>
        )}

        {error && (
          <p className="rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </p>
        )}

        {accounts.length < 2 && (
          <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
            {t('transfer.necesitas-al-menos-dos-cuentas-para-hacer-una-tr')}
          </p>
        )}
      </form>
    </Modal>
  );
}
