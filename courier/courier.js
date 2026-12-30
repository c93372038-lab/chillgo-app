const DB = 'https://chill-go-4efcf-default-rtdb.firebaseio.com';
const PAY = 45;
const $ = (s) => document.querySelector(s);
const NOW = { '.sv': 'timestamp' };
const FEED = ['cooking', 'ready_for_pickup'];
const CENTER = [50.6199, 26.2516];
const PRESETS = ['Вже виїжджаю до вас', 'Я на місці біля під’їзду', 'Підкажіть код домофону?'];
const STEPS = [
  ['arrived_at_venue', '📍 Прибув до закладу'],
  ['picked_up', '🛍️ Забрав замовлення із закладу'],
  ['arrived_at_client', '🏠 На місці біля клієнта'],
  ['delivered', '✅ Замовлення доставлено']
];
const RIVNE_ZONE = [
  [50.6388, 26.1975], [50.6410, 26.2450], [50.6395, 26.2845],
  [50.6295, 26.2980], [50.6145, 26.3045], [50.5988, 26.2965],
  [50.5910, 26.2695], [50.5985, 26.2435], [50.6065, 26.2125],
  [50.6225, 26.1990]
];
const HOTSPOTS = [
  { name: 'Центр · Соборна', pos: [50.6199, 26.2516], r: 520 },
  { name: 'Злата Плаза · Миру', pos: [50.6215, 26.2585], r: 420 },
  { name: 'Київська', pos: [50.6184, 26.2712], r: 460 }
];
/* Погодинні коефіцієнти Рівне (за київським часом) */
const HOURLY_MULT = {
  9: 1.0, 10: 1.0, 11: 1.1, 12: 1.25, 13: 1.3, 14: 1.15,
  15: 1.0, 16: 1.05, 17: 1.2, 18: 1.35, 19: 1.4, 20: 1.3, 21: 1.15, 22: 1.0
};

const SVG = {
  menu: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>',
  gps: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/></svg>',
  wallet: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>',
  zap: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
  trophy: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>',
  history: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
  user: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
  chat: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
  map: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg>'
};

const url = (p) => DB + p + '.json';
async function req(path, method = 'GET', body) {
  const r = await fetch(url(path), { method, cache: 'no-store', body: body === undefined ? undefined : JSON.stringify(body) });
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
function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const safeKey = (k) => /^[\w-]+$/.test(String(k || ''));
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
  toast.t = setTimeout(() => { if ($('#toast')) $('#toast').textContent = ''; }, 3800);
}
async function run(fn) { try { await fn(); } catch (e) { toast('Помилка зв’язку: ' + e.message); } }

const tel = (p) => 'tel:' + String(p || '').replace(/[^+\d]/g, '');
const formatPhone = (p) => String(p || '').replace(/^\+380(\d{2})(\d{3})(\d{2})(\d{2})$/, '+380 $1 $2 $3 $4');
const items = (o) => Object.values(o.items || {}).map((i) => `${i.qty} × ${i.name}`).join(', ');
const isGps = (e) => { try { return /\/courierLocation/.test(JSON.parse(e.data).path); } catch { return false; } };
function kyivHour() {
  try { return +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', hour: '2-digit', hour12: false }).format(new Date()); }
  catch { return new Date().getHours(); }
}
const currentMult = () => HOURLY_MULT[kyivHour()] || 1.0;
function distKm(a, b) {
  if (!a || !b) return null;
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad, dLng = (b[1] - a[1]) * rad;
  const q = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2;
  return (2 * R * Math.asin(Math.sqrt(q)) * 1.25).toFixed(1);
}

let audio;
document.addEventListener('pointerdown', () => {
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A) return;
  audio = audio || new A();
  audio.resume();
});
function chime() {
  if ((me && me.sound === false) || !audio || audio.state !== 'running') return;
  [660, 880, 660].forEach((f, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.22;
    o.frequency.value = f; g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + 0.4);
  });
}

/* ---------- Стан кур’єра ---------- */
let me = null, orders = [], venues = {}, shown = '', reload;
try { me = JSON.parse(localStorage.getItem('cgc_me')); } catch { me = null; }
const save = () => localStorage.setItem('cgc_me', JSON.stringify(me));

let announced = '', gpsTimer, map, mapReady = false, chat, chatKey = '', watchId, pos = null;
let dot, pin, line, destKey = '', dest = null, feedPins = [];
let drawerOpen = false, activeModal = null, earnPeriod = 'today';
let supTicket = null, supUnread = false, supRang = 0, supSending = false;

const myDelivered = () => orders.filter((o) => o.courierId === me?.id && o.status === 'delivered');
const filterPeriod = (list, p) => {
  const now = Date.now(), todayStr = new Date().toDateString();
  return list.filter((o) => {
    const ts = o.deliveredAt || o.createdAt || 0;
    if (p === 'today') return new Date(ts).toDateString() === todayStr;
    if (p === 'week') return now - ts <= 7 * 86400000;
    return now - ts <= 30 * 86400000;
  });
};
const sumPay = (list) => list.reduce((s, o) => s + (+o.courierPay || PAY) + (+o.tip || 0), 0);
const earnedToday = () => sumPay(filterPeriod(myDelivered(), 'today'));
const tripsToday = () => filterPeriod(myDelivered(), 'today').length;
const current = () => orders.find((o) => o.courierId === me?.id && !['delivered', 'cancelled'].includes(o.status));
const realPoint = (v) => v && Math.abs(v.lat - CENTER[0]) < 0.06 && Math.abs(v.lng - CENTER[1]) < 0.1 && !(v.lat === CENTER[0] && v.lng === CENTER[1]);

