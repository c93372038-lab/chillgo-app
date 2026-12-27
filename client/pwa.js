/* Встановлення ChillGo як застосунку: service worker, кнопка та підказка для iOS */
(function () {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('SW', e));
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const HIDE = 'cg_install_hidden' + location.pathname.replace(/index\.html$/, '');
  let deferred = null, installed = false;
  /* [селектор, чи можна закрити]: екрани входу та профіль / налаштування */
  const SLOTS = [['.cg-gate-card', false], ["[data-install]", false]];
  const FLOAT = true;
  const hidden = () => { try { return localStorage.getItem(HIDE) === '1'; } catch { return false; } };

  const css = document.createElement('style');
  css.textContent = `.pwa-box{display:flex;flex-wrap:wrap;gap:8px;align-items:center;width:100%}
.pwa-box button.pwa-go{flex:1;min-width:0;background:#00a86b;color:#fff;border:0;border-radius:12px;padding:12px;font:600 15px Onest,system-ui,sans-serif;cursor:pointer}
.pwa-box button.pwa-x{width:44px;height:44px;padding:0;background:#e4f7ef;color:#10231c;border:0;border-radius:12px;font-size:20px;cursor:pointer}
.pwa-box p{width:100%;margin:0;padding:10px;background:#10231c;color:#fff;border-radius:10px;font:14px system-ui,sans-serif}
.pwa-box.pwa-float{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));width:auto;max-width:480px;margin:auto;z-index:1500;background:#fff;padding:8px;border-radius:16px;box-shadow:0 4px 20px #0004}`;

  function box(closable) {
    const el = document.createElement('div');
    el.className = 'pwa-box';
    if (closable) el.dataset.closable = '1';
    el.innerHTML = '<button type="button" class="pwa-go">📲 Встановити додаток на екран</button>' +
      (closable ? '<button type="button" class="pwa-x" aria-label="Закрити">×</button>' : '') +
      '<p role="status" hidden>Натисніть «Поділитися» → «На екран Домівка»</p>';
    el.querySelector('.pwa-go').onclick = async (e) => {
      e.stopPropagation();
      if (!deferred) { const tip = el.querySelector('p'); tip.hidden = !tip.hidden; return; }
      const prompt = deferred; deferred = null;
      prompt.prompt();
      await prompt.userChoice;
      sync();
    };
    const x = el.querySelector('.pwa-x');
    if (x) x.onclick = (e) => { e.stopPropagation(); try { localStorage.setItem(HIDE, '1'); } catch {} sync(); };
    return el;
  }
  function sync() {
    if (!document.body) return;
    const can = !standalone && !installed && (deferred || ios);
    if (!can) return document.querySelectorAll('.pwa-box').forEach((b) => b.remove());
    if (hidden()) document.querySelectorAll('.pwa-box[data-closable]').forEach((b) => b.remove());
    if (!css.isConnected) document.head.append(css);
    let found = false;
    SLOTS.forEach(([selector, closable]) => document.querySelectorAll(selector).forEach((slot) => {
      found = true;
      if (!(closable && hidden()) && !slot.querySelector(':scope > .pwa-box')) slot.append(box(closable));
    }));
    const floating = document.querySelector('.pwa-float');
    if (FLOAT && found) floating?.remove();
    else if (FLOAT && !floating && !hidden()) { const el = box(true); el.classList.add('pwa-float'); document.body.append(el); }
  }
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; sync(); });
  addEventListener('appinstalled', () => { installed = true; deferred = null; sync(); });
  /* Застосунки перемальовують екрани через innerHTML, тому стежимо за змінами */
  new MutationObserver(sync).observe(document.documentElement, { childList: true, subtree: true });
  addEventListener('DOMContentLoaded', sync);
})();
