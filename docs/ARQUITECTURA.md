# Arquitectura de Hermes

Guía técnica del código. Para preparar tu equipo y enviar cambios, lee primero [CONTRIBUTING.md](../CONTRIBUTING.md). Hermes sigue la misma arquitectura que Hércules.

## Qué es

Hermes es una app de finanzas personales en español: movimientos, gastos hormiga, salario e ingresos fijos, pagos fijos y suscripciones con recordatorios, deudas, metas de ahorro, presupuestos y reportes mensuales.

- **Toda la interfaz está en español** (neutro, tuteando).
- Es una sola página web (HTML + CSS + JavaScript sin frameworks ni dependencias) que se distribuye de dos formas:
  1. `pwa/`: demostración web con datos de ejemplo (`src/demo.js`). Guarda en `sessionStorage`, así que todo se borra al cerrar la pestaña; no se instala (sin manifest ni service worker). Se publica en GitHub Pages.
  2. `build/Hermes-X.Y.apk`: app de Android. Es un WebView nativo que carga `assets/index.html`. Se publica en GitHub Releases.
- No hay servidor ni cuentas: los datos viven solo en el teléfono.
- Bóveda del APK (`src/vault.js`): una llave de datos aleatoria AES-GCM 256 cifra todo (`hermes.v1.enc`). Esa llave se guarda envuelta dos veces en `hermes.vault`: con el PIN de 6 dígitos (PBKDF2-SHA256, 310.000 iteraciones), sellado además con una llave del Android Keystore (`Vault.smali`, fuente en `tools/nativo/`), y con el código de recuperación de 20 caracteres. Tras 5 PIN fallidos hay esperas crecientes. Se bloquea si la app pasa más de un minuto en segundo plano.

## Comandos

| Qué | Comando |
|---|---|
| Descargar herramientas del APK (una vez) | `python tools/get_tools.py` |
| Construir la web (pwa/ y apk/) | `python build.py` |
| Ver la app en el navegador | `python -m http.server 8765 --directory pwa` y abrir http://localhost:8765 |
| Pruebas automáticas | `cd tests && npm install && npx playwright install chromium && npm test` |
| Construir el APK firmado | `python tools/build_apk.py` |
| Subir la versión (para publicar desde GitHub) | `python tools/build_apk.py --version 1.1 --solo-version` |
| Instalar en el teléfono por USB | `python tools/build_apk.py --install` (necesita `adb`) |

## Estructura

```
src/              código fuente (se concatena en un solo HTML)
  data.js         categorías de gasto e ingreso, monedas, frecuencias y plantillas de pagos
  core.js         utilidades, dinero (money/parseMoney), fechas, estado S, guardado local, revisión de copias importadas
  finance.js      cálculos: estadísticas del mes, pagos recurrentes, deudas, metas, presupuestos, salud financiera, consejos
  ui.js           registro VIEWS/A/I, íconos, navegación, render(), hojas (modales), toasts, botón atrás
  forms.js        hojas de movimiento, pago fijo / suscripción / ingreso fijo, pagar, deuda, abono, meta, presupuesto
  views.js        pantallas: Inicio, Movimientos, Pagos, detalle de deuda, Metas
  reports.js      pantalla de Reportes y detalle de la salud financiera
  charts.js       gráficas SVG (línea y barras) con tooltip (de Hércules)
  settings.js     Ajustes, tema, recordatorios nativos, copia en Google Drive, exportar/importar, CSV, borrar datos
  xlsx.js         exportar todo a Excel: arma el .xlsx (XML de hojas y estilos dentro de un zip sin compresión)
  main.js         arranque, delegación de eventos, pantalla de carga
  style.css       todos los estilos; tokens en :root y [data-theme="dark"]
build.py          une todo: pwa/ (demostración, + demo.js) y apk/ (index con vault.js + íconos)
emblem.py         emblema (H con alas) para la pantalla de carga y los íconos
android/          proyecto Android para apktool (sin Gradle)
tools/            get_tools.py y build_apk.py
tests/            smoke.js (Playwright) y seed.js (4 meses de datos de ejemplo)
.github/          pruebas, publicación de la web y publicación del APK
```

El orden de concatenación está en `JS_ORDER` dentro de `build.py`. Todo comparte el ámbito global: no hay módulos ni imports. `build.py` inyecta `HERMES_PWA`, `HERMES_APK` y `HERMES_VERSION` (el `versionName` de `android/apktool.yml`).

## Arquitectura

