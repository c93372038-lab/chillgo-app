const DB = 'https://' + 'chill-go-4efcf-default-rtdb' + '.firebaseio.com';
const PAY = 45;
const $ = (s) => document.querySelector(s);
const NAMES = {
  awaiting_payment: 'Чекає оплати',
  new: 'На перевірці',
  paid_new: 'Оплачено / Передано закладу',
  cooking: 'Готується',
  ready_for_pickup: 'Готове до видачі',
  delivered: 'Доставлено',
  cancelled: 'Скасовано',
  rejected: 'Відхилено'
};
const STAGES = {
  assigned: 'Кур’єр прямує до закладу',
  arrived_at_venue: 'Кур’єр у закладі',
  picked_up: 'Кур’єр забрав і везе',
  arrived_at_client: 'Кур’єр біля клієнта',
  delivered: 'Доставив'
};
const WAIT = ['awaiting_payment', 'new'];
const NOW = { '.sv': 'timestamp' };
const ADMIN_NAME = 'Модератор ChillGo';
const RANK = { awaiting_payment: 0, new: 0, paid_new: 1, cooking: 2, ready_for_pickup: 3, delivered: 4 };

const url = (p) => DB + p + '.json';
async function req(path, method = 'GET', body) {
  const r = await fetch(url(path), {
    method,
    cache: 'no-store',
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (!r.ok) throw new Error('Firebase ' + r.status);
  return r.json();
}
async function tx(path, fn) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(url(path), { cache: 'no-store', headers: { 'X-Firebase-ETag': 'true' } });
    if (!r.ok) throw new Error('Firebase ' + r.status);
    const tag = r.headers.get('ETag'), v = await r.json(), next = v && fn(v);
    if (!next) return false;
    const w = await fetch(url(path), { method: 'PUT', headers: { 'if-match': tag }, body: JSON.stringify(next) });
    if (w.ok) return true;
    if (w.status !== 412) throw new Error('Firebase ' + w.status);
  }
  return false;
}
const safeKey = (k) => /^[\w-]+$/.test(String(k || ''));
function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function clean(v) {
  if (typeof v === 'string') return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F<>]/g, '').replace(/"/g, '”').replace(/'/g, '’');
  if (Array.isArray(v)) return v.map(clean);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)]));
  return v;
}
function toast(text) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = text;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { if ($('#toast')) $('#toast').textContent = ''; }, 4000);
}
async function run(fn) {
  try { await fn(); } catch (e) { toast('Помилка зв’язку: ' + e.message); }
}

const tel = (p) => 'tel:' + String(p || '').replace(/[^+\d]/g, '');
const itemsText = (o) => Object.values(o.items || {}).map((i) => `${i.qty} × ${i.name}`).join(', ');
const stamp = (ms) => (ms ? new Date(ms).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
const todayStr = () => new Date().toDateString();

let audio;
document.addEventListener('pointerdown', () => {
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A) return;
  audio = audio || new A();
  audio.resume();
});
function chime() {
  if (!audio || audio.state !== 'running') return;
  [660, 880, 660].forEach((f, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.22;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    o.connect(g); g.connect(audio.destination);
    o.start(t); o.stop(t + 0.4);
  });
}

/* ---------- Глобальний стан диспетчерської ---------- */
let orders = [], venues = {}, couriers = {}, users = {}, tickets = [];
let seenPending = null, heardTickets = null;
let tab = 'payments';
let orderFilter = 'all', orderQuery = '';
let venueQuery = '', courierQuery = '', userQuery = '';
let supFilter = 'open', selectedTicket = null, ticketOrder, orderSeq = 0;
const drafts = {}, failedReplies = {};

function patchFor(o, status) {
  const now = Date.now(), n = { ...o, status };
  const drop = (...keys) => keys.forEach((k) => delete n[k]);
  if (status === 'cancelled' || status === 'rejected') return n;
  if (WAIT.includes(status) || status === 'paid_new') {
    drop('acceptedAt', 'readyAt', 'kitchenReady', 'kitchenStatus', 'courierId', 'courierName', 'courierPhone', 'courierTransport', 'courierPay', 'courierStage', 'deliveredAt');
    if (status === 'paid_new') n.paidAt = o.paidAt || now; else drop('paidAt');
    return n;
  }
  n.paidAt = o.paidAt || now;
  n.acceptedAt = o.acceptedAt || now;
  if (status === 'cooking') { drop('readyAt', 'kitchenReady'); n.kitchenStatus = 'cooking'; }
  if (status === 'ready_for_pickup') { n.readyAt = o.readyAt || now; n.kitchenReady = true; n.kitchenStatus = 'ready'; }
  if (status === 'delivered') { n.deliveredAt = o.deliveredAt || now; n.kitchenReady = true; n.kitchenStatus = 'ready'; if (o.courierId) n.courierStage = 'delivered'; }
  else { drop('deliveredAt'); if (o.courierStage === 'delivered') drop('courierStage'); }
  return n;
}

async function setStatus(key, status, from) {
  if (!safeKey(key)) return toast('Невірний ключ замовлення');
  await run(async () => {
    const ok = await tx('/orders/' + key, (o) => (from && !from.includes(o.status) ? null : patchFor(o, status)));
    if (!ok) toast('Замовлення вже змінилося. Перевірте статус.');
    else toast('Статус оновлено ✓');
  });
  await refreshAll();
}

function statusBadge(o) {
  if (WAIT.includes(o.status)) return `<span class="badge amber">${o.payment === 'cash' ? 'Готівка · перевірка' : (o.claimed ? 'Оплатив · перевірити' : 'Чекає оплати')}</span>`;
  if (o.status === 'paid_new') return '<span class="badge blue">Передано закладу</span>';
  if (o.status === 'cooking') return '<span class="badge amber">Готується</span>';
  if (o.status === 'ready_for_pickup') return '<span class="badge green">Готове до видачі</span>';
  if (o.status === 'delivered') return '<span class="badge green">Доставлено ✓</span>';
  return `<span class="badge red">${esc(NAMES[o.status] || o.status)}</span>`;
}

