/*! QORVEX · © 2026 CH Industrial Solutions · Todos los derechos reservados. Software propietario: prohibida su copia, modificación o distribución sin autorización por escrito. Ver LEGAL.md y LICENSE.txt. */
/* =====================================================================
   portal.js — pantalla de carga «portal» (V 13.07). Mismo archivo en Motor y Mobile.
   El engrane CH gira y en el centro gira el portal; abajo, el paso actual:
     QXportal.show('Conectando carpeta…')   QXportal.step('Cruzando información…')
     QXportal.hide()                        await QXportal.run('Paso…', async () => {...})
   ===================================================================== */
(function (G) {
  'use strict';
  const ID = 'qxPortal';
  /* Engrane de 12 dientes (trazado en coordenadas 0..200) */
  function gearPath(n = 12, ro = 96, ri = 80, rh = 58) {
    const pts = [], st = (Math.PI * 2) / n;
    for (let i = 0; i < n; i++) {
      const a = i * st - Math.PI / 2, t = st * 0.22, b = st * 0.30;
      [[a - b, ri], [a - t, ro], [a + t, ro], [a + b, ri], [a + st / 2, ri]].forEach(([ang, r]) => pts.push(`${(100 + r * Math.cos(ang)).toFixed(2)},${(100 + r * Math.sin(ang)).toFixed(2)}`));
    }
    const hole = `M ${100 + rh},100 A ${rh},${rh} 0 1,0 ${100 - rh},100 A ${rh},${rh} 0 1,0 ${100 + rh},100 Z`;
    return `M ${pts.join(' L ')} Z ${hole}`;
  }
  const CSS = `
  #${ID}{position:fixed;inset:0;z-index:2147482000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;
    background:radial-gradient(ellipse at center,rgba(8,20,60,.97) 0%,rgba(3,8,24,.99) 60%,#02050F 100%);opacity:0;transition:opacity .25s ease;font-family:"Segoe UI",Arial,sans-serif}
  #${ID}.on{opacity:1}
  #${ID} .pt-ring{position:relative;width:min(230px,52vw);aspect-ratio:1}
  #${ID} .pt-gear{position:absolute;inset:0;animation:qxSpin 5.5s linear infinite;filter:drop-shadow(0 0 18px rgba(7,156,251,.55))}
  #${ID} .pt-hole{position:absolute;inset:23%;border-radius:50%;overflow:hidden;box-shadow:inset 0 0 26px rgba(0,0,0,.85),0 0 22px rgba(7,156,251,.6)}
  #${ID} .pt-swirl{position:absolute;inset:-30%;border-radius:50%;animation:qxSpin 1.6s linear infinite reverse;
    background:conic-gradient(from 0deg,#02050F,#0060DE,#79D2FF,#079CFB,#011750,#02050F,#0060DE,#9BE3FF,#079CFB,#02050F)}
  #${ID} .pt-core{position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle,#FFFFFF 0%,rgba(155,227,255,.95) 10%,rgba(7,156,251,.55) 30%,rgba(1,23,80,.15) 62%,transparent 72%);animation:qxPulse 1.8s ease-in-out infinite}
  #${ID} .pt-txt{color:#E6F3FF;font-weight:600;font-size:16px;letter-spacing:.3px;text-align:center;min-height:22px;text-shadow:0 1px 8px rgba(0,0,0,.6)}
  #${ID} .pt-sub{color:#8FB8E8;font-size:12.5px;margin-top:-18px;letter-spacing:1.5px;text-transform:uppercase}
  @keyframes qxSpin{to{transform:rotate(360deg)}}
  @keyframes qxPulse{0%,100%{transform:scale(.88);opacity:.85}50%{transform:scale(1.06);opacity:1}}
  @media (prefers-reduced-motion:reduce){#${ID} .pt-gear{animation-duration:14s}#${ID} .pt-swirl{animation-duration:5s}#${ID} .pt-core{animation:none}}`;
  let depth = 0, hideT = null;
  function el() {
    let d = document.getElementById(ID); if (d) return d;
    if (!document.getElementById(`${ID}Css`)) { const s = document.createElement('style'); s.id = `${ID}Css`; s.textContent = CSS; document.head.append(s); }
    d = document.createElement('div'); d.id = ID; d.setAttribute('role', 'status'); d.setAttribute('aria-live', 'polite');
    d.innerHTML = `<div class="pt-ring">
        <svg class="pt-gear" viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="qxPg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#101A54"/><stop offset=".35" stop-color="#01246B"/><stop offset=".7" stop-color="#0060DE"/><stop offset="1" stop-color="#079CFB"/></linearGradient></defs>
          <path fill="url(#qxPg)" fill-rule="evenodd" stroke="#79D2FF" stroke-opacity=".55" stroke-width="1.2" d="${gearPath()}"/></svg>
        <div class="pt-hole"><div class="pt-swirl"></div><div class="pt-core"></div></div>
      </div><div class="pt-txt"></div><div class="pt-sub">QORVEX · CH Industrial Solutions</div>`;
    document.body.append(d); requestAnimationFrame(() => d.classList.add('on'));
    return d;
  }
  function step(t) { const d = document.getElementById(ID); if (d && t != null) d.querySelector('.pt-txt').textContent = t; }
  function show(t) { clearTimeout(hideT); depth++; el(); step(t || 'Cargando…'); }
  function hide(force) {
    depth = force ? 0 : Math.max(0, depth - 1); if (depth) return;
    const d = document.getElementById(ID); if (!d) return;
    d.classList.remove('on'); hideT = setTimeout(() => { if (!depth) d.remove(); }, 260);
  }
  async function run(t, fn) { show(t); try { return await fn(step); } finally { hide(); } }
  G.QXportal = { show, step, hide, run, get on() { return depth > 0; } };
})(window);
