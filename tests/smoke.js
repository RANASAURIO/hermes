// Pruebas rápidas de Hermes con Playwright (Chromium sin ventana).
// Uso:  cd tests && npm install && npx playwright install chromium && npm test
// Antes: python build.py  (genera pwa/ y apk/)
const fs = require('fs');
const http = require('http');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');
const seed = require('./seed.js');

const ROOT = path.resolve(__dirname, '..');
let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? '✔' : '✘'} ${msg}`); if (!cond) fails++; };

// Servidor local para la app web (pwa/), como cuando se publica
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
function serve() {
  // /apk/... sirve la versión de Android (en file:// Chromium a veces pierde localStorage al recargar)
  const srv = http.createServer((req, res) => {
    let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
    let dir = path.join(ROOT, 'pwa');
    if (rel.startsWith('apk/')) { dir = path.join(ROOT, 'apk'); rel = rel.slice(4) || 'index.html'; }
    const file = path.join(dir, rel);
    if (!file.startsWith(dir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

// APK: la primera vez se crea el PIN y se confirma el código de recuperación
const PIN = '258014';
async function typePin(page, pin) {
  try { await page.waitForSelector('#lock .lk-pad', { timeout: 8000 }); }
  catch (e) { throw new Error('No aparece el teclado del PIN. Pantalla: ' + await page.evaluate(() => document.body.innerText.slice(0, 300))); }
  for (const k of pin) await page.click(`#lock .lk-pad [data-k="${k}"]`);
  await page.waitForTimeout(60);
}
async function apkSetup(page, pin = PIN) {
  await page.click('#lock .lk-go');
  await typePin(page, pin);
  await page.waitForSelector('#lock h2:has-text("Repite el PIN")');
  await typePin(page, pin);
  await page.waitForSelector('#lock .lk-code');
  const code = (await page.textContent('#lock .lk-code')).trim();
  await page.click('#lock .lk-next');
  await page.fill('#lock .lk-last', code.slice(-5));
  await page.click('#lock .lk-ok');
  await page.waitForSelector('#lock', { state: 'detached' });
  return code;
}

async function open(browser, { url, data = null, init = null, dark = false, setup = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, isMobile: true, hasTouch: true, locale: 'es-CO', timezoneId: 'America/Bogota', serviceWorkers: 'block', colorScheme: dark ? 'dark' : 'light' });
  await ctx.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI)); });
  if (init) await ctx.addInitScript(init);
  // web (demostración): los datos van en la pestaña · APK: datos de una versión anterior sin cifrar, que se cifran al crear el PIN
  if (data) await ctx.addInitScript(([d, apk]) => {
    // (en file:// el navegador puede perder sessionStorage al recargar: para el APK la marca va en localStorage)
    if (apk) { if (localStorage.getItem('__t')) return; localStorage.clear(); localStorage.setItem('__t', '1'); localStorage.setItem('hermes.v1', d); return; }
    if (sessionStorage.getItem('s')) return;
    sessionStorage.setItem('s', '1');
    sessionStorage.setItem('hermes.demo', d);
  }, [data, /apk\/index\.html/.test(url)]);
  const page = await ctx.newPage();
  page.errs = [];
  page.on('pageerror', e => page.errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_|fonts/.test(m.text())) page.errs.push(m.text()); });
  await page.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
  await page.goto(url);
  await page.waitForTimeout(2200); // pantalla de carga
  if (setup && /apk\/index\.html/.test(url)) page.code = await apkSetup(page);
  return { ctx, page };
}

