<div align="center">

<img src="docs/brand/hero.svg" alt="CountFirst — tus finanzas, tu dispositivo, tus reglas" width="100%">

<br>

[![APK](https://img.shields.io/github/v/release/m4rc3lex/CountFirstAndroid?style=flat-square&color=4F46E5&label=APK&logo=android&logoColor=white)](https://github.com/m4rc3lex/CountFirstAndroid/releases/latest)
[![Build](https://img.shields.io/github/actions/workflow/status/m4rc3lex/CountFirst/deploy.yml?style=flat-square&color=4F46E5&label=build)](https://github.com/m4rc3lex/CountFirst/actions/workflows/deploy.yml)
[![PWA](https://img.shields.io/badge/PWA-instalable-7C3AED?style=flat-square)](https://m4rc3lex.github.io/CountFirst/)
[![Plataformas](https://img.shields.io/badge/Web%20%7C%20Android%20%7C%20ES%20EN%20PT%20FR-6366F1?style=flat-square)](https://github.com/m4rc3lex/CountFirst)

**[Abrir la web](https://m4rc3lex.github.io/CountFirst/)** · **[Descargar APK](https://github.com/m4rc3lex/CountFirstAndroid/releases/latest)** · **[Código Android](https://github.com/m4rc3lex/CountFirstAndroid)**

</div>

## ¿Qué es?

**CountFirst** es un gestor de finanzas personales que vive en tu dispositivo. Anota cuentas,
movimientos, presupuestos, deudas y metas. Consulta informes. Guarda copias. Sin registrar-te,
sin nube y sin analítica.

> **Local por diseño.** Tus datos están en IndexedDB dentro del navegador o en el almacenamiento
> privado de la APK. Nadie los envía a ningún servidor. Si quieres cifrarlos, tú pones la
> contraseña maestra.

## Lo que puedes hacer

| | | |
|---|---|---|
| 🏦 **Cuentas** | Banco, efectivo, ahorro, tarjeta, inversión y otras. Cada una con moneda, color, icono y saldo inicial. | 💸 **Movimientos** |
| 🔁 **Transferencias** | Entre cuentas, incluso con distinta moneda y comisión. | 📅 **Recurrentes** |
| 🎯 **Metas** | Aportaciones, progreso y fecha límite. | 🧾 **Deudas** |
| 📊 **Informes** | Patrimonio, flujo de caja, categorías y CSV. | 🔐 **Cifrado** |

- **Movimientos:** ingreso y gasto con fecha, categoría, etiquetas, comercio y notas. Búsqueda,
  filtros y vistas de lista y calendario.
- **Presupuestos:** límites mensuales por categoría, arrastre del sobrante y copia del mes anterior.
- **Recurrentes:** nóminas, alquileres y suscripciones con registro automático o manual.
- **Deudas y préstamos:** pagos, intereses, vencimientos y cierre automático al saldarse.
- **Multi-divisa:** moneda base para consolidar y tasas manuales.
- **Importación CSV:** asistente de columnas, detección de fechas e importes y control de duplicados.
- **Copias de seguridad:** JSON completas, restauración y copia automática en disco donde el
  navegador lo permite.
- **Idiomas:** español, inglés, portugués y francés.
- **Temas:** claro, oscuro o según el sistema. Diseño responsive.
- **PWA y APK:** la misma interfaz y la misma lógica en escritorio y Android.

## Cómo viven tus datos

<img src="docs/brand/flow.svg" alt="Flujo local: movimientos, IndexedDB, cifrado opcional, copia JSON y acceso desde web o APK" width="100%">

<details>
<summary><b>Ver el detalle técnico</b></summary>

<br>

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#EEF2FF','primaryTextColor':'#1E1B4B','primaryBorderColor':'#6366F1','lineColor':'#7C3AED','secondaryColor':'#E0E7FF','tertiaryColor':'#F8F9FF','fontFamily':'Inter, Segoe UI, Roboto, Helvetica, Arial, sans-serif'}}}%%
flowchart LR
    A[Introduces datos] --> B[Vault único en IndexedDB]
    B --> C{¿Cifrado activo?}
    C -->|Sí| D[AES-256-GCM + PBKDF2-SHA256]
    C -->|No| E[JSON local]
    D --> F[Copias y exportaciones]
    E --> F
    F --> G[Web, PWA o APK]
```

Todas las mutaciones se serializan para evitar escrituras concurrentes. También se vuelcan al
ocultar la pestaña o cerrar la página.

</details>

## Instalar

### Web / PWA

Abre **[m4rc3lex.github.io/CountFirst](https://m4rc3lex.github.io/CountFirst/)**. En Chrome o Edge
pulsa **Instalar app** para tenerla como aplicación de escritorio. Funciona sin conexión después
de la primera carga.

### Android

1. Descarga el APK desde **[Releases](https://github.com/m4rc3lex/CountFirstAndroid/releases/latest)**.
2. Ábrelo en el teléfono y acepta la instalación desde esa fuente si Android lo pide.
3. Los datos quedan en el almacenamiento privado de la app. Las exportaciones se guardan en
   `Descargas/CountFirst` (Android 10+) o en la carpeta que elijas (Android 8 y 9).
4. En **Ajustes → Datos → Buscar actualizaciones** la app consulta
   `android-app-update.json`, descarga el APK nuevo y pide instalarlo.

> El permiso `INTERNET` de la APK sirve **solo** para consultar actualizaciones y descargar el APK.
> Las finanzas siguen siendo locales. El código Android está en
> [`CountFirstAndroid`](https://github.com/m4rc3lex/CountFirstAndroid).

## Copias de seguridad

En **Ajustes → Datos**:

- **Exportar copia** descarga un JSON completo.
- **Restaurar copia** lee un `countfirst-backup-*.json`. En Android se usa el selector nativo.
- **Copia automática en disco** elige un archivo JSON y CountFirst lo reescribe tras cada cambio
  (Chrome y Edge, mediante File System Access API).
- **Descarga semanal** alternativa para Firefox y Safari.

Si el cifrado está activo, la copia automática también se guarda cifrada y se restaura con la
contraseña maestra. Las copias **manuales** son JSON sin cifrar: guárdalas en un lugar seguro.

> ⚠️ **No hay recuperación de contraseña.** Si la olvidas, la única opción es borrar el almacén
> local y empezar de cero.

## Stack

| Área | Tecnología |
|---|---|
| UI | React 19 + TypeScript |
| Build | Vite 8 |
| Estilos | Tailwind CSS 3 |
| Estado | Zustand 5 |
| Persistencia | Dexie 4 (IndexedDB) |
| Gráficas | Recharts 3 |
| Fechas | date-fns 4 |
| Rutas | React Router 7 (HashRouter) |
| Iconos | lucide-react |
| PWA | vite-plugin-pwa 2 (Workbox) |
| Tests | Vitest 5 |

## Desarrollo

Requisitos: **Node.js 20.19+** (recomendado 22 o superior) y npm.

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # tsc --noEmit + build en dist/
npm run preview   # http://localhost:4173
npm test          # suite con Vitest
```

El build es estático: sube `dist/` a cualquier hosting. La configuración usa `base: './'` y
`HashRouter`, así que funciona en la raíz o en una subcarpeta sin reglas de reescritura. Para el
service worker y la PWA, sirve por HTTPS o en `localhost`.

Para reproducir la APK con la web más reciente, desde `CountFirstAndroid`:

```bash
scripts/sync-web.sh ../CountFirst
./gradlew assembleRelease
```

`scripts/sync-web.sh` compila esta web y copia `dist/` a `app/src/main/assets/www`.

## Estructura

```
src/
  components/          UI compartida, layout, onboarding y bloqueo
  db/                  Base de datos Dexie (fila única "vault")
  features/
    import/            Asistente de importación CSV
    settings/          General, categorías, etiquetas, divisas, datos y seguridad
    transactions/      Formularios de movimiento y transferencia
  lib/                 Dinero, finanzas, recurrentes, CSV, cifrado y backups
  pages/               Panel, movimientos, cuentas, presupuestos, metas, deudas…
  store/               Estado Zustand, persistencia y mutaciones
  types/               Tipos y constantes del dominio
tests/                 Tests de lógica pura (Vitest)
docs/brand/            Hero y diagrama animados de este README
```

## Tests

```bash
npm test
```

Cubren parseo y formateo de importes, conversión de divisas, saldos, presupuestos, fechas
recurrentes, CSV, duplicados, cifrado y restauración de copias.

## Limitaciones conocidas

- Un único dispositivo o navegador: no hay sincronización entre equipos.
- Borrar los datos del navegador borra la información salvo que tengas una copia.
- Las tasas de cambio son manuales; no se consultan APIs externas.
- No hay conexión bancaria automática: los movimientos se introducen a mano o por CSV.
- En modo privado algunos navegadores no conservan IndexedDB ni permiten instalar la PWA.
- En Android la copia automática con File System Access API no existe; exportación manual y
  restauración nativa sí funcionan.

---

Hecho para tomar el control del dinero sin renunciar a la privacidad.
