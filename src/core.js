'use strict';
// =====================================================================
// Utilidades
// =====================================================================
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const now = () => Date.now();
const pad = n => String(n).padStart(2, '0');
const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseD = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const mkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const DOW = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const DOW_L = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MON = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MON_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DAY = 864e5;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-\d{2}$/;

const nf = {};
function fmtN(n, dec = 1, group = true) {
  if (n == null || n === '' || isNaN(n)) return '';
  const k = dec + '|' + group;
  nf[k] = nf[k] || new Intl.NumberFormat('es-CO', { maximumFractionDigits: dec, useGrouping: group });
  return nf[k].format(n);
}
function plural(n, one, many) { return `${fmtN(n, 0)} ${n === 1 ? one : many}`; }
const round2 = v => Math.round(v * 100) / 100;

// ---------- dinero ----------
const curDec = () => (CUR[S.settings.cur] || { d: 2 }).d;
const mf = {};
function money(v, { sign = false, compact = false } = {}) {
  if (v == null || isNaN(v)) return '';
  const cur = CUR[S.settings.cur] ? S.settings.cur : 'COP';
  const dec = curDec();
  const k = cur + dec + compact;
  try {
    mf[k] = mf[k] || new Intl.NumberFormat('es-CO', compact
      ? { style: 'currency', currency: cur, notation: 'compact', maximumFractionDigits: 1 }
      : { style: 'currency', currency: cur, minimumFractionDigits: 0, maximumFractionDigits: dec });
  } catch (e) { mf[k] = new Intl.NumberFormat('es-CO', { maximumFractionDigits: dec }); }
  const s = mf[k].format(Math.abs(v)).replace(/\s/g, ' ');
  return (v < 0 ? '−' : sign && v > 0 ? '+' : '') + s;
}
// Lee lo que escribe la persona: "80.000", "80,000", "1.250,50", "1,250.50", "12,5"
function parseMoney(s) {
  if (s == null) return NaN;
  let t = String(s).trim().replace(/[^\d.,-]/g, '');
  if (!t || t === '-') return NaN;
  const neg = t.startsWith('-'); t = t.replace(/-/g, '');
  const nc = (t.match(/,/g) || []).length, np = (t.match(/\./g) || []).length;
  let v;
  if (!nc && !np) v = Number(t);
  else if (nc && np) {
    // los dos: el último es el decimal y el otro separa miles
    const dec = t.lastIndexOf(',') > t.lastIndexOf('.') ? ',' : '.';
    const [i, f] = [t.slice(0, t.lastIndexOf(dec)), t.slice(t.lastIndexOf(dec) + 1)];
    v = Number(i.replace(/[.,]/g, '') + '.' + f);
  } else {
    const sep = nc ? ',' : '.', parts = t.split(sep);
    // repetido ("1.250.000") o seguido de exactamente 3 dígitos ("80.000"): separa miles
    if (parts.length > 2 || parts[1].length === 3) v = Number(parts.join(''));
    else v = Number(parts[0] + '.' + parts[1]);
  }
  if (!isFinite(v)) return NaN;
  if (curDec() === 0) v = Math.round(v);
  return round2(neg ? -v : v);
}
// Formato mientras se escribe un monto: solo dígitos, puntos de miles y (si la moneda usa centavos) una coma decimal
function fmtTyping(s, dec = curDec()) {
  s = String(s ?? '').replace(dec > 0 ? /[^\d,]/g : /\D/g, '');
  const ci = s.indexOf(',');
  let i = ci >= 0 ? s.slice(0, ci) : s;
  const f = ci >= 0 ? s.slice(ci + 1).replace(/,/g, '').slice(0, dec) : null;
  i = i.replace(/^0+(?=\d)/, '').slice(0, 13);
  const g = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return f == null ? g : `${g || '0'},${f}`;
}
// Porcentaje: hasta 3 enteros y 2 decimales con coma ("28,5")
function fmtPct(s) {
  s = String(s ?? '').replace(/\./g, ',').replace(/[^\d,]/g, ''); // en un porcentaje el punto también es decimal
  const ci = s.indexOf(',');
  let i = (ci >= 0 ? s.slice(0, ci) : s).replace(/^0+(?=\d)/, '').slice(0, 3);
  if (ci >= 0) i = `${i || '0'},${s.slice(ci + 1).replace(/,/g, '').slice(0, 2)}`;
  return i;
}
const parsePct = s => { const v = parseFloat(String(s ?? '').replace(/\./g, '').replace(',', '.')); return isFinite(v) ? v : NaN; };

