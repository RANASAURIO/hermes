// =====================================================================
// Demostración web: datos de ejemplo de 4 meses (también los usan las pruebas automáticas)
// Las fechas son relativas a hoy, así que siempre hay un mes en curso con datos.
// =====================================================================
function demoSeed() {
  const pad = n => String(n).padStart(2, '0');
  const dk = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const now = new Date();
  const day = (mBack, d) => { const x = new Date(now.getFullYear(), now.getMonth() - mBack, 1); x.setDate(Math.min(d, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return x; };
  const tx = {}, bill = {}, debt = {}, goal = {};
  let n = 0;
  const add = (o) => { const id = 't' + (++n); tx[id] = { id, u: 1, ant: false, note: '', ...o }; };
  let rnd = 7;
  const r = () => { rnd = (rnd * 9301 + 49297) % 233280; return rnd / 233280; };
  for (let m = 3; m >= 0; m--) {
    const last = m === 0 ? now.getDate() : 28;
    add({ dir: 'in', amt: 3500000, cat: 'salario', date: dk(day(m, 1)), note: 'Salario', b: 'b-sal' });
    add({ dir: 'out', amt: 1200000, cat: 'vivienda', date: dk(day(m, 2)), note: 'Arriendo', b: 'b-arr' });
    add({ dir: 'out', amt: 95000 + Math.round(r() * 30000), cat: 'servicios', date: dk(day(m, 8)), note: 'Luz', b: 'b-luz', late: m === 1 ? 1 : undefined });
    add({ dir: 'out', amt: 89900, cat: 'servicios', date: dk(day(m, 10)), note: 'Internet', b: 'b-int' });
    add({ dir: 'out', amt: 44900, cat: 'suscripciones', date: dk(day(m, 12)), note: 'Netflix', b: 's-net' });
    add({ dir: 'out', amt: 250000, cat: 'deudas', date: dk(day(m, 15)), note: 'Tarjeta Visa', d: 'd-tc' });
    add({ dir: 'out', amt: 200000, cat: 'ahorro', date: dk(day(m, 3)), note: 'Fondo de emergencia', g: 'g-em' });
    for (let d = 1; d <= last; d += 3) {
      add({ dir: 'out', amt: Math.round(4000 + r() * 9000), cat: 'cafe', date: dk(day(m, d)), note: 'Café', ant: true });
      if (d % 2) add({ dir: 'out', amt: Math.round(60000 + r() * 90000), cat: 'mercado', date: dk(day(m, d)), note: 'Mercado' });
      if (d % 4 === 1) add({ dir: 'out', amt: Math.round(30000 + r() * 50000), cat: 'comida', date: dk(day(m, d)), note: 'Almuerzo' });
      add({ dir: 'out', amt: Math.round(2950 * (1 + (d % 2))), cat: 'transporte', date: dk(day(m, d)), note: 'Bus' });
    }
  }
  const next = (d) => { const x = new Date(now.getFullYear(), now.getMonth(), d); if (x < new Date(now.getFullYear(), now.getMonth(), now.getDate())) x.setMonth(x.getMonth() + 1); return dk(x); };
  bill['b-sal'] = { id: 'b-sal', u: 1, name: 'Salario', amt: 3500000, due: next(1), freq: 'month', dom: 1, cat: 'salario', pre: 0, dir: 'in', sub: false, on: true };
  bill['b-arr'] = { id: 'b-arr', u: 1, name: 'Arriendo', amt: 1200000, due: next(2), freq: 'month', dom: 2, cat: 'vivienda', pre: 3, dir: 'out', sub: false, on: true };
  bill['b-luz'] = { id: 'b-luz', u: 1, name: 'Luz', amt: 110000, due: dk(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 2)), freq: 'month', cat: 'servicios', pre: 3, dir: 'out', sub: false, on: true };
  bill['b-int'] = { id: 'b-int', u: 1, name: 'Internet', amt: 89900, due: dk(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 3)), freq: 'month', cat: 'servicios', pre: 3, dir: 'out', sub: false, on: true };
  bill['s-net'] = { id: 's-net', u: 1, name: 'Netflix', amt: 44900, due: next(12), freq: 'month', dom: 12, cat: 'suscripciones', pre: 1, dir: 'out', sub: true, on: true };
  bill['s-spo'] = { id: 's-spo', u: 1, name: 'Spotify', amt: 26900, due: next(20), freq: 'month', dom: 20, cat: 'suscripciones', pre: 1, dir: 'out', sub: true, on: true };
  bill['s-gym'] = { id: 's-gym', u: 1, name: 'Gimnasio', amt: 120000, due: next(5), freq: 'month', dom: 5, cat: 'suscripciones', pre: 1, dir: 'out', sub: true, on: false };
  const start = dk(day(3, 1));
  debt['d-tc'] = { id: 'd-tc', u: 1, type: 'tc', name: 'Tarjeta Visa', who: 'Banco', bal0: 4200000, rate: 28.5, rtype: 'ea', min: 250000, day: 15, date0: start };
  debt['d-moto'] = { id: 'd-moto', u: 1, type: 'vehiculo', name: 'Préstamo moto', who: 'Financiera', bal0: 2800000, rate: 1.5, rtype: 'mv', term: 24, min: 139800, day: 25, date0: start };
  debt['d-cel'] = { id: 'd-cel', u: 1, type: 'cuotas', name: 'Celular', who: 'Tienda', bal0: 300000, rate: 0, rtype: 'ea', min: 100000, date0: start };
  for (let m = 3; m >= 1; m--) add({ dir: 'out', amt: 100000, cat: 'deudas', date: dk(day(m, 20)), note: 'Celular', d: 'd-cel' });
  goal['g-em'] = { id: 'g-em', u: 1, name: 'Fondo de emergencia', target: 6000000, by: dk(new Date(now.getFullYear() + 1, now.getMonth(), 1)), emerg: true };
  goal['g-viaje'] = { id: 'g-viaje', u: 1, kind: 'meta', name: 'Viaje a la costa', target: 2000000, by: '' };
  goal['g-cdt'] = { id: 'g-cdt', u: 1, kind: 'cdt', name: 'CDT Bancolombia', target: 0, by: dk(new Date(now.getFullYear() + 1, now.getMonth(), 10)), val: 5150000, valD: dk(day(1, 28)) };
  add({ dir: 'out', amt: 5000000, cat: 'ahorro', date: dk(day(3, 5)), note: 'CDT Bancolombia', g: 'g-cdt' });
  const settings = { cur: 'COP', antMax: 15000, theme: 'auto', rem: true, remH: 9, remM: 0, bud: { comida: 300000, cafe: 100000, mercado: 900000 }, strat: 'snow', u: 1 };
  return { settings, tx, bill, debt, goal };
}
if (typeof module !== 'undefined') module.exports = demoSeed;
