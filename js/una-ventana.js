/*! QORVEX · © 2026 CH Industrial Solutions · Todos los derechos reservados. Ver LEGAL.md y LICENSE.txt. */
/* =====================================================================
   una-ventana.js — V 14.6 · UNA SOLA VENTANA por app en cada computadora
   (mismo archivo en Manager y Mobile; <script data-qx="motor|mobile">)
   - Al abrir, esta ventana pregunta (localStorage) si ya hay otra de la
     misma app abierta en este navegador. La que ya está abierta contesta,
     intenta pasar al frente y parpadea su título.
   - Si contestó alguien: esta ventana muestra «QORVEX ya está abierto en
     otra ventana» y se cierra sola (si el navegador no lo permite, queda
     el aviso con el botón «Cerrar esta ventana»).
   - Si la otra ventana está colgada no contesta, y esta abre normal.
   El acceso directo del escritorio (QORVEX_Abrir.vbs) ya trae al frente la
   ventana abierta sin abrir otra; esto cubre enlaces y otras formas de abrir.
   ===================================================================== */
(function () {
  'use strict';
  var s = document.currentScript, app = (s && s.getAttribute('data-qx')) || 'qorvex';
  var NAME = app === 'mobile' ? 'QORVEX MOBILE' : app === 'motor' ? 'QORVEX Manager' : 'QORVEX';
  var K = 'qx_win_' + app, me = Math.random().toString(36).slice(2) + Date.now().toString(36);
  var other = false, blocked = false, tt = null;
  var send = function (o) { try { o.from = me; o.n = Date.now() + Math.random(); localStorage.setItem(K, JSON.stringify(o)); } catch (e) { /* sin almacenamiento: no se revisa */ } };

  /** La ventana que ya estaba abierta: avisa que sigue viva y llama la atención */
  function flash() {
    try { window.focus(); } catch (e) { /* el navegador puede no permitirlo */ }
    var t0 = document.title, k = 0; clearInterval(tt);
    tt = setInterval(function () { document.title = k % 2 ? t0 : '● ' + NAME + ' (ya abierto)'; if (++k > 7) { clearInterval(tt); document.title = t0; } }, 600);
  }
  window.addEventListener('storage', function (e) {
    if (e.key !== K || !e.newValue) return;
    var m; try { m = JSON.parse(e.newValue); } catch (x) { return; }
    if (!m || m.from === me) return;
    if (m.t === 'ping' && !blocked) { send({ t: 'pong', to: m.from }); flash(); }
    else if (m.t === 'pong' && m.to === me) other = true;
  });

  /** Esta es la repetida: aviso encima de todo y se cierra */
  function block() {
    blocked = true;
    var d = document.createElement('div');
    d.id = 'qxOneWin';
    d.setAttribute('role', 'alertdialog');
    d.innerHTML = '<div class="qow-box"><div class="qow-ico">⧉</div><h2>' + NAME + ' ya está abierto</h2>' +
      '<p>Ya hay una ventana de <b>' + NAME + '</b> abierta en esta computadora. Usa esa ventana: esta se cerrará.</p>' +
      '<button type="button" id="qowClose">Cerrar esta ventana</button>' +
      '<small>Si la otra ventana no responde, ciérrala y vuelve a abrir QORVEX.</small></div>';
    var css = document.createElement('style');
    css.textContent = '#qxOneWin{position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;background:rgba(3,8,20,.92);font-family:"Segoe UI",system-ui,sans-serif}' +
      '#qxOneWin .qow-box{max-width:460px;margin:20px;padding:28px 26px;border-radius:16px;background:#0D1B33;border:1px solid #2A4A7A;color:#EAF2FF;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.5)}' +
      '#qxOneWin .qow-ico{font-size:40px;color:#4FC3FF;line-height:1}#qxOneWin h2{margin:12px 0 8px;font-size:21px}#qxOneWin p{margin:0 0 18px;color:#C9D6EA;font-size:15px;line-height:1.45}' +
      '#qxOneWin button{min-height:46px;padding:0 22px;border-radius:10px;border:0;background:#1E6BFF;color:#fff;font-weight:700;font-size:15px;cursor:pointer}' +
      '#qxOneWin small{display:block;margin-top:14px;color:#9FB3D1;font-size:12.5px}';
    (document.head || document.documentElement).appendChild(css);
    (document.body || document.documentElement).appendChild(d);
    var close = function () { try { window.close(); } catch (e) { /* no se permite */ } };
    document.getElementById('qowClose').onclick = close;
    setTimeout(close, 2500);
  }

  send({ t: 'ping' });
  setTimeout(function () {
    if (!other) return;
    if (document.body) block(); else document.addEventListener('DOMContentLoaded', block);
  }, 700);
  window.QXoneWin = { app: app, get blocked() { return blocked; } };
})();
