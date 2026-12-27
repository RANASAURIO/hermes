// =====================================================================
// Registro de pantallas y acciones (delegación de eventos en main.js)
// =====================================================================
// Sin prototipo: un data-a="constructor" no encuentra nada que ejecutar
const VIEWS = Object.create(null);
const A = Object.create(null); // acciones de clic: data-a
const I = Object.create(null); // acciones de escritura: data-i

// =====================================================================
// Iconos
// =====================================================================
const IC = (() => {
  const p = {
    home: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
    chart: '<path d="M4 20V4"/><path d="M4 20h16"/><rect x="7" y="11" width="3" height="6" rx=".5"/><rect x="12" y="7" width="3" height="10" rx=".5"/><rect x="17" y="13" width="3" height="4" rx=".5"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    right: '<path d="m9 6 6 6-6 6"/>',
    back: '<path d="m15 6-6 6 6 6"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="M6.5 7 7.5 20h9l1-13"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    download: '<path d="M12 4v11"/><path d="m7 10.5 5 5 5-5"/><path d="M4.5 19.5h15"/>',
    upload: '<path d="M12 15.5V4.5"/><path d="m7 9 5-5 5 5"/><path d="M4.5 19.5h15"/>',
    cloud: '<path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.1 4.75 4.75 0 0 0 7 18.5z"/><path d="M12 16v-5"/><path d="m9.5 13.5 2.5-2.5 2.5 2.5"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    alert: '<path d="M12 3.5 21.5 20h-19z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.2" r=".9" fill="currentColor"/>',
    skip: '<path d="M5 5.5v13l9-6.5z"/><path d="M18 5.5v13"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    play: '<path d="M7 4.5v15l12.5-7.5z"/>',
    up: '<path d="M12 19V5"/><path d="m6 11 6-6 6 6"/>',
    down: '<path d="M12 5v14"/><path d="m6 13 6 6 6-6"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    // categorías
    bolt: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>',
    cart: '<path d="M3 4h2.5l2.2 11h10.6l2-8H7"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>',
    bus: '<rect x="4.5" y="3.5" width="15" height="14" rx="2.5"/><path d="M4.5 11h15M8 17.5V20M16 17.5V20"/><circle cx="8.5" cy="14.3" r=".8" fill="currentColor"/><circle cx="15.5" cy="14.3" r=".8" fill="currentColor"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
    book: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z"/><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/>',
    card: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>',
    food: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10"/><path d="M17 21V3c-2 1.5-3 4-3 7h3"/>',
    coffee: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8.5 3.5c-.8 1 .8 2 0 3M12 3.5c-.8 1 .8 2 0 3"/>',
    repeat: '<path d="M17 3.5 20 6.5 17 9.5"/><path d="M4 11.5V10a3.5 3.5 0 0 1 3.5-3.5H20"/><path d="M7 20.5 4 17.5l3-3"/><path d="M20 12.5V14a3.5 3.5 0 0 1-3.5 3.5H4"/>',
    star: '<path d="m12 3.8 2.5 5.1 5.6.8-4 3.9 1 5.6-5.1-2.7-5 2.7.9-5.6-4-3.9 5.6-.8z"/>',
    bag: '<path d="M5 8h14l-1 12.5H6z"/><path d="M9 10V6.5a3 3 0 0 1 6 0V10"/>',
    gift: '<rect x="3.5" y="8.5" width="17" height="4" rx="1"/><path d="M5 12.5v8h14v-8M12 8.5v12"/><path d="M12 8.5S10.5 4 8.2 4.6c-1.6.4-1.2 3.9 3.8 3.9zM12 8.5s1.5-4.5 3.8-3.9c1.6.4 1.2 3.9-3.8 3.9z"/>',
    paw: '<circle cx="7" cy="10" r="1.8"/><circle cx="10.5" cy="6.5" r="1.8"/><circle cx="14.5" cy="6.5" r="1.8"/><circle cx="18" cy="10" r="1.8"/><path d="M12.5 11.5c-2.5 0-5 3.6-5 6 0 1.6 1.4 2.3 2.8 2l2.2-.6 2.2.6c1.4.3 2.8-.4 2.8-2 0-2.4-2.5-6-5-6z"/>',
    piggy: '<path d="M4.5 11.5a7 6 0 0 1 12.5-3.2L20 7.5l-.6 3.3A6 6 0 0 1 20 12.5c0 2-1.1 3.7-2.8 4.8V20h-3v-1.6a8.8 8.8 0 0 1-3.2 0V20H8v-2.6A6.5 6.5 0 0 1 4.5 11.5z"/><path d="M9.5 7.5h3.5"/><circle cx="15.5" cy="11" r=".8" fill="currentColor"/>',
    dots: '<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z"/><path d="m8.8 12 2.2 2.2 4.2-4.4"/>',
    bank: '<path d="M3.5 9.5 12 4l8.5 5.5z"/><path d="M5.5 10.5v6.5M9.8 10.5v6.5M14.2 10.5v6.5M18.5 10.5v6.5M3.5 20h17"/>',
    pie: '<path d="M11 4.6A7.9 7.9 0 1 0 19.4 13H11z"/><path d="M14 3.5a7 7 0 0 1 6.5 6.5H14z"/>',
    trend: '<path d="M3.5 17.5 9 12l4 4 7.5-8"/><path d="M15 8h5.5v5.5"/>',
    umbrella: '<path d="M3.5 12a8.5 8.5 0 0 1 17 0z"/><path d="M12 12v6a2 2 0 0 1-4 0"/><path d="M12 3.5v-1"/>',
    coin: '<circle cx="12" cy="12" r="8.5"/><path d="M14.6 9.4c-.5-.9-1.5-1.4-2.6-1.4-1.5 0-2.6.8-2.6 2 0 2.8 5.4 1.4 5.4 4.1 0 1.2-1.2 2-2.8 2-1.2 0-2.3-.6-2.8-1.5M12 6.3V8M12 16.1v1.6"/>',
    car: '<path d="M4 16v-3.5L6 7.5h12l2 5V16z"/><path d="M4 12.5h16"/><circle cx="7.5" cy="16.5" r="1.7"/><circle cx="16.5" cy="16.5" r="1.7"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><path d="M12 14.5v2"/>',
    sheet: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9.5h16M4 14.5h16M10 4v16"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12 20 3M17 6l2.5 2.5M14.5 8.5 17 11"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.8-3.8 3.8-6 7.5-6s6.7 2.2 7.5 6"/>',
    wallet: '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3"/><rect x="4" y="8" width="16.5" height="11.5" rx="2"/><path d="M20.5 12h-4a1.8 1.8 0 0 0 0 3.6h4"/>',
    ant: '<circle cx="7" cy="13" r="2.2"/><circle cx="12" cy="13" r="2.2"/><circle cx="17.5" cy="12.5" r="3"/><path d="M19 9.5 21 7M18 9.5 18.5 6.5M5.5 15.5 4 19M8.5 15.3 9 19M11 15.3 10.5 19M13 15.3 14 19M6 11 4.5 8M12 10.8 12 8"/>'
  };
  return name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p[name] || p.dots}</svg>`;
})();
const tIcon = t => `<span class="cat-ic" style="--cc:${t.c}">${IC(t.ic)}</span>`; // ícono de un tipo de deuda o de ahorro
const catIcon = (id, dir) => { const c = catOf(id, dir); return `<span class="cat-ic" style="--cc:${c.c}">${IC(c.ic)}</span>`; };

// =====================================================================
// Navegación
// =====================================================================
const TABS = [['home', 'Inicio', 'home'], ['moves', 'Movimientos', 'list'], ['pays', 'Pagos', 'cal'], ['goals', 'Metas', 'target'], ['reports', 'Reportes', 'chart']];
const ui = { tab: 'home', stack: [], month: mkey(), rmonth: mkey(), filter: 'all', q: '', paysTab: 'bills' };
const IN_APK = !!window.HermesAndroid;
let SPLASH_ON = !!document.getElementById('splash');
const STANDALONE = typeof HERMES_PWA !== 'undefined' && HERMES_PWA && /^https?:/.test(location.protocol);

function go(tab) {
  ui.tab = tab; ui.stack = [];
  render(); window.scrollTo(0, 0);
}
function push(v) {
  ui.stack.push(v);
  if (STANDALONE) try { history.pushState({ h: 1 }, ''); } catch (e) {}
  render(); window.scrollTo(0, 0);
}
function back() {
  if (sheets.length) { closeSheet(); return; }
  if (ui.stack.length) { ui.stack.pop(); render(); window.scrollTo(0, 0); }
}
if (STANDALONE) window.addEventListener('popstate', () => {
  if (sheets.length) closeSheet();
  else if (ui.stack.length) { ui.stack.pop(); render(); }
});

let renderQueued = false;
function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => { renderQueued = false; render(); });
}

function render() {
  if (!$('#view')) return; // bloqueada (APK) o aún sin pintar
  const top = ui.stack[ui.stack.length - 1];
  let html = '';
  try {
    if (top) html = VIEWS[top.v](top);
    else html = VIEWS[ui.tab]();
  } catch (e) {
    console.error(e);
    html = `<div class="top"><h1>Algo falló</h1></div><div class="note">No se pudo mostrar esta pantalla. Vuelve a Inicio e inténtalo otra vez.</div>`;
  }
  const keep = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.keep;
  const sel = keep ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
  $('#view').innerHTML = html;
  if (keep) { const el = $(`[data-keep="${keep}"]`); if (el) { el.focus(); try { el.setSelectionRange(sel[0], sel[1]); } catch (e) {} } }
  $$('.tab').forEach(b => b.setAttribute('aria-current', b.dataset.tab === ui.tab ? 'page' : 'false'));
  const fab = $('#fab');
  if (fab) fab.classList.toggle('hide', !!top || !['home', 'moves'].includes(ui.tab));
  drawCharts($('#view'));
}

function topBar(title, { backBtn = false, right = '', cls = '' } = {}) {
  return `<header class="top">${backBtn ? `<button class="icon-btn" data-a="back" aria-label="Volver">${IC('back')}</button>` : ''}<h1 class="${String(title).length > 18 ? 'long' : ''} ${cls}">${esc(title)}</h1>${right}</header>`;
}
// Selector de mes: ‹ diciembre ›
function monthNav(key, action) {
  const cur = ui[key];
  const isNow = cur === mkey();
  return `<div class="mnav"><button class="icon-btn sm" data-a="${action}" data-d="-1" aria-label="Mes anterior">${IC('back')}</button>
    <b>${esc(monthName(cur))}${isNow ? '' : ''}</b>
    <button class="icon-btn sm" data-a="${action}" data-d="1" aria-label="Mes siguiente" ${isNow ? 'disabled' : ''}>${IC('right')}</button></div>`;
}
const bar = (pct, cls = '') => `<div class="pbar ${cls}"><i style="width:${Math.max(0, Math.min(100, pct * 100)).toFixed(1)}%"></i></div>`;

// =====================================================================
// Campos numéricos: no aceptan letras ni símbolos y se formatean mientras se escribe
//   data-money: dinero con puntos de miles · data-pct: porcentaje · data-int="31": entero con tope
// =====================================================================
function reformat(el, fmt, sig) {
  const v = el.value, pos = el.selectionStart == null ? v.length : el.selectionStart;
  let n = 0;
  for (let i = 0; i < pos; i++) if (sig.test(v[i])) n++;
  const nv = fmt(v);
  if (nv !== v) el.value = nv;
  let p = 0;
  for (let k = 0; p < nv.length && k < n; p++) if (sig.test(nv[p])) k++;
  try { if (document.activeElement === el) el.setSelectionRange(p, p); } catch (e) {}
}
function numInput(el, e) {
  // en teclados con punto decimal, el punto escrito se toma como coma
  if (e && e.data === '.' && (el.dataset.pct != null || curDec() > 0) && el.value.split(',').length < 2) {
    const p = el.selectionStart;
    if (p > 0 && el.value[p - 1] === '.') { el.value = el.value.slice(0, p - 1) + ',' + el.value.slice(p); el.setSelectionRange(p, p); }
  }
  if (el.dataset.money != null) reformat(el, v => fmtTyping(v), /[\d,]/);
  else if (el.dataset.pct != null) reformat(el, fmtPct, /[\d,]/);
  else if (el.dataset.int != null) {
    const max = Math.max(1, parseInt(el.dataset.int, 10) || 99);
    reformat(el, v => { const d = v.replace(/\D/g, '').replace(/^0+/, '').slice(0, String(max).length); return d && +d > max ? String(max) : d; }, /\d/);
  }
}
const moneyAttrs = () => `data-money inputmode="${curDec() ? 'decimal' : 'numeric'}" maxlength="22" autocomplete="off" enterkeyhint="done"`;

// =====================================================================
// Hojas, toasts
// =====================================================================
const sheets = [];
function openSheet({ title = '', body = '', foot = '', cls = '', onMount = null, onClose = null }) {
  const scrim = document.createElement('div');
  scrim.className = 'scrim';
  scrim.innerHTML = `<div class="sheet ${cls}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="grab"></div>
    <div class="sheet-h"><h3>${esc(title)}</h3><button class="icon-btn" data-a="sheet-close" aria-label="Cerrar">${IC('x')}</button></div>
    <div class="sheet-b">${body}</div>${foot ? `<div class="sheet-f">${foot}</div>` : ''}</div>`;
  scrim.addEventListener('click', e => { if (e.target === scrim) closeSheet(); });
  document.body.appendChild(scrim);
  const entry = { el: scrim, onClose };
  sheets.push(entry);
  if (STANDALONE) try { history.pushState({ s: 1 }, ''); } catch (e) {}
  if (onMount) onMount(scrim.querySelector('.sheet'));
  return entry;
}
function closeSheet(entry) {
  const e = entry || sheets[sheets.length - 1];
  if (!e) return;
  const i = sheets.indexOf(e);
  if (i >= 0) sheets.splice(i, 1);
  e.el.remove();
  if (e.onClose) e.onClose();
}

function confirmSheet({ title, text = '', ok = 'Aceptar', danger = false, cancel = 'Cancelar' }) {
  return new Promise(res => {
    let done = false;
    const s = openSheet({
      title,
      body: `${text ? `<p class="sub" style="margin:0 0 18px">${text}</p>` : ''}<div class="btn-row"><button class="btn" data-r="0">${esc(cancel)}</button><button class="btn ${danger ? 'danger' : 'primary'}" data-r="1">${esc(ok)}</button></div>`,
      onClose: () => { if (!done) res(false); },
      onMount: el => el.addEventListener('click', e => {
        const b = e.target.closest('[data-r]');
        if (!b) return;
        done = true; closeSheet(s); res(b.dataset.r === '1');
      })
    });
  });
}

function menuSheet(title, items) {
  const s = openSheet({
    title, cls: 'menu',
    body: `<div class="group">${items.map((it, i) => `<button class="row ${it.danger ? 'danger' : ''}" data-mi="${i}">${IC(it.icon)}<span class="grow">${esc(it.label)}</span></button>`).join('')}</div>`,
    onMount: el => el.addEventListener('click', e => {
      const b = e.target.closest('[data-mi]');
      if (!b) return;
      closeSheet(s);
      items[+b.dataset.mi].fn();
    })
  });
}

let toastTimer;
function toast(msg, action, fn) {
  const old = $('.toast'); if (old) old.remove();
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status');
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action)}</button>` : ''}`;
  if (action) t.querySelector('button').onclick = () => { t.remove(); fn && fn(); };
  document.body.appendChild(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), action ? 5000 : 3000);
}

// Botón atrás de Android (lo llama la app nativa). Devuelve true si la app lo manejó.
window.hermesBack = () => {
  try {
    if (sheets.length) { closeSheet(); return true; }
    if (ui.stack.length) { back(); return true; }
    if (ui.tab !== 'home') { go('home'); return true; }
  } catch (e) {}
  return false;
};
