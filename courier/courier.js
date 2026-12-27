const DB = 'https://chill-go-4efcf-default-rtdb.firebaseio.com';
const PAY = 45;
const $ = (s) => document.querySelector(s);
const NAMES = { awaiting_payment: 'Чекає оплати', new: 'Чекає оплати', paid_new: 'Оплачено', cooking: 'Готується', ready_for_pickup: 'Готове', delivered: 'Доставлено', cancelled: 'Скасовано' };
const STAGES = { arrived_at_venue: 'Кур’єр у закладі', picked_up: 'Кур’єр забрав', arrived_at_client: 'Кур’єр у клієнта', delivered: 'Доставив' };
const RIVNE_ZONE = [
  [50.6388, 26.1975], [50.6410, 26.2450], [50.6395, 26.2845],
  [50.6295, 26.2980], [50.6145, 26.3045], [50.5988, 26.2965],
  [50.5910, 26.2695], [50.5985, 26.2435], [50.6065, 26.2125],
  [50.6225, 26.1990]
];
const url = (p) => DB + p + '.json';

async function req(path, method = 'GET', body) {
  const r = await fetch(url(path), { method, cache: 'no-store', body: body === undefined ? undefined : JSON.stringify(body) });
  if (!r.ok) throw new Error('Firebase ' + r.status);
  return r.json();
}
/* Запис лише якщо дані не змінилися після читання (ETag) */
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
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { if ($('#toast')) $('#toast').textContent = ''; }, 4000);
}
async function run(fn) { try { await fn(); } catch (e) { toast('Не вдалося. Перевірте інтернет і повторіть. ' + e.message); } }
const tel = (p) => 'tel:' + String(p || '').replace(/[^+\d]/g, '');
const formatPhone = (p) => String(p || '').replace(/^\+380(\d{2})(\d{3})(\d{2})(\d{2})$/, '+380 $1 $2 $3 $4');
const items = (o) => Object.values(o.items || {}).map((i) => `${i.qty} × ${i.name}`).join(', ');
async function loadVenues() { return clean((await req('/venues')) || {}); }
const isGps = (e) => { try { return /\/courierLocation/.test(JSON.parse(e.data).path); } catch { return false; } };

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
    o.frequency.value = f; g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + 0.4);
  });
}

/* ---------- Кур’єр (постійна повноекранна карта Bolt-формату) ---------- */
let me = null, orders = [], venues = {}, shown = '', reload;
try { me = JSON.parse(localStorage.getItem('cgc_me')); } catch { me = null; }
const save = () => localStorage.setItem('cgc_me', JSON.stringify(me));
const STEPS = [
  ['arrived_at_venue', '📍 Прибув до закладу'],
  ['picked_up', '🛍️ Забрав замовлення із закладу'],
  ['arrived_at_client', '🏠 На місці біля клієнта'],
  ['delivered', '✅ Замовлення доставлено']
];
const FEED = ['cooking', 'ready_for_pickup'];
const CENTER = [50.6199, 26.2516];
const PRESETS = ['Вже виїжджаю до вас', 'Я на місці біля під’їзду', 'Підкажіть код домофону?'];

let announced = '', gpsTimer, map, mapReady = false, chat, chatKey = '', watchId, pos = null;
let dot, pin, line, destKey = '', dest = null, feedPins = [], zoneLayer = null;

const earned = () => orders.filter((o) => o.courierId === me.id && o.status === 'delivered' && new Date(o.deliveredAt).toDateString() === new Date().toDateString()).reduce((s, o) => s + (+o.courierPay || PAY), 0);
const tripsToday = () => orders.filter((o) => o.courierId === me.id && o.status === 'delivered' && new Date(o.deliveredAt).toDateString() === new Date().toDateString()).length;
const current = () => orders.find((o) => o.courierId === me.id && !['delivered', 'cancelled'].includes(o.status));
const realPoint = (v) => v && Math.abs(v.lat - CENTER[0]) < 0.06 && Math.abs(v.lng - CENTER[1]) < 0.1 && !(v.lat === CENTER[0] && v.lng === CENTER[1]);

