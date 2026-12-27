const DB = 'https://chill-go-4efcf-default-rtdb.firebaseio.com';
const PAY = 45;
const $ = (s) => document.querySelector(s);
const NAMES = { awaiting_payment: 'Чекає оплати', new: 'Чекає оплати', paid_new: 'Оплачено', cooking: 'Готується', ready_for_pickup: 'Готове', delivered: 'Доставлено', cancelled: 'Скасовано' };
const STAGES = { arrived_at_venue: 'Кур’єр у закладі', picked_up: 'Кур’єр забрав', arrived_at_client: 'Кур’єр у клієнта', delivered: 'Доставив' };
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
function toast(text) { $('#toast').textContent = text; setTimeout(() => ($('#toast').textContent = ''), 4000); }
async function run(fn) { try { await fn(); } catch (e) { toast('Не вдалося. Перевірте інтернет і повторіть. ' + e.message); } }
const tel = (p) => 'tel:' + String(p || '').replace(/[^+\d]/g, '');
/* +380671234567 → +380 67 123 45 67; інші формати лишаємо без змін */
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
      await cb(Object.entries(raw).filter(([k, o]) => /^[\w-]+$/.test(k) && o).map(([k, o]) => ({ ...clean(o), courierLocation: undefined, key: k })).sort((a, b) => b.createdAt - a.createdAt));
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
document.addEventListener('pointerdown', () => { audio = audio || new AudioContext(); audio.resume(); });
function chime() {
  if (!audio) return;
  [660, 880, 660].forEach((f, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.25;
    o.frequency.value = f; g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + 0.4);
  });
}

/* ---------- Кур’єр ---------- */
let me = null, orders = [], venues = {}, shown = '', reload;
try { me = JSON.parse(localStorage.getItem('cgc_me')); } catch { me = null; }
const save = () => localStorage.setItem('cgc_me', JSON.stringify(me));
const STEPS = [['arrived_at_venue', '📍 Прибув до закладу'], ['picked_up', '🛍️ Забрав замовлення із закладу'], ['arrived_at_client', '🏠 На місці біля клієнта'], ['delivered', '✅ Замовлення доставлено']];
const FEED = ['cooking', 'ready_for_pickup'];
let announced = '';
const q = (a) => encodeURIComponent(a + ', Рівне');
const earned = () => orders.filter((o) => o.courierId === me.id && o.status === 'delivered' && new Date(o.deliveredAt).toDateString() === new Date().toDateString()).reduce((s, o) => s + (+o.courierPay || PAY), 0);
const current = () => orders.find((o) => o.courierId === me.id && !['delivered', 'cancelled'].includes(o.status));

function login() {
  $('#app').innerHTML = `<form class="card stack" data-form="login"><h1>ChillGo Courier</h1>
    <label>Ім’я<input name="name" required></label>
    <label>Телефон<input name="phone" type="tel" value="+380" pattern="\\+380[0-9]{9}" required></label>
    <label>Транспорт<select name="transport"><option>Вело</option><option>Мото</option><option>Авто</option></select></label>
    <div class="demo">Демо: SMS не надсилається. Ваш код <b>1234</b></div>
    <label>Код<input name="code" inputmode="numeric" maxlength="4" required></label>
    <button class="pri big">Увійти</button></form>`;
}
const CENTER = [50.6199, 26.2516];
const PRESETS = ['Вже виїжджаю до вас', 'Я на місці біля під’їзду', 'Підкажіть код домофону?'];
let gpsTimer, map, mapKey, chat, watchId, pos, dot, pin, line, destKey = '', dest = null;
const onlineButton = () => `<button class="live ${me.online ? '' : 'off'}" data-act="online" role="switch" aria-checked="${!!me.online}">${me.online ? 'На лінії' : 'Вийти на лінію'}</button>`;

