/* Банер встановлення PWA. Підключається в <head>, щоб не пропустити beforeinstallprompt. */
(function () {
  'use strict';
  var deferred = null, bar = null, sheet = null;
  var ua = navigator.userAgent;
  var ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  function installed() { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }
  function dismissed() { try { return sessionStorage.getItem('sh_install_x') === '1'; } catch (e) { return false; } }
  function hide() { if (bar) bar.remove(); if (sheet) sheet.remove(); bar = sheet = null; }
  function el(cls, html) { var d = document.createElement('div'); d.className = cls; d.innerHTML = html; (document.querySelector('.phone') || document.body).appendChild(d); return d; }

  function show() {
    if (bar || !document.body || installed() || dismissed() || !(deferred || ios)) return;
    bar = el('ins-bar', '<img src="./icons/icon-192.png" alt=""><div><b>ChillGo</b><small>Встановити додаток на телефон</small></div>' +
      '<button type="button" class="ins-go">Встановити</button><button type="button" class="ins-x" aria-label="Закрити">×</button>');
    bar.querySelector('.ins-go').onclick = function () {
      if (!deferred) return openSheet();
      var p = deferred; deferred = null;
      p.prompt();
      p.userChoice.then(hide, hide);
    };
    bar.querySelector('.ins-x').onclick = function () { try { sessionStorage.setItem('sh_install_x', '1'); } catch (e) {} hide(); };
  }

  function openSheet() {
    if (sheet) return;
    var ic = function (d) { return '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };
    sheet = el('ins-bg', '<div class="ins-sheet" role="dialog" aria-label="Як встановити"><h3>Встановити додаток ChillGo</h3>' +
      '<div class="ins-step">' + ic('<path d="M12 15V3M8 7l4-4 4 4M7 10H5v11h14V10h-2"/>') + '<p>1. Натисніть кнопку <b>«Поділитися»</b> (квадрат зі стрілкою) унизу екрана</p></div>' +
      '<div class="ins-step">' + ic('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>') + '<p>2. Оберіть <b>«На Початковий екран»</b></p></div>' +
      '<small>Не бачите кнопку? Натисніть «⋯» або відкрийте сайт у Safari.</small><button type="button">Зрозуміло</button></div>');
    sheet.onclick = function (e) { if (e.target === sheet || e.target.tagName === 'BUTTON') { sheet.remove(); sheet = null; } };
  }

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; show(); });
  window.addEventListener('appinstalled', function () { deferred = null; hide(); });
  window.matchMedia('(display-mode: standalone)').addEventListener('change', function (e) { if (e.matches) hide(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show();
})();