(async () => {
  const srv = await serve();
  const WEB = `http://127.0.0.1:${srv.address().port}/`;
  const APK = WEB + 'apk/index.html';
  const browser = await chromium.launch();

  // 1) Cálculos: montos, fechas y recurrencias
  {
    const { ctx, page } = await open(browser, { url: WEB });
    const r = await page.evaluate(() => ({
      cop: ['80.000', '80000', '1.250.000', '12,5', '$ 4.500'].map(parseMoney),
      usd: (() => { S.settings.cur = 'USD'; const v = ['12,50', '12.50', '1.234,56', '1,234.56', '1.500'].map(parseMoney); S.settings.cur = 'COP'; return v; })(),
      month31: [nextDue('2025-01-31', 'month', 31), nextDue('2025-02-28', 'month', 31), nextDue('2025-03-31', 'month', 31)],
      quin: [nextDue('2025-02-03', 'quin'), nextDue('2025-02-15', 'quin'), nextDue('2025-02-28', 'quin')],
      year: nextDue('2024-02-29', 'year', 29), once: nextDue('2025-01-01', 'once'),
      payoff: [payoff(1000, 0, 100), payoff(1000, 0.02, 10), payoff(0, 0.01, 10), payoff(1000, 0.01, 100)],
      cuota: cuotaFor(1000000, 0.015, 24), ea: +mrate({ rate: 26.82, rtype: 'ea' }).toFixed(4),
      typing: ['1234567', '12a$b3', '000450', '9'.repeat(20)].map(v => fmtTyping(v, 0)).concat([fmtTyping('1234,567', 2), fmtPct('28.5x%'), fmtPct('12345')]),
      money: money(1234567), neg: money(-5000)
    }));
    ok(JSON.stringify(r.cop) === JSON.stringify([80000, 80000, 1250000, 13, 4500]), `montos en pesos: ${r.cop.join(', ')}`);
    ok(JSON.stringify(r.usd) === JSON.stringify([12.5, 12.5, 1234.56, 1234.56, 1500]), `montos en dólares: ${r.usd.join(', ')}`);
    ok(r.month31.join() === '2025-02-28,2025-03-31,2025-04-30', `mensual el día 31 no se corre: ${r.month31.join(', ')}`);
    ok(r.quin.join() === '2025-02-15,2025-02-28,2025-03-15', `quincenal 15 y fin de mes: ${r.quin.join(', ')}`);
    ok(r.year === '2025-02-28' && r.once === null, 'anual y pago único');
    ok(r.payoff[0].n === 10 && r.payoff[0].int === 0 && r.payoff[1] === null && r.payoff[2].n === 0 && r.payoff[3].n === 11 && r.payoff[3].int > 50, `meses e intereses para pagar una deuda: ${JSON.stringify(r.payoff)}`);
    ok(Math.round(r.cuota) === 49924 && r.ea === 0.02, `cuota fija ${r.cuota} y tasa E.A. a mensual ${r.ea}`);
    ok(JSON.stringify(r.typing) === JSON.stringify(['1.234.567', '123', '450', '9.999.999.999.999', '1.234,56', '28,5', '123']), `formato al escribir: ${r.typing.join(' | ')}`);
    ok(/1\.234\.567/.test(r.money) && r.neg.startsWith('−'), `formato de dinero: ${r.money}, ${r.neg}`);
    await ctx.close();
  }

  // 2) Navegación por todas las pantallas, en la web y en el APK, tema claro y oscuro
  for (const [name, url, dark] of [['web', WEB, false], ['APK', APK, false], ['web oscuro', WEB, true]]) {
    const { ctx, page } = await open(browser, { url, data: seed(), dark });
    const bad = [];
    for (const tab of ['home', 'moves', 'pays', 'goals', 'reports']) {
      await page.click(`.tab[data-tab="${tab}"]`); await page.waitForTimeout(120);
      const r = await page.evaluate(() => ({ fail: /Algo falló/.test(document.body.innerText), nan: /NaN|undefined/.test(document.querySelector('#view').innerText), wide: document.documentElement.scrollWidth > innerWidth + 1 }));
      if (r.fail || r.nan || r.wide) bad.push(`${tab}${r.fail ? ' (falló)' : ''}${r.nan ? ' (NaN/undefined)' : ''}${r.wide ? ' (más ancha que la pantalla)' : ''}`);
    }
    for (const k of ['subs', 'inc', 'debts']) {
      await page.click('.tab[data-tab="pays"]'); await page.click(`[data-a="pays-tab"][data-k="${k}"]`); await page.waitForTimeout(80);
      if (await page.evaluate(() => /Algo falló|NaN|undefined/.test(document.querySelector('#view').innerText))) bad.push('pagos/' + k);
    }
    await page.click('[data-a="debt-open"]'); await page.waitForTimeout(80);
    if (await page.evaluate(() => /Algo falló|NaN|undefined/.test(document.querySelector('#view').innerText))) bad.push('detalle de deuda');
    await page.click('.tab[data-tab="goals"]'); await page.click('[data-a="goal-open"]'); await page.waitForTimeout(80);
    if (await page.evaluate(() => /Algo falló|NaN|undefined/.test(document.querySelector('#view').innerText))) bad.push('detalle de ahorro');
    await page.evaluate(() => push({ v: 'settings' })); await page.waitForTimeout(80);
    if (await page.evaluate(() => /Algo falló|NaN|undefined/.test(document.querySelector('#view').innerText))) bad.push('ajustes');
    const csp = await page.evaluate(() => window.__csp);
    ok(!bad.length, `${name}: todas las pantallas se muestran bien ${bad.join(', ')}`);
    ok(!page.errs.length, `${name}: sin errores de JavaScript ${page.errs.join(' | ')}`);
    ok(!csp.length, `${name}: la política de seguridad no bloquea nada ${csp.join(', ')}`);
    await ctx.close();
  }

  // 3) Flujo completo: registrar un gasto, pagar una factura, abonar a una deuda y aportar a una meta
  {
    const { ctx, page } = await open(browser, { url: WEB, data: seed() });
    const before = await page.evaluate(() => ({ n: live('tx').length, out: monthStats(mkey()).out }));
    await page.click('#fab');
    await page.fill('.tx-amt', '12.000');
    await page.click('[data-cat="cafe"]');
    await page.fill('.tx-note', 'Empanada');
    await page.click('.tx-ok');
    await page.waitForTimeout(200);
    const t = await page.evaluate(() => { const x = txs().find(t => t.note === 'Empanada'); return x && { amt: x.amt, ant: x.ant, cat: x.cat }; });
    ok(t && t.amt === 12000 && t.ant && t.cat === 'cafe', `gasto registrado y marcado como hormiga ${JSON.stringify(t)}`);
    const luz = await page.evaluate(() => S.bill['b-luz'].due);
    await page.click('[data-a="pay"][data-id="b-luz"]');
    await page.click('.p-ok');
    await page.waitForTimeout(200);
    const paid = await page.evaluate(() => ({ due: S.bill['b-luz'].due, tx: txs().find(t => t.b === 'b-luz' && t.date === today()) }));
    ok(paid.due > luz && paid.tx && paid.tx.late === 1, `pagar la luz atrasada: nueva fecha ${paid.due} y queda marcada como atrasada`);
    const bal0 = await page.evaluate(() => debtBal(S.debt['d-moto']));
    await page.evaluate(() => debtPaySheet(S.debt['d-moto']));
    await page.fill('.dp-amt', '300.000'); await page.click('.dp-ok'); await page.waitForTimeout(150);
    const ab = await page.evaluate(b => { const t = txs().find(t => t.d === 'd-moto' && t.amt === 300000); return { int: t && t.int, exp: Math.round(b * 0.015), drop: b - debtBal(S.debt['d-moto']) }; }, bal0);
    ok(ab.int === ab.exp && ab.drop === 300000 - ab.int, `el abono se divide en intereses (${ab.int}) y capital (${ab.drop})`);
    const g0 = await page.evaluate(() => goalSaved('g-viaje'));
    await page.evaluate(() => goalMoveSheet(S.goal['g-viaje']));
    await page.fill('.gm-amt', '50000'); await page.click('.gm-ok'); await page.waitForTimeout(150);
    ok(await page.evaluate(g => goalSaved('g-viaje') === g + 50000, g0), 'el aporte suma a la meta');
    const after = await page.evaluate(() => ({ n: live('tx').length, out: monthStats(mkey()).out, saved: JSON.parse(sessionStorage.getItem('hermes.demo')).tx }));
    ok(after.n === before.n + 4, `se guardaron 4 movimientos nuevos (${after.n - before.n})`);
    ok(Math.round(after.out - before.out) === 12000 + paid.tx.amt + 300000, 'los gastos del mes suman el gasto, el pago y el abono (el ahorro no cuenta como gasto)');
    ok(Object.keys(after.saved).length === after.n, 'todo queda guardado en la pestaña de la demostración');
    // Deshacer al borrar
    await page.evaluate(() => deleteTx(txs().find(t => t.note === 'Empanada').id));
    await page.waitForTimeout(100);
    await page.click('.toast button'); await page.waitForTimeout(100);
    ok(await page.evaluate(() => !!txs().find(t => t.note === 'Empanada')), 'borrar y deshacer recupera el movimiento');
    ok(!page.errs.length, `flujo sin errores ${page.errs.join(' | ')}`);
    await ctx.close();
  }

  // 3b) Campos numéricos, montos sospechosos, retiros y deudas pagadas
  {
    const { ctx, page } = await open(browser, { url: WEB, data: seed() });
    await page.click('#fab');
    await page.locator('.tx-amt').pressSequentially('12a.b$345%6');
    ok(await page.inputValue('.tx-amt') === '123.456', `el monto no acepta letras ni símbolos y se le ponen los puntos: ${await page.inputValue('.tx-amt')}`);
    await page.fill('.tx-amt', ''); await page.locator('.tx-amt').pressSequentially('90000000');
    await page.click('.tx-ok'); await page.waitForTimeout(150);
    ok(await page.evaluate(() => /es correcto/.test(document.body.innerText)), 'un monto fuera de lo normal pide confirmación');
    await page.click('[data-r="0"]'); await page.waitForTimeout(80);
    ok(await page.evaluate(() => !txs().some(t => t.amt === 90000000) && !!document.querySelector('.tx-amt')), 'al corregir no se guarda y vuelve al formulario');
    await page.evaluate(() => closeSheet());
    // aporte con un cero de más, retiro y la regla 50/30/20
    await page.evaluate(() => { put('tx', { id: 'gx', dir: 'out', amt: 20000000, cat: 'ahorro', date: today(), note: 'Viaje', g: 'g-viaje', ant: false }); });
    const aho1 = await page.evaluate(() => monthStats(mkey()).byKind.aho);
    await page.evaluate(() => { put('tx', { id: 'gy', dir: 'in', amt: 18000000, cat: 'otro_in', date: today(), note: 'Retiro', g: 'g-viaje', ant: false }); });
    const aho2 = await page.evaluate(() => monthStats(mkey()).byKind.aho);
    ok(aho1 - aho2 === 18000000, 'un retiro descuenta el ahorro de la regla 50/30/20');
    await page.evaluate(() => { remove('tx', 'gx'); remove('tx', 'gy'); txSheet({ tx: txs().find(t => t.g === 'g-em') }); });
    ok(await page.evaluate(() => !document.querySelector('.scrim [data-cat]') && /Aporte a/.test(document.querySelector('.scrim').innerText)), 'un aporte se puede corregir sin cambiar su categoría');
    await page.evaluate(() => closeSheet());
    // tasa en porcentaje y día de pago solo con números
    await page.evaluate(() => debtSheet());
    await page.locator('.d-rate').pressSequentially('2a8.5%9'); await page.locator('.d-day').pressSequentially('4x5');
    ok(await page.inputValue('.d-rate') === '28,59' && await page.inputValue('.d-day') === '31', `tasa ${await page.inputValue('.d-rate')} y día ${await page.inputValue('.d-day')}`);
    await page.click('[data-type="vehiculo"]'); await page.fill('.d-bal', '1.000.000'); await page.fill('.d-rate', '1,5'); await page.click('[data-seg="rtype"][data-v="mv"]');
    await page.locator('.d-term').pressSequentially('24'); await page.waitForTimeout(50);
    ok(await page.inputValue('.d-min') === '49.924', `la cuota se calcula con el plazo: ${await page.inputValue('.d-min')}`);
    await page.click('.d-ok'); await page.waitForTimeout(100);
    ok(await page.evaluate(() => debts().some(d => d.type === 'vehiculo' && d.term === 24 && d.rtype === 'mv' && d.min === 49924)), 'la deuda guarda tipo, plazo y tasa mensual');
    await page.click('.tab[data-tab="pays"]'); await page.click('[data-a="pays-tab"][data-k="debts"]'); await page.waitForTimeout(80);
    ok(await page.evaluate(() => /Deudas pagadas/.test(document.body.innerText) && document.querySelector('.group.dim').innerText.includes('Celular')), 'las deudas terminadas pasan a «Deudas pagadas»');
    // inversión con valor actual
    ok(await page.evaluate(() => goalValue(S.goal['g-cdt']) === 5150000), 'una inversión muestra su valor actual');
    ok(!page.errs.length, `sin errores ${page.errs.join(' | ')}`);
    await ctx.close();
  }

  // 3c) Seguridad: datos alterados en el teléfono y la app dentro de otra página
  {
    const evil = JSON.stringify({ settings: { cur: '<b>', theme: 'x', antMax: 'mucho' }, tx: { a: { id: 'a', dir: 'out', amt: 1000, cat: 'cafe', date: '2025-01-02' }, b: { id: '__proto__', dir: 'out', amt: 1, date: '2025-01-01' }, c: { id: 'c', dir: 'out', amt: -5, date: '2025-01-01' }, d: { id: 'd"><img src=x onerror=alert(1)>', dir: 'out', amt: 5, date: '2025-01-01' } }, goal: [{ id: 'g1', name: '<script>', target: 'x' }] });
    const { ctx, page } = await open(browser, { url: WEB, data: evil });
    const r = await page.evaluate(() => ({ n: Object.keys(S.tx).length, cur: S.settings.cur, theme: S.settings.theme, g: S.goal.g1 && S.goal.g1.target, proto: Object.getPrototypeOf(S.tx) }));
    ok(r.n === 1 && r.cur === 'COP' && r.theme === 'auto' && r.g === 0 && r.proto === null, 'lo guardado en el teléfono se revisa al abrir y descarta lo inválido');
    ok(!page.errs.length, `sin errores con datos alterados ${page.errs.join(' | ')}`);
    await ctx.close();
    const ctx2 = await browser.newContext();
    const p2 = await ctx2.newPage();
    // dos sitios distintos: uno ajeno que intenta mostrar la app dentro de un iframe
    await p2.route('http://app.test/', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(ROOT, 'pwa', 'index.html'), 'utf8') }));
    await p2.route('http://evil.test/', r => r.fulfill({ contentType: 'text/html', body: '<iframe src="http://app.test/" width="400" height="600"></iframe>' }));
    await p2.goto('http://evil.test/'); await p2.waitForTimeout(1500);
    const txt = await p2.frames()[1].evaluate(() => document.body.innerText);
    ok(/abre Hermes directamente/.test(txt), 'no funciona dentro de otra página (clickjacking)');
    await ctx2.close();
  }

  // 4) Crear pagos desde cero, sin datos
  {
    const { ctx, page } = await open(browser, { url: WEB, data: '{"settings":{}}' });
    ok(await page.evaluate(() => /Empieza en 3 pasos/.test(document.body.innerText)), 'Inicio vacío muestra los primeros pasos');
    await page.click('[data-a="new-bill"][data-k="bill"]');
    await page.click('[data-pre="Internet"]');
    await page.fill('.b-amt', '89.900');
    await page.click('.b-ok'); await page.waitForTimeout(150);
    const b = await page.evaluate(() => bills()[0]);
    ok(b && b.name === 'Internet' && b.amt === 89900 && b.cat === 'servicios' && b.on, 'crear un pago fijo con plantilla');
    await page.evaluate(() => billSheet({ kind: 'sub' }));
    await page.click('[data-pre="Spotify"]'); await page.fill('.b-amt', '26900'); await page.click('.b-ok'); await page.waitForTimeout(150);
    ok(await page.evaluate(() => subMonthly() === 26900), 'la suscripción suma al costo mensual');
    ok(!page.errs.length, `sin errores ${page.errs.join(' | ')}`);
    await ctx.close();
  }

  // 5) Copias de seguridad: exportar, limpiar e importar; rechaza archivos peligrosos
  {
    const { ctx, page } = await open(browser, { url: WEB, data: seed() });
    const r = await page.evaluate(() => {
      const out = exportData();
      const c = cleanBackup(JSON.parse(JSON.stringify(out)));
      const evil = cleanBackup({ app: 'hermes', tx: [{ id: '__proto__', dir: 'out', amt: 1, date: '2025-01-01' }, { id: 'x1', dir: 'out', amt: 'mucho', date: '2025-01-01' }, { id: 'x2', dir: 'out', amt: 5, cat: '<img src=x>', date: '2025-01-01' }], settings: { cur: 'XXX', bud: { '__proto__': 5, cafe: 100 } } });
      const other = cleanBackup({ app: 'hierro', wo: [] });
      return { n: out.tx.length, cn: c && c.tx.length, skipped: c && c.skipped, evil: evil && { n: evil.tx.length, cat: evil.tx[0] && evil.tx[0].cat, skipped: evil.skipped, cur: evil.settings.cur, bud: evil.settings.bud }, other };
    });
    ok(r.cn === r.n && r.skipped === 0, `la copia exportada se puede importar completa (${r.n} movimientos)`);
    ok(r.evil && r.evil.n === 1 && r.evil.cat === 'otros' && r.evil.skipped === 2 && r.evil.cur === undefined && JSON.stringify(r.evil.bud) === '{"cafe":100}', 'una copia dañada o maliciosa se limpia');
    ok(r.other === null, 'rechaza copias de otras apps');
    // Importar combinando no duplica
    const n2 = await page.evaluate(() => { const j = cleanBackup(exportData()); importData(j, false); return live('tx').length; });
    ok(n2 === r.n, 'importar la misma copia no duplica movimientos');
    await ctx.close();
  }

  // 6) APK: recordatorios que se mandan a Android y botón atrás
  {
    const init = () => {
      window.__rem = null; window.__saved = null;
      window.HermesAndroid = { remind: (on, h, m, t, d) => { window.__rem = { on, h, m, t }; }, save: (n, mime, txt) => { window.__saved = { n, mime, len: txt.length }; }, bars: () => {}, askNotify: () => {} };
    };
    const { ctx, page } = await open(browser, { url: APK, data: seed(), init });
    await page.waitForTimeout(500);
    const rem = await page.evaluate(() => window.__rem);
    const lines = rem ? rem.t.split('\n') : [];
    const todayK = await page.evaluate(() => today());
    ok(rem && rem.on && rem.h === 9 && rem.m === 0, 'recordatorios activos a las 9:00');
    ok(lines.length > 0 && lines.every(l => /^\d{4}-\d{2}-\d{2}\|[^|\n]+$/.test(l)), `${lines.length} avisos con formato AAAA-MM-DD|texto`);
    ok(lines.some(l => l.startsWith(todayK + '|') && /vencido|vence/.test(l)), 'hay aviso para hoy (la luz está vencida)');
    ok(new Set(lines.map(l => l.slice(0, 10))).size === lines.length, 'un solo aviso por día');
    await page.click('.tab[data-tab="pays"]');
    await page.click('[data-a="bill-menu"]'); await page.waitForTimeout(80);
    ok(await page.evaluate(() => window.hermesBack() === true && !document.querySelector('.scrim')), 'atrás cierra una hoja');
    ok(await page.evaluate(() => window.hermesBack() === true && ui.tab === 'home'), 'atrás vuelve a Inicio');
    ok(await page.evaluate(() => window.hermesBack() === false), 'atrás en Inicio sale de la app');
    await page.evaluate(() => A['export-json']()); await page.waitForTimeout(50);
    const sv = await page.evaluate(() => window.__saved);
    ok(sv && sv.mime === 'application/json' && /^hermes-copia-/.test(sv.n), 'la copia se guarda con el diálogo de Android');
    ok(!page.errs.length, `APK sin errores ${page.errs.join(' | ')}`);
    await ctx.close();
  }

  // 7) La web es una demostración: datos de ejemplo, nada permanente, se borra al cerrar
  {
    ok(!fs.existsSync(path.join(ROOT, 'pwa', 'manifest.webmanifest')) && !fs.existsSync(path.join(ROOT, 'pwa', 'sw.js')), 'la demostración no se instala (sin manifiesto ni service worker)');
    const ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, locale: 'es-CO', timezoneId: 'America/Bogota' });
    await ctx.addInitScript(() => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('hermes.v1', '{"tx":{}}'); } });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await page.goto(WEB); await page.waitForTimeout(2200);
    const r = await page.evaluate(() => ({ n: live('tx').length, banner: !!document.querySelector('.demo-bar') && /se borra al cerrar/.test(document.querySelector('.demo-bar').innerText), old: localStorage.getItem('hermes.v1'), ls: localStorage.length }));
    ok(r.n > 50 && r.banner, `abre con datos de ejemplo (${r.n} movimientos) y avisa que es una demostración`);
    ok(r.old === null && r.ls === 0, 'no guarda nada permanente en el navegador (y borra lo de versiones anteriores)');
    await page.evaluate(() => put('tx', { id: 'demo1', dir: 'out', amt: 7777, cat: 'cafe', date: today(), note: 'Prueba', ant: true }));
    await page.waitForTimeout(250);
    await page.reload(); await page.waitForTimeout(2200);
    ok(await page.evaluate(() => !!S.tx.demo1), 'al recargar la misma pestaña se conserva lo que probaste');
    const p2 = await ctx.newPage(); await p2.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
    await p2.goto(WEB); await p2.waitForTimeout(2200);
    ok(await p2.evaluate(() => !S.tx.demo1 && live('tx').length > 50), 'otra pestaña (o al volver a abrir) empieza de nuevo con los datos de ejemplo');
    await page.evaluate(() => push({ v: 'settings' })); await page.waitForTimeout(100);
    ok(await page.evaluate(() => !document.querySelector('[data-a="backup-drive"]') && !document.querySelector('[data-a="import"]') && !!document.querySelector('[data-a="demo-reset"]')), 'en Ajustes no hay copias de seguridad sino «Volver a los datos de ejemplo»');
    await page.click('[data-a="demo-empty"]'); await page.waitForTimeout(150);
    ok(await page.evaluate(() => live('tx').length === 0 && /Empieza en 3 pasos/.test(document.body.innerText)), 'se puede probar desde cero');
    await page.evaluate(() => push({ v: 'settings' })); await page.click('[data-a="demo-reset"]'); await page.waitForTimeout(150);
    ok(await page.evaluate(() => live('tx').length > 50 && !S.tx.demo1), 'y volver a los datos de ejemplo');
    ok(!errs.length, `demostración sin errores ${errs.join(' | ')}`);
    await ctx.close();
  }

  // 8) APK: datos cifrados, PIN, bloqueo y código de recuperación
  {
    const init = () => {
      // Keystore simulado; con localStorage.ksLost simula abrir los datos en otro teléfono
      const enc = s => 'K' + btoa(unescape(encodeURIComponent(s)));
      window.HermesAndroid = { remind: () => {}, save: () => {}, bars: () => {}, askNotify: () => {},
        kSeal: s => enc(s), kOpen: s => (localStorage.getItem('ksLost') || s[0] !== 'K') ? '' : decodeURIComponent(escape(atob(s.slice(1)))) };
    };
    const { ctx, page } = await open(browser, { url: APK, data: seed(), init });
    const n0 = JSON.parse(seed()) && Object.keys(JSON.parse(seed()).tx).length;
    const st = await page.evaluate(() => ({ plain: localStorage.getItem('hermes.v1'), enc: localStorage.getItem('hermes.v1.enc') || '', meta: JSON.parse(localStorage.getItem('hermes.vault')), n: live('tx').length }));
    ok(/^[A-Z2-9]{5}(-[A-Z2-9]{5}){3}$/.test(page.code), `código de recuperación de 20 caracteres: ${page.code}`);
    ok(st.plain === null && st.enc.length > 1000 && !/Arriendo|Netflix|3500000/.test(st.enc) && st.n === n0, `los datos anteriores se cifraron (${st.n} movimientos) y se borró la copia sin cifrar`);
    ok(st.meta.ks === 1 && !st.meta.pw && st.meta.pwk && !JSON.stringify(st.meta).includes(PIN), 'el PIN queda protegido además por el Keystore de Android');
    await page.evaluate(() => put('tx', { id: 'cif1', dir: 'out', amt: 4321, cat: 'cafe', date: today(), note: 'Tinto secreto', ant: true }));
    await page.waitForTimeout(400);
    ok(await page.evaluate(() => !localStorage.getItem('hermes.v1.enc').includes('Tinto')), 'lo nuevo también se guarda cifrado');
    const reopen = async () => { await page.reload(); await page.waitForTimeout(2200); };
    await reopen();
    ok(await page.evaluate(() => !!document.querySelector('#lock') && live('tx').length === 0 && !/Tinto/.test(document.body.innerText)), 'al abrir pide el PIN y no muestra nada antes');
    await typePin(page, '111222'); await page.waitForSelector('#lock .lk-msg.bad');
    ok(/PIN incorrecto/.test(await page.textContent('#lock .lk-msg')), 'un PIN equivocado no abre');
    await typePin(page, PIN); await page.waitForSelector('#lock', { state: 'detached' });
    ok(await page.evaluate(() => S.tx.cif1 && S.tx.cif1.note === 'Tinto secreto'), 'con el PIN correcto se abren los datos');
    await page.evaluate(() => { window.hermesPause(); V.hiddenAt = Date.now() - 61000; window.hermesResume(); });
    await page.waitForSelector('#lock .lk-pad');
    ok(await page.evaluate(() => live('tx').length === 0 && !V.key), 'si sale de la app más de un minuto, se bloquea y borra lo descifrado de la memoria');
    // Olvidé mi PIN → código de recuperación → PIN y código nuevos
    await page.click('#lock .lk-forgot');
    await page.fill('#lock .lk-rc', page.code.toLowerCase().replace(/-/g, ' ')); await page.click('#lock .lk-ok');
    await page.waitForSelector('#lock h2:has-text("Crea un PIN nuevo")');
    await typePin(page, '864213'); await page.waitForSelector('#lock h2:has-text("Repite")'); await typePin(page, '864213');
    await page.waitForSelector('#lock .lk-code');
    const code2 = (await page.textContent('#lock .lk-code')).trim();
    await page.click('#lock .lk-next'); await page.fill('#lock .lk-last', code2.slice(-5)); await page.click('#lock .lk-ok');
    await page.waitForSelector('#lock', { state: 'detached' });
    ok(code2 !== page.code && await page.evaluate(() => !!S.tx.cif1), 'con el código de recuperación se entra y se crean PIN y código nuevos');
    await reopen();
    await page.click('#lock .lk-forgot'); await page.fill('#lock .lk-rc', page.code); await page.click('#lock .lk-ok');
    await page.waitForFunction(() => /no es correcto/.test(document.querySelector('#lock .lk-msg').textContent));
    ok(true, 'el código anterior ya no sirve');
    await page.click('#lock .lk-back'); await typePin(page, PIN); await page.waitForSelector('#lock .lk-msg.bad');
    await typePin(page, '864213'); await page.waitForSelector('#lock', { state: 'detached' });
    ok(await page.evaluate(() => !!S.tx.cif1), 'el PIN nuevo abre y el viejo no');
    // Datos restaurados en otro teléfono: el Keystore no abre, se entra con el código
    await page.evaluate(() => localStorage.setItem('ksLost', '1'));
    await reopen();
    await typePin(page, '864213'); await page.waitForSelector('#lock .lk-msg.bad');
    ok(/código de recuperación/.test(await page.textContent('#lock .lk-msg')), 'en otro teléfono el PIN guardado no abre y pide el código');
    await page.click('#lock .lk-forgot'); await page.fill('#lock .lk-rc', code2); await page.click('#lock .lk-ok');
    await page.waitForSelector('#lock h2:has-text("Crea un PIN nuevo")');
    await typePin(page, '507391'); await page.waitForSelector('#lock h2:has-text("Repite")'); await typePin(page, '507391');
    await page.waitForSelector('#lock .lk-code');
    const code3 = (await page.textContent('#lock .lk-code')).trim();
    await page.click('#lock .lk-next'); await page.fill('#lock .lk-last', code3.slice(-5)); await page.click('#lock .lk-ok');
    await page.waitForSelector('#lock', { state: 'detached' });
    ok(await page.evaluate(() => !!S.tx.cif1 && V.meta.ks === 0), 'y con el código recupera todo en el teléfono nuevo');
    // Ajustes: cambiar PIN
    await page.evaluate(() => push({ v: 'settings' })); await page.waitForTimeout(100);
    ok(await page.evaluate(() => /cifrados/.test(document.body.innerText) && !!document.querySelector('[data-a="pin-change"]')), 'Ajustes muestra la sección de seguridad');
    await page.click('[data-a="pin-change"]'); await typePin(page, '507391');
    await page.waitForSelector('#lock h2:has-text("PIN nuevo")'); await typePin(page, '123456'); await page.waitForSelector('#lock .lk-msg.bad');
    ok(/fácil de adivinar/.test(await page.textContent('#lock .lk-msg')), 'rechaza PIN obvios como 123456');
    await typePin(page, '719350'); await page.waitForSelector('#lock h2:has-text("Repite")'); await typePin(page, '719350');
    await page.waitForSelector('#lock', { state: 'detached' });
    await page.evaluate(() => A['lock-now']()); await page.waitForSelector('#lock .lk-pad');
    await typePin(page, '719350'); await page.waitForSelector('#lock', { state: 'detached' });
    ok(await page.evaluate(() => !!S.tx.cif1), 'cambiar el PIN y bloquear ahora funcionan');
    // Tras 5 intentos fallidos hay que esperar
    await page.evaluate(() => A['lock-now']()); await page.waitForSelector('#lock .lk-pad');
    for (let i = 0; i < 6; i++) { await typePin(page, '000111'); await page.waitForSelector('#lock .lk-msg.bad'); await page.waitForTimeout(250); }
    ok(/Espera/.test(await page.textContent('#lock .lk-msg')), `tras 5 intentos hay que esperar: «${await page.textContent('#lock .lk-msg')}»`);
    ok(!page.errs.length, `bóveda sin errores ${page.errs.join(' | ')}`);
    await ctx.close();
  }

  // 9) APK: el dedo desplaza la pantalla varias veces · eliminar un ahorro lo quita de la regla 50/30/20
  {
    const { ctx, page } = await open(browser, { url: APK, data: seed() });
    const cdp = await ctx.newCDPSession(page);
    const swipe = async (y0, y1) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: y0 }] });
      for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: y0 + (y1 - y0) * i / 10 }] }); await page.waitForTimeout(16); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(400);
      return page.evaluate(() => scrollY);
    };
    await page.evaluate(() => push({ v: 'settings' })); await page.waitForTimeout(300);
    const y1 = await swipe(600, 300), y2 = await swipe(600, 300), y3 = await swipe(300, 600);
    ok(y1 > 0 && y2 > y1 && y3 < y2, `Ajustes se desliza con el dedo una y otra vez (${y1} → ${y2} → ${y3})`);
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sin desplazamiento horizontal');
    await page.evaluate(() => go('goals')); await page.waitForTimeout(200);
    const aho0 = await page.evaluate(() => monthStats(mkey()).byKind.aho);
    const n0 = await page.evaluate(() => goalTx('g-em').length);
    await page.evaluate(() => A['goal-edit']({ dataset: { id: 'g-em' } })); await page.waitForTimeout(250);
    await page.click('.g-del'); await page.waitForTimeout(250);
    ok(/aportes y retiros/.test(await page.textContent('.sheet:last-of-type .sub')), 'al eliminar avisa que sus aportes dejan de contar');
    await page.click('.sheet:last-of-type [data-r="1"]'); await page.waitForTimeout(300);
    const aho1 = await page.evaluate(() => monthStats(mkey()).byKind.aho);
    ok(n0 > 0 && aho1 === aho0 - 200000, `eliminar un ahorro lo quita del 50/30/20 (${aho0} → ${aho1})`);
    ok(await page.evaluate(() => !txs().some(t => t.g === 'g-em')), 'y de Movimientos');
    await page.click('.toast button'); await page.waitForTimeout(300);
    ok(await page.evaluate(() => monthStats(mkey()).byKind.aho) === aho0 && await page.evaluate(() => goalTx('g-em').length) === n0, 'Deshacer devuelve el ahorro y sus aportes');
    ok(!page.errs.length, `sin errores ${page.errs.join(' | ')}`);
    await ctx.close();
  }

  // 10) Exportar todo a Excel (.xlsx): en la web se descarga; en Android va en base64 al guardado nativo
  {
    const { ctx, page } = await open(browser, { url: WEB, data: seed() });
    await page.evaluate(() => push({ v: 'settings' })); await page.waitForTimeout(200);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-a="export-xlsx"]')]);
    const buf = fs.readFileSync(await dl.path());
    const txt = buf.toString('latin1');
    ok(/^hermes-\d{4}-\d\d-\d\d\.xlsx$/.test(dl.suggestedFilename()) && buf[0] === 0x50 && buf[1] === 0x4B, `la web descarga un .xlsx (${dl.suggestedFilename()}, ${buf.length} bytes)`);
    ok(['Resumen', 'Movimientos', 'Pagos fijos', 'Deudas', 'Ahorros e inversiones', 'Presupuestos', 'Ajustes'].every(n => txt.includes(`name="${n}"`)), 'con hojas de resumen, movimientos, pagos, deudas, ahorros, presupuestos y ajustes');
    ok(txt.includes('SUBTOTAL(9,') && txt.includes('<autoFilter') && txt.includes('state="frozen"'), 'con totales, filtros y encabezados fijos');
    ok(!page.errs.length, `exportar en la web sin errores ${page.errs.join(' | ')}`);
    await ctx.close();
  }
  {
    const init = () => { window.__saved = []; window.HermesAndroid = { remind: () => {}, bars: () => {}, askNotify: () => {}, save: (n, m, d) => window.__saved.push([n, m, d]) }; };
    const { ctx, page } = await open(browser, { url: APK, data: seed(), init });
    await page.evaluate(() => push({ v: 'settings' })); await page.waitForTimeout(200);
    await page.click('[data-a="export-xlsx"]'); await page.waitForTimeout(300);
    const sv = await page.evaluate(() => window.__saved[0] || null);
    const bytes = sv && Buffer.from(sv[2].slice(7), 'base64');
    ok(sv && /\.xlsx$/.test(sv[0]) && sv[1] === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' && sv[2].startsWith('base64,') && bytes[0] === 0x50 && bytes[1] === 0x4B, 'en Android el .xlsx va en base64 al guardado nativo');
    ok(!page.errs.length, `exportar en Android sin errores ${page.errs.join(' | ')}`);
    await ctx.close();
  }

  await browser.close();
  srv.close();
  console.log(fails ? `\n${fails} prueba(s) fallaron` : '\nTodo bien');
  process.exit(fails ? 1 : 0);
})();
