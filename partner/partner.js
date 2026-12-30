const DB = 'https://chill-go-4efcf-default-rtdb.firebaseio.com';
const $ = (s) => document.querySelector(s);
const CATS = { pizza: 'Піца', burger: 'Бургери', sushi: 'Суші', shawarma: 'Шаурма', ukrainian: 'Українська кухня', dessert: 'Десерти', drinks: 'Напої' };
const PRESETS = ['Найпопулярніше', 'Новинки', 'Меню / Сети', 'Бургери', 'Картопля та соуси', 'Холодні напої', 'Кава та гарячі напої'];
const PLATFORM_FEE = 45; // стандартний тариф платформи, заклад його не змінює
const sectionsOf = (v) => [...new Set([...list(v.menuCats), ...list(v.menu).map((d) => d.cat || 'Основні')])];
const ICONS = { hero: '🍽️', pizza: '🍕', burger: '🍔', burger_fries: '🍟', sushi: '🍣', ramen: '🍜', poke: '🥗', croissant: '🥐', coffee: '☕', iced_coffee: '🧋' };
let venue = null, orders = [], view = 'orders', col = 0, seen = null, audio, stream, timer, loading = false, again = false;
let sound = localStorage.getItem('cgp_sound') !== '0';
let auth = { tab: 'login', step: 1, sent: false, data: {} };

async function req(path, method = 'GET', body) {
  const r = await fetch(DB + path + '.json', { method, cache: 'no-store', body: body === undefined ? undefined : JSON.stringify(body) });
  if (!r.ok) throw new Error('Firebase ' + r.status);
  return r.json();
}
/* Запис лише якщо дані не змінилися після читання (ETag) */
async function tx(path, fn) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(DB + path + '.json', { cache: 'no-store', headers: { 'X-Firebase-ETag': 'true' } });
    if (!r.ok) throw new Error('Firebase ' + r.status);
    const tag = r.headers.get('ETag'), v = await r.json(), next = v && fn(v);
    if (!next) return false;
    const w = await fetch(DB + path + '.json', { method: 'PUT', headers: { 'if-match': tag }, body: JSON.stringify(next) });
    if (w.ok) return true;
    if (w.status !== 412) throw new Error('Firebase ' + w.status);
  }
  return false;
}
/* Базу може змінити будь-хто: очищаємо все прочитане перед вставкою в HTML */
const SAFE_PHOTO = /^([a-z0-9_]+|data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+)$/;
function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function clean(v, k) {
  if (typeof v === 'string') {
    if (k === 'photo') return SAFE_PHOTO.test(v) ? v : 'hero';
    return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F<>]/g, '').replace(/"/g, '”').replace(/'/g, '’');
  }
  if (Array.isArray(v)) return v.filter((x) => x != null).map((x) => clean(x));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([a, b]) => [a, clean(b, a)]));
  return v;
}
const safeKey = (k) => /^[\w-]+$/.test(String(k || ''));
const list = (v) => Object.values(v || {});
const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const digits = (s) => String(s || '').replace(/\D/g, '');
const venues = async () => list(clean(await req('/venues'))).filter((v) => v && safeKey(v.id));
function toast(text) { $('#toast').textContent = text; clearTimeout(toast.t); toast.t = setTimeout(() => ($('#toast').textContent = ''), 4000); }
async function run(fn) { try { await fn(); return true; } catch (e) { toast('Не вдалося. Перевірте інтернет і повторіть. ' + e.message); return false; } }

function compress(file, maxSide = 720, quality = 0.78) {
  return new Promise((ok, no) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, maxSide / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * k));
      c.height = Math.max(1, Math.round(img.height * k));
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); no(new Error('Фото не читається')); };
    img.src = url;
  });
}
const coverUrl = (p) => (typeof p === 'string' && /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p))
  ? p
  : '../client/assets/food/' + (ICONS[p] ? p : 'hero') + '.jpg';
const thumb = (p) => (typeof p === 'string' && /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p))
  ? `<img class="thumb" src="${p}" alt="">`
  : `<img class="thumb" src="../client/assets/food/${ICONS[p] ? p : 'hero'}.jpg" alt="">`;
