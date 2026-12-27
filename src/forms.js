// =====================================================================
// Formularios (hojas): movimientos, pagos, deudas, ahorros e inversiones, y presupuestos
// =====================================================================
const amtInput = (cls, v, label = 'Monto') => `<label class="field"><span>${label}</span><div class="amt-wrap"><span class="amt-cur">${esc(S.settings.cur)}</span><input class="input amt ${cls}" ${moneyAttrs()} placeholder="0" value="${v ? esc(fmtN(v, curDec())) : ''}" aria-label="${esc(label)}"></div></label>`;
const pctInput = (cls, v, label) => `<div class="amt-wrap sm"><input class="input amt ${cls}" data-pct inputmode="decimal" maxlength="6" autocomplete="off" placeholder="0" value="${v ? esc(fmtN(v, 2, false)) : ''}" aria-label="${esc(label)}"><span class="amt-cur">%</span></div>`;
const segHtml = (name, opts, val) => `<div class="seg wide" role="group">${opts.map(([v, l]) => `<button type="button" data-seg="${name}" data-v="${v}" aria-pressed="${val === v}">${l}</button>`).join('')}</div>`;
function catGrid(dir, sel) {
  const cats = dir === 'in' ? CATS_IN : CATS_OUT;
  return `<div class="cat-grid" role="radiogroup" aria-label="Categoría">${Object.entries(cats).filter(([k]) => dir === 'in' || k !== 'ahorro').map(([k, c]) => `<button type="button" class="cat-b" role="radio" data-cat="${k}" aria-checked="${sel === k}" style="--cc:${c.c}"><span class="cat-ic">${IC(c.ic)}</span><span>${esc(c.n)}</span></button>`).join('')}</div>`;
}
// Cuadrícula para elegir el tipo de una deuda o de un ahorro
const typeGrid = (types, sel, label) => `<div class="cat-grid" role="radiogroup" aria-label="${esc(label)}">${Object.entries(types).map(([k, t]) => `<button type="button" class="cat-b" role="radio" data-type="${k}" aria-checked="${sel === k}" style="--cc:${t.c}"><span class="cat-ic">${IC(t.ic)}</span><span>${esc(t.n)}</span></button>`).join('')}</div>`;
const switchHtml = (on, label, sub, attr) => `<button type="button" class="row sw-row" ${attr} role="switch" aria-checked="${!!on}"><span class="grow"><span class="t">${label}</span>${sub ? `<span class="s" style="display:block;white-space:normal">${sub}</span>` : ''}</span><span class="sw ${on ? 'on' : ''}"><i></i></span></button>`;
function readAmt(el, sel) { return parseMoney(el.querySelector(sel).value); }
function badAmt(el, sel, msg = 'Escribe un monto mayor que cero') {
  const v = readAmt(el, sel);
  if (!(v > 0) || v > MAX_AMT) { el.querySelector(sel).focus(); toast(msg); return null; }
  return v;
}
// Si el monto parece un error de digitación, pregunta antes de guardar
async function confirmAmount(amt, opts) {
  const w = amountWarning(amt, opts);
  if (!w) return true;
  return confirmSheet({ title: `¿${money(amt)} es correcto?`, text: `${esc(w)} Revisa que no sobre ni falte un cero.`, ok: 'Sí, guardar', cancel: 'Corregir' });
}