// ---------- fechas ----------
function startOfDay(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
const today = () => dkey();
const daysBetween = (a, b) => Math.round((parseD(b) - parseD(a)) / DAY);
function addDays(k, n) { const d = parseD(k); d.setDate(d.getDate() + n); return dkey(d); }
const monthLen = (y, m) => new Date(y, m + 1, 0).getDate(); // m: 0-11
function addMonths(k, n, dom) {
  const d = parseD(k);
  const day = dom || d.getDate();
  const t = new Date(d.getFullYear(), d.getMonth() + n, 1);
  t.setDate(Math.min(day, monthLen(t.getFullYear(), t.getMonth())));
  return dkey(t);
}
function shiftMonth(mk, n) { const [y, m] = mk.split('-').map(Number); return mkey(new Date(y, m - 1 + n, 1)); }
const monthRange = mk => { const [y, m] = mk.split('-').map(Number); return [`${mk}-01`, `${mk}-${pad(monthLen(y, m - 1))}`]; };
function monthName(mk, short = false) {
  const [y, m] = mk.split('-').map(Number);
  const n = short ? MON[m - 1] : MON_L[m - 1];
  return y === new Date().getFullYear() ? n : `${n} ${y}`;
}
function fmtDate(k, opts = {}) {
  const d = parseD(k), y = new Date().getFullYear();
  let s = `${opts.long ? DOW_L[d.getDay()] + ' ' : ''}${d.getDate()} ${opts.long ? 'de ' + MON_L[d.getMonth()] : MON[d.getMonth()]}`;
  if (d.getFullYear() !== y || opts.year) s += ` ${opts.long ? 'de ' : ''}${d.getFullYear()}`;
  return s;
}
function relDate(k) {
  const d = daysBetween(today(), k);
  if (d === 0) return 'hoy';
  if (d === 1) return 'mañana';
  if (d === -1) return 'ayer';
  if (d > 1 && d < 7) return `en ${d} días`;
  if (d < -1 && d > -7) return `hace ${-d} días`;
  return fmtDate(k);
}

// =====================================================================
// Estado y almacenamiento local
// =====================================================================
// No cambies esta clave: ahí viven los datos de quienes ya usan la app.
const LS_KEY = 'hermes.v1';
// La web publicada es solo una demostración: trae datos de ejemplo, los guarda en la pestaña
// (sessionStorage) y todo se borra al cerrarla. En el APK los datos van cifrados (ver vault.js).
const DEMO = typeof HERMES_PWA !== 'undefined' && HERMES_PWA;
const VAULT_ON = typeof HERMES_APK !== 'undefined' && HERMES_APK;
const DEMO_KEY = 'hermes.demo';
const DEFAULT_SETTINGS = { cur: 'COP', antMax: 15000, theme: 'auto', rem: true, remH: 9, remM: 0, bud: {}, strat: 'snow', u: 0 };
// tx: movimientos; bill: pagos, suscripciones e ingresos fijos; debt: deudas; goal: metas de ahorro
// Los mapas no heredan de Object.prototype: un id como "constructor" no choca con nada
const blank = () => Object.create(null);
const S = { settings: { ...DEFAULT_SETTINGS }, tx: blank(), bill: blank(), debt: blank(), goal: blank() };
const KINDS = ['tx', 'bill', 'debt', 'goal'];
let VER = 0; // sube con cada cambio; invalida cálculos en caché

const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};
const session = {
  get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, v); return true; } catch (e) { return false; } }
};