function orderCard(o, pendingMode) {
  const c = o.customer || {}, v = venues[o.venueId] || {};
  const isTransfer = o.payment === 'transfer';
  const payText = isTransfer
    ? 'Переказ (QR)' + (o.claimed ? ' · клієнт натиснув «Оплатив» ✓' : ' · очікуємо переказ')
    : 'Готівка';
  const approveText = isTransfer ? 'Оплату отримано ✓' : 'Підтвердити замовлення (готівка) ✓';
  const calls = [
    c.phone ? `<a class="call-btn" href="${esc(tel(c.phone))}">📞 Клієнт</a>` : '',
    v.phone ? `<a class="call-btn alt" href="${esc(tel(v.phone))}">📞 Заклад</a>` : '',
    o.courierPhone ? `<a class="call-btn alt" href="${esc(tel(o.courierPhone))}">📞 Кур’єр</a>` : ''
  ].filter(Boolean).join('');

  return `<article class="ticket ${pendingMode ? 'new' : ''}">
    <div class="row">
      <span class="num grow">№${esc(o.id || o.key)}</span>
      ${statusBadge(o)}
    </div>
    <div class="mut">${esc(stamp(o.createdAt))}${o.courierStage ? ' · <b>' + esc(STAGES[o.courierStage] || o.courierStage) + '</b>' : ''}</div>
    <div><b>🏪 ${esc(v.name || 'Невідомий заклад')}</b><div class="mut">${esc(itemsText(o) || '—')}</div></div>
    <div><b>👤 ${esc(c.name || 'Клієнт')}</b> · <span class="mut">${esc(c.phone || '')}</span><br><span class="mut">📍 ${esc(c.address || o.customerAddress || '—')}</span></div>
    ${o.courierName ? `<div class="mut">🛵 Кур’єр: <b>${esc(o.courierName)}</b>${o.courierTransport ? ' (' + esc(o.courierTransport) + ')' : ''}</div>` : ''}
    <div class="row"><span class="num">${+o.total || 0} ₴</span><span class="mut grow">${payText}</span></div>
    ${calls ? `<div class="call-row">${calls}</div>` : ''}
    ${pendingMode
      ? `<div class="row"><button class="pri grow" data-set="paid_new" data-key="${esc(o.key)}">${approveText}</button><button class="danger" data-set="cancelled" data-key="${esc(o.key)}">Скасувати</button></div>`
      : `<div class="row"><button type="button" class="grow" data-inspect="${esc(o.key)}">🔍 Деталі та керування</button></div>`}
  </article>`;
}

function openOrderModal(key) {
  const o = orders.find((x) => x.key === key);
  if (!o) return;
  const c = o.customer || {}, v = venues[o.venueId] || {};
  const dlg = $('#order-modal');
  const calls = [
    c.phone ? `<a class="call-btn" href="${esc(tel(c.phone))}">📞 Клієнт (${esc(c.phone)})</a>` : '',
    v.phone ? `<a class="call-btn alt" href="${esc(tel(v.phone))}">📞 Заклад (${esc(v.phone)})</a>` : '',
    o.courierPhone ? `<a class="call-btn alt" href="${esc(tel(o.courierPhone))}">📞 Кур’єр (${esc(o.courierPhone)})</a>` : ''
  ].filter(Boolean).join('');

  dlg.innerHTML = `<div class="stack">
    <div class="row"><h2 class="grow">Замовлення №${esc(o.id || o.key)}</h2>${statusBadge(o)}<button type="button" data-close-modal>✕</button></div>
    <div class="call-row">${calls || '<span class="mut">Телефони не вказані</span>'}</div>
    <article class="ticket" style="box-shadow:none">
      <dl>
        <dt>Створено</dt><dd>${esc(stamp(o.createdAt))}</dd>
        <dt>Заклад</dt><dd>${esc(v.name || '—')} (${esc(v.address || '')})</dd>
        <dt>Страви</dt><dd>${esc(itemsText(o) || '—')}</dd>
        <dt>Клієнт</dt><dd>${esc(c.name || '—')} · ${esc(c.phone || '')}</dd>
        <dt>Адреса</dt><dd>${esc(c.address || o.customerAddress || '—')}</dd>
        <dt>Коментар</dt><dd>${esc(o.comment || '—')}</dd>
        <dt>Сума</dt><dd>${+o.total || 0} ₴ (доставка ${+o.fee || 0} ₴${o.discount ? ', знижка −' + (+o.discount || 0) + ' ₴' : ''})</dd>
        <dt>Оплата</dt><dd>${o.payment === 'transfer' ? 'Переказ (QR)' : 'Готівка'}${o.paidAt ? ' · Підтверджено ' + esc(stamp(o.paidAt)) : (o.claimed ? ' · Клієнт натиснув «Оплатив»' : ' · Не підтверджено')}</dd>
        <dt>Кур’єр</dt><dd>${o.courierName ? esc(o.courierName) + ' · ' + esc(STAGES[o.courierStage] || 'призначений') : 'Ще не призначений'}</dd>
      </dl>
    </article>
    <div class="timeline">
      <b>Хронологія</b>
      <div class="tl-row"><span>Створено</span><span>${esc(stamp(o.createdAt))}</span></div>
      <div class="tl-row"><span>Підтверджено модератором</span><span>${esc(stamp(o.paidAt))}</span></div>
      <div class="tl-row"><span>Прийнято закладом</span><span>${esc(stamp(o.acceptedAt))}</span></div>
      <div class="tl-row"><span>Готово на кухні</span><span>${esc(stamp(o.readyAt))}</span></div>
      <div class="tl-row"><span>Доставлено</span><span>${esc(stamp(o.deliveredAt))}</span></div>
    </div>
    <label>Змінити статус вручну
      <select data-manual-key="${esc(o.key)}">
        ${Object.entries(NAMES).map(([k, t]) => `<option value="${esc(k)}" ${k === o.status ? 'selected' : ''}>${esc(t)}</option>`).join('')}
      </select>
    </label>
    ${WAIT.includes(o.status) ? `<button class="pri big" data-set="paid_new" data-key="${esc(o.key)}">${o.payment === 'transfer' ? 'Оплату отримано ✓' : 'Підтвердити замовлення ✓'}</button>` : ''}
    ${!['delivered', 'cancelled'].includes(o.status) ? `<button class="danger big" data-set="cancelled" data-key="${esc(o.key)}" data-any="1">Скасувати замовлення</button>` : ''}
  </div>`;
  if (!dlg.open) dlg.showModal();
}