const field = (label, name, value = '', attrs = '') => `<label>${esc(label)}<input name="${esc(name)}" value="${esc(value)}" ${attrs}></label>`;
const options = (items, chosen) => items.map(([v, t]) => `<option value="${esc(v)}" ${v === chosen ? 'selected' : ''}>${esc(t)}</option>`).join('');

/* ---------- Вхід і реєстрація ---------- */
function renderAuth() {
  const { tab, step, sent, data } = auth, login = tab === 'login';
  const code = sent ? `<div class="demo">Демо: SMS/лист не надсилається. Ваш код <b>1234</b></div>` + field('Код підтвердження', 'code', '', 'inputmode="numeric" maxlength="4" required autocomplete="off"') : '';
  let body;
  if (login) body = field('Телефон (+380…) або email', 'login', data.login, 'required') + code;
  else if (step === 1) body = `<p class="mut">Крок 1 з 2: контакти власника</p>` +
    field('Контактна особа', 'owner', data.owner, 'required') +
    field('Телефон', 'phone', data.phone || '+380', 'type="tel" pattern="\\+380[0-9]{9}" title="+380 і 9 цифр" required') +
    field('Email для звітів і сповіщень', 'email', data.email, 'type="email" required') + code;
  else body = `<p class="mut">Крок 2 з 2: дані закладу</p>` +
    field('Назва закладу', 'name', '', 'required') +
    `<label>Категорія<select name="cat">${options(Object.entries(CATS))}</select></label>` +
    field('Адреса у Рівному', 'address', '', 'required') +
    field('Середній час приготування, хв', 'eta', '20–30', 'pattern="[0-9]{1,3}([–-][0-9]{1,3})?" title="Наприклад 20–30" required') +
    field('Обкладинка / банер закладу', 'file', '', 'type="file" accept="image/*"');
  $('#app').innerHTML = `<div class="auth"><form class="card stack" data-form="auth">
    <div><h1>ChillGo Partner</h1><p class="mut">Вхід для закладів</p></div>
    <div class="tabs"><button type="button" data-act="tab" data-id="login" class="${login ? 'on' : ''}">Вхід</button><button type="button" data-act="tab" data-id="reg" class="${login ? '' : 'on'}">Реєстрація нового закладу</button></div>
    ${body}
    <button class="pri big">${!login && step === 2 ? 'Створити заклад' : sent ? (login ? 'Увійти' : 'Підтвердити') : 'Отримати код'}</button>
  </form></div>`;
}
async function submitAuth(f) {
  const val = (n) => (f.elements[n] ? clean(f.elements[n].value.trim()) : '');
  const { tab, step, sent, data } = auth;
  if (tab === 'reg' && step === 2) {
    const file = f.elements.file.files[0];
    const v = { id: uid('v'), name: val('name'), cats: [val('cat')], address: val('address'), eta: val('eta').replace(/\s*хв\.?$/, ''), fee: PLATFORM_FEE,
      photo: file ? await compress(file, 960, 0.8) : 'hero', phone: data.phone, ownerPhone: data.phone, ownerName: data.owner, ownerEmail: data.email,
      lat: 50.6199, lng: 26.2516, rating: 5, reviews: 0, desc: '', hours: '10:00–22:00', status: 'approved', work: 'open', reason: '', menu: [] };
    await req('/venues/' + v.id, 'PUT', v);
    return enter(v);
  }
  if (tab === 'login') {
    const login = val('login').toLowerCase();
    const match = (v) => login.includes('@') ? String(v.ownerEmail).toLowerCase() === login : digits(login).length >= 10 && [v.ownerPhone, v.phone].some((p) => digits(p).slice(-10) === digits(login).slice(-10));
    const found = (await venues()).find(match);
    if (!found) return toast('Заклад не знайдено. Зареєструйте новий.');
    data.login = login;
    if (sent) { if (val('code') !== '1234') return toast('Невірний код'); return enter(found); }
  } else {
    const next = { owner: val('owner'), phone: val('phone'), email: val('email') };
    const changed = next.phone !== data.phone || next.email !== data.email;
    Object.assign(data, next);
    if (sent && !changed) { if (val('code') !== '1234') return toast('Невірний код'); auth.step = 2; return renderAuth(); }
  }
  auth.sent = true; renderAuth();
}

