// =====================================================================
// Cálculos financieros: movimientos del mes, pagos, deudas, metas y salud
// =====================================================================
const byDateDesc = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.u || 0) - (a.u || 0));
// Los aportes y retiros de un ahorro eliminado dejan de contar (Movimientos, Reportes, 50/30/20); al deshacer vuelven
const goalGone = t => !!(t.g && S.goal[t.g] && S.goal[t.g].del);
const txs = memo(() => live('tx').filter(t => !goalGone(t)).sort(byDateDesc));
const txMonth = memo(mk => { const [a, b] = monthRange(mk); return txs().filter(t => t.date >= a && t.date <= b); });
const bills = memo(() => live('bill').sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.name.localeCompare(b.name, 'es'))));
const debts = memo(() => live('debt'));
const goals = memo(() => live('goal').sort((a, b) => (a.by || '9999') < (b.by || '9999') ? -1 : 1));

// Gasto "real" del mes: todo lo que sale, menos lo que va a metas de ahorro
const isSpend = t => t.dir === 'out' && t.cat !== 'ahorro';

const monthStats = memo(mk => {
  const st = { inc: 0, out: 0, saved: 0, ant: 0, antN: 0, debtPaid: 0, debtInt: 0, byCat: {}, byKind: { nec: 0, des: 0, aho: 0 }, paid: 0, late: 0, n: 0 };
  for (const t of txMonth(mk)) {
    st.n++;
    // un retiro de una meta resta de lo ahorrado (y del ahorro en la regla 50/30/20)
    if (t.dir === 'in') { if (!t.g) st.inc += t.amt; else { st.saved -= t.amt; st.byKind.aho -= t.amt; } continue; }
    const c = catOf(t.cat);
    if (t.cat === 'ahorro') { st.saved += t.amt; st.byKind.aho += t.amt; continue; }
    st.out += t.amt;
    st.byCat[t.cat] = (st.byCat[t.cat] || 0) + t.amt;
    st.byKind[c.k || 'des'] += t.amt;
    if (t.ant) { st.ant += t.amt; st.antN++; }
    if (t.cat === 'deudas') { st.debtPaid += t.amt; st.debtInt += t.int || 0; }
    if (t.b) { st.paid++; if (t.late) st.late++; }
  }
  for (const k of Object.keys(st)) if (typeof st[k] === 'number') st[k] = round2(st[k]);
  st.byKind.aho = Math.max(0, round2(st.byKind.aho));
  st.bal = round2(st.inc - st.out - st.saved);
  st.rate = st.inc > 0 ? (st.inc - st.out) / st.inc : null; // tasa de ahorro: lo que no se gastó
  return st;
});

// ---------- pagos recurrentes ----------
// Próxima fecha después de "k" según la frecuencia. dom = día del mes original (evita que el 31 se corra al 30)
function nextDue(k, freq, dom) {
  switch (freq) {
    case 'week': return addDays(k, 7);
    case 'biweek': return addDays(k, 14);
    case 'quin': {
      const d = parseD(k), last = monthLen(d.getFullYear(), d.getMonth());
      if (d.getDate() < 15) return `${k.slice(0, 8)}15`;
      if (d.getDate() < last) return `${k.slice(0, 8)}${pad(last)}`;
      return `${shiftMonth(k.slice(0, 7), 1)}-15`;
    }
    case 'year': return addMonths(k, 12, dom);
    case 'once': return null;
    default: return addMonths(k, 1, dom);
  }
}
const activeBills = (dir = 'out') => bills().filter(b => b.on && b.dir === dir);
const overdue = () => activeBills().filter(b => b.due < today());
const upcoming = (days = 7) => activeBills().filter(b => b.due >= today() && daysBetween(today(), b.due) <= days);
const pendingIncome = () => activeBills('in').filter(b => b.due <= today());
// Costo mensual equivalente de las suscripciones activas
const subMonthly = () => round2(activeBills().filter(b => b.sub).reduce((a, b) => a + b.amt * FREQ_PER_MONTH[b.freq], 0));
const fixedMonthly = () => round2(activeBills().reduce((a, b) => a + b.amt * FREQ_PER_MONTH[b.freq], 0));
const incomeMonthly = () => round2(activeBills('in').reduce((a, b) => a + b.amt * FREQ_PER_MONTH[b.freq], 0));