/* ---------- KPI та оновлення бейджів ---------- */
function kpiHtml() {
  const pending = orders.filter((o) => WAIT.includes(o.status)).length;
  const active = orders.filter((o) => !WAIT.includes(o.status) && !['delivered', 'cancelled', 'rejected'].includes(o.status)).length;
  const onlineCouriers = Object.values(couriers).filter((c) => c && c.online).length;
  const openSup = tickets.filter((t) => t.status !== 'closed').length;
  const paidSum = orders.filter((o) => o.paidAt && o.status !== 'cancelled').reduce((s, o) => s + (+o.total || 0), 0);
  return `<div class="kpi-strip">
    <div class="kpi ${pending ? 'warn' : 'ok'}"><span>На перевірці</span><b>${pending}</b></div>
    <div class="kpi"><span>Активні в роботі</span><b>${active}</b></div>
    <div class="kpi ok"><span>Кур’єрів онлайн</span><b>${onlineCouriers}</b></div>
    <div class="kpi ${openSup ? 'warn' : ''}"><span>Звернень у підтримку</span><b>${openSup}</b></div>
    <div class="kpi ok"><span>Оборот оплачених</span><b>${paidSum} ₴</b></div>
  </div>`;
}

function updateNavBadges() {
  const pending = orders.filter((o) => WAIT.includes(o.status)).length;
  const active = orders.filter((o) => !['delivered', 'cancelled', 'rejected'].includes(o.status)).length;
  const unreadSup = tickets.filter(unreadTicket).length;
  const onlineCur = Object.values(couriers).filter((c) => c && c.online).length;
  const set = (id, val) => { const el = $(id); if (el) el.textContent = val ? ` (${val})` : ''; };
  set('#cnt-pay', pending);
  set('#cnt-ord', active);
  set('#cnt-sup', unreadSup);
  set('#cnt-ven', Object.keys(venues).length);
  set('#cnt-cur', onlineCur);
  set('#cnt-usr', Object.keys(users).length);
  document.title = (pending + unreadSup ? `(${pending + unreadSup}) ` : '') + 'ChillGo Модератор';
}

