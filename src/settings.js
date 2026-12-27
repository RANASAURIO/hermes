// =====================================================================
// Ajustes, recordatorios y copias de seguridad
// =====================================================================
VIEWS.settings = () => {
  const st = S.settings;
  const seg = (key, opts) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button data-a="set" data-k="${key}" data-v="${v}" aria-pressed="${String(st[key]) === String(v)}">${l}</button>`).join('')}</div>`;
  const counts = `${plural(live('tx').length, 'movimiento', 'movimientos')}, ${plural(live('bill').length, 'pago fijo', 'pagos fijos')}, ${plural(live('debt').length, 'deuda', 'deudas')} y ${plural(live('goal').length, 'meta', 'metas')}`;
  const where = 'Tus datos se guardan solo en este teléfono. Si desinstalas la app, se borran: haz una copia en Google Drive de vez en cuando. La copia es un archivo sin cifrar: guárdalo en un lugar privado.';
  return `${topBar('Ajustes', { backBtn: true })}
    <div class="section"><h2>Dinero</h2></div>
    <div class="group">
      <div class="row"><span class="grow"><span class="t">Moneda</span></span><select class="input" data-i="set-cur" style="width:auto;min-height:42px" aria-label="Moneda">${CURRENCIES.map(([c, n]) => `<option value="${c}" ${st.cur === c ? 'selected' : ''}>${c} · ${esc(n)}</option>`).join('')}</select></div>
      <div class="row"><span class="grow"><span class="t">Gasto hormiga</span><span class="s" style="display:block;white-space:normal">Los gastos de hasta este monto se marcan solos como hormiga</span></span><input class="input" style="width:130px;text-align:right;min-height:42px" ${moneyAttrs()} data-i="set-ant" value="${esc(fmtN(st.antMax, curDec()))}" aria-label="Monto máximo de un gasto hormiga"></div>
    </div>
    ${IN_APK ? reminderSection() : `<div class="section"><h2>Recordatorios</h2></div><div class="note">Los avisos de pagos por vencer llegan en la app de Android, aunque esté cerrada. En la web los ves en Inicio cada vez que la abres.</div>${apkLink() ? `<a class="btn primary block mt" href="${esc(apkLink())}" rel="noopener noreferrer">${IC('download')}Descargar la app de Android (APK)</a>` : ''}`}
    <div class="section"><h2>Apariencia</h2></div>
    <div class="group"><div class="row"><span class="grow"><span class="t">Tema</span></span>${seg('theme', [['auto', 'Auto'], ['light', 'Claro'], ['dark', 'Oscuro']])}</div></div>
    ${VAULT_ON ? securitySection() : ''}
    <div class="section"><h2>Exportar</h2></div>
    <div class="note mb">Genera un archivo con todo lo que has registrado y configurado en la app, listo para abrir en Excel o Google Sheets.</div>
    <div class="group">
      <button class="row" data-a="export-xlsx">${IC('sheet')}<span class="grow"><span class="t">Exportar todo a Excel</span><span class="s" style="display:block">Todo en un archivo .xlsx con formato</span></span></button>
      <button class="row" data-a="export-csv">${IC('download')}<span class="grow"><span class="t">Exportar movimientos a CSV</span><span class="s" style="display:block">Para abrir en Excel o Google Sheets</span></span></button>
    </div>
    ${DEMO ? demoDataSection(counts) : `<div class="section"><h2>Tus datos</h2></div>
    <div class="note mb">${where}<br><span class="muted">${counts}. ${lastBackupText()}</span></div>
    <div class="group">
      <button class="row" data-a="backup-drive">${IC('cloud')}<span class="grow"><span class="t">Copia en Google Drive</span><span class="s" style="display:block">Para recuperar todo en otro teléfono</span></span></button>
      <button class="row" data-a="export-json">${IC('download')}<span class="grow"><span class="t">Exportar copia de seguridad</span><span class="s" style="display:block">Archivo .json con todo</span></span></button>
      <button class="row" data-a="import">${IC('upload')}<span class="grow"><span class="t">Importar copia</span><span class="s" style="display:block">Desde un .json del teléfono o de Drive</span></span></button>
    </div>
    <div class="group mt"><button class="row" data-a="wipe" style="color:var(--red)">${IC('trash')}<span class="grow"><span class="t">Borrar todos mis datos</span></span></button></div>`}
    <p class="muted" style="font-size:13px;text-align:center;margin-top:24px">Hermes ${esc(HERMES_VERSION)}. Software libre (GPL-3.0), sin anuncios, sin cuentas y sin rastreo: tus datos son tuyos.</p>`;
};

