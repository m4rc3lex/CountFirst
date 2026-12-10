import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Database,
  FolderTree,
  KeyRound,
  Settings2,
  Tags,
} from 'lucide-react';
import { PageHeader, cn } from '../components/ui';
import { GeneralSettings } from '../features/settings/GeneralSettings';
import { CategoriesSettings } from '../features/settings/CategoriesSettings';
import { TagsSettings } from '../features/settings/TagsSettings';
import { RatesSettings } from '../features/settings/RatesSettings';
import { DataSettings } from '../features/settings/DataSettings';
import { SecuritySettings } from '../features/settings/SecuritySettings';
import { t } from '../i18n';


type Tab = 'general' | 'categories' | 'tags' | 'rates' | 'data' | 'security';

const TABS: { value: Tab; labelKey: string; icon: React.ReactNode; descriptionKey: string }[] = [
  {
    value: 'general',
    labelKey: 'settingsPage.general',
    icon: <Settings2 className="h-4 w-4" />,
    descriptionKey: 'settingsPage.moneda-base-formato-regional-y-tema',
  },
  {
    value: 'categories',
    labelKey: 'common.categories',
    icon: <FolderTree className="h-4 w-4" />,
    descriptionKey: 'settingsPage.organiza-ingresos-y-gastos-con-subcategorias',
  },
  {
    value: 'tags',
    labelKey: 'common.tags',
    icon: <Tags className="h-4 w-4" />,
    descriptionKey: 'settingsPage.clasifica-movimientos-de-forma-transversal',
  },
  {
    value: 'rates',
    labelKey: 'settingsPage.divisas',
    icon: <ArrowLeftRight className="h-4 w-4" />,
    descriptionKey: 'settingsPage.tasas-de-cambio-para-consolidar-monedas',
  },
  {
    value: 'data',
    labelKey: 'general.dataTab',
    icon: <Database className="h-4 w-4" />,
    descriptionKey: 'settingsPage.copias-de-seguridad-csv-y-reinicio',
  },
  {
    value: 'security',
    labelKey: 'settingsPage.seguridad',
    icon: <KeyRound className="h-4 w-4" />,
    descriptionKey: 'settingsPage.cifrado-con-contrasena-maestra',
  },
];

export function SettingsPage() {
  const [tab, setTab] = useState<Tab>('general');
  const active = useMemo(() => TABS.find((item) => item.value === tab) ?? TABS[0], [tab]);

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={t('nav.settings')}
        subtitle={t('settingsPage.configura-countfirst-a-tu-medida-todo-se-guarda')}
      />

      <div className="grid gap-4 lg:grid-cols-[230px_1fr]">
        <nav className="flex gap-1 overflow-x-auto rounded-2xl border border-ink-200/70 bg-white p-1.5 dark:border-white/[0.07] dark:bg-[#0e1424] lg:h-fit lg:flex-col lg:overflow-visible">
          {TABS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setTab(item.value)}
              className={cn(
                'flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition lg:w-full',
                tab === item.value
                  ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-200'
                  : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900 dark:text-ink-300 dark:hover:bg-white/[0.05] dark:hover:text-white',
              )}
            >
              <span className={cn(tab === item.value ? 'text-brand-600 dark:text-brand-300' : 'text-ink-400')}>
                {item.icon}
              </span>
              <span className="whitespace-nowrap lg:whitespace-normal">{t(item.labelKey)}</span>
            </button>
          ))}
        </nav>

        <div className="min-w-0">
          <div className="mb-4 hidden lg:block">
            <h2 className="text-lg font-bold tracking-tight text-ink-900 dark:text-white">
              {t(active.labelKey)}
            </h2>
            <p className="mt-0.5 text-sm text-ink-500 dark:text-ink-400">{t(active.descriptionKey)}</p>
          </div>

          {tab === 'general' && <GeneralSettings />}
          {tab === 'categories' && <CategoriesSettings />}
          {tab === 'tags' && <TagsSettings />}
          {tab === 'rates' && <RatesSettings />}
          {tab === 'data' && <DataSettings />}
          {tab === 'security' && <SecuritySettings />}
        </div>
      </div>
    </div>
  );
}