/* ---------- Рендер усіх вкладок ---------- */
function renderMain() {
  updateNavBadges();
  if (tab === 'support') return;
  const main = $('#view-main');
  if (!main) return;

  const activeEl = document.activeElement;
  const focusId = activeEl && main.contains(activeEl) && activeEl.id ? activeEl.id : null;
  const selPos = focusId && activeEl.selectionStart != null ? [activeEl.selectionStart, activeEl.selectionEnd] : null;

  if (tab === 'payments') {
    const pending = orders.filter((o) => WAIT.includes(o.status));
    const recentPaid = orders.filter((o) => o.paidAt && o.status !== 'cancelled').slice(0, 12);
    main.innerHTML = `${kpiHtml()}
      <h2>💳 Перевірка оплат і підтвердження (${pending.length})</h2>
      <div class="grid">${pending.map((o) => orderCard(o, true)).join('') || '<p class="mut">Усі оплати перевірені. Нові замовлення з’являться тут зі звуковим сигналом.</p>'}</div>
      <details><summary>Останні підтверджені (${recentPaid.length})</summary>
        <div class="grid">${recentPaid.map((o) => orderCard(o, false)).join('') || '<p class="mut">Поки порожньо.</p>'}</div>
      </details>`;
  } else if (tab === 'orders') {
    const q = orderQuery.trim().toLowerCase();
    const list = orders.filter((o) => {
      if (orderFilter === 'active' && ['delivered', 'cancelled', 'rejected'].includes(o.status)) return false;
      if (orderFilter === 'cooking' && !['paid_new', 'cooking', 'ready_for_pickup'].includes(o.status)) return false;
      if (orderFilter === 'delivery' && !['picked_up', 'arrived_at_client'].includes(o.courierStage)) return false;
      if (orderFilter === 'delivered' && o.status !== 'delivered') return false;
      if (orderFilter === 'cancelled' && !['cancelled', 'rejected'].includes(o.status)) return false;
      if (!q) return true;
      const v = venues[o.venueId] || {}, c = o.customer || {};
      const hay = [o.id, o.key, c.name, c.phone, c.address, v.name, o.courierName, o.courierPhone, itemsText(o)].join(' ').toLowerCase();
      return hay.includes(q);
    });
    const fChip = (id, label) => `<button type="button" class="chip ${orderFilter === id ? 'on' : ''}" data-ofilter="${id}">${label}</button>`;
    main.innerHTML = `${kpiHtml()}
      <div class="toolbar">
        <div class="search-box">
          <input id="q-orders" type="search" placeholder="🔍 Пошук: № замовлення, телефон, ім’я, заклад, кур’єр, адреса…" value="${esc(orderQuery)}">
          ${orderQuery ? '<button type="button" data-clear="orders">✕</button>' : ''}
        </div>
        <div class="chips">
          ${fChip('all', 'Усі (' + orders.length + ')')}
          ${fChip('active', 'Активні')}
          ${fChip('cooking', 'На кухні')}
          ${fChip('delivery', 'У дорозі')}
          ${fChip('delivered', 'Доставлені')}
          ${fChip('cancelled', 'Скасовані')}
        </div>
      </div>
      <div class="mut">Знайдено замовлень: <b>${list.length}</b></div>
      <div class="grid">${list.slice(0, 60).map((o) => orderCard(o, WAIT.includes(o.status))).join('') || '<p class="mut">За вашим запитом замовлень не знайдено.</p>'}</div>`;
  } else if (tab === 'venues') {
    const q = venueQuery.trim().toLowerCase();
    const list = Object.values(venues).filter((v) => v && v.id && (!q || [v.name, v.address, v.phone, v.ownerName].join(' ').toLowerCase().includes(q)));
    main.innerHTML = `
      <div class="toolbar"><div class="search-box"><input id="q-venues" type="search" placeholder="🔍 Пошук закладу за назвою, адресою або телефоном…" value="${esc(venueQuery)}"></div></div>
      <h2>🏪 Заклади Рівного (${list.length})</h2>
      <div class="grid">${list.map((v) => {
        const vOrders = orders.filter((o) => o.venueId === v.id && o.status !== 'cancelled');
        const open = v.work === 'open';
        return `<article class="ticket">
          <div class="row"><b class="grow">${esc(v.name)}</b><span class="badge ${open ? 'green' : 'red'}">${open ? 'Відкрито' : 'Пауза / Закрито'}</span></div>
          <div class="mut">📍 ${esc(v.address || 'Рівне')} · 🕒 ${esc(v.hours || '10:00–22:00')} · ⏱ ${esc(v.eta || '20–30')} хв</div>
          <div class="mut">Страв у меню: <b>${Object.values(v.menu || {}).length}</b> · Доставка: <b>${+((v.fee ?? PAY)) || 0} ₴</b> · Замовлень: <b>${vOrders.length}</b></div>
          <div class="call-row">
            ${v.phone ? `<a class="call-btn" href="${esc(tel(v.phone))}">📞 Подзвонити (${esc(v.phone)})</a>` : ''}
            <button type="button" class="${open ? 'danger' : 'pri'}" data-toggle-venue="${esc(v.id)}" data-work="${open ? 'closed' : 'open'}">${open ? 'Поставити на паузу' : 'Відкрити заклад'}</button>
          </div>
        </article>`;
      }).join('') || '<p class="mut">Закладів не знайдено.</p>'}</div>`;
  } else if (tab === 'couriers') {
    const q = courierQuery.trim().toLowerCase();
    const list = Object.values(couriers).filter((c) => c && c.id && (!q || [c.name, c.phone, c.transport].join(' ').toLowerCase().includes(q)))
      .sort((a, b) => Number(!!b.online) - Number(!!a.online));
    main.innerHTML = `
      <div class="toolbar"><div class="search-box"><input id="q-couriers" type="search" placeholder="🔍 Пошук кур’єра за ім’ям або телефоном…" value="${esc(courierQuery)}"></div></div>
      <h2>🛵 Кур’єри (${list.length})</h2>
      <div class="grid">${list.map((c) => {
        const activeOrd = orders.find((o) => o.courierId === c.id && !['delivered', 'cancelled'].includes(o.status));
        const doneAll = orders.filter((o) => o.courierId === c.id && o.status === 'delivered');
        const todayPay = doneAll.filter((o) => new Date(o.deliveredAt).toDateString() === todayStr()).reduce((s, o) => s + (+o.courierPay || PAY), 0);
        return `<article class="ticket">
          <div class="row"><b class="grow">${esc(c.name || 'Кур’єр')}</b><span class="badge ${c.online ? 'green' : 'off'}">${c.online ? '🟢 На лінії' : 'Офлайн'}</span></div>
          <div class="mut">Транспорт: <b>${esc(c.transport || 'Вело')}</b> · Телефон: ${esc(c.phone || '—')}</div>
          <div class="mut">Доставок всього: <b>${doneAll.length}</b> · Заробіток сьогодні: <b>${todayPay} ₴</b></div>
          ${activeOrd ? `<div class="row"><span class="badge amber">Везе №${esc(activeOrd.id || activeOrd.key)}</span><button type="button" data-inspect="${esc(activeOrd.key)}">Відкрити замовлення</button></div>` : ''}
          <div class="call-row">${c.phone ? `<a class="call-btn" href="${esc(tel(c.phone))}">📞 Подзвонити кур’єру</a>` : ''}</div>
        </article>`;
      }).join('') || '<p class="mut">Кур’єрів ще немає в базі.</p>'}</div>`;
  } else if (tab === 'users') {
    const q = userQuery.trim().toLowerCase();
    const list = Object.values(users).filter((u) => u && (u.phone || u.uid || u.email) && (!q || [u.name, u.phone, u.email, u.uid].join(' ').toLowerCase().includes(q)))
      .sort((a, b) => (b.lastLoginAt || b.createdAt || 0) - (a.lastLoginAt || a.createdAt || 0));
    main.innerHTML = `
      <div class="toolbar"><div class="search-box"><input id="q-users" type="search" placeholder="🔍 Пошук клієнта за номером +380, поштою або ім’ям…" value="${esc(userQuery)}"></div></div>
      <h2>👤 Зареєстровані клієнти (${list.length})</h2>
      <div class="grid">${list.map((u) => {
        const cleanPhone = String(u.phone || '').replace(/\D/g, '');
        const tail9 = cleanPhone.slice(-9);
        const uOrders = orders.filter((o) =>
          (u.uid && o.customer?.uid === u.uid) ||
          (tail9.length === 9 && String(o.customer?.phone || '').replace(/\D/g, '').slice(-9) === tail9)
        );
        const spent = uOrders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + (+o.total || 0), 0);
        return `<article class="ticket">
          <div class="row"><b class="grow">${esc(u.name || 'Клієнт')}</b><span class="badge green">✨ ${+u.bonusBalance || 0} балів</span></div>
          <div class="mut">${cleanPhone ? '📱 +' + esc(cleanPhone) : '📱 Телефон ще не вказано (до 1-го замовлення)'}${u.email ? ' · ' + esc(u.email) : ''}</div>
          <div class="mut">Замовлень: <b>${uOrders.length}</b> (на ${spent} ₴) · Гра сьогодні: <b>${+u.ptsToday || 0}/20 балів</b>${Array.isArray(u.rewards) && u.rewards.length ? ' · Акцій: <b>' + u.rewards.length + '</b>' : ''}</div>
          <div class="mut">Реєстрація: ${esc(stamp(u.createdAt))} · Останній вхід: ${esc(stamp(u.lastLoginAt))}</div>
          <div class="call-row">
            ${cleanPhone ? `<a class="call-btn" href="${esc(tel('+' + cleanPhone))}">📞 Подзвонити клієнту</a>` : ''}
            ${uOrders.length && tail9.length === 9 ? `<button type="button" class="alt" data-find-phone="${esc(tail9)}">📦 Замовлення клієнта</button>` : ''}
          </div>
        </article>`;
      }).join('') || '<p class="mut">Зареєстрованих клієнтів у /users ще немає.</p>'}</div>`;
  }

  if (focusId) {
    const inp = document.getElementById(focusId);
    if (inp) {
      inp.focus();
      if (selPos) { try { inp.setSelectionRange(selPos[0], selPos[1]); } catch {} }
    }
  }
}