// ---------- demostración web ----------
function demoBanner() {
  if (!DEMO) return '';
  const apk = apkLink();
  return `<div class="demo-bar"><span class="grow"><b>Demostración.</b> Son datos de ejemplo: prueba lo que quieras. Nada se guarda y todo se borra al cerrar la página.</span>
    ${apk ? `<a class="btn primary sm" href="${esc(apk)}" rel="noopener noreferrer">${IC('download')}Descargar la app</a>` : ''}</div>`;
}
function demoDataSection(counts) {
  return `<div class="section"><h2>Demostración</h2></div>
    <div class="note mb">Esta página es un ejemplo de cómo funciona Hermes. Lo que registres aquí no se guarda: se borra al cerrar la pestaña. Para llevar tus finanzas de verdad, instala la app de Android: allí tus datos quedan cifrados y protegidos con un PIN.<br><span class="muted">Ahora hay ${counts}.</span></div>
    <div class="group">
      <button class="row" data-a="demo-reset">${IC('repeat')}<span class="grow"><span class="t">Volver a los datos de ejemplo</span></span></button>
      <button class="row" data-a="demo-empty">${IC('trash')}<span class="grow"><span class="t">Empezar vacía</span><span class="s" style="display:block">Para probar la app desde cero</span></span></button>
    </div>`;
}
function demoLoad(data) {
  loadData(JSON.stringify(data));
  saveLocal(true); applyTheme(); syncReminders();
  ui.stack = []; ui.tab = 'home'; ui.month = ui.rmonth = mkey(); render(); window.scrollTo(0, 0);
}
A['demo-reset'] = () => { demoLoad(demoSeed()); toast('Datos de ejemplo restaurados'); };
A['demo-empty'] = () => { demoLoad({ settings: {} }); toast('La demostración quedó vacía'); };
// En GitHub Pages (usuario.github.io/repositorio/) el APK está en Releases del mismo repositorio
function apkLink() {
  const m = /^([a-z0-9-]+)\.github\.io$/i.exec(location.hostname);
  const repo = location.pathname.split('/').filter(Boolean)[0];
  return m && repo ? `https://github.com/${m[1]}/${repo}/releases/latest/download/Hermes.apk` : '';
}
A.set = el => putSettings({ [el.dataset.k]: el.dataset.v });
I['set-cur'] = el => { if (CUR[el.value]) { putSettings({ cur: el.value }); toast(`Moneda: ${CUR[el.value].n}. Los montos guardados no se convierten.`); } };
I['set-ant'] = el => { const v = parseMoney(el.value); if (v >= 0 && v <= MAX_AMT) { Object.assign(S.settings, { antMax: v, u: now() }); VER++; saveLocal(); } };

function applyTheme() {
  const t = S.settings.theme;
  const dark = t === 'dark' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const m = $('meta[name="theme-color"]'); if (m) m.content = dark ? '#151E1B' : '#E9EEEC';
  if (IN_APK && !SPLASH_ON) try { window.HermesAndroid.bars(dark); } catch (e) {}
}
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { applyTheme(); render(); }); } catch (e) {}

// ---------- recordatorios de pagos (solo APK) ----------
// La app nativa (Rem.smali) suena una vez al día a la hora elegida y busca la línea de hoy: "AAAA-MM-DD|texto".
function reminderSection() {
  const st = S.settings;
  const time = st.rem ? `<div class="row"><span class="grow"><span class="t">Hora del aviso</span></span><input type="time" class="input" data-i="rem-time" value="${pad(st.remH)}:${pad(st.remM)}" aria-label="Hora del aviso" style="width:auto;min-height:42px"></div>` : '';
  return `<div class="section"><h2>Recordatorios</h2></div><div class="group">${switchHtml(st.rem, 'Avisos de pagos', 'Antes de que venza cada pago y el mismo día, aunque la app esté cerrada', 'data-a="tog" data-k="rem"')}${time}</div>`;
}
A.tog = el => {
  const k = el.dataset.k, on = !S.settings[k];
  putSettings({ [k]: on });
  if (k === 'rem' && on) try { window.HermesAndroid.askNotify(); } catch (e) {}
};
I['rem-time'] = el => {
  const [h, m] = String(el.value).split(':').map(Number);
  if (!(Number.isInteger(h) && h >= 0 && h <= 23 && Number.isInteger(m) && m >= 0 && m <= 59)) return;
  Object.assign(S.settings, { remH: h, remM: m, u: now() }); saveLocal(); syncReminders();
};
window.hermesNotif = ok => toast(ok ? 'Te avisaremos antes de cada pago' : 'Activa las notificaciones de Hermes en los ajustes de Android');

