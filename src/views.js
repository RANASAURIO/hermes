// =====================================================================
// Vistas
// =====================================================================
A.back = () => back();
A.tab = el => go(el.dataset.tab);
A['sheet-close'] = () => closeSheet();
A.settings = () => push({ v: 'settings' });
A.fab = () => txSheet({ dir: 'out' });
A['add-out'] = () => txSheet({ dir: 'out' });
A['add-in'] = () => txSheet({ dir: 'in' });
A['tx-open'] = el => { const t = S.tx[el.dataset.id]; if (t) txSheet({ tx: t }); };
A.pay = el => { const b = S.bill[el.dataset.id]; if (b) paySheet(b); };
A.month = el => { ui.month = shiftMonth(ui.month, +el.dataset.d); if (ui.month > mkey()) ui.month = mkey(); render(); };

function txRow(t) {
  const c = catOf(t.cat, t.dir);
  const tags = [t.ant ? '<span class="tag ant">hormiga</span>' : '', t.late ? '<span class="tag bad">atrasado</span>' : '', t.g ? '<span class="tag gold">meta</span>' : ''].join('');
  const sub = t.d && t.int ? `Capital ${money(t.amt - t.int)} · interés ${money(t.int)}` : t.note ? c.n : relDate(t.date);
  return `<button class="row tx" data-a="tx-open" data-id="${t.id}">${catIcon(t.cat, t.dir)}<span class="grow"><span class="t">${esc(t.note || c.n)}</span><span class="s" style="display:block">${esc(sub)}${tags}</span></span><span class="end amt-v ${t.dir === 'in' ? 'pos' : ''}">${money(t.dir === 'in' ? t.amt : -t.amt)}</span></button>`;
}
function billRow(b, { action = true } = {}) {
  const d = daysBetween(today(), b.due);
  const when = d < 0 ? `<span class="tag bad">venció ${relDate(b.due)}</span>` : d === 0 ? '<span class="tag warn">vence hoy</span>' : d <= b.pre ? `<span class="tag warn">vence ${relDate(b.due)}</span>` : `${b.dir === 'in' ? 'Llega' : 'Vence'} el ${fmtDate(b.due)}`;
  return `<div class="row">${catIcon(b.cat, b.dir)}<button class="grow plain" data-a="bill-edit" data-id="${b.id}"><span class="t">${esc(b.name)}</span><span class="s wrap" style="display:block">${money(b.amt)} · ${when}</span></button>${action ? `<button class="btn sm ${d <= 0 || b.dir === 'in' ? 'primary' : ''}" data-a="pay" data-id="${b.id}">${b.dir === 'in' ? 'Recibir' : 'Pagar'}</button>` : ''}</div>`;
}

