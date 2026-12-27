// =====================================================================
// Exportar todo a Excel (.xlsx) con formato: resumen, movimientos, pagos fijos,
// deudas, ahorros, presupuestos y ajustes. Sin librerías: el .xlsx es un zip de XML.
// =====================================================================
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// ---------- zip sin compresión ----------
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipStore(files) {
  const enc = new TextEncoder(), parts = [], central = [];
  let off = 0;
  const d = new Date(), dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF, dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
  for (const [name, text] of files) {
    const nm = enc.encode(name), data = enc.encode(text), crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint16(10, dt, true); h.setUint16(12, dd, true); h.setUint32(14, crc, true);
    h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
    parts.push(new Uint8Array(h.buffer), nm, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(12, dt, true); c.setUint16(14, dd, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
    c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), nm);
    off += 30 + nm.length + data.length;
  }
  const csize = central.reduce((a, p) => a + p.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
  e.setUint32(12, csize, true); e.setUint32(16, off, true);
  const all = [...parts, ...central, new Uint8Array(e.buffer)];
  const out = new Uint8Array(all.reduce((a, p) => a + p.length, 0));
  let p = 0; for (const x of all) { out.set(x, p); p += x.length; }
  return out;
}

// ---------- estilos ----------
// Colores de Hermes: verde profundo y dorado
const XS = { def: 0, title: 1, sub: 2, head: 3, text: 4, money: 5, date: 6, pct: 7, int: 8, textZ: 9, moneyZ: 10, dateZ: 11, pctZ: 12, intZ: 13, label: 14, totL: 15, totM: 16, sect: 17, big: 18, ok: 19, bad: 20, totP: 21 };
function xStyles() {
  const dec = curDec();
  const m = dec ? '#,##0.00;[Red]-#,##0.00;"-"' : '#,##0;[Red]-#,##0;"-"';
  const cell = (num, font, fill, border, extra = '') => `<xf numFmtId="${num}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0"${num ? ' applyNumberFormat="1"' : ''} applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"${extra}/></xf>`;
  const xfs = [
    cell(0, 0, 0, 0),                                  // def
    cell(0, 1, 0, 0),                                  // title
    cell(0, 2, 0, 0),                                  // sub
    cell(0, 3, 2, 1, ' horizontal="center" wrapText="1"'), // head
    cell(0, 0, 0, 2), cell(164, 0, 0, 2), cell(165, 0, 0, 2, ' horizontal="center"'), cell(166, 0, 0, 2), cell(1, 0, 0, 2, ' horizontal="center"'),
    cell(0, 0, 3, 2), cell(164, 0, 3, 2), cell(165, 0, 3, 2, ' horizontal="center"'), cell(166, 0, 3, 2), cell(1, 0, 3, 2, ' horizontal="center"'),
    cell(0, 4, 0, 2),                                  // label
    cell(0, 5, 4, 3),                                  // totL
    cell(164, 5, 4, 3),                                // totM
    cell(0, 6, 5, 0),                                  // sect
    cell(164, 7, 0, 2),                                // big
    cell(166, 8, 0, 2),                                // ok
    cell(166, 9, 0, 2),                                // bad
    cell(166, 5, 4, 3)                                 // totP
  ];
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="3"><numFmt numFmtId="164" formatCode="${esc(m)}"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/><numFmt numFmtId="166" formatCode="0.0%"/></numFmts>
<fonts count="10">
<font><sz val="11"/><color rgb="FF1F2A26"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="20"/><color rgb="FF0E3B2E"/><name val="Calibri"/><family val="2"/></font>
<font><i/><sz val="10"/><color rgb="FF7D8794"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FF1F2A26"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FF0E3B2E"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="12"/><color rgb="FF0E3B2E"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="13"/><color rgb="FF1F2A26"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FF1C8F4F"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FFC0392B"/><name val="Calibri"/><family val="2"/></font>
</fonts>
<fills count="6">
<fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF0E3B2E"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFF4F1EA"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFEADBC2"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFF6EFE0"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="4">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left/><right/><top/><bottom style="medium"><color rgb="FFC9A13A"/></bottom><diagonal/></border>
<border><left/><right/><top/><bottom style="thin"><color rgb="FFE2DED5"/></bottom><diagonal/></border>
<border><left/><right/><top style="medium"><color rgb="FFC9A13A"/></top><bottom style="medium"><color rgb="FFC9A13A"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
}

// ---------- celdas y hojas ----------
const xCol = n => { let s = ''; n++; while (n) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = (n - 1 - r) / 26; } return s; };
const xEsc = v => String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const xDate = k => (Date.UTC(...(([y, m, d]) => [y, m - 1, d])(k.split('-').map(Number))) - Date.UTC(1899, 11, 30)) / 86400000;
// Celda: v = valor, s = estilo, f = fórmula (con su valor ya calculado)
function xCell(ref, c) {
  if (c == null || c === '') return '';
  if (typeof c !== 'object') c = { v: c };
  const s = c.s != null ? ` s="${c.s}"` : '';
  if (c.f) return `<c r="${ref}"${s}><f>${xEsc(c.f)}</f><v>${Number(c.v) || 0}</v></c>`;
  if (c.v == null || c.v === '') return `<c r="${ref}"${s}/>`;
  if (typeof c.v === 'number') return Number.isFinite(c.v) ? `<c r="${ref}"${s}><v>${c.v}</v></c>` : `<c r="${ref}"${s}/>`;
  return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${xEsc(c.v)}</t></is></c>`;
}
// rows: lista de { cells: [...], ht } · cols: anchos · freeze: filas fijas arriba · filter: rango del filtro
function xSheet({ rows, cols, freeze = 0, filter = '', merges = [] }) {
  const body = rows.map((r, i) => {
    const cells = (r.cells || []).map((c, j) => xCell(xCol(j) + (i + 1), c)).join('');
    return `<row r="${i + 1}"${r.ht ? ` ht="${r.ht}" customHeight="1"` : ''}>${cells}</row>`;
  }).join('');
  const pane = freeze ? `<pane ySplit="${freeze}" topLeftCell="A${freeze + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${freeze + 1}" sqref="A${freeze + 1}"/>` : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetViews><sheetView workbookViewId="0" showGridLines="0">${pane}</sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="18"/>
<cols>${cols.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>
<sheetData>${body}</sheetData>
${filter ? `<autoFilter ref="${filter}"/>` : ''}
${merges.length ? `<mergeCells count="${merges.length}">${merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}
<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>
<pageSetup orientation="landscape" fitToHeight="0"/>
</worksheet>`;
}
// Hoja tipo tabla: título, subtítulo, encabezados, filas con franjas y fila de totales
// cols: [{ h, w, t: 'text'|'money'|'date'|'pct'|'int', sum }]
function xTable(title, subtitle, cols, data, { empty = 'Aún no hay datos.' } = {}) {
  const S0 = { text: XS.text, money: XS.money, date: XS.date, pct: XS.pct, int: XS.int };
  const SZ = { text: XS.textZ, money: XS.moneyZ, date: XS.dateZ, pct: XS.pctZ, int: XS.intZ };
  const last = xCol(cols.length - 1), H = 4;
  const rows = [
    { cells: [{ v: title, s: XS.title }], ht: 32 },
    { cells: [{ v: subtitle, s: XS.sub }] },
    { cells: [] },
    { cells: cols.map(c => ({ v: c.h, s: XS.head })), ht: 30 }
  ];
  data.forEach((r, i) => rows.push({ cells: r.map((v, j) => {
    const t = cols[j].t || 'text';
    if (t === 'date' && typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v)) v = xDate(v);
    return { v: v == null ? '' : v, s: (i % 2 ? SZ : S0)[t] };
  }) }));
  if (!data.length) rows.push({ cells: [{ v: empty, s: XS.sub }] });
  else if (cols.some(c => c.sum)) {
    const a = H + 1, b = H + data.length;
    rows.push({ cells: cols.map((c, j) => {
      if (j === 0) return { v: 'Total', s: XS.totL };
      if (!c.sum) return { v: '', s: XS.totL };
      const col = xCol(j), v = data.reduce((s, r) => s + (Number(r[j]) || 0), 0);
      return { f: `SUBTOTAL(9,${col}${a}:${col}${b})`, v: round2(v), s: XS.totM };
    }), ht: 22 });
  }
  return xSheet({ rows, cols: cols.map(c => c.w), freeze: H, filter: data.length ? `A${H}:${last}${H + data.length}` : '', merges: [`A1:${last}1`, `A2:${last}2`] });
}

// ---------- contenido ----------
const siNo = b => (b ? 'Sí' : '');
const fmtLongDate = (d = new Date()) => d.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
function xlsxBook() {
  const cur = S.settings.cur, mk = mkey(), st = monthStats(mk);
  const sub = `Hermes · generado el ${fmtLongDate()} · valores en ${cur}`;
  const sheets = [];

  // 1) Resumen
  const act = activeDebts(), gs = goals(), bl = bills().filter(b => b.on !== false);
  const debtTotal = round2(act.reduce((a, d) => a + debtBal(d), 0));
  const savTotal = round2(gs.reduce((a, g) => a + goalValue(g), 0));
  const fixedOut = round2(bl.filter(b => b.dir !== 'in').reduce((a, b) => a + b.amt * FREQ_PER_MONTH[b.freq], 0));
  const subsOut = round2(bl.filter(b => b.dir !== 'in' && b.sub).reduce((a, b) => a + b.amt * FREQ_PER_MONTH[b.freq], 0));
  const fixedIn = round2(bl.filter(b => b.dir === 'in').reduce((a, b) => a + b.amt * FREQ_PER_MONTH[b.freq], 0));
  const mins = round2(act.reduce((a, d) => a + (d.min || 0), 0));
  const h = health(mk);
  const R = [], sect = t => { R.push({ cells: [] }); R.push({ cells: [{ v: t, s: XS.sect }, { v: '', s: XS.sect }, { v: '', s: XS.sect }, { v: '', s: XS.sect }], ht: 22 }); };
  const kv = (k, v, s = XS.money, note = '') => R.push({ cells: [{ v: k, s: XS.label }, { v, s }, { v: note, s: XS.sub }] });
  R.push({ cells: [{ v: 'HERMES · Resumen financiero', s: XS.title }], ht: 34 });
  R.push({ cells: [{ v: sub, s: XS.sub }] });
  sect(`Este mes (${monthName(mk)})`);
  kv('Ingresos', st.inc); kv('Gastos', st.out); kv('Aportes a ahorros', st.saved);
  R.push({ cells: [{ v: 'Balance', s: XS.totL }, { v: st.bal, s: XS.totM }, { v: 'ingresos − gastos − ahorros', s: XS.sub }], ht: 22 });
  kv('Gastos hormiga', st.ant, XS.money, `${plural(st.antN, 'gasto', 'gastos')}`);
  if (st.rate != null) kv('Tasa de ahorro', st.rate, st.rate >= 0.2 ? XS.ok : XS.bad, 'meta: 20 % o más');
  kv('Salud financiera', `${h.score} / 100 · ${h.label}`, XS.text);
  sect('Regla 50/30/20 (sobre los ingresos del mes)');
  R.push({ cells: [{ v: 'Grupo', s: XS.head }, { v: 'Este mes', s: XS.head }, { v: '% real', s: XS.head }, { v: 'Meta', s: XS.head }], ht: 24 });
  for (const k of ['nec', 'des', 'aho']) {
    const v = Math.max(0, st.byKind[k]), pct = st.inc > 0 ? v / st.inc : null, goal = KIND_GOAL[k] / 100;
    const ok = pct == null ? true : k === 'aho' ? pct >= goal : pct <= goal;
    R.push({ cells: [{ v: KIND_LABEL[k], s: XS.label }, { v, s: XS.money }, { v: pct == null ? '' : pct, s: ok ? XS.ok : XS.bad }, { v: `${k === 'aho' ? 'mín.' : 'máx.'} ${KIND_GOAL[k]} %`, s: XS.text }] });
  }
  sect('Patrimonio');
  kv('Ahorros e inversiones', savTotal); kv('Deudas pendientes', debtTotal);
  R.push({ cells: [{ v: 'Patrimonio neto', s: XS.totL }, { v: round2(savTotal - debtTotal), s: XS.totM }, { v: 'ahorros − deudas', s: XS.sub }], ht: 22 });
  sect('Compromisos de cada mes');
  kv('Ingresos fijos', fixedIn); kv('Pagos fijos', fixedOut, XS.money, `de eso, suscripciones: ${money(subsOut)}`); kv('Cuotas mínimas de deudas', mins);
  sect('Contenido de este archivo');
  kv('Movimientos', txs().length, XS.int); kv('Pagos fijos', bills().length, XS.int); kv('Deudas', debts().length, XS.int); kv('Ahorros e inversiones', gs.length, XS.int);
  sheets.push(['Resumen', xSheet({ rows: R, cols: [30, 20, 14, 34], merges: ['A1:D1', 'A2:D2'] })]);

  // 2) Movimientos
  const linkName = t => (t.b && S.bill[t.b] ? S.bill[t.b].name : t.d && S.debt[t.d] ? S.debt[t.d].name : t.g && S.goal[t.g] ? S.goal[t.g].name : '');
  sheets.push(['Movimientos', xTable('Movimientos', sub, [
    { h: 'Fecha', w: 12, t: 'date' }, { h: 'Tipo', w: 10 }, { h: 'Categoría', w: 20 }, { h: `Monto (${cur})`, w: 16, t: 'money', sum: 1 },
    { h: 'Interés', w: 13, t: 'money', sum: 1 }, { h: 'Vinculado a', w: 22 }, { h: 'Nota', w: 34 }, { h: 'Hormiga', w: 9 }, { h: 'Atrasado', w: 9 }
  ], txs().map(t => [t.date, t.dir === 'in' ? 'Ingreso' : 'Gasto', catOf(t.cat, t.dir).n, t.dir === 'in' ? t.amt : -t.amt, t.int || '', linkName(t), t.note || '', siNo(t.ant), siNo(t.late)]),
  { empty: 'Aún no hay movimientos.' })]);

  // 3) Pagos fijos y suscripciones
  sheets.push(['Pagos fijos', xTable('Pagos fijos, suscripciones e ingresos fijos', sub, [
    { h: 'Nombre', w: 24 }, { h: 'Tipo', w: 14 }, { h: 'Categoría', w: 18 }, { h: `Monto (${cur})`, w: 15, t: 'money' }, { h: 'Frecuencia', w: 18 },
    { h: 'Próximo pago', w: 13, t: 'date' }, { h: 'Equivale al mes', w: 15, t: 'money', sum: 1 }, { h: 'Aviso (días antes)', w: 11, t: 'int' }, { h: 'Estado', w: 10 }
  ], bills().map(b => [b.name, b.dir === 'in' ? 'Ingreso fijo' : b.sub ? 'Suscripción' : 'Pago fijo', catOf(b.cat, b.dir).n, b.amt, FREQ[b.freq] || b.freq, b.due,
    b.on === false ? 0 : round2((b.dir === 'in' ? 1 : -1) * b.amt * FREQ_PER_MONTH[b.freq]), b.pre, b.on === false ? 'Pausado' : 'Activo']),
  { empty: 'Aún no hay pagos fijos.' })]);

  // 4) Deudas
  sheets.push(['Deudas', xTable('Deudas', sub, [
    { h: 'Nombre', w: 22 }, { h: 'Tipo', w: 22 }, { h: 'A quién', w: 16 }, { h: 'Monto inicial', w: 15, t: 'money', sum: 1 }, { h: 'Desde', w: 12, t: 'date' },
    { h: 'Tasa', w: 13 }, { h: 'Plazo (meses)', w: 10, t: 'int' }, { h: 'Cuota', w: 14, t: 'money', sum: 1 }, { h: 'Día de pago', w: 9, t: 'int' },
    { h: 'Abonado', w: 15, t: 'money', sum: 1 }, { h: 'A capital', w: 15, t: 'money', sum: 1 }, { h: 'Intereses', w: 14, t: 'money', sum: 1 },
    { h: 'Saldo actual', w: 15, t: 'money', sum: 1 }, { h: 'Avance', w: 9, t: 'pct' }, { h: 'Estado', w: 10 }
  ], debts().map(d => { const bal = debtBal(d); return [d.name, debtType(d).n, d.who || '', d.bal0, d.date0, d.rate ? `${fmtN(d.rate, 2)} % ${d.rtype === 'mv' ? 'M.V.' : 'E.A.'}` : 'Sin interés',
    d.term || '', d.min || 0, d.day || '', debtPaid(d.id), debtCap(d.id), debtInt(d.id), bal, d.bal0 ? 1 - bal / d.bal0 : 1, bal > 0 ? 'Activa' : 'Pagada']; }),
  { empty: 'No tienes deudas registradas.' })]);

  // 5) Ahorros e inversiones
  sheets.push(['Ahorros e inversiones', xTable('Ahorros e inversiones', sub, [
    { h: 'Nombre', w: 24 }, { h: 'Tipo', w: 24 }, { h: 'Clase', w: 11 }, { h: 'Meta', w: 15, t: 'money', sum: 1 }, { h: 'Aportado neto', w: 15, t: 'money', sum: 1 },
    { h: 'Valor actual', w: 15, t: 'money', sum: 1 }, { h: 'Avance', w: 9, t: 'pct' }, { h: 'Fecha límite', w: 12, t: 'date' }, { h: 'Aporte sugerido al mes', w: 15, t: 'money' }
  ], gs.map(g => { const t = goalType(g), v = goalValue(g); return [g.name, t.n, t.inv ? 'Inversión' : 'Ahorro', g.target || '', goalSaved(g.id), v, g.target > 0 ? v / g.target : '', g.by || '', goalMonthly(g) || '']; }),
  { empty: 'Aún no hay ahorros ni inversiones.' })]);

  // 6) Presupuestos del mes
  sheets.push(['Presupuestos', xTable(`Presupuestos · ${monthName(mk)}`, sub, [
    { h: 'Categoría', w: 22 }, { h: 'Grupo', w: 14 }, { h: 'Presupuesto', w: 15, t: 'money', sum: 1 }, { h: 'Gastado', w: 15, t: 'money', sum: 1 }, { h: 'Disponible', w: 15, t: 'money', sum: 1 }, { h: '% usado', w: 10, t: 'pct' }
  ], budgetRows(mk).map(r => [catOf(r.cat).n, KIND_LABEL[catOf(r.cat).k] || '', r.lim, r.spent, round2(r.lim - r.spent), r.pct]),
  { empty: 'No has definido presupuestos por categoría.' })]);

  // 7) Ajustes
  const s = S.settings;
  const conf = [
    ['Moneda', `${cur} · ${(CUR[cur] || {}).n || ''}`],
    ['Gasto hormiga hasta', money(s.antMax || 0)],
    ['Tema', { auto: 'Automático', light: 'Claro', dark: 'Oscuro' }[s.theme] || 'Automático'],
    ['Recordatorios de pagos', IN_APK ? (s.rem ? `Sí, a las ${pad(s.remH || 0)}:${pad(s.remM || 0)}` : 'No') : 'Solo en la app de Android'],
    ['Estrategia para pagar deudas', s.strat === 'aval' ? 'Avalancha (mayor interés primero)' : 'Bola de nieve (menor saldo primero)'],
    ['Última copia de seguridad', s.bk ? fmtLongDate(new Date(s.bk)) : 'Nunca'],
    ['Versión de Hermes', HERMES_VERSION]
  ];
  sheets.push(['Ajustes', xTable('Ajustes de la app', sub, [{ h: 'Ajuste', w: 32 }, { h: 'Valor', w: 44 }], conf)]);
  return sheets;
}

function xlsxFile(sheets) {
  const n = sheets.length;
  const files = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
    ['docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>Hermes · mis finanzas</dc:title><dc:creator>Hermes</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}</dcterms:created></cp:coreProperties>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${sheets.map(([name], i) => `<sheet name="${xEsc(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${n + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', xStyles()],
    ...sheets.map(([, xml], i) => [`xl/worksheets/sheet${i + 1}.xml`, xml])
  ];
  return zipStore(files);
}

A['export-xlsx'] = () => {
  let bytes;
  try { bytes = xlsxFile(xlsxBook()); } catch (e) { console.error(e); toast('No se pudo crear el archivo'); return; }
  saveFile(`hermes-${dkey()}.xlsx`, bytes, XLSX_MIME);
};