/* ---------- Термінал ---------- */
function enter(v) {
  leave(false);
  venue = v; view = 'orders'; col = 0; localStorage.setItem('cgp_venue', v.id);
  render();
  stream = new EventSource(DB + '/orders.json');
  stream.addEventListener('put', loadOrders); stream.addEventListener('patch', loadOrders);
  timer = setInterval(loadOrders, 15000);
  loadOrders();
}
function leave(show = true) {
  if (stream) stream.close();
  clearInterval(timer); venue = null; orders = []; seen = null;
  if (show) { localStorage.removeItem('cgp_venue'); auth = { tab: 'login', step: 1, sent: false, data: {} }; renderAuth(); }
}
const isGps = (e) => { try { return /\/courierLocation/.test(JSON.parse(e.data).path); } catch { return false; } };
let drawn = '';
async function loadOrders(e) {
  if (e && isGps(e)) return;
  if (!venue) return;
  if (loading) { again = true; return; }
  loading = true;
  const id = venue.id;
  await run(async () => {
    const mine = Object.entries((await req('/orders')) || {}).filter(([k]) => safeKey(k)).map(([k, o]) => [k, clean(o)]).filter(([, o]) => o && o.venueId === id && o.customer && o.paidAt && !['awaiting_payment', 'new'].includes(o.status));
    if (!venue || venue.id !== id) return;
    if (seen && mine.some(([k, o]) => stage(o) === 0 && !seen.has(k))) chime();
    seen = new Set(mine.map(([k]) => k));
    orders = mine.map(([k, o]) => [k, { ...o, courierLocation: undefined }]).sort((a, b) => b[1].createdAt - a[1].createdAt);
    const sig = id + JSON.stringify(orders);
    if (view === 'orders' && (sig !== drawn || !$('.cols'))) { drawn = sig; renderView(); }
  });
  loading = false;
  if (again) { again = false; loadOrders(); }
}
function chime() {
  if (!sound || !audio) return;
  [660, 880].forEach((freq, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.25;
    o.frequency.value = freq; g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
    o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + 0.8);
  });
}
function render() {
  const open = venue.work === 'open';
  $('#app').innerHTML = `<header class="row"><h2 class="grow">${venue.name}</h2>
    <button class="ghost" data-act="sound" aria-pressed="${sound}">${sound ? '🔔 Звук увімк.' : '🔕 Звук вимк.'}</button>
    <button class="live ${open ? '' : 'off'}" data-act="work" role="switch" aria-checked="${open}">${open ? 'Приймаємо замовлення' : 'Пауза / Закрито'}</button></header>
    <main></main>
    <nav>${[['orders', 'Замовлення'], ['menu', 'Меню закладу'], ['profile', 'Заклад і обкладинка']].map(([k, t]) => `<button data-act="view" data-id="${k}" class="${view === k ? 'on' : ''}">${t}</button>`).join('')}</nav>`;
  renderView();
}
const NAMES = { paid_new: 'Нове, оплачено', cooking: 'Готується', ready_for_pickup: 'Чекає кур’єра', delivered: 'Доставлено', cancelled: 'Скасовано' };
const STAGES = { arrived_at_venue: 'Кур’єр у закладі', picked_up: 'Кур’єр забрав', arrived_at_client: 'Кур’єр у клієнта' };
/* 0: нові, 1: на кухні, 2: виконані */
const kitchen = (o) => o.kitchenStatus || (o.kitchenReady || ['ready_for_pickup', 'delivered'].includes(o.status) ? 'ready' : o.acceptedAt || o.status === 'cooking' ? 'cooking' : 'new');
const stage = (o) => o.status === 'cancelled' || kitchen(o) === 'ready' ? 2 : kitchen(o) === 'cooking' ? 1 : 0;
function ticket([key, o]) {
  const c = o.customer, at = stage(o);
  const tel = (p) => 'tel:' + String(p || '').replace(/[^+\d]/g, '');
  const due = at === 1 ? `<div class="timer" data-due="${+o.acceptedAt + (+o.prepMin || 20) * 60000}"></div>` : '';
  return `<article class="ticket ${at === 0 ? 'new' : ''}">
    <div class="row"><span class="num grow">№${o.id || key}</span><span class="mut">${at === 2 && o.status === 'cooking' ? 'Готове, чекає кур’єра' : NAMES[o.status] || o.status}${o.courierStage && STAGES[o.courierStage] ? ', ' + STAGES[o.courierStage] : ''}</span></div>
    ${due}<ul>${list(o.items).map((i) => `<li>${i.qty} × ${i.name}</li>`).join('')}</ul>
    <div><b>${c.name || ''}</b>${c.phone ? ` · <a href="${tel(c.phone)}">📞 ${c.phone}</a>` : ''}<br>${c.address || ''}</div>
    ${o.courierName ? `<div>Кур’єр: ${o.courierName}${o.courierPhone ? ` · <a href="${tel(o.courierPhone)}">📞 Подзвонити</a>` : ''}</div>` : ''}${o.comment ? `<div class="demo">${o.comment}</div>` : ''}
    <div class="num">${o.total} ₴ <span class="mut">(${o.payment === 'cash' ? 'готівка' : 'оплачено'})</span></div>
    ${at === 0 ? `<button class="pri big" data-act="accept" data-id="${key}">Прийняти замовлення</button>` : ''}${at === 1 ? `<button class="pri big" data-act="ready" data-id="${key}">Замовлення готове</button>` : ''}</article>`;
}
function renderView() {
  const main = $('main');
  if (view === 'orders') {
    const groups = [['Нові', 'Нових замовлень немає. Вони з’являться тут після оплати.'], ['Готуються', 'На кухні порожньо.'], ['Виконані', 'Виконаних замовлень ще немає.']]
      .map(([title, empty], n) => ({ title, empty, items: orders.filter(([, o]) => stage(o) === n) }));
    main.innerHTML = `<div class="tabs col-tabs">${groups.map((g, i) => `<button data-act="col" data-id="${i}" class="${col === i ? 'on' : ''}">${g.title} (${g.items.length})</button>`).join('')}</div>
      <div class="cols">${groups.map((g, i) => `<section class="col ${col === i ? 'on' : ''}"><h2>${g.title} (${g.items.length})</h2>${g.items.map(ticket).join('') || `<p class="mut">${g.empty}</p>`}</section>`).join('')}</div>`;
    tick();
  } else if (view === 'menu') {
    const menu = list(venue.menu), cats = sectionsOf(venue), free = PRESETS.filter((c) => !cats.includes(c));
    const tool = (act, c, text, label) => `<button data-act="${act}" data-id="${c}" aria-label="${label}">${text}</button>`;
    main.innerHTML = `<div class="panel stack"><button class="pri big" data-act="dish">+ Додати страву з фото</button>
      <form class="row" data-form="cat"><input class="grow" style="width:auto" name="title" placeholder="Новий розділ меню" maxlength="40" required><button class="pri">Створити</button></form>
      <div class="row">${free.map((c) => tool('preset', c, '+ ' + c, 'Додати розділ ' + c)).join('')}</div>` +
      cats.map((c) => `<div class="row"><h3 class="grow">${c}</h3>${tool('up', c, '↑', 'Вище')}${tool('down', c, '↓', 'Нижче')}${tool('rename', c, 'Перейменувати', 'Перейменувати')}${tool('delcat', c, '✕', 'Видалити розділ')}</div>` +
        (menu.filter((d) => (d.cat || 'Основні') === c).map((d) => `<div class="dish">${thumb(d.photo)}
        <div class="grow">
          <b>${d.name}</b>
          <div class="mut">${d.weight || ''}${d.desc ? (d.weight ? ' · ' : '') + d.desc.slice(0, 56) : ''}</div>
          <div class="price-inline">
            <input type="number" min="1" max="99999" value="${d.price}" data-price-in="${d.id}" aria-label="Ціна страви ${d.name}">
            <span>₴</span>
            <button type="button" class="pri" data-act="saveprice" data-id="${d.id}">Зберегти ціну</button>
          </div>
        </div>
        <label class="row"><input type="checkbox" class="sw" data-stock="${d.id}" ${d.stock ? 'checked' : ''}>${d.stock ? 'В наявності' : 'Стоп-лист'}</label>
        <button data-act="dish" data-id="${d.id}">✏️ Фото / Опис</button><button class="danger" data-act="del" data-id="${d.id}">Видалити</button></div>`).join('') || '<p class="mut">У розділі ще немає страв. Покупці його не бачать.</p>')).join('') + '</div>';
  } else {
    const curCat = (venue.cats && venue.cats[0]) || 'pizza';
    main.innerHTML = `<div class="panel stack"><form class="stack card" style="width:100%" data-form="profile">
      <h3>Обкладинка та дані закладу</h3>
      <div class="cover-box">
        <img id="cover-preview" src="${coverUrl(venue.photo)}" alt="Обкладинка закладу">
        <label class="cover-btn">📷 Завантажити свою обкладинку<input type="file" name="cover" accept="image/*" hidden></label>
      </div>
      <label>Або обрати готову обкладинку<select name="coverPreset"><option value="">Залишити поточну обкладинку</option>${options(Object.entries(ICONS).map(([k, e]) => [k, `${e} ${k}`]))}</select></label>
      ${field('Назва закладу', 'name', venue.name || '', 'required maxlength="80"')}
      <label>Опис закладу<textarea name="desc" rows="2" maxlength="200" placeholder="Короткий опис кухні для клієнтів">${venue.desc || ''}</textarea></label>
      <label>Основна категорія<select name="cat">${options(Object.entries(CATS), curCat)}</select></label>
      ${field('Адреса у Рівному', 'address', venue.address || '', 'required')}
      ${field('Телефон закладу', 'phone', venue.phone || '', 'type="tel" required')}
      ${field('Години роботи', 'hours', venue.hours || '10:00–22:00', 'required')}
      ${field('Середній час приготування, хв', 'eta', venue.eta || '20–30', 'pattern="[0-9]{1,3}([–-][0-9]{1,3})?" title="Наприклад 20–30" required')}
      ${field('Вартість доставки, ₴', 'fee', venue.fee ?? PLATFORM_FEE, 'type="number" min="0" max="500" required')}
      <button class="pri big">Зберегти зміни закладу</button></form>
      <label>Перемкнути заклад (для тестування)<select id="switch"><option>Оберіть заклад</option></select></label>
      <button class="danger" data-act="logout">Вийти</button></div>`;
    run(async () => { const all = await venues(); const s = $('#switch'); if (s) s.innerHTML = options(all.map((v) => [v.id, v.name]), venue.id); });
  }
}
function tick() {
  document.querySelectorAll('[data-due]').forEach((el) => {
    const left = Math.round((el.dataset.due - Date.now()) / 1000), a = Math.abs(left);
    el.textContent = `${left < 0 ? 'Затримка ' : ''}${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`;
    el.classList.toggle('late', left < 0);
  });
}
/* Перед записом беремо свіжу копію, щоб не затерти чужі правки */
async function changeMenu(fn) {
  const id = venue.id;
  const ok = await run(async () => {
    const v = clean(await req('/venues/' + id));
    if (!v) throw new Error('Заклад видалено');
    const m = { menu: list(v.menu), menuCats: sectionsOf(v) };
    fn(m);
    await req('/venues/' + id, 'PATCH', m);
    Object.assign(venue, m);
  });
  renderView();
  return ok;
}
const addCat = (name) => name && changeMenu((m) => { if (!m.menuCats.includes(name)) m.menuCats.push(name); });
const move = (name, step) => changeMenu((m) => {
  const c = m.menuCats, i = c.indexOf(name), j = i + step;
  if (i >= 0 && j >= 0 && j < c.length) [c[i], c[j]] = [c[j], c[i]];
});
function renameCat(old) {
  const name = clean((prompt('Нова назва розділу', old) || '').trim()).slice(0, 40);
  if (!name || name === old) return;
  if (sectionsOf(venue).includes(name)) return toast('Такий розділ уже є');
  changeMenu((m) => {
    m.menuCats = m.menuCats.map((c) => c === old ? name : c);
    m.menu.forEach((d) => { if ((d.cat || 'Основні') === old) d.cat = name; });
  });
}
function deleteCat(name) {
  const used = list(venue.menu).some((d) => (d.cat || 'Основні') === name);
  if (used && name === 'Інше') return toast('Спершу перенесіть страви в інший розділ');
  if (!confirm(used ? `Видалити «${name}»? Страви перейдуть в «Інше».` : `Видалити «${name}»?`)) return;
  changeMenu((m) => {
    m.menuCats = m.menuCats.filter((c) => c !== name);
    m.menu.forEach((d) => { if ((d.cat || 'Основні') === name) { d.cat = 'Інше'; if (!m.menuCats.includes('Інше')) m.menuCats.push('Інше'); } });
  });
}
function dishForm(id) {
  const d = list(venue.menu).find((x) => x.id === id) || {};
  const cats = sectionsOf(venue);
  if (!cats.length) cats.push('Основні');
  $('#modal').innerHTML = `<form class="stack" data-form="dish" data-id="${d.id || ''}"><h2>${d.id ? 'Змінити страву' : 'Нова страва'}</h2>
    <div class="cover-box" style="height:150px">
      <img id="dish-preview" src="${coverUrl(d.photo || 'hero')}" alt="Фото страви">
      <label class="cover-btn">📷 Завантажити фото страви<input type="file" name="file" accept="image/*" hidden></label>
    </div>
    ${field('Назва страви', 'name', d.name || '', 'required')}
    <label>Категорія<select name="cat">${options(cats.map((c) => [c, c]), d.cat)}</select></label>
    ${field('Або нова категорія', 'newcat', '', 'maxlength="40"')}
    ${field('Ціна, ₴', 'price', d.price || '', 'type="number" min="1" required')}${field('Вага або об’єм', 'weight', d.weight || '', 'placeholder="350 г або 300 мл"')}
    <label>Опис інгредієнтів<textarea name="desc" rows="3">${d.desc || ''}</textarea></label>
    <label>Або готова іконка/фото<select name="icon">${d.id ? '<option value="">Залишити поточне фото</option>' : ''}${options(Object.entries(ICONS).map(([k, e]) => [k, `${e} ${k}`]))}</select></label>
    <div class="row"><button type="button" class="grow" data-act="close">Скасувати</button><button class="pri grow">Зберегти страву</button></div></form>`;
  $('#modal').showModal();
}