// ---------------------------------------------------------------- Inicio
VIEWS.home = () => {
  const mk = mkey(), st = monthStats(mk);
  const h = new Date().getHours();
  const hi = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  const od = overdue(), up = upcoming(7), inc = pendingIncome();
  const empty = !txs().length && !bills().length;
  const alerts = insights(mk).filter(x => x.t !== 'info').slice(0, 3);
  let html = topBar('Hermes', { cls: 'brand', right: `<button class="icon-btn" data-a="settings" aria-label="Ajustes">${IC('gear')}</button>` });
  html += demoBanner();
  html += `<div class="hello"><div class="date">${hi}. Hoy es ${fmtDate(today(), { long: true })}.</div></div>`;
  html += `<div class="card hero"><div class="label">Disponible en ${monthName(mk)}</div><div class="big ${st.bal < 0 ? 'neg' : ''}">${money(st.bal)}</div>
    <div class="kv3"><div><span>Ingresos</span><b class="pos">${money(st.inc)}</b></div><div><span>Gastos</span><b>${money(st.out)}</b></div><div><span>Ahorrado</span><b class="gold">${money(st.saved)}</b></div></div>
    <div class="btn-row mt"><button class="btn" data-a="add-in">${IC('up')}Ingreso</button><button class="btn primary" data-a="add-out">${IC('down')}Gasto</button></div></div>`;
  if (empty) {
    html += `<div class="card mt"><h3 style="margin:0 0 6px">Empieza en 3 pasos</h3><ol class="steps"><li>Registra tu <b>salario</b> como ingreso fijo para que Hermes te recuerde cuándo llega.</li><li>Agrega tus <b>pagos fijos</b> (arriendo, luz, internet) y tus <b>suscripciones</b>: te avisamos antes de que venzan.</li><li>Anota cada <b>gasto</b> con el botón +. Los pequeños se marcan como gasto hormiga.</li></ol>
      <div class="btn-row"><button class="btn" data-a="new-bill" data-k="inc">Mi salario</button><button class="btn" data-a="new-bill" data-k="bill">Un pago fijo</button></div></div>`;
  }
  if (inc.length) html += `<div class="section"><h2>Ingresos por registrar</h2></div><div class="group">${inc.map(b => billRow(b)).join('')}</div>`;
  if (od.length || up.length) {
    html += `<div class="section"><h2>${od.length ? 'Pagos pendientes' : 'Próximos pagos'}</h2><button class="link" data-a="tab" data-tab="pays">Ver todos</button></div>
      <div class="group">${[...od, ...up].slice(0, 6).map(b => billRow(b)).join('')}</div>`;
  }
  if (alerts.length) html += `<div class="section"><h2>Atención</h2></div>${alerts.map(a => `<div class="note ${a.t} mb">${IC('alert')}<span>${esc(a.m)}</span></div>`).join('')}`;
  if (st.ant > 0) html += `<div class="card mt ant-card"><div class="kv"><span>${IC('ant')} Gastos hormiga del mes</span><b>${money(st.ant)}</b></div><div class="muted" style="font-size:14px;margin-top:4px">${plural(st.antN, 'gasto pequeño', 'gastos pequeños')}. En un año serían ${money(st.ant * 12)}.</div></div>`;
  html += backupNudge();
  const last = txs().slice(0, 6);
  if (last.length) html += `<div class="section"><h2>Últimos movimientos</h2><button class="link" data-a="tab" data-tab="moves">Ver todos</button></div><div class="group">${last.map(txRow).join('')}</div>`;
  return html;
};

// ---------------------------------------------------------------- Movimientos
A.filter = el => { ui.filter = el.dataset.f; render(); };
I.q = el => { ui.q = el.value; render(); };
VIEWS.moves = () => {
  const mk = ui.month, st = monthStats(mk);
  const q = ui.q.trim().toLowerCase();
  let xs = txMonth(mk);
  if (ui.filter === 'out') xs = xs.filter(t => t.dir === 'out');
  if (ui.filter === 'in') xs = xs.filter(t => t.dir === 'in');
  if (ui.filter === 'ant') xs = xs.filter(t => t.ant);
  if (q) xs = xs.filter(t => (t.note || '').toLowerCase().includes(q) || catOf(t.cat, t.dir).n.toLowerCase().includes(q));
  const days = {};
  for (const t of xs) (days[t.date] = days[t.date] || []).push(t);
  const chips = [['all', 'Todos'], ['out', 'Gastos'], ['in', 'Ingresos'], ['ant', 'Hormiga']];
  let html = topBar('Movimientos', { right: `<button class="icon-btn" data-a="settings" aria-label="Ajustes">${IC('gear')}</button>` });
  html += monthNav('month', 'month');
  html += `<div class="stats"><div class="stat"><div class="v pos">${money(st.inc, { compact: st.inc >= 1e6 })}</div><div class="l">Ingresos</div></div><div class="stat"><div class="v">${money(st.out, { compact: st.out >= 1e6 })}</div><div class="l">Gastos</div></div><div class="stat"><div class="v ${st.bal < 0 ? 'neg' : ''}">${money(st.bal, { compact: Math.abs(st.bal) >= 1e6 })}</div><div class="l">Balance</div></div></div>`;
  html += `<div class="search mt">${IC('search')}<input type="search" data-i="q" data-keep="q" value="${esc(ui.q)}" placeholder="Buscar por nota o categoría" aria-label="Buscar movimientos"></div>`;
  html += `<div class="chips mt">${chips.map(([k, l]) => `<button class="chip" data-a="filter" data-f="${k}" aria-pressed="${ui.filter === k}">${l}</button>`).join('')}</div>`;
  const keys = Object.keys(days);
  if (!keys.length) html += `<div class="empty"><h3>${q || ui.filter !== 'all' ? 'Nada con ese filtro' : 'Sin movimientos este mes'}</h3><p>Toca + para registrar un gasto o un ingreso.</p></div>`;
  for (const k of keys) {
    const sum = days[k].reduce((a, t) => a + (t.dir === 'in' ? t.amt : -t.amt), 0);
    html += `<div class="section day-h"><h2>${esc(fmtDate(k, { long: true }))}</h2><span class="muted num">${money(sum, { sign: true })}</span></div><div class="group">${days[k].map(txRow).join('')}</div>`;
  }
  return html;
};

