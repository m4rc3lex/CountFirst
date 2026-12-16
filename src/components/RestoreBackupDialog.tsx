import { useEffect, useRef, useState } from 'react';
import { FileJson, KeyRound, ShieldAlert, Upload, Smartphone } from 'lucide-react';
import type { AppData } from '../types';
import { useAppStore } from '../store/useAppStore';
import { decryptBackupJson, inspectBackupJson } from '../lib/backup';
import { Button, Input, Modal } from './ui';
import { toast } from '../store/useToast';
import { t } from '../i18n';
import { getAndroidBridge, isRunningInAndroidApp } from '../lib/appLinks';


type Step = 'choose' | 'password' | 'confirm';

export function RestoreBackupDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const restoreBackup = useAppStore((s) => s.restoreBackup);
  const [step, setStep] = useState<Step>('choose');
  const [fileName, setFileName] = useState('');
  const [text, setText] = useState('');
  const [data, setData] = useState<AppData | null>(null);
  const [encryption, setEncryption] = useState<{ key: CryptoKey; salt: string } | null>(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setStep('choose');
    setFileName('');
    setText('');
    setData(null);
    setEncryption(null);
    setPassword('');
    setBusy(false);
    setError(null);
  }, [open]);

  const loadText = (content: string, name: string) => {
    setError(null);
    setBusy(true);
    try {
      const payload = inspectBackupJson(content);
      setFileName(name);
      setText(content);
      if (payload.kind === 'plain') {
        setData(payload.data);
        setEncryption(null);
        setStep('confirm');
      } else {
        setStep('password');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('restore.no-se-pudo-leer-la-copia'));
    } finally {
      setBusy(false);
    }
  };

  const handleFile = async (file: File) => {
    setError(null);
    setBusy(true);
    try {
      const content = await file.text();
      loadText(content, file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('restore.no-se-pudo-leer-la-copia'));
      setBusy(false);
    }
  };

  const handleAndroidPick = () => {
    setError(null);
    (window as Window & { __cfAndroidBackupText?: (txt: string) => void }).__cfAndroidBackupText = (txt: string) => {
      (window as Window & { __cfAndroidBackupText?: unknown }).__cfAndroidBackupText = undefined;
      loadText(txt, t('data.copia-backup-json'));
    };
    getAndroidBridge()?.pickBackupFile();
  };

  const decrypt = async () => {
    if (!text || !password) return;
    setError(null);
    setBusy(true);
    try {
      const result = await decryptBackupJson(text, password);
      setData(result.data);
      setEncryption(result.encryption);
      setPassword('');
      setStep('confirm');
    } catch (err) {
      setPassword('');
      setError(err instanceof Error ? err.message : t('restore.no-se-pudo-descifrar-la-copia'));
    } finally {
      setBusy(false);
    }
  };

  const confirm = () => {
    if (!data) return;
    restoreBackup(data, encryption);
    toast.success(t('store.backupRestored'), t('restore.todos-los-datos-se-han-reemplazado'));
    onClose();
  };

  const footer = (
    <>
      <Button variant="ghost" onClick={onClose} disabled={busy}>
        {t('common.cancel')}
      </Button>
      {step === 'choose' && (
        <Button onClick={() => fileRef.current?.click()} loading={busy} icon={<Upload className="h-4 w-4" />}>
          {t('restore.elegir-archivo')}
        </Button>
      )}
      {step === 'password' && (
        <Button onClick={() => void decrypt()} loading={busy} disabled={!password}>
          {t('restore.descifrar')}
        </Button>
      )}
      {step === 'confirm' && (
        <Button onClick={confirm} disabled={!data}>
          {t('restore.reemplazar-datos')}
        </Button>
      )}
    </>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('restore.restaurar-copia-de-seguridad')}
      size="sm"
      footer={footer}
    >
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void handleFile(file);
          event.target.value = '';
        }}
      />

      {step === 'choose' && (
        <div>
          <p className="text-sm text-ink-600 dark:text-ink-300">
            {t('restore.selecciona-un-archivo')} <strong>{t('restore.json')}</strong> {t('restore.exportado-desde-countfirst-la-restauracion-reemp')}
          </p>
          <button
            type="button"
            onClick={() => (isRunningInAndroidApp() ? handleAndroidPick() : fileRef.current?.click())}
            disabled={busy}
            className="mt-4 flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-ink-300 p-6 text-ink-500 transition hover:border-brand-400 hover:text-brand-600 disabled:opacity-60 dark:border-white/15 dark:text-ink-400 dark:hover:border-brand-400 dark:hover:text-brand-300"
          >
            <FileJson className="h-8 w-8" />
            <span className="text-xs font-semibold">
              {busy ? t('import.leyendo-archivo') : t('restore.chooseJson')}
            </span>
          </button>
          <p className="mt-3 text-[11px] text-ink-500 dark:text-ink-400">
            {t('restore.tambien-puedes-restaurar-la-copia-automatica-que')}
          </p>
        </div>
      )}

      {step === 'password' && (
        <div>
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
              <KeyRound className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-medium text-ink-900 dark:text-white">
                {t('restore.copia-cifrada')}
              </p>
              <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
                {t('restore.introduce-la-contrasena-maestra-con-la-que-se-cr')}
              </p>
            </div>
          </div>
          <p className="mt-3 truncate text-xs font-medium text-ink-600 dark:text-ink-300">
            {fileName}
          </p>
          <Input
            autoFocus
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void decrypt();
            }}
            placeholder={t('lock.contrasena-maestra')}
            autoComplete="current-password"
            className="mt-3"
          />
        </div>
      )}

      {step === 'confirm' && data && (
        <div>
          <p className="text-sm text-ink-600 dark:text-ink-300">
            {t('restore.vas-a-restaurar')} <strong>{fileName}</strong>{t('restore.los-datos-actuales-se-reemplazaran-por')}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[
              { label: t('common.accounts'), value: data.accounts.length },
              { label: t('nav.transactions'), value: data.transactions.length },
              { label: t('common.categories'), value: data.categories.length },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl bg-ink-50 p-3 text-center dark:bg-white/[0.03]"
              >
                <p className="text-lg font-bold text-ink-900 dark:text-white">{item.value}</p>
                <p className="text-[10px] uppercase tracking-wide text-ink-400">{item.label}</p>
              </div>
            ))}
          </div>
          {encryption && (
            <p className="mt-3 rounded-xl bg-brand-50 p-3 text-xs text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
              {t('restore.la-copia-esta-cifrada-se-restaurara-manteniendo')}
            </p>
          )}
          <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
            {t('restore.esta-accion-no-se-puede-deshacer-exporta-primero')}
          </p>
        </div>
      )}

      {error && (
        <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
        </p>
      )}
    </Modal>
  );
}