function login() {
  $('#app').innerHTML = `<div class="auth"><form class="card stack" data-form="login">
    <div><h1>ChillGo Courier</h1><p class="mut">Вхід для кур’єрів · Рівне</p></div>
    <label>Ім’я<input name="name" placeholder="Наприклад, Дмитро" required></label>
    <label>Телефон<input name="phone" type="tel" value="+380" pattern="\\+380[0-9]{9}" required></label>
    <label>Транспорт<select name="transport"><option>Вело</option><option>Мото</option><option>Авто</option></select></label>
    <div class="demo">Демо: SMS не надсилається. Ваш код <b>1234</b></div>
    <label>Код<input name="code" inputmode="numeric" maxlength="4" required></label>
    <button class="pri big">Увійти на карту →</button></form></div>`;
}

const onlineButton = (full = false) =>
  `<button class="live ${me.online ? '' : 'off'} ${full ? 'big' : ''}" data-act="online" role="switch" aria-checked="${!!me.online}">${me.online ? '🟢 На лінії (вимкнути)' : 'Вийти на лінію'}</button>`;

function mountShell() {
  if (mapReady) return;
  mapReady = true;
  $('#app').innerHTML = `
    <div id="map"></div>
    <button class="fab menu" data-act="menu" aria-label="Меню">☰</button>
    <div class="top-pill" id="top-pill"></div>
    <div id="panel" class="ticket" hidden></div>
    <div class="side" id="side-actions" hidden>
      <a id="nav" class="fab" target="_blank" rel="noopener" aria-label="Навігація в Google Maps">📍</a>
      <button id="chatbtn" class="fab chat" aria-label="Чат з клієнтом"><svg width="26" height="26" viewBox="0 0 24 24" fill="#fff"><path d="M12 3C6.5 3 2 6.6 2 11c0 2.4 1.3 4.5 3.4 6L4 21l4.6-2.4c1.1.3 2.2.4 3.4.4 5.5 0 10-3.6 10-8S17.5 3 12 3z"/></svg></button>
    </div>
    <div id="sheet">
      <button class="fab gps" data-act="locate" aria-label="Моє місце">◎</button>
      <div id="sheetbody" class="stack"></div>
    </div>`;

  if (window.L) {
    map = L.map('map', { zoomControl: false }).setView(CENTER, 13.5);
    addBasemap(map);
    map.attributionControl.setPosition('bottomleft');
    zoneLayer = L.polygon(RIVNE_ZONE, {
      color: '#00a86b',
      weight: 2,
      dashArray: '6 5',
      fillColor: '#00a86b',
      fillOpacity: 0.08
    }).addTo(map);
    setTimeout(() => map && map.invalidateSize(), 150);
  } else {
    toast('Карта не завантажилась. Кнопки та навігація працюють.');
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
  }
}

function drawCourierDot(centerOnFirst) {
  if (!map || !pos) return;
  if (dot) dot.setLatLng(pos);
  else dot = L.circleMarker(pos, { radius: 9, color: '#fff', weight: 3, fillColor: '#1e90ff', fillOpacity: 1 }).addTo(map);
  if (centerOnFirst) map.setView(pos, 14);
}

function clearDeliveryOverlays() {
  pin?.remove(); line?.remove();
  pin = line = dest = undefined; destKey = '';
  if (chat) { chat.stop(); chat = null; chatKey = ''; }
}

function clearFeedPins() {
  feedPins.forEach((m) => m.remove());
  feedPins = [];
}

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

function render(force) {
  if (!me) return;
  mountShell();
  const o = current();
  const feed = me.online ? orders.filter((x) => FEED.includes(x.status) && !x.courierId) : [];
  const sig = JSON.stringify([me, earned(), tripsToday(), o || feed, Object.keys(venues).length]);
  if (sig === shown && !force) return;
  shown = sig;

  $('#top-pill').innerHTML = `<span class="dot-st ${me.online ? 'on' : ''}"></span><b>${me.online ? 'На лінії' : 'Офлайн'}</b> · ${earned()} ₴`;
  $('#panel').innerHTML = `
    <div class="row"><b class="grow">${me.name}</b><span class="mut">${me.transport || 'Вело'}</span></div>
    <div class="mut">Сьогодні: <b>${earned()} ₴</b> · Доставок: <b>${tripsToday()}</b></div>
    ${onlineButton()}
    <button class="danger" data-act="logout">Вийти з акаунту</button>`;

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
}