// ---------------------------------------------------------------- Pagos
A['pays-tab'] = el => { ui.paysTab = el.dataset.k; render(); };
A['new-bill'] = el => billSheet({ kind: el.dataset.k });
A['bill-edit'] = el => { const b = S.bill[el.dataset.id]; if (b) billSheet({ bill: b }); };
A['bill-menu'] = el => {
  const b = S.bill[el.dataset.id]; if (!b) return;
  const items = [{ icon: 'edit', label: 'Editar', fn: () => billSheet({ bill: b }) }];
  if (b.on) {
    if (b.freq !== 'once') items.push({ icon: 'skip', label: b.dir === 'in' ? 'Saltar este pago' : 'Omitir este cobro', fn: () => { skipBill(b); toast(`Pasó al ${fmtDate(S.bill[b.id].due)}`); } });
    items.push({ icon: 'pause', label: b.sub ? 'Cancelar suscripción' : 'Pausar', fn: () => { put('bill', { ...b, on: false }); toast(b.sub ? 'Suscripción cancelada' : 'Pausado'); } });
  } else items.push({ icon: 'play', label: 'Reactivar', fn: () => put('bill', { ...b, on: true, due: b.due < today() ? today() : b.due }) });
  items.push({ icon: 'trash', label: 'Eliminar', danger: true, fn: () => { const c = remove('bill', b.id); toast('Eliminado', 'Deshacer', () => restore('bill', c)); } });
  menuSheet(b.name, items);
};
A.strat = el => putSettings({ strat: el.dataset.v });
A['new-debt'] = () => debtSheet();
A['debt-open'] = el => push({ v: 'debt', id: el.dataset.id });

