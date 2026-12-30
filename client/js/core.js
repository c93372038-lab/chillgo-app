/* ============================================================
   ChillGo · Рівне — спільне ядро для всіх додатків
   (іконки, дані, сховище з живою синхронізацією, диспетчер, карта)
   ============================================================ */
(function () {
  'use strict';

  /* ============================================================
     CLOUD SYNC (Firebase Realtime Database)
     Щоб увімкнути синхронізацію між різними телефонами та планшетами:
     1. Створіть безкоштовний проєкт у Firebase Console → Realtime Database
     2. У розділі Rules (для демо) увімкніть: { "rules": { ".read": true, ".write": true } }
     3. Вставте ваш databaseURL нижче (напр. 'https://my-app-default-rtdb.europe-west1.firebasedatabase.app')
     Або відкрийте додаток із параметром: ?db=https://ВАШ-URL
     Якщо поле порожнє — працює резервна локальна синхронізація (localStorage + BroadcastChannel).
     ============================================================ */
  const FIREBASE_CONFIG = {
    enabled: true,
    databaseURL: '',
    path: 'shvydko_eco_state_v1'
  };

  const A = (typeof window !== 'undefined' && (window.__ASSETS__ || (function () { try { return window.parent && window.parent !== window ? window.parent.__ASSETS__ : null; } catch (e) { return null; } })())) || null;

  /* ---------- Іконки (Lucide, inline SVG) ---------- */
  const ICONS = {
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    bike: '<circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>',
    car: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
    bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    minus: '<path d="M5 12h14"/>',
    left: '<path d="m15 18-6-6 6-6"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    checkc: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>',
    chat: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    pizza: '<path d="M12 22 3 6a18 18 0 0 1 18 0z"/><circle cx="10" cy="9" r="1"/><circle cx="14.5" cy="11" r="1"/><circle cx="12" cy="15.5" r="1"/>',
    burger: '<path d="M4 11a8 6 0 0 1 16 0z"/><path d="M3 15h18"/><path d="M4 19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1H4z"/>',
    fish: '<path d="M6.5 12c.94-3.46 4.94-6 8.5-6 3.56 0 6.06 2.54 7 6-.94 3.47-3.44 6-7 6s-7.56-2.53-8.5-6Z"/><path d="M18 12v.5"/><path d="M16 17.93a9.77 9.77 0 0 1 0-11.86"/><path d="M7 10.67C7 8 5.58 5.97 2.73 5.5c-1 1.5-1 5 .23 6.5-1.24 1.5-1.24 5-.23 6.5C5.58 18.03 7 16 7 13.33"/>',
    cake: '<path d="M3 20h18v-6a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3z"/><path d="M12 11V7"/><path d="M12 4v1"/>',
    soda: '<path d="m6 8 1.75 12.28a2 2 0 0 0 2 1.72h4.54a2 2 0 0 0 2-1.72L18 8"/><path d="M5 8h14"/><path d="M7 15a6.47 6.47 0 0 1 5 0 6.47 6.47 0 0 0 5 0"/><path d="m12 8 1-6h2"/>',
    store: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    power: '<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/>',
    pause: '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
    nav: '<polygon points="3 11 22 2 13 21 11 13 3 11"/>',
    wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    package: '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
    timer: '<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>',
    image: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
    percent: '<line x1="19" x2="5" y1="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
    card: '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>',
    cash: '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
    route: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
    zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
    reset: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
    map: '<polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" x2="9" y1="3" y2="18"/><line x1="15" x2="15" y1="6" y2="21"/>',
    grid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    coffee: '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/><path d="M6 2v2"/>',
    list: '<line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/>',
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>'
  };
  function icon(name, size, cls) {
    const s = size || 20;
    return '<svg class="ico ' + (cls || '') + '" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  }

  /* ---------- Ресурси ---------- */
  const FOOD_KEYS = ['burger', 'burger_fries', 'pizza', 'pizza2', 'dragon', 'sushi', 'poke', 'ramen', 'croissant', 'coffee', 'iced_coffee', 'hero'];
  function foodImg(key) {
    if (!key || typeof key !== 'string') return 'assets/food/hero.jpg';
    if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(key)) return key;
    if (/^https:\/\//.test(key)) return key;
    if (/^[a-z0-9_]+$/.test(key)) {
      if (A && A.food && A.food[key]) return A.food[key];
      return 'assets/food/' + key + '.jpg';
    }
    return 'assets/food/hero.jpg';
  }
  function mapUrl(k) {
    if (A && A.maps && A.maps[k]) return A.maps[k];
    return 'assets/maps/' + k + '.webp';
  }

  /* ---------- Утиліти ---------- */
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function money(n) {
    const v = Math.round(n * 100) / 100;
    return (Number.isInteger(v) ? String(v) : v.toFixed(2).replace('.', ',')) + ' ₴';
  }
  function hhmm(ts) {
    const d = new Date(ts);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function mmss(sec) {
    sec = Math.max(0, Math.round(sec));
    return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
  }
  function haversine(a, b) {
    const R = 6371, rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
    const q = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(q));
  }
  function inPolygon(pt, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].lng, yi = poly[i].lat, xj = poly[j].lng, yj = poly[j].lat;
      const hit = ((yi > pt.lat) !== (yj > pt.lat)) && (pt.lng < (xj - xi) * (pt.lat - yi) / (yj - yi) + xi);
      if (hit) inside = !inside;
    }
    return inside;
  }
  const SPEED = { bike: 20, scooter: 29, car: 34 };
  const TRANSPORT_NAME = { bike: 'Велосипед', scooter: 'Скутер', car: 'Авто' };
  function routeKm(a, b) { return haversine(a, b) * 1.25; }
  function routeMin(a, b, transport) { return Math.max(2, Math.round(routeKm(a, b) / (SPEED[transport] || 20) * 60)); }
  function uid(p) { return p + Math.random().toString(36).slice(2, 8); }

  /* ---------- Початкові дані (Рівне) ---------- */
  const CENTER = { lat: 50.6199, lng: 26.2516 };
  const CATEGORIES = [
    { id: 'pizza', name: 'Піца', icon: 'pizza' },
    { id: 'burger', name: 'Бургери', icon: 'burger' },
    { id: 'sushi', name: 'Суші', icon: 'fish' },
    { id: 'dessert', name: 'Десерти', icon: 'cake' },
    { id: 'drinks', name: 'Напої', icon: 'soda' }
  ];
  const ADDRESSES = [];
  const DEFAULT_ZONE = [
    { lat: 50.6388, lng: 26.1975 }, { lat: 50.6410, lng: 26.2450 }, { lat: 50.6395, lng: 26.2845 },
    { lat: 50.6295, lng: 26.2980 }, { lat: 50.6145, lng: 26.3045 }, { lat: 50.5988, lng: 26.2965 },
    { lat: 50.5910, lng: 26.2695 }, { lat: 50.5985, lng: 26.2435 }, { lat: 50.6065, lng: 26.2125 },
    { lat: 50.6225, lng: 26.1990 }
  ];
  const PROMOS = [
    { id: 'p1', title: 'Безкоштовна доставка', text: 'з Fortissimo на замовлення від 400 ₴', img: 'pizza2', color: 'linear-gradient(120deg,#FF8A00,#FFC244)' },
    { id: 'p2', title: '−20% на перше замовлення', text: 'Промокод ПЕРШИЙ', img: 'sushi', color: 'linear-gradient(120deg,#059669,#34D399)' },
    { id: 'p3', title: 'Кава у подарунок', text: 'до десертів у Кава Точка', img: 'coffee', color: 'linear-gradient(120deg,#7C4A21,#C98B4A)' }
  ];

  function dish(id, name, desc, price, photo, cat) {
    return { id: id, name: name, desc: desc, price: price, photo: photo, cat: cat || 'Основні', stock: true };
  }
  function seedState() {
    return {
      rev: 1,
      seq: 1040,
      zone: { poly: DEFAULT_ZONE.map((p) => ({ lat: p.lat, lng: p.lng })), mult: 1.5 },
      venues: [
        {
          id: 'v1', name: 'Fortissimo Pizza', cats: ['pizza'], address: 'вул. 16-го Липня, 7а', lat: 50.6196, lng: 26.2498,
          photo: 'pizza2', rating: 4.8, reviews: 412, eta: '25–35', fee: 39, phone: '+380 67 111 22 33', ownerPhone: '+380671112233',
          desc: 'Неаполітанська піца на заквасці, дров’яна піч', status: 'approved', work: 'open', reason: '',
          menu: [
            dish('d1', 'Маргарита 32 см', 'Томати San Marzano, моцарела, базилік', 189, 'pizza', 'Піца'),
            dish('d2', 'Бурата та базилік', 'Бурата, чері, песто, оливкова олія', 259, 'pizza2', 'Піца'),
            dish('d3', 'Чотири сири', 'Моцарела, горгонзола, пармезан, фонтіна', 239, 'pizza', 'Піца'),
            dish('d4', 'Айс-лате', 'Холодна кава з молоком і льодом', 89, 'iced_coffee', 'Напої')
          ]
        },
        {
          id: 'v2', name: 'Magnas Burger', cats: ['burger'], address: 'вул. Київська, 44', lat: 50.6184, lng: 26.2712,
          photo: 'burger_fries', rating: 4.7, reviews: 268, eta: '20–30', fee: 35, phone: '+380 50 222 33 44', ownerPhone: '+380502223344',
          desc: 'Смеш-бургери з мармуровою яловичиною', status: 'approved', work: 'open', reason: '',
          menu: [
            dish('d5', 'Смеш-бургер подвійний', 'Дві котлети, чедар, огірок, фірмовий соус', 189, 'burger', 'Бургери'),
            dish('d6', 'Чізбургер + фрі', 'Яловича котлета, томат, салат, картопля фрі', 219, 'burger_fries', 'Бургери'),
            dish('d7', 'Айс-лате', 'Холодна кава з молоком і льодом', 85, 'iced_coffee', 'Напої')
          ]
        },
        {
          id: 'v3', name: 'Суші Лаб', cats: ['sushi'], address: 'вул. Грушевського, 18', lat: 50.6258, lng: 26.2636,
          photo: 'sushi', rating: 4.9, reviews: 530, eta: '30–40', fee: 45, phone: '+380 63 333 44 55', ownerPhone: '+380633334455',
          desc: 'Роли, поке та рамен від шефа', status: 'approved', work: 'open', reason: '',
          menu: [
            dish('d8', 'Філадельфія з лососем', '8 шт: лосось, вершковий сир, авокадо', 289, 'sushi', 'Роли'),
            dish('d9', 'Дракон-рол', '8 шт: вугор, огірок, унагі-соус', 259, 'dragon', 'Роли'),
            dish('d10', 'Поке з лососем', 'Рис, лосось, едамаме, авокадо, манго', 239, 'poke', 'Боули'),
            dish('d11', 'Рамен тонкоцу', 'Свинячий бульйон, чашу, яйце, нори', 249, 'ramen', 'Гаряче')
          ]
        },
        {
          id: 'v4', name: 'Кава Точка', cats: ['dessert', 'drinks'], address: 'просп. Миру, 5', lat: 50.6215, lng: 26.2585,
          photo: 'croissant', rating: 4.6, reviews: 187, eta: '15–25', fee: 29, phone: '+380 96 444 55 66', ownerPhone: '+380964445566',
          desc: 'Свіжа випічка та спешелті кава', status: 'approved', work: 'open', reason: '',
          menu: [
            dish('d12', 'Фісташковий круасан', 'Масляний круасан з фісташковим кремом', 129, 'croissant', 'Десерти'),
            dish('d13', 'Капучино 300 мл', 'Подвійний еспресо та молочна піна', 75, 'coffee', 'Напої'),
            dish('d14', 'Айс-лате', 'Холодна кава з молоком і льодом', 95, 'iced_coffee', 'Напої')
          ]
        },
        {
          id: 'v5', name: 'Рівне Круасан & Кава', cats: ['dessert', 'drinks'], address: 'просп. Миру, 12', lat: 50.6224, lng: 26.2568,
          photo: 'coffee', rating: 0, reviews: 0, eta: '20–30', fee: 29, phone: '+380 93 555 66 77', ownerPhone: '+380935556677',
          desc: 'Нова кав’ярня — очікує модерації', status: 'pending', work: 'closed', reason: '', menu: []
        }
      ],
      couriers: [
        { id: 'c1', name: 'Дмитро Коваль', phone: '+380 67 700 11 22', transport: 'bike', lat: 50.6272, lng: 26.2695, online: true, balance: 0, trips: 0, rating: 4.9 },
        { id: 'c2', name: 'Павло Мельник', phone: '+380 50 700 33 44', transport: 'scooter', lat: 50.6140, lng: 26.2455, online: true, balance: 0, trips: 0, rating: 4.8 },
        { id: 'c3', name: 'Олена Шевчук', phone: '+380 63 700 55 66', transport: 'car', lat: 50.5690, lng: 26.2585, online: false, balance: 0, trips: 0, rating: 5.0 }
      ],
      orders: []
    };
  }

  /* ---------- Сховище + жива синхронізація (Local + Firebase Cloud) ---------- */
  const LS_KEY = 'shvydko_eco_state_v1';
  const LS_FB_KEY = 'shvydko_fb_url_v1';
  const CH_NAME = 'shvydko_eco_sync_v1';
  const Store = (function () {
    let cache = null;
    let memory = null;
    const listeners = [];
    let channel = null;
    try { channel = new BroadcastChannel(CH_NAME); } catch (e) { channel = null; }

    function normalizeDbUrl(u) {
      return String(u || '').trim().replace(/\/+$/, '');
    }
    function resolveDbUrl() {
      if (!FIREBASE_CONFIG.enabled) return '';
      try {
        const qp = new URLSearchParams(location.search).get('db');
        if (qp) {
          const clean = normalizeDbUrl(qp);
          if (/^https?:\/\//.test(clean)) {
            try { localStorage.setItem(LS_FB_KEY, clean); } catch (e) { /* ignore */ }
            return clean;
          }
        }
      } catch (e) { /* ignore */ }
      if (typeof window !== 'undefined' && window.__FIREBASE_DB_URL__) {
        return normalizeDbUrl(window.__FIREBASE_DB_URL__);
      }
      try {
        const saved = localStorage.getItem(LS_FB_KEY);
        if (saved && /^https?:\/\//.test(saved)) return normalizeDbUrl(saved);
      } catch (e) { /* ignore */ }
      if (FIREBASE_CONFIG.databaseURL) return normalizeDbUrl(FIREBASE_CONFIG.databaseURL);
      return '';
    }

    let dbUrl = resolveDbUrl();
    let cloudState = dbUrl ? 'connecting' : 'local';
    let es = null;
    let pushTimer = null;
    let pendingJson = null;
    let lastPushedRev = -1;

    function endpoint() {
      return dbUrl ? dbUrl + '/' + encodeURIComponent(FIREBASE_CONFIG.path || LS_KEY) + '.json' : '';
    }

    function readRaw() {
      try { const r = localStorage.getItem(LS_KEY); if (r) return r; } catch (e) { /* ignore */ }
      return memory;
    }
    function writeRaw(json) {
      memory = json;
      try { localStorage.setItem(LS_KEY, json); } catch (e) { /* ignore */ }
    }
    function load() {
      const raw = readRaw();
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (!cache || parsed.rev >= cache.rev) cache = parsed;
          return cache;
        } catch (e) { /* ignore */ }
      }
      if (!cache) { cache = seedState(); writeRaw(JSON.stringify(cache)); }
      return cache;
    }
    function notify() { listeners.slice().forEach((cb) => { try { cb(cache); } catch (e) { console.error(e); } }); }
    function broadcast(json) {
      if (channel) { try { channel.postMessage(json); } catch (e) { /* ignore */ } }
      try { if (window.parent && window.parent !== window) window.parent.postMessage({ eco: 1, state: json }, '*'); } catch (e) { /* ignore */ }
    }
    function fix(s) {
      const seed = seedState();
      Object.keys(seed).forEach((k) => { if (Array.isArray(seed[k]) && !s[k]) s[k] = []; });
      s.orders = s.orders || [];
      s.orders.forEach((o) => { o.items = o.items || []; });
      (s.venues || []).forEach((v) => { v.menu = v.menu || []; });
    }
    function receive(json, forceCloud) {
      try {
        const parsed = typeof json === 'string' ? JSON.parse(json) : json;
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.venues)) return;
        const incomingRev = Number(parsed.rev) || 0;
        if (!forceCloud && cache && incomingRev <= (cache.rev || 0)) return;
        if (forceCloud && incomingRev === lastPushedRev) return;
        fix(parsed);
        cache = parsed;
        const str = JSON.stringify(parsed);
        writeRaw(str);
        if (forceCloud) broadcast(str);
        notify();
      } catch (e) { /* ignore */ }
    }

    function flushCloud() {
      pushTimer = null;
      if (!dbUrl || !pendingJson) return;
      const body = pendingJson;
      pendingJson = null;
      try {
        const parsed = JSON.parse(body);
        lastPushedRev = Number(parsed.rev) || 0;
      } catch (e) { /* ignore */ }
      fetch(endpoint(), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: body
      }).then((res) => {
        if (res && res.ok) cloudState = 'connected';
        else cloudState = 'error';
      }).catch(() => {
        cloudState = 'error';
      });
    }
    function scheduleCloudPush(json) {
      if (!dbUrl) return;
      pendingJson = json;
      if (!pushTimer) pushTimer = setTimeout(flushCloud, 120);
    }

    function connectCloud() {
      if (es) { try { es.close(); } catch (e) { /* ignore */ } es = null; }
      if (!dbUrl || typeof EventSource === 'undefined') {
        cloudState = 'local';
        return;
      }
      cloudState = 'connecting';
      try {
        es = new EventSource(endpoint());
        const handleEvent = (ev) => {
          cloudState = 'connected';
          try {
            const msg = JSON.parse(ev.data);
            if (!msg) return;
            if (msg.path === '/') {
              if (msg.data === null) {
                // Порожня база — ініціалізуємо початковим станом
                scheduleCloudPush(JSON.stringify(load()));
              } else if (msg.data && typeof msg.data === 'object') {
                receive(msg.data, true);
              }
            }
          } catch (e) { /* ignore */ }
        };
        es.addEventListener('put', handleEvent);
        es.addEventListener('patch', () => {
          fetch(endpoint()).then((r) => r.json()).then((data) => {
            if (data) receive(data, true);
          }).catch(() => {});
        });
        es.onopen = () => { cloudState = 'connected'; };
        es.onerror = () => { cloudState = 'error'; };
      } catch (e) {
        cloudState = 'error';
      }
    }

    if (channel) channel.onmessage = (e) => receive(e.data, false);
    window.addEventListener('storage', (e) => { if (e.key === LS_KEY && e.newValue) receive(e.newValue, false); });
    window.addEventListener('message', (e) => { if (e.data && e.data.eco === 1 && typeof e.data.state === 'string') receive(e.data.state, false); });

    if (dbUrl) {
      connectCloud();
    }

    return {
      get() { return load(); },
      update(fn) {
        const s = JSON.parse(JSON.stringify(load()));
        if (fn(s) === false) return cache;
        s.rev = (cache.rev || 0) + 1;
        cache = s;
        const json = JSON.stringify(s);
        writeRaw(json);
        broadcast(json);
        scheduleCloudPush(json);
        notify();
        return s;
      },
      reset() {
        const s = seedState();
        s.rev = ((cache && cache.rev) || 0) + 1000;
        cache = s;
        const json = JSON.stringify(s);
        writeRaw(json);
        broadcast(json);
        scheduleCloudPush(json);
        notify();
      },
      subscribe(cb) { listeners.push(cb); },
      cloudStatus() { return cloudState; },
      getCloudUrl() { return dbUrl; },
      setCloudUrl(url) {
        dbUrl = normalizeDbUrl(url);
        try {
          if (dbUrl) localStorage.setItem(LS_FB_KEY, dbUrl);
          else localStorage.removeItem(LS_FB_KEY);
        } catch (e) { /* ignore */ }
        connectCloud();
      }
    };
  })();

  /* ---------- Диспетчер і тариф ---------- */
  const TARIFF = { base: 45, perKm: 14, maxMult: 2.2 }; // тимчасовий тариф — буде змінено власником
  const OFFER_TTL = 45000;
  const Dispatch = {
    earn(state, km) {
      const mult = Math.min(TARIFF.maxMult, state.zone.mult || 1);
      return Math.round((TARIFF.base + TARIFF.perKm * km) * mult * 100) / 100;
    },
    isBusy(state, courierId) {
      return state.orders.some((o) => o.courierId === courierId && o.status !== 'delivered' && o.status !== 'rejected' && o.status !== 'cancelled');
    },
    inZone(state, pt) { return inPolygon(pt, state.zone.poly); },
    venueOf(state, order) { return state.venues.find((v) => v.id === order.venueId); },
    candidates(state, order) {
      const venue = this.venueOf(state, order);
      const declined = (order.declined || []);
      return state.couriers
        .filter((c) => c.online && !declined.includes(c.id) && !this.isBusy(state, c.id) && this.inZone(state, c))
        .map((c) => ({ c: c, dist: haversine(c, venue) }))
        .sort((a, b) => a.dist - b.dist);
    },
    /* Повертає true, якщо стан змінився */
    run(state) {
      let changed = false;
      const now = Date.now();
      state.orders.forEach((o) => {
        if (o.send) return;
        if ((o.status !== 'cooking' && o.status !== 'ready') || o.courierId) { if (o.offer && o.courierId) { o.offer = null; changed = true; } return; }
        const venue = this.venueOf(state, o);
        if (o.offer) {
          const c = state.couriers.find((x) => x.id === o.offer.courierId);
          const invalid = !c || !c.online || !this.inZone(state, c) || this.isBusy(state, c.id);
          if (now > o.offer.expiresAt || invalid) {
            o.declined = (o.declined || []).concat([o.offer.courierId]);
            o.offer = null; changed = true;
          }
        }
        if (!o.offer) {
          let list = this.candidates(state, o);
          if (!list.length && (o.declined || []).length) { o.declined = []; list = this.candidates(state, o); }
          if (list.length) {
            const c = list[0].c;
            const toVenue = routeKm(c, venue);
            const toClient = routeKm(venue, o.customer);
            const km = toVenue + toClient;
            o.offer = {
              courierId: c.id, createdAt: now, expiresAt: now + OFFER_TTL,
              km: Math.round(km * 10) / 10, toVenueKm: Math.round(toVenue * 10) / 10, toClientKm: Math.round(toClient * 10) / 10,
              min: routeMin(c, venue, c.transport) + routeMin(venue, o.customer, c.transport) + 4,
              earn: this.earn(state, km)
            };
            changed = true;
          }
        }
      });
      return changed;
    },
    tick() {
      const s = Store.get();
      // швидка перевірка без запису, щоб не засмічувати синхронізацію
      const probe = JSON.parse(JSON.stringify(s));
      if (this.run(probe)) Store.update((st) => this.run(st));
    }
  };

  /* ---------- Стадії замовлення для клієнта ---------- */
  function etaTs(state, o) {
    const venue = state.venues.find((v) => v.id === o.venueId);
    const courier = state.couriers.find((c) => c.id === o.courierId);
    const tr = courier ? courier.transport : 'scooter';
    const ride = routeMin(venue, o.customer, tr);
    let base;
    if (o.status === 'new') base = o.createdAt + 5 * 60000 + (o.prepGuess || 20) * 60000;
    else if (o.status === 'cooking') base = o.acceptedAt + o.prepMin * 60000;
    else base = Date.now();
    if (o.status === 'delivering' || o.status === 'near') return Date.now() + routeMin(courier || venue, o.customer, tr) * 60000;
    return Math.max(base, Date.now()) + (ride + 3) * 60000;
  }

  /* ---------- Рушій векторної карти Рівного (SVG, Glovo / Bolt Food) ---------- */
  const lngWx = (lng) => (lng + 180) / 360;
  const latWy = (lat) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2; };
  const wxLng = (wx) => wx * 360 - 180;
  const wyLat = (wy) => { const n = Math.PI - 2 * Math.PI * wy; return 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))); };
  const ZMIN = 12.2, ZMAX = 16.8;
  const REF_Z = 14;
  const REF_SC = 256 * Math.pow(2, REF_Z);
  const REF_WX0 = lngWx(CENTER.lng);
  const REF_WY0 = latWy(CENTER.lat);
  const toVec = (lat, lng) => [(lngWx(lng) - REF_WX0) * REF_SC, (latWy(lat) - REF_WY0) * REF_SC];

  function getGeo() {
    if (typeof window === 'undefined') return null;
    if (window.__RIVNE_GEO__) return window.__RIVNE_GEO__;
    try { if (window.parent && window.parent !== window && window.parent.__RIVNE_GEO__) return window.parent.__RIVNE_GEO__; } catch (e) { /* ignore */ }
    return null;
  }

  let cachedVecSvg = null;
  function buildBaseVectorSvg() {
    if (cachedVecSvg !== null) return cachedVecSvg;
    const G = getGeo();
    if (!G) return '';
    function polyPath(flat) {
      let d = '';
      for (let i = 0; i < flat.length; i += 2) {
        const p = toVec(flat[i], flat[i + 1]);
        d += (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1);
      }
      return d + 'Z';
    }
    function linePath(flat) {
      let d = '';
      for (let i = 0; i < flat.length; i += 2) {
        const p = toVec(flat[i], flat[i + 1]);
        d += (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1);
      }
      return d;
    }

    let parksLight = '', parksDark = '';
    (G.parks || []).forEach((pk) => {
      if (pk[0]) parksDark += polyPath(pk[1]);
      else parksLight += polyPath(pk[1]);
    });

    let waterPoly = '';
    (G.waterPolys || []).forEach((wp) => { waterPoly += polyPath(wp); });
    let waterMain = '', waterSub = '';
    (G.waterLines || []).forEach((wl) => {
      if (wl[0]) waterMain += linePath(wl[1]);
      else waterSub += linePath(wl[1]);
    });

    let bld = '';
    (G.buildings || []).forEach((bp) => { bld += polyPath(bp); });

    let rail = '';
    (G.railways || []).forEach((rl) => { rail += linePath(rl); });

    const rPaths = ['', '', '', ''];
    (G.roads || []).forEach((rd) => {
      const t = rd[0];
      if (t >= 0 && t <= 3) rPaths[t] += linePath(rd[1]);
    });

    cachedVecSvg =
      '<g class="vl-parks">' +
      (parksLight ? '<path class="vp-light" d="' + parksLight + '"/>' : '') +
      (parksDark ? '<path class="vp-dark" d="' + parksDark + '"/>' : '') +
      '</g>' +
      '<g class="vl-water">' +
      (waterPoly ? '<path class="vw-poly" d="' + waterPoly + '"/>' : '') +
      (waterSub ? '<path class="vw-sub" d="' + waterSub + '"/>' : '') +
      (waterMain ? '<path class="vw-main" d="' + waterMain + '"/>' : '') +
      '</g>' +
      (bld ? '<path class="vl-bld" d="' + bld + '"/>' : '') +
      (rail ? '<path class="vl-rail" d="' + rail + '"/>' : '') +
      '<g class="vl-roads">' +
      (rPaths[3] ? '<path class="vr-case vr3-c" d="' + rPaths[3] + '"/><path class="vr-fill vr3-f" d="' + rPaths[3] + '"/>' : '') +
      (rPaths[2] ? '<path class="vr-case vr2-c" d="' + rPaths[2] + '"/><path class="vr-fill vr2-f" d="' + rPaths[2] + '"/>' : '') +
      (rPaths[1] ? '<path class="vr-case vr1-c" d="' + rPaths[1] + '"/><path class="vr-fill vr1-f" d="' + rPaths[1] + '"/>' : '') +
      (rPaths[0] ? '<path class="vr-case vr0-c" d="' + rPaths[0] + '"/><path class="vr-fill vr0-f" d="' + rPaths[0] + '"/>' : '') +
      '</g>';
    return cachedVecSvg;
  }

  /* Плавна крива маршруту (однакова для лінії та анімації кур’єра) */
  function routeCurve(a, b, bend) {
    if (!a || !b) return [];
    const k = bend == null ? 0.14 : bend;
    const dLat = b.lat - a.lat, dLng = b.lng - a.lng;
    const len = Math.hypot(dLat, dLng);
    if (len < 1e-5) return [{ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng }];
    const nx = -dLng / len, ny = dLat / len;
    const cLat = (a.lat + b.lat) / 2 + nx * len * k;
    const cLng = (a.lng + b.lng) / 2 + ny * len * k;
    const pts = [];
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, u = 1 - t;
      pts.push({
        lat: u * u * a.lat + 2 * u * t * cLat + t * t * b.lat,
        lng: u * u * a.lng + 2 * u * t * cLng + t * t * b.lng
      });
    }
    return pts;
  }
  function sampleCurve(pts, t) {
    if (!pts || !pts.length) return null;
    if (pts.length === 1 || t <= 0) return pts[0];
    if (t >= 1) return pts[pts.length - 1];
    const f = t * (pts.length - 1), i = Math.floor(f), frac = f - i;
    const a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)];
    return { lat: a.lat + (b.lat - a.lat) * frac, lng: a.lng + (b.lng - a.lng) * frac };
  }

  class RMap {
    constructor() {
      this.lat = CENTER.lat; this.lng = CENTER.lng; this.zoom = 13.6;
      this.w = 300; this.h = 300;
      this.polygon = null; this.polygonBadge = null; this.routes = []; this.markerDefs = [];
      this.markerEls = {}; this.onClick = null; this.fitKey = null;
      this._lastFit = null; this._lastPad = 56;
      const el = document.createElement('div');
      el.className = 'rmap rmap-vec';
      el.innerHTML =
        '<svg class="rmap-vec-svg" aria-hidden="true"><g class="vec-world">' + buildBaseVectorSvg() + '</g></svg>' +
        '<svg class="rmap-svg"></svg>' +
        '<div class="rmap-vlabels"></div>' +
        '<div class="rmap-markers"></div>' +
        '<div class="rmap-controls">' +
        '<button type="button" class="rmap-btn" data-z="1" title="Наблизити" aria-label="Наблизити">' + icon('plus', 18) + '</button>' +
        '<button type="button" class="rmap-btn" data-z="-1" title="Віддалити" aria-label="Віддалити">' + icon('minus', 18) + '</button>' +
        '<button type="button" class="rmap-btn rmap-recenter" data-act="recenter" title="Відцентрувати" aria-label="Відцентрувати">' + icon('target', 17) + '</button>' +
        '</div>' +
        '<div class="rmap-attrib">© OpenStreetMap · Рівне Vector</div>';
      this.el = el;
      this.vecSvg = el.querySelector('.rmap-vec-svg');
      this.vecWorld = el.querySelector('.vec-world');
      this.svg = el.querySelector('.rmap-svg');
      this.vlabels = el.querySelector('.rmap-vlabels');
      this.mk = el.querySelector('.rmap-markers');
      this._buildLabelNodes();
      this._bind();
      if (window.ResizeObserver) { new ResizeObserver(() => this.resize()).observe(el); }
    }
    _buildLabelNodes() {
      const G = getGeo();
      this._poiNodes = [];
      this._streetNodes = [];
      if (!G) return;
      (G.labels || []).forEach((lb) => {
        const d = document.createElement('div');
        d.className = 'vl-lbl vl-' + lb[3];
        d.textContent = lb[2];
        this.vlabels.appendChild(d);
        this._poiNodes.push({ el: d, lat: lb[0], lng: lb[1], kind: lb[3] });
      });
      (G.streetLabels || []).forEach((sl) => {
        const d = document.createElement('div');
        d.className = 'vl-st vl-st-' + sl[1];
        d.textContent = sl[0];
        this.vlabels.appendChild(d);
        const a = toVec(sl[2], sl[3]), b = toVec(sl[4], sl[5]);
        let ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
        if (ang > 90) ang -= 180;
        if (ang < -90) ang += 180;
        this._streetNodes.push({ el: d, tier: sl[1], lat: (sl[2] + sl[4]) / 2, lng: (sl[3] + sl[5]) / 2, ang: ang });
      });
    }
    resize() {
      const w = this.el.clientWidth, h = this.el.clientHeight;
      if (!w || !h) return;
      if (w !== this.w || h !== this.h) { this.w = w; this.h = h; this.redraw(); }
    }
    project(p) {
      const sc = 256 * Math.pow(2, this.zoom);
      return { x: this.w / 2 + (lngWx(p.lng) - lngWx(this.lng)) * sc, y: this.h / 2 + (latWy(p.lat) - latWy(this.lat)) * sc };
    }
    unproject(x, y) {
      const sc = 256 * Math.pow(2, this.zoom);
      return { lng: wxLng(lngWx(this.lng) + (x - this.w / 2) / sc), lat: wyLat(latWy(this.lat) + (y - this.h / 2) / sc) };
    }
    fit(points, pad) {
      if (!points || !points.length) return;
      this._lastFit = points.map((pt) => ({ lat: pt.lat, lng: pt.lng }));
      this._lastPad = pad == null ? 56 : pad;
      this.resize();
      const p = this._lastPad;
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      points.forEach((pt) => { const x = lngWx(pt.lng), y = latWy(pt.lat); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
      const dx = Math.max(x1 - x0, 1e-6), dy = Math.max(y1 - y0, 1e-6);
      const zx = Math.log2(Math.max(40, this.w - 2 * p) / (dx * 256)), zy = Math.log2(Math.max(40, this.h - 2 * p) / (dy * 256));
      this.zoom = Math.max(ZMIN, Math.min(15.6, Math.min(zx, zy)));
      this.lng = wxLng((x0 + x1) / 2); this.lat = wyLat((y0 + y1) / 2);
      this.redraw();
    }
    recenter() {
      if (this._lastFit && this._lastFit.length) this.fit(this._lastFit, this._lastPad);
      else { this.lat = CENTER.lat; this.lng = CENTER.lng; this.zoom = 13.8; this.redraw(); }
    }
    moveMarker(id, lat, lng) {
      const el = this.markerEls[id];
      if (!el || !el._def) return;
      el._def.lat = lat; el._def.lng = lng;
      const q = this.project({ lat: lat, lng: lng });
      el.style.left = q.x.toFixed(1) + 'px';
      el.style.top = q.y.toFixed(1) + 'px';
    }
    set(cfg) {
      if ('polygon' in cfg) this.polygon = cfg.polygon;
      if ('badge' in cfg) this.polygonBadge = cfg.badge;
      if ('routes' in cfg) this.routes = cfg.routes || [];
      if ('onClick' in cfg) this.onClick = cfg.onClick;
      if ('markers' in cfg) this._setMarkers(cfg.markers || []);
      this.redraw();
    }
    _setMarkers(list) {
      const keep = {};
      list.forEach((m) => {
        keep[m.id] = true;
        let el = this.markerEls[m.id];
        if (!el) { el = document.createElement('div'); el.dataset.mid = m.id; this.mk.appendChild(el); this.markerEls[m.id] = el; el._html = null; }
        const cls = 'rmap-marker' + (m.draggable ? ' draggable' : '') + (m.onClick ? ' clickable' : '') + (m.cls ? ' ' + m.cls : '');
        if (el.className !== cls) el.className = cls;
        if (el._html !== m.html) { el.innerHTML = m.html; el._html = m.html; }
        el.style.zIndex = m.z || 1;
        el._def = m;
      });
      Object.keys(this.markerEls).forEach((id) => { if (!keep[id]) { this.markerEls[id].remove(); delete this.markerEls[id]; } });
      this.markerDefs = list;
    }
    redraw() {
      // 1) Transform vector SVG world layer (GPU-accelerated, zero pixelation at any zoom)
      const k = Math.pow(2, this.zoom - REF_Z);
      const tx = this.w / 2 - (lngWx(this.lng) - REF_WX0) * REF_SC * k;
      const ty = this.h / 2 - (latWy(this.lat) - REF_WY0) * REF_SC * k;
      this.vecSvg.setAttribute('viewBox', '0 0 ' + this.w + ' ' + this.h);
      this.vecWorld.setAttribute('transform', 'translate(' + tx.toFixed(2) + ' ' + ty.toFixed(2) + ') scale(' + k.toFixed(5) + ')');
      const zBucket = this.zoom < 13.3 ? 'zl' : (this.zoom < 14.3 ? 'zm' : 'zh');
      if (this.el.dataset.z !== zBucket) this.el.dataset.z = zBucket;

      // 2) Update crisp upright Ukrainian labels (POI + streets)
      const pad = 60, W = this.w, H = this.h;
      this._poiNodes.forEach((n) => {
        const q = this.project(n);
        const vis = q.x > -pad && q.x < W + pad && q.y > -pad && q.y < H + pad &&
          (n.kind === 'city' ? this.zoom < 14.6 :
            n.kind === 'suburb' ? this.zoom < 14.8 :
              n.kind === 'poi' ? this.zoom >= 13.4 : true);
        if (!vis) { n.el.style.display = 'none'; return; }
        n.el.style.display = '';
        n.el.style.left = q.x.toFixed(1) + 'px';
        n.el.style.top = q.y.toFixed(1) + 'px';
      });
      this._streetNodes.forEach((n) => {
        const visZoom = n.tier === 0 ? 12.8 : (n.tier === 1 ? 13.6 : (n.tier === 2 ? 14.4 : 15.1));
        if (this.zoom < visZoom) { n.el.style.display = 'none'; return; }
        const q = this.project(n);
        if (q.x < -pad || q.x > W + pad || q.y < -pad || q.y > H + pad) { n.el.style.display = 'none'; return; }
        n.el.style.display = '';
        n.el.style.left = q.x.toFixed(1) + 'px';
        n.el.style.top = q.y.toFixed(1) + 'px';
        n.el.style.transform = 'translate(-50%,-50%) rotate(' + n.ang.toFixed(1) + 'deg)';
      });

      // 3) Overlays: zone polygon + smooth routes
      let svg = '';
      if (this.polygon && this.polygon.length > 2) {
        const pts = this.polygon.map((p) => { const q = this.project(p); return q.x.toFixed(1) + ',' + q.y.toFixed(1); }).join(' ');
        svg += '<polygon points="' + pts + '" fill="rgba(239,68,68,.10)" stroke="#EF4444" stroke-width="2.5" stroke-linejoin="round"/>';
      }
      this.routes.forEach((r) => {
        if (!r.points || r.points.length < 2) return;
        const d = r.points.map((p, i) => { const q = this.project(p); return (i ? 'L' : 'M') + q.x.toFixed(1) + ',' + q.y.toFixed(1); }).join('');
        const rw = r.width || 5;
        if (r.glow !== false && !r.dash) svg += '<path d="' + d + '" fill="none" stroke="' + (r.color || '#00B87C') + '" stroke-opacity="0.18" stroke-width="' + (rw + 10) + '" stroke-linecap="round" stroke-linejoin="round"/>';
        if (r.casing !== false) svg += '<path d="' + d + '" fill="none" stroke="#fff" stroke-width="' + (rw + 4) + '" stroke-linecap="round" stroke-linejoin="round"/>';
        svg += '<path d="' + d + '" fill="none" stroke="' + (r.color || '#00B87C') + '" stroke-width="' + rw + '" stroke-linecap="round" stroke-linejoin="round"' + (r.dash ? ' stroke-dasharray="2 10"' : '') + '/>';
      });
      this.svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      this.svg.innerHTML = svg;

      // 4) Markers
      Object.keys(this.markerEls).forEach((id) => {
        const el = this.markerEls[id], m = el._def; if (!m || m.lat == null) return;
        const q = this.project(m);
        el.style.left = q.x.toFixed(1) + 'px'; el.style.top = q.y.toFixed(1) + 'px';
      });
      this._badge();
    }
    _badge() {
      let b = this.mk.querySelector('.zone-badge');
      if (!this.polygonBadge || !this.polygon || this.polygon.length < 3) { if (b) b.remove(); return; }
      if (!b) { b = document.createElement('div'); b.className = 'zone-badge'; this.mk.appendChild(b); }
      let la = 0, ln = 0; this.polygon.forEach((p) => { la += p.lat; ln += p.lng; });
      const q = this.project({ lat: la / this.polygon.length + 0.012, lng: ln / this.polygon.length });
      b.textContent = this.polygonBadge; b.style.left = q.x + 'px'; b.style.top = q.y + 'px';
    }
    zoomBy(d, ax, ay) {
      const nz = Math.max(ZMIN, Math.min(ZMAX, this.zoom + d));
      if (ax != null) { const before = this.unproject(ax, ay); this.zoom = nz; const after = this.unproject(ax, ay); this.lng += before.lng - after.lng; this.lat += before.lat - after.lat; }
      else this.zoom = nz;
      this.redraw();
    }
    _bind() {
      const el = this.el;
      let drag = null, mdrag = null;
      el.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.rmap-controls')) return;
        const mEl = e.target.closest('.rmap-marker');
        const rect = el.getBoundingClientRect();
        if (mEl && mEl._def && mEl._def.draggable) {
          mdrag = { el: mEl, def: mEl._def, last: null }; mEl.setPointerCapture(e.pointerId); e.preventDefault(); return;
        }
        drag = { x: e.clientX, y: e.clientY, lat: this.lat, lng: this.lng, moved: false, marker: mEl && mEl._def && mEl._def.onClick ? mEl._def : null, rect: rect };
        el.setPointerCapture(e.pointerId);
      });
      el.addEventListener('pointermove', (e) => {
        const rect = el.getBoundingClientRect();
        if (mdrag) {
          const x = e.clientX - rect.left, y = e.clientY - rect.top;
          mdrag.el.style.left = x + 'px'; mdrag.el.style.top = y + 'px';
          mdrag.last = this.unproject(x, y);
          if (mdrag.def.onDrag) mdrag.def.onDrag(mdrag.last);
          return;
        }
        if (!drag) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 5) drag.moved = true;
        if (!drag.moved) return;
        const sc = 256 * Math.pow(2, this.zoom);
        this.lng = wxLng(lngWx(drag.lng) - dx / sc);
        this.lat = wyLat(latWy(drag.lat) - dy / sc);
        el.classList.add('dragging');
        this.redraw();
      });
      const end = (e) => {
        if (mdrag) { const d = mdrag; mdrag = null; if (d.last && d.def.onDragEnd) d.def.onDragEnd(d.last); return; }
        if (!drag) return;
        const d = drag; drag = null; el.classList.remove('dragging');
        if (!d.moved) {
          if (d.marker) { d.marker.onClick(); return; }
          if (this.onClick) { const r = el.getBoundingClientRect(); this.onClick(this.unproject(e.clientX - r.left, e.clientY - r.top)); }
        }
      };
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
      el.addEventListener('wheel', (e) => {
        e.preventDefault();
        const r = el.getBoundingClientRect();
        this.zoomBy(e.deltaY < 0 ? 0.35 : -0.35, e.clientX - r.left, e.clientY - r.top);
      }, { passive: false });
      el.querySelectorAll('.rmap-btn').forEach((b) => b.addEventListener('click', (e) => {
        e.stopPropagation();
        if (b.dataset.act === 'recenter') this.recenter();
        else this.zoomBy(Number(b.dataset.z) * 0.55);
      }));
    }
  }

  /* Кеш карт: екземпляр живе між перемалюваннями інтерфейсу */
  const MapCache = {
    items: {},
    attach(key, slot) {
      let m = this.items[key];
      if (!m) { m = new RMap(); this.items[key] = m; }
      if (slot && m.el.parentNode !== slot) { slot.innerHTML = ''; slot.appendChild(m.el); }
      m.resize();
      return m;
    }
  };

  /* ---------- UI-хелпери ---------- */
  const SCOOTER_SVG = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<circle cx="6.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>' +
    '<path d="M9 17.5h5l2.5-6H14l-1.2-3.5H9.5"/><path d="M16.5 11.5h2l-1-3.5H15"/><path d="M6.5 15v-2.5a2 2 0 0 1 2-2h2"/></svg>';

  const UI = {
    /* Перемальовує root, зберігаючи значення полів, фокус і прокрутку */
    render(root, html) {
      const vals = {}, scrolls = {};
      root.querySelectorAll('input[id],textarea[id],select[id]').forEach((n) => { vals[n.id] = n.type === 'checkbox' ? n.checked : n.value; });
      root.querySelectorAll('[data-keep]').forEach((n) => { scrolls[n.dataset.keep] = [n.scrollTop, n.scrollLeft]; });
      const act = document.activeElement;
      const actId = act && root.contains(act) ? act.id : null;
      const selS = actId && act.selectionStart != null ? [act.selectionStart, act.selectionEnd] : null;
      Object.keys(MapCache.items).forEach((k) => { const m = MapCache.items[k]; if (m.el.parentNode && root.contains(m.el)) m.el.remove(); });
      root.innerHTML = html;
      root.querySelectorAll('input[id],textarea[id],select[id]').forEach((n) => {
        if (n.id in vals && !n.hasAttribute('data-fresh')) { if (n.type === 'checkbox') n.checked = vals[n.id]; else n.value = vals[n.id]; }
      });
      root.querySelectorAll('[data-keep]').forEach((n) => { const s = scrolls[n.dataset.keep]; if (s) { n.scrollTop = s[0]; n.scrollLeft = s[1]; } });
      if (actId) { const n = root.querySelector('#' + CSS.escape(actId)); if (n) { n.focus(); if (selS) { try { n.setSelectionRange(selS[0], selS[1]); } catch (e) { /* ignore */ } } } }
    },
    bind(root, actions) {
      root.addEventListener('click', (e) => {
        const t = e.target.closest('[data-act]');
        if (!t || !root.contains(t)) return;
        const fn = actions[t.dataset.act];
        if (fn) { e.preventDefault(); fn(t, e); }
      });
    },
    toast(msg, kind) {
      let box = document.getElementById('toasts');
      if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
      const t = document.createElement('div');
      t.className = 'toast ' + (kind || '');
      t.textContent = msg; box.appendChild(t);
      setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 2600);
    },
    sig(obj) { return JSON.stringify(obj); },
    readImage(file, cb) {
      const fr = new FileReader();
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          const W = 560, ratio = img.height / img.width, c = document.createElement('canvas');
          c.width = W; c.height = Math.round(W * Math.min(ratio, 1)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          cb(c.toDataURL('image/jpeg', 0.78));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    },
    pinPhoto(url) { return '<div class="photo-pin"><img src="' + esc(url) + '" alt=""></div>'; },
    pinRestaurant(label, size) {
      const cls = size === 'sm' ? ' rest-sm' : '';
      return '<div class="vec-pin rest-pin' + cls + '">' + (label ? '<div class="pin-tag">' + esc(label) + '</div>' : '') + '<div class="pin-badge">' + icon('utensils', size === 'sm' ? 15 : 20) + '</div></div>';
    },
    pinHome(label) {
      return '<div class="vec-pin dest-pin">' + (label ? '<div class="pin-label">' + esc(label) + '</div>' : '') +
        '<div class="home-teardrop">' + icon('home', 17) + '</div></div>';
    },
    pinCourier(transport, cls) {
      const ic = transport === 'car' ? icon('car', 21) : SCOOTER_SVG;
      return '<div class="courier-pin-wrap ' + (cls || '') + '"><span class="courier-halo"></span><div class="courier-pin-v">' + ic + '</div></div>';
    }
  };

  /* ---------- Переказ за QR НБУ ---------- */
  const PAY = { name: 'Заброцький Дмитро Олександрович', iban: 'UA723220010000026206339425832', tax: '4006409639' };
  function nbuLink(state, amount, orderId) {
    const p = (state && state.pay) || PAY;
    const flat = (v, max) => String(v || '').replace(/[\r\n]+/g, ' ').trim().slice(0, max);
    const num = Number(amount);
    const safeAmt = Number.isFinite(num) && num >= 0 && num <= 50000 ? num.toFixed(2) : '0.00';
    const safeIban = String(p.iban || PAY.iban).replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 34);
    const safeTax = String(p.tax || PAY.tax).replace(/\D/g, '').slice(0, 12);
    const safeId = String(orderId || '').replace(/[^\w-]/g, '').slice(0, 32);
    const text = ['BCD', '002', '1', 'UCT', '', flat(p.name || PAY.name, 70), safeIban, 'UAH' + safeAmt, safeTax, '', '', 'Оплата замовлення №' + safeId].join('\n');
    const bin = Array.from(new TextEncoder().encode(text), (b) => String.fromCharCode(b)).join('');
    return 'https://bank.gov.ua/qr/' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  window.Eco = {
    PAY, nbuLink,
    icon, ICONS, esc, money, hhmm, mmss, haversine, inPolygon, routeKm, routeMin, routeCurve, sampleCurve, uid, SPEED, TRANSPORT_NAME,
    CENTER, CATEGORIES, ADDRESSES, DEFAULT_ZONE, PROMOS, FOOD_KEYS, foodImg, mapUrl,
    Store, Dispatch, TARIFF, OFFER_TTL, etaTs, RMap, MapCache, UI, seedState
  };
})();

