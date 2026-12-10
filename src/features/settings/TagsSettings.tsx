import { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Tag as TagIcon, Trash2 } from 'lucide-react';
import type { Tag } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { newId } from '../../lib/id';
import {
  Button,
  Card,
  ColorPicker,
  ConfirmDialog,
  Field,
  Input,
  Modal,
} from '../../components/ui';
import { toast } from '../../store/useToast';

function TagForm({
  open,
  onClose,
  tag,
}: {
  open: boolean;
  onClose: () => void;
  tag?: Tag | null;
}) {
  const data = useAppStore((s) => s.data)!;
  const mutate = useAppStore((s) => s.mutate);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#6366f1');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(tag?.name ?? '');
    setColor(tag?.color ?? '#6366f1');
    setError(null);
  }, [open, tag?.id]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setError('Ponle un nombre a la etiqueta.');
      return;
    }
    if (
      data.tags.some(
        (t) => t.id !== tag?.id && t.name.trim().toLowerCase() === name.trim().toLowerCase(),
      )
    ) {
      setError('Ya existe una etiqueta con ese nombre.');
      return;
    }
    if (tag) {
      mutate((draft) => {
        const index = draft.tags.findIndex((t) => t.id === tag.id);
        if (index >= 0) draft.tags[index] = { ...draft.tags[index], name: name.trim(), color };
      });
      toast.success('Etiqueta actualizada');
    } else {
      mutate((draft) => {
        draft.tags.push({ id: newId(), name: name.trim(), color });
      });
      toast.success('Etiqueta creada');
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={tag ? 'Editar etiqueta' : 'Nueva etiqueta'}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="tag-form">
            {tag ? 'Guardar' : 'Crear'}
          </Button>
        </>
      }
    >
      <form id="tag-form" onSubmit={submit} className="space-y-4">
        <Field label="Nombre" required>
          <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Trabajo" />
        </Field>
        <Field label="Color">
          <ColorPicker value={color} onChange={setColor} />
        </Field>
        {error && (
          <p className="rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

export function TagsSettings() {
  const data = useAppStore((s) => s.data)!;
  const deleteTag = useAppStore((s) => s.deleteTag);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Tag | null>(null);
  const [deleting, setDeleting] = useState<Tag | null>(null);

  const usage = useMemo(() => {
    const map = new Map<string, number>();
    for (const tag of data.tags) {
      map.set(tag.id, data.transactions.filter((t) => t.tags.includes(tag.id)).length);
    }
    return map;
  }, [data.tags, data.transactions]);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-ink-900 dark:text-white">Etiquetas</h3>
          <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
            Clasifica movimientos con etiquetas transversales como “vacaciones” o “trabajo”.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          icon={<Plus className="h-4 w-4" />}
        >
          Nueva etiqueta
        </Button>
      </div>

      <Card className="p-4">
        {data.tags.length === 0 ? (
          <div className="flex flex-col items-center py-8 text-center">
            <TagIcon className="h-7 w-7 text-ink-300 dark:text-ink-600" />
            <p className="mt-2 text-sm text-ink-500">Todavía no hay etiquetas.</p>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {data.tags.map((tag) => (
              <div
                key={tag.id}
                className="group flex items-center gap-2 rounded-full border border-ink-200 py-1 pl-2.5 pr-1 dark:border-white/10"
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: tag.color }} />
                <span className="text-sm font-medium text-ink-800 dark:text-ink-100">{tag.name}</span>
                <span className="text-[10px] text-ink-400">{usage.get(tag.id) ?? 0}</span>
                <div className="flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(tag);
                      setFormOpen(true);
                    }}
                    className="rounded p-1 text-ink-400 hover:bg-ink-100 hover:text-ink-700 dark:hover:bg-white/10"
                    aria-label="Editar etiqueta"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(tag)}
                    className="rounded p-1 text-ink-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/10"
                    aria-label="Eliminar etiqueta"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <TagForm open={formOpen} onClose={() => setFormOpen(false)} tag={editing} />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          deleteTag(deleting.id);
          toast.success('Etiqueta eliminada');
          setDeleting(null);
        }}
        title="Eliminar etiqueta"
        message={
          <p>
            La etiqueta <strong>{deleting?.name}</strong> se quitará de todos los movimientos. Los
            movimientos no se eliminarán.
          </p>
        }
      />
    </div>
  );
}