VIEWS.pays = () => {
  const tabs = [['bills', 'Pagos fijos'], ['subs', 'Suscripciones'], ['debts', 'Deudas'], ['inc', 'Ingresos']];
  let html = topBar('Pagos', { right: `<button class="icon-btn" data-a="settings" aria-label="Ajustes">${IC('gear')}</button>` });
  html += `<div class="chips">${tabs.map(([k, l]) => `<button class="chip" data-a="pays-tab" data-k="${k}" aria-pressed="${ui.paysTab === k}">${l}</button>`).join('')}</div>`;
  const listOf = (xs, kind, emptyT, emptyP, addL) => {
    const on = xs.filter(b => b.on), off = xs.filter(b => !b.on);
    let h = '';
    if (!xs.length) h += `<div class="empty"><h3>${emptyT}</h3><p>${emptyP}</p></div>`;
    if (on.length) h += `<div class="group mt">${on.map(b => billRow(b).replace('</div>', `<button class="icon-btn sm" data-a="bill-menu" data-id="${b.id}" aria-label="Opciones de ${esc(b.name)}">${IC('dots')}</button></div>`)).join('')}</div>`;
    if (off.length) h += `<div class="section"><h2>${kind === 'sub' ? 'Canceladas' : 'En pausa o terminados'}</h2></div><div class="group dim">${off.map(b => `<div class="row">${catIcon(b.cat, b.dir)}<span class="grow"><span class="t">${esc(b.name)}</span><span class="s" style="display:block">${money(b.amt)} ${FREQ_SHORT[b.freq]}</span></span><button class="icon-btn sm" data-a="bill-menu" data-id="${b.id}" aria-label="Opciones de ${esc(b.name)}">${IC('dots')}</button></div>`).join('')}</div>`;
    return h + `<button class="btn block mt" data-a="new-bill" data-k="${kind}">${IC('plus')}${addL}</button>`;
  };
  const all = bills();
  if (ui.paysTab === 'bills') {
    const xs = all.filter(b => b.dir === 'out' && !b.sub);
    const fx = round2(xs.filter(b => b.on).reduce((a, b) => a + b.amt * FREQ_PER_MONTH[b.freq], 0));
    if (xs.length) html += `<div class="note mt">Tus pagos fijos suman unos <b>${money(fx)}</b> al mes.${IN_APK ? '' : ' En la app de Android recibes avisos antes de cada vencimiento.'}</div>`;
    html += listOf(xs, 'bill', 'Sin pagos fijos', 'Agrega arriendo, servicios, cuotas o cualquier factura. Te avisamos antes de que venza.', 'Agregar pago');
  } else if (ui.paysTab === 'subs') {
    const xs = all.filter(b => b.sub);
    const sm = subMonthly();
    if (xs.length) html += `<div class="card mt"><div class="kv"><span>Costo mensual</span><b class="num big2">${money(sm)}</b></div><div class="muted" style="font-size:14px">Al año: ${money(sm * 12)}${monthStats(mkey()).inc ? ` · ${fmtN(sm / monthStats(mkey()).inc * 100, 1)} % de tus ingresos del mes` : ''}</div></div>`;
    html += listOf(xs, 'sub', 'Sin suscripciones', 'Registra Netflix, Spotify, el gimnasio… y mira cuánto suman al mes.', 'Agregar suscripción');
  } else if (ui.paysTab === 'inc') {
    const xs = all.filter(b => b.dir === 'in');
    if (xs.length) html += `<div class="note mt">Ingresos fijos de unos <b>${money(incomeMonthly())}</b> al mes. Toca <b>Recibir</b> cuando te paguen y queda registrado.</div>`;
    html += listOf(xs, 'inc', 'Sin ingresos fijos', 'Registra tu salario (mensual o quincenal) y otros ingresos que se repiten.', 'Agregar ingreso fijo');
  } else {
    const ds = debts(), act = debtOrder(), done = paidDebts();
    const total = act.reduce((a, d) => a + debtBal(d), 0), mins = act.reduce((a, d) => a + d.min, 0);
    const projInt = act.reduce((a, d) => { const p = payoff(debtBal(d), mrate(d), d.min); return p ? a + p.int : a; }, 0);
    const debtRow = (d, first) => {
      const bal = debtBal(d), pct = d.bal0 ? 1 - bal / d.bal0 : 1;
      const sub = bal > 0 ? `${money(bal)} · ${d.rate ? `${fmtN(d.rate, 2)} % ${d.rtype === 'mv' ? 'mensual' : 'E.A.'}` : 'sin interés'}` : `Pagada · intereses pagados: ${money(debtInt(d.id))}`;
      return `<button class="row" data-a="debt-open" data-id="${d.id}">${first ? '<span class="first">1</span>' : tIcon(debtType(d))}<span class="grow"><span class="t">${esc(d.name)}</span><span class="s" style="display:block">${sub}</span>${bal > 0 ? bar(pct, 'sm') : ''}</span>${IC('right').replace('<svg', '<svg class="chev"')}</button>`;
    };
    if (act.length) {
      html += `<div class="card mt"><div class="kv"><span>Debes en total (capital)</span><b class="num big2">${money(total)}</b></div><div class="muted" style="font-size:14px">Cuotas: ${money(mins)} al mes${projInt ? ` · Intereses por pagar si sigues así: ${money(projInt)}` : ''}</div></div>`;
      if (act.length > 1) html += `<div class="section"><h2>Estrategia</h2><div class="seg" role="group"><button data-a="strat" data-v="snow" aria-pressed="${S.settings.strat !== 'aval'}">Bola de nieve</button><button data-a="strat" data-v="aval" aria-pressed="${S.settings.strat === 'aval'}">Avalancha</button></div></div>
        <div class="note">${S.settings.strat === 'aval' ? 'Avalancha: paga el mínimo en todas y abona lo extra a la de <b>mayor interés</b>. Pagas menos intereses.' : 'Bola de nieve: paga el mínimo en todas y abona lo extra a la de <b>menor saldo</b>. Ver deudas cerradas motiva.'} Empieza por <b>${esc(act[0].name)}</b>.</div>`;
      html += `<div class="group mt">${act.map((d, i) => debtRow(d, i === 0 && act.length > 1)).join('')}</div>`;
    } else if (!ds.length) html += `<div class="empty"><h3>Sin deudas</h3><p>Registra tarjetas, préstamos o lo que le debes a alguien, y lleva el control de cada abono: cuánto va a capital y cuánto a intereses.</p></div>`;
    else html += `<div class="note mt">¡No tienes deudas pendientes!</div>`;
    html += `<button class="btn block mt" data-a="new-debt">${IC('plus')}Agregar deuda</button>`;
    if (done.length) html += `<div class="section"><h2>Deudas pagadas</h2></div><div class="group dim">${done.map(d => debtRow(d, false)).join('')}</div>`;
  }
  return html;
};