/* ---------- Події ---------- */
document.addEventListener('pointerdown', () => { audio = audio || new AudioContext(); audio.resume(); });
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, btn = f.querySelector('button.pri'), val = (n) => f.elements[n] ? clean(f.elements[n].value.trim()) : '';
  btn.disabled = true;
  await run(async () => {
    if (f.dataset.form === 'auth') await submitAuth(f);
    if (f.dataset.form === 'profile') {
      const coverFile = f.elements.cover?.files?.[0];
      const preset = val('coverPreset');
      const patch = {
        name: val('name'),
        desc: val('desc'),
        cats: [val('cat')],
        address: val('address'),
        phone: val('phone'),
        hours: val('hours'),
        eta: val('eta'),
        fee: Math.max(0, Math.min(500, Math.round(+val('fee') || 0)))
      };
      if (coverFile) patch.photo = await compress(coverFile, 960, 0.8);
      else if (preset) patch.photo = preset;
      await req('/venues/' + venue.id, 'PATCH', patch);
      Object.assign(venue, patch);
      render();
      toast('Заклад та обкладинку оновлено ✓');
    }
    if (f.dataset.form === 'cat') await addCat(val('title'));
    if (f.dataset.form === 'dish') {
      const id = f.dataset.id, file = f.elements.file.files[0];
      const price = Math.round(Number(val('price') || 0));
      if (!Number.isFinite(price) || price < 1 || price > 99999) return toast('Вкажіть ціну від 1 до 99 999 ₴');
      const photo = file ? await compress(file, 720, 0.78) : val('icon');
      const d = { name: val('name'), cat: val('newcat') || val('cat'), price, weight: val('weight'), desc: val('desc') };
      if (photo && SAFE_PHOTO.test(photo)) d.photo = photo;
      if (await changeMenu((m) => {
        if (id) m.menu = m.menu.map((x) => x.id === id ? { ...x, ...d } : x); else m.menu.push({ id: uid('d'), stock: true, ...d });
        if (!m.menuCats.includes(d.cat)) m.menuCats.push(d.cat);
      })) { $('#modal').close(); toast('Страву збережено ✓'); }
    }
  });
  btn.disabled = false;
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const { act, id, from } = b.dataset;
  if (act === 'tab') { auth = { tab: id, step: 1, sent: false, data: {} }; renderAuth(); }
  if (act === 'view') { view = id; render(); run(async () => { const v = clean(await req('/venues/' + venue.id)); if (v && view === id) { venue = v; if (id !== 'profile') render(); } }); }
  if (act === 'col') { col = +id; renderView(); }
  if (act === 'sound') { sound = !sound; localStorage.setItem('cgp_sound', sound ? '1' : '0'); render(); chime(); }
  if (act === 'work') {
    const work = venue.work === 'open' ? 'closed' : 'open';
    if (await run(() => req('/venues/' + venue.id, 'PATCH', { work }))) { venue.work = work; render(); }
  }
  if (act === 'accept' || act === 'ready') {
    b.disabled = true;
    await run(async () => {
      const o = await req('/orders/' + id);
      const need = act === 'accept' ? 'new' : 'cooking';
      if (!o || o.status === 'cancelled') return toast('Замовлення скасовано');
      if (kitchen(o) !== need) return; /* вже зроблено, наприклад з іншого планшета */
      /* PATCH змінює лише ці поля і не чіпає прогрес кур’єра */
      const patch = act === 'accept'
        ? { status: 'cooking', kitchenStatus: 'cooking', acceptedAt: Date.now(), prepMin: +(String(venue.eta).match(/\d+/g) || [20]).pop() }
        : { kitchenStatus: 'ready', kitchenReady: true, readyAt: Date.now(), ...(o.status === 'cooking' ? { status: 'ready_for_pickup' } : {}) };
      await req('/orders/' + id, 'PATCH', patch);
    });
    loadOrders();
  }
  if (act === 'saveprice') {
    const inp = document.querySelector(`[data-price-in="${id}"]`);
    const nextPrice = Math.round(Number(inp?.value || 0));
    if (!Number.isFinite(nextPrice) || nextPrice < 1 || nextPrice > 99999) return toast('Вкажіть ціну від 1 до 99 999 ₴');
    if (await changeMenu((m) => { m.menu.forEach((x) => { if (x.id === id) x.price = nextPrice; }); })) {
      toast('Ціну оновлено: ' + nextPrice + ' ₴ ✓');
    }
  }
  if (act === 'dish') dishForm(id);
  if (act === 'close') $('#modal').close();
  if (act === 'del') changeMenu((m) => { m.menu = m.menu.filter((x) => x.id !== id); });
  if (act === 'preset') addCat(id);
  if (act === 'up') move(id, -1);
  if (act === 'down') move(id, 1);
  if (act === 'rename') renameCat(id);
  if (act === 'delcat') deleteCat(id);
  if (act === 'logout') leave();
});
document.addEventListener('change', (e) => {
  const { stock } = e.target.dataset;
  if (stock) { const on = e.target.checked; changeMenu((m) => { m.menu.forEach((x) => { if (x.id === stock) x.stock = on; }); }); }
  if (e.target.id === 'switch') run(async () => { const v = (await venues()).find((x) => x.id === e.target.value); if (v) enter(v); });
  if (e.target.type === 'file' && e.target.files?.[0]) {
    const targetImg = e.target.name === 'cover' ? $('#cover-preview') : $('#dish-preview');
    if (targetImg) targetImg.src = URL.createObjectURL(e.target.files[0]);
  }
  if (e.target.name === 'coverPreset' && e.target.value && $('#cover-preview')) {
    $('#cover-preview').src = coverUrl(e.target.value);
  }
  if (e.target.name === 'icon' && e.target.value && $('#dish-preview')) {
    $('#dish-preview').src = coverUrl(e.target.value);
  }
});
setInterval(tick, 1000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
run(async () => {
  const id = localStorage.getItem('cgp_venue');
  const v = id && (await venues()).find((x) => x.id === id);
  if (v) enter(v); else renderAuth();
}).then((ok) => { if (!ok) renderAuth(); });