// Marca un pago (o un ingreso fijo) como hecho: crea el movimiento y pasa a la próxima fecha
function payBill(b, amt = b.amt, date = today()) {
  const late = b.dir === 'out' && date > b.due ? 1 : undefined;
  const tx = put('tx', { id: uid(), dir: b.dir, amt: round2(amt), cat: b.cat, date, note: b.name, b: b.id, late, ant: false });
  const nx = nextDue(b.due, b.freq, b.dom);
  const prev = { ...b };
  if (nx) put('bill', { ...b, due: nx }); else put('bill', { ...b, on: false });
  return { tx, prev };
}
function skipBill(b) {
  const nx = nextDue(b.due, b.freq, b.dom);
  if (nx) put('bill', { ...b, due: nx }); else put('bill', { ...b, on: false });
}

// ---------- deudas ----------
// Tasa mensual: "mv" es mensual vencida; "ea" es efectiva anual (la que suelen anunciar los bancos)
const mrate = d => !(d.rate > 0) ? 0 : d.rtype === 'mv' ? d.rate / 100 : Math.pow(1 + d.rate / 100, 1 / 12) - 1;
const debtTx = memo(id => txs().filter(t => t.d === id && t.dir === 'out'));
const debtPaid = memo(id => round2(debtTx(id).reduce((a, t) => a + t.amt, 0)));         // todo lo pagado
const debtInt = memo(id => round2(debtTx(id).reduce((a, t) => a + (t.int || 0), 0)));   // de eso, intereses
const debtCap = id => round2(debtPaid(id) - debtInt(id));                               // y lo que fue a capital
// El saldo solo baja con lo que va a capital
const debtBal = d => Math.max(0, round2(d.bal0 - debtCap(d.id)));
const activeDebts = () => debts().filter(d => debtBal(d) > 0);
const paidDebts = () => debts().filter(d => debtBal(d) <= 0);
// Cuota fija (sistema francés) para pagar P en n meses con tasa mensual r
function cuotaFor(P, r, n) {
  if (!(P > 0) || !(n > 0)) return 0;
  return round2(r > 0 ? P * r / (1 - Math.pow(1 + r, -n)) : P / n);
}
// Simula los pagos: meses que faltan e intereses que se pagarían. null si la cuota no cubre los intereses.
function payoff(bal, r, pay) {
  if (bal <= 0) return { n: 0, int: 0 };
  if (!(pay > 0) || pay <= bal * r) return null;
  let n = 0, int = 0;
  while (bal > 0.005 && n < 1200) { const i = bal * r; int += i; bal = bal + i - pay; n++; }
  return { n, int: round2(int) };
}
// Interés sugerido para el próximo abono: un mes de interés sobre el saldo
const nextInterest = d => round2(debtBal(d) * mrate(d));
// Bola de nieve: menor saldo primero. Avalancha: mayor interés primero.
function debtOrder(strat = S.settings.strat) {
  const xs = activeDebts();
  return strat === 'aval' ? xs.sort((a, b) => mrate(b) - mrate(a) || debtBal(a) - debtBal(b)) : xs.sort((a, b) => debtBal(a) - debtBal(b) || mrate(b) - mrate(a));
}

