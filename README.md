# CountFirst

[![Descargar para Android](https://img.shields.io/badge/Android-APK%201.0.0-3DDC84?logo=android&logoColor=white)](https://github.com/m4rc3lex/CountFirst/releases/tag/android-v1.0.0)

Gestor de finanzas personales **100 % local**, en español y sin servidores. Tus datos viven
únicamente en el almacenamiento de tu navegador (IndexedDB) y, si lo activas, se guardan
cifrados con una contraseña maestra.

> **Privacidad por diseño:** no hay registro, no hay cuentas en la nube, no hay analítica y
> ninguna petición sale de tu dispositivo.

---

## Características

- **Cuentas** de banco, efectivo, ahorro, tarjeta, inversión y otras, cada una con su moneda,
  color, icono y saldo inicial.
- **Movimientos** de ingreso y gasto con fecha, categoría, etiquetas, comercio y notas.
  Búsqueda, filtros por cuenta/categoría/etiqueta/tipo, vista de lista y calendario.
- **Transferencias** entre cuentas, incluso con monedas distintas y comisión.
- **Presupuestos** mensuales por categoría, con arrastre del sobrante y copia del mes anterior.
- **Recurrentes** (nóminas, alquiler, suscripciones, transferencias periódicas) con registro
  automático o manual, saltar un vencimiento y edición.
- **Metas de ahorro** con aportaciones, progreso y fecha límite.
- **Deudas y préstamos** con pagos, intereses, vencimiento y cierre automático al saldarse.
  Los pagos pueden registrarse también como movimiento en una cuenta.
- **Informes** con evolución del patrimonio, flujo de caja, gastos por categoría y exportación
  a CSV.
- **Multi-divisa**: moneda base para consolidar informes y tasas de cambio manuales.
- **Importación CSV** con asistente de columnas, detección automática de fechas/importes y
  protección frente a duplicados.
- **Copias de seguridad** JSON completas y restauración desde Ajustes.
- **Copia automática en disco**: elige un archivo JSON y CountFirst lo actualiza tras cada cambio.
  El archivo sobrevive al borrado de los datos del navegador. También hay descarga semanal de
  respaldo para navegadores sin File System Access API.
- **Cifrado opcional** con contraseña maestra (AES-256-GCM + PBKDF2-SHA256, 310 000 iteraciones).
- **PWA instalable** y funcional sin conexión.
- **App Android** en APK con la misma interfaz, sin permiso de Internet y con las mismas copias
  de seguridad JSON.
- **Tema claro, oscuro o según el sistema** y diseño responsive.

---

## Stack

| Área          | Tecnología                                  |
| ------------- | ------------------------------------------- |
| UI            | React 19 + TypeScript                       |
| Build         | Vite 8                                      |
| Estilos       | Tailwind CSS 3                              |
| Estado        | Zustand 5                                   |
| Persistencia  | Dexie 4 (IndexedDB)                         |
| Gráficas      | Recharts 3                                  |
| Fechas        | date-fns 4                                  |
| Rutas         | React Router 7 (HashRouter)                 |
| Iconos        | lucide-react                                |
| PWA           | vite-plugin-pwa 2 (Workbox)                 |
| Tests         | Vitest 5                                    |

---

## Puesta en marcha

Requisitos: **Node.js 20.19+** (recomendado 22 o superior) y npm.

```bash
npm install
npm run dev       # servidor de desarrollo en http://localhost:5173
npm run build     # comprobación de tipos + build de producción en dist/
npm run preview   # sirve el build en http://localhost:4173
npm test          # suite de tests con Vitest
```

### Despliegue

El build es completamente estático. Sube el contenido de `dist/` a cualquier hosting
(GitHub Pages, Netlify, Vercel, un NAS…). La configuración usa `base: './'` y `HashRouter`,
así que funciona tanto en la raíz del dominio como en una subcarpeta, **sin reglas de
reescritura**. Para que el service worker y la instalación PWA funcionen, sirve la app por
HTTPS (o en `localhost`).

---

## App Android

La misma app, empaquetada como APK. Interfaz, lógica financiera, cifrado y copias de
seguridad son exactamente los mismos archivos que la web.

- **100 % local**: la app no declara el permiso de Internet, así que no puede enviar datos.
- Funciona **sin conexión**.
- Restaura las copias `countfirst-backup-*.json` exportadas desde la web.
- Exportaciones JSON y CSV se guardan en `Descargas/CountFirst` (Android 10+) o en la carpeta
  que elijas (Android 8 y 9).

**[Descargar APK](https://github.com/m4rc3lex/CountFirst/releases/download/android-v1.0.0/countfirst-android-1.0.0.apk)**
· [Notas y versiones](https://github.com/m4rc3lex/CountFirst/releases/tag/android-v1.0.0)

Tras descargar el archivo, ábrelo en el teléfono y permite la instalación desde esa fuente
cuando Android lo pida. El código de la app Android vive en un repositorio aparte:
[`CountFirstAndroid`](https://github.com/m4rc3lex/CountFirstAndroid).

---

## Cifrado y contraseña

El cifrado se activa en **Ajustes → Seguridad**:

1. La contraseña se usa para derivar una clave AES-256 con **PBKDF2-SHA256** y una sal
   aleatoria de 16 bytes.
2. El JSON completo de la aplicación se cifra con **AES-256-GCM**; el IV se antepone al
   criptograma.
3. La clave se mantiene **solo en memoria**. Al bloquear la app o recargar la página, se
   solicita de nuevo la contraseña.
4. La sal se guarda en la fila de IndexedDB; la contraseña **nunca** se almacena.

> ⚠️ **No hay recuperación de contraseña.** Si la olvidas, la única opción es borrar el
> almacén local y empezar de cero. Guarda copias de seguridad con frecuencia.
>
> Las copias de seguridad **manuales** son JSON sin cifrar, aunque el cifrado esté activo.
> Custódialas en un lugar seguro.

### Copia automática en disco

En **Ajustes → Datos** puedes elegir un archivo JSON (por ejemplo,
`Documentos/countfirst-backup.json`). CountFirst lo reescribe en segundo plano después de cada
cambio, de modo que el respaldo vive **fuera del navegador**.

- Si el cifrado está activo, la copia automática también se guarda cifrada y se restaura con la
  contraseña maestra.
- Si borras los datos del navegador, el archivo sigue en disco. Al abrir CountFirst de nuevo
  tendrás que volver a seleccionarlo una vez para restaurarlo, porque el navegador también elimina
  el permiso de acceso.
- Al restablecer la aplicación, la copia automática se **desactiva antes** de vaciar los datos
  para no sobrescribir el último respaldo bueno. El archivo no se borra.
- La copia automática requiere **Chrome o Edge** (File System Access API). En Firefox/Safari
  puedes activar una descarga de seguridad cada 7 días.

---

## Estructura del proyecto

```
src/
  components/          UI compartida, layout, onboarding y pantalla de bloqueo
  db/                  Base de datos Dexie (fila única "vault")
  features/
    import/            Asistente de importación CSV
    settings/          General, categorías, etiquetas, divisas, datos y seguridad
    transactions/      Formularios de movimiento y transferencia
  lib/                 Lógica pura: dinero, finanzas, recurrentes, CSV, cifrado, backups…
  pages/               Panel, movimientos, cuentas, presupuestos, recurrentes, metas,
                       deudas, informes y ajustes
  store/               Estado global Zustand, persistencia y mutaciones
  types/               Tipos y constantes del dominio
tests/                 Tests de la lógica pura (Vitest)
```

La persistencia usa una única fila en la tabla `vault` con el JSON completo de la aplicación.
Todas las mutaciones se serializan para evitar escrituras concurrentes y se vuelcan también al
ocultar la pestaña o cerrar la página.

---

## Tests

```bash
npm test
```

Cubren, entre otras cosas:

- Parseo y formateo de importes, conversión de divisas y redondeo.
- Saldos, totales, presupuestos, progreso de metas y deudas.
- Cálculo de fechas recurrentes y vencimientos pendientes.
- Parseo/exportación CSV y detección de duplicados.
- Cifrado/descifrado y derivación de claves.
- Validación y restauración de copias de seguridad.

---

## Limitaciones conocidas

- **Un único dispositivo/navegador**: no hay sincronización entre dispositivos.
- Si borras los datos del navegador (o usas modo privado), pierdes la información salvo que
  tengas una copia de seguridad.
- Las **tasas de cambio son manuales**; no se consultan APIs externas.
- No hay conexión bancaria automática: los movimientos se introducen a mano o por CSV.
- En modo privado algunos navegadores no permiten instalar la PWA ni conservar IndexedDB.

---

Hecho para tomar el control del dinero sin renunciar a la privacidad.
