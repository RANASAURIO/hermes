# Registro de cambios

## 1.0

Primera versión pública. Incluye todo lo de la 0.1 y lo siguiente.

- Ajustes → «Exportar todo a Excel»: un .xlsx con formato (resumen del mes, regla 50/30/20, patrimonio, movimientos, pagos fijos, deudas, ahorros, presupuestos y ajustes), con totales, filtros y encabezados fijos.
- Corregido: en Android la pantalla dejaba de desplazarse con el dedo en páginas largas (Ajustes, Metas).
- Corregido: al eliminar un ahorro, sus aportes seguían contando en la regla 50/30/20. Ahora dejan de contar (y vuelven con «Deshacer»).
- Campos numéricos: solo aceptan números, ponen los puntos de miles al escribir y tienen tope de largo. La tasa de interés muestra el símbolo %.
- Aviso antes de guardar un monto que parece un error al digitar (por ejemplo, un cero de más).
- Deudas con tipo e ícono (tarjeta, vehículo, vivienda, estudio…), tasa efectiva anual o mensual, plazo y cuota calculada.
- Cada abono se divide en intereses y capital; el saldo solo baja con lo que va a capital. Proyección de intereses por pagar.
- Las deudas terminadas pasan a «Deudas pagadas».
- Metas pasa a «Ahorros e inversiones»: ahorro sin meta, fondo de emergencia, CDT, fondos de inversión colectiva, acciones, pensión voluntaria, criptomonedas. Las inversiones guardan su valor actual y muestran la ganancia.
- Detalle de cada ahorro con sus aportes, que se pueden corregir o eliminar.
- Corregido: un retiro no descontaba el ahorro en la regla 50/30/20.
- La web publicada es ahora una demostración: abre con datos de ejemplo, no guarda nada permanente y se reinicia al cerrar la página. Ya no se instala como app web.
- Android: los datos se guardan cifrados (AES-256) y se abren con un PIN de 6 dígitos, protegido además por el Android Keystore. Código de recuperación para entrar si se olvida el PIN, esperas tras 5 intentos fallidos y bloqueo automático al salir más de un minuto. En Ajustes: cambiar PIN, nuevo código y bloquear ahora.
- Seguridad: los datos guardados se revisan al abrir, la app no funciona dentro de otra página, registros sin prototipo y, en Android, sin capturas de pantalla ni vista previa en apps recientes.

## 0.1

Primera versión (borrador para revisión).

- Movimientos de ingresos y gastos por mes, con búsqueda, filtros y deshacer.
- Gastos hormiga automáticos según categoría o monto, con proyección anual.
- Salario e ingresos fijos (mensual, quincenal, semanal), pagos fijos y suscripciones con plantillas.
- Recordatorios de pagos en Android, antes del vencimiento y el mismo día.
- Deudas con abonos, bola de nieve, avalancha y fecha estimada de pago.
- Metas de ahorro con aportes, retiros y fondo de emergencia.
- Presupuesto por categoría y regla 50/30/20.
- Reportes mensuales con salud financiera de 0 a 100 y recomendaciones.
- Copias de seguridad en Google Drive, importar y exportar a CSV. Tema claro y oscuro, 15 monedas.
