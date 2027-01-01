/* Одноразова згода з Політикою конфіденційності та Умовами користування ChillGo.
   При першому заході користувач натискає 1 кнопку «Погоджуюсь та продовжити»,
   після чого вікно більше ніколи не з'являється (зберігається в localStorage та в /users/{phone}). */
(function () {
  'use strict';
  var KEY = 'cg_policy_v1';
  var VER = '1.0';
  var modalEl = null;

  function readState() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && parsed.acceptedAt ? parsed : { version: VER, acceptedAt: Date.now() };
    } catch (e) {
      return localStorage.getItem(KEY) ? { version: VER, acceptedAt: Date.now() } : null;
    }
  }

  function isAccepted() {
    return !!readState();
  }

  function injectStyles() {
    if (document.getElementById('cg-policy-css')) return;
    var s = document.createElement('style');
    s.id = 'cg-policy-css';
    s.textContent = [
      '.cg-pol-bg{position:fixed;inset:0;z-index:10002;background:rgba(10,20,18,.62);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:flex;align-items:flex-end;justify-content:center;padding:12px;opacity:0;transition:opacity .22s ease}',
      '.cg-pol-bg.on{opacity:1}',
      '.cg-pol-sheet{width:min(440px,100%);max-height:88dvh;display:flex;flex-direction:column;background:#fff;color:#142228;border-radius:26px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.32);transform:translateY(28px);transition:transform .28s cubic-bezier(.22,1,.36,1);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}',
      '.cg-pol-bg.on .cg-pol-sheet{transform:translateY(0)}',
      '@media(min-width:520px){.cg-pol-bg{align-items:center}}',
      '.cg-pol-head{display:flex;align-items:center;gap:12px;padding:18px 20px 12px}',
      '.cg-pol-ico{width:44px;height:44px;border-radius:14px;background:#E7F6F0;color:#047857;display:grid;place-items:center;flex:none}',
      '.cg-pol-head h2{margin:0;font-size:18px;line-height:1.25;font-weight:800;color:#142228}',
      '.cg-pol-head p{margin:3px 0 0;font-size:12.5px;color:#5B6B65}',
      '.cg-pol-x{margin-left:auto;width:34px;height:34px;border-radius:50%;border:0;background:#F1F4F3;color:#142228;font-size:20px;line-height:1;cursor:pointer;flex:none}',
      '.cg-pol-body{padding:4px 20px 14px;overflow-y:auto;-webkit-overflow-scrolling:touch;font-size:13.5px;line-height:1.5;color:#2A3B35}',
      '.cg-pol-list{margin:8px 0 12px;padding:0;list-style:none;display:grid;gap:8px}',
      '.cg-pol-list li{display:flex;gap:9px;align-items:flex-start;background:#F6F9F8;border:1px solid #E8EFEC;border-radius:14px;padding:10px 12px;font-size:13px;line-height:1.42}',
      '.cg-pol-list b{color:#0F2E24}',
      '.cg-pol-dot{width:20px;height:20px;border-radius:50%;background:#D1FAE5;color:#047857;display:grid;place-items:center;font-size:11px;font-weight:800;flex:none;margin-top:1px}',
      '.cg-pol-more{margin-top:6px;border-top:1px solid #E8EFEC;padding-top:10px;display:none;font-size:12.8px;color:#3B4D47}',
      '.cg-pol-more.open{display:block}',
      '.cg-pol-more h4{margin:10px 0 4px;font-size:13.5px;color:#0F2E24}',
      '.cg-pol-more p{margin:4px 0}',
      '.cg-pol-links{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:8px}',
      '.cg-pol-lnk{background:none;border:0;padding:4px 0;color:#047857;font:600 13px/1.2 inherit;cursor:pointer;text-decoration:underline;text-underline-offset:3px}',
      '.cg-pol-foot{padding:12px 20px calc(16px + env(safe-area-inset-bottom,0px));border-top:1px solid #EDF2F0;background:#fff}',
      '.cg-pol-btn{width:100%;padding:15px 18px;border:0;border-radius:16px;background:linear-gradient(135deg,#047857,#059669);color:#fff;font:700 15.5px/1.2 inherit;cursor:pointer;box-shadow:0 8px 20px rgba(4,120,87,.24);transition:transform .12s,filter .12s}',
      '.cg-pol-btn:active{transform:scale(.98);filter:brightness(.96)}',
      '.cg-pol-sub{margin:8px 0 0;text-align:center;font-size:11.5px;color:#6B7C76}',
      '.cg-pol-badge{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;background:#E7F6F0;color:#047857;font-size:12.5px;font-weight:700;margin-bottom:8px}'
    ].join('');
    document.head.appendChild(s);
  }

  function syncUserAccepted(ts) {
    try {
      var raw = localStorage.getItem('cg_session') || localStorage.getItem('sh_session');
      var sess = raw ? JSON.parse(raw) : null;
      var uKey = sess && (sess.userKey || (sess.uid ? 'g_' + sess.uid : '') || sess.phone);
      if (uKey && window.Cloud && window.Cloud.userSave) {
        window.Cloud.userSave(uKey, { policyAcceptedAt: ts, policyVersion: VER }).catch(function () {});
      }
    } catch (e) {}
  }

  function accept() {
    var ts = Date.now();
    try {
      localStorage.setItem(KEY, JSON.stringify({ version: VER, acceptedAt: ts }));
    } catch (e) {}
    syncUserAccepted(ts);
    close();
  }

  function close() {
    if (!modalEl) return;
    var el = modalEl;
    modalEl = null;
    el.classList.remove('on');
    setTimeout(function () { if (el.parentNode) el.remove(); }, 230);
  }

  function open(reviewOnly) {
    injectStyles();
    if (modalEl) modalEl.remove();
    var state = readState();
    var isReview = !!reviewOnly && !!state;
    var dateStr = '';
    if (state && state.acceptedAt) {
      try {
        dateStr = new Date(state.acceptedAt).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' });
      } catch (e) {}
    }

    var bg = document.createElement('div');
    bg.className = 'cg-pol-bg';
    bg.setAttribute('role', 'dialog');
    bg.setAttribute('aria-modal', 'true');
    bg.setAttribute('aria-label', 'Політика конфіденційності та умови користування ChillGo');

    bg.innerHTML =
      '<div class="cg-pol-sheet">' +
        '<div class="cg-pol-head">' +
          '<div class="cg-pol-ico" aria-hidden="true">' +
            '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
              '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>' +
            '</svg>' +
          '</div>' +
          '<div>' +
            '<h2>Політика та умови ChillGo</h2>' +
            '<p>Стандарти захисту даних · Україна</p>' +
          '</div>' +
          (isReview ? '<button type="button" class="cg-pol-x" data-pol="close" aria-label="Закрити">×</button>' : '') +
        '</div>' +
        '<div class="cg-pol-body">' +
          (isReview ? '<div class="cg-pol-badge">✓ Прийнято' + (dateStr ? ' · ' + dateStr : '') + '</div>' : '') +
          '<div>Перед початком користування ChillGo підтвердіть згоду з Політикою конфіденційності та Умовами сервісу:</div>' +
          '<ul class="cg-pol-list">' +
            '<li><span class="cg-pol-dot">1</span><span><b>Обробка даних:</b> зберігаємо ваше ім’я, номер телефону (1 номер = 1 акаунт) і адресу для доставки замовлень у Рівному.</span></li>' +
            '<li><span class="cg-pol-dot">2</span><span><b>Передача закладу й кур’єру:</b> деталі замовлення та контакт передаються лише обраному закладу і кур’єру під час доставки.</span></li>' +
            '<li><span class="cg-pol-dot">3</span><span><b>Оплата та бали:</b> переказ за QR НБУ з перевіркою модератора або готівка; старт — 0 Чіл-балів, обмін на акції −5%…−20% (не сумуються).</span></li>' +
            '<li><span class="cg-pol-dot">4</span><span><b>Cookies та localStorage:</b> використовуються для збереження входу, кошика та цієї згоди, щоб вікно більше не турбувало вас.</span></li>' +
          '</ul>' +
          '<div class="cg-pol-links">' +
            '<button type="button" class="cg-pol-lnk" data-pol="toggle">Читати повний текст</button>' +
            '<a class="cg-pol-lnk" href="../privacy.html" target="_blank" rel="noopener">Окрема сторінка ↗</a>' +
          '</div>' +
          '<div class="cg-pol-more" id="cg-pol-more">' +
            '<h4>Політика конфіденційності (Закон України «Про захист персональних даних»)</h4>' +
            '<p>ChillGo збирає мінімально необхідні дані: ім’я, телефон, адресу доставки, геолокацію (за дозволом) та історію замовлень. Ми не продаємо персональні дані третім особам. Передача здійснюється виключно закладам-партнерам, кур’єрам на час доставки та технічним провайдерам зв’язку.</p>' +
            '<p>Ви маєте право в будь-який момент переглянути, змінити або запросити видалення своїх даних через внутрішній чат підтримки 24/7.</p>' +
            '<h4>Умови користування (Публічна оферта)</h4>' +
            '<p>ChillGo є платформою доставки їжі у м. Рівне. За якість страв відповідає заклад-партнер, за доставку — кур’єр. Безкоштовне скасування доступне до початку приготування. Проблемні ситуації вирішуються через чат підтримки протягом 24 годин.</p>' +
          '</div>' +
        '</div>' +
        '<div class="cg-pol-foot">' +
          (isReview
            ? '<button type="button" class="cg-pol-btn" data-pol="close">Зрозуміло</button>'
            : '<button type="button" class="cg-pol-btn" data-pol="accept">Погоджуюсь та продовжити</button>' +
              '<p class="cg-pol-sub">Достатньо підтвердити один раз — наступного разу це вікно не з’явиться</p>') +
        '</div>' +
      '</div>';

    bg.addEventListener('click', function (e) {
      if (isReview && e.target === bg) return close();
      var b = e.target.closest('[data-pol]');
      if (!b) return;
      var act = b.dataset.pol;
      if (act === 'accept') accept();
      else if (act === 'close') close();
      else if (act === 'toggle') {
        var box = bg.querySelector('#cg-pol-more');
        if (box) {
          var nowOpen = box.classList.toggle('open');
          b.textContent = nowOpen ? 'Згорнути текст' : 'Читати повний текст';
        }
      }
    });

    document.body.appendChild(bg);
    modalEl = bg;
    requestAnimationFrame(function () { bg.classList.add('on'); });
  }

  function boot() {
    if (isAccepted()) return;
    var splash = document.getElementById('cg-splash');
    if (!splash) { open(false); return; }
    var shown = false;
    function showOnce() {
      if (shown || isAccepted()) return;
      shown = true;
      open(false);
    }
    var iv = setInterval(function () {
      if (!document.getElementById('cg-splash') || document.getElementById('cg-splash').classList.contains('cgs-out')) {
        clearInterval(iv);
        setTimeout(showOnce, 220);
      }
    }, 150);
    setTimeout(function () { clearInterval(iv); showOnce(); }, 2600);
  }

  window.ChillPolicy = { open: open, isAccepted: isAccepted, accept: accept, readState: readState };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