function render(force) {
  if (!me) return;
  const o = current();
  const sig = JSON.stringify([me, earned(), o || (me.online && orders.filter((x) => FEED.includes(x.status) && !x.courierId))]);
  if (sig === shown && !force) return;
  shown = sig;
  if (o) { if (mapKey !== o.key) openMap(o); return update(o); }
  closeMap();
  const feed = me.online ? orders.filter((x) => FEED.includes(x.status) && !x.courierId) : [];
  $('#app').innerHTML = `<header class="row"><div class="grow"><b>${me.name}</b><div>Сьогодні: ${earned()} ₴</div></div>${onlineButton()}<button class="ghost" data-act="logout">Вийти</button></header>
    <main class="stack">${feed.map((x) => { const v = venues[x.venueId] || {}; return `<article class="ticket"><div class="row"><b class="grow">${v.name || 'Заклад'}</b><span class="num">${PAY} ₴</span></div>
    <div>Забрати: ${v.address || ''}<br>Доставити: ${x.customer?.address || ''}</div><span class="mut">${x.kitchenReady ? 'Замовлення готове ✓' : 'Замовлення готується'}</span>
    <button class="pri big" data-act="claim" data-key="${x.key}">Прийняти доставку →</button></article>`; }).join('') || `<p class="mut">${me.online ? 'Вільних замовлень поки немає.' : 'Ви не на лінії. Увімкніть перемикач, щоб бачити замовлення.'}</p>`}</main>`;
}
function openMap(o) {
  closeMap();
  mapKey = o.key;
  $('#app').innerHTML = `<div id="map"></div>
    <button class="fab menu" data-act="menu" aria-label="Меню">☰</button><div id="panel" class="ticket" hidden></div>
    <div class="side"><a id="nav" class="fab" target="_blank" rel="noopener" aria-label="Навігація в Google Maps">📍</a>
    <button id="chatbtn" class="fab chat" aria-label="Чат з клієнтом"><svg width="28" height="28" viewBox="0 0 24 24" fill="#fff"><path d="M12 3C6.5 3 2 6.6 2 11c0 2.4 1.3 4.500 3.400 6L4 21l4.600-2.400c1.100.300 2.200.400 3.400.400 5.500 0 10-3.600 10-8S17.500 3 12 3z"/></svg></button></div>
    <div id="sheet"><button class="fab gps" data-act="locate" aria-label="Моє місце">◎</button><div id="sheetbody" class="stack"></div></div>`;
  chat = ChillGoChat.attach(o.key, 'courier', $('#chatbtn'), PRESETS);
  if (window.L) {
    map = L.map('map', { zoomControl: false }).setView(CENTER, 14);
    addBasemap(map);
    map.attributionControl.setPosition('topleft');
    setTimeout(() => map && map.invalidateSize(), 120);
  } else toast('Карта не завантажилась. Навігація та кнопки працюють.');
  gpsTimer = setInterval(sendLocation, 4500);
  watchId = navigator.geolocation?.watchPosition((p) => {
    const first = !pos;
    pos = [p.coords.latitude, p.coords.longitude];
    if (first) sendLocation();
    drawRoute(first);
  }, () => toast('Немає доступу до GPS. Дозвольте геолокацію.'), { enableHighAccuracy: true, maximumAge: 5000 });
}
function closeMap() {
  if (!mapKey) return;
  clearInterval(gpsTimer); chat.stop(); map?.remove();
  if (watchId !== undefined) navigator.geolocation.clearWatch(watchId);
  map = mapKey = dot = pin = line = dest = pos = undefined; destKey = '';
}
function update(o) {
  const v = venues[o.venueId] || {}, c = o.customer || {};
  const toClient = ['picked_up', 'arrived_at_client'].includes(o.courierStage);
  const step = Math.max(0, STEPS.findIndex(([s]) => s === o.courierStage) + 1);
  const name = toClient ? c.name : v.name, address = (toClient ? o.customerAddress || c.address : o.venueAddress || v.address) || '', phone = toClient ? c.phone : v.phone;
  const otherLabel = toClient ? 'Заклад' : 'Клієнт', otherPhone = toClient ? v.phone : c.phone;
  const mode = { Вело: 'bicycling', Мото: 'two-wheeler', Авто: 'driving' }[me.transport] || 'driving';
  const targetCoord = toClient ? (c.lat && c.lng ? { lat: +c.lat, lng: +c.lng } : null) : (realPoint(v) ? v : null);
  const href = navUrl(address, targetCoord, mode), nav = $('#nav');
  if (href) nav.href = href; else nav.removeAttribute('href');
  nav.onclick = href ? null : () => toast('У замовленні немає адреси');
  const locked = step === 1 && o.kitchenReady !== true;
  $('#panel').innerHTML = `<b>${me.name}</b><div>Сьогодні: ${earned()} ₴</div>${onlineButton()}`;
  $('#sheetbody').innerHTML = `<div class="row"><span class="badge ${o.kitchenReady ? 'ready' : ''}" role="status">${o.kitchenReady ? 'Замовлення готове ✓' : 'Замовлення готується'}</span><span class="mut">№${o.id || o.key}${o.payment === 'cash' ? ` · 💵 ${o.total} ₴` : ' · оплачено'}</span></div>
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
  if (pos) dot = dot ? dot.setLatLng(pos) : L.circleMarker(pos, { radius: 9, color: '#fff', weight: 3, fillColor: '#1e90ff', fillOpacity: 1 }).addTo(map);
  if (pos && dest) line = line ? line.setLatLngs([pos, dest]) : L.polyline([pos, dest], { color: '#00a86b', weight: 5 }).addTo(map);
  const points = [pos, dest].filter(Boolean);
  if (fit && points.length) map.fitBounds(points, { paddingTopLeft: [50, 90], paddingBottomRight: [90, ($('#sheet')?.offsetHeight || 220) + 40], maxZoom: 16 });
}
/* Координати закладу беремо, лише якщо це справжня точка в Рівному, а не типовий центр міста */
const realPoint = (v) => v && Math.abs(v.lat - CENTER[0]) < 0.06 && Math.abs(v.lng - CENTER[1]) < 0.1 && !(v.lat === CENTER[0] && v.lng === CENTER[1]);
function navUrl(address, point, mode) {
  const to = point && realPoint(point) ? `${point.lat},${point.lng}`
    : address ? encodeURIComponent(address + (address.includes('Рівне') ? ', Україна' : ', Рівне, Україна')) : '';
  return to && `https://www.google.com/maps/dir/?api=1&destination=${to}&travelmode=${mode}&dir_action=navigate`;
}
function sendLocation() {
  if (pos && mapKey) req('/orders/' + mapKey + '/courierLocation', 'PUT', { lat: pos[0], lng: pos[1], updatedAt: Date.now() }).catch(() => {});
}
function start() {
  render(true);
  reload = watchOrders(async (list) => {
    if (list.some((o) => !venues[o.venueId])) venues = await loadVenues();
    orders = list; render();
    const o = current();
    /* замовлення, прийняте ще до появи courierPhone */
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
  if (act === 'locate') return void (pos && map ? map.setView(pos, 16) : toast('GPS ще не визначено'));
  if (act === 'logout') {
    if (current()) return toast('Спершу завершіть доставку');
    localStorage.removeItem('cgc_me'); return location.reload();
  }
  b.disabled = true;
  await run(async () => {
    if (act === 'online') {
      await req('/couriers/' + me.id, 'PATCH', { online: !me.online });
      me.online = !me.online; save();
    }
    if (act === 'claim' && !current()) {
      const ok = await tx('/orders/' + key, (o) => (!o.courierId && FEED.includes(o.status) ? { ...o, courierId: me.id, courierName: me.name, courierPhone: formatPhone(me.phone), courierTransport: me.transport || '', courierPay: PAY, courierStage: 'assigned' } : null));
      if (!ok) toast('Це замовлення вже забрали');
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
  reload();
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
if (me) start(); else login();