function renderIdleSheet(feed) {
  if (!me.online) {
    $('#sheetbody').innerHTML = `
      <div class="row">
        <div class="grow"><h2>Ви не на лінії</h2><div class="mut">Рівне · ${tripsToday()} доставок сьогодні · ${earned()} ₴</div></div>
      </div>
      ${onlineButton(true)}`;
    return;
  }
  if (!feed.length) {
    $('#sheetbody').innerHTML = `
      <div class="row">
        <div class="grow"><h2>Пошук замовлень…</h2><div class="mut">Ви на лінії в Рівному. Нові замовлення з’являться тут автоматично.</div></div>
      </div>
      ${onlineButton(true)}`;
    return;
  }
  $('#sheetbody').innerHTML = `
    <div class="row"><h2 class="grow">Доступні замовлення (${feed.length})</h2>${onlineButton()}</div>
    <div class="feed-list">${feed.map((x) => {
      const v = venues[x.venueId] || {};
      return `<article class="ticket new">
        <div class="row"><b class="grow">🍴 ${v.name || 'Заклад'}</b><span class="num" style="color:var(--g)">+${PAY} ₴</span></div>
        <div class="mut"><b>Забрати:</b> ${v.address || 'Рівне'}<br><b>Доставити:</b> ${x.customer?.address || ''}</div>
        <div class="row"><span class="badge ${x.kitchenReady ? 'ready' : ''}">${x.kitchenReady ? 'Готове до видачі ✓' : 'Готується на кухні'}</span><span class="mut">№${x.id || x.key}</span></div>
        <button class="pri big" data-act="claim" data-key="${x.key}">Прийняти доставку →</button>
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
    <div class="row"><span class="badge ${o.kitchenReady ? 'ready' : ''}" role="status">${o.kitchenReady ? 'Замовлення готове ✓' : 'Замовлення готується'}</span><span class="mut">№${o.id || o.key}${o.payment === 'cash' ? ` · 💵 ${o.total} ₴` : ' · оплачено'}</span></div>
    <div class="row"><div class="grow"><span class="mut">${toClient ? 'Клієнт' : 'Заклад'}</span><h2>${name || ''}</h2><div>${address}</div></div><div class="stack" style="gap:6px">${phone ? `<a class="call" href="${tel(phone)}">📞 ${toClient ? 'Клієнт' : 'Заклад'}</a>` : ''}${otherPhone ? `<a class="call" style="background:#f1f5f3;color:#10231c" href="${tel(otherPhone)}">📞 ${otherLabel}</a>` : ''}</div></div>
    <div class="mut">${items(o)}${o.comment ? '. ' + o.comment : ''}</div>
    <button class="pri big" data-act="step" data-key="${o.key}" data-step="${step}" ${locked ? 'disabled' : ''}>${locked ? '⏳ Замовлення ще готується...' : STEPS[step][1]}</button>`;

  const next = (toClient ? 'c:' : 'v:') + address + (targetCoord ? ':' + targetCoord.lat.toFixed(4) + ',' + targetCoord.lng.toFixed(4) : '');
  if (next !== destKey) setDestination(next, address, toClient, v, c);
}

async function setDestination(key, address, toClient, v, c) {
  destKey = key; dest = null; pin?.remove(); line?.remove(); pin = line = undefined;
  let point = null;
  if (toClient && c && c.lat && c.lng && !(Number(c.lat) === CENTER[0] && Number(c.lng) === CENTER[1])) {
    point = [Number(c.lat), Number(c.lng)];
  } else if (!toClient && v && realPoint(v)) {
    point = [Number(v.lat), Number(v.lng)];
  }
  if (!point) point = await geocode(address);
  if (destKey !== key || !map) return;
  if (!point) return toast('Адресу не знайдено на карті. Відкрийте навігацію 📍');
  dest = point;
  pin = L.marker(dest, { icon: L.divIcon({ className: 'pin', html: toClient ? '👤' : '🍴', iconSize: [44, 44] }) }).addTo(map);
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
  if (pos && dest) line = line ? line.setLatLngs([pos, dest]) : L.polyline([pos, dest], { color: '#00a86b', weight: 5 }).addTo(map);
  const points = [pos, dest].filter(Boolean);
  if (fit && points.length) map.fitBounds(points, { paddingTopLeft: [50, 90], paddingBottomRight: [90, ($('#sheet')?.offsetHeight || 220) + 40], maxZoom: 16 });
}

function navUrl(address, point, mode) {
  const to = point && realPoint(point) ? `${point.lat},${point.lng}`
    : address ? encodeURIComponent(address + (address.includes('Рівне') ? ', Україна' : ', Рівне, Україна')) : '';
  return to && `https://www.google.com/maps/dir/?api=1&destination=${to}&travelmode=${mode}&dir_action=navigate`;
}