// ---------------------------------------------------------------- Movimiento
function txSheet({ tx = null, dir = 'out' } = {}) {
  const st = tx ? { ...tx } : { dir, amt: null, cat: dir === 'in' ? 'salario' : 'mercado', date: today(), note: '', ant: null };
  let antTouched = !!tx;
  const autoAnt = () => st.dir === 'out' && (!!catOf(st.cat).ant || (st.amt > 0 && st.amt <= S.settings.antMax));
  // Movimiento ligado a una deuda, una meta o un pago fijo: no se cambia su tipo ni su categoría
  const debt = tx && tx.d ? S.debt[tx.d] : null, goal = tx && tx.g ? S.goal[tx.g] : null;
  const linked = tx && (tx.b || tx.d || tx.g);
  const linkNote = debt ? `Abono a la deuda <b>${esc(debt.name)}</b>.` : goal ? `${tx.dir === 'in' ? 'Retiro de' : 'Aporte a'} <b>${esc(goal.name)}</b>.` : tx && tx.b ? 'Registrado desde un pago fijo.' : '';
  const body = () => `
    ${linked ? `<div class="note mb">${linkNote} Si te equivocaste en el monto, corrígelo aquí o elimínalo.</div>` : segHtml('dir', [['out', 'Gasto'], ['in', 'Ingreso']], st.dir)}
    <div class="mt">${amtInput('tx-amt', st.amt, debt ? 'Monto del abono' : 'Monto')}</div>
    ${debt ? amtInput('tx-int', st.int || 0, 'De ese monto, intereses') : ''}
    ${tx && (tx.d || tx.g) ? '' : `<div class="field"><span>Categoría</span>${catGrid(st.dir, st.cat)}</div>`}
    <div class="two"><label class="field"><span>Fecha</span><input type="date" class="input tx-date" value="${esc(st.date)}" max="${addDays(today(), 366)}"></label>
    <label class="field"><span>Nota</span><input class="input tx-note" value="${esc(st.note)}" placeholder="Opcional" maxlength="300" autocomplete="off"></label></div>
    ${st.dir === 'out' && !(tx && (tx.d || tx.g)) ? `<div class="group">${switchHtml(antTouched ? st.ant : autoAnt(), 'Gasto hormiga', `Gastos pequeños y frecuentes. Los de menos de ${money(S.settings.antMax)} se marcan solos.`, 'data-ant')}</div>` : ''}
    <button class="btn primary block mt tx-ok">${tx ? 'Guardar cambios' : st.dir === 'in' ? 'Guardar ingreso' : 'Guardar gasto'}</button>
    ${tx ? `<button class="btn danger block mt tx-del">${IC('trash')}Eliminar</button>` : ''}`;
  const s = openSheet({
    title: tx ? 'Editar movimiento' : 'Nuevo movimiento', body: body(),
    onMount: el => {
      const keep = () => { st.amt = readAmt(el, '.tx-amt'); st.date = el.querySelector('.tx-date').value || st.date; st.note = el.querySelector('.tx-note').value; };
      const paint = () => { keep(); el.querySelector('.sheet-b').innerHTML = body(); };
      if (!tx) setTimeout(() => el.querySelector('.tx-amt').focus(), 60);
      el.addEventListener('input', e => {
        if (e.target.matches('.tx-amt') && !antTouched && st.dir === 'out') {
          st.amt = readAmt(el, '.tx-amt');
          const b = el.querySelector('[data-ant]'), on = autoAnt();
          if (b) { b.setAttribute('aria-checked', on); b.querySelector('.sw').classList.toggle('on', on); }
        }
      });
      let busy = false;
      const save = async () => {
        const amt = badAmt(el, '.tx-amt'); if (amt == null) return;
        keep();
        if (!DATE_RE.test(st.date)) { toast('Elige una fecha'); return; }
        let int;
        if (debt) {
          int = readAmt(el, '.tx-int') || 0;
          if (int < 0 || int > amt) { toast('Los intereses no pueden ser más que el abono'); return; }
        }
        if (!tx || amt !== tx.amt) {
          busy = true;
          const sure = await confirmAmount(amt, { dir: st.dir, cat: tx && tx.g ? null : st.cat, g: tx && tx.g });
          busy = false;
          if (!sure) { el.querySelector('.tx-amt').focus(); return; }
        }
        const rec = { ...(tx || {}), id: tx ? tx.id : uid(), dir: st.dir, amt, cat: st.cat, date: st.date, note: st.note.trim(), ant: st.dir === 'out' && !(tx && (tx.d || tx.g)) && (antTouched ? !!st.ant : autoAnt()) };
        if (debt) rec.int = int > 0 ? round2(int) : undefined;
        put('tx', rec);
        closeSheet(s);
        toast(tx ? 'Movimiento guardado' : st.dir === 'in' ? `Ingreso de ${money(amt)} guardado` : `Gasto de ${money(amt)} guardado`);
      };
      el.addEventListener('click', e => {
        const sg = e.target.closest('[data-seg="dir"]');
        if (sg) { keep(); st.dir = sg.dataset.v; st.cat = st.dir === 'in' ? 'salario' : 'mercado'; paint(); return; }
        const c = e.target.closest('[data-cat]');
        if (c) { keep(); st.cat = c.dataset.cat; paint(); return; }
        if (e.target.closest('[data-ant]')) { keep(); st.ant = !(antTouched ? st.ant : autoAnt()); antTouched = true; paint(); return; }
        if (e.target.closest('.tx-ok') && !busy) { save(); return; }
        if (e.target.closest('.tx-del')) { closeSheet(s); deleteTx(tx.id); }
      });
    }
  });
}
function deleteTx(id) {
  const copy = remove('tx', id);
  if (copy) toast('Movimiento eliminado', 'Deshacer', () => restore('tx', copy));
}

