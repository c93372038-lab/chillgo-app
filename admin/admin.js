const DB = 'https://' + 'chill-go-4efcf-default-rtdb' + '.firebaseio.com';
const PAY = 45;
const $ = (s) => document.querySelector(s);
const NAMES = { awaiting_payment: 'Чекає оплати', new: 'Чекає оплати', paid_new: 'Оплачено', cooking: 'Готується', ready_for_pickup: 'Готове', delivered: 'Доставлено', cancelled: 'Скасовано' };
const STAGES = { arrived_at_venue: 'Кур’єр у закладі', picked_up: 'Кур’єр забрав', arrived_at_client: 'Кур’єр у клієнта', delivered: 'Доставив' };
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

function clean(v) {
  if (typeof v === 'string') return v.replace(/[<>]/g, '').replace(/"/g, '”').replace(/'/g, '’');
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)]));
  return v;
}

function toast(text) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = text;
  setTimeout(() => { if ($('#toast')) $('#toast').textContent = ''; }, 4000);
}

async function run(fn) {
  try {
    await fn();
  } catch (e) {
    toast('Помилка зв’язку: ' + e.message);
  }
}

const tel = (p) => 'tel:' + String(p || '').replace(/[^+\d]/g, '');
const items = (o) => Object.values(o.items || {}).map((i) => `${i.qty} × ${i.name}`).join(', ');
async function loadVenues() { return clean((await req('/venues')) || {}); }

function watchOrders(cb) {
  let busy = false;
  async function load() {
    if (busy) return;
    busy = true;
    await run(async () => {
      const raw = (await req('/orders')) || {};
      await cb(
        Object.entries(raw)
          .filter(([k, o]) => /^[\w-]+$/.test(k) && o)
          .map(([k, o]) => ({ ...clean(o), key: k }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      );
    });
    busy = false;
  }
  setInterval(() => { if (!document.hidden) load(); }, 3000);
  load();
  return load;
}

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
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.25;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    o.connect(g);
    g.connect(audio.destination);
    o.start(t);
    o.stop(t + 0.4);
  });
}

/* ---------- Адмін-панель ---------- */
let orders = [], venues = {}, seen = null;
const WAIT = ['awaiting_payment', 'new'];

