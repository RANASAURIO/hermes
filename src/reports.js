// =====================================================================
// Reportes: métricas del mes, comparación y salud financiera
// =====================================================================
A.rmonth = el => { ui.rmonth = shiftMonth(ui.rmonth, +el.dataset.d); if (ui.rmonth > mkey()) ui.rmonth = mkey(); render(); };
A.health = () => {
  const h = health(ui.rmonth);
  openSheet({
    title: 'Salud financiera',
    body: `<p class="sub" style="margin-top:0">Un puntaje de 0 a 100 con cinco partes. Mejora la que tenga menos puntos.</p><div class="group">${h.parts.map(p => `<div class="row"><span class="grow"><span class="kv"><span class="t">${esc(p.k)}</span><span class="num">${fmtN(p.v, 0)} / ${p.max}</span></span>${bar(p.v / p.max, p.v / p.max >= .75 ? 'ok sm' : p.v / p.max >= .4 ? 'warn sm' : 'bad sm')}<span class="s" style="display:block;white-space:normal">${esc(p.tip)}</span></span></div>`).join('')}</div>`
  });
};

function delta(cur, prev, lowerIsBetter = true) {
  if (!prev) return '';
  const d = (cur - prev) / prev;
  if (Math.abs(d) < 0.01) return '<span class="muted">igual que el mes anterior</span>';
  const good = lowerIsBetter ? d < 0 : d > 0;
  return `<span class="${good ? 'pos' : 'neg'}">${d > 0 ? '▲' : '▼'} ${fmtN(Math.abs(d) * 100, 0)} %</span> <span class="muted">vs. ${monthName(shiftMonth(ui.rmonth, -1))}</span>`;
}
function ring(score) {
  const r = 34, c = 2 * Math.PI * r, col = score >= 80 ? 'var(--green)' : score >= 60 ? 'var(--blue)' : score >= 40 ? 'var(--yellow)' : 'var(--red)';
  return `<svg class="ring" viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="${r}" fill="none" stroke="var(--line-2)" stroke-width="9"/><circle cx="42" cy="42" r="${r}" fill="none" stroke="${col}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(c * score / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 42 42)"/><text x="42" y="49" text-anchor="middle">${score}</text></svg>`;
}

VIEWS.reports = () => {
  const mk = ui.rmonth, st = monthStats(mk), pv = monthStats(shiftMonth(mk, -1));
  let html = topBar('Reportes', { right: `<button class="icon-btn" data-a="settings" aria-label="Ajustes">${IC('gear')}</button>` });
  html += monthNav('rmonth', 'rmonth');
  if (!st.n && !pv.n) return html + `<div class="empty"><h3>Aún no hay datos</h3><p>Cuando registres ingresos y gastos, aquí verás tus métricas del mes.</p></div>`;
  const h = health(mk);
  html += `<button class="card health" data-a="health">${ring(h.score)}<span class="grow"><span class="label">Salud financiera</span><span class="hl">${h.label}</span><span class="muted" style="font-size:14px">Toca para ver cómo mejorarla</span></span>${IC('right').replace('<svg', '<svg class="chev"')}</button>`;
  html += `<div class="stats mt"><div class="stat"><div class="v pos">${money(st.inc, { compact: st.inc >= 1e6 })}</div><div class="l">Ingresos</div></div><div class="stat"><div class="v">${money(st.out, { compact: st.out >= 1e6 })}</div><div class="l">Gastos</div></div><div class="stat"><div class="v ${st.rate != null && st.rate < 0 ? 'neg' : ''}">${st.rate == null ? '—' : fmtN(st.rate * 100, 0) + ' %'}</div><div class="l">Tasa de ahorro</div></div></div>`;
  html += `<div class="note mt">Gastos: ${delta(st.out, pv.out)}${avgSpend(3, mk) ? ` · Promedio de 3 meses: ${money(avgSpend(3, mk))}` : ''}</div>`;

  // Gastos de los últimos 6 meses
  const six = [];
  for (let i = 5; i >= 0; i--) { const k = shiftMonth(mk, -i); six.push({ y: monthStats(k).out, label: monthName(k), cur: k === mkey(), m: k }); }
  if (six.some(p => p.y > 0)) html += `<div class="section"><h2>Gastos por mes</h2></div><div class="card">${chartSlot({ type: 'bar', data: six, h: 170, fmt: y => money(y), axis: y => money(y, { compact: true }), tickX: p => MON[+p.m.slice(5) - 1], aria: 'Gastos de los últimos 6 meses' })}</div>`;

  // Por categoría
  const cats = Object.entries(st.byCat).sort((a, b) => b[1] - a[1]);
  if (cats.length) {
    const mx = cats[0][1];
    html += `<div class="section"><h2>En qué se fue el dinero</h2></div><div class="card cats">${cats.map(([k, v]) => `<div class="cat-line"><div class="kv"><span>${catIcon(k)} ${esc(catOf(k).n)}</span><b class="num">${money(v)} <span class="muted">${fmtN(v / st.out * 100, 0)} %</span></b></div><div class="pbar sm"><i style="width:${(v / mx * 100).toFixed(1)}%;background:${catOf(k).c}"></i></div></div>`).join('')}</div>`;
  }

  // Indicadores
  const sm = subMonthly();
  const dti = st.inc > 0 ? st.debtPaid / st.inc : null;
  const rows = [
    ['ant', 'Gastos hormiga', `${money(st.ant)}`, `${plural(st.antN, 'gasto', 'gastos')} · al año: ${money(st.ant * 12)} · ${delta(st.ant, pv.ant)}`],
    ['repeat', 'Suscripciones', `${money(sm)}/mes`, st.inc ? `${fmtN(sm / st.inc * 100, 1)} % de tus ingresos` : 'Costo mensual de las activas'],
    ['card', 'Pago de deudas', money(st.debtPaid), `${st.debtInt ? `De eso, ${money(st.debtInt)} fueron intereses. ` : ''}${dti == null ? 'Registra ingresos para ver la relación' : `${fmtN(dti * 100, 0)} % de tus ingresos (sano: menos del 30 %)`}`],
    ['cal', 'Pagos a tiempo', st.paid ? `${st.paid - st.late} de ${st.paid}` : '—', st.late ? `${plural(st.late, 'pago atrasado', 'pagos atrasados')}` : st.paid ? 'Todos a tiempo' : 'Sin pagos fijos registrados este mes'],
    ['piggy', 'Ahorrado en metas', money(st.saved), st.inc ? `${fmtN(st.saved / st.inc * 100, 0)} % de tus ingresos` : '']
  ];
  html += `<div class="section"><h2>Indicadores</h2></div><div class="group">${rows.map(([ic, t, v, s]) => `<div class="row">${IC(ic)}<span class="grow"><span class="kv"><span class="t">${t}</span><b class="num">${v}</b></span><span class="s" style="display:block;white-space:normal">${s}</span></span></div>`).join('')}</div>`;

  const tips = insights(mk);
  if (tips.length) html += `<div class="section"><h2>Recomendaciones</h2></div>${tips.map(a => `<div class="note ${a.t} mb">${IC(a.t === 'info' ? 'bell' : 'alert')}<span>${esc(a.m)}</span></div>`).join('')}`;
  html += `<button class="btn block mt" data-a="export-csv">${IC('download')}Exportar movimientos a CSV</button>`;
  return html;
};