// ---------------------------------------------------------------- Pagos, suscripciones e ingresos fijos
// kind: 'bill' (factura o pago fijo), 'sub' (suscripción) o 'inc' (salario / ingreso fijo)
function billSheet({ bill = null, kind = 'bill', preset = null } = {}) {
  if (bill) kind = bill.dir === 'in' ? 'inc' : bill.sub ? 'sub' : 'bill';
  const dir = kind === 'inc' ? 'in' : 'out';
  const st = bill ? { ...bill } : {
    name: preset ? preset[0] : kind === 'inc' ? 'Salario' : '', amt: null, due: today(),
    freq: 'month', cat: preset ? preset[1] : kind === 'sub' ? 'suscripciones' : kind === 'inc' ? 'salario' : 'servicios', pre: kind === 'inc' ? 0 : 3
  };
  const title = bill ? 'Editar' : kind === 'sub' ? 'Nueva suscripción' : kind === 'inc' ? 'Nuevo ingreso fijo' : 'Nuevo pago';
  const presets = !bill && kind === 'bill' ? `<div class="chips mb">${BILL_PRESETS.map(([n, c]) => `<button type="button" class="chip" data-pre="${esc(n)}" data-pc="${c}">${esc(n)}</button>`).join('')}</div>`
    : !bill && kind === 'sub' ? `<div class="chips mb">${SUB_PRESETS.map(n => `<button type="button" class="chip" data-pre="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : '';
  const freqs = kind === 'sub' ? ['month', 'year', 'week'] : kind === 'inc' ? ['month', 'quin', 'biweek', 'week', 'once'] : ['month', 'quin', 'biweek', 'week', 'year', 'once'];
  const body = () => `${presets}
    <label class="field"><span>Nombre</span><input class="input b-name" value="${esc(st.name)}" placeholder="${kind === 'sub' ? 'Ej.: Netflix' : kind === 'inc' ? 'Ej.: Salario' : 'Ej.: Luz'}" maxlength="80" autocomplete="off"></label>
    ${amtInput('b-amt', st.amt, kind === 'inc' ? 'Monto que recibes' : 'Monto')}
    <div class="two"><label class="field"><span>${kind === 'inc' ? 'Próximo pago' : 'Próximo vencimiento'}</span><input type="date" class="input b-due" value="${esc(st.due)}"></label>
    <label class="field"><span>Frecuencia</span><select class="input b-freq">${freqs.map(f => `<option value="${f}" ${st.freq === f ? 'selected' : ''}>${FREQ[f]}</option>`).join('')}</select></label></div>
    ${kind === 'inc' ? '' : `<label class="field"><span>Avisarme antes</span><select class="input b-pre">${[0, 1, 2, 3, 5, 7].map(d => `<option value="${d}" ${st.pre === d ? 'selected' : ''}>${d ? `${plural(d, 'día', 'días')} antes y el mismo día` : 'Solo el mismo día'}</option>`).join('')}</select></label>`}
    <div class="field"><span>Categoría</span>${catGrid(dir, st.cat)}</div>
    <button class="btn primary block mt b-ok">${bill ? 'Guardar cambios' : 'Guardar'}</button>
    ${bill ? `<button class="btn danger block mt b-del">${IC('trash')}Eliminar</button>` : ''}`;
  const s = openSheet({
    title, body: body(),
    onMount: el => {
      const keep = () => {
        st.name = el.querySelector('.b-name').value; st.amt = readAmt(el, '.b-amt');
        st.due = el.querySelector('.b-due').value || st.due; st.freq = el.querySelector('.b-freq').value;
        const p = el.querySelector('.b-pre'); if (p) st.pre = +p.value;
      };
      const paint = () => { el.querySelector('.sheet-b').innerHTML = body(); };
      el.addEventListener('click', e => {
        const pr = e.target.closest('[data-pre]');
        if (pr) { keep(); st.name = pr.dataset.pre; if (pr.dataset.pc) st.cat = pr.dataset.pc; paint(); el.querySelector('.b-amt').focus(); return; }
        const c = e.target.closest('[data-cat]');
        if (c) { keep(); st.cat = c.dataset.cat; paint(); return; }
        if (e.target.closest('.b-ok')) {
          keep();
          const name = st.name.trim();
          if (!name) { el.querySelector('.b-name').focus(); toast('Escribe un nombre'); return; }
          const amt = badAmt(el, '.b-amt'); if (amt == null) return;
          if (!DATE_RE.test(st.due)) { toast('Elige la fecha'); return; }
          const dom = ['month', 'year'].includes(st.freq) ? parseD(st.due).getDate() : undefined;
          put('bill', { ...(bill || {}), id: bill ? bill.id : uid(), name, amt, due: st.due, freq: st.freq, dom, cat: st.cat, pre: kind === 'inc' ? 0 : st.pre, dir, sub: kind === 'sub', on: bill ? bill.on !== false : true });
          closeSheet(s);
          toast(bill ? 'Cambios guardados' : kind === 'inc' ? 'Ingreso fijo guardado' : kind === 'sub' ? 'Suscripción guardada' : 'Pago guardado. Te avisaremos antes de que venza.');
          return;
        }
        if (e.target.closest('.b-del')) {
          closeSheet(s);
          const copy = remove('bill', bill.id);
          toast('Eliminado', 'Deshacer', () => restore('bill', copy));
        }
      });
    }
  });
}

