/* Стартовий екран дозволів */
(function () {
  const STRICT = false; /* true: без сповіщень, геолокації та звуку далі не пускаємо */
  const canNotify = 'Notification' in window && 'serviceWorker' in navigator;
  const HELP = 'Натисніть значок замка біля адреси сайту → «Дозволи» → увімкніть «Сповіщення» та «Геолокація», потім оновіть сторінку. На iPhone: «Параметри» → «Сповіщення» та «Приватність» → «Служби локації».';
  const IOS = 'Сповіщення тут недоступні. На iPhone (iOS 16.4+) додайте застосунок на екран «Домівка» та відкрийте його звідти.';
  let gate, passed = false, geoStatus;
  const notifyOk = () => (canNotify ? Notification.permission === 'granted' : !STRICT);
  async function geoState() {
    try {
      if (!geoStatus) { geoStatus = await navigator.permissions.query({ name: 'geolocation' }); geoStatus.onchange = recheck; }
      return geoStatus.state;
    } catch { return 'unknown'; }
  }
  /* дозволи вже є: пускаємо одразу, звук і екран відновлюємо з першим дотиком */
  function enter() {
    passed = true;
    if (gate) { gate.close(); gate.remove(); gate = null; }
    if (STRICT) {
      window.ChillAlerts.hold();
      const wake = () => { window.ChillAlerts.unlock(); window.ChillAlerts.hold(); };
      ['pointerdown', 'keydown'].forEach((t) => document.addEventListener(t, wake, { once: true, capture: true }));
    }
    dispatchEvent(new Event('chill-ready'));
  }

  const css = document.createElement('style');
  css.textContent = `.cg-gate{position:fixed;inset:0;width:100%;max-width:100%;height:100%;max-height:100%;margin:0;border:0;padding:16px;background:#10231c;overflow:auto}
.cg-gate[open]{display:grid;place-items:center}.cg-gate::backdrop{background:#10231c}
.cg-gate-card{display:grid;gap:14px;width:min(440px,100%);background:#fff;color:#10231c;border-radius:20px;padding:24px;font:16px/1.45 Onest,system-ui,sans-serif}
.cg-gate-card h2,.cg-gate-card p,.cg-gate-card ul{margin:0}.cg-gate-card ul{padding-left:20px}
.cg-gate-go{width:100%;border:0;border-radius:14px;padding:16px;background:#00875a;color:#fff;font:600 17px Onest,system-ui,sans-serif;cursor:pointer}
.cg-gate-go:disabled{opacity:.6}.cg-gate-warn,.cg-warnbar{background:#fff1d6;color:#10231c;border-radius:12px;padding:12px;font:14px/1.4 system-ui,sans-serif}
.cg-warnbar{position:fixed;left:12px;right:12px;top:12px;z-index:4000;border:2px solid #d68a00}.cg-warnbar button{margin-top:8px;width:auto}`;

  function open() {
    if (gate) return;
    passed = false;
    gate = document.createElement('dialog');
    gate.className = 'cg-gate';
    gate.innerHTML = `<div class="cg-gate-card"><h2>${STRICT ? 'Готовність до зміни' : 'Дозвольте, щоб стежити за замовленням'}</h2>
      <ul>${STRICT ? '<li>Сповіщення про замовлення, зокрема на заблокованому екрані</li><li>Геолокація для відстеження доставки</li><li>Звук і ввімкнений екран під час зміни</li>' : '<li>Геолокація, щоб показати вас на карті</li><li>Сповіщення про статус замовлення</li>'}</ul>
      <p class="cg-gate-warn" role="alert" hidden></p><button type="button" class="cg-gate-go">Надати всі дозволи та продовжити →</button></div>`;
    gate.addEventListener('cancel', (e) => e.preventDefault());
    gate.addEventListener('close', () => { if (!passed && gate) gate.showModal(); });
    gate.querySelector('.cg-gate-go').onclick = request;
    document.body.append(gate);
    gate.showModal();
  }
  async function request() {
    const button = gate.querySelector('.cg-gate-go');
    button.disabled = true;
    /* усі запити стартують одразу в обробнику натискання, інакше браузер їх відхилить */
    const notify = !canNotify ? Promise.resolve('unsupported') : Promise.resolve(Notification.requestPermission()).catch(() => Notification.permission);
    const geo = new Promise((done) => navigator.geolocation
      ? navigator.geolocation.getCurrentPosition(() => done(true), (e) => done(e.code !== 1), { timeout: 10000 })
      : done(false));
    const sound = STRICT ? window.ChillAlerts.unlock() : Promise.resolve(true);
    if (STRICT) window.ChillAlerts.hold();
    const [n, g, s] = await Promise.all([notify, geo, sound]);
    const problems = [];
    if (n === 'unsupported') problems.push(IOS);
    else if (n !== 'granted') problems.push('Сповіщення не дозволені.');
    if (!g) problems.push('Геолокація не дозволена.');
    if (!s) problems.push('Звук не ввімкнувся. Торкніться екрана ще раз.');
    const text = problems.length ? '⚠️ ' + problems.join(' ') + (n === 'unsupported' ? '' : ' ' + HELP) : '';
    button.disabled = false;
    if ((n !== 'granted' && (STRICT || canNotify)) || !g) { const warn = gate.querySelector('.cg-gate-warn'); warn.textContent = text; warn.hidden = false; return; }
    passed = true; gate.close(); gate.remove(); gate = null;
    if (text) warnBar(text);
    dispatchEvent(new Event('chill-ready'));
  }
  function warnBar(text) {
    const bar = document.createElement('div');
    bar.className = 'cg-warnbar'; bar.setAttribute('role', 'alert'); bar.textContent = text;
    const x = document.createElement('button'); x.type = 'button'; x.textContent = 'Зрозуміло'; x.onclick = () => bar.remove();
    bar.append(document.createElement('br'), x); document.body.append(bar);
  }
  /* дозвіл відкликали або повернули, поки застосунок відкритий */
  async function recheck() {
    const geo = await geoState();
    if (passed && (!notifyOk() || geo === 'denied' || geo === 'prompt')) open();
    else if (gate && !passed && notifyOk() && geo === 'granted') enter();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) recheck(); });
  addEventListener('focus', recheck);
  navigator.permissions?.query({ name: 'notifications' }).then((p) => { p.onchange = recheck; }).catch(() => {});
  async function start() {
    document.head.append(css);
    if ((await geoState()) === 'granted' && notifyOk()) enter(); else open();
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', start); else start();
})();