// Arma los avisos de los próximos 60 días: el día del vencimiento y "pre" días antes
function reminderLines(days = 60) {
  const t0 = today(), end = addDays(t0, days), by = {};
  const add = (k, txt) => { if (k >= t0 && k <= end) (by[k] = by[k] || []).push(txt); };
  const late = overdue();
  if (late.length) for (let i = 0; i < 3; i++) add(addDays(t0, i), `Tienes ${plural(late.length, 'pago vencido', 'pagos vencidos')}: ${late.map(b => b.name).join(', ')}`);
  for (const b of activeBills()) {
    let due = b.due, guard = 0;
    while (due && due <= addDays(end, b.pre) && guard++ < 80) {
      if (due >= t0) {
        const name = `${String(b.name).replace(/\s+/g, ' ').trim()} (${money(b.amt)})`;
        add(due, `Hoy vence: ${name}`);
        if (b.pre > 0) add(addDays(due, -b.pre), `En ${plural(b.pre, 'día', 'días')} vence: ${name}`);
      }
      due = nextDue(due, b.freq, b.dom);
    }
  }
  return Object.keys(by).sort().map(k => {
    const xs = by[k];
    const txt = xs.length === 1 ? xs[0] : `${xs[0]} y ${plural(xs.length - 1, 'aviso más', 'avisos más')}`;
    return `${k}|${txt.replace(/[\n|]/g, ' ').slice(0, 160)}`;
  }).join('\n');
}
let remTimer = null;
function syncReminders() {
  if (!IN_APK || !window.HermesAndroid || typeof window.HermesAndroid.remind !== 'function') return;
  if (VAULT_ON && !unlocked()) return; // bloqueada: S está vacío y borraría los avisos
  clearTimeout(remTimer);
  remTimer = setTimeout(() => {
    const st = S.settings;
    try { window.HermesAndroid.remind(!!st.rem, st.remH | 0, st.remM | 0, reminderLines(), ''); } catch (e) {}
  }, 300);
}

// ---------- exportar ----------
function exportData() {
  const out = { app: 'hermes', v: 1, exported: new Date().toISOString(), settings: S.settings };
  for (const k of KINDS) out[k] = live(k);
  return out;
}
// En Android el guardado termina después, cuando la app nativa llama a hermesSaved
let SAVING = null;
window.hermesSaved = ok => {
  if (ok && SAVING === 'backup') markBackup();
  SAVING = null;
  toast(ok ? 'Archivo guardado' : 'No se guardó el archivo');
};
// text puede ser texto o bytes (Uint8Array, p. ej. un .xlsx): a Android los bytes van en base64
function saveFile(filename, text, mime, kind = null) {
  const bin = text instanceof Uint8Array;
  if (IN_APK) {
    try { SAVING = kind; window.HermesAndroid.save(filename, mime, bin ? 'base64,' + toB64(text) : text); return; } catch (e) { SAVING = null; }
  }
  try {
    const url = URL.createObjectURL(new Blob([text], { type: mime }));
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    if (kind === 'backup') markBackup();
    toast('Archivo descargado');
  } catch (e) { if (bin) toast('No se pudo descargar el archivo'); else copySheet(filename, text); }
}
function toB64(b) { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }
async function shareFile(filename, text, mime) {
  let file;
  try { file = new File([text], filename, { type: mime }); } catch (e) { return false; }
  if (!navigator.canShare || !navigator.canShare({ files: [file] })) return false;
  try { await navigator.share({ files: [file], title: filename }); return true; }
  catch (e) { return e && e.name === 'AbortError' ? null : false; }
}
function copySheet(filename, text) {
  const s = openSheet({
    title: 'Copia el contenido',
    body: `<p class="sub" style="margin-top:0">Aquí no se puede descargar el archivo. Copia el texto y guárdalo en un archivo llamado <b>${esc(filename)}</b>.</p>
      <textarea class="input" readonly style="min-height:180px;font-family:monospace;font-size:12px">${esc(text.slice(0, 200000))}</textarea>
      <button class="btn primary block mt cp">${IC('copy')}Copiar</button>`,
    onMount: el => el.querySelector('.cp').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(text); toast('Copiado'); closeSheet(s); }
      catch (e) { const ta = el.querySelector('textarea'); ta.focus(); ta.select(); toast('Selecciona el texto y cópialo'); }
    })
  });
}

