// =====================================================================
// Bóveda del APK: los datos se guardan cifrados y se abren con un PIN
//
// · Una llave de datos aleatoria (AES-GCM de 256 bits) cifra todo lo que la app guarda.
// · Esa llave se guarda dos veces, envuelta:
//     1) con el PIN (PBKDF2-SHA256) y, si el teléfono lo permite, además con una llave del
//        Android Keystore que nunca sale del teléfono;
//     2) con el código de recuperación de 20 caracteres (unos 99 bits: imposible de adivinar).
// · Sin el PIN ni el código no hay forma de leer los datos: ni siquiera nosotros podemos.
// =====================================================================
const VKEY = 'hermes.vault', EKEY = 'hermes.v1.enc';
const PIN_LEN = 6, PBKDF2_IT = 310000, LOCK_AFTER = 60 * 1000, FREE_TRIES = 5;
const RC_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin 0/O, 1/I/L para que no se confundan
const V = { key: null, raw: null, meta: null, none: false, hiddenAt: 0, chain: Promise.resolve(), step: 0, onKey: null };
const unlocked = () => !!V.key || V.none;

const te = new TextEncoder(), td = new TextDecoder();
const AAD = { pin: te.encode('hermes:pin'), rec: te.encode('hermes:rec'), data: te.encode('hermes:data') };
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const jparse = t => { try { return JSON.parse(t); } catch (e) { return null; } };

async function kdf(secret, salt, it) {
  const base = await crypto.subtle.importKey('raw', te.encode(secret), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: it }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function seal(key, bytes, aad) {
  const iv = rnd(12);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, key, bytes));
  return { iv: b64(iv), ct: b64(ct) };
}
async function unseal(key, box, aad) {
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv), additionalData: aad }, key, unb64(box.ct)));
}

// Capa del Android Keystore (si el teléfono no la tiene, se sigue solo con el PIN)
const ks = {
  ok: () => !!(window.HermesAndroid && typeof window.HermesAndroid.kSeal === 'function'),
  seal: s => { try { return String(window.HermesAndroid.kSeal(s) || ''); } catch (e) { return ''; } },
  open: s => { try { return String(window.HermesAndroid.kOpen(s) || ''); } catch (e) { return ''; } }
};

function vmeta() { const m = jparse(store.get(VKEY)); return m && m.v === 1 && m.it >= 100000 ? m : null; }
function vsave(m) { V.meta = m; store.set(VKEY, JSON.stringify(m)); }

function newCode() {
  const out = [];
  while (out.length < 20) for (const b of rnd(32)) if (b < 248 && out.length < 20) out.push(RC_ABC[b % 31]); // 248 = 31 × 8: sin sesgo
  return out.join('').match(/.{5}/g).join('-');
}
const normCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const weakPin = p => /^(\d)\1+$/.test(p) || '01234567890'.includes(p) || '09876543210'.includes(p);