/* ---------- Підтримка (/support_tickets — лише коли звернувся клієнт або кур’єр) ---------- */
const unreadTicket = (t) => (t.lastUserAt || 0) > (t.adminReadAt || 0);
const messagesOf = (t) => Object.values(t?.messages || {}).filter(Boolean).sort((a, b) => a.timestamp - b.timestamp);
const currentTicket = () => tickets.find((t) => t.key === selectedTicket);
const isCourierTicket = (t) => t.role === 'courier' || t.type === 'courier' || String(t.key || '').startsWith('courier_');
const ticketBadge = (t) => {
  if (isCourierTicket(t)) return `<span class="badge blue">🛵 Кур’єр</span>`;
  if (t.type === 'order') return `<span class="badge ${t.status === 'closed' ? 'off' : unreadTicket(t) ? 'amber' : 'green'}">👤 Замовлення №${clean(String(t.orderNo || t.orderId))}</span>`;
  return '<span class="badge off">👤 Клієнт · загальне</span>';
};

function initSupportDom() {
  const sup = $('#support');
  if (!sup) return;
  sup.innerHTML = `<div class="stack">
    <div class="sup-note">💬 Модератор відповідає лише у зверненнях, які відкрили клієнти або кур’єри через службу підтримки.</div>
    <div class="chips" id="sup-chips">
      <button type="button" class="chip on" data-sfilter="open">Усі відкриті</button>
      <button type="button" class="chip" data-sfilter="client">👤 Клієнти</button>
      <button type="button" class="chip" data-sfilter="courier">🛵 Кур’єри</button>
      <button type="button" class="chip" data-sfilter="closed">✓ Закриті</button>
    </div>
    <div class="desk">
      <div class="desk-list"><div id="t-list" class="stack"></div></div>
      <div class="desk-view">
        <p class="mut" id="t-empty">Оберіть звернення зі списку зліва.</p>
        <div id="t-panel" class="stack" hidden>
          <div class="row"><button type="button" id="t-back">← Звернення</button><div class="grow" id="t-head"></div><button type="button" class="danger" id="t-close">Закрити звернення</button></div>
          <div id="t-order"></div>
          <div id="t-thread" class="thread" aria-live="polite"></div>
          <form id="t-form" class="row"><input name="text" class="grow" maxlength="1000" placeholder="Відповідь у зверненні…" autocomplete="off" required><button class="pri">Надіслати</button></form>
        </div>
      </div>
    </div>
  </div>`;
  sup.addEventListener('click', supportClick);
  $('#t-form').onsubmit = replyTicket;
  $('#t-form').elements.text.oninput = (e) => (drafts[selectedTicket] = e.target.value);
}

function drawTickets() {
  if (!$('#t-list')) return;
  const list = tickets.filter((t) => {
    if (supFilter === 'closed') return t.status === 'closed';
    if (t.status === 'closed') return false;
    if (supFilter === 'courier') return isCourierTicket(t);
    if (supFilter === 'client') return !isCourierTicket(t);
    return true;
  });
  $('#t-list').innerHTML = list.map((t) => {
    const last = t.lastSender === 'admin' ? 'Ви: ' : '';
    return `<button type="button" class="titem ${t.key === selectedTicket ? 'on' : ''}" data-ticket="${t.key}">
      <span class="row">${ticketBadge(t)}<span class="grow mut right">${stamp(t.updatedAt)}</span>${unreadTicket(t) ? '<i class="dot"></i>' : ''}</span>
      <b>${clean(t.userName || 'Без імені')}</b>
      <span class="mut">+${clean(String(t.userPhone || '').replace(/^\+/, ''))}</span>
      <span class="preview">${last}${clean(String(t.lastMessage || ''))}</span>
    </button>`;
  }).join('') || '<p class="mut">Звернень у цій категорії немає.</p>';
  document.querySelectorAll('#sup-chips [data-sfilter]').forEach((b) => b.classList.toggle('on', b.dataset.sfilter === supFilter));
}

