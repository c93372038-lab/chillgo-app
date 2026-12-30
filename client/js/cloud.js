(function () {
  const DB = 'https://chill-go-4efcf-default-rtdb.firebaseio.com';
  const safePath = (p) => typeof p === 'string' && p.startsWith('/') && !/\.\.|[?#\\]/.test(p);
  async function req(path, method, body) {
    if (!safePath(path)) throw new Error('Invalid DB path');
    const r = await fetch(DB + path + '.json', { method: method || 'GET', cache: 'no-store', body: body === undefined ? undefined : JSON.stringify(body) });
    if (!r.ok) throw new Error('Firebase ' + r.status);
    return r.json();
  }
  /* База може редагуватись різними додатками — очищаємо все прочитане перед вставкою в HTML */
  function clean(v, k) {
    if (typeof v === 'string') {
      if (k === 'photo') return /^([a-z0-9_]+|data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+)$/.test(v) ? v : 'hero';
      return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F<>]/g, '').replace(/"/g, '”').replace(/'/g, '’');
    }
    if (Array.isArray(v)) return v.filter((x) => x != null).map((x) => clean(x));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([a, b]) => [a, clean(b, a)]));
    return v;
  }
  function normPhone(p) {
    let d = String(p || '').replace(/\D/g, '');
    if (d.length === 10 && d.startsWith('0')) d = '38' + d;
    if (d.length === 9) d = '380' + d;
    return /^380\d{9}$/.test(d) ? d : '';
  }
  function kyivDay() {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    } catch (e) {
      return new Date(Date.now() + 2 * 3600000).toISOString().slice(0, 10);
    }
  }
  /* /users/{380XXXXXXXXX}: 1 номер телефону = 1 акаунт, баланс бонусів стартує з 0 ₴ */
  async function userGet(phone) {
    const key = normPhone(phone);
    if (!key) return null;
    const raw = await req('/users/' + key);
    return raw ? clean(raw) : null;
  }
  async function userSave(phone, patch) {
    const key = normPhone(phone);
    if (!key) return null;
    return req('/users/' + key, 'PATCH', Object.assign({ phone: key, updatedAt: Date.now() }, patch));
  }
  async function uidPhoneGet(uid) {
    if (!uid || !/^[A-Za-z0-9_-]{6,128}$/.test(uid)) return '';
    try {
      const local = localStorage.getItem('cg_uid_phone_' + uid);
      if (local && /^380\d{9}$/.test(local)) return local;
    } catch {}
    try {
      const rec = await req('/uid_phones/' + encodeURIComponent(uid));
      const p = normPhone(rec && (rec.phone || rec));
      if (p) { try { localStorage.setItem('cg_uid_phone_' + uid, p); } catch {} }
      return p;
    } catch { return ''; }
  }
  async function uidPhoneSet(uid, phone) {
    const key = normPhone(phone);
    if (!uid || !key || !/^[A-Za-z0-9_-]{6,128}$/.test(uid)) return;
    try { localStorage.setItem('cg_uid_phone_' + uid, key); } catch {}
    try { await req('/uid_phones/' + encodeURIComponent(uid), 'PUT', { phone: key, updatedAt: Date.now() }); } catch {}
  }
  async function tgAuthCreate(token, expectedPhone) {
    if (!/^v_[a-z0-9]{8,24}$/.test(token)) throw new Error('bad token');
    const rec = { status: 'pending', createdAt: Date.now() };
    const p = normPhone(expectedPhone);
    if (p) rec.expectedPhone = p;
    await req('/tg_auth/' + token, 'PUT', rec);
    return rec;
  }
  async function tgAuthRead(token) {
    if (!/^v_[a-z0-9]{8,24}$/.test(token)) return null;
    const raw = await req('/tg_auth/' + token);
    return raw ? clean(raw) : null;
  }
  async function tgAuthDelete(token) {
    if (!/^v_[a-z0-9]{8,24}$/.test(token)) return;
    try { await req('/tg_auth/' + token, 'DELETE'); } catch {}
  }
  async function userRegisterOrLogin(phone, name, authUid, extra) {
    const key = normPhone(phone);
    if (!key) throw new Error('Невірний номер телефону');
    const existing = await userGet(key);
    const now = Date.now();
    const meta = extra && typeof extra === 'object' ? extra : {};
    const polState = window.ChillPolicy && window.ChillPolicy.readState ? window.ChillPolicy.readState() : null;
    if (authUid) uidPhoneSet(authUid, key).catch(() => {});
    if (existing) {
      const patch = { lastLoginAt: now };
      if (authUid && !existing.uid) patch.uid = authUid;
      if (!existing.name && name) patch.name = clean(name);
      if (meta.email && !existing.email) patch.email = clean(String(meta.email).slice(0, 120));
      if (meta.emailVerified) patch.emailVerified = true;
      if (meta.phoneVerified) patch.phoneVerified = true;
      if (meta.authProvider) patch.authProvider = clean(String(meta.authProvider).slice(0, 32));
      if (meta.tgId) patch.tgId = String(meta.tgId).slice(0, 32);
      if (polState && polState.acceptedAt && !existing.policyAcceptedAt) patch.policyAcceptedAt = polState.acceptedAt;
      await req('/users/' + key, 'PATCH', patch);
      return { existing: true, user: Object.assign({}, existing, patch) };
    }
    const fresh = {
      phone: key,
      name: clean(String(name || 'Клієнт').trim().slice(0, 60)),
      email: meta.email ? clean(String(meta.email).slice(0, 120)) : '',
      emailVerified: !!meta.emailVerified,
      phoneVerified: !!meta.phoneVerified,
      authProvider: meta.authProvider ? clean(String(meta.authProvider).slice(0, 32)) : 'phone',
      tgId: meta.tgId ? String(meta.tgId).slice(0, 32) : '',
      uid: authUid || '',
      bonusBalance: 0,
      bonusToday: 0,
      ptsToday: 0,
      ptsDay: kyivDay(),
      bonusUnit: 'pts',
      bonusPoints: 0,
      bonusBest: 0,
      bonusDay: kyivDay(),
      rewards: [],
      policyAcceptedAt: (polState && polState.acceptedAt) || now,
      createdAt: now,
      lastLoginAt: now
    };
    await req('/users/' + key, 'PUT', fresh);
    return { existing: false, user: fresh };
  }
  /* /venues = { id: venue }. Порожня база: завантажуємо заклади з data.js */
  async function venues() {
    let data = await req('/venues');
    if (data === null) {
      data = Object.fromEntries(window.SEED_VENUES.map((v) => [v.id, v]));
      await req('/venues', 'PATCH', data);
    }
    return Object.values(clean(data)).filter((v) => v && /^[\w-]+$/.test(v.id)).map((v) => Object.assign(v, { menu: v.menu || [], cats: v.cats || [] }));
  }
  let promosCache = { 'ПЕРШИЙ': 20 };
  const configReady = (async () => {
    try {
      const cfg = await req('/config');
      if (!cfg || typeof cfg !== 'object') return null;
      if (cfg.auth && typeof cfg.auth === 'object') {
        const cleaned = clean(cfg.auth);
        const cur = Object.assign({}, window.CHILLGO_FIREBASE_WEB_CONFIG || {});
        Object.keys(cleaned).forEach((k) => {
          if (cleaned[k] !== '' && cleaned[k] !== null && cleaned[k] !== undefined) cur[k] = cleaned[k];
        });
        window.CHILLGO_FIREBASE_WEB_CONFIG = cur;
      }
      if (cfg.promos && typeof cfg.promos === 'object') {
        promosCache = Object.assign({ 'ПЕРШИЙ': 20 }, clean(cfg.promos));
        window.Cloud.promosCache = promosCache;
      }
      if (cfg.pay && cfg.pay.iban && window.Eco && window.Eco.Store) {
        window.Eco.Store.update((s) => { s.pay = clean(cfg.pay); });
      }
      return cfg;
    } catch { return null; }
  })();
  window.Cloud = { req, clean, venues, normPhone, kyivDay, userGet, userSave, userRegisterOrLogin, uidPhoneGet, uidPhoneSet, tgAuthCreate, tgAuthRead, tgAuthDelete, configReady, promosCache };
})();