VIEWS.debt = ({ id }) => {
  const d = S.debt[id];
  if (!d || d.del) return `${topBar('Deuda', { backBtn: true })}<div class="empty"><h3>Esta deuda ya no existe</h3></div>`;
  const bal = debtBal(d), cap = debtCap(d.id), int = debtInt(d.id), r = mrate(d), p = payoff(bal, r, d.min);
  const pays = debtTx(d.id);
  let html = topBar(d.name, { backBtn: true, right: `<button class="icon-btn" data-a="debt-edit" data-id="${d.id}" aria-label="Editar deuda">${IC('edit')}</button>` });
  html += `<div class="card hero"><div class="label">${esc(debtType(d).n)}${d.who ? ` · ${esc(d.who)}` : ''}</div><div class="big">${money(bal)}</div><div class="muted" style="font-size:14px">Saldo de capital${bal <= 0 ? ' · pagada' : ''}</div>${bar(d.bal0 ? cap / d.bal0 : 1)}
    <div class="kv3"><div><span>A capital</span><b class="pos">${money(cap)}</b></div><div><span>Intereses pagados</span><b class="neg">${money(int)}</b></div><div><span>Cuota</span><b>${d.min ? money(d.min) : '—'}</b></div></div>
    ${bal > 0 ? `<button class="btn primary block mt" data-a="debt-pay" data-id="${d.id}">${IC('check')}Registrar abono</button>` : ''}</div>`;
  const rows = [
    ['Deuda inicial', money(d.bal0)],
    ['Tasa de interés', d.rate ? `${fmtN(d.rate, 2)} % ${d.rtype === 'mv' ? 'mensual' : 'efectivo anual'}${d.rtype === 'mv' ? '' : ` (${fmtN(r * 100, 2)} % mensual)`}` : 'Sin interés'],
    d.term ? ['Plazo', plural(d.term, 'mes', 'meses')] : null,
    d.day ? ['Día de pago', String(d.day)] : null,
    bal > 0 && r ? ['Interés de este mes', money(bal * r)] : null
  ].filter(Boolean);
  html += `<div class="group mt">${rows.map(([k, v]) => `<div class="row"><span class="grow">${k}</span><b class="num">${v}</b></div>`).join('')}</div>`;
  if (bal > 0) html += `<div class="note mt">${!d.min ? 'Escribe la cuota mensual (o el plazo) para calcular cuándo terminas y cuánto pagarás en intereses.'
    : !p ? '<b>La cuota no alcanza a cubrir los intereses: la deuda crece.</b> Sube el abono.'
    : `Pagando ${money(d.min)} al mes terminas en <b>${plural(p.n, 'mes', 'meses')}</b> (${monthName(shiftMonth(mkey(), p.n))}). Te faltan por pagar unos <b>${money(bal + p.int)}</b>: ${money(bal)} de capital y ${money(p.int)} de intereses.`}</div>`;
  if (pays.length) html += `<div class="section"><h2>Abonos</h2></div><div class="group">${pays.map(txRow).join('')}</div>`;
  return html;
};
A['debt-edit'] = el => debtSheet(S.debt[el.dataset.id]);
A['debt-pay'] = el => debtPaySheet(S.debt[el.dataset.id]);