async function loadVenues() { return clean((await req('/venues')) || {}); }

function watchOrders(cb) {
  let busy = false, again = false;
  async function load() {
    if (busy) { again = true; return; }
    busy = true;
    await run(async () => {
      const raw = (await req('/orders')) || {};
      await cb(Object.entries(raw).filter(([k, o]) => /^[\w-]+$/.test(k) && o).map(([k, o]) => ({ ...clean(o), courierLocation: undefined, key: k })).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
    });
    busy = false;
    if (again) { again = false; load(); }
  }
  const es = new EventSource(url('/orders'));
  const changed = (e) => { if (!isGps(e)) load(); };
  es.addEventListener('put', changed); es.addEventListener('patch', changed);
  setInterval(load, 15000); load();
  return load;
}

/* ---------- Вхід кур’єра ---------- */
function login() {
  $('#app').innerHTML = `<div class="auth"><form class="card stack" data-form="login">
    <div><h1>ChillGo Courier</h1><p class="mut">Партнер-кур’єр · Рівне</p></div>
    <label>Ім’я<input name="name" placeholder="Наприклад, Дмитро" required></label>
    <label>Телефон<input name="phone" type="tel" value="+380" pattern="\\+380[0-9]{9}" required></label>
    <label>Транспорт<select name="transport"><option>Вело</option><option>Мото</option><option>Авто</option></select></label>
    <div class="demo">Демо-вхід: ваш код підтвердження <b>1234</b></div>
    <label>Код<input name="code" inputmode="numeric" maxlength="4" required></label>
    <button class="pri big">Увійти на лінію →</button></form></div>`;
}

/* ---------- Постійна повноекранна карта Bolt Courier ---------- */
function mountShell() {
  if (mapReady) return;
  mapReady = true;
  $('#app').innerHTML = `
    <div id="map"></div>
    <div class="top-bar">
      <button type="button" class="fab" data-act="drawer" aria-label="Меню">${SVG.menu}<i class="fab-dot" id="menu-dot" hidden></i></button>
      <button type="button" class="pill-btn dark" data-act="open" data-win="earnings" id="top-earn"></button>
      <button type="button" class="pill-btn mult" data-act="open" data-win="multipliers" id="top-mult"></button>
    </div>
    <div class="side" id="side-actions" hidden>
      <a id="nav" class="fab nav-fab" target="_blank" rel="noopener" aria-label="Навігатор">📍</a>
      <button type="button" id="chatbtn" class="fab chat" aria-label="Чат з клієнтом">${SVG.chat}</button>
    </div>
    <div id="sheet">
      <button type="button" class="fab gps" data-act="locate" aria-label="Моє місце">${SVG.gps}</button>
      <div id="sheetbody" class="stack"></div>
    </div>
    <div class="drawer-bg" id="drawer-bg" data-act="closeDrawer"></div>
    <aside class="drawer" id="drawer" aria-label="Меню кур’єра"></aside>
    <div id="modal-root"></div>`;

  if (window.L) {
    map = L.map('map', { zoomControl: false, preferCanvas: true }).setView(CENTER, 13.5);
    addBasemap(map);
    map.attributionControl.setPosition('bottomleft');
    L.polygon(RIVNE_ZONE, {
      color: '#00a86b', weight: 2, dashArray: '6 5', fillColor: '#00a86b', fillOpacity: 0.06
    }).addTo(map);
    HOTSPOTS.forEach((h) => {
      L.circle(h.pos, { radius: h.r, stroke: false, fillColor: '#f59e0b', fillOpacity: 0.14 }).addTo(map);
    });
    setTimeout(() => map && map.invalidateSize(), 120);
  }

  gpsTimer = setInterval(sendLocation, 4500);
  if (navigator.geolocation) {
    watchId = navigator.geolocation.watchPosition((p) => {
      const first = !pos;
      pos = [p.coords.latitude, p.coords.longitude];
      if (first) sendLocation();
      drawCourierDot(first && !current());
      if (current()) drawRoute(first);
    }, () => {
      if (!pos) pos = CENTER;
      drawCourierDot(false);
    }, { enableHighAccuracy: true, maximumAge: 5000 });
  } else {
    pos = CENTER;
    drawCourierDot(false);
  }
}

function drawCourierDot(center) {
  if (!map || !pos) return;
  if (dot) dot.setLatLng(pos);
  else {
    dot = L.marker(pos, {
      zIndexOffset: 500,
      icon: L.divIcon({ className: '', html: '<div class="gps-pulse-wrap"><span class="gps-pulse-ring"></span><span class="gps-pulse-core"></span></div>', iconSize: [26, 26], iconAnchor: [13, 13] })
    }).addTo(map);
  }
  if (center) map.setView(pos, 14.5);
}

function clearDeliveryOverlays() {
  pin?.remove(); line?.remove();
  pin = line = dest = undefined; destKey = '';
  if (chat) { chat.stop(); chat = null; chatKey = ''; }
}
function clearFeedPins() { feedPins.forEach((m) => m.remove()); feedPins = []; }
function drawFeedPins(feed) {
  if (!map) return;
  clearFeedPins();
  feed.forEach((x) => {
    const v = venues[x.venueId] || {};
    if (realPoint(v)) {
      const m = L.marker([v.lat, v.lng], {
        icon: L.divIcon({ className: 'pin', html: '🍴', iconSize: [40, 40] })
      }).bindTooltip(`${v.name || 'Заклад'} · +${PAY} ₴`, { direction: 'top' }).addTo(map);
      feedPins.push(m);
    }
  });
}

function setDrawer(open) {
  drawerOpen = open;
  $('#drawer')?.classList.toggle('open', open);
  $('#drawer-bg')?.classList.toggle('open', open);
}

function drawDrawer() {
  const el = $('#drawer');
  if (!el || !me) return;
  const initials = (me.name || 'К').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const mult = currentMult().toFixed(2).replace(/0$/, '');
  el.innerHTML = `
    <div class="drawer-head">
      <div class="ava">${initials}</div>
      <div class="grow">
        <b>${me.name}</b>
        <div style="font-size:12.5px;color:#a5d8c6">★ 4.9 · ${me.transport || 'Вело'} · ${formatPhone(me.phone)}</div>
      </div>
    </div>
    <div class="drawer-nav">
      <button type="button" class="d-item ${!activeModal ? 'on' : ''}" data-act="closeAll">${SVG.map}<span>Карта і лінія</span></button>
      <button type="button" class="d-item ${activeModal === 'earnings' ? 'on' : ''}" data-act="open" data-win="earnings">${SVG.wallet}<span>Дохід і виплати</span><span class="d-badge">${earnedToday()} ₴</span></button>
      <button type="button" class="d-item ${activeModal === 'multipliers' ? 'on' : ''}" data-act="open" data-win="multipliers">${SVG.zap}<span>Коефіцієнти</span><span class="d-badge">${mult}x</span></button>
      <button type="button" class="d-item ${activeModal === 'campaigns' ? 'on' : ''}" data-act="open" data-win="campaigns">${SVG.trophy}<span>Кампанії та бонуси</span><small>${tripsToday()}/10</small></button>
      <button type="button" class="d-item ${activeModal === 'history' ? 'on' : ''}" data-act="open" data-win="history">${SVG.history}<span>Історія доставок</span><small>${myDelivered().length}</small></button>
      <button type="button" class="d-item ${activeModal === 'account' ? 'on' : ''}" data-act="open" data-win="account">${SVG.user}<span>Мій акаунт</span></button>
      <button type="button" class="d-item ${activeModal === 'support' ? 'on' : ''}" data-act="open" data-win="support">${SVG.chat}<span>Підтримка (модератор)</span>${supUnread ? '<i class="fab-dot" style="position:static;margin-left:auto"></i>' : ''}</button>
    </div>
    <div class="drawer-foot">
      <button type="button" class="danger big" style="padding:12px" data-act="logout">Вийти з акаунту</button>
    </div>`;
}

function render(force) {
  if (!me) return;
  mountShell();
  const o = current();
  const feed = me.online ? orders.filter((x) => FEED.includes(x.status) && !x.courierId) : [];
  const sig = JSON.stringify([me, earnedToday(), tripsToday(), supUnread, o || feed, Object.keys(venues).length]);
  if (sig === shown && !force) return;
  shown = sig;

  const mult = currentMult().toFixed(2).replace(/0$/, '');
  $('#top-earn').innerHTML = `<span class="dot-st ${me.online ? 'on' : ''}"></span><span>${earnedToday()} ₴</span>`;
  $('#top-mult').innerHTML = `⚡ ${mult}x ›`;
  $('#menu-dot').hidden = !supUnread;
  drawDrawer();

  const side = $('#side-actions');
  if (o) {
    clearFeedPins();
    side.hidden = false;
    if (chatKey !== o.key) {
      if (chat) chat.stop();
      chatKey = o.key;
      chat = ChillGoChat.attach(o.key, 'courier', $('#chatbtn'), PRESETS);
    }
    updateActive(o);
  } else {
    clearDeliveryOverlays();
    side.hidden = true;
    drawFeedPins(feed);
    renderIdleSheet(feed);
  }

  if (activeModal && activeModal !== 'account' && activeModal !== 'support') renderModal();
}

function renderIdleSheet(feed) {
  const mult = currentMult().toFixed(2).replace(/0$/, '');
  const quick = `<div class="quick-bar">
    <button type="button" class="q-btn" data-act="open" data-win="earnings">${SVG.wallet}<span>Дохід</span></button>
    <button type="button" class="q-btn" data-act="open" data-win="multipliers">${SVG.zap}<span>${mult}x</span></button>
    <button type="button" class="q-btn" data-act="open" data-win="campaigns">${SVG.trophy}<span>Кампанії</span></button>
    <button type="button" class="q-btn" data-act="open" data-win="support">${SVG.chat}<span>Підтримка</span>${supUnread ? '<i class="fab-dot"></i>' : ''}</button>
  </div>`;

  if (!me.online) {
    $('#sheetbody').innerHTML = `
      <div class="mini-grid">
        <button type="button" class="mini-tile" data-act="open" data-win="earnings"><b>${earnedToday()} ₴</b><span>Дохід сьогодні</span></button>
        <button type="button" class="mini-tile" data-act="open" data-win="history"><b>${tripsToday()}</b><span>Доставок</span></button>
        <button type="button" class="mini-tile" data-act="open" data-win="multipliers"><b style="color:var(--gd)">${mult}x</b><span>Коефіцієнт</span></button>
      </div>
      <button type="button" class="live" data-act="online">Вийти на лінію</button>
      ${quick}`;
    return;
  }

  if (!feed.length) {
    $('#sheetbody').innerHTML = `
      <div class="row">
        <div class="grow"><b>Пошук замовлень у Рівному…</b><div class="mut">Залишайтесь онлайн — нові замовлення прийдуть зі звуком</div></div>
        <button type="button" class="live off-btn sm" data-act="online">Офлайн</button>
      </div>
      <div class="radar"><i></i></div>
      ${quick}`;
    return;
  }

  $('#sheetbody').innerHTML = `
    <div class="row">
      <b class="grow">🔥 Нові замовлення (${feed.length})</b>
      <button type="button" class="live off-btn sm" data-act="online">Офлайн</button>
    </div>
    <div class="feed-list">${feed.map((x) => {
      const v = venues[x.venueId] || {};
      const km = realPoint(v) && pos ? distKm(pos, [v.lat, v.lng]) : null;
      return `<article class="ticket offer">
        <div class="row"><b class="grow">🍴 ${v.name || 'Заклад'}</b><span class="num" style="color:var(--g)">+${PAY} ₴</span></div>
        <div class="mut"><b>Забрати:</b> ${v.address || 'Рівне'}${km ? ` (${km} км)` : ''}<br><b>Доставити:</b> ${x.customer?.address || ''}</div>
        <div class="row"><span class="badge ${x.kitchenReady ? 'ready' : 'amber'}">${x.kitchenReady ? 'Готове до видачі ✓' : 'Готується на кухні'}</span><span class="mut">№${x.id || x.key}</span></div>
        <button type="button" class="pri big" data-act="claim" data-key="${x.key}">Прийняти доставку →</button>
      </article>`;
    }).join('')}</div>`;
}

function updateActive(o) {
  const v = venues[o.venueId] || {}, c = o.customer || {};
  const toClient = ['picked_up', 'arrived_at_client'].includes(o.courierStage);
  const step = Math.max(0, STEPS.findIndex(([s]) => s === o.courierStage) + 1);
  const name = toClient ? c.name : v.name;
  const address = (toClient ? o.customerAddress || c.address : o.venueAddress || v.address) || '';
  const phone = toClient ? c.phone : v.phone;
  const otherLabel = toClient ? 'Заклад' : 'Клієнт', otherPhone = toClient ? v.phone : c.phone;
  const mode = { Вело: 'bicycling', Мото: 'two-wheeler', Авто: 'driving' }[me.transport] || 'driving';
  const targetCoord = toClient ? (c.lat && c.lng ? { lat: +c.lat, lng: +c.lng } : null) : (realPoint(v) ? v : null);
  const href = navUrl(address, targetCoord, mode), nav = $('#nav');
  if (href) nav.href = href; else nav.removeAttribute('href');
  nav.onclick = href ? null : () => toast('У замовленні немає адреси');
  const locked = step === 1 && o.kitchenReady !== true;

  $('#sheetbody').innerHTML = `
    <div class="row">
      <span class="badge ${o.kitchenReady ? 'ready' : 'amber'}" role="status">${o.kitchenReady ? 'Готове до видачі ✓' : 'Замовлення готується'}</span>
      <span class="mut">№${o.id || o.key} · ${o.payment === 'cash' ? `💵 Готівка ${o.total} ₴` : '✓ Оплачено'}</span>
    </div>
    <div class="row">
      <div class="grow"><span class="mut">${toClient ? 'Доставити клієнту' : 'Забрати із закладу'}</span><h2>${name || ''}</h2><div class="mut">${address}</div></div>
      <div class="stack" style="gap:6px">
        ${phone ? `<a class="call" href="${tel(phone)}">📞 ${toClient ? 'Клієнт' : 'Заклад'}</a>` : ''}
        ${otherPhone ? `<a class="call alt" href="${tel(otherPhone)}">📞 ${otherLabel}</a>` : ''}
      </div>
    </div>
    <div class="mut">${items(o)}${o.comment ? '. ' + o.comment : ''}</div>
    <button type="button" class="pri big" data-act="step" data-key="${o.key}" data-step="${step}" ${locked ? 'disabled' : ''}>${locked ? '⏳ Чекаємо готовності кухні…' : STEPS[step][1]}</button>
    <button type="button" class="call alt" style="width:100%" data-act="open" data-win="support">💬 Потрібна допомога? Написати модератору</button>`;

  const next = (toClient ? 'c:' : 'v:') + address + (targetCoord ? ':' + targetCoord.lat.toFixed(4) + ',' + targetCoord.lng.toFixed(4) : '');
  if (next !== destKey) setDestination(next, address, toClient, v, c);
}

/* ---------- Bolt Sub-Views (Дохід, Коефіцієнти, Кампанії, Історія, Акаунт, Підтримка) ---------- */
function openModal(win) {
  setDrawer(false);
  activeModal = win;
  renderModal();
  if (win === 'support') pollSupport();
}
function closeModal() {
  activeModal = null;
  const r = $('#modal-root');
  if (r) r.innerHTML = '';
  drawDrawer();
}

function renderModal() {
  const root = $('#modal-root');
  if (!root || !activeModal) return;
  const titles = {
    earnings: '💰 Дохід і виплати',
    multipliers: '⚡ Погодинні коефіцієнти',
    campaigns: '🏆 Кампанії та бонуси',
    history: '📦 Історія доставок',
    account: '👤 Мій акаунт',
    support: '💬 Підтримка кур’єра'
  };

  let body = '';
  if (activeModal === 'earnings') {
    const all = myDelivered();
    const list = filterPeriod(all, earnPeriod);
    const total = sumPay(list);
    const tips = list.reduce((s, o) => s + (+o.tip || 0), 0);
    const avg = list.length ? Math.round(total / list.length) : 0;
    /* 7-денний графік */
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const ds = d.toDateString();
      const val = sumPay(all.filter((o) => new Date(o.deliveredAt || o.createdAt || 0).toDateString() === ds));
      days.push({ lbl: d.toLocaleDateString('uk-UA', { weekday: 'short' }), val, now: i === 0 });
    }
    const maxV = Math.max(PAY, ...days.map((d) => d.val));
    body = `
      <div class="seg">
        <button type="button" class="${earnPeriod === 'today' ? 'on' : ''}" data-period="today">Сьогодні</button>
        <button type="button" class="${earnPeriod === 'week' ? 'on' : ''}" data-period="week">Тиждень</button>
        <button type="button" class="${earnPeriod === 'month' ? 'on' : ''}" data-period="month">Місяць</button>
      </div>
      <div class="hero-earn">
        <span>Загальний дохід (${earnPeriod === 'today' ? 'сьогодні' : earnPeriod === 'week' ? 'за 7 днів' : 'за 30 днів'})</span>
        <b>${total} ₴</b>
        <span>${list.length} доставок · середній чек ${avg} ₴ · чайові ${tips} ₴</span>
      </div>
      <div class="bars">${days.map((d) => `<div class="bar-col ${d.now ? 'now' : ''}"><b>${d.val || ''}</b><div class="bar-fill" style="height:${Math.max(8, Math.round(d.val / maxV * 82))}%"></div><small>${d.lbl}</small></div>`).join('')}</div>
      <h3>Останні нарахування</h3>
      ${list.slice(0, 20).map((o) => `<div class="ticket"><div class="row"><b class="grow">№${o.id || o.key} · ${(venues[o.venueId]?.name) || 'Заклад'}</b><b style="color:var(--g)">+${(+o.courierPay || PAY) + (+o.tip || 0)} ₴</b></div><div class="mut">${new Date(o.deliveredAt || o.createdAt).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · ${o.customer?.address || ''}</div></div>`).join('') || '<p class="mut">У цьому періоді ще немає завершених доставок.</p>'}`;
  } else if (activeModal === 'multipliers') {
    const hNow = kyivHour(), cur = currentMult();
    const hours = Object.entries(HOURLY_MULT);
    body = `
      <div class="hero-earn">
        <span>Поточний коефіцієнт у Рівному (${String(hNow).padStart(2, '0')}:00 за Києвом)</span>
        <b>⚡ ${cur.toFixed(2).replace(/0$/, '')}x</b>
        <span>Базова ставка доставки: ${PAY} ₴ · пікові години 12:00–14:00 та 18:00–21:00</span>
      </div>
      <div class="bars">${hours.map(([h, m]) => `<div class="bar-col ${+h === hNow ? 'now' : m >= 1.25 ? 'peak' : ''}"><b>${m}x</b><div class="bar-fill" style="height:${Math.round((m - 0.8) / 0.65 * 86)}%"></div><small>${h}</small></div>`).join('')}</div>
      <div class="ticket"><b>Гарячі зони попиту (Рівне)</b>
        ${HOTSPOTS.map((z) => `<div class="row"><span class="grow">🔥 ${z.name}</span><span class="badge ready">Високий попит</span></div>`).join('')}
      </div>`;
  } else if (activeModal === 'campaigns') {
    const tToday = tripsToday(), tWeek = filterPeriod(myDelivered(), 'week').length;
    body = `
      <div class="ticket" style="background:#f8fbfa">
        <b>Акційні кампанії платформи</b>
        <p class="mut">Наразі тимчасових бонусних акцій немає — діє стандартний тариф Рівного (${PAY} ₴ за доставку + 100% чайових). Як тільки з’явиться нова кампанія, вона з’явиться тут автоматично.</p>
      </div>
      <div class="ticket">
        <div class="row"><b class="grow">🎯 Щоденний прогрес</b><span class="badge ready">${tToday} / 10 доставок</span></div>
        <div class="prog"><i style="width:${Math.min(100, tToday * 10)}%"></i></div>
        <span class="mut">Відстежуйте свій денний ритм доставок</span>
      </div>
      <div class="ticket">
        <div class="row"><b class="grow">📅 Тижневий прогрес</b><span class="badge">${tWeek} / 30 доставок</span></div>
        <div class="prog"><i style="width:${Math.min(100, Math.round(tWeek / 30 * 100))}%"></i></div>
        <span class="mut">За останні 7 днів</span>
      </div>`;
  } else if (activeModal === 'history') {
    const list = myDelivered();
    body = list.length
      ? list.slice(0, 40).map((o) => `<div class="ticket">
          <div class="row"><b class="grow">№${o.id || o.key} · ${venues[o.venueId]?.name || 'Заклад'}</b><b style="color:var(--g)">+${(+o.courierPay || PAY) + (+o.tip || 0)} ₴</b></div>
          <div class="mut">📍 ${o.customer?.address || 'Рівне'}</div>
          <div class="mut">🕒 ${new Date(o.deliveredAt || o.createdAt).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · ${o.payment === 'cash' ? 'Готівка' : 'Оплачено онлайн'}</div>
        </div>`).join('')
      : '<div class="ticket"><p class="mut">У вас ще немає завершених доставок. Вийдіть на лінію, щоб прийняти перше замовлення!</p></div>';
  } else if (activeModal === 'account') {
    body = `<form class="ticket stack" data-form="account">
      <div class="row"><div class="ava">${(me.name || 'К')[0].toUpperCase()}</div><div class="grow"><b>${me.name}</b><div class="mut">${formatPhone(me.phone)} · ★ 4.9</div></div></div>
      <label>Ім’я кур’єра<input name="name" value="${clean(me.name || '')}" maxlength="60" required></label>
      <label>Транспорт<select name="transport">${['Вело', 'Мото', 'Авто'].map((t) => `<option ${me.transport === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Навігатор за замовчуванням<select name="navApp"><option value="gmaps" ${me.navApp !== 'waze' ? 'selected' : ''}>Google Maps</option><option value="waze" ${me.navApp === 'waze' ? 'selected' : ''}>Waze</option></select></label>
      <label class="row" style="grid-template-columns:none"><input type="checkbox" name="sound" style="width:20px;height:20px" ${me.sound !== false ? 'checked' : ''}><span>Звукові сповіщення про нові замовлення</span></label>
      <button class="pri big">Зберегти налаштування</button>
    </form>
    <button type="button" class="danger big" data-act="logout">Вийти з акаунту</button>`;
  } else if (activeModal === 'support') {
    const msgs = Object.values(supTicket?.messages || {}).filter(Boolean).sort((a, b) => a.timestamp - b.timestamp);
    const chips = ['Заклад затримує замовлення', 'Клієнт не відповідає', 'Проблема з адресою', 'Поломка транспорту', 'Питання по виплаті'];
    body = `<div class="sup-wrap">
      <div class="sup-msgs" id="csup-msgs" aria-live="polite">
        ${msgs.length ? msgs.map((m) => `<p class="${m.sender === 'user' ? 'mine' : ''}"><b>${m.sender === 'user' ? 'Ви' : '🛡️ Модератор ChillGo'}</b>${esc(clean(m.text))}<small>${m.timestamp ? new Date(m.timestamp).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' }) : ''}</small></p>`).join('')
          : '<p><b>🛡️ Підтримка кур’єрів ChillGo</b>Напишіть ваше питання або оберіть швидку тему нижче — модератор відповість прямо тут.</p>'}
      </div>
      <div class="sup-chips">${chips.map((c) => `<button type="button" data-sup-chip="${c}">${c}</button>`).join('')}</div>
      <form class="sup-form" data-form="csup">
        <input name="text" placeholder="Повідомлення модератору…" maxlength="1000" autocomplete="off" required>
        <button class="pri" ${supSending ? 'disabled' : ''}>Надіслати</button>
      </form>
    </div>`;
  }

  root.innerHTML = `<div class="modal-bg" data-act="closeModalBg">
    <div class="modal-sheet" role="dialog" aria-modal="true">
      <div class="m-head"><h2>${titles[activeModal] || ''}</h2><button type="button" class="m-close" data-act="closeModal" aria-label="Закрити">✕</button></div>
      <div class="m-body">${body}</div>
    </div>
  </div>`;

  if (activeModal === 'support') {
    const box = $('#csup-msgs');
    if (box) box.scrollTop = box.scrollHeight;
  }
}

/* ---------- Підтримка кур’єра (/support_tickets/courier_{digits}) ---------- */
const supTicketId = () => 'courier_' + String(me?.phone || me?.id || '').replace(/\D/g, '');
const supSeenKey = () => 'cgc_sup_seen_' + supTicketId();

async function pollSupport() {
  if (!me) return;
  try {
    const t = await req('/support_tickets/' + supTicketId());
    supTicket = t || null;
    const replies = Object.values(t?.messages || {}).filter((m) => m && m.sender === 'admin').sort((a, b) => a.timestamp - b.timestamp);
    const last = replies[replies.length - 1];
    const seen = +(localStorage.getItem(supSeenKey()) || 0);
    if (last && last.timestamp > Math.max(supRang, seen)) {
      supRang = last.timestamp;
      chime();
      if (activeModal !== 'support') toast('💬 Модератор відповів у підтримці');
    }
    if (activeModal === 'support' && last) localStorage.setItem(supSeenKey(), String(last.timestamp));
    supUnread = !!(last && last.timestamp > +(localStorage.getItem(supSeenKey()) || 0));
    if (activeModal === 'support') {
      const box = $('#csup-msgs');
      if (box) {
        const msgs = Object.values(supTicket?.messages || {}).filter(Boolean).sort((a, b) => a.timestamp - b.timestamp);
        box.innerHTML = msgs.length
          ? msgs.map((m) => `<p class="${m.sender === 'user' ? 'mine' : ''}"><b>${m.sender === 'user' ? 'Ви' : '🛡️ Модератор ChillGo'}</b>${esc(clean(m.text))}<small>${m.timestamp ? new Date(m.timestamp).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' }) : ''}</small></p>`).join('')
          : '<p><b>🛡️ Підтримка кур’єрів ChillGo</b>Напишіть ваше питання — модератор відповість прямо тут.</p>';
        box.scrollTop = box.scrollHeight;
      }
    }
    $('#menu-dot') && ($('#menu-dot').hidden = !supUnread);
    drawDrawer();
  } catch {}
}

async function sendCourierSupport(text) {
  if (!text || supSending) return;
  supSending = true;
  const tid = supTicketId(), o = current();
  const mid = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const body = {
    ['messages/' + mid]: { sender: 'user', text, timestamp: NOW },
    ticketId: tid,
    type: 'courier',
    role: 'courier',
    orderId: o ? o.key : null,
    orderNo: o ? String(o.id || o.key) : null,
    userName: me.name + ' (Кур’єр)',
    userPhone: String(me.phone || '').replace(/\D/g, ''),
    status: 'open',
    lastMessage: text.slice(0, 200),
    lastSender: 'user',
    lastUserAt: NOW,
    updatedAt: NOW
  };
  if (!supTicket) body.createdAt = NOW;
  try {
    await req('/support_tickets/' + tid, 'PATCH', body);
    await pollSupport();
  } catch {
    toast('Не вдалося надіслати. Перевірте інтернет.');
  }
  supSending = false;
}

/* ---------- Навігація та геокодинг маршруту ---------- */
async function setDestination(key, address, toClient, v, c) {
  destKey = key; dest = null; pin?.remove(); line?.remove(); pin = line = undefined;
  let point = null;
  if (toClient && c && c.lat && c.lng && !(Number(c.lat) === CENTER[0] && Number(c.lng) === CENTER[1])) point = [Number(c.lat), Number(c.lng)];
  else if (!toClient && v && realPoint(v)) point = [Number(v.lat), Number(v.lng)];
  if (!point) point = await geocode(address);
  if (destKey !== key || !map) return;
  if (!point) return toast('Адресу не знайдено на карті. Відкрийте навігатор 📍');
  dest = point;
  pin = L.marker(dest, { icon: L.divIcon({ className: 'pin ' + (toClient ? 'client' : ''), html: toClient ? '🏠' : '🍴', iconSize: [44, 44] }) }).addTo(map);
  drawRoute(true);
}

async function geocode(address) {
  if (!address) return null;
  const street = address.split(/,?\s*(кв|під)/i)[0], store = 'cg_geo_' + street;
  try {
    const saved = localStorage.getItem(store);
    if (saved) return JSON.parse(saved);
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&viewbox=26.15,50.67,26.36,50.57&bounded=1&q=' + encodeURIComponent(street + ', Рівне'));
    const [hit] = await r.json();
    if (!hit) return null;
    const point = [+hit.lat, +hit.lon];
    localStorage.setItem(store, JSON.stringify(point));
    return point;
  } catch { return null; }
}

function drawRoute(fit) {
  if (!map) return;
  drawCourierDot(false);
  if (pos && dest) line = line ? line.setLatLngs([pos, dest]) : L.polyline([pos, dest], { color: '#00a86b', weight: 5, opacity: 0.9 }).addTo(map);
  const points = [pos, dest].filter(Boolean);
  if (fit && points.length) map.fitBounds(points, { paddingTopLeft: [45, 95], paddingBottomRight: [80, ($('#sheet')?.offsetHeight || 240) + 36], maxZoom: 16 });
}

function navUrl(address, point, mode) {
  if (me?.navApp === 'waze') {
    if (point && realPoint(point)) return `https://waze.com/ul?ll=${point.lat},${point.lng}&navigate=yes`;
    return address ? `https://waze.com/ul?q=${encodeURIComponent(address + ', Рівне')}&navigate=yes` : '';
  }
  const to = point && realPoint(point) ? `${point.lat},${point.lng}`
    : address ? encodeURIComponent(address + (address.includes('Рівне') ? ', Україна' : ', Рівне, Україна')) : '';
  return to && `https://www.google.com/maps/dir/?api=1&destination=${to}&travelmode=${mode}&dir_action=navigate`;
}

function sendLocation() {
  const o = current();
  if (!pos || !o || !safeKey(o.key)) return;
  const lat = Number(pos[0]), lng = Number(pos[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 50.4 || lat > 50.8 || lng < 26.0 || lng > 26.5) return;
  req('/orders/' + o.key + '/courierLocation', 'PUT', { lat, lng, updatedAt: Date.now() }).catch(() => {});
}

function start() {
  render(true);
  loadVenues().then((v) => { venues = v; render(true); }).catch(() => {});
  pollSupport();
  setInterval(() => { if (!document.hidden) pollSupport(); }, 4000);
  reload = watchOrders(async (list) => {
    if (list.some((o) => !venues[o.venueId])) venues = await loadVenues();
    const prevFeed = me.online ? orders.filter((x) => FEED.includes(x.status) && !x.courierId).map((x) => x.key) : [];
    orders = list;
    const newFeed = me.online ? orders.filter((x) => FEED.includes(x.status) && !x.courierId) : [];
    if (shown && newFeed.some((x) => !prevFeed.includes(x.key)) && !current()) chime();
    render();
    const o = current();
    if (o && !o.courierPhone && me.phone) req('/orders/' + o.key, 'PATCH', { courierPhone: formatPhone(me.phone), courierTransport: me.transport || '' }).catch(() => {});
    if (o?.kitchenReady && announced !== o.key && !['picked_up', 'arrived_at_client'].includes(o.courierStage)) {
      announced = o.key; chime(); toast('🍳 Заклад приготував замовлення, можна забирати!');
    }
  });
}

/* ---------- Події ---------- */
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  if (f.dataset.form === 'login') {
    const el = f.elements;
    if (el.code.value !== '1234') return toast('Невірний код (демо: 1234)');
    run(async () => {
      me = { id: 'c' + el.phone.value.replace(/\D/g, ''), name: clean(el.name.value.trim()), phone: el.phone.value, transport: el.transport.value, navApp: 'gmaps', sound: true, online: false };
      await req('/couriers/' + me.id, 'PATCH', me);
      save(); start();
    });
  } else if (f.dataset.form === 'account') {
    const el = f.elements;
    me.name = clean(el.name.value.trim()) || me.name;
    me.transport = el.transport.value;
    me.navApp = el.navApp.value;
    me.sound = el.sound.checked;
    save();
    await run(() => req('/couriers/' + me.id, 'PATCH', { name: me.name, transport: me.transport }));
    toast('Налаштування акаунту збережено ✓');
    render(true);
    closeModal();
  } else if (f.dataset.form === 'csup') {
    const inp = f.elements.text, txt = inp.value.trim();
    if (!txt) return;
    inp.value = '';
    await sendCourierSupport(txt);
  }
});