function drawThread() {
  const t = currentTicket();
  if (!$('#t-panel')) return;
  $('#t-panel').hidden = !t;
  $('#t-empty').hidden = !!t;
  $('.desk')?.classList.toggle('viewing', !!t);
  if (!t) return;
  const phoneClean = String(t.userPhone || '').replace(/^\+/, '');
  $('#t-head').innerHTML = `${ticketBadge(t)} <b>${clean(t.userName || 'Без імені')}</b> <a class="call-btn" style="padding:4px 8px;margin-left:6px" href="${tel('+' + phoneClean)}">📞 +${clean(phoneClean)}</a>`;
  $('#t-close').hidden = t.status === 'closed';
  const box = $('#t-thread'), messages = messagesOf(t), sig = t.key + JSON.stringify(messages);
  if (box.dataset.sig === sig) return;
  const atEnd = !box.dataset.sig?.startsWith(t.key) || box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  box.dataset.sig = sig;
  box.replaceChildren(...messages.map((m) => {
    const p = document.createElement('p'), who = document.createElement('b'), when = document.createElement('small');
    p.className = m.sender === 'admin' ? 'mine' : '';
    who.textContent = m.sender === 'admin' ? ADMIN_NAME : (isCourierTicket(t) ? '🛵 ' : '👤 ') + (t.userName || 'Користувач');
    when.textContent = stamp(m.timestamp);
    p.append(who, String(m.text), when);
    return p;
  }));
  if (atEnd) box.scrollTop = box.scrollHeight;
}

function markTicketRead() {
  const t = currentTicket();
  if (!t || tab !== 'support' || document.hidden || !unreadTicket(t)) return;
  t.adminReadAt = t.lastUserAt;
  drawTickets(); updateNavBadges();
  req('/support_tickets/' + t.key, 'PATCH', { adminReadAt: t.lastUserAt }).catch(() => {});
}

function selectTicket(key) {
  selectedTicket = key;
  ticketOrder = undefined;
  if ($('#t-order')) { $('#t-order').innerHTML = ''; $('#t-order').dataset.sig = ''; }
  if ($('#t-thread')) $('#t-thread').dataset.sig = '';
  if ($('#t-form')) $('#t-form').elements.text.value = drafts[key] || '';
  drawTickets(); drawThread(); markTicketRead();
  if (currentTicket()) loadTicketOrder();
}

async function loadTicketOrder() {
  const t = currentTicket(), n = ++orderSeq;
  if (!t || tab !== 'support' || !/^[\w-]+$/.test(t.orderId || '')) return;
  try {
    const o = await req('/orders/' + t.orderId);
    if (n !== orderSeq || selectedTicket !== t.key) return;
    ticketOrder = o ? { ...clean(o), key: t.orderId } : null;
    drawTicketOrder();
  } catch {}
}

function drawTicketOrder() {
  const o = ticketOrder, box = $('#t-order');
  if (!box) return;
  if (!o) { box.innerHTML = ''; return; }
  const done = ['delivered', 'cancelled'].includes(o.status), rank = RANK[o.status] ?? 0;
  const v = venues[o.venueId] || {};
  const btn = (status, label, cls = '') => `<button type="button" class="${cls}" data-torder="${o.key}" data-to="${status}" data-from="${o.status}">${label}</button>`;
  const acts = done ? '' : [
    WAIT.includes(o.status) ? btn('paid_new', 'Оплату отримано ✓', 'pri') : '',
    ...['cooking', 'ready_for_pickup', 'delivered'].filter((s) => RANK[s] > rank).map((s) => btn(s, NAMES[s])),
    btn('cancelled', 'Скасувати', 'danger')
  ].join('');
  box.innerHTML = `<article class="ticket">
    <div class="row"><span class="num grow">№${o.id || o.key}</span>${statusBadge(o)}</div>
    <div class="mut">🏪 ${v.name || 'Заклад'} · ${itemsText(o)} · <b>${+o.total || 0} ₴</b></div>
    <div class="call-row">
      ${v.phone ? `<a class="call-btn alt" href="${tel(v.phone)}">📞 Заклад</a>` : ''}
      ${o.courierPhone ? `<a class="call-btn alt" href="${tel(o.courierPhone)}">📞 Кур’єр</a>` : ''}
      <button type="button" data-inspect="${o.key}">🔍 Повні деталі</button>
    </div>
    ${acts ? `<div class="row">${acts}</div>` : ''}
  </article>`;
}

async function supportClick(e) {
  const sf = e.target.closest('[data-sfilter]');
  if (sf) { supFilter = sf.dataset.sfilter; drawTickets(); return; }
  const t = e.target.closest('[data-ticket]');
  if (t) return selectTicket(t.dataset.ticket);
  if (e.target.closest('#t-back')) return selectTicket(null);
  if (e.target.closest('#t-close')) {
    const key = selectedTicket;
    if (!key || !confirm('Закрити звернення?')) return;
    return run(async () => {
      await req('/support_tickets/' + key, 'PATCH', { status: 'closed', closedAt: NOW, adminReadAt: currentTicket()?.lastUserAt || 0 });
      selectTicket(null);
      await refreshAll();
    });
  }
  const b = e.target.closest('[data-torder]');
  if (b) {
    const { torder, to, from } = b.dataset;
    if ((to === 'cancelled' && !confirm('Скасувати замовлення?')) || (to === 'delivered' && !confirm('Позначити доставленим?'))) return;
    b.disabled = true;
    await setStatus(torder, to, [from]);
    loadTicketOrder();
  }
}

async function replyTicket(e) {
  e.preventDefault();
  const form = e.target, input = form.elements.text, sendBtn = form.querySelector('button');
  const key = selectedTicket, text = input.value.trim();
  if (!key || !text || sendBtn.disabled) return;
  const old = failedReplies[key];
  const mid = old?.text === text ? old.mid : 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  sendBtn.disabled = true;
  input.value = ''; drafts[key] = '';
  try {
    await req('/support_tickets/' + key, 'PATCH', {
      ['messages/' + mid]: { sender: 'admin', name: ADMIN_NAME, text, timestamp: NOW },
      status: 'open',
      lastMessage: text.slice(0, 200),
      lastSender: 'admin',
      updatedAt: NOW,
      adminReadAt: currentTicket()?.lastUserAt || 0
    });
    delete failedReplies[key];
    await refreshAll();
  } catch {
    failedReplies[key] = { text, mid };
    drafts[key] = text;
    if (selectedTicket === key) input.value = text;
    toast('Відповідь не надіслано. Перевірте інтернет.');
  }
  sendBtn.disabled = false;
}