// Pagar (o recibir) con monto editable
function paySheet(b) {
  const isIn = b.dir === 'in';
  const late = !isIn && b.due < today();
  const s = openSheet({
    title: isIn ? `Recibir: ${b.name}` : `Pagar: ${b.name}`,
    body: `${late ? `<div class="note bad mb">Venció ${relDate(b.due)}. Se registrará como pago atrasado.</div>` : ''}
      ${amtInput('p-amt', b.amt, isIn ? 'Monto recibido' : 'Monto pagado')}
      <label class="field"><span>Fecha</span><input type="date" class="input p-date" value="${today()}"></label>
      <p class="muted" style="font-size:14px;margin:0 0 14px">${b.freq === 'once' ? 'Después de esto, el pago queda cerrado.' : `El próximo queda para el ${fmtDate(nextDue(b.due, b.freq, b.dom))}.`}</p>
      <button class="btn primary block p-ok">${IC('check')}${isIn ? 'Registrar ingreso' : 'Marcar como pagado'}</button>`,
    onMount: el => {
      let busy = false;
      el.querySelector('.p-ok').addEventListener('click', async () => {
        if (busy) return;
        const amt = badAmt(el, '.p-amt'); if (amt == null) return;
        // un monto muy distinto al de siempre puede ser un error
        if (amt >= b.amt * 5 && amt !== b.amt) {
          busy = true;
          const sure = await confirmSheet({ title: `¿${money(amt)} es correcto?`, text: `Normalmente son ${money(b.amt)}. Revisa que no sobre un cero.`, ok: 'Sí, guardar', cancel: 'Corregir' });
          busy = false;
          if (!sure) return;
        }
        const date = el.querySelector('.p-date').value || today();
        const { tx, prev } = payBill(b, amt, date);
        closeSheet(s);
        toast(isIn ? 'Ingreso registrado' : 'Pago registrado', 'Deshacer', () => { remove('tx', tx.id); put('bill', prev); });
      });
    }
  });
}

