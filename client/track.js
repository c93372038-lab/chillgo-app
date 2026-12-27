/* Відстеження замовлення: track.html?order=КЛЮЧ_З_/orders */
const DB = 'https://chill-go-4efcf-default-rtdb.firebaseio.com';
const key = new URLSearchParams(location.search).get('order');
const el = (id) => document.getElementById(id);
const map = window.L && L.map('map').setView([50.6199, 26.2516], 14);
if (map) addBasemap(map);
let places = false, rider, chat, latest;
const points = [];
const marker = (point, emoji, label, cls = '') => L.marker(point, { title: label, icon: L.divIcon({ className: 'pin ' + cls, html: emoji, iconSize: [44, 44] }) }).addTo(map);
const fit = () => points.length && map.fitBounds(points, { padding: [50, 50], maxZoom: 16 });

async function geocode(address) {
  if (!address) return null;
  const street = address.split(/,?\s*(кв|під)/i)[0], store = 'cg_geo_' + street;
  try {
    const saved = localStorage.getItem(store);
    if (saved) return JSON.parse(saved);
    const [hit] = await (await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&viewbox=26.15,50.67,26.36,50.57&bounded=1&q=' + encodeURIComponent(street + ', Рівне'))).json();
    if (!hit) return null;
    const point = [+hit.lat, +hit.lon];
    localStorage.setItem(store, JSON.stringify(point));
    return point;
  } catch { return null; }
}
async function showPlaces(o) {
  places = true;
  let venue = {};
  try { venue = (await (await fetch(DB + '/venues/' + encodeURIComponent(o.venueId) + '.json')).json()) || {}; } catch {}
  const real = venue.lat && !(venue.lat === 50.6199 && venue.lng === 26.2516);
  const from = real ? [venue.lat, venue.lng] : await geocode(o.venueAddress || venue.address);
  const to = await geocode(o.customerAddress || o.customer?.address);
  if (from) { marker(from, '🏪', 'Заклад'); points.push(from); }
  if (to) { marker(to, '🏠', 'Ваша адреса'); points.push(to); }
  if (rider) points.push(rider.getLatLng());
  fit();
}
function update() {
  const o = latest, spot = o.courierLocation, done = ['delivered', 'cancelled'].includes(o.status);
  if (o.courierId && !chat) { el('chat').hidden = false; chat = ChillGoChat.attach(key, 'customer', el('chat')); }
  const age = spot ? Math.round((Date.now() - spot.updatedAt) / 1000) : 0;
  el('info').textContent = done ? '' : !o.courierId ? 'Кур’єра ще не призначено'
    : 'Кур’єр: ' + (o.courierName || '') + (!spot ? '. Чекаємо на його позицію' : age > 30 ? `. Позиція оновлювалась ${age < 90 ? age + ' с' : Math.round(age / 60) + ' хв'} тому` : '');
  if (!map) return;
  if (!spot || done) { rider?.remove(); rider = undefined; return; }
  const at = [spot.lat, spot.lng];
  if (rider) rider.setLatLng(at);
  else { rider = marker(at, '🛵', 'Кур’єр', 'rider'); points.push(at); fit(); }
  if (!map.getBounds().contains(at)) map.panTo(at);
}
let lastText, me;
async function notifyStatus(body) {
  if (!('serviceWorker' in navigator) || window.Notification?.permission !== 'granted') return;
  const reg = await navigator.serviceWorker.ready;
  reg.showNotification('ChillGo: статус замовлення', { body, tag: 'status-' + key, renotify: true, icon: 'icon-192.png', data: location.href });
}
/* мітка клієнта на карті після стартового екрана дозволів */
addEventListener('chill-ready', () => map && navigator.geolocation?.watchPosition((p) => {
  const at = [p.coords.latitude, p.coords.longitude];
  if (me) me.setLatLng(at); else me = marker(at, '📍', 'Ви тут');
}, () => {}), { once: true });
if (!key) el('status').textContent = 'Замовлення не вказано';
else {
  ChillGoOrder.watch(key, (text, order) => {
    if (lastText !== undefined && text !== lastText) notifyStatus(text);
    lastText = text;
    latest = order;
    el('status').textContent = text;
    if (map && !places) showPlaces(order);
    update();
  });
  setInterval(() => latest && update(), 10000);
}
