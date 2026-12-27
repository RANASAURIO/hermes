# Hermes

**Tus finanzas personales, libres y sin anuncios.** Registra tus ingresos y gastos, descubre cuánto se te va en gastos hormiga, controla tus suscripciones y deudas, ahorra para tus metas y recibe un aviso antes de que venza cada pago. Todo en español y sin crear cuentas: tus datos son tuyos.

La app es para Android (APK): tus datos quedan cifrados en el teléfono y se abren con un PIN. La página web es una demostración con datos de ejemplo para ver cómo funciona; no guarda nada y se reinicia al cerrarla.

> **Versión 1.0.** Descarga el APK en [*Releases*](../../releases/latest). Los cambios de cada versión están en [CHANGELOG.md](CHANGELOG.md).

## Qué puedes hacer

- **Movimientos:** registra gastos e ingresos en segundos, con categoría, fecha y nota. Busca y filtra por mes.
- **Gastos hormiga:** los gastos pequeños (café, antojos, transporte) se marcan solos y ves cuánto suman al mes y al año.
- **Salario e ingresos fijos:** mensual, quincenal (15 y fin de mes) o semanal. Un toque en **Recibir** y queda registrado.
- **Pagos fijos y facturas:** arriendo, servicios, cuotas. Con plantillas, fecha de vencimiento y aviso antes de que venza.
- **Suscripciones:** Netflix, Spotify, gimnasio… con su costo mensual y anual. Pausa, cancela u omite un cobro.
- **Deudas:** saldo, interés, cuota mínima y abonos. Estrategias **bola de nieve** y **avalancha**, y cuándo terminas de pagar.
- **Metas de ahorro:** cuánto llevas, cuánto aportar al mes para llegar a tiempo y tu fondo de emergencia.
- **Presupuesto:** límite mensual por categoría, avisos al 80 % y al pasarte, y la regla 50/30/20.
- **Reportes mensuales:** ingresos, gastos, tasa de ahorro, en qué se fue el dinero, comparación con el mes anterior, 6 meses de historia, indicadores y un **puntaje de salud financiera** de 0 a 100 con recomendaciones.
- **Recordatorios (Android):** una notificación antes de cada vencimiento y el mismo día, aunque la app esté cerrada.
- **Exportar a Excel:** un archivo `.xlsx` con formato que trae el resumen del mes, la regla 50/30/20, tu patrimonio, movimientos, pagos fijos, deudas, ahorros, presupuestos y ajustes. También exportación de movimientos a CSV.
- **Copias de seguridad** en Google Drive para pasar tus datos a otro teléfono. Tema claro y oscuro, 15 monedas.

## Privacidad

Hermes no tiene servidores, no pide cuentas, no muestra anuncios y no rastrea nada. Tus datos se guardan solo en tu teléfono, cifrados (AES-256) con tu PIN y una llave del Android Keystore; si olvidas el PIN, entras con tu código de recuperación. La única conexión a internet es para descargar las fuentes tipográficas; sin conexión, la app usa las del sistema.

## Instalar

- **Android:** descarga `Hermes.apk` de la sección [*Releases*](../../releases/latest) y ábrelo en tu teléfono. Android te pedirá permitir la instalación desde esa fuente. Las versiones nuevas se instalan encima sin perder tus datos.
- **Demostración web:** abre [ranasaurio.github.io/hermes](https://ranasaurio.github.io/hermes/) para probar la app con datos de ejemplo. No guarda nada: al cerrar la página vuelve a empezar. Desde allí también puedes descargar el APK.

## Construir desde el código

Necesitas Python 3.10+ con Pillow. Para el APK, también Java JDK 17+.

```
pip install pillow
python build.py                                    # genera la app web en pwa/ y la del APK en apk/
python -m http.server 8765 --directory pwa         # ábrela en http://localhost:8765
```

El APK, las pruebas, tu llave de firma y cómo publicar una versión están en [CONTRIBUTING.md](CONTRIBUTING.md). Cómo está hecho el código, en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

## Proyecto hermano

Hermes usa la misma arquitectura que [Hércules](https://github.com/RANASAURIO/hercules), el registro de gym: una sola página web sin dependencias, empaquetada como demostración web y como APK con apktool.

## Licencia

Copyright © 2026 RANASAURIO.

Hermes es software libre: puedes usarlo, estudiarlo, modificarlo y compartirlo bajo los términos de la [Licencia Pública General de GNU, versión 3](LICENSE) (GPL-3.0).

Las fuentes Barlow, Barlow Condensed y Cinzel se cargan de Google Fonts y tienen su propia licencia (SIL Open Font License).