/* ---------- Живе завантаження бази Firebase ---------- */
let refreshing = false;
async function refreshAll() {
  if (refreshing) return;
  refreshing = true;
  try {
    const [oRaw, vRaw, cRaw, uRaw, tRaw] = await Promise.all([
      req('/orders').catch(() => null),
      req('/venues').catch(() => null),
      req('/couriers').catch(() => null),
      req('/users').catch(() => null),
      req('/support_tickets').catch(() => null)
    ]);
    if (vRaw) venues = clean(vRaw);
    if (cRaw) couriers = clean(cRaw);
    if (uRaw) users = clean(uRaw);
    if (oRaw !== null) {
      orders = Object.entries(oRaw || {})
        .filter(([k, o]) => /^[\w-]+$/.test(k) && o)
        .map(([k, o]) => ({ ...clean(o), key: k }))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      const ids = orders.filter((o) => WAIT.includes(o.status)).map((o) => o.key);
      if (seenPending && ids.some((k) => !seenPending.has(k))) chime();
      seenPending = new Set(ids);
    }
    if (tRaw !== null) {
      tickets = Object.entries(tRaw || {})
        .filter(([k, t]) => /^(order|general|courier)_[\w-]+$/.test(k) && t)
        .map(([k, t]) => ({ ...t, key: k }))
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      if (heardTickets && tickets.some((t) => (t.lastUserAt || 0) > (heardTickets[t.key] || 0))) chime();
      heardTickets = Object.fromEntries(tickets.map((t) => [t.key, t.lastUserAt || 0]));
    }
    renderMain();
    drawTickets();
    drawThread();
    markTicketRead();
  } finally {
    refreshing = false;
  }
}

function switchTab(next) {
  tab = next;
  $('#view-main').hidden = next === 'support';
  $('#support').hidden = next !== 'support';
  document.querySelectorAll('#tabs [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === next));
  if (next === 'support') { drawTickets(); drawThread(); markTicketRead(); loadTicketOrder(); }
  else renderMain();
}

/* ---------- Глобальні події ---------- */
document.addEventListener('click', async (e) => {
  const tabBtn = e.target.closest('#tabs [data-tab]');
  if (tabBtn) return switchTab(tabBtn.dataset.tab);

  const setBtn = e.target.closest('[data-set]');
  if (setBtn) {
    const status = setBtn.dataset.set;
    if (status === 'cancelled' && !confirm('Скасувати це замовлення?')) return;
    setBtn.disabled = true;
    await setStatus(setBtn.dataset.key, status, setBtn.dataset.any ? null : WAIT);
    if ($('#order-modal')?.open) openOrderModal(setBtn.dataset.key);
    return;
  }

  const ins = e.target.closest('[data-inspect]');
  if (ins) return openOrderModal(ins.dataset.inspect);

  if (e.target.closest('[data-close-modal]')) return $('#order-modal')?.close();

  const of = e.target.closest('[data-ofilter]');
  if (of) { orderFilter = of.dataset.ofilter; renderMain(); return; }

  const clr = e.target.closest('[data-clear]');
  if (clr) { orderQuery = ''; renderMain(); return; }

  const fp = e.target.closest('[data-find-phone]');
  if (fp) { orderQuery = fp.dataset.findPhone; orderFilter = 'all'; switchTab('orders'); return; }

  const tv = e.target.closest('[data-toggle-venue]');
  if (tv) {
    const vid = tv.dataset.toggleVenue;
    if (!safeKey(vid)) return toast('Невірний ID закладу');
    tv.disabled = true;
    await run(async () => {
      await req('/venues/' + vid, 'PATCH', { work: tv.dataset.work === 'open' ? 'open' : 'closed' });
      toast('Статус закладу оновлено ✓');
    });
    await refreshAll();
  }
});

document.addEventListener('change', async (e) => {
  const mk = e.target.dataset.manualKey;
  if (mk) {
    await setStatus(mk, e.target.value);
    if ($('#order-modal')?.open) openOrderModal(mk);
  }
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'q-orders') { orderQuery = e.target.value; renderMain(); }
  if (e.target.id === 'q-venues') { venueQuery = e.target.value; renderMain(); }
  if (e.target.id === 'q-couriers') { courierQuery = e.target.value; renderMain(); }
  if (e.target.id === 'q-users') { userQuery = e.target.value; renderMain(); }
});

/* ---------- PIN-замок ---------- */
const PIN = '2026';
function lock() {
  $('#view-main').innerHTML = `<div style="display:grid;place-items:center;min-height:70dvh"><form class="card stack" id="pin">
    <h2>Вхід у панель модератора</h2>
    <p class="mut">Введіть 4-значний PIN для доступу до замовлень і підтримки</p>
    <input name="pin" type="password" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" autocomplete="off" aria-label="PIN" required autofocus>
    <button class="pri big">Увійти</button></form></div>`;
  $('#pin').onsubmit = (e) => {
    e.preventDefault();
    if (e.target.elements.pin.value !== PIN) { e.target.reset(); return toast('Невірний PIN'); }
    localStorage.setItem('cga_unlocked', '1');
    unlock();
  };
}

