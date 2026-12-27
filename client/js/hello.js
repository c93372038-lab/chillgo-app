/* Реєстрація / вхід клієнта ChillGo (1 реальний номер +380 = 1 акаунт у /users/{380XXXXXXXXX}):
   1. Telegram-бот @ChillGoAuthBot (0 ₴ назавжди — Telegram гарантує справжню SIM-карту +380).
   2. Google Sign-In (Firebase Auth) — працює лише у зв'язці з підтвердженим +380 через @ChillGoAuthBot.
   3. Реальні SMS (TurboSMS / SMSClub webhook або Firebase Phone Auth після Blaze), якщо підключено адміном. */
(function () {
  'use strict';
  var st = {
    step: 1, // 1 | 2 (otp) | 'google_phone' | 'tg_wait'
    name: '',
    digits: '',
    code: '',
    until: 0,
    realSms: false,
    webhookSms: false,
    busy: false,
    busyMode: '',
    existingUser: null,
    googleUser: null, // { uid, name, email, emailVerified }
    tgToken: '',
    tgUrl: ''
  };
  var tick = null, hideT = null, tgPoll = null, confirmation = null, recaptcha = null, fbLoading = null;
  var H = window.Hello = { onDone: null };

  var ICO_GOOGLE = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-3l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z"/><path fill="#FBBC05" d="M5.3 14.2a7.2 7.2 0 0 1 0-4.4V6.7H1.3a12 12 0 0 0 0 10.6l4-3.1Z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.3 6.7l4 3.1c.9-2.9 3.6-5 6.7-5Z"/></svg>';
  var ICO_TG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.9 4.2a1.3 1.3 0 0 0-1.4-.2L2.8 11c-.9.3-.9 1.6.1 1.9l4.4 1.4 1.7 5.2c.2.7 1.1.9 1.6.4l2.5-2.4 4.5 3.3c.7.5 1.7.1 1.9-.7l2.9-14.4c.1-.6-.1-1.2-.5-1.5Zm-4.2 4.1-7.4 6.6-.3 3.1-1.2-3.8 8.9-5.9Z"/></svg>';

  function $(q) { return document.querySelector(q); }
  function esc(v) { return window.Eco.esc(v); }
  function fmt(d) { return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(' '); }
  function local(v) { var d = String(v || '').replace(/\D/g, ''); if (d.length > 9 && d.indexOf('380') === 0) d = d.slice(3); if (d.charAt(0) === '0') d = d.slice(1); return d.slice(0, 9); }
  function cfg() { return window.CHILLGO_FIREBASE_WEB_CONFIG || {}; }
  function hasFirebaseApp() { var c = cfg(); return !!(c.apiKey && c.authDomain); }
  function hasRealPhoneAuth() { var c = cfg(); return !!(c.apiKey && c.authDomain && c.phoneAuthEnabled === true); }
  function hasWebhookSms() { var c = cfg(); return !!(c.smsWebhookUrl && /^https:\/\//.test(c.smsWebhookUrl)); }
  function tgBotName() { return String(cfg().telegramBotUsername || '').trim().replace(/^@+/, '').replace(/[^A-Za-z0-9_]/g, ''); }
  function isStrictPhone() { return !!(cfg().requireVerifiedPhone && tgBotName()); }
  function hasRealSms() { return hasWebhookSms() || hasRealPhoneAuth(); }

  function loadFirebaseAuth() {
    if (window.firebase && window.firebase.auth) {
      if (!window.firebase.apps.length) window.firebase.initializeApp(cfg());
      return Promise.resolve(window.firebase.auth());
    }
    if (fbLoading) return fbLoading;
    var add = function (src) {
      return new Promise(function (ok, no) {
        var s = document.createElement('script');
        s.src = src; s.onload = ok; s.onerror = no;
        document.head.appendChild(s);
      });
    };
    fbLoading = add('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js')
      .then(function () { return add('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js'); })
      .then(function () {
        if (!window.firebase.apps.length) window.firebase.initializeApp(cfg());
        var auth = window.firebase.auth();
        auth.languageCode = 'uk';
        return auth;
      })
      .catch(function (err) { fbLoading = null; throw err; });
    return fbLoading;
  }

  function codeLen() { return st.realSms ? 6 : 4; }
  function stopTgPoll() { if (tgPoll) { clearInterval(tgPoll); tgPoll = null; } }

  function card() {
    var bot = tgBotName();
    var strict = isStrictPhone();

    if (st.step === 'google_phone' && st.googleUser) {
      if (strict) {
        return '<h2>Підтвердіть номер +380</h2>' +
          '<p>Для захисту від фейкових замовлень прив’яжіть реальний номер телефону до вашого Google-акаунту (1 раз).</p>' +
          '<div class="hello-chip">' + ICO_GOOGLE + '<div><b>' + esc(st.googleUser.name || 'Користувач Google') + '</b><small>' + esc(st.googleUser.email || 'Google-акаунт підтверджено ✓') + '</small></div></div>' +
          '<div class="err" role="alert"></div>' +
          '<button type="button" class="hello-btn-tg" data-hi="telegram"' + (st.busy ? ' disabled' : '') + '>' + ICO_TG + (st.busy ? 'Відкриваємо Telegram…' : 'Підтвердити +380 у @' + esc(bot)) + '</button>' +
          '<div class="again" style="margin-top:10px"><button type="button" class="lnk" data-hi="change">← Назад до вибору входу</button></div>';
      }
      return '<form data-form="google_phone" novalidate>' +
        '<h2>Останній крок</h2>' +
        '<p>Вкажіть ваш номер телефону, щоб кур’єр міг зв’язатися з вами (1 номер = 1 акаунт)</p>' +
        '<div class="hello-chip">' + ICO_GOOGLE + '<div><b>' + esc(st.googleUser.name || 'Користувач Google') + '</b><small>' + esc(st.googleUser.email || 'Google-акаунт підтверджено ✓') + '</small></div></div>' +
        '<label for="hi-name">Ваше ім’я *</label><input id="hi-name" autocomplete="given-name" maxlength="40" placeholder="Наприклад, Андрій" value="' + esc(st.name || st.googleUser.name || '') + '">' +
        '<label for="hi-phone">Номер телефону *</label><div class="tel"><span>+380</span><input id="hi-phone" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="97 123 45 67" value="' + fmt(st.digits) + '"></div>' +
        '<div class="err" role="alert"></div>' +
        '<button class="main"' + (st.busy ? ' disabled' : '') + '>' + (st.busy ? 'Зберігаємо акаунт…' : 'Завершити вхід →') + '</button>' +
        '<div class="again" style="margin-top:10px"><button type="button" class="lnk" data-hi="change">← Назад до вибору входу</button></div>' +
        '</form>';
    }

    if (st.step === 'tg_wait') {
      return '<h2>Підтвердження у Telegram</h2>' +
        '<p>Перевірка справжнього номера +380 через @' + esc(bot) + ' <button type="button" class="lnk" data-hi="change">Скасувати</button></p>' +
        '<div class="hello-tg-box">' +
          '<b><span class="hello-tg-spin"></span>Очікуємо підтвердження з бота…</b>' +
          '1. У Telegram натисніть <b>Start</b> → <b>«📱 Підтвердити мій номер (+380)»</b>.<br>' +
          '2. Поверніться сюди — вхід виконається автоматично.' +
        '</div>' +
        '<a class="hello-btn-tg" href="' + esc(st.tgUrl) + '" target="_blank" rel="noopener" style="text-decoration:none">' + ICO_TG + 'Відкрити Telegram ще раз</a>' +
        '<div class="err" role="alert" style="margin-top:8px"></div>' +
        '<div class="again" style="margin-top:6px"><button type="button" class="lnk" data-hi="tg_check">Я вже підтвердив у Telegram — перевірити</button></div>';
    }

    if (st.step === 1) {
      var showPhoneForm = !strict || hasRealSms();
      var smsFormHtml = showPhoneForm
        ? '<div class="hello-or">або через SMS</div>' +
          '<form data-form="phone" novalidate>' +
            '<label for="hi-name">Ваше ім’я *</label><input id="hi-name" autocomplete="given-name" maxlength="40" placeholder="Наприклад, Андрій" value="' + esc(st.name) + '">' +
            '<label for="hi-phone">Номер телефону *</label><div class="tel"><span>+380</span><input id="hi-phone" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="97 123 45 67" value="' + fmt(st.digits) + '"></div>' +
            '<div id="cg-recaptcha"></div>' +
            '<div class="err" role="alert"></div>' +
            '<button class="main"' + (st.busy ? ' disabled' : '') + '>' + (st.busy && st.busyMode === 'phone' ? 'Перевіряємо номер…' : 'Отримати SMS-код →') + '</button>' +
          '</form>'
        : '<div class="err" role="alert" style="margin-top:8px"></div>' +
          '<p style="text-align:center;font-size:12px;color:#6b7280;margin-top:8px">Захист від фейкових акаунтів: <b>1 підтверджений номер +380 = 1 акаунт</b>. Telegram перевіряє вашу справжню SIM-карту безкоштовно.</p>';

      return '<h2>Вхід та реєстрація</h2><p>Підтвердіть ваш справжній номер +380 · профіль і бонуси зберігаються</p>' +
        (strict ? '<label for="hi-name">Ваше ім’я (необов’язково — візьмемо з Telegram)</label><input id="hi-name" autocomplete="given-name" maxlength="40" placeholder="Наприклад, Андрій" value="' + esc(st.name) + '" style="margin-bottom:4px">' : '') +
        '<div class="hello-social">' +
          '<button type="button" class="hello-btn-tg" data-hi="telegram"' + (st.busy ? ' disabled' : '') + '>' + ICO_TG + (st.busy && st.busyMode === 'telegram' ? 'Відкриваємо Telegram…' : (bot ? 'Увійти через @' + esc(bot) + ' (+380)' : 'Підтвердити +380 у Telegram (0 ₴)')) + '</button>' +
          '<button type="button" class="hello-btn-google" data-hi="google"' + (st.busy ? ' disabled' : '') + '>' + ICO_GOOGLE + (st.busy && st.busyMode === 'google' ? 'Підключаємо Google…' : 'Продовжити з Google') + '</button>' +
        '</div>' +
        smsFormHtml;
    }

    var n = codeLen();
    var cells = [];
    for (var i = 0; i < n; i++) {
      cells.push('<input id="otp' + i + '" data-i="' + i + '" inputmode="numeric" style="' + (n === 6 ? 'width:44px;height:52px;font-size:21px' : '') + '" aria-label="Цифра ' + (i + 1) + '"' + (i ? '' : ' autocomplete="one-time-code"') + '>');
    }
    var accNote = st.existingUser
      ? '<p style="color:#00875A;font-weight:600;margin-top:4px">✓ Знайдено ваш існуючий акаунт (' + esc(st.existingUser.name || 'Клієнт') + ') — дані та бонуси будуть відновлені</p>'
      : '<p style="color:#5d6f68;margin-top:4px">Новий акаунт для номера +380 ' + fmt(st.digits) + '</p>';
    return '<h2>Підтвердження номера</h2><p>Ми надіслали ' + n + '-значний код на +380 ' + fmt(st.digits) + ' <button type="button" class="lnk" data-hi="change">Змінити номер</button></p>' +
      accNote +
      '<div class="otp" style="' + (n === 6 ? 'gap:6px' : '') + '">' + cells.join('') + '</div>' +
      '<div class="err" role="alert"></div><div class="again">' + again() + '</div>';
  }

  function again() {
    var s = Math.max(0, Math.ceil((st.until - Date.now()) / 1000));
    return s ? 'Надіслати код повторно через 0:' + String(s).padStart(2, '0') : '<button type="button" class="lnk" data-hi="resend">Надіслати код повторно</button>';
  }

  function paint() {
    var c = $('.hello-card');
    if (c) {
      c.innerHTML = card();
      var f = c.querySelector('#otp0') || (st.step === 'google_phone' ? c.querySelector('#hi-phone') : null);
      if (f) f.focus();
    }
  }

  function closeSms() { clearTimeout(hideT); var n = $('.sms'); if (n) n.remove(); }

  function startTimer() {
    st.until = Date.now() + 30000;
    clearInterval(tick);
    tick = setInterval(function () {
      var a = $('.hello-card .again'); if (!a) return;
      var h = again(); if (a.innerHTML !== h) a.innerHTML = h;
      if (Date.now() >= st.until) clearInterval(tick);
    }, 250);
  }

  function error(t) { var e = $('.hello-card .err'); if (e) e.textContent = t; }

  function resetAll() {
    clearInterval(tick);
    stopTgPoll();
    closeSms();
    st = { step: 1, name: '', digits: '', code: '', until: 0, realSms: false, webhookSms: false, busy: false, busyMode: '', existingUser: null, googleUser: null, tgToken: '', tgUrl: '' };
    confirmation = null;
  }

  async function completeLogin(fullPhone, name, authUid, extra) {
    var finalName = name || 'Клієнт', cloudRes = null;
    try {
      if (window.Cloud && window.Cloud.userRegisterOrLogin) {
        cloudRes = await window.Cloud.userRegisterOrLogin(fullPhone, finalName, authUid, extra);
        if (cloudRes && cloudRes.user && cloudRes.user.name) finalName = cloudRes.user.name;
      }
    } catch (e) { console.warn('User DB save error:', e); }
    resetAll();
    if (H.onDone) H.onDone(finalName, fullPhone, cloudRes);
  }

  /* ---------- 1. Вхід через Google (Firebase Auth) ---------- */
  async function handleGoogleUser(user) {
    if (!user) return;
    var uid = user.uid || '';
    var name = String(user.displayName || '').trim() || 'Клієнт';
    var email = String(user.email || '').trim();
    var linkedPhone = '';
    try {
      if (window.Cloud && window.Cloud.uidPhoneGet) linkedPhone = await window.Cloud.uidPhoneGet(uid);
    } catch (e) {}
    if (linkedPhone) {
      await completeLogin(linkedPhone, name, uid, { email: email, emailVerified: !!user.emailVerified, authProvider: 'google' });
      return;
    }
    st.googleUser = { uid: uid, name: name, email: email, emailVerified: !!user.emailVerified };
    st.name = name;
    st.busy = false;
    st.busyMode = '';
    st.step = 'google_phone';
    paint();
  }

  async function loginGoogle() {
    st.busy = true;
    st.busyMode = 'google';
    paint();
    try {
      if (window.Cloud && window.Cloud.configReady) await window.Cloud.configReady;
      if (!hasFirebaseApp()) throw new Error('Firebase Auth не налаштований');
      var auth = await loadFirebaseAuth();
      var provider = new window.firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      try {
        var res = await auth.signInWithPopup(provider);
        await handleGoogleUser(res && res.user);
      } catch (popupErr) {
        var code = (popupErr && popupErr.code) || '';
        if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
          await auth.signInWithRedirect(provider);
          return;
        }
        throw popupErr;
      }
    } catch (err) {
      st.busy = false;
      st.busyMode = '';
      paint();
      var msg = (err && err.code === 'auth/popup-closed-by-user')
        ? 'Вікно входу Google було закрито'
        : 'Не вдалося увійти через Google (' + ((err && err.code) || 'перевірте інтернет') + ')';
      error(msg);
    }
  }

  if (hasFirebaseApp()) {
    setTimeout(function () {
      if (!document.querySelector('.hello-card')) return;
      loadFirebaseAuth().then(function (auth) {
        return auth.getRedirectResult();
      }).then(function (res) {
        if (res && res.user) handleGoogleUser(res.user);
      }).catch(function () {});
    }, 350);
  }

  /* ---------- 2. Верифікація реального +380 через @ChillGoAuthBot ---------- */
  async function checkTelegramStatus(manual) {
    if (!st.tgToken || !window.Cloud || !window.Cloud.tgAuthRead) return;
    try {
      var rec = await window.Cloud.tgAuthRead(st.tgToken);
      if (rec && rec.status === 'verified' && rec.phone) {
        stopTgPoll();
        var tokenToDel = st.tgToken;
        var g = st.googleUser;
        var verifiedName = st.name || (g && g.name) || rec.tgName || 'Клієнт';
        window.Cloud.tgAuthDelete(tokenToDel).catch(function () {});
        await completeLogin(rec.phone, verifiedName, g ? g.uid : '', {
          email: g ? g.email : '',
          emailVerified: g ? !!g.emailVerified : false,
          phoneVerified: true,
          authProvider: g ? 'google+telegram' : 'telegram',
          tgId: rec.tgId || ''
        });
        return;
      }
      if (manual) error('Ще не отримано підтвердження. Натисніть у Telegram «📱 Підтвердити мій номер (+380)».');
    } catch (e) {
      if (manual) error('Помилка перевірки. Спробуйте ще раз.');
    }
  }

  async function startTelegramAuth() {
    var nameEl = $('#hi-name'), phEl = $('#hi-phone');
    if (nameEl) st.name = nameEl.value.trim();
    if (phEl) st.digits = local(phEl.value);

    st.busy = true;
    st.busyMode = 'telegram';
    paint();

    try { if (window.Cloud && window.Cloud.configReady) await window.Cloud.configReady; } catch (e) {}
    var bot = tgBotName();
    if (!bot) {
      st.busy = false;
      st.busyMode = '';
      paint();
      error('Telegram-бот ще не налаштований.');
      return;
    }

    try {
      var token = 'v_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      await window.Cloud.tgAuthCreate(token, st.digits.length === 9 ? '380' + st.digits : '');
      st.tgToken = token;
      st.tgUrl = 'https://t.me/' + encodeURIComponent(bot) + '?start=' + encodeURIComponent(token);
      st.busy = false;
      st.busyMode = '';
      st.step = 'tg_wait';
      paint();

      window.open(st.tgUrl, '_blank', 'noopener');
      stopTgPoll();
      var started = Date.now();
      tgPoll = setInterval(function () {
        if (st.step !== 'tg_wait' || Date.now() - started > 300000) { stopTgPoll(); return; }
        checkTelegramStatus(false);
      }, 1500);
    } catch (err) {
      st.busy = false;
      st.busyMode = '';
      paint();
      error('Не вдалося створити сесію Telegram. Перевірте інтернет і спробуйте ще раз.');
    }
  }

  /* ---------- 3. Реальні SMS (якщо підключені) ---------- */
  function sendDemoSms(notice) {
    if (isStrictPhone()) {
      st.busy = false;
      st.busyMode = '';
      paint();
      error('Для входу підтвердіть справжній номер +380 через @' + tgBotName() + '.');
      return;
    }
    st.realSms = false;
    st.webhookSms = false;
    confirmation = null;
    st.code = String(1000 + Math.floor(Math.random() * 9000));
    closeSms();
    var n = document.createElement('div');
    n.className = 'sms'; n.setAttribute('role', 'status');
    n.innerHTML = '<i>💬</i><div><small>SMS-підтвердження · зараз</small><b>ChillGo: Ваш код входу — ' + st.code + '</b></div>';
    ($('.phone') || document.body).appendChild(n);
    hideT = setTimeout(closeSms, 9000);
    startTimer();
    st.busy = false;
    st.busyMode = '';
    st.step = 2;
    paint();
    if (notice) error(notice);
  }

  async function send() {
    st.busy = true;
    st.busyMode = 'phone';
    paint();
    var fullPhone = '380' + st.digits;

    try { if (window.Cloud && window.Cloud.configReady) await window.Cloud.configReady; } catch (e) {}

    try {
      st.existingUser = window.Cloud && window.Cloud.userGet ? await window.Cloud.userGet(fullPhone) : null;
    } catch (e) {
      st.existingUser = null;
    }

    if (hasWebhookSms()) {
      try {
        var r = await fetch(cfg().smsWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'send', phone: '+' + fullPhone })
        });
        if (!r.ok) throw new Error('SMS ' + r.status);
        st.webhookSms = true;
        st.realSms = false;
        st.busy = false;
        st.busyMode = '';
        st.step = 2;
        startTimer();
        paint();
        return;
      } catch (err) {
        console.warn('Webhook SMS fallback:', err);
      }
    }

    if (!hasRealPhoneAuth()) return sendDemoSms();

    try {
      var auth = await loadFirebaseAuth();
      var holder = $('#cg-recaptcha');
      if (!holder) {
        holder = document.createElement('div');
        holder.id = 'cg-recaptcha';
        document.body.appendChild(holder);
      }
      if (recaptcha) { try { recaptcha.clear(); } catch (e) {} recaptcha = null; }
      recaptcha = new window.firebase.auth.RecaptchaVerifier(holder, { size: 'invisible' });
      confirmation = await auth.signInWithPhoneNumber('+' + fullPhone, recaptcha);
      st.realSms = true;
      st.webhookSms = false;
      st.busy = false;
      st.busyMode = '';
      st.step = 2;
      startTimer();
      paint();
    } catch (err) {
      console.warn('Firebase Phone Auth fallback:', err);
      sendDemoSms('SMS-шлюз не налаштований');
    }
  }

  H.view = function () {
    return '<div class="hello"><div class="hello-top"><img src="./img/hello1.jpg" alt="Піца"><img src="./img/hello2.jpg" alt="Бургер"><img src="./img/hello3.jpg" alt="Суші">' +
      '<div><section><b>Chill<span>Go</span></b><h1>Твоя улюблена їжа у Рівному — швидко та на чилі</h1></section></div></div><div class="hello-card">' + card() + '</div></div>';
  };

  async function verify() {
    var n = codeLen(), v = '';
    for (var i = 0; i < n; i++) v += ($('#otp' + i)?.value || '');
    if (v.length < n) return;
    var fullPhone = '380' + st.digits;
    var authUid = '';

    if (st.webhookSms) {
      try {
        var r = await fetch(cfg().smsWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'verify', phone: '+' + fullPhone, code: v })
        });
        var j = await r.json();
        if (!r.ok || !j.ok) throw new Error('bad');
      } catch (err) {
        for (var a = 0; a < n; a++) if ($('#otp' + a)) $('#otp' + a).value = '';
        if ($('#otp0')) $('#otp0').focus();
        return error('Невірний SMS-код. Спробуйте ще раз');
      }
    } else if (st.realSms && confirmation) {
      try {
        var cred = await confirmation.confirm(v);
        authUid = cred?.user?.uid || '';
      } catch (err) {
        for (var j2 = 0; j2 < n; j2++) if ($('#otp' + j2)) $('#otp' + j2).value = '';
        if ($('#otp0')) $('#otp0').focus();
        return error('Невірний SMS-код. Спробуйте ще раз');
      }
    } else if (v !== st.code) {
      for (var k = 0; k < n; k++) if ($('#otp' + k)) $('#otp' + k).value = '';
      if ($('#otp0')) $('#otp0').focus();
      return error('Невірний код. Спробуйте ще раз');
    }

    await completeLogin(fullPhone, st.name, authUid, {
      phoneVerified: !!(st.webhookSms || st.realSms),
      authProvider: st.webhookSms ? 'sms_webhook' : (st.realSms ? 'firebase_phone' : 'phone')
    });
  }

  document.addEventListener('submit', async function (e) {
    if (!e.target.closest('.hello-card')) return;
    e.preventDefault();
    if (st.busy) return;
    var formType = e.target.dataset.form || 'phone';
    st.name = ($('#hi-name') ? $('#hi-name').value : '').trim();
    st.digits = local($('#hi-phone') ? $('#hi-phone').value : '');
    if (!st.name) return error('Вкажіть ваше ім’я');
    if (st.digits.length !== 9) return error('Введіть 9 цифр номера після +380');

    if (formType === 'google_phone' && st.googleUser) {
      if (isStrictPhone()) return startTelegramAuth();
      st.busy = true;
      paint();
      var g = st.googleUser;
      await completeLogin('380' + st.digits, st.name, g.uid, {
        email: g.email,
        emailVerified: !!g.emailVerified,
        authProvider: 'google'
      });
      return;
    }
    send();
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'hi-phone') { t.value = fmt(local(t.value)); return; }
    if (!t.closest || !t.closest('.otp')) return;
    var n = codeLen(), d = t.value.replace(/\D/g, ''), i = +t.dataset.i;
    t.value = '';
    for (var k = 0; k < d.length && i < n; k++, i++) {
      var cell = $('#otp' + i);
      if (cell) cell.value = d[k];
    }
    if (d) {
      error('');
      var next = $('#otp' + Math.min(i, n - 1));
      if (next) next.focus();
      verify();
    }
  });

  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (e.key === 'Backspace' && !t.value && t.closest && t.closest('.otp') && +t.dataset.i) {
      var p = $('#otp' + (t.dataset.i - 1));
      if (p) { p.value = ''; p.focus(); }
      e.preventDefault();
    }
  });

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-hi]');
    if (!b) return;
    var act = b.dataset.hi;
    if (act === 'google') return loginGoogle();
    if (act === 'telegram') return startTelegramAuth();
    if (act === 'tg_check') return checkTelegramStatus(true);
    if (act === 'change') {
      if (st.tgToken && window.Cloud && window.Cloud.tgAuthDelete) window.Cloud.tgAuthDelete(st.tgToken);
      resetAll();
      paint();
      return;
    }
    if (act === 'resend') send();
  });
})();