// ---------------------------------------------------------------- Deudas
function debtSheet(d = null) {
  const st = d ? { ...d } : { type: 'tc', rtype: 'ea' };
  const body = () => `
    <div class="field"><span>Tipo de deuda</span>${typeGrid(DEBT_TYPES, st.type, 'Tipo de deuda')}</div>
    <label class="field"><span>Nombre</span><input class="input d-name" value="${esc(st.name || '')}" placeholder="Ej.: ${esc(DEBT_TYPES[st.type].n)}" maxlength="80" autocomplete="off"></label>
    <label class="field"><span>A quién le debes</span><input class="input d-who" value="${esc(st.who || '')}" placeholder="Banco, persona… (opcional)" maxlength="80" autocomplete="off"></label>
    ${amtInput('d-bal', st.bal0, d ? 'Saldo inicial' : 'Cuánto debes hoy (capital)')}
    <div class="field"><span>Tasa de interés</span><div class="two">${pctInput('d-rate', st.rate, 'Tasa de interés')}
      ${segHtml('rtype', [['ea', 'Anual (E.A.)'], ['mv', 'Mensual']], st.rtype)}</div></div>
    <div class="two"><label class="field"><span>Plazo en meses</span><input class="input d-term" data-int="600" inputmode="numeric" maxlength="3" autocomplete="off" value="${st.term || ''}" placeholder="Opcional"></label>
    <label class="field"><span>Día de pago</span><input class="input d-day" data-int="31" inputmode="numeric" maxlength="2" autocomplete="off" value="${st.day || ''}" placeholder="1 a 31"></label></div>
    ${amtInput('d-min', st.min, 'Cuota mensual')}
    <div class="note d-sum mb"></div>
    <button class="btn primary block mt d-ok">${d ? 'Guardar cambios' : 'Guardar deuda'}</button>
    ${d ? `<button class="btn danger block mt d-del">${IC('trash')}Eliminar</button>` : ''}`;
  const s = openSheet({
    title: d ? 'Editar deuda' : 'Nueva deuda', body: body(),
    onMount: el => {
      let cuotaAuto = !(d && d.min > 0); // la cuota se calcula sola hasta que la persona la escribe
      const read = () => {
        st.name = el.querySelector('.d-name').value; st.who = el.querySelector('.d-who').value;
        st.bal0 = readAmt(el, '.d-bal'); st.rate = parsePct(el.querySelector('.d-rate').value) || 0;
        st.term = parseInt(el.querySelector('.d-term').value, 10) || undefined;
        st.day = parseInt(el.querySelector('.d-day').value, 10) || undefined;
        st.min = readAmt(el, '.d-min') || 0;
      };
      // Resumen en vivo: cuota, tiempo e intereses que se pagarían
      const summary = () => {
        read();
        const r = mrate(st), bal = d ? debtBal({ ...st, id: d.id }) : st.bal0;
        if (cuotaAuto && st.term && st.bal0 > 0) {
          const c = cuotaFor(bal, r, st.term);
          el.querySelector('.d-min').value = c ? fmtN(c, curDec()) : '';
          st.min = c;
        }
        const box = el.querySelector('.d-sum');
        if (!(bal > 0)) { box.innerHTML = 'Escribe cuánto debes para ver el cálculo.'; return; }
        const rateTxt = st.rate ? `Interés mensual: <b>${fmtN(r * 100, 2)} %</b>. Este mes se causan unos <b>${money(bal * r)}</b>.` : 'Sin intereses.';
        if (!(st.min > 0)) { box.innerHTML = `${rateTxt} Escribe la cuota o el plazo para saber cuándo terminas.`; return; }
        const p = payoff(bal, r, st.min);
        box.innerHTML = p ? `${rateTxt}<br>Con ${money(st.min)} al mes terminas en <b>${plural(p.n, 'mes', 'meses')}</b> y pagas <b>${money(p.int)}</b> en intereses (total ${money(bal + p.int)}).`
          : `${rateTxt}<br><b>La cuota no alcanza a cubrir los intereses: la deuda crecería.</b>`;
      };
      summary();
      el.addEventListener('input', e => {
        if (e.target.matches('.d-min')) cuotaAuto = !e.target.value;
        if (e.target.matches('.d-bal,.d-rate,.d-term,.d-min')) summary();
      });
      el.addEventListener('click', async e => {
        const tp = e.target.closest('[data-type]');
        if (tp) { read(); st.type = tp.dataset.type; el.querySelector('.sheet-b').innerHTML = body(); summary(); return; }
        const sg = e.target.closest('[data-seg="rtype"]');
        if (sg) { st.rtype = sg.dataset.v; el.querySelectorAll('[data-seg="rtype"]').forEach(b => b.setAttribute('aria-pressed', b === sg)); summary(); return; }
        if (e.target.closest('.d-ok')) {
          read();
          const name = st.name.trim() || DEBT_TYPES[st.type].n;
          const bal0 = badAmt(el, '.d-bal', 'Escribe cuánto debes'); if (bal0 == null) return;
          if (st.rate > 1000) { toast('Revisa la tasa de interés'); return; }
          if (st.rtype === 'mv' && st.rate > 10 && !await confirmSheet({ title: `¿${fmtN(st.rate, 2)} % mensual?`, text: 'Es una tasa mensual muy alta. Si es la tasa anual, elige «Anual (E.A.)».', ok: 'Sí, es mensual', cancel: 'Corregir' })) return;
          put('debt', { ...(d || {}), id: d ? d.id : uid(), type: st.type, name, who: st.who.trim(), bal0, rate: Math.max(0, st.rate), rtype: st.rtype, term: st.term, min: st.min, day: st.day, date0: d ? d.date0 : today() });
          closeSheet(s); toast(d ? 'Cambios guardados' : 'Deuda guardada');
          return;
        }
        if (e.target.closest('.d-del')) {
          if (!await confirmSheet({ title: '¿Eliminar esta deuda?', text: 'Los abonos que registraste se conservan en Movimientos.', ok: 'Eliminar', danger: true })) return;
          closeSheet(s); remove('debt', d.id); ui.stack = []; render(); toast('Deuda eliminada');
        }
      });
    }
  });
}
// Abono: separa lo que va a intereses y lo que baja el capital
function debtPaySheet(d) {
  const bal = debtBal(d), int0 = nextInterest(d);
  const def = Math.min(d.min > 0 ? d.min : bal + int0, bal + int0);
  const s = openSheet({
    title: `Abonar a ${d.name}`,
    body: `<p class="sub" style="margin-top:0">Saldo de capital: <b>${money(bal)}</b></p>${amtInput('dp-amt', def, 'Monto total del abono')}
      ${amtInput('dp-int', int0, 'De ese monto, intereses')}
      <p class="muted" style="font-size:13px;margin:-6px 0 12px">${int0 ? `Calculado con la tasa de ${fmtN(mrate(d) * 100, 2)} % mensual. Si tu extracto dice otro valor, cámbialo.` : 'Esta deuda no tiene interés registrado.'}</p>
      <div class="note dp-sum mb"></div>
      <label class="field"><span>Fecha</span><input type="date" class="input dp-date" value="${today()}"></label>
      <button class="btn primary block dp-ok">${IC('check')}Registrar abono</button>`,
    onMount: el => {
      const vals = () => { const amt = readAmt(el, '.dp-amt') || 0, int = readAmt(el, '.dp-int') || 0; return { amt, int, cap: round2(amt - int) }; };
      const sum = () => {
        const { amt, int, cap } = vals();
        el.querySelector('.dp-sum').innerHTML = !amt ? 'Escribe el monto del abono.' : int > amt ? '<b>Los intereses no pueden ser más que el abono.</b>'
          : cap > bal + 0.5 ? `<b>A capital irían ${money(cap)}, más que el saldo (${money(bal)}).</b>`
          : `A intereses: <b>${money(int)}</b> · A capital: <b>${money(cap)}</b><br>Saldo después del abono: <b>${money(Math.max(0, bal - cap))}</b>`;
      };
      sum();
      el.addEventListener('input', e => { if (e.target.matches('.dp-amt,.dp-int')) sum(); });
      let busy = false;
      el.querySelector('.dp-ok').addEventListener('click', async () => {
        if (busy) return;
        const amt = badAmt(el, '.dp-amt'); if (amt == null) return;
        const { int, cap } = vals();
        if (int < 0 || int > amt) { toast('Los intereses no pueden ser más que el abono'); return; }
        if (cap > bal + 0.5) { toast(`El abono a capital supera el saldo (${money(bal)})`); return; }
        busy = true;
        const sure = await confirmAmount(amt, { dir: 'out', cat: 'deudas' });
        busy = false;
        if (!sure) return;
        const tx = put('tx', { id: uid(), dir: 'out', amt, int: int > 0 ? round2(int) : undefined, cat: 'deudas', date: el.querySelector('.dp-date').value || today(), note: d.name, d: d.id, ant: false });
        closeSheet(s);
        toast(debtBal(d) <= 0 ? '¡Terminaste de pagar esta deuda!' : 'Abono registrado', 'Deshacer', () => remove('tx', tx.id));
      });
    }
  });
}