function patchFor(o, status) {
  const now = Date.now(), n = { ...o, status };
  const drop = (...keys) => keys.forEach((k) => delete n[k]);
  if (status === 'cancelled') return n;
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

function card(o, pending) {
  const c = o.customer || {}, v = venues[o.venueId] || {};
  const isTransfer = o.payment === 'transfer';
  const pay = isTransfer ? 'Переказ (QR)' + (o.claimed ? ' · клієнт натиснув «Оплатив» ✓' : ' · очікуємо переказ') : 'Готівка (потрібне підтвердження)';
  const statusLabel = pending ? (isTransfer ? (o.claimed ? 'Перевірити оплату' : 'Чекає оплати') : 'Підтвердити готівку') : (NAMES[o.status] || o.status);
  const approveText = isTransfer ? 'Оплату отримано ✓' : 'Підтвердити замовлення (готівка) ✓';
  return `<article class="ticket ${pending ? 'new' : ''}">
    <div class="row"><span class="num grow">№${o.id || o.key}</span><b>${statusLabel}</b></div>
    ${o.courierStage ? `<div class="mut">${STAGES[o.courierStage] || ''}</div>` : ''}
    <div><b>${v.name || 'Невідомий заклад'}</b>${v.phone ? ` · <a href="${tel(v.phone)}">📞 Заклад</a>` : ''}<div class="mut">${items(o)}</div></div>
    <div><b>${c.name || ''}</b> <a href="${tel(c.phone)}">${c.phone || ''}</a><br>${c.address || ''}</div>
    <div><span class="num">${+o.total || 0} ₴</span> <span class="mut">${pay}${o.courierName ? ', кур’єр ' + o.courierName : ''}${o.courierPhone ? ` (<a href="${tel(o.courierPhone)}">📞</a>)` : ''}</span></div>
    ${pending ? `<button class="pri big" data-set="paid_new" data-key="${o.key}">${approveText}</button><button class="danger" data-set="cancelled" data-key="${o.key}">Скасувати</button>`
      : `<label>Змінити статус вручну<select data-key="${o.key}">${Object.entries(NAMES).filter(([k]) => k !== 'new').map(([k, t]) => `<option value="${k}" ${k === o.status ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`}</article>`;
}

function render() {
  const main = $('main');
  if (!main) return;
  const pending = orders.filter((o) => WAIT.includes(o.status));
  const active = orders.filter((o) => !WAIT.includes(o.status) && !['delivered', 'cancelled'].includes(o.status));
  const closed = orders.filter((o) => ['delivered', 'cancelled'].includes(o.status));
  const paid = orders.filter((o) => o.paidAt && o.status !== 'cancelled');
  const sum = (a, f) => a.reduce((s, o) => s + (+f(o) || 0), 0);
  const stat = (t, v) => `<div class="ticket"><span class="mut">${t}</span><span class="num">${v}</span></div>`;
  const grid = (a, p, empty) => `<div class="grid">${a.map((o) => card(o, p)).join('') || `<p class="mut">${empty}</p>`}</div>`;
  document.title = (pending.length ? `(${pending.length}) ` : '') + 'ChillGo Admin';
  main.innerHTML = `<h2>Перевірка оплати (${pending.length})</h2>${grid(pending, true, 'Усі оплати перевірені.')}
    <h2>Огляд платформи</h2><div class="grid">${stat('Оборот оплачених замовлень', sum(paid, (o) => o.total) + ' ₴')}${stat('З них доставлено', sum(paid.filter((o) => o.status === 'delivered'), (o) => o.total) + ' ₴')}${stat('Виплати кур’єрам', sum(paid.filter((o) => o.status === 'delivered'), (o) => o.courierPay) + ' ₴')}</div>
    <h2>Активні (${active.length})</h2>${grid(active, false, 'Активних замовлень немає.')}
    <details ${main.querySelector('details')?.open ? 'open' : ''}><summary>Завершені, останні 30</summary>${grid(closed.slice(0, 30), false, 'Ще немає.')}</details>`;
}

async function setStatus(key, status, from) {
  await run(async () => {
    const ok = await tx('/orders/' + key, (o) => (from && !from.includes(o.status) ? null : patchFor(o, status)));
    if (!ok) toast('Замовлення вже змінилося. Перевірте статус.');
  });
  if (reload) reload();
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-set]');
  if (!b) return;
  if (b.dataset.set === 'cancelled' && !confirm('Скасувати замовлення?')) return;
  b.disabled = true;
  setStatus(b.dataset.key, b.dataset.set, WAIT);
});

document.addEventListener('change', (e) => {
  const k = e.target.dataset.key;
  if (k) setStatus(k, e.target.value);
});

let reload;
const start = () => (reload = watchOrders(async (list) => {
  if (list.some((o) => !venues[o.venueId])) venues = await loadVenues();
  const ids = list.filter((o) => WAIT.includes(o.status)).map((o) => o.key);
  if (seen && ids.some((k) => !seen.has(k))) chime();
  seen = new Set(ids);
  const changed = JSON.stringify(list) !== JSON.stringify(orders);
  orders = list;
  if (changed || !$('main')?.innerHTML) render();
  if (changed) loadTicketOrder();
}));

/* ---------- Підтримка: /support_tickets ---------- */
const NOW = { '.sv': 'timestamp' };
const ADMIN = 'Адміністратор ChillGo';
const RANK = { awaiting_payment: 0, new: 0, paid_new: 1, cooking: 2, ready_for_pickup: 3, delivered: 4 };
let tickets = [], selected = null, tab = 'orders', heard = null, ticketOrder, orderSeq = 0;
const drafts = {}, failedReplies = {};
const unread = (t) => (t.lastUserAt || 0) > (t.adminReadAt || 0);
const messagesOf = (t) => Object.values(t?.messages || {}).filter(Boolean).sort((a, b) => a.timestamp - b.timestamp);
const stamp = (ms) => (ms ? new Date(ms).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
const current = () => tickets.find((t) => t.key === selected);
const badge = (t) => (t.type === 'order'
  ? `<span class="badge ${t.status === 'closed' ? 'off' : unread(t) ? 'amber' : 'green'}">Замовлення №${clean(String(t.orderNo || t.orderId))}</span>`
  : '<span class="badge off">Загальне питання</span>');

function startSupport() {
  if ($('#tabs')) $('#tabs').hidden = false;
  const sup = $('#support');
  if (!sup) return;
  sup.innerHTML = `<div class="desk">
    <div class="desk-list"><div id="t-open" class="stack"></div><details id="t-closed-box"><summary id="t-closed-sum">Закриті</summary><div id="t-closed" class="stack"></div></details></div>
    <div class="desk-view">
      <p class="mut" id="t-empty">Оберіть звернення зі списку.</p>
      <div id="t-panel" class="stack" hidden>
        <div class="row"><button type="button" id="t-back">← Звернення</button><div class="grow" id="t-head"></div><button type="button" class="danger" id="t-close">Закрити звернення</button></div>
        <div id="t-order"></div>
        <div id="t-thread" class="thread" aria-live="polite"></div>
        <form id="t-form" class="row"><input name="text" class="grow" maxlength="1000" placeholder="Відповідь клієнту" autocomplete="off" aria-label="Відповідь клієнту" required><button class="pri">Надіслати</button></form>
      </div>
    </div></div>`;
  if ($('#tabs')) $('#tabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) switchTab(b.dataset.tab); };
  sup.addEventListener('click', supportClick);
  $('#t-form').onsubmit = reply;
  $('#t-form').elements.text.oninput = (e) => (drafts[selected] = e.target.value);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) markRead(); });

  let busy = false;
  async function load() {
    if (busy) return;
    busy = true;
    await run(async () => {
      const raw = (await req('/support_tickets')) || {};
      tickets = Object.entries(raw)
        .filter(([k, t]) => /^(order|general)_[\w-]+$/.test(k) && t)
        .map(([k, t]) => ({ ...t, key: k }))
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      if (heard && tickets.some((t) => (t.lastUserAt || 0) > (heard[t.key] || 0))) chime();
      heard = Object.fromEntries(tickets.map((t) => [t.key, t.lastUserAt || 0]));
      drawTickets();
      drawThread();
      markRead();
    });
    busy = false;
  }
  setInterval(() => { if (!document.hidden) load(); }, 3000);
  load();
  setInterval(() => { if (!document.hidden) loadTicketOrder(); }, 5000);
}

function switchTab(name) {
  tab = name;
  if ($('main')) $('main').hidden = name !== 'orders';
  if ($('#support')) $('#support').hidden = name !== 'support';
  document.querySelectorAll('#tabs [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
  if (name === 'support') { markRead(); loadTicketOrder(); scrollThread(); }
}

function item(t) {
  const last = t.lastSender === 'admin' ? 'Ви: ' : '';
  return `<button type="button" class="titem ${t.key === selected ? 'on' : ''}" data-ticket="${t.key}">
    <span class="row">${badge(t)}<span class="grow mut right">${stamp(t.updatedAt)}</span>${unread(t) ? '<i class="dot" aria-label="Непрочитане"></i>' : ''}</span>
    <b>${clean(t.userName || 'Без імені')}</b><span class="mut">+${clean(String(t.userPhone || ''))}</span>
    <span class="preview">${last}${clean(String(t.lastMessage || ''))}</span></button>`;
}

function drawTickets() {
  if (!$('#t-open')) return;
  const open = tickets.filter((t) => t.status !== 'closed'), closed = tickets.filter((t) => t.status === 'closed');
  $('#t-open').innerHTML = open.map(item).join('') || '<p class="mut">Відкритих звернень немає.</p>';
  $('#t-closed').innerHTML = closed.slice(0, 30).map(item).join('');
  $('#t-closed-sum').textContent = `Закриті (${closed.length})`;
  const n = tickets.filter(unread).length;
  if ($('#sup-count')) $('#sup-count').textContent = n ? ` (${n})` : '';
}

function drawThread() {
  const t = current();
  if (!$('#t-panel')) return;
  $('#t-panel').hidden = !t;
  $('#t-empty').hidden = !!t;
  $('.desk')?.classList.toggle('viewing', !!t);
  if (!t) return;
  $('#t-head').innerHTML = `${badge(t)}<div><b>${clean(t.userName || 'Без імені')}</b> <a href="${tel('+' + t.userPhone)}">+${clean(String(t.userPhone || ''))}</a></div>`;
  $('#t-close').hidden = t.status === 'closed';
  const box = $('#t-thread'), messages = messagesOf(t), sig = t.key + JSON.stringify(messages);
  if (box.dataset.sig === sig) return;
  const atEnd = !box.dataset.sig?.startsWith(t.key) || box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  box.dataset.sig = sig;
  box.replaceChildren(...messages.map((m) => {
    const p = document.createElement('p'), who = document.createElement('b'), when = document.createElement('small');
    p.className = m.sender === 'admin' ? 'mine' : '';
    who.textContent = m.sender === 'admin' ? ADMIN : t.userName || 'Клієнт';
    when.textContent = stamp(m.timestamp);
    p.append(who, String(m.text), when);
    return p;
  }));
  if (atEnd) scrollThread();
}

const scrollThread = () => { const b = $('#t-thread'); if (b) b.scrollTop = b.scrollHeight; };

function markRead() {
  const t = current();
  if (!t || tab !== 'support' || document.hidden || !unread(t)) return;
  t.adminReadAt = t.lastUserAt;
  drawTickets();
  req('/support_tickets/' + t.key, 'PATCH', { adminReadAt: t.lastUserAt }).catch(() => {});
}

function select(key) {
  selected = key;
  const t = current();
  ticketOrder = undefined;
  if ($('#t-order')) { $('#t-order').innerHTML = ''; $('#t-order').dataset.sig = ''; }
  if ($('#t-thread')) $('#t-thread').dataset.sig = '';
  if ($('#t-form')) $('#t-form').elements.text.value = drafts[key] || '';
  drawTickets();
  drawThread();
  markRead();
  if (t) loadTicketOrder();
}

async function loadTicketOrder() {
  const t = current(), n = ++orderSeq;
  if (!t || tab !== 'support' || t.type !== 'order' || !/^[\w-]+$/.test(t.orderId || '')) return;
  try {
    const o = await req('/orders/' + t.orderId);
    if (o && !venues[o.venueId]) venues = await loadVenues();
    if (n !== orderSeq || selected !== t.key) return;
    ticketOrder = o ? { ...clean(o), key: t.orderId } : null;
    drawOrder();
  } catch (e) {}
}

function drawOrder() {
  const o = ticketOrder, box = $('#t-order');
  if (!box) return;
  const sig = JSON.stringify([o, venues[o?.venueId]?.name]);
  if (box.dataset.sig === sig) return;
  box.dataset.sig = sig;
  if (!o) { box.innerHTML = '<article class="ticket"><span class="mut">Замовлення не знайдено в /orders.</span></article>'; return; }
  const done = ['delivered', 'cancelled'].includes(o.status), rank = RANK[o.status] ?? 0;
  const method = o.payment === 'transfer' ? 'переказ' : 'готівка';
  const paid = o.paidAt ? `Оплачено (${method})` : `Не оплачено (${method})${o.claimed ? ', клієнт повідомив про оплату' : ''}`;
  const btn = (status, label, cls = '') => `<button type="button" class="${cls}" data-order="${o.key}" data-to="${status}" data-from="${o.status}">${label}</button>`;
  const actions = done ? '' : [
    WAIT.includes(o.status) ? btn('paid_new', 'Оплату отримано ✓', 'pri') : '',
    ...['cooking', 'ready_for_pickup', 'delivered'].filter((s) => RANK[s] > rank).map((s) => btn(s, NAMES[s])),
    btn('cancelled', 'Скасувати', 'danger')
  ].join('');
  box.innerHTML = `<article class="ticket">
    <div class="row"><span class="num grow">№${o.id || o.key}</span><b>${NAMES[o.status] || o.status || ''}</b></div>
    <dl><dt>Заклад</dt><dd>${venues[o.venueId]?.name || 'Невідомий заклад'}</dd>
    <dt>Страви</dt><dd>${items(o) || '—'}</dd>
    <dt>Сума</dt><dd><b>${+o.total || 0} ₴</b></dd>
    <dt>Оплата</dt><dd>${paid}</dd>
    <dt>Кур’єр</dt><dd>${o.courierId ? (o.courierName || 'призначений') + ', ' + (STAGES[o.courierStage] || 'прямує до закладу') : 'ще не призначений'}</dd>
    <dt>Адреса</dt><dd>${o.customer?.address || o.customerAddress || '—'}</dd></dl>
    ${actions ? `<div class="row">${actions}</div>` : ''}</article>`;
}

async function supportClick(e) {
  const t = e.target.closest('[data-ticket]'), b = e.target.closest('[data-order]');
  if (t) return select(t.dataset.ticket);
  if (e.target.closest('#t-back')) return select(null);
  if (e.target.closest('#t-close')) {
    const key = selected;
    if (!key || !confirm('Закрити звернення?')) return;
    return run(async () => {
      await req('/support_tickets/' + key, 'PATCH', { status: 'closed', closedAt: NOW, adminReadAt: current()?.lastUserAt || 0 });
      if (selected === key) select(null);
    });
  }
  if (b) {
    const { order, to, from } = b.dataset;
    if ((to === 'cancelled' && !confirm('Скасувати замовлення?')) || (to === 'delivered' && !confirm('Позначити як доставлене?'))) return;
    b.disabled = true;
    await setStatus(order, to, [from]);
    if ($('#t-order')) $('#t-order').dataset.sig = '';
    loadTicketOrder();
  }
}

async function reply(e) {
  e.preventDefault();
  const form = e.target, input = form.elements.text, send = form.querySelector('button');
  const key = selected, text = input.value.trim();
  if (!key || !text || send.disabled) return;
  const old = failedReplies[key];
  const mid = old?.text === text ? old.mid : 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  send.disabled = true;
  input.value = '';
  drafts[key] = '';
  try {
    await req('/support_tickets/' + key, 'PATCH', {
      ['messages/' + mid]: { sender: 'admin', name: ADMIN, text, timestamp: NOW },
      status: 'open',
      lastMessage: text.slice(0, 200),
      lastSender: 'admin',
      updatedAt: NOW,
      adminReadAt: current()?.lastUserAt || 0
    });
    delete failedReplies[key];
  } catch (err) {
    failedReplies[key] = { text, mid };
    drafts[key] = text;
    if (selected === key) input.value = text;
    toast('Відповідь не надіслано. Перевірте інтернет і повторіть.');
  }
  send.disabled = false;
}

/* PIN-замок */
const PIN = '2026';
function lock() {
  if (!$('main')) return;
  $('main').innerHTML = `<form class="card stack" id="pin" style="margin:auto"><h2>Введіть PIN</h2>
    <input name="pin" type="password" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" autocomplete="off" aria-label="PIN" required autofocus>
    <button class="pri big">Увійти</button></form>`;
  $('#pin').onsubmit = (e) => {
    e.preventDefault();
    if (e.target.elements.pin.value !== PIN) { e.target.reset(); return toast('Невірний PIN'); }
    localStorage.setItem('cga_unlocked', '1');
    $('main').innerHTML = '';
    unlock();
  };
}

function unlock() {
  const b = document.createElement('button');
  b.textContent = 'Заблокувати';
  b.onclick = () => { localStorage.removeItem('cga_unlocked'); location.reload(); };
  $('header')?.append(b);
  render();
  start();
  startSupport();
}

function initAdmin() {
  if (localStorage.getItem('cga_unlocked') === '1') unlock();
  else lock();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAdmin);
else initAdmin();