async function wrapPin(pin, raw, m) {
  const salt = rnd(16);
  const box = await seal(await kdf(pin, salt, m.it), raw, AAD.pin);
  m.ps = b64(salt); delete m.pw; delete m.pwk;
  const j = JSON.stringify(box);
  const sealed = ks.ok() ? ks.seal(j) : '';
  if (sealed && ks.open(sealed) === j) { m.pwk = sealed; m.ks = 1; } else { m.pw = box; m.ks = 0; }
}
async function wrapRec(code, raw, m) {
  const salt = rnd(16);
  m.rs = b64(salt);
  m.rw = await seal(await kdf(normCode(code), salt, m.it), raw, AAD.rec);
}
// Devuelve la llave de datos, null si el PIN no es, o 'ks' si el Keystore no la abre (otro teléfono)
async function unwrapPin(pin) {
  const m = V.meta;
  let box = m.pw;
  if (m.ks) { box = jparse(ks.open(m.pwk)); if (!box) return 'ks'; }
  try { return await unseal(await kdf(pin, unb64(m.ps), m.it), box, AAD.pin); } catch (e) { return null; }
}
async function unwrapRec(code) {
  const m = V.meta;
  try { return await unseal(await kdf(normCode(code), unb64(m.rs), m.it), m.rw, AAD.rec); } catch (e) { return null; }
}
async function useRaw(raw) {
  V.raw = raw;
  V.key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function readData(key) {
  const box = jparse(store.get(EKEY));
  if (!box) return null;
  return td.decode(await unseal(key, box, AAD.data));
}
// Las escrituras van en fila para que una más vieja nunca pise a una más nueva
function vaultWrite(text) {
  const key = V.key;
  if (!key) return false;
  V.chain = V.chain.then(async () => { store.set(EKEY, JSON.stringify(await seal(key, te.encode(text), AAD.data))); }).catch(() => {});
  return true;
}

// ---------- intentos fallidos: tras 5, hay que esperar 30 s, 1 min, 2 min… (máximo 1 hora) ----------
const waitLeft = (m, k) => Math.max(0, (m[k + 'U'] || 0) - Date.now());
const fmtWait = ms => { const s = Math.ceil(ms / 1000); return s < 60 ? plural(s, 'segundo', 'segundos') : plural(Math.ceil(s / 60), 'minuto', 'minutos'); };
// El fallo se cuenta antes de probar: cerrar la app a mitad del intento no lo borra
function countTry(k) {
  const m = V.meta;
  const w = waitLeft(m, k);
  if (w) return `Demasiados intentos. Espera ${fmtWait(w)}.`;
  m[k] = (m[k] | 0) + 1;
  if (m[k] >= FREE_TRIES) m[k + 'U'] = Date.now() + Math.min(30000 * 2 ** (m[k] - FREE_TRIES), 3600000); // espera para el siguiente
  vsave(m);
  return '';
}
function tryOk(k) { const m = V.meta; m[k] = 0; delete m[k + 'U']; vsave(m); }
function tryFail(k, what) {
  const m = V.meta, left = FREE_TRIES - (m[k] | 0), w = waitLeft(m, k);
  if (w) return `${what} Espera ${fmtWait(w)} para intentar de nuevo.`;
  return left > 0 && left <= 3 ? `${what} ${plural(left, 'intento', 'intentos')} más antes de tener que esperar.` : what;
}
async function tryPin(pin) {
  const busy = countTry('f');
  if (busy) return busy;
  const raw = await unwrapPin(pin);
  if (raw === 'ks') { V.meta.f = Math.max(0, (V.meta.f | 0) - 1); vsave(V.meta); return 'ks'; }
  if (!raw) return tryFail('f', 'PIN incorrecto.');
  tryOk('f');
  return raw;
}

// =====================================================================
// Pantalla de bloqueo
// =====================================================================
function lockView(html) {
  let el = document.getElementById('lock');
  if (!el) {
    el = document.createElement('div');
    el.id = 'lock'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Hermes bloqueada');
    document.body.appendChild(el);
  }
  V.step++; V.onKey = null;
  el.innerHTML = `<div class="lk">${html}</div>`;
  el.scrollTop = 0;
  return el;
}
function closeLock() { V.step++; V.onKey = null; const el = document.getElementById('lock'); if (el) el.remove(); }
document.addEventListener('keydown', e => { if (V.onKey && document.getElementById('lock')) V.onKey(e); });

// Teclado de PIN. onPin(pin) devuelve true si siguió adelante, o el mensaje de error
function pinStep({ title, sub = '', extra = '', cancel = null, onPin }) {
  const el = lockView(`<div class="lk-emb">${IC('lock')}</div><h2>${esc(title)}</h2><p class="lk-sub">${sub}</p>
    <div class="lk-dots" aria-hidden="true">${'<i></i>'.repeat(PIN_LEN)}</div>
    <p class="lk-msg" role="alert"></p>
    <div class="lk-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-k="${n}">${n}</button>`).join('')}<span></span><button type="button" data-k="0">0</button><button type="button" data-k="del" aria-label="Borrar">${IC('back')}</button></div>
    ${extra}${cancel ? '<button type="button" class="btn ghost block lk-cancel">Cancelar</button>' : ''}`);
  const step = V.step, dots = [...el.querySelectorAll('.lk-dots i')], msg = el.querySelector('.lk-msg');
  let pin = '', busy = false;
  const paint = () => dots.forEach((d, i) => d.classList.toggle('on', i < pin.length));
  const key = async k => {
    if (busy) return;
    if (k === 'del') pin = pin.slice(0, -1); else if (pin.length < PIN_LEN) pin += k;
    paint();
    if (pin.length < PIN_LEN) return;
    busy = true; msg.textContent = 'Un momento…'; msg.classList.remove('bad');
    await new Promise(r => setTimeout(r, 30)); // deja pintar el último punto
    const r = await onPin(pin);
    if (r === true || V.step !== step) return;
    busy = false; pin = ''; paint();
    msg.textContent = r || ''; msg.classList.add('bad');
    el.querySelector('.lk-dots').classList.remove('shake'); void el.offsetWidth; el.querySelector('.lk-dots').classList.add('shake');
  };
  el.querySelector('.lk-pad').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) key(b.dataset.k); });
  if (cancel) el.querySelector('.lk-cancel').addEventListener('click', cancel);
  V.onKey = e => { if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('del'); };
  return el;
}

// PIN nuevo dos veces → código de recuperación nuevo → confirmar el código → done(pin, code)
function newPinFlow({ title = 'Crea tu PIN', sub = '', cancel = null, done }) {
  const first = errMsg => {
    const el = pinStep({
      title, sub: sub || `Elige ${PIN_LEN} números que recuerdes. Lo pediremos cada vez que abras la app.`, cancel,
      onPin: pin => {
        if (weakPin(pin)) return 'Ese PIN es muy fácil de adivinar. Prueba con otro.';
        second(pin); return true;
      }
    });
    if (errMsg) { const m = el.querySelector('.lk-msg'); m.textContent = errMsg; m.classList.add('bad'); }
  };
  const second = pin => pinStep({
    title: 'Repite el PIN', sub: 'Escríbelo otra vez para confirmar.', cancel,
    onPin: p2 => { if (p2 !== pin) { first('Los PIN no coinciden. Empieza de nuevo.'); return true; } done(pin); return true; }
  });
  first('');
}

function codeStep(code, { intro = '', cancel = null, done }) {
  const show = () => {
    const el = lockView(`<div class="lk-emb">${IC('key')}</div><h2>Tu código de recuperación</h2>
      <p class="lk-sub">${intro}Si olvidas tu PIN, este código es la <b>única</b> forma de volver a abrir tus datos. Anótalo en papel o guárdalo fuera del teléfono (por ejemplo en Google Drive). Nadie más puede recuperarlo: ni siquiera nosotros.</p>
      <div class="lk-code" translate="no">${esc(code)}</div>
      <button type="button" class="btn block lk-file">${IC('download')}Guardar en un archivo</button>
      <button type="button" class="btn primary block mt lk-next">Ya lo guardé</button>
      ${cancel ? '<button type="button" class="btn ghost block lk-cancel">Cancelar</button>' : ''}`);
    el.querySelector('.lk-file').addEventListener('click', () => saveFile('hermes-codigo-de-recuperacion.txt',
      `Código de recuperación de Hermes\n\n${code}\n\nSirve para entrar si olvidas tu PIN. Guárdalo donde nadie más lo vea.\nCreado el ${fmtDate(today(), { year: true })}.\n`, 'text/plain'));
    el.querySelector('.lk-next').addEventListener('click', check);
    if (cancel) el.querySelector('.lk-cancel').addEventListener('click', cancel);
  };
  const check = () => {
    const el = lockView(`<div class="lk-emb">${IC('key')}</div><h2>Confirma el código</h2>
      <p class="lk-sub">Para estar seguros de que lo guardaste, escribe su <b>último grupo</b> (los 5 caracteres después del último guion).</p>
      <input class="input lk-in lk-last" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Último grupo del código">
      <p class="lk-msg bad" role="alert"></p>
      <button type="button" class="btn primary block lk-ok">Confirmar</button>
      <button type="button" class="btn ghost block lk-back">Ver el código otra vez</button>`);
    const inp = el.querySelector('.lk-last'), msg = el.querySelector('.lk-msg');
    const ok = () => {
      if (normCode(inp.value) === code.slice(-5)) { msg.textContent = 'Un momento…'; msg.classList.remove('bad'); done(); }
      else msg.textContent = 'No coincide. Revisa el código que anotaste.';
    };
    inp.addEventListener('input', () => { inp.value = normCode(inp.value).slice(0, 5); });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
    el.querySelector('.lk-ok').addEventListener('click', ok);
    el.querySelector('.lk-back').addEventListener('click', show);
    setTimeout(() => inp.focus(), 50);
  };
  show();
}

// Guarda PIN y código nuevos para la llave de datos raw
async function storeKeys(raw, pin, code) {
  const m = V.meta || { v: 1, it: PBKDF2_IT };
  if (pin) await wrapPin(pin, raw, m);
  if (code) await wrapRec(code, raw, m);
  m.f = 0; m.r = 0; delete m.fU; delete m.rU;
  vsave(m);
}

function startApp() {
  closeLock();
  applyTheme();
  shell();
  render();
  syncReminders();
}

// ---------- primera vez: crear PIN y código; si había datos sin cifrar, se cifran y se borran ----------
function setupFlow() {
  const el = lockView(`<div class="lk-emb">${IC('lock')}</div><h2>Protege tus finanzas</h2>
    <p class="lk-sub">Hermes guarda tus datos <b>cifrados</b> en este teléfono. Solo se abren con un PIN de ${PIN_LEN} números que vas a crear ahora.</p>
    <p class="lk-sub">También te daremos un <b>código de recuperación</b> para entrar si algún día olvidas el PIN.</p>
    <button type="button" class="btn primary block mt lk-go">Empezar</button>`);
  el.querySelector('.lk-go').addEventListener('click', () => newPinFlow({
    done: pin => {
      const code = newCode();
      codeStep(code, {
        done: async () => {
          const raw = rnd(32);
          await storeKeys(raw, pin, code);
          await useRaw(raw);
          loadData(store.get(LS_KEY)); // datos de una versión anterior, sin cifrar
          saveLocal(true);
          await V.chain;
          if (store.get(EKEY)) store.del(LS_KEY);
          startApp();
          toast('Listo: tus datos quedan cifrados');
        }
      });
    }
  }));
}

// ---------- abrir con el PIN ----------
function unlockFlow(msg0 = '') {
  const el = pinStep({
    title: 'Escribe tu PIN', sub: 'Tus datos están cifrados en este teléfono.',
    extra: '<button type="button" class="btn ghost block lk-forgot">Olvidé mi PIN</button>',
    onPin: async pin => {
      const raw = await tryPin(pin);
      if (raw === 'ks') return 'Este teléfono no puede abrir el PIN guardado (pasa al restaurar en otro teléfono). Entra con tu código de recuperación.';
      if (typeof raw === 'string') return raw;
      return openWith(raw);
    }
  });
  el.querySelector('.lk-forgot').addEventListener('click', recoverFlow);
  if (msg0) { const m = el.querySelector('.lk-msg'); m.textContent = msg0; m.classList.add('bad'); }
}
async function openWith(raw) {
  let text;
  try {
    const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
    text = await readData(key);
  } catch (e) {
    return 'Los datos guardados están dañados y no se pudieron abrir. Si tienes una copia de seguridad, reinstala la app e impórtala.';
  }
  await useRaw(raw);
  loadData(text);
  startApp();
  return true;
}

// ---------- olvidé mi PIN: entrar con el código y crear PIN y código nuevos ----------
function recoverFlow() {
  const el = lockView(`<div class="lk-emb">${IC('key')}</div><h2>Recuperar el acceso</h2>
    <p class="lk-sub">Escribe tu código de recuperación: 20 letras y números, como lo guardaste. Después crearás un PIN nuevo.</p>
    <input class="input lk-in lk-rc" maxlength="23" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXXX-XXXXX-XXXXX-XXXXX" aria-label="Código de recuperación">
    <p class="lk-msg bad" role="alert"></p>
    <button type="button" class="btn primary block lk-ok">Continuar</button>
    <button type="button" class="btn ghost block lk-back">Volver al PIN</button>`);
  const step = V.step, inp = el.querySelector('.lk-rc'), msg = el.querySelector('.lk-msg'), btn = el.querySelector('.lk-ok');
  inp.addEventListener('input', () => { inp.value = (normCode(inp.value).slice(0, 20).match(/.{1,5}/g) || []).join('-'); });
  const go = async () => {
    const c = normCode(inp.value);
    if (c.length !== 20) { msg.textContent = 'El código tiene 20 caracteres.'; return; }
    const busy = countTry('r');
    if (busy) { msg.textContent = busy; return; }
    btn.disabled = true; msg.textContent = 'Comprobando…'; msg.classList.remove('bad');
    const raw = await unwrapRec(c);
    if (V.step !== step) return;
    btn.disabled = false; msg.classList.add('bad');
    if (!raw) { msg.textContent = tryFail('r', 'Ese código no es correcto.'); return; }
    tryOk('r');
    newPinFlow({
      title: 'Crea un PIN nuevo',
      done: pin => {
        const code = newCode();
        codeStep(code, {
          intro: 'Por seguridad, el código que usaste deja de servir. Este es el nuevo. ',
          done: async () => {
            await storeKeys(raw, pin, code);
            const r = await openWith(raw);
            if (r === true) toast('Listo: tienes PIN y código nuevos');
            else unlockFlow(r);
          }
        });
      }
    });
  };
  btn.addEventListener('click', go);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  el.querySelector('.lk-back').addEventListener('click', () => unlockFlow());
  setTimeout(() => inp.focus(), 50);
}

// ---------- bloquear: guarda, borra de la memoria lo descifrado y pide el PIN ----------
async function lockNow() {
  if (!V.key) return;
  saveLocal(true);
  await V.chain;
  V.key = null;
  if (V.raw) V.raw.fill(0);
  V.raw = null;
  while (sheets.length) closeSheet();
  loadData(null);
  ui.stack = []; ui.tab = 'home';
  const app = document.getElementById('app');
  if (app) app.innerHTML = '';
  unlockFlow();
}
window.hermesPause = () => { if (V.key) { saveLocal(true); if (!V.hiddenAt) V.hiddenAt = Date.now(); } };
window.hermesResume = () => {
  const t = V.hiddenAt; V.hiddenAt = 0;
  if (V.key && t && Date.now() - t > LOCK_AFTER) lockNow();
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') window.hermesPause(); else window.hermesResume(); });

function vaultBoot() {
  if (!(window.crypto && crypto.subtle && window.TextEncoder)) {
    // Muy raro (WebView sin cifrado): la app sigue funcionando, sin cifrar, y lo dice en Ajustes
    V.none = true; loadData(store.get(LS_KEY)); startApp(); return;
  }
  V.meta = vmeta();
  if (V.meta) unlockFlow(); else setupFlow();
}

// ---------- Ajustes › Seguridad ----------
function securitySection() {
  if (V.none) return `<div class="section"><h2>Seguridad</h2></div><div class="note bad">Este teléfono no permite cifrar los datos, así que se guardan sin cifrar. Actualiza «Android System WebView» desde Play Store y vuelve a abrir la app.</div>`;
  return `<div class="section"><h2>Seguridad</h2></div>
    <div class="note mb">Tus datos están cifrados en este teléfono y solo se abren con tu PIN${V.meta && V.meta.ks ? ', protegido además por el chip de seguridad de Android' : ''}. Si olvidas el PIN, entras con tu código de recuperación. La app se bloquea sola si la dejas más de un minuto.</div>
    <div class="group">
      <button class="row" data-a="pin-change">${IC('lock')}<span class="grow"><span class="t">Cambiar PIN</span></span></button>
      <button class="row" data-a="rec-new">${IC('key')}<span class="grow"><span class="t">Nuevo código de recuperación</span><span class="s" style="display:block">Si perdiste el que tenías: el anterior deja de servir</span></span></button>
      <button class="row" data-a="lock-now">${IC('lock')}<span class="grow"><span class="t">Bloquear ahora</span></span></button>
    </div>`;
}
// Para cambiar algo primero se pide el PIN actual
function askPin(title, next) {
  pinStep({
    title, sub: 'Escribe tu PIN actual.', cancel: closeLock,
    onPin: async pin => {
      const raw = await tryPin(pin);
      if (raw === 'ks') return 'Este teléfono no puede comprobar el PIN guardado.';
      if (typeof raw === 'string') return raw;
      next(raw); return true;
    }
  });
}
A['pin-change'] = () => askPin('Cambiar PIN', raw => newPinFlow({
  title: 'PIN nuevo', cancel: closeLock,
  done: async pin => { await storeKeys(raw, pin, null); closeLock(); toast('PIN cambiado'); }
}));
A['rec-new'] = () => askPin('Nuevo código', raw => {
  const code = newCode();
  codeStep(code, { intro: 'Este código reemplaza al anterior. ', cancel: closeLock, done: async () => { await storeKeys(raw, null, code); closeLock(); toast('Código de recuperación nuevo guardado'); } });
});
A['lock-now'] = () => lockNow();
