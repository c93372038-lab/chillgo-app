/* ==========================================================================
   ChillGo · Додаток клієнта (Рівне)
   ========================================================================== */
(function () {
  'use strict';
  const E = window.Eco;
  const { icon, esc, hhmm, Store, UI } = E;
  const root = document.getElementById('app');
  const SESSION_KEY = 'shvydko_client_session_v1';
  const CART_KEY = 'shvydko_client_cart_v1';
  const THEME_KEY = 'shvydko_client_theme_v1';
  const FAVS_KEY = 'shvydko_client_favs_v1';

  function lsGet(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }

  /* ---------- Формат ціни як у Bolt Food Україна: "160,00 ₴" ---------- */
  function fmt(n) {
    return Number(n || 0).toFixed(2).replace('.', ',') + ' ₴';
  }

  /* ---------- Тема (Темна за замовчуванням як на скріншотах + Світла / Системна) ---------- */
  function applyTheme(mode) {
    const m = 'light';
    document.documentElement.setAttribute('data-client-theme', m);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      const isLight = m === 'light' || (m === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches);
      meta.setAttribute('content', isLight ? '#FFFFFF' : '#0D0E10');
    }
  }

  /* ---------- Спеціальні іконки Bolt Food (inline SVG) ---------- */
  function cico(name, size) {
    const s = size || 22;
    const map = {
      pinSolid: '<path fill="currentColor" stroke="none" d="M12 2C7.58 2 4 5.58 4 10c0 5.25 7.12 11.44 7.42 11.7a.9.9 0 0 0 1.16 0C12.88 21.44 20 15.25 20 10c0-4.42-3.58-8-8-8Zm0 10.8a2.8 2.8 0 1 1 0-5.6 2.8 2.8 0 0 1 0 5.6Z"/>',
      sliders: '<line x1="4" y1="7" x2="20" y2="7"/><circle cx="15" cy="7" r="2.2" fill="var(--c-surface)"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="9" cy="17" r="2.2" fill="var(--c-surface)"/>',
      homeFill: '<path fill="currentColor" stroke="none" d="M12 2.6 3.5 9.6A1.5 1.5 0 0 0 3 10.75V20a1.5 1.5 0 0 0 1.5 1.5h5v-6.25a.75.75 0 0 1 .75-.75h3.5a.75.75 0 0 1 .75.75v6.25h5A1.5 1.5 0 0 0 21 20v-9.25a1.5 1.5 0 0 0-.5-1.15L12 2.6Z"/>',
      homeOut: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1V10Z"/>',
      profileFill: '<path fill="currentColor" stroke="none" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 4.2a3.3 3.3 0 1 1 0 6.6 3.3 3.3 0 0 1 0-6.6Zm0 13.4a7.7 7.7 0 0 1-5.8-2.64c.95-1.95 3.1-3.16 5.8-3.16s4.85 1.21 5.8 3.16A7.7 7.7 0 0 1 12 19.6Z"/>',
      profileOut: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="9.2" r="2.8"/><path d="M6.8 18.2c1.1-2.1 3-3.2 5.2-3.2s4.1 1.1 5.2 3.2"/>',
      receiptNav: '<path d="M5 3v18l2.2-1.4L9.5 21l2.5-1.4L14.5 21l2.3-1.4L19 21V3H5Z"/><line x1="8.5" y1="8.5" x2="15.5" y2="8.5"/><line x1="8.5" y1="12.5" x2="13.5" y2="12.5"/>',
      heart: '<path d="M19.5 12.57 12 20l-7.5-7.43A5 5 0 1 1 12 6.01a5 5 0 1 1 7.5 6.56Z"/>',
      heartFill: '<path fill="currentColor" stroke="none" d="M19.5 12.57 12 20l-7.5-7.43A5 5 0 1 1 12 6.01a5 5 0 1 1 7.5 6.56Z"/>',
      share: '<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><line x1="8.3" y1="10.7" x2="15.7" y2="6.3"/><line x1="8.3" y1="13.3" x2="15.7" y2="17.7"/>',
      sort: '<path d="M7 5v14"/><path d="m4 16 3 3 3-3"/><path d="M17 19V5"/><path d="m14 8 3-3 3 3"/>',
      tag: '<path d="M12.6 2.6H6a2 2 0 0 0-2 2v6.6a2 2 0 0 0 .59 1.42l7.4 7.4a2 2 0 0 0 2.82 0l5.2-5.2a2 2 0 0 0 0-2.82l-7.4-7.4a2 2 0 0 0-1.41-.59Z"/><circle cx="8.5" cy="8.5" r="1.4" fill="currentColor" stroke="none"/>',
      smartphone: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><line x1="11.5" y1="18" x2="12.5" y2="18"/>',
      mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
      settings: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',
      privacy: '<path d="M18 11V6a2 2 0 0 0-4 0v4"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V5a2 2 0 0 0-4 0v9"/><path d="M6 14v-2a2 2 0 0 0-4 0v4a7 7 0 0 0 7 7h2a7 7 0 0 0 7-7v-5a2 2 0 0 0-4 0"/>',
      info: '<circle cx="12" cy="12" r="9.5"/><line x1="12" y1="16" x2="12" y2="11"/><circle cx="12" cy="7.8" r="1" fill="currentColor" stroke="none"/>',
      help: '<circle cx="12" cy="12" r="9.5"/><path d="M9.5 9.2a2.6 2.6 0 0 1 5 .8c0 1.8-2.5 2.2-2.5 3.8"/><circle cx="12" cy="17.2" r="1" fill="currentColor" stroke="none"/>',
      send: '<path fill="currentColor" stroke="none" d="M21.4 3.4a.9.9 0 0 0-1-.2L3.5 10.1a.9.9 0 0 0 .1 1.7l6.9 2.2 2.2 6.9a.9.9 0 0 0 1.7.1l6.9-16.9a.9.9 0 0 0 .1-.7Z"/>',
      calendar: '<rect x="3" y="4" width="18" height="17" rx="2.5"/><line x1="3" y1="9.5" x2="21" y2="9.5"/><line x1="8" y1="2.5" x2="8" y2="6"/><line x1="16" y1="2.5" x2="16" y2="6"/>',
      plusSq: '<rect x="2" y="2" width="20" height="20" rx="6" fill="#32BB78" stroke="none"/><path d="M12 7v10M7 12h10" stroke="#0D0E10" stroke-width="2.8"/>'
    };
    return '<svg class="ico" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (map[name] || '') + '</svg>';
  }

  /* ---------- Глянцеві 3D-ілюстрації категорій і карток (як у Bolt Food) ---------- */
  const ART = {
    all: '<svg viewBox="0 0 64 64"><defs><linearGradient id="ga" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#34D186"/><stop offset="100%" stop-color="#178F56"/></linearGradient></defs><circle cx="32" cy="34" r="24" fill="url(#ga)"/><path d="M34 15c3 7 11 10 11 20a13 13 0 1 1-26 0c0-4 2-8 5-11 0 4 2 6 4 6 0-6 2-11 6-15Z" fill="#FFE066"/><path d="M33 27c2 4 6 6 6 11a7 7 0 1 1-14 0c0-3 2-5 4-7 0 2 1 3 2 3 0-3 1-5 2-7Z" fill="#FF8A00"/></svg>',
    pizza: '<svg viewBox="0 0 64 64"><defs><linearGradient id="gp1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FFD15C"/><stop offset="100%" stop-color="#F59E0B"/></linearGradient><linearGradient id="gp2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#F4A261"/><stop offset="100%" stop-color="#C96A22"/></linearGradient></defs><path d="M12 52 34 10c11 4 19 12 22 23L12 52Z" fill="#C96A22" transform="translate(0 3)" opacity=".35"/><path d="M33 10c11 4 19 12 22 23l-6 3c-2-9-9-16-19-19l3-7Z" fill="url(#gp2)"/><path d="M12 52 30 17c10 3 17 10 19 19L12 52Z" fill="url(#gp1)"/><circle cx="32" cy="29" r="4.5" fill="#E53935"/><circle cx="24" cy="40" r="4" fill="#E53935"/><circle cx="38" cy="39" r="4.2" fill="#E53935"/><ellipse cx="29" cy="36" rx="3" ry="1.8" transform="rotate(-25 29 36)" fill="#2ECC71"/><ellipse cx="38" cy="29" rx="2.8" ry="1.6" transform="rotate(20 38 29)" fill="#2ECC71"/></svg>',
    burger: '<svg viewBox="0 0 64 64"><defs><linearGradient id="gb1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F8B75C"/><stop offset="100%" stop-color="#D97B29"/></linearGradient></defs><ellipse cx="32" cy="51" rx="21" ry="6" fill="#C97324"/><rect x="11" y="42" width="42" height="9" rx="4.5" fill="#E3933B"/><rect x="10" y="34" width="44" height="9" rx="4.5" fill="#5D2E18"/><path d="M11 34h42l-7 7-7-5-7 5-7-5-7 5-7-7Z" fill="#FFC82C"/><path d="M10 31c4-4 9 2 14-1s9 3 14 0 11 3 16-1v5H10v-3Z" fill="#2ECC71"/><path d="M11 29c0-11 9.5-18 21-18s21 7 21 18c0 2-1.5 3-3.5 3h-35C12.5 32 11 31 11 29Z" fill="url(#gb1)"/><ellipse cx="23" cy="20" rx="2.2" ry="1.2" transform="rotate(-18 23 20)" fill="#FFF2CC"/><ellipse cx="33" cy="17" rx="2.2" ry="1.2" fill="#FFF2CC"/><ellipse cx="42" cy="21" rx="2.2" ry="1.2" transform="rotate(18 42 21)" fill="#FFF2CC"/></svg>',
    sushi: '<svg viewBox="0 0 64 64"><ellipse cx="22" cy="40" rx="13" ry="9" fill="#23252C"/><ellipse cx="22" cy="36" rx="12" ry="8" fill="#FFFFFF"/><circle cx="22" cy="36" r="5" fill="#FF7043"/><circle cx="20" cy="35" r="2.2" fill="#4CAF50"/><ellipse cx="42" cy="25" rx="12" ry="8" fill="#23252C"/><ellipse cx="42" cy="22" rx="10" ry="6.5" fill="#FFFFFF"/><circle cx="39" cy="21" r="2.3" fill="#FF5722"/><circle cx="44" cy="20" r="2.3" fill="#FF7043"/><circle cx="42" cy="24" r="2.3" fill="#FF5722"/><rect x="26" y="37" width="26" height="13" rx="6.5" fill="#F8F9FA"/><path d="M25 40c0-5 7-8 14-8s14 3 14 8c0 2.5-2 4-5 4H30c-3 0-5-1.5-5-4Z" fill="#FF7849"/><path d="M31 33 27 43M38 32 34 44M45 33 41 44" stroke="#FFE0D1" stroke-width="1.6" opacity=".7"/></svg>',
    dessert: '<svg viewBox="0 0 64 64"><path d="M18 37h28l-4 18a4 4 0 0 1-3.9 3H25.9a4 4 0 0 1-3.9-3l-4-18Z" fill="#27AE60"/><path d="M24 37l2 21M32 37v21M40 37l-2 21" stroke="#1E8449" stroke-width="2"/><path d="M15 35c0-6 5-10 11-10 1-6 7-10 12-7 5 1 11 6 11 12 0 5-4 8-9 8H21c-4 0-6-1-6-3Z" fill="#FFFDF7"/><circle cx="32" cy="14" r="5.5" fill="#E53935"/><path d="M32 9c2-4 5-5 7-4" stroke="#27AE60" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="24" cy="31" r="1.5" fill="#FF6B81"/><circle cx="37" cy="29" r="1.5" fill="#FBC02D"/><circle cx="42" cy="34" r="1.5" fill="#34D186"/></svg>',
    drinks: '<svg viewBox="0 0 64 64"><path d="M36 7 32 20" stroke="#34D186" stroke-width="3.5" stroke-linecap="round"/><path d="M20 22h24l-3 32a4 4 0 0 1-4 3.5H27a4 4 0 0 1-4-3.5l-3-32Z" fill="#D48C4E"/><path d="M21 31h22l-2 22a3 3 0 0 1-3 2.5H26a3 3 0 0 1-3-2.5l-2-22Z" fill="#7B4621"/><rect x="17" y="18" width="30" height="6" rx="3" fill="#F1F3F5"/><rect x="25" y="34" width="6" height="6" rx="1.5" fill="#FFFFFF" opacity=".45" transform="rotate(14 28 37)"/><rect x="33" y="38" width="6" height="6" rx="1.5" fill="#FFFFFF" opacity=".38" transform="rotate(-12 36 41)"/></svg>',
    fastfood: '<svg viewBox="0 0 64 64"><rect x="18" y="13" width="5" height="24" rx="2.5" fill="#FFD13B"/><rect x="24" y="9" width="5" height="28" rx="2.5" fill="#FFBE0B"/><rect x="30" y="11" width="5" height="26" rx="2.5" fill="#FFD13B"/><rect x="36" y="8" width="5" height="29" rx="2.5" fill="#FFBE0B"/><rect x="42" y="14" width="5" height="23" rx="2.5" fill="#FFD13B"/><path d="M14 27h36l-4 28a4 4 0 0 1-4 3.5H22a4 4 0 0 1-4-3.5l-4-28Z" fill="#2BB673"/><path d="M14 27c6 5 30 5 36 0l-1 5c-7 5-27 5-34 0l-1-5Z" fill="#21965D"/></svg>',
    ukrainian: '<svg viewBox="0 0 64 64"><defs><linearGradient id="guk1" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#1E88E5"/><stop offset="50%" stop-color="#2997FF"/><stop offset="100%" stop-color="#1565C0"/></linearGradient><linearGradient id="guk2" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#FFD600"/><stop offset="50%" stop-color="#FFEE58"/><stop offset="100%" stop-color="#FBC02D"/></linearGradient></defs><path d="M8 16c14-5 34 5 48 0v16c-14 5-34-5-48 0V16Z" fill="url(#guk1)"/><path d="M8 32c14-5 34 5 48 0v16c-14 5-34-5-48 0V32Z" fill="url(#guk2)"/></svg>',
    soup: '<svg viewBox="0 0 64 64"><path d="M10 30h44c0 14-9 23-22 23S10 44 10 30Z" fill="#3A3D47"/><ellipse cx="32" cy="30" rx="22" ry="9" fill="#525663"/><ellipse cx="32" cy="30" rx="18" ry="6.5" fill="#D84315"/><circle cx="24" cy="29" r="3" fill="#FF8A65"/><circle cx="36" cy="31" r="2.8" fill="#FFD54F"/><circle cx="31" cy="27" r="2.2" fill="#66BB6A"/><ellipse cx="40" cy="28" rx="3" ry="1.8" fill="#FFAB91"/></svg>',
    discount: '<svg viewBox="0 0 64 64"><rect x="10" y="14" width="44" height="36" rx="12" fill="#E53935"/><text x="32" y="39" text-anchor="middle" fill="#FFFFFF" font-size="22" font-weight="800" font-family="sans-serif">%</text></svg>',
    favHeart: '<svg viewBox="0 0 110 110"><defs><linearGradient id="gfh" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FF5470"/><stop offset="100%" stop-color="#D6294B"/></linearGradient></defs><circle cx="48" cy="40" r="30" fill="url(#gfh)"/><path d="M48 54.5 34.8 42.3a8.8 8.8 0 0 1 12.4-12.4l.8.9.8-.9a8.8 8.8 0 0 1 12.4 12.4L48 54.5Z" fill="#FFFFFF"/><path d="M56 54c-3-4 2-9 6-5l7 7V43c0-4 6-4 6 0v12c2-3 7-2 7 2v4c2-2 6-1 6 3v12c0 9-7 16-16 16h-5c-6 0-11-3-14-8l-8-12c-3-4 2-8 6-5l5 5V54Z" fill="#E5A276"/><rect x="65" y="79" width="32" height="18" rx="6" transform="rotate(-18 81 88)" fill="#2BB673"/></svg>',
    riderArt: '<svg viewBox="0 0 124 110"><rect x="6" y="28" width="54" height="58" rx="12" fill="#32BB78"/><path d="M6 40h54v34H6z" fill="#29A668"/><text x="33" y="55" text-anchor="middle" fill="#FFFFFF" font-size="10.5" font-weight="800" font-family="sans-serif">ChillGo</text><text x="33" y="68" text-anchor="middle" fill="#D6FCE8" font-size="9.5" font-weight="700" font-family="sans-serif">Рівне</text><circle cx="80" cy="31" r="14" fill="#E09B6B"/><path d="M66 29c0-9 6-15 14-15s14 6 14 15H66Z" fill="#32BB78"/><rect x="64" y="25" width="26" height="5" rx="2.5" fill="#24945C"/><path d="M58 54c4-7 12-10 22-10 12 0 20 6 23 18l4 24H56l2-32Z" fill="#2A2D36"/><path d="M64 46h28l-4 40H60l4-40Z" fill="#32BB78" opacity=".88"/><circle cx="103" cy="74" r="9" fill="#E09B6B"/></svg>'
  };

  /* ---------- Помічники номера телефону та ключа користувача ---------- */
  function uaLocalDigits(v) {
    let d = String(v || '').replace(/\D/g, '');
    if (d.length > 9 && d.indexOf('380') === 0) d = d.slice(3);
    if (d.charAt(0) === '0') d = d.slice(1);
    return d.slice(0, 9);
  }
  function fmtUaLocal(d) {
    const x = String(d || '').replace(/\D/g, '').slice(0, 9);
    return [x.slice(0, 2), x.slice(2, 5), x.slice(5, 7), x.slice(7, 9)].filter(Boolean).join(' ');
  }
  function fmtUaFull(p) {
    const d = uaLocalDigits(p);
    return d.length === 9 ? '+380 ' + fmtUaLocal(d) : '';
  }

  /* ---------- Стан UI ---------- */
  const initSession = lsGet(SESSION_KEY, null);
  const ui = {
    session: initSession,
    theme: lsGet(THEME_KEY, 'dark'),
    favs: lsGet(FAVS_KEY, []),
    screen: 'home', step: 'google', phone: '', sentCode: '',
    coPhone: uaLocalDigits(initSession && initSession.phone),
    cat: 'all', q: '', sq: '', stab: 'all', sort: 'pop', onlyPromo: false, onlyTop: false,
    venueId: null, vq: '', vSearchOpen: false, trackId: null, tab: 'home',
    cart: lsGet(CART_KEY, { venueId: null, items: {} }),
    payment: lsGet('sh_payment', 'cash'), comment: '', addr: lsGet('sh_addr', null) || { street: 'Вкажіть адресу', lat: E.CENTER.lat, lng: E.CENTER.lng, none: true }, deals: {}, speed: 'std', instr: 'Зустрінемося біля дверей', change: false, prev: 'home', fitKey: null,
    dishModal: null, editField: null, showRouteOnInfo: false, rewardId: null
  };
  applyTheme(ui.theme);
  if (!ui.session) ui.screen = 'auth';
  const userKey = () => (ui.session && (ui.session.userKey || (ui.session.uid ? 'g_' + ui.session.uid : '') || ui.session.phone)) || '';

  const FAKE = /Соборна, 112|Гагаріна, 16|Чорновола, 91|Шухевича, 14|Теліги, 26/;
  if (FAKE.test(ui.addr.street)) { ui.addr = { street: 'Вкажіть адресу', lat: E.CENTER.lat, lng: E.CENTER.lng, none: true }; lsSet('sh_addr', null); }
  lsSet('sh_addrs', lsGet('sh_addrs', []).filter((a) => !FAKE.test(a.street)));
  const S = () => Store.get();
  const venueById = (id) => S().venues.find((v) => v.id === id);
  const isMyOrder = (o) => {
    if (!ui.session || !o || !o.customer) return false;
    if (ui.session.uid && o.customer.uid === ui.session.uid) return true;
    return !!(ui.session.phone && o.customer.phone && o.customer.phone === ui.session.phone);
  };
  const myOrders = () => S().orders.filter(isMyOrder).sort((a, b) => b.createdAt - a.createdAt);
  const activeOrder = () => myOrders().find((o) => ['await_pay', 'pay_check', 'confirm', 'new', 'cooking', 'ready', 'delivering', 'near'].includes(o.status));
  function saveCart() { lsSet(CART_KEY, ui.cart); }
  function isFav(id) { return ui.favs.includes(id); }

  function cartLines() {
    const v = venueById(ui.cart.venueId);
    if (!v) return [];
    return Object.keys(ui.cart.items).map((id) => {
      const d = v.menu.find((x) => x.id === id);
      return d ? { d: d, qty: ui.cart.items[id] } : null;
    }).filter(Boolean);
  }
  const cartCount = () => cartLines().reduce((a, l) => a + l.qty, 0);
  const cartSum = () => cartLines().reduce((a, l) => a + l.qty * l.d.price, 0);
  function go(screen, extra) { ui.prev = ui.screen; ui.screen = screen; if (extra) Object.assign(ui, extra); draw(); }

  /* ---------- Помічники закладів ---------- */
  const HAS_PLUS = { v1: true, v3: true };
  const DISC_MAP = {}; // лише справжні знижки, які враховуються в ціні

  const venueCardCache = new Map();
  function venueFeedBlock(v) {
    const open = v.work === 'open';
    const plus = !!HAS_PLUS[v.id];
    const disc = DISC_MAP[v.id];
    const freeNow = isFreeLoyaltyDelivery();
    const dishes = v.menu.slice(0, 6);
    const cacheKey = [
      v.id, v.name, v.work, v.fee, v.eta, v.rating, v.reviews, v.photo,
      ui.tab, freeNow ? 1 : 0, disc || '',
      dishes.map((d) => d.id + ':' + d.price + ':' + d.photo + ':' + d.name).join(',')
    ].join('|');
    const cached = venueCardCache.get(cacheKey);
    if (cached) return cached;
    const statusTxt = !open
      ? (v.work === 'pause' ? 'Лише передзамовлення' : 'Тимчасово закрито')
      : (v.eta + ' хв · ' + feeHtml(v.fee));
    const html = '<div class="vblock">' +
      '<div class="vblock-head" data-act="openVenue" data-id="' + v.id + '">' +
        '<div class="vthumb ' + (open ? '' : 'dim') + '"><img src="' + E.foodImg(v.photo) + '" alt="" loading="lazy" decoding="async">' +
          (open ? '' : '<span class="vthumb-ov">' + (v.work === 'pause' ? cico('calendar', 18) : icon('lock', 17)) + '</span>') +
        '</div>' +
        '<div class="vblock-meta">' +
          '<div class="vblock-name-row"><span class="vblock-name">' + esc(v.name) + '</span>' +
            (plus ? '<span class="plus-badge">' + icon('plus', 13) + '</span>' : '') +
          '</div>' +
          '<div class="vblock-sub"><span>' + (open && ui.tab === 'home' ? '<i class="live"></i>Відчинено • Доставка ' + v.eta + ' хв · ' + feeHtml(v.fee) : statusTxt) + '</span>' +
            '<span class="star-inline">' + icon('star', 12) + ' ' + (v.rating ? v.rating.toFixed(1) : 'New') + (v.reviews ? ' (' + v.reviews + '+)' : '') + '</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      (dishes.length ? '<div class="vdishes" data-keep="vd_' + v.id + '">' +
        dishes.map((d) =>
          '<div class="hdish" data-act="openVenueDish" data-vid="' + v.id + '" data-did="' + d.id + '">' +
            '<div class="hdish-img"><img src="' + E.foodImg(d.photo) + '" alt="" loading="lazy" decoding="async">' +
              (disc ? '<span class="disc-pill">' + disc + '</span>' : '') +
            '</div>' +
            '<div class="hdish-price">' + fmt(d.price) + '</div>' +
            '<div class="hdish-name">' + esc(d.name) + '</div>' +
          '</div>'
        ).join('') +
      '</div>' : '') +
    '</div>';
    if (venueCardCache.size > 120) venueCardCache.clear();
    venueCardCache.set(cacheKey, html);
    return html;
  }

  /* ==========================================================================
     ЕКРАН 0: АВТОРИЗАЦІЯ (чисто через Google)
     ========================================================================== */
  function screenAuth() {
    window.Hello.onDone = (sess, cloudRes) => {
      ui.session = sess;
      ui.coPhone = uaLocalDigits(sess && sess.phone);
      lsSet(SESSION_KEY, ui.session);
      const uKey = userKey();
      const u = cloudRes && cloudRes.user;
      if (u && uKey && window.Bonus && window.Bonus.syncFromCloud) window.Bonus.syncFromCloud(uKey, u);
      actions.goHome();
      UI.toast(cloudRes && cloudRes.existing ? 'З поверненням, ' + ui.session.name + '! ✓' : 'Вхід через Google виконано ✓ Баланс: 0 Чіл-балів', 'ok');
      window.Native.ask();
    };
    const html = window.Hello.view();
    setTimeout(() => { if (window.Hello && window.Hello.resumeRedirect) window.Hello.resumeRedirect(); }, 0);
    return html;
  }

  /* Фонова синхронізація профілю й бонусів з Firebase /users/{userKey} при старті */
  const initUserKey = userKey();
  if (ui.session && initUserKey && window.Cloud && window.Cloud.userGet) {
    window.Cloud.userGet(initUserKey).then((u) => {
      if (!u || !ui.session) return;
      let changed = false;
      if (u.name && u.name !== ui.session.name) { ui.session.name = u.name; changed = true; }
      if (u.email && u.email !== ui.session.email) { ui.session.email = u.email; changed = true; }
      if (u.phone && !ui.session.phone) { ui.session.phone = u.phone; changed = true; }
      if (u.phone && !ui.coPhone) ui.coPhone = uaLocalDigits(u.phone);
      if (changed) lsSet(SESSION_KEY, ui.session);
      if (window.Bonus && window.Bonus.syncFromCloud) window.Bonus.syncFromCloud(userKey(), u);
      draw();
    }).catch(() => {});
  }

  /* ==========================================================================
     ЕКРАН 1: ГОЛОВНА (1-to-1 Screenshot 1)
     ========================================================================== */
  const HOME_CATS = [
    { id: 'all', name: 'Усі заклади', art: 'all' },
    { id: 'pizza', name: 'Піца', art: 'pizza' },
    { id: 'burger', name: 'Бургери', art: 'burger' },
    { id: 'sushi', name: 'Суші', art: 'sushi' },
    { id: 'dessert', name: 'Десерти', art: 'dessert' },
    { id: 'drinks', name: 'Напої', art: 'drinks' },
    { id: 'fast', name: 'Фаст-фуд', art: 'fastfood' }
  ];

  function screenHome() {
    const s = S();
    let list = s.venues.filter((v) => v.status === 'approved');
    if (ui.cat === 'promo') list = list.filter((v) => !!DISC_MAP[v.id]);
    else if (ui.cat === 'fast') list = list.filter((v) => v.cats.includes('burger') || v.cats.includes('pizza'));
    else if (ui.cat !== 'all') list = list.filter((v) => v.cats.includes(ui.cat));
    if (ui.q) {
      const q = ui.q.toLowerCase();
      list = list.filter((v) => v.name.toLowerCase().includes(q) || v.desc.toLowerCase().includes(q) || v.menu.some((d) => d.name.toLowerCase().includes(q)));
    }
    const act = activeOrder();

    return '<div class="scroll home" data-keep="home">' +
      '<header class="bolt-header">' +
        '<button class="addr-bar" data-act="openAddr">' +
          '<span class="addr-pin">' + cico('pinSolid', 22) + '</span>' +
          '<span class="addr-lines"><span class="addr-street">' + esc(ui.addr.street) + '</span><span class="addr-city">Рівне 33017</span></span>' +
        '</button>' +
        '<div class="searchbar">' +
          '<span class="s-ico">' + icon('search', 20) + '</span>' +
          '<input id="q" placeholder="Шукай заклади та страви" autocomplete="off" value="' + esc(ui.q) + '">' +
          (ui.q ? '<button class="s-btn" data-act="clearQ" aria-label="Очистити">' + icon('x', 18) + '</button>' : '<button class="s-btn" data-act="tab" data-id="search" aria-label="Фільтри">' + cico('sliders', 20) + '</button>') +
        '</div>' +
      '</header>' +
      (ui.q ? '' : '<div class="promo"><div><b>Грай і заробляй до 2 Чіл-балів/день</b><small>1 бал = 1 ₴ · кешбек 2% із замовлень · оновлення о 00:00</small><button data-act="game">Грати зараз</button></div><div data-cat="home"></div></div>') +
      '<div class="bf-h2"><span>Що шукаєш?</span></div>' +
      '<div class="cat-grid-scroll" data-keep="cats">' +
        HOME_CATS.map((c) =>
          '<button class="cat-pill ' + (ui.cat === c.id ? 'on' : '') + '" data-act="cat" data-id="' + c.id + '">' +
            '<span class="cat-ill">' + (ART[c.art] || ART.all) + '</span>' + esc(c.name) +
          '</button>'
        ).join('') +
      '</div>' +
      '<div class="bf-h2" style="margin-top:6px"><span>Переглянути всі заклади</span></div>' +
      '<div class="vfeed">' +
        (list.length ? list.map(venueFeedBlock).join('') : '<div class="empty">' + icon('search', 34) + '<p>За вашим запитом нічого не знайдено</p><button class="btn btn-soft btn-sm" data-act="resetFilter">Показати всі заклади</button></div>') +
      '</div>' +
      '<div style="height:' + (act && cartCount() ? 220 : act || cartCount() ? 150 : 84) + 'px"></div>' +
    '</div>' + cartBar() +
    (act ? '<div class="float-order" data-act="track" data-id="' + act.id + '"><div class="spin-dot"></div><div class="grow"><b>' + stageTitle(act) + '</b><small>Замовлення №' + act.id + ' · ' + esc(venueById(act.venueId).name) + '</small></div>' + icon('right', 18) + '</div>' : '');
  }

  /* ==========================================================================
     ЕКРАН 2: ПОШУК І НАТХНЕННЯ (1-to-1 Screenshot 4)
     ========================================================================== */
  const INSPIRATIONS = [
    { label: 'Піца', art: 'pizza', cat: 'pizza' },
    { label: 'Фаст-фуд', art: 'fastfood', cat: 'burger' },
    { label: 'Суші', art: 'sushi', cat: 'sushi' },
    { label: 'Українська кухня', art: 'ukrainian', q: '' },
    { label: 'Суп і рамен', art: 'soup', q: 'Рамен' },
    { label: 'Десерт', art: 'dessert', cat: 'dessert' },
    { label: 'Кава та напої', art: 'drinks', cat: 'drinks' }
  ];
  const SORT_LABELS = { pop: 'Сортування', rating: 'За рейтингом', fee: 'Дешевша доставка' };

  function screenSearch() {
    const s = S();
    let list = s.venues.filter((v) => v.status === 'approved');
    if (ui.stab === 'rest') list = list.filter((v) => v.cats.some((c) => ['pizza', 'burger', 'sushi'].includes(c)));
    if (ui.stab === 'cafe') list = list.filter((v) => v.cats.some((c) => ['dessert', 'drinks'].includes(c)));
    if (ui.onlyPromo) list = list.filter((v) => !!DISC_MAP[v.id]);
    if (ui.onlyTop) list = list.filter((v) => v.rating >= 4.8);
    if (ui.sq) {
      const q = ui.sq.toLowerCase();
      list = list.filter((v) =>
        v.name.toLowerCase().includes(q) ||
        v.desc.toLowerCase().includes(q) ||
        v.cats.some((c) => c.includes(q)) ||
        v.menu.some((d) => d.name.toLowerCase().includes(q) || d.cat.toLowerCase().includes(q))
      );
    }
    if (ui.sort === 'rating') list = list.slice().sort((a, b) => b.rating - a.rating);
    if (ui.sort === 'fee') list = list.slice().sort((a, b) => a.fee - b.fee);

    const filtering = !!(ui.sq || ui.onlyPromo || ui.onlyTop || ui.stab !== 'all' || ui.sort !== 'pop');

    return '<div class="scroll" data-keep="search">' +
      '<div class="search-top">' +
        '<div class="searchbar">' +
          '<span class="s-ico">' + icon('search', 20) + '</span>' +
          '<input id="sq" placeholder="Шукай ресторани" autocomplete="off" value="' + esc(ui.sq) + '">' +
          (ui.sq ? '<button class="s-btn" data-act="clearSQ" aria-label="Очистити">' + icon('x', 18) + '</button>' : '<button class="s-btn" data-act="cycleSort" aria-label="Сортування">' + cico('sliders', 20) + '</button>') +
        '</div>' +
        '<div class="stabs">' +
          '<button class="' + (ui.stab === 'all' ? 'on' : '') + '" data-act="stab" data-id="all">Усі</button>' +
          '<button class="' + (ui.stab === 'rest' ? 'on' : '') + '" data-act="stab" data-id="rest">Ресторани</button>' +
          '<button class="' + (ui.stab === 'cafe' ? 'on' : '') + '" data-act="stab" data-id="cafe">Кав’ярні</button>' +
        '</div>' +
      '</div>' +
      '<div class="fchips" data-keep="fchips">' +
        '<button class="fchip ' + (ui.sort !== 'pop' ? 'on' : '') + '" data-act="cycleSort">' + cico('sort', 15) + ' ' + SORT_LABELS[ui.sort] + ' ' + icon('down', 14) + '</button>' +
        '<button class="fchip ' + (ui.onlyPromo ? 'on' : '') + '" data-act="togglePromo">' + cico('tag', 15) + ' Вигідні пропозиції</button>' +
        '<button class="fchip ' + (ui.onlyTop ? 'on' : '') + '" data-act="toggleTop">' + icon('star', 14) + ' 4.8+</button>' +
      '</div>' +
      (!filtering
        ? '<div class="bf-h2"><span>Знайди натхнення</span></div>' +
          '<div class="insp-grid">' +
            INSPIRATIONS.map((it, idx) =>
              '<button class="insp-card" data-act="pickInsp" data-idx="' + idx + '"><b>' + esc(it.label) + '</b><span class="insp-art">' + (ART[it.art] || ART.all) + '</span></button>'
            ).join('') +
          '</div>'
        : '<div class="bf-h2"><span>Результати (' + list.length + ')</span><button class="see-all" data-act="resetSearch">Скинути</button></div>' +
          '<div class="vfeed">' +
            (list.length ? list.map(venueFeedBlock).join('') : '<div class="empty">' + icon('search', 34) + '<p>Нічого не знайдено</p></div>') +
          '</div>'
      ) +
      '<div style="height:84px"></div>' +
    '</div>';
  }

  /* ==========================================================================
     ЕКРАН 3: СТОРІНКА ЗАКЛАДУ (1-to-1 Screenshot 5)
     ========================================================================== */
  function dishSheetModal(v) {
    if (!ui.dishModal) return '';
    const d = v.menu.find((x) => x.id === ui.dishModal.id);
    if (!d) return '';
    const qty = ui.dishModal.qty || 1;
    const extra = ui.dishModal.extra || 0;
    const unit = d.price + extra;
    return '<div class="modal-backdrop" data-act="closeDish">' +
      '<div class="dish-sheet" data-act="noop">' +
        '<div class="sheet-grab"></div>' +
        '<div class="ds-photo"><img src="' + E.foodImg(d.photo) + '" alt="" loading="lazy" decoding="async"><button class="glass-btn ds-close" data-act="closeDish" aria-label="Закрити">' + icon('x', 18) + '</button></div>' +
        '<h2>' + esc(d.name) + '</h2><p class="muted small" style="margin-top:4px">' + esc(d.desc) + '</p>' +
        '<div class="fw7" style="margin-top:16px;font-size:14.5px">Доповнення</div>' +
        '<label class="ds-opt" data-act="toggleOpt" data-p="25"><span>Фірмовий соус (+25,00 ₴)</span><input type="checkbox" ' + (ui.dishModal.s25 ? 'checked' : '') + ' readonly></label>' +
        '<label class="ds-opt" data-act="toggleOpt" data-p="15"><span>Прибори та серветки (+15,00 ₴)</span><input type="checkbox" ' + (ui.dishModal.s15 ? 'checked' : '') + ' readonly></label>' +
        '<div class="row" style="margin-top:18px;gap:12px">' +
          '<div class="stepper inl" style="padding:4px 8px;height:52px"><button data-act="modalQty" data-d="-1">' + icon('minus', 16) + '</button><b>' + qty + '</b><button data-act="modalQty" data-d="1">' + icon('plus', 16) + '</button></div>' +
          '<button class="btn btn-green btn-lg grow" data-act="confirmDish">Додати · ' + fmt(unit * qty) + '</button>' +
        '</div>' +
      '</div></div>';
  }

  function screenVenue() {
    const v = venueById(ui.venueId);
    if (!v) return screenHome();
    const open = v.work === 'open';
    const fav = isFav(v.id);
    const inCart = ui.cart.venueId === v.id ? ui.cart.items : {};
    const vq = (ui.vq || '').trim().toLowerCase();
    const filteredMenu = vq ? v.menu.filter((d) => d.name.toLowerCase().includes(vq) || d.desc.toLowerCase().includes(vq)) : v.menu;
    const popular = v.menu.slice(0, 3);
    const groups = {};
    filteredMenu.forEach((d) => { (groups[d.cat] = groups[d.cat] || []).push(d); });

    const statusLine = open ? 'Відкрито' : (v.work === 'pause' ? 'Лише передзамовлення' : 'Тимчасово закрито');

    return '<div class="scroll" data-keep="venue">' +
      '<div class="vhero">' +
        '<img src="' + E.foodImg(v.photo) + '" alt="" decoding="async">' +
        '<div class="vhero-bar">' +
          '<button class="glass-btn" data-act="back" aria-label="Назад">' + icon('left', 21) + '</button>' +
          '<div class="vhero-right">' +
            '<button class="glass-btn ' + (fav ? 'fav' : '') + '" data-act="toggleFav" data-id="' + v.id + '" aria-label="Улюблене">' + cico(fav ? 'heartFill' : 'heart', 20) + '</button>' +
            '<button class="glass-btn" data-act="shareVenue" data-id="' + v.id + '" aria-label="Поділитися">' + cico('share', 19) + '</button>' +
            '<button class="glass-btn" data-act="toggleVSearch" aria-label="Пошук у меню">' + icon('search', 19) + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="vhero-title">' +
          '<h1>' + esc(v.name) + '</h1>' +
          '<button class="vhero-detail-btn" data-act="openVenueInfo">' + statusLine + ' · <strong>Детальніше</strong> ' + icon('right', 15) + '</button>' +
        '</div>' +
      '</div>' +

      '<div class="vmetrics">' +
        '<div class="vmet"><div class="vmet-top">' + icon('star', 14) + ' ' + (v.rating ? v.rating.toFixed(1) : 'New') + '</div><div class="vmet-sub">(' + (v.reviews || 10) + '+)</div></div>' +
        '<div class="vmet"><div class="vmet-top">' + icon('bike', 15) + ' ' + feeHtml(v.fee) + '</div><div class="vmet-sub">доставка</div></div>' +
        '<div class="vmet"><div class="vmet-top">' + icon('clock', 14) + ' ' + esc(v.eta) + '</div><div class="vmet-sub">хв</div></div>' +
      '</div>' +

      (ui.vSearchOpen ? '<div class="vmenu-search"><div class="searchbar"><span class="s-ico">' + icon('search', 18) + '</span><input id="vq" placeholder="Пошук у меню закладу" value="' + esc(ui.vq) + '"><button class="s-btn" data-act="toggleVSearch">' + icon('x', 17) + '</button></div></div>' : '') +
      (open ? '' : '<div class="notice red">' + icon('alert', 18) + ' ' + (v.work === 'pause' ? 'Заклад тимчасово на паузі' : 'Заклад зараз закрито') + '</div>') +

      (!vq && popular.length ?
        '<div class="bf-h2" style="padding-top:10px"><span>Найпопулярніше</span><span class="see-all">Всі ' + icon('right', 15) + '</span></div>' +
        '<div class="pop-strip" data-keep="popstrip">' +
          popular.map((d) => {
            const q = inCart[d.id] || 0, can = open && d.stock;
            return '<div class="pop-card" ' + (can ? 'data-act="openDish" data-id="' + d.id + '"' : '') + '>' +
              '<div class="pop-card-img"><img src="' + E.foodImg(d.photo) + '" alt="" loading="lazy" decoding="async"><span class="pop-pill">Популярне</span>' +
                (can ? '<button class="add-circle ' + (q ? 'has-qty' : '') + '" data-act="inc" data-id="' + d.id + '" aria-label="Додати">' + (q ? q : icon('plus', 19)) + '</button>' : '') +
              '</div>' +
              '<div class="hdish-price">' + fmt(d.price) + '</div>' +
              '<div class="hdish-name">' + esc(d.name) + '</div>' +
            '</div>';
          }).join('') +
        '</div>'
      : '') +

      '<div class="vmenu-wrap">' +
        (filteredMenu.length ? Object.keys(groups).map((g) =>
          '<h2 class="grp">' + esc(g) + '</h2>' +
          groups[g].map((d, di) => {
            const q = inCart[d.id] || 0, can = open && d.stock;
            return '<div class="dish ' + (d.stock ? '' : 'stop') + '" ' + (can ? 'data-act="openDish" data-id="' + d.id + '"' : '') + '>' +
              '<div class="dish-left">' +
                (di === 0 ? '<span class="pop-pill">Популярне</span>' : '') +
                '<h4>' + esc(d.name) + '</h4>' +
                '<p>' + esc(d.desc) + '</p>' +
                '<div class="dish-price">' + fmt(d.price) + '</div>' +
              '</div>' +
              '<div class="dphoto"><img src="' + E.foodImg(d.photo) + '" alt="" loading="lazy" decoding="async">' +
                (!d.stock ? '<span class="soldout">Немає</span>' : (can ? (q ? '<div class="stepper"><button data-act="dec" data-id="' + d.id + '">' + icon('minus', 14) + '</button><b>' + q + '</b><button data-act="inc" data-id="' + d.id + '">' + icon('plus', 14) + '</button></div>' : '<button class="add-circle" data-act="inc" data-id="' + d.id + '" aria-label="Додати">' + icon('plus', 18) + '</button>') : '')) +
              '</div>' +
            '</div>';
          }).join('')
        ).join('') : '<div class="empty">' + icon('utensils', 34) + '<p>Страв за запитом не знайдено</p></div>') +
        '<div style="height:100px"></div>' +
      '</div>' +
    '</div>' + cartBar() + dishSheetModal(v);
  }

  /* ==========================================================================
     ЕКРАН 4: ДЕТАЛЬНІШЕ ПРО ЗАКЛАД + ЖИВА МАПА РІВНОГО (1-to-1 Screenshot 6)
     ========================================================================== */
  function screenVenueInfo() {
    const v = venueById(ui.venueId);
    if (!v) return screenHome();
    const open = v.work === 'open';
    const km = E.routeKm(ui.addr, v).toFixed(1).replace('.', ',');
    return '<div class="page">' +
      '<div class="vinfo-head">' +
        '<button data-act="back" aria-label="Назад">' + icon('left', 22) + '</button>' +
        '<button data-act="shareVenue" data-id="' + v.id + '" aria-label="Поділитися">' + cico('share', 20) + '</button>' +
      '</div>' +
      '<div class="scroll vinfo-body" data-keep="vinfo">' +
        '<h1>' + esc(v.name) + '</h1>' +
        '<p class="vinfo-allergy">Запитай у закладу про інгредієнти та способи приготування страв, якщо в тебе є алергія.</p>' +
        '<div class="vinfo-row"><span class="vi-ico">' + (open ? icon('clock', 20) : icon('lock', 20)) + '</span><div><b>' + (open ? 'Відкрито зараз' : 'Тимчасово закрито') + '</b><small>' + (open ? 'Приймає замовлення до 22:30' : 'Відкривається о 09:30') + '</small></div></div>' +
        '<a class="vinfo-row" href="tel:' + esc(v.phone.replace(/\s/g, '')) + '"><span class="vi-ico">' + icon('phone', 20) + '</span><div><b>Зателефонуй нам</b><small>' + esc(v.phone) + '</small></div></a>' +
        '<div class="vinfo-row" style="border-bottom:none;padding-bottom:8px"><span class="vi-ico">' + cico('pinSolid', 21) + '</span><div><b>Показати мапу</b><small>' + esc(v.address) + ', 33000 Рівне, Україна</small></div></div>' +
        '<div class="vinfo-map-box" data-mapslot="vinfo"></div>' +
        '<button class="route-btn" data-act="buildInfoRoute">' + cico('send', 18) + ' Прокласти маршрут' + (ui.showRouteOnInfo ? ' · ' + km + ' км' : '') + '</button>' +
        '<div class="rating-block">' +
          '<div class="rating-sq">' + (v.rating ? v.rating.toFixed(1) : 'New') + '</div>' +
          '<div><b style="font-size:17px">Рейтинг</b><div class="muted small" style="margin-top:2px">на основі ' + (v.reviews || 10) + '+ оцінках</div></div>' +
        '</div>' +
        '<h2 style="font-size:18px;font-weight:800;margin-top:24px">Види послуг</h2>' +
        '<div class="services-grid"><div>• Доставка</div><div>• Передзамовлення</div><div>• Самовивіз</div></div>' +
      '</div>' +
    '</div>';
  }

  /* ==========================================================================
     КОШИК, ОФОРМЛЕННЯ, АДРЕСА, ЗАМОВЛЕННЯ, ВІДСТЕЖЕННЯ
     ========================================================================== */
  function cartBar() {
    const n = cartCount();
    if (!n) return '';
    return '<div class="cartbar"><button class="btn btn-green btn-lg btn-block" data-act="openCart"><span class="cart-pill-cnt">' + n + '</span><span class="cart-pill-mid">Переглянути кошик</span><b>' + fmt(cartSum()) + '</b></button></div>';
  }

  function isFreeLoyaltyDelivery() {
    const d = doneCount();
    return d === 0 || (d >= 10 && d % 10 === 0);
  }
  function checkoutState() {
    const s = S(), v = venueById(ui.cart.venueId);
    const inZone = !ui.addr.none && E.Dispatch.inZone(s, ui.addr);
    const open = v && v.work === 'open' && v.status === 'approved';
    const free = isFreeLoyaltyDelivery();
    return { v: v, inZone: inZone, open: open, sum: cartSum(), fee: v && !free ? v.fee : 0, baseFee: v ? v.fee : 0, free: free };
  }

  const SERVICE = 0.1, FREE_FROM = 500;
  const flagKey = () => 'hasCompletedFirstOrder:' + userKey();
  const freeFirst = () => doneCount() === 0;
  const feeHtml = (fee) => isFreeLoyaltyDelivery() ? '<span class="ff">0 ₴</span> <s class="ff-old">' + fmt(fee) + '</s>' : fmt(fee);
  const isFirstOrder = () => !!ui.session && !S().orders.some((o) => isMyOrder(o) && !/cancel|reject/.test(o.status));
  function activeReward() {
    const uKey = userKey();
    if (!ui.rewardId || !uKey || !window.Bonus) return null;
    const rw = (window.Bonus.get(uKey).rewards || []).find((r) => r.id === ui.rewardId);
    if (!rw) ui.rewardId = null;
    return rw || null;
  }
  function money() {
    const c = checkoutState();
    const dealLines = cartLines().reduce((a, l) => a + (ui.deals[l.d.id] ? l.d.price * l.qty : 0), 0);
    const dealDisc = Math.round(dealLines * 0.2);
    const baseForOffer = Math.max(0, c.sum - dealLines);
    const rw = !ui.promo ? activeReward() : null;
    const rwRes = rw && window.Bonus && window.Bonus.calcReward ? window.Bonus.calcReward(rw, c.sum, c.fee) : { ok: false, disc: 0, freeDel: false, need: 0 };
    let offerDisc = 0, offerLabel = '', freeByReward = false, rewardNeed = 0;
    if (ui.promo && ui.promo.pct) {
      const pct = Math.min(50, Number(ui.promo.pct) || 0);
      offerDisc = Math.round(baseForOffer * pct / 100);
      offerLabel = 'Промокод ' + ui.promo.code + ' (−' + pct + '%)';
    } else if (rw) {
      if (rwRes.ok) {
        if (rwRes.freeDel) { freeByReward = true; offerLabel = 'Акція: ' + rw.title; }
        else { offerDisc = Math.min(baseForOffer, rwRes.disc); offerLabel = 'Акція: ' + rw.title; }
      } else {
        rewardNeed = rwRes.need || 0;
      }
    }
    const disc = dealDisc + offerDisc;
    const service = Math.round((c.sum - disc) * SERVICE);
    const std = (c.sum - disc >= FREE_FROM || freeByReward || c.free) ? 0 : c.fee;
    const fee = ui.speed === 'fast' ? ((freeByReward || c.free) ? 30 : c.fee + 30) : std;
    return Object.assign(c, {
      disc: disc, dealDisc: dealDisc, offerDisc: offerDisc, offerLabel: offerLabel,
      freeByReward: freeByReward, reward: rw, rewardOk: rwRes.ok, rewardNeed: rewardNeed,
      service: service, std: std, del: fee, total: Math.max(0, c.sum - disc + service + fee + (ui.tip || 0))
    });
  }
  function screenCheckout() {
    const lines = cartLines();
    if (!lines.length) return '<div class="page"><div class="pg-head"><button class="icon-btn" data-act="back">' + icon('left') + '</button><h2>Кошик</h2></div><div class="empty"><p>Кошик порожній</p><button class="btn btn-green" data-act="goHome">До закладів</button></div></div>';
    const c = money(), addr = !ui.addr.none && c.inZone;
    const coDigits = uaLocalDigits(ui.coPhone);
    const phoneOk = coDigits.length === 9;
    const slideHint = !addr ? 'Спочатку вкажіть адресу в зоні доставки' : (!phoneOk ? 'Вкажіть номер телефону (+380) у блоці адреси' : (!c.open ? 'Заклад зараз не приймає замовлення' : 'Проведи, щоб підтвердити'));
    const uKey = userKey();
    const myRewards = uKey && window.Bonus ? (window.Bonus.get(uKey).rewards || []) : [];
    const chip = (act, id, on, text) => '<button class="co-chip ' + (on ? 'on' : '') + '" data-act="' + act + '" data-id="' + id + '">' + text + '</button>';
    const inp = (id, ph, wide) => '<input id="co_' + id + '" class="co-in' + (wide ? ' wide' : '') + '" placeholder="' + ph + '" value="' + esc(ui[id] || '') + '">';
    const radio = (id, title, time, price, badge) => '<button class="co-radio ' + (ui.speed === id ? 'on' : '') + '" data-act="speed" data-id="' + id + '"><span><b>' + title + '</b><small>' + time + '</small>' + (badge ? '<em>' + badge + '</em>' : '') + '</span><b>' + fmt(price) + '</b><i></i></button>';
    const sum = (a, b) => '<div class="row between co-sum"><span>' + a + '</span><span>' + b + '</span></div>';
    const up = c.v.menu.filter((d) => d.stock && !ui.cart.items[d.id]).sort((a, b) => a.price - b.price).slice(0, 5);
    const rwHtml = myRewards.length
      ? '<div class="co-rewards">' + myRewards.map((r) => {
          const calc = window.Bonus.calcReward(r, c.sum, c.fee);
          const on = !ui.promo && ui.rewardId === r.id;
          return '<button type="button" class="co-rw' + (on ? ' on' : '') + '" data-act="pickReward" data-id="' + esc(r.id) + '">' +
            '<span><b>' + esc(r.icon + ' ' + r.title) + '</b><small>' + (calc.ok ? 'Готово до застосування' : 'Ще ' + fmt(calc.need) + ' до мін. суми ' + fmt(r.minOrder)) + '</small></span>' +
            '<span class="co-rw-tag">' + (on ? 'Обрано ✓' : 'Обрати') + '</span></button>';
        }).join('') + '</div>'
      : '';
    return '<div class="page co"><div class="pg-head"><button class="icon-btn" data-act="back">' + icon('left') + '</button><h2>' + esc(c.v.name) + '</h2><button class="icon-btn" data-act="clearCart" aria-label="Очистити">🗑</button></div><div class="scroll" data-keep="co">' +
      '<section>' + lines.map((l) => '<div class="co-line"><img src="' + E.foodImg(l.d.photo) + '" alt="" loading="lazy" decoding="async"><div class="grow"><b>' + esc(l.d.name) + '</b><small>' + esc(l.d.desc || '') + '</small><b>' + fmt(l.d.price) + '</b></div><div class="co-step"><button data-act="dec" data-id="' + l.d.id + '">−</button><b>' + l.qty + '</b><button data-act="inc" data-id="' + l.d.id + '">+</button></div></div>').join('') +
        '<button class="co-more" data-act="openVenue" data-id="' + c.v.id + '">+ Додати ще</button>' +
        (up.length ? '<h3>Часто замовляють</h3><div class="co-up">' + up.map((d) => '<div><div class="co-pic"><img src="' + E.foodImg(d.photo) + '" alt="" loading="lazy" decoding="async"><em>−20%</em><button data-act="deal" data-id="' + d.id + '">+</button></div><b>' + fmt(d.price * 0.8) + '</b> <s>' + fmt(d.price) + '</s><small>' + esc(d.name) + '</small></div>').join('') + '</div>' : '') + '</section>' +
      '<section><h3>Доставка чи самовивіз?</h3>' + radio('fast', 'Пріоритетна доставка', '10–25 хв', (c.freeByReward || c.free) ? 30 : c.fee + 30, 'Прямо до тебе') + radio('std', 'Стандартна доставка', '15–30 хв', c.std) + '<div class="co-radio off"><span><b>Самовивіз</b><small>Поки недоступний</small></span><b>' + fmt(0) + '</b><i></i></div></section>' +
      '<section>' + rwHtml + '<div class="co-promo"><input id="promo" placeholder="Промокод (напр. ПЕРШИЙ)" aria-label="Промокод" autocapitalize="characters" value="' + esc(ui.promo ? ui.promo.code : '') + '"><button class="btn btn-soft btn-sm" data-act="' + (ui.promo ? 'clearPromo' : 'applyPromo') + '">' + (ui.promo ? 'Прибрати ×' : 'Застосувати') + '</button></div>' +
        (c.reward && !c.rewardOk ? '<p class="co-err" style="margin:6px 0">Для «' + esc(c.reward.title) + '» додайте ще ' + fmt(c.rewardNeed) + '</p>' : '') +
        sum('<b>Разом</b>', '<b>' + fmt(c.sum) + '</b>') +
        (c.dealDisc ? sum('Знижка на доп. страви (−20%)', '−' + fmt(c.dealDisc)) : '') +
        (c.offerDisc ? sum(esc(c.offerLabel), '−' + fmt(c.offerDisc)) : (c.freeByReward ? sum(esc(c.offerLabel), '0 ₴') : '')) +
        sum('Сервісний збір (10%)', fmt(c.service)) + sum('Доставка', fmt(c.del)) +
        '<div class="co-free">' + (c.free ? (doneCount() === 0 ? 'Перша доставка безкоштовна! ✓' : 'Кожна 10-та доставка безкоштовна! ✓') : c.freeByReward ? 'Безкоштовна доставка за акцією Чіл-балів ✓' : c.sum - c.disc >= FREE_FROM ? 'Стандартна доставка безкоштовна' : 'Ще ' + fmt(FREE_FROM - c.sum + c.disc) + ' до безкоштовної доставки') + '</div>' + sum('<b>Всього</b>', '<b>' + fmt(c.total) + '</b>') + '</section>' +
      '<section><button class="co-addr" data-act="pickMap">📍 ' + esc(ui.addr.street) + ' ›</button>' + (ui.addr.none ? '' : '<div class="co-map"><div data-mapslot="co"></div><button data-act="pickMap">Змінити точку</button></div>') + (!ui.addr.none && !c.inZone ? '<p class="co-err">Ця адреса поза межами зони доставки ChillGo</p>' : '') +
        '<div class="co-phone-box">' +
          '<label class="co-lbl" for="co_phone">Номер телефону для доставки <em>*</em></label>' +
          '<div class="co-tel' + (phoneOk ? ' ok' : (coDigits.length ? ' bad' : '')) + '">' +
            '<span>+380</span>' +
            '<input id="co_phone" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="12" placeholder="97 123 45 67" value="' + esc(fmtUaLocal(coDigits)) + '" aria-required="true">' +
            '<i class="co-tel-ok"' + (phoneOk ? '' : ' hidden') + '>✓</i>' +
          '</div>' +
          '<small class="co-tel-hint' + (!phoneOk && coDigits.length ? ' err' : (phoneOk ? ' ok' : '')) + '">' +
            (phoneOk ? 'Кур’єр та заклад зможуть зв’язатися з вами' : 'Обов’язково введіть 9 цифр після +380 — потрібен лише для доставки') +
          '</small>' +
        '</div>' +
        '<div class="co-grid">' + inp('flat', 'Квартира або номер приміщення', 1) + inp('entrance', 'Під’їзд/Вхід') + inp('code', 'Код під’їзду/дверей') + inp('floor', 'Поверх', 1) + inp('landmark', 'Орієнтир', 1) + '</div><h3>Інструкції щодо доставки</h3><div class="co-chips">' + ['Зустрінемося біля дверей', 'Залиште біля моїх дверей', 'Зустрінемося на вулиці'].map((t) => chip('instr', t, ui.instr === t, t)).join('') + '</div><div class="co-grid">' + inp('note', '*Примітка', 1) + '</div><small>*Необхідно</small></section>' +
      '<section><h3>Оплата</h3><div class="co-chips">' + chip('pay', 'transfer', ui.payment === 'transfer', '🏦 Переказ з банку (QR)') + chip('pay', 'cash', ui.payment !== 'transfer', '💵 Готівка з підтвердженням') + '</div>' +
        (ui.payment !== 'transfer' ? '<label class="co-check"><input type="checkbox" id="co_change"' + (ui.change ? ' checked' : '') + '> Я погоджуюсь із тим, що у кур’єра може не бути решти</label>' : '') +
        '<h3>Чайові кур’єру</h3><div class="co-chips">' + [0, 20, 50].map((t) => chip('tip', t, (ui.tip || 0) === t, t ? t + ' ₴' : 'Без')).join('') + '</div>' + sum('<b>Всього</b>', '<b>' + fmt(c.total) + '</b>') + '</section><div style="height:110px"></div></div>' +
      '<div class="co-slide' + (addr && c.open && phoneOk ? '' : ' off') + '"><span><b>Замовити</b><small>' + slideHint + '</small></span><button aria-label="Замовити">→</button></div></div>';
  }

  function screenAddr() {
    const list = lsGet('sh_addrs', []);
    return '<div class="page"><div class="pg-head"><button class="icon-btn" data-act="back">' + icon('left') + '</button><h2>Мої адреси</h2></div><div class="scroll pad">' +
      (list.length ? list.map((a, i) => '<button class="addr-row ' + (ui.addr.street === a.street ? 'on' : '') + '" data-act="pickAddr" data-id="' + i + '">📍<div class="grow" style="text-align:left"><b>' + esc(a.street) + '</b></div></button>').join('') : '<p class="muted">У вас ще немає збережених адрес</p>') +
      '<button class="btn btn-green btn-block" data-act="pickMap">+ Додати адресу на карті</button></div></div>';
  }

  function stageIndex(o) { return { confirm: 0, pay_check: 0, new: 0, cooking: 1, ready: 1, delivering: 2, near: 2, delivered: 3 }[o.status] || 0; }
  function stageTitle(o) {
    return { await_pay: 'Очікує оплати', pay_check: 'Очікує перевірки оплати', confirm: 'Очікує підтвердження менеджера', new: 'Очікуємо підтвердження закладу', cooking: 'Готуємо замовлення', ready: o.courierId ? 'Замовлення готове — кур’єр поруч' : 'Замовлення готове', near: 'Кур’єр вже поруч', delivering: 'Кур’єр везе замовлення', delivered: 'Замовлення доставлено', rejected: 'Заклад не зміг прийняти замовлення', cancelled: 'Замовлення скасовано' }[o.status];
  }

  function screenPay(o) {
    const link = E.nbuLink(S(), o.total, o.id), q = window.qrcode(0, 'M');
    q.addData(link); q.make();
    return '<div class="scroll pay"><button class="icon-btn" data-act="goHome" aria-label="Назад">' + icon('left') + '</button><h2>Оплата замовлення №' + esc(o.id) + '</h2>' +
      '<h1>До сплати: ' + Number(o.total).toFixed(2) + ' ₴</h1><div class="pay-qr">' + q.createSvgTag({ cellSize: 4, margin: 16, scalable: true }) + '</div>' +
      '<p>Відскануйте QR у банківському додатку або скористайтеся кнопкою. Перевірте отримувача й суму перед оплатою. <b>Відкриття посилання саме по собі не підтверджує оплату</b> — після переказу натисніть кнопку нижче, і модератор перевірить надходження.</p>' +
      '<a class="btn btn-block btn-green" href="' + esc(link) + '" target="_blank" rel="noopener">Відкрити в додатку банку (Monobank / Приват24 / інші)</a>' +
      '<button class="btn btn-block" data-act="shareLink" data-id="' + esc(link) + '">Поділитися або скопіювати посилання</button>' +
      '<button class="btn btn-block btn-green" data-act="paid" data-id="' + esc(o.id) + '">Я переказав кошти — надіслати на перевірку ✓</button>' +
      '<button class="btn btn-block btn-red-soft" data-act="cancel" data-id="' + esc(o.id) + '">Скасувати замовлення</button></div>';
  }

  /* Кур’єр замовлення: для хмарних замовлень дані з Firebase, інакше з локального списку */
  function courierOf(s, o) {
    if (!o.courierId) return null;
    if (!o.send) return s.couriers.find((c) => c.id === o.courierId) || null;
    const spot = o.courierLocation || {};
    const trMap = { Вело: 'bike', Мото: 'scooter', Авто: 'car', bike: 'bike', scooter: 'scooter', car: 'car' };
    return { name: o.courierName || 'Кур’єр', phone: o.courierPhone || '', transport: trMap[o.courierTransport] || 'scooter', lat: spot.lat, lng: spot.lng };
  }
  function courierCard(o, courier) {
    const phone = String(courier.phone || '').replace(/[^+\d]/g, '');
    return '<div class="courier-card" style="flex-wrap:wrap"><div class="avatar">' + esc(courier.name.split(' ').map((w) => w.charAt(0)).join('')) + '</div>' +
      '<div class="grow"><b>' + esc(courier.name) + '</b><div class="muted small">Ваш кур’єр' + (courier.transport ? ' · ' + E.TRANSPORT_NAME[courier.transport] : '') + '</div></div>' +
      '<div style="display:grid;gap:8px;width:100%">' +
      (phone ? '<a class="btn btn-block btn-green" style="text-decoration:none;text-align:center" href="tel:' + phone + '">📞 Зателефонувати кур’єру</a>' : '') +
      '<button type="button" class="btn btn-block" data-act="chat" style="position:relative">💬 Чат з кур’єром' +
      ((o.courierMsgAt || 0) > (o.chatSeenAt || 0) ? '<span role="img" aria-label="є нові повідомлення" style="position:absolute;top:6px;right:10px;width:14px;height:14px;border-radius:50%;background:#e5393b;border:2px solid #fff"></span>' : '') +
      '</button></div></div>';
  }

  /* ---------- Нові повідомлення кур’єра: звук, банер, системне сповіщення ---------- */
  let openChat = null, audio = null;
  // браузер дозволяє звук лише після дотику до екрана
  document.addEventListener('pointerdown', () => {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    audio = audio || new A();
    audio.resume();
  });
  function chime() {
    if (!audio) return;
    [660, 880].forEach((freq, i) => {
      const tone = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime + i * 0.18;
      tone.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      tone.connect(gain); gain.connect(audio.destination);
      tone.start(t); tone.stop(t + 0.5);
    });
  }
  async function systemNotify(key, text) {
    if (window.Notification?.permission !== 'granted' || !navigator.serviceWorker) return;
    try {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification('Повідомлення від кур’єра', { body: text, icon: './icons/icon-192.png', badge: './icons/icon-192.png', tag: 'chillgo-chat-' + key, renotify: true, vibrate: [120, 60, 120], data: './' });
    } catch (e) { console.warn('Сповіщення не показано', e); }
  }
  /* Одна точка для синхронізації та відкритого чату, щоб не сигналити двічі */
  function courierMessage(key, at, text) {
    const o = S().orders.find((x) => x.cloudKey === key);
    if (!o || !at) return;
    const watching = openChat === key && !document.hidden;
    const fresh = at > (o.chatAlertAt || 0), read = watching && at > (o.chatSeenAt || 0);
    if (!fresh && !read) return;
    Store.update((s) => {
      const x = s.orders.find((y) => y.cloudKey === key);
      if (fresh) x.chatAlertAt = at;
      if (read) x.chatSeenAt = at;
    });
    if (!fresh) return;
    chime();
    if (watching) return;
    if (document.hidden) systemNotify(key, text);
    else { UI.toast('💬 Кур’єр: ' + text); if (navigator.vibrate) navigator.vibrate(120); }
  }
  function checkMessages() {
    S().orders.filter((o) => o.send && o.courierId && !['delivered', 'cancelled', 'rejected'].includes(o.status))
      .forEach((o) => courierMessage(o.cloudKey, o.courierMsgAt, o.courierMsgText));
  }

  /* Чат з кур’єром через /orders/{key}/chat: той самий формат, що в courier_app */
  function openCourierChat(key) {
    if (!/^[\w-]+$/.test(String(key || ''))) { UI.toast('Невірний ключ замовлення', 'err'); return; }
    openChat = key;
    // дозвіл на сповіщення питаємо у відповідь на дотик, якщо ще не вирішено
    if (window.Notification?.permission === 'default') Promise.resolve(Notification.requestPermission()).catch(() => {});
    const path = '/orders/' + encodeURIComponent(key) + '/chat';
    const box = document.createElement('dialog');
    box.style.cssText = 'position:fixed;inset:auto 0 0;margin:0 auto;width:min(520px,100%);max-width:100%;height:70dvh;border:0;border-radius:20px 20px 0 0;padding:14px;background:#fff;color:#10231c';
    box.innerHTML = '<div style="display:flex;flex-direction:column;gap:10px;height:100%"><div style="display:flex;justify-content:space-between;align-items:center"><b>Чат з кур’єром</b><button type="button" data-close style="padding:8px">Закрити</button></div>' +
      '<div data-list aria-live="polite" style="flex:1;overflow:auto;display:flex;flex-direction:column;gap:6px">Завантаження…</div>' +
      '<form style="display:flex;gap:8px"><input required maxlength="500" placeholder="Повідомлення" aria-label="Повідомлення" style="flex:1;min-width:0;padding:12px;border-radius:12px;border:1px solid #dce5e1;font-size:16px;background:#fff;color:#10231c"><button class="btn btn-green">Надіслати</button></form></div>';
    document.body.append(box);
    const list = box.querySelector('[data-list]'), input = box.querySelector('input');
    async function load() {
      try {
        const data = await window.Cloud.req(path);
        const messages = Object.values(data || {}).filter((m) => m && typeof m.text === 'string').sort((a, b) => a.at - b.at);
        list.replaceChildren(...messages.map((m) => {
          const p = document.createElement('p'), mine = m.from === 'customer';
          p.textContent = m.text;
          p.style.cssText = 'margin:0;padding:9px 13px;border-radius:16px;max-width:80%;overflow-wrap:anywhere;' + (mine ? 'align-self:flex-end;background:#00a86b;color:#fff' : 'align-self:flex-start;background:#f1f5f3');
          return p;
        }));
        if (!messages.length) list.textContent = 'Повідомлень ще немає.';
        list.scrollTop = list.scrollHeight;
        const last = messages.filter((m) => m.from === 'courier').pop();
        if (last && box.open) courierMessage(key, last.at, last.text);
      } catch (e) { console.warn('Чат не оновився', e); }
    }
    const source = new EventSource('https://chill-go-4efcf-default-rtdb.firebaseio.com' + path + '.json');
    source.addEventListener('put', load);
    source.addEventListener('patch', load);
    box.querySelector('form').onsubmit = async (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      try {
        await window.Cloud.req(path, 'POST', { from: 'customer', text: text, at: Date.now() });
        input.value = '';
        load();
      } catch (err) { UI.toast('Не надіслано. Перевірте інтернет.', 'err'); }
    };
    box.querySelector('[data-close]').onclick = () => box.close();
    const onVisible = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVisible);
    box.onclose = () => { openChat = null; document.removeEventListener('visibilitychange', onVisible); source.close(); box.remove(); };
    box.showModal();
    load();
  }

  function screenTrack() {
    const s = S(), o = s.orders.find((x) => x.id === ui.trackId);
    if (!o) return screenHome();
    if (o.status === 'await_pay') return screenPay(o);
    const v = venueById(o.venueId), courier = courierOf(s, o);
    const idx = stageIndex(o), failed = o.status === 'rejected' || o.status === 'cancelled';
    const steps = [
      o.status === 'pay_check'
        ? ['Очікує перевірки оплати', 'Модератор перевіряє надходження переказу']
        : o.status === 'confirm'
          ? ['Очікує підтвердження модератора', 'Перевіряємо замовлення і передаємо закладу']
          : [o.paid ? 'Оплату підтверджено · чекаємо заклад' : 'Очікує підтвердження закладу', 'Заклад отримав ваше замовлення'],
      [o.status === 'ready' ? 'Готово до видачі' : 'Готується', o.status === 'cooking' ? 'Орієнтовно ' + hhmm(o.acceptedAt + o.prepMin * 60000) : 'Кухня працює над замовленням'],
      ['Кур’єр забрав і везе', courier ? esc(courier.name) + (courier.transport ? ' · ' + E.TRANSPORT_NAME[courier.transport] : '') : 'Шукаємо кур’єра поруч'],
      ['Доставлено', 'Смачного!']
    ];
    const bars = [0, 1, 2, 3].map((i) => '<i class="' + (i < idx || o.status === 'delivered' ? 'done' : (i === idx && !failed ? 'cur' : '')) + '"></i>').join('');
    const badgeHtml = failed
      ? '<span class="chip red">Скасовано</span>'
      : o.status === 'pay_check'
        ? '<span class="chip orange">Перевірка оплати</span>'
        : o.status === 'confirm'
          ? '<span class="chip orange">Чекає модератора</span>'
          : (o.paid && o.status === 'new' ? '<span class="chip green">Оплату підтверджено ✓</span>' : '<span class="chip green">За графіком</span>');
    return '<div class="track"><button class="glass-btn back" data-act="back" aria-label="Назад">' + icon('left', 20) + '</button><div class="track-map" data-mapslot="track"></div><button class="sp-fab" data-act="support" aria-label="Чат підтримки">💬</button>' +
      '<div class="track-sheet scroll" data-keep="track"><div class="sheet-grab"></div>' + (['delivered', 'cancelled', 'rejected'].includes(o.status) ? '' : '<div data-cat="track"></div>') +
      '<div class="badge-row">' + badgeHtml + '<span class="muted small fw7">Замовлення №' + o.id + '</span></div>' +
      '<h1 class="th">' + stageTitle(o) + '</h1>' +
      (!failed && o.status !== 'delivered' ? gameCard() : '') +
      (failed ? '<p class="muted">' + esc(o.reason || '') + '</p>' : '<div class="pbar">' + bars + '</div><div class="steps">' + steps.map((st, i) => '<div class="step ' + (i < idx || o.status === 'delivered' ? 'done' : (i === idx ? 'cur' : '')) + '"><span class="dot">' + (i < idx || o.status === 'delivered' ? icon('check', 14) : '') + '</span><div><b>' + st[0] + '</b><small>' + st[1] + '</small></div></div>').join('') + '</div>') +
      (courier && !failed && o.status !== 'delivered' ? courierCard(o, courier) : '') +
      (o.payment === 'cash' && !failed && o.status !== 'delivered' ? '<div class="cash-banner">' + icon('cash', 22) + '<div><b>Замовлення за готівку</b><br>Підготуй ' + fmt(o.total) + ' для кур’єра</div></div>' : '') +
      '<div class="card block"><div class="row"><div class="photo-sm"><img loading="lazy" decoding="async" src="' + E.foodImg(v.photo) + '" alt=""></div><div class="grow"><b>' + esc(v.name) + '</b><div class="muted small">' + esc(v.address) + '</div></div><a class="icon-btn" href="tel:' + esc(v.phone.replace(/\s/g, '')) + '">' + icon('phone', 18) + '</a></div>' +
      o.items.map((i) => '<div class="line"><img loading="lazy" decoding="async" src="' + E.foodImg(i.photo) + '" alt=""><div class="grow"><b>' + esc(i.name) + '</b><div class="muted small">' + i.qty + ' × ' + fmt(i.price) + '</div></div><b>' + fmt(i.qty * i.price) + '</b></div>').join('') +
      '<div class="row between total"><span>Разом (доставка ' + fmt(o.fee) + ')</span><span>' + fmt(o.total) + '</span></div></div>' +
      (o.status === 'confirm' || o.status === 'pay_check' || (o.status === 'new' && !o.paid) ? '<button class="btn btn-red-soft btn-block" data-act="cancel" data-id="' + o.id + '">Скасувати замовлення</button>' : '') +
      (o.status === 'delivered' || failed ? '<button class="btn btn-green btn-block" data-act="goHome">На головну</button>' : '') +
      '<div style="height:30px"></div></div></div>';
  }

  function screenOrders() {
    const list = myOrders();
    const labels = {
      await_pay: 'Очікує оплати',
      pay_check: 'Перевірка оплати',
      confirm: 'На перевірці',
      new: 'Очікує заклад',
      cooking: 'Готується',
      ready: 'Готово',
      delivering: 'В дорозі',
      near: 'Поруч',
      delivered: 'Доставлено',
      rejected: 'Відхилено',
      cancelled: 'Скасовано'
    };
    return '<div class="scroll pad" data-keep="orders"><h1 class="big">Замовлення</h1>' +
      (list.length ? list.map((o) => {
        const v = venueById(o.venueId);
        return '<div class="card block oitem" data-act="track" data-id="' + o.id + '"><div class="photo-sm"><img loading="lazy" decoding="async" src="' + E.foodImg(v.photo) + '" alt=""></div><div class="grow"><b>' + esc(v.name) + '</b><div class="muted small">№' + o.id + ' · ' + hhmm(o.createdAt) + ' · ' + fmt(o.total) + '</div></div><span class="chip ' + (o.status === 'delivered' ? 'green' : (o.status === 'rejected' || o.status === 'cancelled' ? 'red' : 'orange')) + '">' + (labels[o.status] || 'В обробці') + '</span>' + (o.status !== 'delivered' ? '' : o.rated ? '<span class="rt-done">Оцінено ★</span>' : '<button class="rt-open" data-act="rate" data-id="' + o.id + '">Оцінити замовлення</button>') + '</div>';
      }).join('') : '<div class="empty"><div data-cat="empty"></div><p>У вас ще немає замовлень</p><button class="btn btn-green btn-sm" data-act="goHome">Обрати страви</button></div>') +
      '<div style="height:88px"></div></div>';
  }

  /* ==========================================================================
     ЕКРАН 5: ПРОФІЛЬ І ТЕМА (1-to-1 Screenshots 2 & 3)
     ========================================================================== */
  const doneCount = () => myOrders().filter((o) => o.status === 'delivered').length;
  const sv = (d, n) => '<svg width="' + (n || 18) + '" height="' + (n || 18) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  const PI = {
    back: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M10 3h4l.5 2.5 1.7 1 2.4-.9 2 3.5-1.9 1.7v2l1.9 1.7-2 3.5-2.4-.9-1.7 1L14 21h-4l-.5-2.5-1.7-1-2.4.9-2-3.5 1.9-1.7v-2L3.4 9.500l2-3.500 2.400.9 1.700-1z"/>',
    pin: '<path d="M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.500"/>',
    heart: '<path d="M12 20S3.500 14.500 3.500 8.800A4.500 4.500 0 0112 7a4.500 4.500 0 018.500 1.800C20.500 14.500 12 20 12 20z"/>',
    ticket: '<path d="M3 7h18v3a2 2 0 000 4v3H3v-3a2 2 0 000-4zM9 10h6M9 14h6"/>',
    gift: '<path d="M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7S7 7 7 4.500 11 3 12 7c1-4 5-5 5-2.500S12 7 12 7z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-8 15-8 16 0"/>',
    phone: '<path d="M5 3h4l2 5-3 2c1 3 3 5 6 6l2-3 5 2v4c-1 5-19-1-16-16z"/>',
    mail: '<path d="M3 5h18v14H3zM3 6l9 7 9-7"/>', card: '<path d="M3 5h18v14H3zM3 10h18"/>',
    chat: '<path d="M21 12a9 8 0 01-13 7l-5 2 2-5a9 8 0 1116-4z"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>'
  };
  const gameCard = () => '<button type="button" class="run-card" data-act="game"><i>' + window.FoodArt.burger + '</i><span><b>🎮 Міні-гра: ChillGo Runner</b><small>До 2 балів/день (1 бал = 1 ₴) + 2% кешбек із замовлень</small></span><em>›</em></button>';
  function screenProfile() {
    const u = ui.session, completed = doneCount();
    const isFirstFree = completed === 0;
    const step10 = completed % 10;
    const isTenthFree = completed >= 10 && step10 === 0;
    const lvText = isFirstFree
      ? 'Перша доставка безкоштовна! Замовляй зараз'
      : (isTenthFree ? '10 з 10 — наступна доставка безкоштовна!' : step10 + ' з 10 замовлень до безкоштовної доставки');
    const lvPct = isFirstFree || isTenthFree ? 100 : step10 * 10;
    const uKey = userKey();
    const bn = window.Bonus.get(uKey);
    const rwCnt = (bn.rewards || []).length;
    const phoneFull = fmtUaFull(u.phone);
    const phoneLabel = phoneFull || 'Вкажете при замовленні';
    const subLine = esc(u.email || phoneFull || 'Google-акаунт');
    const attr = (act, msg) => ' data-act="' + act + '"' + (msg ? ' data-msg="' + msg + '"' : '');
    const pill = (act, i, label, msg) => '<button class="p2-pill"' + attr(act, msg) + '>' + sv(PI[i]) + label + '</button>';
    const row = (act, i, title, val, msg) => '<button class="p2-row"' + attr(act, msg) + '>' + sv(PI[i]) + '<span>' + title + '</span><small>' + val + '</small>' + sv(PI.right, 14) + '</button>';
    return '<div class="scroll p2" data-keep="profile">' +
      '<div class="p2-top"><button data-act="tab" data-id="home" aria-label="Назад">' + sv(PI.back, 22) + '</button><h2>Профіль</h2><button data-act="sync" aria-label="Синхронізація Firebase">' + sv(PI.gear, 22) + '</button></div>' +
      '<div class="p2-hero"><div class="p2-who"><div class="p2-ava">' + esc((u.name || 'Г')[0]) + '</div><div><h1>' + esc(u.name) + ' <i>✓</i></h1><p>' + subLine + '</p></div></div>' +
      '<button class="p2-bonus"' + attr('profBonus') + '><span><small>Чіл-бали' + (rwCnt ? ' · ' + rwCnt + ' акц.' : '') + '</small><b>✨ ' + bn.balance + ' балів</b></span><span>Магазин ' + sv(PI.right, 14) + '</span></button></div>' +
      gameCard() +
      '<div class="p2-card p2-lv"><div><b>Рівень гурмана</b><small>' + lvText + '</small><div class="p2-bar"><u style="width:' + lvPct + '%"></u></div></div><div class="p2-gift">' + sv(PI.gift, 32) + '<small>+ подарунок</small></div></div>' +
      '<div class="p2-grid">' + pill('profAddr', 'pin', 'Мої адреси') + pill('favJump', 'heart', 'Обране') + pill('profPromo', 'ticket', 'Промокоди') + pill('invite', 'gift', 'Запросити друга') + '</div>' +
      '<div class="p2-card"><h3>Мій акаунт</h3>' + row('editName', 'user', 'Ім’я', esc(u.name)) + row('profPhone', 'phone', 'Телефон для доставки', esc(phoneLabel)) + row('editEmail', 'mail', 'Пошта', esc(u.email || 'не вказана')) + row('profPay', 'card', 'Спосіб оплати', ui.payment === 'transfer' ? 'Переказ (QR)' : 'Готівка') + '</div>' +
      '<div class="p2-card"><h3>Допомога</h3>' + row('support', 'chat', 'Підтримка', 'AI-підтримка 24/7') + row('profPolicy', 'shield', 'Політика та умови', window.ChillPolicy && window.ChillPolicy.isAccepted() ? 'Прийнято ✓' : 'Ознайомитись') + row('profAbout', 'info', 'Про додаток', 'ChillGo v2.4') + '</div>' +
      '<button class="p2-perm" data-perm-row><b>Сповіщення та геолокація</b><small></small></button>' +
      '<button class="p2-test" data-test-push>Тест сповіщення телефону</button><p class="p2-msg" data-push-msg role="status"></p>' +
      '<button class="p2-out" data-act="logout">Вийти з акаунту</button><div style="height:96px"></div></div>';
  }

  /* ==========================================================================
     НИЖНЯ 4-ТАБОВА НАВІГАЦІЯ (1-to-1 Screenshots 1–4)
     ========================================================================== */
  function nav() {
    const t = ui.tab;
    const hasAct = !!activeOrder();
    return '<nav class="bnav">' +
      '<button class="' + (t === 'home' ? 'on' : '') + '" data-act="tab" data-id="home">' + cico(t === 'home' ? 'homeFill' : 'homeOut', 23) + 'Головна</button>' +
      '<button class="' + (t === 'search' ? 'on' : '') + '" data-act="tab" data-id="search">' + icon('search', 22) + 'Пошук</button>' +
      '<button class="' + (t === 'orders' ? 'on' : '') + '" data-act="tab" data-id="orders">' + cico('receiptNav', 22) + (hasAct ? '<span class="bnav-dot"></span>' : '') + 'Замовлення</button>' +
      '<button class="' + (t === 'profile' ? 'on' : '') + '" data-act="tab" data-id="profile">' + cico(t === 'profile' ? 'profileFill' : 'profileOut', 23) + 'Профіль</button>' +
    '</nav>';
  }

  /* ---------- Малювання та карти Рівного ---------- */
  let lastSig = '';
  function currentSig() {
    const s = S();
    const o = ui.screen === 'track' ? s.orders.find((x) => x.id === ui.trackId) : null;
    const c = o && o.courierId ? s.couriers.find((x) => x.id === o.courierId) : null;
    const vSig = s.venues.map((v) => v.id + ':' + (v.open !== false ? 1 : 0) + ':' + (v.work ? 1 : 0) + ':' + (v.fee || 0) + ':' + (v.eta || 0) + ':' + (v.rating || 0) + ':' + ((v.menu && v.menu.length) || 0)).join(',');
    const oSig = myOrders().map((x) => x.id + ':' + x.status + ':' + (x.paid ? 1 : 0) + ':' + (x.rated ? 1 : 0) + ':' + (x.courierId || '') + ':' + (x.courierStage || '') + ':' + (x.courierLocation ? Math.round(x.courierLocation.lat * 1000) + '_' + Math.round(x.courierLocation.lng * 1000) : '')).join(',');
    const zLen = Array.isArray(s.zone) ? s.zone.length : (s.zone && s.zone.points ? s.zone.points.length : 0);
    return [ui.screen, ui.tab, ui.theme, vSig, zLen, oSig, c ? Math.round(c.lat * 1000) + '_' + Math.round(c.lng * 1000) : ''].join('|');
  }
  function draw() {
    lastSig = currentSig();
    let body, showNav = false;
    switch (ui.screen) {
      case 'auth': body = screenAuth(); break;
      case 'venue': body = screenVenue(); break;
      case 'vinfo': body = screenVenueInfo(); break;
      case 'checkout': body = screenCheckout(); break;
      case 'addr': body = screenAddr(); break;
      case 'track': body = screenTrack(); break;
      default:
        showNav = true;
        body = ui.tab === 'search' ? screenSearch()
          : ui.tab === 'orders' ? screenOrders()
          : ui.tab === 'profile' ? screenProfile()
          : screenHome();
    }
    UI.render(root, body + (showNav ? nav() : ''));
    if (window.fx) window.fx(ui.screen + ui.tab, Object.values(ui.cart.items).reduce((a, b) => a + b, 0));
    mountMaps();
    if (window.mountCats) window.mountCats(root);
    maybeRate();
  }

  let animRaf = null;
  function stopAnim() { if (animRaf) { cancelAnimationFrame(animRaf); animRaf = null; } }
  function mountMaps() {
    stopAnim();
    const s = S();

    const slotV = root.querySelector('[data-mapslot="vinfo"]');
    if (slotV) {
      const v = venueById(ui.venueId);
      if (v) {
        const m = E.MapCache.attach('c-vinfo', slotV);
        const markers = [
          { id: 'v', lat: v.lat, lng: v.lng, html: UI.pinRestaurant(v.name), z: 5 },
          { id: 'u', lat: ui.addr.lat, lng: ui.addr.lng, html: UI.pinHome(), z: 4 }
        ];
        const routes = ui.showRouteOnInfo ? [{ points: E.routeCurve(ui.addr, v, 0.14), color: '#32BB78', width: 5, glow: true }] : [];
        m.set({ polygon: null, badge: null, routes: routes, markers: markers, onClick: null });
        const fk = 'vinfo-' + v.id + (ui.showRouteOnInfo ? '-r' : '');
        if (ui.fitKey !== fk) {
          m.fit(ui.showRouteOnInfo ? [v, ui.addr] : [v, { lat: v.lat + 0.004, lng: v.lng + 0.006 }, { lat: v.lat - 0.004, lng: v.lng - 0.006 }], 36);
          ui.fitKey = fk;
        }
      }
    }

    const slotC = root.querySelector('[data-mapslot="co"]');
    if (slotC) { const m = E.MapCache.attach('c-co', slotC); m.set({ polygon: null, badge: null, routes: [], markers: [{ id: 'a', lat: ui.addr.lat, lng: ui.addr.lng, html: UI.pinHome(), z: 3 }], onClick: null }); m.fit([{ lat: ui.addr.lat + 0.002, lng: ui.addr.lng + 0.003 }, { lat: ui.addr.lat - 0.002, lng: ui.addr.lng - 0.003 }], 10); }
    const slotT = root.querySelector('[data-mapslot="track"]');
    if (slotT) {
      const o = s.orders.find((x) => x.id === ui.trackId); if (!o) return;
      const v = venueById(o.venueId), courier = courierOf(s, o);
      const c = courier && courier.lat != null ? courier : null; // на карті лише з відомою позицією
      const m = E.MapCache.attach('c-track', slotT);
      const etaLabel = o.status === 'delivered' ? 'Доставлено' : (o.status === 'rejected' || o.status === 'cancelled' ? '' : 'Доставка до ' + hhmm(E.etaTs(s, o)));
      const markers = [
        { id: 'v', lat: v.lat, lng: v.lng, html: UI.pinRestaurant(v.name), z: 4 },
        { id: 'h', lat: o.customer.lat, lng: o.customer.lng, html: UI.pinHome(etaLabel), z: 5 }
      ];
      const routes = [];
      const deliveryCurve = E.routeCurve(v, o.customer, 0.16);
      if (o.status !== 'delivered' && o.status !== 'rejected' && o.status !== 'cancelled') {
        routes.push({ points: deliveryCurve, color: '#32BB78', width: 5.5, glow: true });
        if (c && o.status !== 'delivering') {
          routes.push({ points: E.routeCurve(c, v, -0.14), color: '#2F313F', width: 4, dash: true });
        }
      }
      if (c && o.status !== 'delivered') {
        markers.push({ id: 'c', lat: c.lat, lng: c.lng, html: UI.pinCourier(c.transport || 'scooter'), z: 7 });
      }
      m.set({ polygon: null, badge: null, routes: routes, markers: markers, onClick: null });
      const fitPts = c && o.status !== 'delivered' && o.status !== 'delivering' ? [v, o.customer, c] : [v, o.customer];
      const fitKey = 'track' + o.id + (c ? '+courier' : ''); // перецентровуємо, коли з’явиться позиція кур’єра
      if (ui.fitKey !== fitKey) { m.fit(fitPts, 68); ui.fitKey = fitKey; }

      if (c && !o.send && o.status === 'delivering' && deliveryCurve.length > 1) {
        const started = performance.now();
        const dur = 11000;
        const step = (now) => {
          if (ui.screen !== 'track' || ui.trackId !== o.id) { animRaf = null; return; }
          const tRaw = ((now - started) % dur) / dur;
          const t = 0.08 + 0.84 * (0.5 - 0.5 * Math.cos(tRaw * Math.PI));
          const pt = E.sampleCurve(deliveryCurve, t);
          if (pt) m.moveMarker('c', pt.lat, pt.lng);
          animRaf = requestAnimationFrame(step);
        };
        animRaf = requestAnimationFrame(step);
      }
    }
  }

  /* ---------- Дії користувача ---------- */
  function setCart(venueId, id, delta) {
    const v = venueById(venueId);
    if (!v) return;
    if (ui.cart.venueId !== venueId) {
      if (cartCount()) UI.toast('Кошик очищено — замовлення з одного закладу');
      ui.cart = { venueId: venueId, items: {} };
    }
    const d = v.menu.find((x) => x.id === id);
    if (!d || (delta > 0 && (!d.stock || v.work !== 'open'))) return;
    const q = Math.min(99, Math.max(0, (ui.cart.items[id] || 0) + Math.round(Number(delta) || 0)));
    if (q) ui.cart.items[id] = q; else delete ui.cart.items[id];
    if (!Object.keys(ui.cart.items).length) ui.cart.venueId = null;
    saveCart(); draw();
  }

  function syncCheckoutPhoneDom(d) {
    const phoneOk = d.length === 9;
    const telBox = root.querySelector('.co-tel');
    if (telBox) {
      telBox.classList.toggle('ok', phoneOk);
      telBox.classList.toggle('bad', !phoneOk && d.length > 0);
    }
    const okIco = root.querySelector('.co-tel-ok');
    if (okIco) okIco.hidden = !phoneOk;
    const hint = root.querySelector('.co-tel-hint');
    if (hint) {
      hint.classList.toggle('ok', phoneOk);
      hint.classList.toggle('err', !phoneOk && d.length > 0);
      hint.textContent = phoneOk
        ? 'Кур’єр та заклад зможуть зв’язатися з вами'
        : 'Обов’язково введіть 9 цифр після +380 — потрібен лише для доставки';
    }
    const slide = root.querySelector('.co-slide');
    if (slide) {
      const c = checkoutState();
      const addr = !ui.addr.none && c.inZone;
      slide.classList.toggle('off', !(addr && c.open && phoneOk));
      const small = slide.querySelector('small');
      if (small) {
        small.textContent = !addr
          ? 'Спочатку вкажіть адресу в зоні доставки'
          : (!phoneOk ? 'Вкажіть номер телефону (+380) у блоці адреси' : (!c.open ? 'Заклад зараз не приймає замовлення' : 'Проведи, щоб підтвердити'));
      }
    }
  }

  // зберігаємо введене, щоб воно не зникало при перемальовуванні
  document.addEventListener('input', (e) => {
    const id = e.target.id || '';
    if (id === 'co_phone') {
      const d = uaLocalDigits(e.target.value);
      ui.coPhone = d;
      e.target.value = fmtUaLocal(d);
      syncCheckoutPhoneDom(d);
    } else if (id === 'cmt') ui.comment = e.target.value;
    else if (id === 'co_change') ui.change = e.target.checked;
    else if (id.indexOf('co_') === 0) ui[id.slice(3)] = e.target.value;
  });

  /* ---------- Шторки профілю ---------- */
  const note = (t) => '<p class="p2-note">' + t + '</p>';
  const empty = (i, title, text) => '<div class="p2-empty"><span>' + sv(PI[i], 28) + '</span><b>' + title + '</b><p>' + text + '</p></div>';
  const cta = (k, label, soft) => '<button type="button" class="p2-cta' + (soft ? ' soft' : '') + '" data-k="' + k + '">' + label + '</button>';
  const submit = (label) => '<button class="p2-cta">' + label + '</button>';
  const opt = (k, id, title, sub, on) => '<button type="button" class="p2-opt' + (on ? ' on' : '') + '" data-k="' + k + '" data-id="' + esc(String(id)) + '"' + (on === undefined ? '' : ' aria-pressed="' + !!on + '"') + '><span><b>' + esc(title) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span><i>' + (on ? '✓' : '›') + '</i></button>';
  function drawer(title, html, onPick, onSubmit) {
    const d = document.createElement('div'), from = document.activeElement;
    d.className = 'fx-modal p2-drawer';
    d.innerHTML = '<div role="dialog" aria-modal="true" aria-label="' + esc(title) + '" tabindex="-1"><header><h2>' + title + '</h2><button type="button" data-k="x" aria-label="Закрити">×</button></header>' + html + '</div>';
    const esckey = (e) => { if (e.key === 'Escape') close(); };
    function close() { d.remove(); document.removeEventListener('keydown', esckey); if (from && from.isConnected) from.focus({ preventScroll: true }); }
    d.onclick = (e) => {
      if (e.target === d) return close();
      const b = e.target.closest('[data-k]');
      if (!b) return;
      if (b.dataset.k === 'x') close(); else if (onPick) onPick(b.dataset.k, b.dataset.id, close);
    };
    d.onsubmit = (e) => { e.preventDefault(); const v = e.target.elements.v.value.trim(); if (v && onSubmit) onSubmit(v, close); };
    document.addEventListener('keydown', esckey);
    document.querySelector('.phone').appendChild(d);
    d.firstChild.focus({ preventScroll: true });
  }
  function editField(title, key, type, done) {
    drawer(title, '<form><input name="v" type="' + type + '" required maxlength="60" aria-label="' + title + '" value="' + esc(ui.session[key] || '') + '">' + submit('Зберегти') + '</form>', null, (value, close) => {
      ui.session[key] = value;
      if (key === 'email') ui.session.emailVerified = true;
      lsSet(SESSION_KEY, ui.session);
      const uKey = userKey();
      if (uKey && window.Cloud && window.Cloud.userSave) {
        window.Cloud.userSave(uKey, { [key]: value }).catch(() => {});
      }
      close(); draw(); UI.toast(done, 'ok');
    });
  }

  const actions = {
    toFeed() { const el = document.querySelector('.vfeed'); if (el) el.scrollIntoView({ behavior: 'smooth' }); },
    favJump() {
      const list = S().venues.filter((v) => ui.favs.includes(v.id));
      drawer('Обране', list.length
        ? list.map((v) => opt('venue', v.id, v.name, v.eta + ' хв')).join('')
        : empty('heart', 'Поки порожньо', 'Позначайте заклади сердечком, і вони з’являться тут.') + cta('home', 'Обрати заклад'),
        (k, id, close) => { close(); if (k === 'venue') actions.openVenue({ dataset: { id: id } }); else actions.goHome(); });
    },
    profAddr() {
      const list = lsGet('sh_addrs', []);
      drawer('Мої адреси', (list.length
        ? list.map((a, i) => opt('pick', i, a.street, '', !ui.addr.none && ui.addr.street === a.street)).join('')
        : empty('pin', 'Немає збережених адрес', 'Додайте адресу на карті, щоб замовляти швидше.')) + cta('map', '+ Додати адресу на карті'),
        (k, id, close) => { close(); if (k === 'map') actions.pickMap(); else actions.pickAddr({ dataset: { id: id } }); });
    },
    profPromo() {
      drawer('Промокоди', empty('ticket', 'Введіть промокод на знижку', 'Активний промокод застосується автоматично у кошику.') +
        '<form><input name="v" placeholder="Введіть промокод" aria-label="Промокод" autocapitalize="characters" autocomplete="off">' + submit('Застосувати') + '</form>',
        null, (value, close) => {
          const code = value.toUpperCase();
          const map = Object.assign({ 'ПЕРШИЙ': 20 }, (window.Cloud && window.Cloud.promosCache) || {});
          const pct = Number(map[code] || 0);
          if (!(pct > 0 && pct <= 90)) { UI.toast('Такого промокоду немає', 'err'); return; }
          ui.promo = { code: code, pct: pct }; close(); UI.toast('Промокод ' + code + ' (−' + pct + '%) застосовано ✓', 'ok');
        });
    },
    invite() {
      drawer('Запросити друга',
        empty('gift', 'Запрошення друзів', 'Функція в розробці. Скоро ви зможете запрошувати друзів та отримувати бонуси!') +
        cta('ok', 'Зрозуміло'),
        (_k, _id, close) => close());
    },
    profPay() {
      drawer('Спосіб оплати', opt('transfer', '', 'Переказ з банку (QR)', 'Оплата в додатку вашого банку', ui.payment === 'transfer') +
        opt('cash', '', 'Готівка', 'З підтвердженням менеджера', ui.payment !== 'transfer'),
        (k, id, close) => { close(); actions.pay({ dataset: { id: k } }); UI.toast('Спосіб оплати збережено', 'ok'); });
    },
    profBonus() {
      const uKey = userKey();
      const b = window.Bonus.get(uKey);
      const pctToday = Math.min(100, Math.round(b.today / window.Bonus.CAP * 100));
      const owned = b.rewards || [];
      const ownHtml = owned.length
        ? '<div class="rw-sec"><span>Мої активні акції</span><span>' + owned.length + ' шт.</span></div>' +
          '<div class="rw-list">' + owned.map((r) => {
            const on = !ui.promo && ui.rewardId === r.id;
            return '<div class="rw-item own' + (on ? ' on' : '') + '">' +
              '<div class="rw-ico">' + esc(r.icon) + '</div>' +
              '<div class="rw-txt"><b>' + esc(r.title) + '</b><small>Мін. замовлення ' + fmt(r.minOrder) + (r.maxDisc ? ' · до ' + fmt(r.maxDisc) : '') + '</small></div>' +
              '<button type="button" class="rw-buy use" data-k="use" data-id="' + esc(r.id) + '">' + (on ? 'Обрано ✓' : 'У кошик') + '</button></div>';
          }).join('') + '</div>'
        : '';
      const shopHtml = '<div class="rw-sec"><span>Обміняти бали на акцію</span><span>макс. −20%</span></div>' +
        '<div class="rw-list">' + window.Bonus.SHOP.map((o) => {
          const can = b.balance >= o.cost;
          return '<div class="rw-item' + (can ? '' : ' lock') + '">' +
            '<div class="rw-ico">' + esc(o.icon) + '</div>' +
            '<div class="rw-txt"><b>' + esc(o.title) + '</b><small>' + esc(o.sub) + '</small></div>' +
            '<button type="button" class="rw-buy' + (can ? '' : ' soft') + '" data-k="buy" data-id="' + esc(o.id) + '">' + o.cost + ' балів</button></div>';
        }).join('') + '</div>';
      drawer('Чіл-бали та акції',
        '<div class="p2-big">✨ ' + b.balance + '</div>' +
        '<div class="rw-sub">1 Чіл-бал = 1 ₴ · кешбек 2% за доставлені замовлення</div>' +
        '<div class="rw-prog"><i style="width:' + pctToday + '%"></i></div>' +
        note('Сьогодні у грі: <b>' + b.today + ' з ' + window.Bonus.CAP + ' балів</b> (ліміт оновлюється о 00:00 за Києвом). За кожне доставлене замовлення нараховується <b>2% кешбеку</b>. Одночасно діє <b>1 акція</b> (до −20%) — промокоди не сумуються.') +
        ownHtml + shopHtml +
        cta('game', 'Грати в ChillGo Runner (+бали)') +
        cta('ok', 'Закрити', true),
        (k, id, close) => {
          if (k === 'game') { close(); actions.game(); return; }
          if (k === 'ok') { close(); return; }
          if (k === 'buy') {
            const res = window.Bonus.buyReward(uKey, id);
            if (!res.ok) { UI.toast(res.error, 'err'); return; }
            ui.rewardId = res.reward.id; ui.promo = false;
            close(); draw();
            UI.toast('Активовано: ' + res.reward.title + ' ✓ Застосовано до кошика', 'ok');
            actions.profBonus();
            return;
          }
          if (k === 'use') {
            ui.rewardId = id; ui.promo = false;
            close();
            if (cartCount()) { go('checkout'); UI.toast('Акцію застосовано до кошика ✓', 'ok'); }
            else { draw(); UI.toast('Акцію обрано — додайте страви у кошик ✓', 'ok'); }
          }
        });
    },
    game() { window.Runner.open(userKey(), () => { if (ui.session) draw(); }); },
    profPhone() {
      const curDigits = uaLocalDigits(ui.session.phone || ui.coPhone || '');
      drawer('Телефон для доставки',
        note('Вхід виконується через Google, а номер телефону потрібен лише під час доставки, щоб кур’єр та заклад могли зв’язатися з вами.') +
        '<form><div class="co-tel' + (curDigits.length === 9 ? ' ok' : '') + '" style="margin-bottom:10px"><span>+380</span><input name="v" id="prof_phone_in" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="12" placeholder="97 123 45 67" value="' + esc(fmtUaLocal(curDigits)) + '" required></div>' +
        submit('Зберегти номер') + '</form>',
        null,
        (value, close) => {
          const digits = uaLocalDigits(value);
          if (digits.length !== 9) { UI.toast('Введіть 9 цифр після +380', 'err'); return; }
          const full = '380' + digits;
          ui.session.phone = full;
          ui.coPhone = digits;
          lsSet(SESSION_KEY, ui.session);
          const uKey = userKey();
          if (uKey && window.Cloud && window.Cloud.userSave) {
            window.Cloud.userSave(uKey, { phone: full }).catch(() => {});
          }
          close(); draw(); UI.toast('Номер телефону збережено ✓', 'ok');
        });
      const pin = document.getElementById('prof_phone_in');
      if (pin) pin.addEventListener('input', () => {
        const d = uaLocalDigits(pin.value);
        pin.value = fmtUaLocal(d);
        if (pin.parentElement) {
          pin.parentElement.classList.toggle('ok', d.length === 9);
          pin.parentElement.classList.toggle('bad', d.length > 0 && d.length < 9);
        }
      });
    },
    profPolicy() {
      if (window.ChillPolicy && window.ChillPolicy.open) window.ChillPolicy.open(true);
      else window.open('../privacy.html', '_blank', 'noopener');
    },
    profAbout() {
      drawer('Про додаток', empty('info', 'ChillGo v2.4', 'Доставка їжі з улюблених закладів Рівного.') + cta('ok', 'Зрозуміло'), (k, id, close) => close());
    },
    shareLink(el) {
      const url = el.dataset.id;
      const copy = () => navigator.clipboard.writeText(url).then(() => UI.toast('Посилання скопійовано'), () => UI.toast('Не вдалося скопіювати', 'err'));
      if (navigator.share) navigator.share({ url: url }).catch((e) => { if (e.name !== 'AbortError') copy(); }); else copy();
    },
    paid(el) {
      Store.update((s) => { const o = s.orders.find((x) => x.id === el.dataset.id); if (!o || o.status !== 'await_pay') return false; o.status = 'pay_check'; o.claimedAt = Date.now(); });
      if (window.CloudSync) window.CloudSync.syncOrders();
      draw();
    },
    support() {
      const act = (name, id) => actions[name]({ dataset: { id: id } });
      window.Support.open({
        context: () => {
        const o = activeOrder(), v = o && venueById(o.venueId);
        return {
          name: ui.session.name, bonusBalance: window.Bonus.get(userKey()).balance, bonusSpendable: false, freeFirstDelivery: freeFirst(), deliveredOrders: doneCount(),
          deliveryRules: { freeFrom: FREE_FROM, everySixthFree: true, prioritySurcharge: 30, serviceFeePercent: SERVICE * 100, venues: S().venues.filter((x) => x.status === 'approved').map((x) => ({ name: x.name, fee: x.fee, eta: x.eta })) },
          activeOrder: o ? { id: o.id, cloudKey: o.cloudKey || '', venue: v ? v.name : null, status: o.status, createdAt: new Date(o.createdAt).toISOString(), eta: v ? v.eta : null, total: o.total, deliveryFee: o.fee, payment: o.payment, items: o.items.map((i) => ({ name: i.name, qty: i.qty })) } : null
        };
      },
      name: () => ui.session.name, bonus: () => window.Bonus.get(userKey()).balance, addr: () => ui.addr.street || 'не вказана', venue: (o) => venueById(o.venueId) || { name: 'заклад', phone: '' },
        order: () => myOrders().find((o) => ['await_pay', 'pay_check', 'confirm', 'new', 'cooking', 'ready', 'delivering', 'near'].includes(o.status)),
        status: (o) => ({ await_pay: 'очікує оплати', pay_check: 'перевіряємо оплату', confirm: 'очікує підтвердження модератора', new: o.paid ? 'оплату підтверджено, чекаємо заклад' : 'очікує підтвердження закладу', cooking: 'готується', ready: 'готове, чекає кур’єра', delivering: 'в дорозі', near: 'поруч' })[o.status],
        track: (id) => act('track', id), pickAddress: () => actions.pickMap(),
        cancel: (id) => { act('cancel', id); draw(); },
        cash: (id) => { Store.update((st) => { const o = st.orders.find((x) => x.id === id); if (o && ['await_pay', 'pay_check'].includes(o.status)) { o.status = 'confirm'; o.payment = 'cash'; } }); if (window.CloudSync) window.CloudSync.syncOrders(); draw(); }
      });
    },
    rate(el) { openRating(el.dataset.id); },
    sync() {
      const d = document.createElement('div'); d.className = 'fx-modal';
      d.innerHTML = '<div><h2>Синхр. Firebase ⚡</h2><p class="muted small">Адреса Realtime Database (https://…). Порожнє поле: лише цей пристрій.</p><input class="input" placeholder="https://…firebasedatabase.app" value="' + esc(Store.getCloudUrl() || '') + '"><button class="btn btn-green btn-block" data-k="save">Зберегти</button><button class="btn btn-block" data-k="no">Скасувати</button></div>';
      d.onclick = (e) => {
        const k = e.target.dataset.k;
        if (e.target === d || k === 'no') d.remove();
        else if (k === 'save') {
          const val = d.querySelector('input').value.trim();
          if (val && !/^https:\/\/[a-z0-9.-]+\.(firebaseio\.com|firebasedatabase\.app)\/?$/i.test(val)) {
            UI.toast('Дозволені лише https:// посилання Firebase', 'err');
            return;
          }
          Store.setCloudUrl(val); d.remove(); UI.toast('Збережено', 'ok');
        }
      };
      document.querySelector('.phone').appendChild(d);
    },
    logout() {
      try { if (window.firebase && window.firebase.auth) window.firebase.auth().signOut().catch(() => {}); } catch (e) {}
      try { localStorage.removeItem('cg_support_me'); localStorage.removeItem('cg_support_state'); } catch (e) {}
      ui.session = null; ui.coPhone = ''; ui.promo = false; ui.rewardId = null; lsSet(SESSION_KEY, null); ui.step = 'google'; ui.screen = 'auth'; draw();
    },
    cat(el) { ui.cat = el.dataset.id; draw(); },
    clearQ() { ui.q = ''; draw(); },
    resetFilter() { ui.cat = 'all'; ui.q = ''; draw(); },
    tab(el) { ui.tab = el.dataset.id; ui.screen = 'home'; draw(); },
    stab(el) { ui.stab = el.dataset.id; draw(); },
    clearSQ() { ui.sq = ''; draw(); },
    cycleSort() {
      const order = ['pop', 'rating', 'fee'];
      ui.sort = order[(order.indexOf(ui.sort) + 1) % order.length];
      draw();
    },
    togglePromo() { ui.onlyPromo = !ui.onlyPromo; draw(); },
    toggleTop() { ui.onlyTop = !ui.onlyTop; draw(); },
    resetSearch() { ui.sq = ''; ui.stab = 'all'; ui.sort = 'pop'; ui.onlyPromo = false; ui.onlyTop = false; draw(); },
    pickInsp(el) {
      const it = INSPIRATIONS[Number(el.dataset.idx)];
      if (!it) return;
      if (it.promo) { ui.onlyPromo = true; ui.sq = ''; draw(); return; }
      if (it.cat) { ui.cat = it.cat; ui.tab = 'home'; ui.screen = 'home'; draw(); return; }
      if (it.q) { ui.sq = it.q; draw(); return; }
      ui.stab = 'rest'; draw();
    },
    openVenue(el) {
      const v = venueById(el.dataset.id);
      if (!v) return;
      if (v.work !== 'open') UI.toast(v.work === 'pause' ? 'Заклад на паузі' : 'Заклад зараз закрито');
      ui.vq = ''; ui.vSearchOpen = false; ui.showRouteOnInfo = false;
      go('venue', { venueId: v.id });
    },
    openVenueDish(el) {
      const v = venueById(el.dataset.vid);
      if (!v) return;
      ui.vq = ''; ui.vSearchOpen = false;
      go('venue', { venueId: v.id, dishModal: v.work === 'open' ? { id: el.dataset.did, qty: 1, extra: 0, s25: false, s15: false } : null });
    },
    openVenueInfo() { ui.fitKey = null; ui.showRouteOnInfo = false; go('vinfo'); },
    buildInfoRoute() {
      ui.showRouteOnInfo = true; ui.fitKey = null; draw();
      const v = venueById(ui.venueId);
      if (v) UI.toast('Відстань до закладу: ' + E.routeKm(ui.addr, v).toFixed(1).replace('.', ',') + ' км', 'ok');
    },
    toggleFav(el) {
      const id = el.dataset.id;
      if (isFav(id)) {
        ui.favs = ui.favs.filter((x) => x !== id);
        UI.toast('Видалено з улюблених');
      } else {
        ui.favs = ui.favs.concat([id]);
        UI.toast('Додано в улюблені', 'ok');
      }
      lsSet(FAVS_KEY, ui.favs);
      draw();
    },
    shareVenue(el) {
      const v = venueById(el.dataset.id);
      UI.toast('Посилання на ' + (v ? v.name : 'заклад') + ' скопійовано', 'ok');
    },
    toggleVSearch() {
      ui.vSearchOpen = !ui.vSearchOpen;
      if (!ui.vSearchOpen) ui.vq = '';
      draw();
      if (ui.vSearchOpen) { const inp = document.getElementById('vq'); if (inp) inp.focus(); }
    },
    setTheme(el) {
      ui.theme = el.dataset.id;
      lsSet(THEME_KEY, ui.theme);
      applyTheme(ui.theme);
      draw();
    },
    editName() { editField('Ваше ім’я', 'name', 'text', 'Ім’я оновлено'); },
    editEmail() { editField('Електронна пошта', 'email', 'email', 'Email збережено'); },
    infoToast(el) { UI.toast(el.dataset.msg || 'Готово'); },
    back() {
      if (ui.screen === 'vinfo') { go('venue'); return; }
      if (ui.screen === 'addr') { go(ui.prev === 'checkout' ? 'checkout' : 'home'); return; }
      if (ui.screen === 'checkout') { go(ui.cart.venueId ? 'venue' : 'home', { venueId: ui.cart.venueId }); return; }
      go('home');
    },
    goHome() { ui.tab = 'home'; go('home'); },
    inc(el) { setCart(ui.screen === 'venue' ? ui.venueId : ui.cart.venueId, el.dataset.id, 1); },
    dec(el) { setCart(ui.screen === 'venue' ? ui.venueId : ui.cart.venueId, el.dataset.id, -1); },
    openDish(el) { ui.dishModal = { id: el.dataset.id, qty: 1, extra: 0, s25: false, s15: false }; draw(); },
    closeDish() { ui.dishModal = null; draw(); },
    noop() {},
    toggleOpt(el) {
      if (!ui.dishModal) return;
      const p = Number(el.dataset.p);
      if (p === 25) ui.dishModal.s25 = !ui.dishModal.s25;
      if (p === 15) ui.dishModal.s15 = !ui.dishModal.s15;
      ui.dishModal.extra = (ui.dishModal.s25 ? 25 : 0) + (ui.dishModal.s15 ? 15 : 0);
      draw();
    },
    modalQty(el) { if (!ui.dishModal) return; ui.dishModal.qty = Math.max(1, (ui.dishModal.qty || 1) + Number(el.dataset.d)); draw(); },
    confirmDish() {
      if (!ui.dishModal) return;
      const dm = ui.dishModal; ui.dishModal = null;
      setCart(ui.venueId, dm.id, dm.qty || 1);
      UI.toast('Додано у кошик', 'ok');
    },
    openCart() { ui.dishModal = null; go('checkout'); },
    openAddr() { actions.pickMap(); },
    pickAddr(el) { ui.addr = lsGet('sh_addrs', [])[+el.dataset.id]; lsSet('sh_addr', ui.addr); draw(); },
    pickMap() { window.pickAddress(ui.addr, (a) => { ui.addr = a; lsSet('sh_addr', a); lsSet('sh_addrs', [a].concat(lsGet('sh_addrs', []).filter((x) => x.street !== a.street)).slice(0, 8)); draw(); }); },
    speed(el) { ui.speed = el.dataset.id; draw(); },
    instr(el) { ui.instr = el.dataset.id; draw(); },
    deal(el) { ui.deals[el.dataset.id] = 1; setCart(ui.cart.venueId, el.dataset.id, 1); draw(); },
    clearCart() { ui.cart = { venueId: null, items: {} }; ui.deals = {}; ui.promo = false; ui.rewardId = null; saveCart(); draw(); },
    pickReward(el) {
      const id = el.dataset.id;
      if (ui.rewardId === id && !ui.promo) {
        ui.rewardId = null;
        UI.toast('Акцію знято');
      } else {
        ui.rewardId = id;
        ui.promo = false;
        UI.toast('Акцію обрано (промокоди не сумуються) ✓', 'ok');
      }
      draw();
    },
    clearPromo() { ui.promo = false; UI.toast('Промокод скасовано'); draw(); },
    applyPromo() {
      const i = document.getElementById('promo');
      const code = (i ? i.value : '').trim().toUpperCase();
      if (!code) { UI.toast('Введіть промокод', 'err'); return; }
      const map = Object.assign({ 'ПЕРШИЙ': 20 }, (window.Cloud && window.Cloud.promosCache) || {});
      const pct = Number(map[code] || 0);
      if (pct > 0 && pct <= 90) {
        ui.promo = { code: code, pct: pct };
        ui.rewardId = null;
        UI.toast('Промокод ' + code + ' (−' + pct + '%) застосовано ✓', 'ok');
      } else {
        ui.promo = false;
        UI.toast('Такого промокоду немає', 'err');
      }
      draw();
    },
    pay(el) { ui.payment = el.dataset.id; lsSet('sh_payment', ui.payment); draw(); },
    placeOrder() { window.Loader.busy('Оформлюємо замовлення...', () => actions.placeOrderNow()); },
    placeOrderNow() {
      const c = money(), lines = cartLines();
      if (!lines.length || !c.open) return;
      if (!c.inZone) { UI.toast('Спочатку оберіть адресу в зоні доставки', 'err'); actions.pickMap(); return; }
      const digits = uaLocalDigits(ui.coPhone || (ui.session && ui.session.phone) || '');
      if (digits.length !== 9) {
        UI.toast('Вкажіть коректний номер телефону (+380 XX XXX XX XX)', 'err');
        const pin = document.getElementById('co_phone');
        if (pin) { pin.scrollIntoView({ behavior: 'smooth', block: 'center' }); pin.focus({ preventScroll: true }); }
        return;
      }
      if (!(ui.note || '').trim()) { UI.toast('Заповніть поле «Примітка»', 'err'); return; }
      if (ui.payment !== 'transfer' && !ui.change) { UI.toast('Підтвердіть умову про решту', 'err'); return; }
      const fullPhone = '380' + digits;
      ui.coPhone = digits;
      if (ui.session) {
        ui.session.phone = fullPhone;
        lsSet(SESSION_KEY, ui.session);
      }
      const uKey = userKey();
      if (uKey && window.Cloud && window.Cloud.userSave) {
        window.Cloud.userSave(uKey, { phone: fullPhone }).catch(() => {});
      }
      const usedReward = (!ui.promo && c.reward && c.rewardOk) ? c.reward : null;
      const where = [['кв.', ui.flat], ['під’їзд', ui.entrance], ['поверх', ui.floor]].concat([['код', ui.code], ['орієнтир:', ui.landmark]]).filter((x) => x[1]).map((x) => x[0] + ' ' + x[1]).join(', ');
      let orderId = '';
      Store.update((s) => {
        orderId = String(Date.now()).slice(-7);
        s.orders.push({
          id: orderId, venueId: c.v.id, status: ui.payment === 'transfer' ? 'await_pay' : 'confirm', send: true, createdAt: Date.now(), prepGuess: 20,
          customer: { uid: (ui.session && ui.session.uid) || '', name: ui.session.name, phone: fullPhone, email: (ui.session && ui.session.email) || '', address: ui.addr.street, lat: ui.addr.lat, lng: ui.addr.lng },
          items: lines.map((l) => ({ id: l.d.id, name: l.d.name, price: l.d.price, qty: l.qty, photo: l.d.photo })),
          fee: c.del, service: c.service, discount: c.disc, total: c.total, tip: ui.tip || 0, when: ui.when || '', payment: ui.payment === 'transfer' ? 'transfer' : 'cash',
          comment: [where, ui.instr, ui.note, c.offerLabel ? '[' + c.offerLabel + ']' : ''].filter(Boolean).join('. '),
          courierId: null, courierStep: 0, offer: null, declined: []
        });
      });
      if (usedReward && window.Bonus && window.Bonus.consumeReward) {
        window.Bonus.consumeReward(uKey, usedReward.id);
      }
      ui.cart = { venueId: null, items: {} }; saveCart(); ui.comment = ''; ui.fitKey = null;
      lsSet(flagKey(), true); ui.deals = {}; ui.promo = false; ui.rewardId = null; ui.note = ''; go('track', { trackId: orderId });
      if (window.CloudSync) window.CloudSync.syncOrders();
      UI.toast(ui.payment === 'transfer' ? 'Оплатіть замовлення за посиланням' : 'Замовлення передано на підтвердження модератору', 'ok');
    },
    track(el) { ui.fitKey = null; go('track', { trackId: el.dataset.id }); },
    cancel(el) {
      Store.update((s) => { const o = s.orders.find((x) => x.id === el.dataset.id); if (o && (['confirm', 'await_pay', 'pay_check'].includes(o.status) || (o.status === 'new' && !o.paid))) { o.status = 'cancelled'; o.reason = 'Ви скасували замовлення'; } else return false; });
      if (window.CloudSync) window.CloudSync.syncOrders();
    },
    chat() {
      const o = S().orders.find((x) => x.id === ui.trackId);
      if (o && o.cloudKey) openCourierChat(o.cloudKey); else window.openChat(ui.trackId, 'client');
    },
    tip(el) { ui.tip = +el.dataset.id; draw(); },
    when(el) { ui.when = el.dataset.id; draw(); }
  };
  UI.bind(root, actions);

  root.addEventListener('click', (e) => {
    if (!e.target.closest('.co-slide.off')) return;
    const c = checkoutState();
    const addr = !ui.addr.none && c.inZone;
    if (!addr) {
      UI.toast('Спочатку оберіть адресу в зоні доставки', 'err');
      actions.pickMap();
      return;
    }
    if (uaLocalDigits(ui.coPhone).length !== 9) {
      UI.toast('Вкажіть номер телефону (+380) у полі адреси', 'err');
      const pin = document.getElementById('co_phone');
      if (pin) { pin.scrollIntoView({ behavior: 'smooth', block: 'center' }); pin.focus({ preventScroll: true }); }
      return;
    }
    if (!c.open) UI.toast('Заклад зараз не приймає замовлення', 'err');
  });

  root.addEventListener('input', (e) => {
    if (e.target.id === 'q') { ui.q = e.target.value; draw(); }
    if (e.target.id === 'sq') { ui.sq = e.target.value; draw(); }
    if (e.target.id === 'vq') { ui.vq = e.target.value; draw(); }
  });

  /* ---------- Оцінка доставленого замовлення ---------- */
  var rateSeen = new Set();
  function unrated() { return myOrders().filter((o) => o.status === 'delivered' && !o.rated); }
  function maybeRate() {
    if (document.getElementById('rt')) return;
    const o = unrated().find((x) => !rateSeen.has(x.id));
    if (o) openRating(o.id);
  }
  function openRating(id) {
    const o = myOrders().find((x) => x.id === id);
    if (!o || o.rated || document.getElementById('rt')) return;
    const v = venueById(o.venueId), c = courierOf(S(), o);
    let like = null, stars = 0;
    const d = document.createElement('div'); d.id = 'rt'; d.className = 'rt';
    d.innerHTML = '<div class="rt-sheet" role="dialog" aria-label="Оцінка замовлення"><i></i>' +
      '<h3>Оцініть замовлення</h3><p>' + esc(c ? c.name : 'Кур’єр') + ' · №' + esc(o.id) + '</p>' +
      '<div class="rt-like"><button data-like="like" aria-pressed="false">👍 Лайк</button><button data-like="dislike" aria-pressed="false">👎 Дизлайк</button></div>' +
      '<input id="rtC" maxlength="300" placeholder="Коментар про роботу кур’єра...">' +
      '<h3>Оцініть заклад</h3><p>' + esc(v ? v.name : '') + '</p><div class="rt-stars">' + [1,2,3,4,5].map((n) => '<button data-star="' + n + '" aria-label="' + n + ' з 5">★</button>').join('') + '</div>' +
      '<div class="rt-tags">' + ['Швидка доставка', 'Гаряча їжа', 'Ввічливий кур’єр'].map((t) => '<button data-tag="' + t + '" aria-pressed="false">' + t + '</button>').join('') + '</div>' +
      '<input id="rtV" maxlength="300" placeholder="Коментар про страви та заклад...">' +
      '<button class="rt-send" data-k="send">Надіслати відгук</button><button class="rt-close" data-k="close">Закрити</button></div>';
    const done = () => { unrated().forEach((x) => rateSeen.add(x.id)); rateSeen.add(id); d.remove(); };
    d.onclick = (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.dataset.like) { like = t.dataset.like; d.querySelectorAll('[data-like]').forEach((b) => b.setAttribute('aria-pressed', b === t)); }
      if (t.dataset.star) { stars = +t.dataset.star; d.querySelectorAll('[data-star]').forEach((b) => b.classList.toggle('on', +b.dataset.star <= stars)); }
      if (t.dataset.tag) t.setAttribute('aria-pressed', t.getAttribute('aria-pressed') !== 'true');
      if (t.dataset.k === 'close') done();
      if (t.dataset.k === 'send') {
        if (!stars) { UI.toast('Поставте оцінку зірками', 'err'); return; }
        const review = { courier: like, courierText: d.querySelector('#rtC').value.trim(), stars: stars, tags: [...d.querySelectorAll('[data-tag][aria-pressed="true"]')].map((b) => b.dataset.tag), venueText: d.querySelector('#rtV').value.trim(), at: Date.now() };
        done();
        Store.update((st) => { const x = st.orders.find((y) => y.id === id); if (x) { x.rated = true; x.review = review; const w = st.venues.find((y) => y.id === x.venueId); if (w && review.stars) { const n = w.reviews || 0; w.rating = Math.round(((w.rating || 0) * n + review.stars) / (n + 1) * 100) / 100; w.reviews = n + 1; } } });
        draw(); UI.toast('Дякуємо за ваш відгук! ★', 'ok');
      }
    };
    document.querySelector('.phone').appendChild(d);
  }
  /* ---------- Кешбек 2% за доставлені замовлення + оптимізація скролу ---------- */
  function creditDeliveredCashback() {
    if (!window.Bonus || typeof window.Bonus.creditOrder !== 'function' || !ui.session) return 0;
    const uKey = userKey();
    if (!uKey) return 0;
    let awarded = 0;
    let lastId = '';
    myOrders().forEach((o) => {
      if (o && o.status === 'delivered' && Number(o.total) > 0) {
        const pts = window.Bonus.creditOrder(uKey, o.id, o.total);
        if (pts > 0) { awarded += pts; lastId = o.id; }
      }
    });
    if (awarded > 0) {
      UI.toast('+' + awarded + ' Чіл-балів (2% кешбек' + (lastId ? ' за №' + lastId : '') + ')', 'ok');
    }
    return awarded;
  }
  let isScrolling = false, scrollTimer = null, pendingDraw = false;
  root.addEventListener('scroll', () => {
    if (!isScrolling) {
      isScrolling = true;
      document.body.classList.add('scrolling');
    }
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => {
      isScrolling = false;
      document.body.classList.remove('scrolling');
      if (pendingDraw) {
        pendingDraw = false;
        if (currentSig() !== lastSig) draw();
      }
    }, 220);
  }, { passive: true, capture: true });

  window.__nav = { ui: ui, actions: actions };
  Store.subscribe(() => {
    const awarded = creditDeliveredCashback();
    if (awarded > 0 || currentSig() !== lastSig) {
      if (isScrolling) { pendingDraw = true; return; }
      draw();
    }
  });
  Store.subscribe(checkMessages);
  creditDeliveredCashback();
  checkMessages();
  setInterval(() => E.Dispatch.tick(), 1000);
  draw();
})();