// ---------------------------------------------------------------- Ahorros e inversiones
A['new-goal'] = () => goalSheet();
A['goal-add'] = el => goalMoveSheet(S.goal[el.dataset.id]);
A['goal-out'] = el => goalMoveSheet(S.goal[el.dataset.id], true);
A['goal-val'] = el => goalValueSheet(S.goal[el.dataset.id]);
A['goal-edit'] = el => goalSheet(S.goal[el.dataset.id]);
A['goal-open'] = el => push({ v: 'goal', id: el.dataset.id });
A.budget = () => budgetSheet();
const gainTxt = (v, base) => { const g = v - base; return !base || Math.abs(g) < 0.5 ? '' : `<span class="${g >= 0 ? 'pos' : 'neg'}">${money(g, { sign: true })} (${fmtN(g / base * 100, 1)} %)</span>`; };
function goalRow(g) {
  const t = goalType(g), sv = goalSaved(g.id), val = goalValue(g), pct = g.target > 0 ? val / g.target : 0, mo = goalMonthly(g);
  const sub = g.target > 0 ? (pct >= 1 ? '¡Meta cumplida!' : mo ? `Aporta ${money(mo)} al mes para el ${fmtDate(g.by)}` : g.by ? `Para el ${fmtDate(g.by)}` : `Faltan ${money(g.target - val)}`)
    : g.by ? `${g.kind === 'cdt' ? 'Vence' : 'Para'} el ${fmtDate(g.by)}` : t.n;
  const gain = t.inv && g.valD ? gainTxt(val, sv) : '';
  return `<div class="row goal"><button class="grow plain row-open" data-a="goal-open" data-id="${g.id}">${tIcon(t)}<span class="grow"><span class="t">${esc(g.name)}</span>
    <span class="s" style="display:block"><b class="num">${money(val)}</b>${g.target > 0 ? ` de ${money(g.target)}` : ''}${gain ? ` · ${gain}` : ''}</span><span class="s" style="display:block">${esc(sub)}</span>${g.target > 0 ? bar(pct, pct >= 1 ? 'ok sm' : 'gold sm') : ''}</span></button>
    <button class="btn sm primary" data-a="goal-add" data-id="${g.id}" aria-label="Aportar a ${esc(g.name)}">${IC('plus')}</button></div>`;
}
VIEWS.goals = () => {
  const gs = goals(), mk = mkey(), br = budgetRows(mk), st = monthStats(mk);
  let html = topBar('Metas', { right: `<button class="icon-btn" data-a="settings" aria-label="Ajustes">${IC('gear')}</button>` });
  html += `<div class="section"><h2>Ahorros e inversiones</h2><button class="link" data-a="new-goal">Agregar</button></div>`;
  if (!gs.length) html += `<div class="card"><p style="margin:0 0 12px">Lleva tu ahorro (con o sin una meta), tu fondo de emergencia y tus inversiones: CDT, fondos de inversión colectiva, acciones, pensión voluntaria…</p><button class="btn primary block" data-a="new-goal">${IC('plus')}Agregar el primero</button></div>`;
  else {
    const sav = gs.filter(g => !goalType(g).inv), inv = gs.filter(g => goalType(g).inv);
    const tSav = sav.reduce((a, g) => a + goalValue(g), 0), tInv = inv.reduce((a, g) => a + goalValue(g), 0), base = inv.reduce((a, g) => a + goalSaved(g.id), 0);
    html += `<div class="card"><div class="kv3" style="border:0;padding:0"><div><span>Ahorrado</span><b class="gold">${money(tSav)}</b></div><div><span>Invertido</span><b>${money(tInv)}</b></div><div><span>Total</span><b>${money(tSav + tInv)}</b></div></div>${inv.length && gainTxt(tInv, base) ? `<div class="muted mt" style="font-size:14px">Ganancia de las inversiones: ${gainTxt(tInv, base)}</div>` : ''}</div>`;
    if (sav.length) html += `<div class="section"><h2 class="sm">Ahorro</h2></div><div class="group">${sav.map(goalRow).join('')}</div>`;
    if (inv.length) html += `<div class="section"><h2 class="sm">Inversiones</h2></div><div class="group">${inv.map(goalRow).join('')}</div>`;
  }
  html += `<div class="section"><h2>Presupuesto de ${monthName(mk)}</h2><button class="link" data-a="budget">${br.length ? 'Editar' : 'Definir'}</button></div>`;
  if (!br.length) html += `<div class="note">Ponle un límite mensual a categorías como comida fuera, compras o café. Te avisamos al llegar al 80 % y al pasarte.</div>`;
  else html += `<div class="group">${br.map(r => `<div class="row">${catIcon(r.cat)}<span class="grow"><span class="kv"><span class="t">${esc(catOf(r.cat).n)}</span><span class="num ${r.pct > 1 ? 'neg' : ''}">${money(r.spent)} / ${money(r.lim)}</span></span>${bar(r.pct, r.pct > 1 ? 'bad sm' : r.pct >= .8 ? 'warn sm' : 'sm')}<span class="s" style="display:block">${r.pct > 1 ? `Te pasaste por ${money(r.spent - r.lim)}` : `Quedan ${money(r.lim - r.spent)}`}</span></span></div>`).join('')}</div>`;
  // Regla 50/30/20
  if (st.inc > 0) {
    html += `<div class="section"><h2>Regla 50/30/20</h2></div><div class="card">${['nec', 'des', 'aho'].map(k => {
      const v = Math.max(0, st.byKind[k]), pct = v / st.inc, goal = KIND_GOAL[k] / 100;
      const ok = k === 'aho' ? pct >= goal : pct <= goal;
      return `<div class="kk"><div class="kv"><span>${KIND_LABEL[k]} <span class="muted">(meta ${k === 'aho' ? 'mín.' : 'máx.'} ${KIND_GOAL[k]} %)</span></span><b class="${ok ? 'pos' : 'neg'}">${fmtN(pct * 100, 0)} %</b></div>${bar(pct / (goal * 2), ok ? 'ok sm' : 'bad sm')}</div>`;
    }).join('')}<p class="muted" style="font-size:13px;margin:8px 0 0">Necesidades: vivienda, servicios, mercado, transporte, salud, educación y deudas. Deseos: lo demás. Ahorro: aportes a tus ahorros e inversiones, menos los retiros.</p></div>`;
  }
  return html;
};

