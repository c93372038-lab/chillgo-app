/* Реєстрація / вхід клієнта: 1 номер телефону = 1 акаунт у Firebase (/users/{380XXXXXXXXX}).
   Підтримує:
   1. Firebase Phone Auth (реальні SMS + reCAPTCHA) — коли задано apiKey у firebase-config.js.
   2. Зовнішній SMS-провайдер (TurboSMS / SMSClub через власний webhook) — коли задано smsWebhookUrl.
   3. Резервний 4-значний код підтвердження, якщо SMS-провайдер ще не підключений. */
(function () {
  'use strict';
  var st = { step: 1, name: '', digits: '', code: '', until: 0, realSms: false, webhookSms: false, busy: false, existingUser: null };
  var tick = null, hideT = null, confirmation = null, recaptcha = null, fbLoading = null;
  var H = window.Hello = { onDone: null };

  function $(q) { return document.querySelector(q); }
  function esc(v) { return window.Eco.esc(v); }
  function fmt(d) { return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(' '); }
  function local(v) { var d = v.replace(/\D/g, ''); if (d.length > 9 && d.indexOf('380') === 0) d = d.slice(3); if (d.charAt(0) === '0') d = d.slice(1); return d.slice(0, 9); }
  function cfg() { return window.CHILLGO_FIREBASE_WEB_CONFIG || {}; }
  function hasRealAuth() { var c = cfg(); return !!(c.apiKey && c.authDomain && c.phoneAuthEnabled === true); }
  function hasWebhookSms() { var c = cfg(); return !!(c.smsWebhookUrl && /^https:\/\//.test(c.smsWebhookUrl)); }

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

  function card() {
    if (st.step === 1) {
      return '<form novalidate><h2>Вхід та реєстрація</h2><p>1 номер телефону = 1 акаунт · профіль і бонуси зберігаються в базі</p>' +
        '<label for="hi-name">Ваше ім’я *</label><input id="hi-name" autocomplete="given-name" maxlength="40" placeholder="Наприклад, Андрій" value="' + esc(st.name) + '">' +
        '<label for="hi-phone">Номер телефону *</label><div class="tel"><span>+380</span><input id="hi-phone" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="97 123 45 67" value="' + fmt(st.digits) + '"></div>' +
        '<div id="cg-recaptcha"></div>' +
        '<div class="err" role="alert"></div><button class="main"' + (st.busy ? ' disabled' : '') + '>' + (st.busy ? 'Перевіряємо номер…' : 'Отримати SMS-код →') + '</button></form>';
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
    if (c) { c.innerHTML = card(); var f = c.querySelector('#otp0'); if (f) f.focus(); }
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

  function sendDemoSms(notice) {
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
    st.step = 2;
    paint();
    if (notice) error(notice);
  }

  async function send() {
    st.busy = true;
    paint();
    var fullPhone = '380' + st.digits;

    /* Чекаємо на конфігурацію SMS-провайдера з /config/auth (якщо налаштовано в адмінці) */
    try { if (window.Cloud && window.Cloud.configReady) await window.Cloud.configReady; } catch (e) {}

    /* Перевіряємо в Firebase /users, чи вже зареєстрований цей номер (1 номер = 1 акаунт) */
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
        st.step = 2;
        startTimer();
        paint();
        return;
      } catch (err) {
        console.warn('Webhook SMS fallback:', err);
      }
    }

    if (!hasRealAuth()) return sendDemoSms();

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
      st.step = 2;
      startTimer();
      paint();
    } catch (err) {
      console.warn('Firebase Phone Auth fallback:', err);
      sendDemoSms('SMS-шлюз не налаштований — використано резервний код на екрані');
    }
  }

  H.view = function () {
    return '<div class="hello"><div class="hello-top"><img src="./img/hello1.jpg" alt="Піца"><img src="./img/hello2.jpg" alt="Бургер"><img src="./img/hello3.jpg" alt="Суші">' +
      '<div><section><b>Chill<span>Go</span></b><h1>Твоя улюблена їжа у Рівному — швидко та на чилі</h1></section></div></div><div class="hello-card">' + card() + '</div></div>';
  };

  function error(t) { var e = $('.hello-card .err'); if (e) e.textContent = t; }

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
        for (var j = 0; j < n; j++) if ($('#otp' + j)) $('#otp' + j).value = '';
        if ($('#otp0')) $('#otp0').focus();
        return error('Невірний SMS-код. Спробуйте ще раз');
      }
    } else if (v !== st.code) {
      for (var k = 0; k < n; k++) if ($('#otp' + k)) $('#otp' + k).value = '';
      if ($('#otp0')) $('#otp0').focus();
      return error('Невірний код. Спробуйте ще раз');
    }

    var finalName = st.name, cloudRes = null;
    try {
      if (window.Cloud && window.Cloud.userRegisterOrLogin) {
        cloudRes = await window.Cloud.userRegisterOrLogin(fullPhone, st.name, authUid);
        if (cloudRes?.user?.name) finalName = cloudRes.user.name;
      }
    } catch (e) { console.warn('User DB save error:', e); }

    clearInterval(tick); closeSms();
    st = { step: 1, name: '', digits: '', code: '', until: 0, realSms: false, webhookSms: false, busy: false, existingUser: null };
    confirmation = null;
    H.onDone(finalName, fullPhone, cloudRes);
  }

  document.addEventListener('submit', function (e) {
    if (!e.target.closest('.hello-card')) return;
    e.preventDefault();
    if (st.busy) return;
    st.name = $('#hi-name').value.trim();
    st.digits = local($('#hi-phone').value);
    if (!st.name) return error('Вкажіть ваше ім’я');
    if (st.digits.length !== 9) return error('Введіть 9 цифр номера після +380');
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
    if (b.dataset.hi === 'change') { st.step = 1; st.existingUser = null; clearInterval(tick); closeSms(); paint(); }
    else send();
  });
})();