// ---------- copia de seguridad (Google Drive) ----------
function markBackup() { putSettings({ bk: now() }); }
function lastBackupText() {
  const bk = S.settings.bk;
  if (!bk) return 'Todavía no has hecho una copia.';
  const d = Math.floor((startOfDay(now()) - startOfDay(bk)) / DAY);
  return d < 1 ? 'Última copia: hoy.' : `Última copia: hace ${plural(d, 'día', 'días')}.`;
}
function backupNudge() {
  if (DEMO) return '';
  const st = S.settings, t = now();
  if (live('tx').length < 10 || t - (st.bk || 0) < 14 * DAY || t < (st.bkLater || 0)) return '';
  return `<div class="note mt" role="status"><span><b>Haz una copia de seguridad</b><br>${lastBackupText()} Guárdala en Google Drive para no perder tus datos si cambias de teléfono.
    <span class="btn-row mt" style="display:flex"><button class="btn" data-a="backup-later">Más tarde</button><button class="btn primary" data-a="backup-drive">Copiar a Drive</button></span></span></div>`;
}
A['backup-later'] = () => { putSettings({ bkLater: now() + 7 * DAY }); toast('Te lo recordamos en una semana'); };
const canShareFiles = () => { try { return !IN_APK && !!navigator.canShare && navigator.canShare({ files: [new File(['{}'], 'a.json', { type: 'application/json' })] }); } catch (e) { return false; } };
A['backup-drive'] = () => {
  const steps = IN_APK
    ? ['Toca <b>Continuar</b>: se abre la ventana de Android para guardar.', 'Toca el menú <b>☰</b> (arriba a la izquierda) y elige <b>Drive</b>.', 'Elige una carpeta, por ejemplo «Hermes», y toca <b>Guardar</b>.']
    : canShareFiles()
      ? ['Toca <b>Continuar</b>: se abre el menú de compartir.', 'Elige <b>Drive</b>.', 'Elige una carpeta y toca <b>Subir</b>.']
      : ['Toca <b>Continuar</b>: se descarga el archivo de la copia.', 'Abre <b>drive.google.com</b> con tu cuenta de Google.', 'Arrastra el archivo a una carpeta de tu Drive.'];
  const s = openSheet({
    title: 'Copia en Google Drive',
    body: `<ol style="margin:0 0 12px;padding-left:22px;line-height:1.5">${steps.map(x => `<li style="margin-bottom:6px">${x}</li>`).join('')}</ol>
      <p class="muted" style="font-size:14px;margin:0">Para recuperarla en otro teléfono: Ajustes → Importar copia → elige el archivo desde Drive.</p>
      <button class="btn primary block mt bk-go">Continuar</button>`,
    onMount: el => el.querySelector('.bk-go').addEventListener('click', () => { closeSheet(s); backupNow(true); })
  });
};
async function backupNow(drive) {
  const name = `hermes-copia-${dkey()}.json`, text = JSON.stringify(exportData(), null, 1), mime = 'application/json';
  if (drive && !IN_APK) {
    const r = await shareFile(name, text, mime);
    if (r) { markBackup(); toast('Copia guardada'); return; }
    if (r === null) return;
  }
  saveFile(name, text, mime, 'backup');
}
A['export-json'] = () => backupNow(false);

// Una celda que empieza con = + - @ se ejecuta como fórmula en Excel o Sheets: se le antepone ' para que sea texto
const csvCell = v => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};
A['export-csv'] = () => {
  const rows = [['Fecha', 'Tipo', 'Categoría', `Monto (${S.settings.cur})`, 'Nota', 'Hormiga', 'Atrasado'].map(csvCell).join(',')];
  for (const t of txs().slice().reverse()) {
    rows.push([t.date, t.dir === 'in' ? 'Ingreso' : 'Gasto', catOf(t.cat, t.dir).n, String(t.dir === 'in' ? t.amt : -t.amt), t.note || '', t.ant ? 'sí' : '', t.late ? 'sí' : ''].map(csvCell).join(','));
  }
  saveFile(`hermes-movimientos-${dkey()}.csv`, '\ufeff' + rows.join('\n'), 'text/csv');
};

