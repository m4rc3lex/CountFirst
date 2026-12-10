import { useState } from 'react';
import { KeyRound, ShieldAlert, Trash2, Loader2 } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { Button, Input, Modal } from './ui';
import { t } from '../i18n';


export function LockScreen() {
  const unlock = useAppStore((s) => s.unlock);
  const error = useAppStore((s) => s.error);
  const recoveryMode = useAppStore((s) => s.recoveryMode);
  const wipeAndReset = useAppStore((s) => s.wipeAndReset);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [showWipe, setShowWipe] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    const ok = await unlock(password);
    setBusy(false);
    if (!ok) setPassword('');
  };

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#070a14] px-4 py-10">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-32 top-0 h-96 w-96 rounded-full bg-brand-600/25 blur-[120px]" />
        <div className="absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-emerald-500/15 blur-[120px]" />
      </div>

      <div className="relative w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <img src="./favicon.svg" alt="CountFirst" className="h-16 w-16 rounded-2xl shadow-2xl shadow-brand-900/40" />
          <h1 className="mt-5 text-2xl font-bold text-white">
            Count<span className="text-brand-300">First</span>
          </h1>
          <p className="mt-1 max-w-xs text-center text-sm text-ink-400">
            {recoveryMode
              ? t('lock.hemos-encontrado-una-copia-de-seguridad-cifrada')
              : t('lock.tus-finanzas-cifradas-y-solo-tuyas')}
          </p>
        </div>

        <form
          onSubmit={submit}
          className="rounded-2xl border border-white/[0.08] bg-white/[0.04] p-6 shadow-2xl backdrop-blur-xl"
        >
          <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500/15 text-brand-300">
              <KeyRound className="h-4 w-4" />
            </span>
            {t('lock.introduce-tu-contrasena')}
          </div>
          <Input
            autoFocus
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t('lock.contrasena-maestra')}
            autoComplete="current-password"
            className="border-white/10 bg-white/[0.05] text-white placeholder:text-ink-500 focus:border-brand-400"
          />
          {error && (
            <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-rose-400">
              <ShieldAlert className="h-3.5 w-3.5" /> {error}
            </p>
          )}
          <Button type="submit" className="mt-4 w-full" size="lg" loading={busy} disabled={!password}>
            {t('lock.desbloquear')}
          </Button>
        </form>

        <button
          type="button"
          onClick={() => setShowWipe(true)}
          className="mx-auto mt-6 block text-xs text-ink-500 underline-offset-4 hover:text-ink-300 hover:underline"
        >
          {t('lock.he-olvidado-la-contrasena')}
        </button>
        <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-[11px] text-ink-600">
          <Loader2 className="h-3 w-3 opacity-0" />
          {t('lock.sin-la-contrasena-no-es-posible-recuperar-los-da')}
        </p>
      </div>

      <Modal
        open={showWipe}
        onClose={() => setShowWipe(false)}
        title={t('lock.restablecer-la-aplicacion')}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowWipe(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              disabled={confirmText !== t('lock.borrar')}
              onClick={async () => {
                await wipeAndReset();
                setShowWipe(false);
              }}
              icon={<Trash2 className="h-4 w-4" />}
            >
              {t('lock.borrar-todo')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-600 dark:text-ink-300">
          {t('lock.si-no-recuerdas-la-contrasena-la-unica-salida-es')} <strong>{t('lock.esta-accion-es-irreversible')}</strong>
        </p>
        <div className="mt-4">
          <label className="label" htmlFor="wipe-confirm">
            {t('lock.escribe')} <span className="font-mono text-rose-500">{t('lock.borrar')}</span> {t('lock.para-confirmar')}
          </label>
          <Input
            id="wipe-confirm"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder={t('lock.borrar')}
          />
        </div>
      </Modal>
    </div>
  );
}
