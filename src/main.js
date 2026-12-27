// =====================================================================
// Arranque y eventos globales
// =====================================================================
function shell() {
  $('#app').innerHTML = `<main id="view"></main>
    <button id="fab" class="fab" data-a="fab" aria-label="Registrar gasto">${IC('plus')}</button>
    <nav class="tabs" aria-label="Secciones"><div class="tabs-inner">${TABS.map(([k, l, ic]) => `<button class="tab" data-a="tab" data-tab="${k}"><span class="tab-ic">${IC(ic)}</span>${l}</button>`).join('')}</div></nav>`;
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled) return;
  const fn = A[el.dataset.a];
  if (fn) { e.preventDefault(); fn(el, e); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && sheets.length) closeSheet();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role="button"][data-a]')) { e.preventDefault(); e.target.click(); }
});
// Campos numéricos: se limpian y formatean antes que cualquier otro manejador (fase de captura)
document.addEventListener('input', e => {
  const t = e.target;
  if (t && t.matches && t.matches('[data-money],[data-pct],[data-int]')) numInput(t, e);
}, true);
document.addEventListener('input', e => {
  const el = e.target.closest('[data-i]');
  if (!el) return;
  const fn = I[el.dataset.i];
  if (fn) fn(el, e);
});
let resizeT;
window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => drawCharts($('#view')), 150); });

function splash() {
  const sp = document.getElementById('splash');
  if (!sp) { SPLASH_ON = false; return; }
  let reduce = false;
  try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  const end = () => {
    if (!SPLASH_ON) return;
    SPLASH_ON = false;
    sp.classList.add('out');
    applyTheme();
    setTimeout(() => sp.remove(), 500);
  };
  sp.addEventListener('click', end);
  setTimeout(end, reduce ? 700 : 1900);
}

// Al volver a la app (otro día, por ejemplo) se repinta para que "hoy" y los vencimientos estén al día
let lastDay = today();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && today() !== lastDay) { lastDay = today(); VER++; ui.month = ui.rmonth = mkey(); render(); syncReminders(); }
});

// Seguridad: la app no se deja mostrar dentro de otra página (evita engaños tipo clickjacking)
function framed() { try { return window.top !== window.self; } catch (e) { return true; } }

function boot() {
  if (framed()) {
    document.body.innerHTML = '<p style="padding:24px;font:16px sans-serif">Por seguridad, abre Hermes directamente en su dirección.</p>';
    return;
  }
  if (VAULT_ON) { applyTheme(); splash(); vaultBoot(); return; } // APK: primero el PIN
  loadLocal();
  applyTheme();
  shell();
  render();
  splash();
  syncReminders();
  // La demostración no se instala ni trabaja sin conexión: se quita el service worker de versiones anteriores
  if (DEMO && 'serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
    navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {});
    if (window.caches) caches.keys().then(ks => ks.forEach(k => caches.delete(k))).catch(() => {});
  }
}
boot();