// ---------- importar ----------
A.import = () => {
  let parsed = null;
  const s = openSheet({
    title: 'Importar copia',
    body: `<p class="sub" style="margin-top:0">Elige el archivo .json que exportaste (puede estar en Google Drive), o pega su contenido.</p>
      <input type="file" ${IN_APK ? '' : 'accept=".json,application/json"'} class="im-file input" style="padding:10px">
      <textarea class="input mt im-txt" placeholder="…o pega aquí el contenido de la copia" style="font-family:monospace;font-size:12px"></textarea>
      <div class="im-sum mt"></div>
      <div class="im-act mt hide"><div class="btn-row"><button class="btn im-rep">Reemplazar todo</button><button class="btn primary im-merge">Combinar</button></div>
      <p class="muted" style="font-size:13px">Combinar añade lo de la copia sin borrar lo que ya tienes. Reemplazar deja solo lo que hay en la copia.</p></div>`,
    onMount: el => {
      const sum = el.querySelector('.im-sum'), act = el.querySelector('.im-act');
      const fail = msg => { parsed = null; sum.innerHTML = msg ? `<div class="note bad">${esc(msg)}</div>` : ''; act.classList.add('hide'); };
      const show = txt => {
        if (!txt.trim()) return fail('');
        if (txt.length > MAX_IMPORT) return fail('El archivo es demasiado grande para ser una copia de la app (más de 20 MB).');
        let j = null;
        try { j = cleanBackup(JSON.parse(txt)); } catch (e) {}
        if (!j) return fail('Este archivo no es una copia de Hermes. Elige el .json que exportaste desde Ajustes.');
        parsed = j;
        sum.innerHTML = `<div class="note">La copia tiene ${plural(j.tx.length, 'movimiento', 'movimientos')}, ${plural(j.bill.length, 'pago fijo', 'pagos fijos')}, ${plural(j.debt.length, 'deuda', 'deudas')} y ${plural(j.goal.length, 'meta', 'metas')}${j.exported ? `, exportada el ${fmtDate(dkey(new Date(j.exported)), { year: true })}` : ''}.${j.skipped ? ` Se omitirán ${plural(j.skipped, 'elemento dañado', 'elementos dañados')}.` : ''}</div>`;
        act.classList.remove('hide');
      };
      el.querySelector('.im-file').addEventListener('change', e => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        if (f.size > MAX_IMPORT) { fail('El archivo es demasiado grande para ser una copia de la app (más de 20 MB).'); return; }
        const r = new FileReader(); r.onload = () => { el.querySelector('.im-txt').value = ''; show(String(r.result)); }; r.readAsText(f);
      });
      el.querySelector('.im-txt').addEventListener('input', e => show(e.target.value));
      el.querySelector('.im-merge').addEventListener('click', () => { if (parsed) { importData(parsed, false); closeSheet(s); } });
      el.querySelector('.im-rep').addEventListener('click', async () => {
        if (!parsed) return;
        if (!await confirmSheet({ title: '¿Reemplazar todos tus datos?', text: 'Lo que tienes ahora se borrará y quedará solo lo que trae la copia.', ok: 'Reemplazar', danger: true })) return;
        importData(parsed, true); closeSheet(s);
      });
    }
  });
};
// j viene de cleanBackup: ids y campos ya revisados
function importData(j, replace) {
  const t = now();
  if (replace) for (const k of KINDS) for (const r of Object.values(S[k])) if (!r.del) S[k][r.id] = { ...r, del: 1, u: t };
  let n = 0;
  for (const k of KINDS) {
    for (const r of j[k]) {
      const l = Object.prototype.hasOwnProperty.call(S[k], r.id) ? S[k][r.id] : null;
      if (!replace && l && !l.del && (l.u || 0) >= (r.u || 0)) continue;
      S[k][r.id] = { ...r, u: t + 1 }; n++;
    }
  }
  if (j.settings && replace) { S.settings = { ...DEFAULT_SETTINGS, ...j.settings, bk: S.settings.bk, u: t + 1 }; applyTheme(); }
  VER++; saveLocal(true); syncReminders(); render();
  toast(`Importaste ${plural(n, 'elemento', 'elementos')}`);
}
A.wipe = async () => {
  if (!await confirmSheet({ title: '¿Borrar todos tus datos?', text: 'Se eliminan de este dispositivo los movimientos, pagos fijos, deudas y metas. Haz una copia antes si quieres conservarlos.', ok: 'Borrar todo', danger: true })) return;
  const t = now();
  for (const k of KINDS) for (const r of Object.values(S[k])) if (!r.del) S[k][r.id] = { ...r, del: 1, u: t };
  VER++; saveLocal(true); syncReminders(); ui.stack = []; ui.tab = 'home'; render();
  toast('Datos borrados');
};