// ---------- ahorros e inversiones ----------
const goalTx = memo(id => txs().filter(t => t.g === id));
const goalSaved = memo(id => round2(goalTx(id).reduce((a, t) => a + (t.dir === 'out' ? t.amt : -t.amt), 0)));
// Valor actual: el último valor que anotó la persona más lo que aportó o retiró después
function goalValue(g) {
  if (!(g.val >= 0) || !g.valD) return goalSaved(g.id);
  return round2(g.val + goalTx(g.id).filter(t => t.date > g.valD).reduce((a, t) => a + (t.dir === 'out' ? t.amt : -t.amt), 0));
}
function goalMonthly(g) {
  const left = g.target - goalValue(g);
  if (!(g.target > 0) || left <= 0 || !g.by) return null;
  const months = Math.max(1, (parseD(g.by).getFullYear() - new Date().getFullYear()) * 12 + parseD(g.by).getMonth() - new Date().getMonth());
  return round2(left / months);
}

// ---------- montos sospechosos ----------
// Avisa si un monto parece un error al digitar (un cero de más, por ejemplo)
function amountWarning(amt, { dir = 'out', cat = null, g = null } = {}) {
  if (!(amt > 0)) return null;
  const since = addDays(today(), -180);
  const xs = txs().filter(t => t.dir === dir && t.date >= since && (g ? t.g === g : !cat || t.cat === cat)).map(t => t.amt).sort((a, b) => a - b);
  if (xs.length >= 3) {
    const med = xs[Math.floor(xs.length / 2)], max = xs[xs.length - 1];
    if (amt >= med * 8 && amt > max * 2) return `Es ${fmtN(amt / med, 0)} veces lo que sueles registrar${g ? ' aquí' : cat ? ` en ${catOf(cat, dir).n}` : ''} (${money(med)}).`;
  }
  const inc = Math.max(incomeMonthly(), monthStats(mkey()).inc, monthStats(shiftMonth(mkey(), -1)).inc);
  if (inc > 0 && amt > inc * (dir === 'in' ? 3 : 1.5)) return `Es ${fmtN(amt / inc, 1)} veces tu ingreso de un mes (${money(inc)}).`;
  return null;
}

// ---------- presupuestos ----------
function budgetRows(mk) {
  const st = monthStats(mk), bud = S.settings.bud || {};
  return Object.keys(CATS_OUT).filter(k => bud[k] > 0).map(k => ({ cat: k, lim: bud[k], spent: st.byCat[k] || 0, pct: (st.byCat[k] || 0) / bud[k] }));
}

// Promedio de gasto de los últimos n meses cerrados (sin el actual)
function avgSpend(n = 3, mk = mkey()) {
  let sum = 0, k = 0;
  for (let i = 1; i <= n; i++) { const st = monthStats(shiftMonth(mk, -i)); if (st.n) { sum += st.out; k++; } }
  return k ? sum / k : 0;
}

