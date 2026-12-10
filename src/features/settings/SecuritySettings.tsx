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
        aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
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
    if (password.length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
    if (password !== confirm) return 'Las contraseñas no coinciden.';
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
      setSetupError('No se pudo activar el cifrado. Inténtalo de nuevo.');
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
      setChangeError('No se pudo cambiar la contraseña.');
    } finally {
      setChangeBusy(false);
    }
  };

  const deactivate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!disablePw) {
      setDisableError('Introduce tu contraseña actual.');
      return;
    }
    setDisableBusy(true);
    setDisableError(null);
    try {
      const ok = await disableEncryption(disablePw);
      if (!ok) {
        setDisableError('Contraseña incorrecta.');
      } else {
        setDisablePw('');
      }
    } catch {
      setDisableError('No se pudo desactivar el cifrado.');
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
                  {encrypted ? 'Cifrado activado' : 'Cifrado desactivado'}
                </h3>
                <Badge tone={encrypted ? 'success' : 'warning'}>
                  {encrypted ? 'Protegido' : 'Sin protección'}
                </Badge>
              </div>
              <p className="mt-1 max-w-xl text-xs text-ink-600 dark:text-ink-300">
                {encrypted
                  ? 'Tus datos se guardan cifrados con AES-256-GCM y una clave derivada de tu contraseña mediante PBKDF2. Sin la contraseña no se pueden leer.'
                  : 'Activa el cifrado para proteger tus datos con una contraseña maestra. Se guardarán cifrados en este navegador.'}
              </p>
            </div>
          </div>
          {encrypted && (
            <Button variant="outline" onClick={() => void lock()} icon={<Lock className="h-4 w-4" />}>
              Bloquear ahora
            </Button>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-3 text-[11px] text-ink-500 dark:text-ink-400">
          <span className="inline-flex items-center gap-1">
            <KeyRound className="h-3 w-3" /> AES-256-GCM
          </span>
          <span className="inline-flex items-center gap-1">
            <Timer className="h-3 w-3" /> PBKDF2-SHA256 · 310.000 iteraciones
          </span>
          <span className="inline-flex items-center gap-1">
            <Lock className="h-3 w-3" /> Clave solo en memoria
          </span>
        </div>
      </Card>

      {!encrypted ? (
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-ink-900 dark:text-white">Activar cifrado</h3>
          <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
            Elige una contraseña que puedas recordar. <strong>No se puede recuperar</strong>: si la
            olvidas, tendrás que borrar los datos cifrados.
          </p>
          <form onSubmit={activate} className="mt-4 max-w-md space-y-3">
            <Field label="Contraseña maestra">
              <PasswordInput value={setupPw} onChange={setSetupPw} placeholder="Mínimo 8 caracteres" />
            </Field>
            <Field label="Repetir contraseña">
              <PasswordInput value={setupConfirm} onChange={setSetupConfirm} placeholder="Repite la contraseña" />
            </Field>
            {setupError && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{setupError}</p>}
            <Button type="submit" loading={setupBusy} icon={<ShieldCheck className="h-4 w-4" />}>
              Activar cifrado
            </Button>
          </form>
        </Card>
      ) : (
        <>
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-ink-900 dark:text-white">Cambiar contraseña</h3>
            <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
              Los datos se vuelven a cifrar con la nueva contraseña.
            </p>
            <form onSubmit={updatePassword} className="mt-4 max-w-md space-y-3">
              <Field label="Nueva contraseña">
                <PasswordInput value={newPw} onChange={setNewPw} placeholder="Mínimo 8 caracteres" />
              </Field>
              <Field label="Repetir contraseña">
                <PasswordInput value={newConfirm} onChange={setNewConfirm} placeholder="Repite la contraseña" />
              </Field>
              {changeError && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{changeError}</p>}
              <Button type="submit" loading={changeBusy} icon={<KeyRound className="h-4 w-4" />}>
                Cambiar contraseña
              </Button>
            </form>
          </Card>

          <Card className="border-rose-200 p-5 dark:border-rose-500/20">
            <h3 className="text-sm font-semibold text-ink-900 dark:text-white">Desactivar cifrado</h3>
            <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
              Los datos se guardarán sin cifrar en este navegador. Confirma tu contraseña actual.
            </p>
            <form onSubmit={deactivate} className="mt-4 max-w-md space-y-3">
              <Field label="Contraseña actual">
                <PasswordInput
                  value={disablePw}
                  onChange={setDisablePw}
                  placeholder="Contraseña actual"
                  autoComplete="current-password"
                />
              </Field>
              {disableError && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{disableError}</p>}
              <Button type="submit" variant="danger" loading={disableBusy} icon={<ShieldOff className="h-4 w-4" />}>
                Desactivar cifrado
              </Button>
            </form>
          </Card>
        </>
      )}

      <Card className="p-5">
        <h3 className="text-sm font-semibold text-ink-900 dark:text-white">Cómo funciona</h3>
        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-ink-500 dark:text-ink-400">
          <li>La contraseña nunca se guarda: se deriva una clave AES con PBKDF2 y sal aleatoria.</li>
          <li>Al bloquear la aplicación, la clave se borra de la memoria y la sesión se cierra.</li>
          <li>El cifrado protege el almacén local; las copias de seguridad JSON no cifradas debes custodiarlas tú.</li>
          <li>Exporta una copia de seguridad antes de cambiar o desactivar el cifrado, por seguridad.</li>
        </ul>
      </Card>
    </div>
  );
}
