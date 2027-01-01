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
  function normUserKey(k) {
    if (typeof k === 'string' && /^g_[A-Za-z0-9_-]{6,128}$/.test(k)) return k;
    return normPhone(k);
  }
  function kyivDay() {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    } catch (e) {
      return new Date(Date.now() + 2 * 3600000).toISOString().slice(0, 10);
    }
  }
  /* /users/{g_<uid>} для Google-акаунтів або /users/{380XXXXXXXXX} для сумісності */
  async function userGet(idOrPhone) {
    const key = normUserKey(idOrPhone);
    if (!key) return null;
    const raw = await req('/users/' + key);
    return raw ? clean(raw) : null;
  }
  async function userSave(idOrPhone, patch) {
    const key = normUserKey(idOrPhone);
    if (!key) return null;
    const body = Object.assign({ updatedAt: Date.now() }, patch);
    if (/^380\d{9}$/.test(key)) {
      body.phone = key;
    } else if (patch && patch.phone !== undefined) {
      body.phone = patch.phone ? normPhone(patch.phone) : '';
      if (body.phone) uidPhoneSet(key.slice(2), body.phone).catch(() => {});
    }
    return req('/users/' + key, 'PATCH', body);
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
  async function userRegisterOrLoginGoogle(uid, name, email, extra) {
    if (!uid || !/^[A-Za-z0-9_-]{6,128}$/.test(uid)) throw new Error('Невірний Google UID');
    const gKey = 'g_' + uid;
    const now = Date.now();
    const meta = extra && typeof extra === 'object' ? extra : {};
    const safePhoto = (meta.photoURL && /^https:\/\//.test(meta.photoURL)) ? String(meta.photoURL).slice(0, 300) : '';
    const polState = window.ChillPolicy && window.ChillPolicy.readState ? window.ChillPolicy.readState() : null;
    const existing = await userGet(gKey);
    if (existing) {
      const patch = { lastLoginAt: now, authProvider: 'google' };
      if (!existing.uid) patch.uid = uid;
      if (!existing.userKey) patch.userKey = gKey;
      if (!existing.name && name) patch.name = clean(String(name).trim().slice(0, 60));
      if (!existing.email && email) patch.email = clean(String(email).trim().slice(0, 120));
      if (meta.emailVerified) patch.emailVerified = true;
      if (safePhoto && !existing.photoURL) patch.photoURL = safePhoto;
      if (polState && polState.acceptedAt && !existing.policyAcceptedAt) patch.policyAcceptedAt = polState.acceptedAt;
      await req('/users/' + gKey, 'PATCH', patch);
      return { existing: true, userKey: gKey, user: Object.assign({}, existing, patch) };
    }
    const oldPhone = await uidPhoneGet(uid).catch(() => '');
    const legacy = oldPhone ? await userGet(oldPhone).catch(() => null) : null;
    const day = kyivDay();
    const fresh = {
      uid: uid,
      userKey: gKey,
      phone: (legacy && normPhone(legacy.phone)) || oldPhone || '',
      name: clean(String((legacy && legacy.name) || name || 'Клієнт').trim().slice(0, 60)),
      email: clean(String(email || (legacy && legacy.email) || '').trim().slice(0, 120)),
      emailVerified: !!meta.emailVerified,
      photoURL: safePhoto,
      authProvider: 'google',
      bonusBalance: legacy && legacy.bonusBalance !== undefined ? legacy.bonusBalance : 0,
      bonusToday: legacy && legacy.bonusToday !== undefined ? legacy.bonusToday : 0,
      ptsToday: legacy && legacy.ptsToday !== undefined ? legacy.ptsToday : 0,
      ptsDay: (legacy && legacy.ptsDay) || day,
      bonusUnit: 'pts',
      bonusPoints: legacy && legacy.bonusPoints !== undefined ? legacy.bonusPoints : 0,
      bonusBest: legacy && legacy.bonusBest !== undefined ? legacy.bonusBest : 0,
      bonusDay: (legacy && legacy.bonusDay) || day,
      rewards: legacy && Array.isArray(legacy.rewards) ? legacy.rewards : [],
      policyAcceptedAt: (polState && polState.acceptedAt) || now,
      createdAt: now,
      lastLoginAt: now
    };
    await req('/users/' + gKey, 'PUT', fresh);
    return { existing: !!legacy, userKey: gKey, user: fresh };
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
  window.Cloud = { req, clean, venues, normPhone, normUserKey, kyivDay, userGet, userSave, userRegisterOrLogin, userRegisterOrLoginGoogle, uidPhoneGet, uidPhoneSet, tgAuthCreate, tgAuthRead, tgAuthDelete, configReady, promosCache };
})();