// Lo guardado también se revisa al abrir: si alguien lo alteró o se dañó, se descarta lo inválido
function loadData(text) {
  let j = null;
  try { j = JSON.parse(text || 'null'); } catch (e) {}
  S.settings = { ...DEFAULT_SETTINGS };
  for (const k of KINDS) S[k] = blank();
  if (j && typeof j === 'object' && !Array.isArray(j)) {
    S.settings = { ...DEFAULT_SETTINGS, ...(cleanSettings(plain(j.settings)) || {}) };
    for (const k of KINDS) {
      const m = blank(), src = j[k] && typeof j[k] === 'object' ? Object.values(j[k]) : [];
      for (const r of src) {
        const c = r && typeof r === 'object' && !Array.isArray(r) ? CLEAN[k](plain(r)) : null;
        if (c && !(c.id in m)) m[c.id] = c;
      }
      S[k] = m;
    }
  }
  VER++;
}
// Demostración: si la pestaña aún no tiene datos, arranca con los de ejemplo
function loadLocal() {
  if (DEMO) {
    store.del(LS_KEY); // la web ya no guarda datos permanentes en el navegador
    let t = session.get(DEMO_KEY);
    if (t == null) { t = JSON.stringify(demoSeed()); session.set(DEMO_KEY, t); }
    loadData(t);
  } else loadData(store.get(LS_KEY));
}
function persist(text) {
  if (DEMO) return session.set(DEMO_KEY, text);
  if (VAULT_ON && !V.none) return vaultWrite(text); // cifrado; no escribe nada mientras está bloqueada
  return store.set(LS_KEY, text);
}
let saveTimer = null;
function saveLocal(immediate) {
  clearTimeout(saveTimer);
  const go = () => persist(JSON.stringify(S));
  if (immediate) go(); else saveTimer = setTimeout(go, 120);
}

function put(kind, rec, opts = {}) {
  rec.u = now();
  S[kind][rec.id] = rec;
  VER++;
  saveLocal();
  syncReminders();
  if (!opts.quiet) scheduleRender();
  return rec;
}
function remove(kind, id) {
  const r = S[kind][id];
  if (!r) return null;
  const copy = JSON.parse(JSON.stringify(r));
  put(kind, { ...r, del: 1 });
  return copy;
}
function restore(kind, rec) { const r = { ...rec }; delete r.del; put(kind, r); }
function putSettings(patch) {
  Object.assign(S.settings, patch, { u: now() });
  VER++;
  saveLocal();
  syncReminders();
  applyTheme();
  scheduleRender();
}
const live = kind => Object.values(S[kind]).filter(r => !r.del);

// Caché simple que se invalida con VER
const memo = fn => { let v = -1, cache = new Map(); return (...a) => { if (v !== VER) { v = VER; cache = new Map(); } const k = JSON.stringify(a); if (!cache.has(k)) cache.set(k, fn(...a)); return cache.get(k); }; };

// =====================================================================
// Revisión de copias importadas
// Una copia puede venir de cualquier parte: se limpia antes de tocar S.
// Los campos desconocidos se conservan (si son datos simples).
// =====================================================================
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_IMPORT = 20 * 1024 * 1024;
const MAX_AMT = 1e13;
const idOk = v => typeof v === 'string' && ID_RE.test(v) && !BAD_KEYS.has(v);
const numOk = (v, lo, hi) => typeof v === 'number' && isFinite(v) && v >= lo && v <= hi;
const capStr = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';
const dateOk = v => typeof v === 'string' && DATE_RE.test(v) && !isNaN(parseD(v));

function plain(v, depth = 0) {
  if (v === null || typeof v === 'boolean') return v;
  if (typeof v === 'number') return isFinite(v) ? v : undefined;
  if (typeof v === 'string') return v.slice(0, 4000);
  if (depth > 8 || typeof v !== 'object') return undefined;
  if (Array.isArray(v)) return v.slice(0, 100000).map(x => plain(x, depth + 1)).filter(x => x !== undefined);
  const o = {};
  for (const k of Object.keys(v).slice(0, 100000)) {
    if (BAD_KEYS.has(k)) continue;
    const x = plain(v[k], depth + 1);
    if (x !== undefined) o[k] = x;
  }
  return o;
}

