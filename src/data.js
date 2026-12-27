// =====================================================================
// Datos fijos: categorías, monedas y frecuencias
// =====================================================================
// No cambies los ids de las categorías: los movimientos guardados los referencian.
// Puedes cambiar el nombre visible, el ícono o el color.
// k: tipo para la regla 50/30/20 (nec = necesidad, des = deseo, aho = ahorro)
// ant: true si sus gastos cuentan como "hormiga" por defecto
const CATS_OUT = {
  vivienda: { n: 'Vivienda', k: 'nec', c: '#3F6FB5', ic: 'home' },
  servicios: { n: 'Servicios', k: 'nec', c: '#0F8B8D', ic: 'bolt' },
  mercado: { n: 'Mercado', k: 'nec', c: '#2E8B57', ic: 'cart' },
  transporte: { n: 'Transporte', k: 'nec', c: '#7A5C3E', ic: 'bus' },
  salud: { n: 'Salud', k: 'nec', c: '#D1495B', ic: 'heart' },
  educacion: { n: 'Educación', k: 'nec', c: '#5B5EA6', ic: 'book' },
  deudas: { n: 'Pago de deudas', k: 'nec', c: '#8E3B46', ic: 'card' },
  comida: { n: 'Comida fuera', k: 'des', c: '#E07A1F', ic: 'food' },
  cafe: { n: 'Café y antojos', k: 'des', c: '#9C6644', ic: 'coffee', ant: true },
  suscripciones: { n: 'Suscripciones', k: 'des', c: '#7B4FA0', ic: 'repeat' },
  entretenimiento: { n: 'Entretenimiento', k: 'des', c: '#C2457A', ic: 'star' },
  compras: { n: 'Compras', k: 'des', c: '#B5838D', ic: 'bag' },
  regalos: { n: 'Regalos', k: 'des', c: '#E5989B', ic: 'gift' },
  mascotas: { n: 'Mascotas', k: 'nec', c: '#6D8B74', ic: 'paw' },
  ahorro: { n: 'Ahorro e inversión', k: 'aho', c: '#C9A13A', ic: 'piggy' },
  otros: { n: 'Otros gastos', k: 'des', c: '#7D8794', ic: 'dots' }
};
const CATS_IN = {
  salario: { n: 'Salario', c: '#1C8F4F', ic: 'wallet' },
  extra: { n: 'Ingreso extra', c: '#2BA36B', ic: 'plus' },
  negocio: { n: 'Negocio', c: '#3C9D9B', ic: 'bag' },
  regalo_in: { n: 'Regalo', c: '#E5989B', ic: 'gift' },
  reembolso: { n: 'Reembolso', c: '#5B8DB8', ic: 'repeat' },
  otro_in: { n: 'Otro ingreso', c: '#7D8794', ic: 'dots' }
};
const catOf = (id, dir = 'out') => (dir === 'in' ? CATS_IN[id] : CATS_OUT[id]) || CATS_OUT[id] || CATS_IN[id] || { n: 'Sin categoría', k: 'des', c: '#7D8794', ic: 'dots' };
const KIND_LABEL = { nec: 'Necesidades', des: 'Deseos', aho: 'Ahorro' };
const KIND_GOAL = { nec: 50, des: 30, aho: 20 };

// Tipos de deuda (cada uno con su ícono). No cambies los ids.
const DEBT_TYPES = {
  tc: { n: 'Tarjeta de crédito', ic: 'card', c: '#8E3B46' },
  libre: { n: 'Crédito de libre inversión', ic: 'bank', c: '#3F6FB5' },
  vehiculo: { n: 'Vehículo', ic: 'car', c: '#7A5C3E' },
  vivienda: { n: 'Vivienda', ic: 'home', c: '#0F8B8D' },
  estudio: { n: 'Estudio', ic: 'book', c: '#5B5EA6' },
  cuotas: { n: 'Compras a cuotas', ic: 'bag', c: '#B5838D' },
  persona: { n: 'Familiar o amigo', ic: 'user', c: '#E07A1F' },
  otra: { n: 'Otra deuda', ic: 'dots', c: '#7D8794' }
};
// Tipos de ahorro e inversión. inv: su valor puede subir o bajar (se puede actualizar el valor actual)
const GOAL_TYPES = {
  ahorro: { n: 'Ahorro', ic: 'piggy', c: '#C9A13A' },
  emerg: { n: 'Fondo de emergencia', ic: 'shield', c: '#1C8F4F' },
  meta: { n: 'Meta (viaje, compra…)', ic: 'target', c: '#0F766E' },
  cdt: { n: 'CDT', ic: 'bank', c: '#3F6FB5', inv: true },
  fic: { n: 'Fondo de inversión colectiva', ic: 'pie', c: '#5B5EA6', inv: true },
  acciones: { n: 'Acciones', ic: 'trend', c: '#2E8B57', inv: true },
  pension: { n: 'Pensión voluntaria', ic: 'umbrella', c: '#7B4FA0', inv: true },
  cripto: { n: 'Criptomonedas', ic: 'coin', c: '#E07A1F', inv: true },
  otra_inv: { n: 'Otra inversión', ic: 'chart', c: '#7D8794', inv: true }
};
const debtType = d => DEBT_TYPES[d && d.type] || DEBT_TYPES.otra;
const goalType = g => GOAL_TYPES[g && g.kind] || GOAL_TYPES.ahorro;

// [código, nombre, decimales]
const CURRENCIES = [
  ['COP', 'Peso colombiano', 0], ['MXN', 'Peso mexicano', 2], ['USD', 'Dólar estadounidense', 2], ['EUR', 'Euro', 2],
  ['PEN', 'Sol peruano', 2], ['CLP', 'Peso chileno', 0], ['ARS', 'Peso argentino', 2], ['BOB', 'Boliviano', 2],
  ['CRC', 'Colón costarricense', 0], ['DOP', 'Peso dominicano', 2], ['GTQ', 'Quetzal', 2], ['HNL', 'Lempira', 2],
  ['PYG', 'Guaraní', 0], ['UYU', 'Peso uruguayo', 2], ['VES', 'Bolívar', 2]
];
const CUR = Object.fromEntries(CURRENCIES.map(([c, n, d]) => [c, { n, d }]));

const FREQ = { once: 'Una vez', week: 'Semanal', biweek: 'Cada 2 semanas', quin: 'Quincenal (15 y fin de mes)', month: 'Mensual', year: 'Anual' };
const FREQ_SHORT = { once: 'una vez', week: 'cada semana', biweek: 'cada 2 semanas', quin: 'cada quincena', month: 'cada mes', year: 'cada año' };
// Veces por mes, para pasar todo a un costo mensual
const FREQ_PER_MONTH = { once: 0, week: 52 / 12, biweek: 26 / 12, quin: 2, month: 1, year: 1 / 12 };

// Plantillas rápidas para crear pagos y suscripciones
const BILL_PRESETS = [
  ['Arriendo', 'vivienda'], ['Luz', 'servicios'], ['Agua', 'servicios'], ['Gas', 'servicios'], ['Internet', 'servicios'],
  ['Celular', 'servicios'], ['Administración', 'vivienda'], ['Seguro', 'salud'], ['Colegio o universidad', 'educacion']
];
const SUB_PRESETS = ['Netflix', 'Spotify', 'Disney+', 'YouTube Premium', 'Amazon Prime', 'Max', 'iCloud', 'Google One', 'Gimnasio', 'ChatGPT'];
