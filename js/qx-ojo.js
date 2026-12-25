/*! QORVEX · © 2026 CH Industrial Solutions · Ing. Carlos Alberto Hernández Hernández · Todos los derechos reservados. Software propietario: prohibida su copia, modificación o distribución sin autorización por escrito. Ver LEGAL.md y LICENSE.txt. */
/* =====================================================================
   qx-ojo.js — botón «ver contraseña» en todos los campos de contraseña
   Mismo archivo en QORVEX Manager, QORVEX MOBILE y QORVEX Surtido.
   - Vigila la página: cada <input type="password"> que aparezca (inicio de
     sesión, registro, ventanas de cambio de contraseña…) recibe un ojo.
   - Al enviar el formulario la contraseña vuelve a ocultarse.
   - Se salta los campos que ya traen su propio ojo (.pw-wrap de Surtido)
     y los marcados con data-sin-ojo.
   ===================================================================== */
(function () {
  if (window.QXojo) return;
  const VER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const OCULTAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a10 10 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';

  const css = document.createElement('style');
  css.textContent = '.qx-ojo-wrap{position:relative;display:block;min-width:0;width:100%}'
    + '.qx-ojo-wrap>input{width:100%;box-sizing:border-box;padding-right:46px !important}'
    + '.qx-ojo{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:36px;height:32px;display:flex;align-items:center;justify-content:center;'
    + 'background:transparent !important;border:0 !important;box-shadow:none !important;border-radius:8px;color:inherit;opacity:.6;cursor:pointer;padding:0 !important;margin:0;min-height:0 !important}'
    + '.qx-ojo:hover,.qx-ojo:focus-visible{opacity:1;background:rgba(34,211,238,.12) !important;outline:none}'
    + '.qx-ojo svg{position:static !important;width:20px !important;height:20px !important;flex:none;fill:none !important;stroke:currentColor !important;opacity:1 !important;margin:0 !important}';
  (document.head || document.documentElement).appendChild(css);

  function ver(inp, btn, v) {
    inp.type = v ? 'text' : 'password';
    btn.innerHTML = v ? OCULTAR : VER;
    const t = v ? 'Ocultar contraseña' : 'Mostrar contraseña';
    btn.title = t; btn.setAttribute('aria-label', t); btn.setAttribute('aria-pressed', String(v));
  }

  function poner(inp) {
    if (inp.dataset.qxOjo || inp.dataset.sinOjo !== undefined || inp.closest('.pw-wrap') || inp.parentElement == null) return;
    inp.dataset.qxOjo = '1';
    const tenia = document.activeElement === inp, ini = inp.selectionStart, fin = inp.selectionEnd;
    const wrap = document.createElement('span'); wrap.className = 'qx-ojo-wrap';
    inp.parentNode.insertBefore(wrap, inp); wrap.appendChild(inp);
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'qx-ojo';
    wrap.appendChild(btn); ver(inp, btn, false);
    btn.addEventListener('mousedown', (e) => e.preventDefault()); // no quitar el foco del campo
    btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); ver(inp, btn, inp.type === 'password'); inp.focus(); });
    if (tenia) { inp.focus(); try { inp.setSelectionRange(ini, fin); } catch (e) {} }
  }

  function revisar(raiz) {
    if (!raiz || raiz.nodeType !== 1) return;
    if (raiz.matches('input[type=password]')) poner(raiz);
    raiz.querySelectorAll('input[type=password]').forEach(poner);
  }

  // Al enviar un formulario la contraseña se vuelve a ocultar
  document.addEventListener('submit', (e) => {
    e.target.querySelectorAll && e.target.querySelectorAll('.qx-ojo-wrap').forEach((w) => {
      const i = w.querySelector('input'), b = w.querySelector('.qx-ojo'); if (i && b && i.type === 'text') ver(i, b, false);
    });
  }, true);

  const iniciar = () => {
    revisar(document.body);
    new MutationObserver((ms) => { for (const m of ms) m.addedNodes.forEach(revisar); }).observe(document.body, { childList: true, subtree: true });
  };
  if (document.body) iniciar(); else document.addEventListener('DOMContentLoaded', iniciar);
  window.QXojo = { revisar };
})();
