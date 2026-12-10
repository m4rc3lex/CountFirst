import { useState } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  ShieldOff,
  Timer,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { Badge, Button, Card, Field, Input, cn } from '../../components/ui';
import { toast } from '../../store/useToast';
import { t } from '../../i18n';


function PasswordInput({
  value,
  onChange,
  placeholder,
  autoComplete = 'new-password',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoComplete?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className="pr-10"
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-400 hover:text-ink-700 dark:hover:text-ink-200"
        aria-label={visible ? t('security.ocultar-contrasena') : t('security.mostrar-contrasena')}
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export function SecuritySettings() {
  const encrypted = useAppStore((s) => s.encrypted);
  const enableEncryption = useAppStore((s) => s.enableEncryption);
  const disableEncryption = useAppStore((s) => s.disableEncryption);
  const changePassword = useAppStore((s) => s.changePassword);
  const lock = useAppStore((s) => s.lock);

  const [setupPw, setSetupPw] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [setupError, setSetupError] = useState<string | null>(null);
  const [setupBusy, setSetupBusy] = useState(false);

  const [newPw, setNewPw] = useState('');
  const [newConfirm, setNewConfirm] = useState('');
  const [changeError, setChangeError] = useState<string | null>(null);
  const [changeBusy, setChangeBusy] = useState(false);

  const [disablePw, setDisablePw] = useState('');
  const [disableError, setDisableError] = useState<string | null>(null);
  const [disableBusy, setDisableBusy] = useState(false);

  const validate = (password: string, confirm: string): string | null => {
    if (password.length < 8) return t('security.la-contrasena-debe-tener-al-menos-8-caracteres');
    if (password !== confirm) return t('security.las-contrasenas-no-coinciden');
    return null;
  };

  const activate = async (event: React.FormEvent) => {
    event.preventDefault();
    const validation = validate(setupPw, setupConfirm);
    if (validation) {
      setSetupError(validation);
      return;
    }
    setSetupBusy(true);
    setSetupError(null);
    try {
      await enableEncryption(setupPw);
      setSetupPw('');
      setSetupConfirm('');
    } catch {
      setSetupError(t('security.no-se-pudo-activar-el-cifrado-intentalo-de-nuevo'));
    } finally {
      setSetupBusy(false);
    }
  };

  const updatePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    const validation = validate(newPw, newConfirm);
    if (validation) {
      setChangeError(validation);
      return;
    }
    setChangeBusy(true);
    setChangeError(null);
    try {
      await changePassword(newPw);
      setNewPw('');
      setNewConfirm('');
    } catch {
      setChangeError(t('security.no-se-pudo-cambiar-la-contrasena'));
    } finally {
      setChangeBusy(false);
    }
  };

  const deactivate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!disablePw) {
      setDisableError(t('security.introduce-tu-contrasena-actual'));
      return;
    }
    setDisableBusy(true);
    setDisableError(null);
    try {
      const ok = await disableEncryption(disablePw);
      if (!ok) {
        setDisableError(t('security.contrasena-incorrecta'));
      } else {
        setDisablePw('');
      }
    } catch {
      setDisableError(t('security.no-se-pudo-desactivar-el-cifrado'));
    } finally {
      setDisableBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Card
        className={cn(
          'p-5',
          encrypted
            ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-500/20 dark:bg-emerald-500/[0.04]'
            : 'border-amber-200 bg-amber-50/40 dark:border-amber-500/20 dark:bg-amber-500/[0.04]',
        )}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span
              className={cn(
                'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
                encrypted
                  ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
              )}
            >
              {encrypted ? <ShieldCheck className="h-5 w-5" /> : <ShieldOff className="h-5 w-5" />}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-ink-900 dark:text-white">
                  {encrypted ? t('security.enabledTitle') : t('security.disabledTitle')}
                </h3>
                <Badge tone={encrypted ? 'success' : 'warning'}>
                  {encrypted ? t('security.protected') : t('security.sin-proteccion')}
                </Badge>
              </div>
              <p className="mt-1 max-w-xl text-xs text-ink-600 dark:text-ink-300">
                {encrypted
                  ? t('security.tus-datos-se-guardan-cifrados-con-aes-256-gcm-y')
                  : t('security.activa-el-cifrado-para-proteger-tus-datos-con-un')}
              </p>
            </div>
          </div>
          {encrypted && (
            <Button variant="outline" onClick={() => void lock()} icon={<Lock className="h-4 w-4" />}>
              {t('security.bloquear-ahora')}
            </Button>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-3 text-[11px] text-ink-500 dark:text-ink-400">
          <span className="inline-flex items-center gap-1">
            <KeyRound className="h-3 w-3" /> {t('security.aes-256-gcm')}
          </span>
          <span className="inline-flex items-center gap-1">
            <Timer className="h-3 w-3" /> {t('security.pbkdf2-sha256-310-000-iteraciones')}
          </span>
          <span className="inline-flex items-center gap-1">
            <Lock className="h-3 w-3" /> {t('security.clave-solo-en-memoria')}
          </span>
        </div>
      </Card>

      {!encrypted ? (
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-ink-900 dark:text-white">{t('security.activar-cifrado')}</h3>
          <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
            {t('security.elige-una-contrasena-que-puedas-recordar')} <strong>{t('security.no-se-puede-recuperar')}</strong>{t('security.si-la-olvidas-tendras-que-borrar-los-datos-cifra')}
          </p>
          <form onSubmit={activate} className="mt-4 max-w-md space-y-3">
            <Field label={t('lock.contrasena-maestra')}>
              <PasswordInput value={setupPw} onChange={setSetupPw} placeholder={t('security.minimo-8-caracteres')} />
            </Field>
            <Field label={t('security.repetir-contrasena')}>
              <PasswordInput value={setupConfirm} onChange={setSetupConfirm} placeholder={t('security.repite-la-contrasena')} />
            </Field>
            {setupError && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{setupError}</p>}
            <Button type="submit" loading={setupBusy} icon={<ShieldCheck className="h-4 w-4" />}>
              {t('security.activar-cifrado')}
            </Button>
          </form>
        </Card>
      ) : (
        <>
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-ink-900 dark:text-white">{t('security.cambiar-contrasena')}</h3>
            <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
              {t('security.los-datos-se-vuelven-a-cifrar-con-la-nueva-contr')}
            </p>
            <form onSubmit={updatePassword} className="mt-4 max-w-md space-y-3">
              <Field label={t('security.nueva-contrasena')}>
                <PasswordInput value={newPw} onChange={setNewPw} placeholder={t('security.minimo-8-caracteres')} />
              </Field>
              <Field label={t('security.repetir-contrasena')}>
                <PasswordInput value={newConfirm} onChange={setNewConfirm} placeholder={t('security.repite-la-contrasena')} />
              </Field>
              {changeError && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{changeError}</p>}
              <Button type="submit" loading={changeBusy} icon={<KeyRound className="h-4 w-4" />}>
                {t('security.cambiar-contrasena')}
              </Button>
            </form>
          </Card>

          <Card className="border-rose-200 p-5 dark:border-rose-500/20">
            <h3 className="text-sm font-semibold text-ink-900 dark:text-white">{t('security.desactivar-cifrado')}</h3>
            <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
              {t('security.los-datos-se-guardaran-sin-cifrar-en-este-navega')}
            </p>
            <form onSubmit={deactivate} className="mt-4 max-w-md space-y-3">
              <Field label={t('security.contrasena-actual')}>
                <PasswordInput
                  value={disablePw}
                  onChange={setDisablePw}
                  placeholder={t('security.contrasena-actual')}
                  autoComplete="current-password"
                />
              </Field>
              {disableError && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{disableError}</p>}
              <Button type="submit" variant="danger" loading={disableBusy} icon={<ShieldOff className="h-4 w-4" />}>
                {t('security.desactivar-cifrado')}
              </Button>
            </form>
          </Card>
        </>
      )}

      <Card className="p-5">
        <h3 className="text-sm font-semibold text-ink-900 dark:text-white">{t('security.como-funciona')}</h3>
        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-ink-500 dark:text-ink-400">
          <li>{t('security.la-contrasena-nunca-se-guarda-se-deriva-una-clav')}</li>
          <li>{t('security.al-bloquear-la-aplicacion-la-clave-se-borra-de-l')}</li>
          <li>{t('security.el-cifrado-protege-el-almacen-local-las-copias-d')}</li>
          <li>{t('security.exporta-una-copia-de-seguridad-antes-de-cambiar')}</li>
        </ul>
      </Card>
    </div>
  );
}