document.addEventListener('click', async (e) => {
  const periodBtn = e.target.closest('[data-period]');
  if (periodBtn) { earnPeriod = periodBtn.dataset.period; renderModal(); return; }

  const chipBtn = e.target.closest('[data-sup-chip]');
  if (chipBtn) { await sendCourierSupport(chipBtn.dataset.supChip); return; }

  const b = e.target.closest('[data-act]');
  if (!b) return;
  const { act, key, step, win } = b.dataset;

  if (act === 'drawer') return setDrawer(!drawerOpen);
  if (act === 'closeDrawer') return setDrawer(false);
  if (act === 'closeModal') return closeModal();
  if (act === 'closeModalBg') { if (e.target === b) closeModal(); return; }
  if (act === 'closeAll') { setDrawer(false); closeModal(); return; }
  if (act === 'open') return openModal(win);
  if (act === 'locate') {
    if (map) map.setView(pos || CENTER, pos ? 15.5 : 14);
    return;
  }
  if (act === 'logout') {
    if (current()) return toast('Спершу завершіть активну доставку');
    localStorage.removeItem('cgc_me'); return location.reload();
  }

  b.disabled = true;
  await run(async () => {
    if (act === 'online') {
      await req('/couriers/' + me.id, 'PATCH', { online: !me.online });
      me.online = !me.online; save();
      toast(me.online ? '🟢 Ви на лінії!' : 'Ви перейшли в офлайн');
    }
    if (act === 'claim' && !current()) {
      const ok = await tx('/orders/' + key, (o) => (!o.courierId && FEED.includes(o.status) ? { ...o, courierId: me.id, courierName: me.name, courierPhone: formatPhone(me.phone), courierTransport: me.transport || '', courierPay: PAY, courierStage: 'assigned' } : null));
      if (!ok) toast('Це замовлення вже забрав інший кур’єр');
      else { sendLocation(); toast('Замовлення прийнято ✓ Прямуйте до закладу'); }
    }
    if (act === 'step') {
      const stage = STEPS[step][0], before = step === '0' ? '' : STEPS[step - 1][0];
      const o = await req('/orders/' + key);
      const ok = o && o.courierId === me.id && !['delivered', 'cancelled'].includes(o.status) && (step === '0' ? ['', 'assigned'] : [before]).includes(o.courierStage || '') && (step !== '1' || o.kitchenReady === true);
      if (ok && stage === 'delivered') await req('/orders/' + key + '/courierLocation', 'DELETE');
      if (ok) await req('/orders/' + key, 'PATCH', { courierStage: stage, ...(stage === 'delivered' ? { status: 'delivered', deliveredAt: Date.now() } : {}) });
      if (!ok) toast('Статус змінився. Перевірте замовлення.');
      else if (stage === 'delivered') toast('✅ Доставку завершено! +' + PAY + ' ₴');
    }
  });
  b.disabled = false;
  render(true);
  if (reload) reload();
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js?v=10').then((r) => r.update().catch(() => {})).catch(() => {});
}
if (me) start(); else login();