function sendLocation() {
  const o = current();
  if (pos && o) req('/orders/' + o.key + '/courierLocation', 'PUT', { lat: pos[0], lng: pos[1], updatedAt: Date.now() }).catch(() => {});
}

function start() {
  render(true);
  loadVenues().then((v) => { venues = v; render(true); }).catch(() => {});
  reload = watchOrders(async (list) => {
    if (list.some((o) => !venues[o.venueId])) venues = await loadVenues();
    const prevFeed = me.online ? orders.filter((x) => FEED.includes(x.status) && !x.courierId).map((x) => x.key) : [];
    orders = list;
    const newFeed = me.online ? orders.filter((x) => FEED.includes(x.status) && !x.courierId) : [];
    if (prevFeed.length || shown) {
      if (newFeed.some((x) => !prevFeed.includes(x.key)) && !current()) chime();
    }
    render();
    const o = current();
    if (o && !o.courierPhone && me.phone) req('/orders/' + o.key, 'PATCH', { courierPhone: formatPhone(me.phone), courierTransport: me.transport || '' }).catch(() => {});
    if (o?.kitchenReady && announced !== o.key && !['picked_up', 'arrived_at_client'].includes(o.courierStage)) {
      announced = o.key; chime(); toast('🍳 Заклад приготував замовлення, можна забирати!');
    }
  });
}

document.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target.elements;
  if (f.code.value !== '1234') return toast('Невірний код');
  run(async () => {
    me = { id: 'c' + f.phone.value.replace(/\D/g, ''), name: clean(f.name.value.trim()), phone: f.phone.value, transport: f.transport.value, online: false };
    await req('/couriers/' + me.id, 'PATCH', me);
    save(); start();
  });
});

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const { act, key, step } = b.dataset;
  if (act === 'menu') return void ($('#panel').hidden = !$('#panel').hidden);
  if (act === 'locate') {
    if (map) map.setView(pos || CENTER, pos ? 16 : 14);
    else toast('Карта завантажується…');
    return;
  }
  if (act === 'logout') {
    if (current()) return toast('Спершу завершіть доставку');
    localStorage.removeItem('cgc_me'); return location.reload();
  }
  b.disabled = true;
  await run(async () => {
    if (act === 'online') {
      await req('/couriers/' + me.id, 'PATCH', { online: !me.online });
      me.online = !me.online; save();
      $('#panel').hidden = true;
    }
    if (act === 'claim' && !current()) {
      const ok = await tx('/orders/' + key, (o) => (!o.courierId && FEED.includes(o.status) ? { ...o, courierId: me.id, courierName: me.name, courierPhone: formatPhone(me.phone), courierTransport: me.transport || '', courierPay: PAY, courierStage: 'assigned' } : null));
      if (!ok) toast('Це замовлення вже забрали');
      else sendLocation();
    }
    if (act === 'step') {
      const stage = STEPS[step][0], before = step === '0' ? '' : STEPS[step - 1][0];
      const o = await req('/orders/' + key);
      const ok = o && o.courierId === me.id && !['delivered', 'cancelled'].includes(o.status) && (step === '0' ? ['', 'assigned'] : [before]).includes(o.courierStage || '') && (step !== '1' || o.kitchenReady === true);
      if (ok && stage === 'delivered') await req('/orders/' + key + '/courierLocation', 'DELETE');
      if (ok) await req('/orders/' + key, 'PATCH', { courierStage: stage, ...(stage === 'delivered' ? { status: 'delivered', deliveredAt: Date.now() } : {}) });
      if (!ok) toast('Статус змінився. Перевірте замовлення.');
    }
  });
  b.disabled = false;
  render(true);
  if (reload) reload();
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js?v=8').then((r) => r.update().catch(() => {})).catch(() => {});
}
if (me) start(); else login();