// ---------------------------------------------------------------- Ahorros e inversiones
function goalSheet(g = null) {
  const st = g ? { ...g } : { kind: 'ahorro' };
  const body = () => {
    const t = GOAL_TYPES[st.kind];
    return `<div class="field"><span>Tipo</span>${typeGrid(GOAL_TYPES, st.kind, 'Tipo de ahorro o inversión')}</div>
      <label class="field"><span>Nombre</span><input class="input g-name" value="${esc(st.name || '')}" placeholder="Ej.: ${esc(t.inv ? `${t.n} en …` : st.kind === 'meta' ? 'Viaje, moto, computador' : t.n)}" maxlength="80" autocomplete="off"></label>
      ${amtInput('g-target', st.target, 'Meta (opcional)')}
      <p class="muted" style="font-size:13px;margin:-6px 0 12px">Déjala en blanco si solo quieres ir guardando dinero, sin una cifra objetivo.</p>
      <label class="field"><span>${st.kind === 'cdt' ? 'Fecha de vencimiento (opcional)' : 'Para cuándo (opcional)'}</span><input type="date" class="input g-by" value="${esc(st.by || '')}"></label>
      ${st.kind === 'emerg' ? '<div class="note mb">Cuenta para la salud financiera. Lo ideal es cubrir de 3 a 6 meses de gastos.</div>' : ''}
      <button class="btn primary block mt g-ok">${g ? 'Guardar cambios' : 'Crear'}</button>
      ${g ? `<button class="btn danger block mt g-del">${IC('trash')}Eliminar</button>` : ''}`;
  };
  const s = openSheet({
    title: g ? 'Editar ahorro o inversión' : 'Nuevo ahorro o inversión', body: body(),
    onMount: el => {
      const read = () => { st.name = el.querySelector('.g-name').value; st.target = readAmt(el, '.g-target') || 0; st.by = el.querySelector('.g-by').value || ''; };
      el.addEventListener('click', async e => {
        const tp = e.target.closest('[data-type]');
        if (tp) { read(); st.kind = tp.dataset.type; el.querySelector('.sheet-b').innerHTML = body(); return; }
        if (e.target.closest('.g-ok')) {
          read();
          const name = st.name.trim() || GOAL_TYPES[st.kind].n;
          if (!(st.target >= 0) || st.target > MAX_AMT) { toast('Revisa el valor de la meta'); return; }
          put('goal', { ...(g || {}), id: g ? g.id : uid(), name, kind: st.kind, emerg: st.kind === 'emerg', target: st.target, by: st.by });
          closeSheet(s); toast(g ? 'Cambios guardados' : 'Creado');
          return;
        }
        if (e.target.closest('.g-del')) {
          const n = goalTx(g.id).length;
          if (!await confirmSheet({ title: `¿Eliminar «${g.name}»?`, text: n ? `También se quitan sus ${plural(n, 'movimiento', 'movimientos')} (aportes y retiros) de Movimientos, Reportes y la regla 50/30/20.` : 'No tiene aportes registrados.', ok: 'Eliminar', danger: true })) return;
          closeSheet(s); const copy = remove('goal', g.id); ui.stack = []; render(); toast('Eliminado', 'Deshacer', () => restore('goal', copy));
        }
      });
    }
  });
}
function goalMoveSheet(g, withdraw = false) {
  const val = goalValue(g);
  const s = openSheet({
    title: withdraw ? `Retirar de ${g.name}` : `Aportar a ${g.name}`,
    body: `<p class="sub" style="margin-top:0">${g.target > 0 ? `Llevas <b>${money(val)}</b> de ${money(g.target)}.` : `Llevas <b>${money(val)}</b>.`}</p>${amtInput('gm-amt', withdraw ? null : goalMonthly(g), withdraw ? 'Monto a retirar' : 'Monto del aporte')}
      <label class="field"><span>Fecha</span><input type="date" class="input gm-date" value="${today()}" max="${today()}"></label>
      <button class="btn primary block gm-ok">${withdraw ? 'Retirar' : `${IC('piggy')}Guardar aporte`}</button>`,
    onMount: el => {
      setTimeout(() => el.querySelector('.gm-amt').focus(), 60);
      let busy = false;
      el.querySelector('.gm-ok').addEventListener('click', async () => {
        if (busy) return;
        const amt = badAmt(el, '.gm-amt'); if (amt == null) return;
        if (withdraw && amt > val + 0.5) { toast(`Solo hay ${money(val)} aquí`); return; }
        if (!withdraw) {
          let w = amountWarning(amt, { dir: 'out', g: g.id });
          const left = g.target - val;
          if (!w && g.target > 0 && left > 0 && amt > left * 2) w = `Es más del doble de lo que te falta para la meta (${money(left)}).`;
          if (w) {
            busy = true;
            const sure = await confirmSheet({ title: `¿${money(amt)} es correcto?`, text: `${esc(w)} Revisa que no sobre ni falte un cero.`, ok: 'Sí, guardar', cancel: 'Corregir' });
            busy = false;
            if (!sure) { el.querySelector('.gm-amt').focus(); return; }
          }
        }
        const date = el.querySelector('.gm-date').value || today();
        const tx = put('tx', withdraw ? { id: uid(), dir: 'in', amt, cat: 'otro_in', date, note: `Retiro de ${g.name}`, g: g.id, ant: false }
          : { id: uid(), dir: 'out', amt, cat: 'ahorro', date, note: g.name, g: g.id, ant: false });
        closeSheet(s);
        toast(!withdraw && g.target > 0 && goalValue(g) >= g.target ? '¡Cumpliste tu meta!' : withdraw ? 'Retiro registrado' : 'Aporte guardado', 'Deshacer', () => remove('tx', tx.id));
      });
    }
  });
}
// Inversiones: anotar cuánto vale hoy (según el extracto o la app del banco)
function goalValueSheet(g) {
  const s = openSheet({
    title: `Valor actual de ${g.name}`,
    body: `<p class="sub" style="margin-top:0">Has aportado <b>${money(goalSaved(g.id))}</b>. Escribe cuánto vale hoy según tu extracto para ver la ganancia o la pérdida.</p>
      ${amtInput('gv-amt', goalValue(g), 'Valor actual')}
      <button class="btn primary block gv-ok">${IC('check')}Guardar valor</button>`,
    onMount: el => el.querySelector('.gv-ok').addEventListener('click', () => {
      const v = readAmt(el, '.gv-amt');
      if (!(v >= 0) || v > MAX_AMT) { toast('Escribe el valor actual'); return; }
      put('goal', { ...g, val: v, valD: today() });
      closeSheet(s); toast('Valor actualizado');
    })
  });
}

