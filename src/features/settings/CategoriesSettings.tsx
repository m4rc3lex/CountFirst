import { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { Category, CategoryKind } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { newId } from '../../lib/id';
import { buildCategoryOptions } from '../../lib/categoryTree';
import { categoryDescendants } from '../../lib/finance';
import { AppIcon } from '../../lib/icons';
import {
  Badge,
  Button,
  Card,
  ColorPicker,
  ConfirmDialog,
  Field,
  IconPicker,
  Input,
  Modal,
  Select,
  cn,
} from '../../components/ui';
import { toast } from '../../store/useToast';
import { t } from '../../i18n';


function CategoryForm({
  open,
  onClose,
  category,
  defaultKind,
}: {
  open: boolean;
  onClose: () => void;
  category?: Category | null;
  defaultKind: CategoryKind;
}) {
  const data = useAppStore((s) => s.data)!;
  const mutate = useAppStore((s) => s.mutate);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<CategoryKind>(defaultKind);
  const [parentId, setParentId] = useState('');
  const [color, setColor] = useState('#6366f1');
  const [icon, setIcon] = useState('tag');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(category?.name ?? '');
    setKind(category?.kind ?? defaultKind);
    setParentId(category?.parentId ?? '');
    setColor(category?.color ?? '#6366f1');
    setIcon(category?.icon ?? 'tag');
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, category?.id, defaultKind]);

  const blocked = useMemo(() => {
    if (!category) return new Set<string>();
    return new Set(categoryDescendants(data.categories, category.id));
  }, [category, data.categories]);

  const parents = buildCategoryOptions(data.categories, kind).filter(
    (option) => !blocked.has(option.id),
  );

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setError(t('categories.ponle-un-nombre-a-la-categoria'));
      return;
    }
    const duplicate = data.categories.some(
      (c) =>
        c.id !== category?.id &&
        c.kind === kind &&
        c.name.trim().toLowerCase() === name.trim().toLowerCase(),
    );
    if (duplicate) {
      setError(t('categories.ya-existe-una-categoria-con-ese-nombre'));
      return;
    }
    if (category) {
      mutate((draft) => {
        const index = draft.categories.findIndex((c) => c.id === category.id);
        if (index >= 0) {
          draft.categories[index] = {
            ...draft.categories[index],
            name: name.trim(),
            parentId: parentId || null,
            color,
            icon,
          };
        }
      });
      toast.success(t('categories.categoria-actualizada'));
    } else {
      const maxOrder = Math.max(
        0,
        ...data.categories.filter((c) => c.kind === kind).map((c) => c.order),
      );
      mutate((draft) => {
        draft.categories.push({
          id: newId(),
          name: name.trim(),
          kind,
          parentId: parentId || null,
          color,
          icon,
          order: maxOrder + 1,
        });
      });
      toast.success(t('categories.categoria-creada'));
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={category ? t('categories.editar-categoria') : t('categories.nueva-categoria')}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="category-form">
            {category ? t('categories.guardar-cambios') : t('categories.crear-categoria')}
          </Button>
        </>
      }
    >
      <form id="category-form" onSubmit={submit} className="space-y-4">
        <div className="flex items-center gap-3 rounded-xl border border-ink-200/70 bg-ink-50/60 p-3.5 dark:border-white/[0.07] dark:bg-white/[0.03]">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-xl"
            style={{ backgroundColor: `${color}18`, color }}
          >
            <AppIcon name={icon} className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-ink-900 dark:text-white">
              {name || t('categories.nombre-de-la-categoria')}
            </p>
            <p className="text-[11px] text-ink-500">{kind === 'expense' ? t('recurringPage.gasto') : t('recurringPage.ingreso')}</p>
          </div>
        </div>

        <Field label={t('common.name')} required>
          <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={t('categories.ej-comida')} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('common.type')}>
            <Select
              value={kind}
              onChange={(e) => {
                setKind(e.target.value as CategoryKind);
                setParentId('');
              }}
              disabled={Boolean(category)}
            >
              <option value="expense">{t('recurringPage.gasto')}</option>
              <option value="income">{t('recurringPage.ingreso')}</option>
            </Select>
          </Field>
          <Field label={t('categories.categoria-padre')} hint={t('categories.opcional-para-crear-subcategorias')}>
            <Select value={parentId} onChange={(e) => setParentId(e.target.value)}>
              <option value="">{t('categories.ninguna')}</option>
              {parents.map((option) => (
                <option key={option.id} value={option.id}>
                  {'· '.repeat(option.depth)}
                  {option.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('common.color')}>
            <ColorPicker value={color} onChange={setColor} />
          </Field>
          <Field label={t('common.icon')}>
            <IconPicker value={icon} onChange={setIcon} />
          </Field>
        </div>

        {error && (
          <p className="rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

export function CategoriesSettings() {
  const data = useAppStore((s) => s.data)!;
  const mutate = useAppStore((s) => s.mutate);
  const deleteCategory = useAppStore((s) => s.deleteCategory);
  const [kind, setKind] = useState<CategoryKind>('expense');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);

  const options = useMemo(
    () => buildCategoryOptions(data.categories, kind),
    [data.categories, kind],
  );

  const usage = useMemo(() => {
    const map = new Map<string, { transactions: number; budgets: number; recurring: number }>();
    for (const option of options) {
      map.set(option.id, {
        transactions: data.transactions.filter((t) => t.categoryId === option.id).length,
        budgets: data.budgets.filter((b) => b.categoryId === option.id).length,
        recurring: data.recurring.filter((r) => r.categoryId === option.id).length,
      });
    }
    return map;
  }, [options, data.transactions, data.budgets, data.recurring]);

  const deletingCount = deleting
    ? data.transactions.filter((t) => t.categoryId === deleting.id).length
    : 0;

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl bg-ink-100 p-1 dark:bg-white/[0.05]">
          {(['expense', 'income'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setKind(option)}
              className={cn(
                'rounded-lg px-4 py-1.5 text-sm font-semibold transition',
                kind === option
                  ? 'bg-white text-ink-900 shadow-sm dark:bg-[#1a2238] dark:text-white'
                  : 'text-ink-500 hover:text-ink-800 dark:text-ink-400',
              )}
            >
              {option === 'expense' ? t('common.expense') : t('common.income')}
            </button>
          ))}
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          icon={<Plus className="h-4 w-4" />}
          size="sm"
        >
          {t('categories.nueva-categoria')}
        </Button>
      </div>

      <Card className="overflow-hidden">
        {options.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-500">{t('categories.no-hay-categorias')}</div>
        ) : (
          options.map((option) => {
            const category = data.categories.find((c) => c.id === option.id)!;
            const stats = usage.get(option.id);
            return (
              <div
                key={option.id}
                className="flex items-center gap-3 border-b border-ink-100 px-4 py-3 last:border-0 dark:border-white/[0.05]"
                style={{ paddingLeft: 16 + option.depth * 24 }}
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: `${option.color}18`, color: option.color }}
                >
                  <AppIcon name={option.icon} className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink-900 dark:text-ink-100">
                    {option.name}
                  </p>
                  <p className="text-[11px] text-ink-500 dark:text-ink-400">
                    {(stats?.transactions ?? 0) === 1
                      ? t('tx.countOne', { count: stats?.transactions ?? 0 })
                      : t('tx.countOther', { count: stats?.transactions ?? 0 })}
                    {stats?.budgets
                      ? stats.budgets === 1
                        ? ` · ${t('budgets.countOne', { count: stats.budgets })}`
                        : ` · ${t('budgets.countOther', { count: stats.budgets })}`
                      : ''}
                    {stats?.recurring
                      ? stats.recurring === 1
                        ? ` · ${t('recurringPage.countOne', { count: stats.recurring })}`
                        : ` · ${t('recurringPage.countOther', { count: stats.recurring })}`
                      : ''}
                  </p>
                </div>
                <Badge tone={category.kind === 'expense' ? 'danger' : 'success'}>
                  {category.kind === 'expense' ? t('recurringPage.gasto') : t('recurringPage.ingreso')}
                </Badge>
                <div className="flex items-center gap-0.5">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => {
                      setEditing(category);
                      setFormOpen(true);
                    }}
                    aria-label={t('categories.editar-categoria')}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="hover:text-rose-600"
                    onClick={() => setDeleting(category)}
                    aria-label={t('categories.eliminar-categoria')}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </Card>

      <CategoryForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        category={editing}
        defaultKind={kind}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          deleteCategory(deleting.id);
          toast.success(t('categories.categoria-eliminada'));
          setDeleting(null);
        }}
        title={t('categories.eliminar-categoria')}
        message={
          <p>
            {t('categories.la-categoria')} <strong>{deleting?.name}</strong> {t('categories.se-eliminara-sus')}{' '}
            <strong>{deletingCount}</strong> {t('categories.movimientos-quedaran-sin-categoria-y-sus-presupu')}
          </p>
        }
      />
    </div>
  );
}