const CLEAN = {
  tx(r) {
    if (!idOk(r.id) || !numOk(r.amt, 0, MAX_AMT) || !dateOk(r.date)) return null;
    const dir = r.dir === 'in' ? 'in' : 'out';
    const cats = dir === 'in' ? CATS_IN : CATS_OUT;
    return {
      ...r, dir, amt: round2(r.amt), cat: cats[r.cat] ? r.cat : (dir === 'in' ? 'otro_in' : 'otros'),
      note: capStr(r.note, 300), ant: !!r.ant, late: r.late ? 1 : undefined,
      int: numOk(r.int, 0, r.amt) && r.int > 0 ? round2(r.int) : undefined,
      b: idOk(r.b) ? r.b : undefined, d: idOk(r.d) ? r.d : undefined, g: idOk(r.g) ? r.g : undefined
    };
  },
  bill(r) {
    const name = capStr(r.name, 80).trim();
    if (!idOk(r.id) || !name || !numOk(r.amt, 0, MAX_AMT) || !dateOk(r.due)) return null;
    const dir = r.dir === 'in' ? 'in' : 'out';
    const cats = dir === 'in' ? CATS_IN : CATS_OUT;
    return {
      ...r, name, dir, amt: round2(r.amt), freq: FREQ[r.freq] ? r.freq : 'month', sub: !!r.sub, on: r.on !== false,
      cat: cats[r.cat] ? r.cat : (dir === 'in' ? 'salario' : 'servicios'),
      pre: Number.isInteger(r.pre) && r.pre >= 0 && r.pre <= 30 ? r.pre : 3,
      dom: Number.isInteger(r.dom) && r.dom >= 1 && r.dom <= 31 ? r.dom : undefined
    };
  },
  debt(r) {
    const name = capStr(r.name, 80).trim();
    if (!idOk(r.id) || !name || !numOk(r.bal0, 0, MAX_AMT) || !dateOk(r.date0)) return null;
    return {
      ...r, name, who: capStr(r.who, 80), bal0: round2(r.bal0), rate: numOk(r.rate, 0, 1000) ? r.rate : 0,
      rtype: r.rtype === 'mv' ? 'mv' : 'ea', type: DEBT_TYPES[r.type] ? r.type : 'otra',
      term: Number.isInteger(r.term) && r.term >= 1 && r.term <= 600 ? r.term : undefined,
      min: numOk(r.min, 0, MAX_AMT) ? round2(r.min) : 0, day: Number.isInteger(r.day) && r.day >= 1 && r.day <= 31 ? r.day : undefined
    };
  },
  goal(r) {
    const name = capStr(r.name, 80).trim();
    if (!idOk(r.id) || !name) return null;
    // copias viejas: emerg=true era el fondo de emergencia
    const kind = GOAL_TYPES[r.kind] ? r.kind : r.emerg ? 'emerg' : 'ahorro';
    const val = numOk(r.val, 0, MAX_AMT) && dateOk(r.valD);
    return {
      ...r, name, kind, emerg: kind === 'emerg', target: numOk(r.target, 0, MAX_AMT) ? round2(r.target) : 0, by: dateOk(r.by) ? r.by : '',
      val: val ? round2(r.val) : undefined, valD: val ? r.valD : undefined
    };
  }
};
function cleanSettings(s) {
  if (!s || typeof s !== 'object') return null;
  const o = {};
  if (CUR[s.cur]) o.cur = s.cur;
  if (numOk(s.antMax, 0, MAX_AMT)) o.antMax = s.antMax;
  if (['auto', 'light', 'dark'].includes(s.theme)) o.theme = s.theme;
  if (typeof s.rem === 'boolean') o.rem = s.rem;
  if (Number.isInteger(s.remH) && s.remH >= 0 && s.remH <= 23) o.remH = s.remH;
  if (Number.isInteger(s.remM) && s.remM >= 0 && s.remM <= 59) o.remM = s.remM;
  if (s.strat === 'snow' || s.strat === 'aval') o.strat = s.strat;
  for (const k of ['bk', 'bkLater', 'u']) if (numOk(s[k], 0, 1e15)) o[k] = s[k];
  if (s.bud && typeof s.bud === 'object' && !Array.isArray(s.bud)) {
    o.bud = {};
    for (const [k, v] of Object.entries(s.bud)) if (CATS_OUT[k] && numOk(v, 0, MAX_AMT)) o.bud[k] = v;
  }
  return o;
}
// Devuelve la copia limpia, o null si no es una copia de la app
function cleanBackup(raw) {
  const j = plain(raw);
  if (!j || typeof j !== 'object' || Array.isArray(j) || j.app !== 'hermes') return null;
  const t = typeof j.exported === 'string' ? Date.parse(j.exported) : NaN;
  const out = { exported: isFinite(t) ? t : null, settings: cleanSettings(j.settings), skipped: 0 };
  for (const k of KINDS) {
    const list = Array.isArray(j[k]) ? j[k] : (j[k] && typeof j[k] === 'object' ? Object.values(j[k]) : []);
    out[k] = [];
    for (const r of list) {
      const c = r && typeof r === 'object' && !Array.isArray(r) ? CLEAN[k](r) : null;
      if (c) out[k].push(c); else out.skipped++;
    }
  }
  return out;
}