- **Render:** `render()` pinta `VIEWS[ui.tab]()` o la vista de arriba de `ui.stack` (`push({v:'debt', id})`, `back()`). Las vistas devuelven strings HTML. Escapa siempre el texto del usuario con `esc()`.
- **Eventos:** delegación global. `data-a="nombre"` llama a `A.nombre(el, ev)`; `data-i="nombre"` en un input llama a `I.nombre(el)`.
- **Estado:** `S` tiene `settings`, `tx`, `bill`, `debt` y `goal`. Cambia datos solo con `put(kind, rec)`, `remove(kind, id)` (marca `del: 1`), `restore()` y `putSettings(patch)`. Los cálculos usan `memo()` y se invalidan con `VER`.
- **Dinero:** los montos se guardan como número en la moneda elegida, redondeados a 2 decimales (`round2`). Muestra con `money()`, lee lo que escribe la persona con `parseMoney()` ("80.000", "1.250,50", "1,250.50"…). Cambiar de moneda no convierte montos.
- **Modelos:**
  - Movimiento `tx`: `{id, dir:'in'|'out', amt, cat, date:'AAAA-MM-DD', note, ant, late?, b?, d?, g?}`. `b` = pago fijo que lo generó, `d` = deuda abonada, `g` = meta (gasto con `cat:'ahorro'` es aporte; ingreso con `g` es retiro).
  - Pago fijo `bill`: `{id, name, amt, due, freq:'once'|'week'|'biweek'|'quin'|'month'|'year', dom?, cat, pre, dir, sub, on}`. `dir:'in'` = salario o ingreso fijo; `sub` = suscripción; `pre` = días de aviso; `dom` = día del mes original.
  - Deuda `debt`: `{id, name, who, bal0, date0, rate, min, day?}`. El saldo es `bal0` menos los abonos (`tx.d`).
  - Meta `goal`: `{id, name, target, by, emerg}`. Lo ahorrado sale de los movimientos con `g`.
  - Ajustes: `{cur, antMax, theme, rem, remH, remM, bud:{categoría: límite}, strat:'snow'|'aval', bk?, bkLater?}`.
- **Recordatorios (solo APK):** `syncReminders()` manda a Android, cada vez que cambian los datos, una línea por día con aviso de los próximos 60 días: `AAAA-MM-DD|Hoy vence: Luz ($ 110.000)`. `Rem.smali` suena una vez al día a la hora elegida, busca la línea de hoy y muestra la notificación.
- **Importar:** todo archivo pasa por `cleanBackup()` antes de tocar `S`. Si añades un campo que se muestra o se usa como clave, valídalo también en `CLEAN`.
- **Android:** el WebView inyecta `window.HermesAndroid` con `save(nombre, mime, texto)`, `bars(oscuro)`, `keepOn(encendida)`, `remind(activo, hora, minuto, líneas, '')` y `askNotify()` (responde con `window.hermesNotif(ok)`). El botón atrás llama a `window.hermesBack()`. Guardar responde con `window.hermesSaved(ok)`.

## Seguridad

Igual que Hércules: política de contenido con la huella SHA-256 del script (sin `onclick`, sin `eval`, sin scripts externos), texto escapado con `esc()`, CSV a prueba de fórmulas (`csvCell`), WebView que solo navega dentro de la app y llave de firma fuera del repositorio. Ver [SECURITY.md](../SECURITY.md).

## Reglas que no se rompen

1. **No cambies** las claves de `localStorage`: `hermes.v1` (datos sin cifrar de la versión 0.1, se migran), `hermes.v1.enc` y `hermes.vault`.
2. **No renombres ni borres ids de categorías** (`CATS_OUT`, `CATS_IN`): los movimientos los referencian. Puedes cambiar nombre, ícono o color.
3. **No cambies** el paquete Android `com.hermes.finanzas` ni la llave de firma. Con otro paquete o llave el APK nuevo no se instala encima y desinstalar borra los datos.
4. `versionCode` siempre sube; `build_apk.py --version` lo hace solo.
5. No cambies el `app: 'hermes'` de las copias exportadas.
6. No cambies los nombres `HermesAndroid`, `hermesBack`, `hermesSaved` ni `hermesNotif` sin cambiar también el smali.
7. Los cambios de datos deben ser retrocompatibles: lee con valores por defecto.

## Android (carpeta android/)

Mismo proyecto smali que Hércules, con el paquete renombrado y estos cambios:

- `Rem.smali`: el aviso ya no depende del día de la semana. Lee las líneas `AAAA-MM-DD|texto` de las SharedPreferences "hermes" y muestra la de hoy en el canal "pagos" (importancia alta). Hora por defecto: 9:00.
- `Op.smali` y `MainActivity.smali`: colores de las barras del sistema y del fondo con la paleta de Hermes.
- `res/`: nombre "Hermes", colores, ícono de notificación (moneda) e ícono adaptativo.
- `minSdk` 24, `targetSdk` 34, permisos `INTERNET`, `VIBRATE`, `POST_NOTIFICATIONS` y `RECEIVE_BOOT_COMPLETED`.

Si tocas smali: respeta `.locals`, usa firmas exactas de la API de Android y vuelve a compilar con `build_apk.py`. Un cambio nativo no está terminado hasta que alguien lo prueba en un teléfono real.

## Limitaciones conocidas

- Los recordatorios solo existen en el APK: la web no puede avisar con la página cerrada sin un servidor. Android puede retrasarlos unos minutos para ahorrar batería.
- Los avisos se calculan para 60 días: si no abres la app en dos meses, dejan de llegar hasta que la abras.
- Los datos están solo en el dispositivo; desinstalar la app los borra. Por eso existen la copia en Google Drive y el aviso en Inicio.