// ---------------------------------------------------------------- Presupuestos
function budgetSheet() {
  const bud = { ...(S.settings.bud || {}) };
  const st = monthStats(mkey());
  const inc = st.inc || incomeMonthly();
  const s = openSheet({
    title: 'Presupuesto mensual',
    body: `<p class="sub" style="margin-top:0">Ponle un límite al mes a las categorías que quieras controlar. Deja en blanco las que no.</p>
      ${inc ? `<div class="note mb">Regla 50/30/20 con tu ingreso de ${money(inc)}: necesidades ${money(inc * .5)}, deseos ${money(inc * .3)} y ahorro ${money(inc * .2)}.</div>` : ''}
      <div class="group">${Object.entries(CATS_OUT).filter(([k]) => k !== 'ahorro').map(([k, c]) => `<div class="row"><span class="cat-ic" style="--cc:${c.c}">${IC(c.ic)}</span><span class="grow"><span class="t">${esc(c.n)}</span><span class="s" style="display:block">Este mes: ${money(st.byCat[k] || 0)}</span></span><input class="input bud-in" data-k="${k}" ${moneyAttrs()} value="${bud[k] ? esc(fmtN(bud[k], curDec())) : ''}" placeholder="Sin límite" aria-label="Límite para ${esc(c.n)}"></div>`).join('')}</div>
      <button class="btn primary block mt bud-ok">Guardar presupuesto</button>`,
    onMount: el => el.querySelector('.bud-ok').addEventListener('click', () => {
      const out = {};
      for (const i of el.querySelectorAll('.bud-in')) { const v = parseMoney(i.value); if (v > 0 && v <= MAX_AMT) out[i.dataset.k] = v; }
      putSettings({ bud: out }); closeSheet(s); toast('Presupuesto guardado');
    })
  });
}