async function openSettingsModal() {
  const dlg = $('#order-modal');
  let cfg = {};
  try { cfg = (await req('/config')) || {}; } catch {}
  const auth = cfg.auth || {};
  const promos = Object.assign({ 'ПЕРШИЙ': 20 }, cfg.promos || {});
  const pay = cfg.pay || { name: 'Заброцький Дмитро Олександрович', iban: 'UA723220010000026206339425832', tax: '4006409639' };

  dlg.innerHTML = `<div class="stack">
    <div class="row"><h2 class="grow">⚙️ Налаштування запуску</h2><button type="button" data-close-modal>✕</button></div>

    <form class="ticket stack" id="cfg-sms" style="box-shadow:none">
      <b>🔐 Вхід клієнтів (чисто через Google)</b>
      <span class="mut">Клієнти входять виключно через Google Sign-In (без SMS і Telegram при вході). Номер телефону (+380) запитується обов’язково під час оформлення замовлення у блоці адреси.</span>
      <label>Firebase Web apiKey (за потреби змінити)<input name="apiKey" value="${esc(auth.apiKey || '')}" placeholder="AIzaSy..."></label>
      <label>Firebase authDomain<input name="authDomain" value="${esc(auth.authDomain || 'spring-discipline-2tpdm.firebaseapp.com')}"></label>
      <label>Firebase appId<input name="appId" value="${esc(auth.appId || '')}" placeholder="1:...:web:..."></label>
      <label>Telegram-бот (опційно, вимкнено при google_only)<input name="telegramBotUsername" value="${esc(auth.telegramBotUsername || '')}" placeholder="вимкнено"></label>
      <label>TurboSMS / SMSClub Webhook URL (опційно)<input name="smsWebhookUrl" value="${esc(auth.smsWebhookUrl || '')}" placeholder="https://chillgo-sms....workers.dev"></label>
      <label class="row" style="gap:8px;cursor:pointer"><input type="checkbox" name="phoneAuthEnabled" ${auth.phoneAuthEnabled ? 'checked' : ''} style="width:auto"><span>Firebase Phone SMS (не використовується у google_only)</span></label>
      <button class="pri">Зберегти налаштування входу</button>
    </form>

    <div class="ticket stack" style="box-shadow:none">
      <b>🎟️ Активні промокоди</b>
      <div class="stack" style="gap:6px">${Object.entries(promos).map(([code, pct]) =>
        `<div class="row"><span class="badge green">${esc(code)} · −${+pct}%</span><span class="grow"></span><button type="button" class="danger" style="padding:5px 10px;font-size:12px" data-del-promo="${esc(code)}">Видалити</button></div>`
      ).join('')}</div>
      <form class="row" id="cfg-promo">
        <input name="code" class="grow" placeholder="Новий код (напр. RIVNE15)" maxlength="24" style="text-transform:uppercase;width:auto" required>
        <input name="pct" type="number" min="1" max="90" value="15" style="width:82px" required>
        <button class="pri">+ Додати</button>
      </form>
    </div>

    <form class="ticket stack" id="cfg-pay" style="box-shadow:none">
      <b>🏦 Реквізити оплати (QR НБУ)</b>
      <label>Отримувач (ПІБ / ФОП)<input name="name" value="${esc(pay.name || '')}" required></label>
      <label>IBAN<input name="iban" value="${esc(pay.iban || '')}" required></label>
      <label>ІПН / ЄДРПОУ<input name="tax" value="${esc(pay.tax || '')}" required></label>
      <button class="pri">Зберегти реквізити</button>
    </form>
  </div>`;

  $('#cfg-sms').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target.elements;
    const webhook = f.smsWebhookUrl.value.trim();
    if (webhook && !/^https:\/\//.test(webhook)) return toast('Webhook URL має починатися з https://');
    await run(async () => {
      await req('/config/auth', 'PUT', {
        telegramBotUsername: f.telegramBotUsername.value.trim().replace(/^@+/, '').replace(/[^A-Za-z0-9_]/g, ''),
        smsWebhookUrl: webhook,
        apiKey: f.apiKey.value.trim(),
        authDomain: f.authDomain.value.trim(),
        appId: f.appId.value.trim(),
        phoneAuthEnabled: !!f.phoneAuthEnabled.checked
      });
      toast('Налаштування входу збережено ✓');
    });
  };
  $('#cfg-promo').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target.elements;
    const code = f.code.value.trim().toUpperCase().replace(/[^A-ZА-ЯІЇЄҐ0-9_-]/g, '');
    const pct = Math.max(1, Math.min(90, Math.round(+f.pct.value || 10)));
    if (!code) return toast('Невірний формат промокоду');
    await run(async () => {
      await req('/config/promos/' + encodeURIComponent(code), 'PUT', pct);
      toast('Промокод ' + code + ' (−' + pct + '%) додано ✓');
      openSettingsModal();
    });
  };
  dlg.querySelectorAll('[data-del-promo]').forEach((b) => {
    b.onclick = async () => {
      await run(async () => {
        await req('/config/promos/' + encodeURIComponent(b.dataset.delPromo), 'DELETE');
        toast('Промокод видалено');
        openSettingsModal();
      });
    };
  });
  $('#cfg-pay').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target.elements;
    await run(async () => {
      await req('/config/pay', 'PUT', { name: f.name.value.trim(), iban: f.iban.value.trim(), tax: f.tax.value.trim() });
      toast('Реквізити QR оновлено ✓');
    });
  };

  if (!dlg.open) dlg.showModal();
}

function unlock() {
  $('#tabs').hidden = false;
  $('#hdr-actions').innerHTML = '<button type="button" class="ghost" id="btn-cfg">⚙️ Налаштування</button><button type="button" class="ghost" id="btn-sync">↻</button><button type="button" class="ghost" id="btn-lock">🔒</button>';
  $('#btn-cfg').onclick = openSettingsModal;
  $('#btn-sync').onclick = () => { refreshAll(); toast('Оновлено'); };
  $('#btn-lock').onclick = () => { localStorage.removeItem('cga_unlocked'); location.reload(); };
  initSupportDom();
  switchTab('payments');
  refreshAll();
  setInterval(() => { if (!document.hidden) refreshAll(); }, 3500);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshAll(); });
}

function initAdmin() {
  if (localStorage.getItem('cga_unlocked') === '1') unlock();
  else lock();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAdmin);
else initAdmin();
