(function () {
  const DB = 'https://chill-go-4efcf-default-rtdb.firebaseio.com';
  async function req(path, method, body) {
    const r = await fetch(DB + path + '.json', { method: method || 'GET', cache: 'no-store', body: body === undefined ? undefined : JSON.stringify(body) });
    if (!r.ok) throw new Error('Firebase ' + r.status);
    return r.json();
  }
  /* База може редагуватись різними додатками — очищаємо все прочитане перед вставкою в HTML */
  function clean(v, k) {
    if (typeof v === 'string') {
      if (k === 'photo') return /^([a-z0-9_]+|data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+)$/.test(v) ? v : 'hero';
      return v.replace(/[<>]/g, '').replace(/"/g, '”').replace(/'/g, '’');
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
  async function userRegisterOrLogin(phone, name, authUid) {
    const key = normPhone(phone);
    if (!key) throw new Error('Невірний номер телефону');
    const existing = await userGet(key);
    const now = Date.now();
    const polState = window.ChillPolicy && window.ChillPolicy.readState ? window.ChillPolicy.readState() : null;
    if (existing) {
      const patch = { lastLoginAt: now };
      if (authUid && !existing.uid) patch.uid = authUid;
      if (!existing.name && name) patch.name = clean(name);
      if (polState && polState.acceptedAt && !existing.policyAcceptedAt) patch.policyAcceptedAt = polState.acceptedAt;
      await req('/users/' + key, 'PATCH', patch);
      return { existing: true, user: Object.assign({}, existing, patch) };
    }
    const fresh = {
      phone: key,
      name: clean(String(name || 'Клієнт').trim().slice(0, 60)),
      email: '',
      uid: authUid || '',
      bonusBalance: 0,
      bonusToday: 0,
      bonusPoints: 0,
      bonusBest: 0,
      bonusDay: kyivDay(),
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
        window.CHILLGO_FIREBASE_WEB_CONFIG = Object.assign({}, window.CHILLGO_FIREBASE_WEB_CONFIG || {}, clean(cfg.auth));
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
  window.Cloud = { req, clean, venues, normPhone, kyivDay, userGet, userSave, userRegisterOrLogin, configReady, promosCache };
})();