// ---------- salud financiera (0-100) ----------
function health(mk = mkey()) {
  const st = monthStats(mk);
  const parts = [];
  // 1) Tasa de ahorro (25): 20 % o más es la meta
  const rate = st.rate;
  parts.push({ k: 'Ahorro del mes', max: 25, v: rate == null ? 0 : Math.max(0, Math.min(1, rate / 0.2)) * 25,
    tip: rate == null ? 'Registra tus ingresos para medir cuánto ahorras.' : rate >= 0.2 ? 'Ahorras el 20 % o más de lo que ganas. ¡Bien!' : 'Intenta guardar al menos el 20 % de tus ingresos.' });
  // 2) Deudas (20): pagos de deuda frente al ingreso
  const hasDebt = activeDebts().length > 0;
  const minPay = activeDebts().reduce((a, d) => a + d.min, 0);
  const dti = st.inc > 0 ? Math.max(st.debtPaid, minPay) / st.inc : (hasDebt ? 1 : 0);
  parts.push({ k: 'Deudas', max: 20, v: !hasDebt ? 20 : Math.max(0, Math.min(1, (0.4 - dti) / 0.3)) * 20,
    tip: !hasDebt ? 'No tienes deudas registradas.' : dti <= 0.1 ? 'Tus deudas pesan poco en tu ingreso.' : `Las deudas se llevan el ${fmtN(dti * 100, 0)} % de tu ingreso. Lo sano es menos del 30 %.` });
  // 3) Presupuestos (20)
  const br = budgetRows(mk);
  const okB = br.filter(r => r.pct <= 1).length;
  parts.push({ k: 'Presupuestos', max: 20, v: br.length ? okB / br.length * 20 : 10,
    tip: !br.length ? 'Define presupuestos por categoría en Metas.' : okB === br.length ? 'Vas dentro de todos tus presupuestos.' : `Te pasaste en ${plural(br.length - okB, 'presupuesto', 'presupuestos')}.` });
  // 4) Pagos a tiempo (20)
  const od = mk === mkey() ? overdue().length : 0;
  const tot = st.paid + od, bad = st.late + od;
  parts.push({ k: 'Pagos a tiempo', max: 20, v: tot ? (tot - bad) / tot * 20 : 20,
    tip: !tot ? 'Sin pagos registrados este mes.' : bad ? `${plural(bad, 'pago atrasado', 'pagos atrasados')} este mes.` : 'Pagaste todo a tiempo.' });
  // 5) Fondo de emergencia (15): 3 meses de gastos guardados
  const em = goals().filter(g => g.emerg).reduce((a, g) => a + Math.max(0, goalValue(g)), 0);
  const base = avgSpend(3, mk) || st.out;
  const months = base > 0 ? em / base : 0;
  parts.push({ k: 'Fondo de emergencia', max: 15, v: Math.max(0, Math.min(1, months / 3)) * 15,
    tip: !goals().some(g => g.emerg) ? 'En Metas, agrega un ahorro de tipo «Fondo de emergencia».' : `Cubre ${fmtN(months, 1)} meses de gastos. La meta son 3 a 6.` });
  const score = Math.round(parts.reduce((a, p) => a + p.v, 0));
  const label = score >= 80 ? 'Excelente' : score >= 60 ? 'Buena' : score >= 40 ? 'Regular' : 'Por mejorar';
  return { score, label, parts };
}

// Consejos automáticos para Inicio y Reportes
function insights(mk = mkey()) {
  const out = [], st = monthStats(mk), prev = monthStats(shiftMonth(mk, -1));
  const isCur = mk === mkey();
  // Gasto proyectado del mes en curso
  if (isCur && st.inc > 0) {
    const d = new Date().getDate(), len = monthLen(new Date().getFullYear(), new Date().getMonth());
    const proj = st.out / d * len;
    if (d >= 5 && proj > st.inc) out.push({ t: 'warn', m: `A este ritmo gastarás ${money(proj)} este mes, más de lo que ganas.` });
  }
  if (prev.ant > 0 && st.ant > prev.ant * 1.2 && st.ant - prev.ant > 0) out.push({ t: 'warn', m: `Tus gastos hormiga subieron ${fmtN((st.ant / prev.ant - 1) * 100, 0)} % frente a ${monthName(shiftMonth(mk, -1))}.` });
  if (st.ant > 0) out.push({ t: 'info', m: `En gastos hormiga llevas ${money(st.ant)}. En un año serían ${money(st.ant * 12)}.` });
  for (const r of budgetRows(mk)) {
    if (r.pct > 1) out.push({ t: 'bad', m: `Te pasaste del presupuesto de ${catOf(r.cat).n}: ${money(r.spent)} de ${money(r.lim)}.` });
    else if (r.pct >= 0.8) out.push({ t: 'warn', m: `Vas en el ${fmtN(r.pct * 100, 0)} % del presupuesto de ${catOf(r.cat).n}.` });
  }
  const sm = subMonthly();
  if (sm > 0 && st.inc > 0 && sm / st.inc > 0.1) out.push({ t: 'warn', m: `Tus suscripciones cuestan ${money(sm)} al mes (${fmtN(sm / st.inc * 100, 0)} % de tu ingreso). Revisa si usas todas.` });
  return out;
}