// Detalle de un ahorro o inversión: aportes y retiros (se pueden corregir o borrar)
VIEWS.goal = ({ id }) => {
  const g = S.goal[id];
  if (!g || g.del) return `${topBar('Ahorro', { backBtn: true })}<div class="empty"><h3>Ya no existe</h3></div>`;
  const t = goalType(g), sv = goalSaved(g.id), val = goalValue(g), moves = goalTx(g.id);
  let html = topBar(g.name, { backBtn: true, right: `<button class="icon-btn" data-a="goal-edit" data-id="${g.id}" aria-label="Editar">${IC('edit')}</button>` });
  html += `<div class="card hero"><div class="label">${esc(t.n)}</div><div class="big">${money(val)}</div>
    ${t.inv ? `<div class="muted" style="font-size:14px">Aportado: ${money(sv)}${g.valD ? ` · ${gainTxt(val, sv) || 'sin cambio'} · valor del ${fmtDate(g.valD)}` : ''}</div>` : ''}
    ${g.target > 0 ? `${bar(val / g.target, val >= g.target ? 'ok' : 'gold')}<div class="muted" style="font-size:14px">${val >= g.target ? '¡Meta cumplida!' : `Faltan ${money(g.target - val)} de ${money(g.target)}`}${goalMonthly(g) ? ` · aporta ${money(goalMonthly(g))} al mes` : ''}</div>` : ''}
    <div class="btn-row mt"><button class="btn" data-a="goal-out" data-id="${g.id}">${IC('up')}Retirar</button><button class="btn primary" data-a="goal-add" data-id="${g.id}">${IC('plus')}Aportar</button></div>
    ${t.inv ? `<button class="btn block mt" data-a="goal-val" data-id="${g.id}">${IC('trend')}Actualizar valor actual</button>` : ''}</div>`;
  html += moves.length ? `<div class="section"><h2>Movimientos</h2></div><div class="note mb">Toca un aporte para corregir el monto o eliminarlo.</div><div class="group">${moves.map(txRow).join('')}</div>`
    : '<div class="empty"><p>Aún no hay aportes.</p></div>';
  return html;
};
