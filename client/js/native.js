(function () {
  const N = window.__nav, ui = N.ui, q = (s) => document.querySelector(s), phone = () => q('.phone');
  /* ---------- 1. Системна кнопка «Назад» ---------- */
  const depth = () => ['auth', 'home'].includes(ui.screen) ? 0 : ui.screen === 'vinfo' || (ui.screen === 'checkout' && ui.cart.venueId) ? 2 : 1;
  const click = (s) => () => q(s).click();
  function overlays() { // знизу догори
    return [
      ui.dishModal && (() => N.actions.closeDish()),
      q('#picker') && click('#picker .pk-x'),
      q('.sp') && click('.sp [data-sp="x"]'),
      document.body.classList.contains('game-on') && (() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))),
      q('.cx') && click('.cx'),
      q('.fx-modal') && (() => q('.fx-modal').remove()),
      q('#rt') && click('#rt [data-k="close"]'),
      q('#perm') && (() => q('#perm').remove())
    ].filter(Boolean);
  }
  const count = () => depth() + overlays().length;
  let have = 0, waiting = false;
  function sync() {
    if (waiting) return;
    const want = count();
    for (let d = have + 1; d <= want; d++) history.pushState({ d: d }, '');
    if (want < have) { waiting = true; history.go(want - have); }
    have = want;
  }
  window.addEventListener('popstate', (e) => {
    have = (e.state && e.state.d) || 0;
    if (waiting) waiting = false;
    else for (let i = 0; i < 5 && count() > have; i++) { const top = overlays().pop(); if (top) top(); else N.actions.back(); }
    sync();
  });
  document.addEventListener('click', (e) => {
    if (have && e.target.closest('[data-act="back"]')) { e.preventDefault(); e.stopImmediatePropagation(); history.back(); }
  }, true);
  new MutationObserver(sync).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  if (history.state && history.state.d) { waiting = true; history.go(-history.state.d); } else sync();

  /* ---------- 2. Дозволи: усі запити лише з прямого дотику ---------- */
  let geo = 'prompt', watchId = null, pos = null;
  const flag = (v) => { try { if (v !== undefined) localStorage.setItem('cg_geo', v); return localStorage.getItem('cg_geo'); } catch (e) { return null; } };
  const notif = () => ('Notification' in window ? Notification.permission : 'unsupported');
  const geoState = () => (geo === 'prompt' && flag() === '1' ? 'granted' : geo);
  const enabled = () => notif() === 'granted' && geoState() === 'granted';
  let waiting4 = [];
  const got = (p) => { pos = p; flag('1'); geo = 'granted'; waiting4.splice(0).forEach((f) => f()); paint(); };
  const lost = (e) => { if (e && e.code === 1) { geo = 'denied'; flag('0'); paint(); } };
  function startWatch() {
    if (watchId === null && navigator.geolocation) watchId = navigator.geolocation.watchPosition(got, lost, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
  }
  function stopWatch() { if (watchId !== null) navigator.geolocation.clearWatch(watchId); watchId = null; }
  /* викликати тільки з обробника click: перед запитами не можна нічого чекати */
  function request() {
    const n = 'Notification' in window ? new Promise((ok) => { const r = Notification.requestPermission(ok); if (r) r.then(ok, ok); }) : Promise.resolve();
    const g = new Promise((ok) => {
      if (!navigator.geolocation) return ok();
      if (pos) ok(); else waiting4.push(ok);
      navigator.geolocation.getCurrentPosition((p) => { got(p); ok(); }, (e) => { lost(e); ok(); }, { enableHighAccuracy: true, timeout: 15000 });
      if (!pos) stopWatch(); startWatch();
    });
    return Promise.all([n, g]).then(paint);
  }
  function paint() {
    const row = q('[data-perm-row] small');
    if (!row) return;
    const t = enabled() ? 'Увімкнено' : 'Вимкнено — натисніть, щоб увімкнути';
    if (row.textContent !== t) { row.textContent = t; row.className = enabled() ? 'on' : 'off'; }
  }
  const HELP = 'Щоб увімкнути, дозвольте сповіщення та геолокацію для цього сайту в налаштуваннях телефону або браузера. На iPhone спершу додайте застосунок на головний екран.';
  function ask() {
    if (q('#perm') || enabled()) return;
    const box = document.createElement('div'); box.id = 'perm';
    box.innerHTML = '<div role="dialog" aria-labelledby="perm-t"><h3 id="perm-t">Дозвольте доступ для зручної доставки</h3>' +
      '<p><b>📍 Геолокація</b>щоб бачити себе синьою точкою на карті та не вводити адресу вручну</p>' +
      '<p><b>🔔 Сповіщення</b>щоб отримувати повідомлення у шторку телефону, коли заклад готує їжу або кур’єр вже поруч</p>' +
      '<button class="yes">Надати дозволи →</button><button class="no">Пізніше</button></div>';
    box.querySelector('.no').onclick = () => box.remove();
    box.querySelector('.yes').onclick = (e) => {
      const done = request();
      e.target.disabled = true;
      done.then(() => { box.remove(); if (geoState() === 'granted' && !ui.addr.street) N.actions.pickMap(); });
    };
    phone().appendChild(box);
  }
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-perm-row]')) return;
    const stuck = notif() === 'denied' || notif() === 'unsupported' || geoState() === 'denied';
    request().then(() => { const m = q('[data-push-msg]'); if (m) m.textContent = enabled() ? '' : HELP; });
    if (stuck) { const m = q('[data-push-msg]'); if (m) m.textContent = HELP; }
  });
  new MutationObserver(paint).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopWatch(); else if (geoState() === 'granted') startWatch(); });
  async function boot() {
    try {
      const s = await navigator.permissions.query({ name: 'geolocation' });
      geo = s.state; if (geo !== 'granted') flag(geo === 'denied' ? '0' : undefined);
      s.onchange = () => { geo = s.state; if (geo !== 'granted') flag('0'); paint(); };
    } catch (e) {}
    if (geoState() === 'granted') startWatch();
    paint();
    if (ui.session && (notif() === 'default' || geoState() === 'prompt')) ask();
  }
  boot();

  /* ---------- 3. Сповіщення про статус ---------- */
  const TEXT = { cooking: '🍳 Заклад готує ваше замовлення!', delivering: '🛵 Кур’єр забрав замовлення та вже прямує до вас', near: '📍 Кур’єр вже поруч! Виходьте зустрічати', delivered: '✅ Замовлення доставлено! Оцініть замовлення' };
  async function notify(text, id) {
    const b = document.createElement('div'); b.className = 'push-banner'; b.setAttribute('role', 'status'); b.textContent = text;
    b.onclick = () => b.remove(); phone().appendChild(b); setTimeout(() => b.remove(), 6000);
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    return system(text, 'Замовлення №' + id);
  }
  async function system(title, body) {
    if (!('Notification' in window) || Notification.permission !== 'granted' || !navigator.serviceWorker) return false;
    try {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(title, { body: body, icon: './icons/icon-192.png', badge: './icons/icon-192.png', tag: 'chillgo-order', renotify: true, vibrate: [200, 100, 200] });
      return true;
    } catch (e) { console.warn(e); return false; }
  }
  document.addEventListener('click', async (e) => {
    if (!e.target.closest('[data-test-push]')) return;
    const say = (t) => { const x = q('[data-push-msg]'); if (x) x.textContent = t; };
    if (!('Notification' in window)) return say('Браузер не підтримує сповіщення. На iPhone спершу додайте застосунок на головний екран.');
    if ((await Notification.requestPermission()) !== 'granted') return say('Сповіщення вимкнені. Дозвольте їх у налаштуваннях телефону або браузера.');
    say((await system('🍳 Заклад готує ваше замовлення!', 'Тестове сповіщення')) ? 'Надіслано. Перевірте панель сповіщень.' : 'Не вдалося надіслати. Перезавантажте застосунок і спробуйте ще раз.');
  });
  function watch() {
    let seen = {};
    try { seen = JSON.parse(localStorage.getItem('cg_seen')) || {}; } catch (e) {}
    window.Eco.Store.get().orders.filter((o) => o.send && ui.session && o.customer.phone === ui.session.phone).forEach((o) => {
      if (seen[o.id] === o.status) return;
      seen[o.id] = o.status;
      try { localStorage.setItem('cg_seen', JSON.stringify(seen)); } catch (e) {}
      if (TEXT[o.status]) notify(TEXT[o.status], o.id);
    });
  }
  window.Eco.Store.subscribe(watch); watch();

  /* ---------- 4. Синя точка «я тут» на карті адреси ---------- */
  let dot = null;
  function frame() {
    const el = q('#picker');
    if (!el) { dot = null; return; }
    const m = el._map;
    if (pos && m && m.w) {
      const c = pos.coords, p = m.project({ lat: c.latitude, lng: c.longitude });
      const mpp = 156543.03 * Math.cos(c.latitude * Math.PI / 180) / Math.pow(2, m.zoom);
      dot.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px)';
      dot.style.setProperty('--r', Math.max(36, Math.min(600, 2 * c.accuracy / mpp)) + 'px');
      dot.hidden = false;
    }
    requestAnimationFrame(frame);
  }
  new MutationObserver(() => {
    const slot = q('#picker .pk-slot');
    if (!slot || dot || !navigator.geolocation) return;
    dot = document.createElement('div'); dot.className = 'me-dot'; dot.hidden = true; slot.appendChild(dot);
    startWatch();
    requestAnimationFrame(frame);
  }).observe(document.body, { childList: true, subtree: true });

  /* плавний переліт до синьої точки; без координат працює стара кнопка */
  document.addEventListener('click', (e) => {
    const el = q('#picker');
    if (!el || !pos || !e.target.closest('.pk-gps')) return;
    e.stopImmediatePropagation();
    const m = el._map, lat = m.lat, lng = m.lng, t0 = performance.now();
    el.classList.remove('search'); m.zoom = 16;
    (function step(t) {
      const k = Math.min(1, Math.max(0, (t - t0) / 500)), f = k * (2 - k);
      m.lat = lat + (pos.coords.latitude - lat) * f; m.lng = lng + (pos.coords.longitude - lng) * f; m.redraw();
      if (k < 1 && el.isConnected) requestAnimationFrame(step);
    })(t0);
  }, true);

  window.Native = { ask: ask };
})();
