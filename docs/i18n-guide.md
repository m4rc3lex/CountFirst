# Guía de internacionalización (i18n) de CountFirst

La app ya tiene la infraestructura de idiomas. Tu tarea es extraer los textos visibles de los
archivos que se te asignen y sustituirlos por llamadas a `t(...)`, además de entregar las
traducciones en un parcial JSON.

## API disponible

```tsx
import { useI18n } from '../i18n/useI18n'; // ajusta la ruta relativa

export function MiComponente() {
  const { t } = useI18n();
  return <h1>{t('miNamespace.title')}</h1>;
}
```

- `t('clave')` devuelve el texto en el idioma activo.
- Interpolación: `t('tx.count', { count: 3 })` con el texto `"{count} movimientos"`.
- Para funciones auxiliares fuera de componentes usa `tActive('clave')` de `../i18n`.
- `useI18n()` devuelve también `{ language, locale }` si los necesitas.
- No uses `translate()` directamente en componentes.

## Reglas

1. **Todo texto visible** debe pasar por `t(...)`: texto JSX, `placeholder`, `title`,
   `aria-label`, `label`, `hint`, `description`, textos de toasts, diálogos, estados vacíos,
   encabezados de tablas, leyendas de gráficas, opciones de `<select>`, etc.
2. **No traduzcas** nombres de clases CSS, ids, rutas, valores técnicos (`income`, `expense`),
   códigos de moneda ni datos del usuario (nombres de cuentas/categorías/etiquetas).
3. Reutiliza las claves comunes cuando encajen (`common.save`, `common.cancel`, `common.delete`,
   `common.edit`, `common.add`, `common.close`, `common.back`, `common.next`, `common.continue`,
   `common.confirm`, `common.search`, `common.all`, `common.none`, `common.yes`, `common.no`,
   `common.today`, `common.total`, `common.name`, `common.color`, `common.icon`, `common.date`,
   `common.amount`, `common.notes`, `common.description`, `common.account`, `common.currency`,
   `common.type`, `common.category`, `common.balance`, `common.income`, `common.expense`,
   `common.transfer`, `common.theme`, `common.language`, `common.light`, `common.dark`,
   `common.system`, `common.auto`, `common.custom`, `common.default`, `common.download`,
   `common.import`, `common.export`, `common.reset`, `common.enabled`, `common.disabled`,
   `common.week`, `common.month`, `common.year`, `common.viewAll`, `common.noneFound`,
   `common.select`, `common.unknown`).
4. Usa el prefijo de namespace que se te indique para claves nuevas (`dash.`, `settingsPage.`…).
   Nunca crees claves que empiecen por el prefijo de otro grupo.
5. **Fechas**: elimina patrones literales en español. Usa:
   - `formatDateLong(iso)`, `formatDateMedium(iso)`, `formatDateShort(iso)`
   - `formatWeekdayDate(iso)` → "jueves, 10 de diciembre"
   - `formatDayMonth(iso)`, `formatWeekday(iso)`
   - `weekdayNames(weekStartsOn)` y `weekdayInitials(weekStartsOn)` para calendarios
   - `monthLabel(key)`, `monthShortLabel(key)`
   Todas están en `src/lib/dates.ts` y respetan el idioma activo.
6. **Tipos de cuenta**: `ACCOUNT_TYPES` ya no tiene `label`/`hint`; usa
   `t(option.labelKey)` y `t(option.hintKey)`.
7. **Frecuencias**: `FREQUENCY_OPTIONS` usa `labelKey`; pinta `t(option.labelKey)`.
   `frequencyLabel(frequency)` ya devuelve el texto traducido.
8. **Monedas**: para nombres de moneda usa `currencyName(code)` de `src/lib/currencies.ts`
   (no `c.name`). Para importes, `formatMoney` ya usa el formato regional activo.
9. **Plurales**: crea dos claves, `algo.one` y `algo.other`, y elige con
   `count === 1 ? t('algo.one', { count }) : t('algo.other', { count })`.
10. **Texto con etiquetas** (`<strong>`, `<a>`): divídelo en varias claves o deja la etiqueta
    fuera y traduce solo el texto de alrededor. No uses `dangerouslySetInnerHTML`.
11. No cambies la lógica, el diseño, las clases ni los identificadores. Solo textos.
12. No ejecutes `tsc`, tests ni build: las claves se fusionan después y fallarían.
13. No edites archivos fuera de tu lista ni otros parciales.

## Entrega

Crea **un único archivo** `src/i18n/partials/<nombre-asignado>.json` con este formato exacto:

```json
{
  "dash.title": {
    "es": "Panel",
    "en": "Dashboard",
    "pt": "Painel",
    "fr": "Tableau de bord"
  }
}
```

- Español = el texto original (puedes mejorarlo levemente).
- Traducciones naturales y consistentes con el resto de la app.
- Mantén los mismos placeholders `{...}` en los cuatro idiomas.
- Claves en `camelCase` y jerárquicas con puntos.
- Nada de claves duplicadas dentro del archivo.
