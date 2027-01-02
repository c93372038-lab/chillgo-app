/* Вхід та реєстрація ChillGo:
   1. Телефон (+380) + 4-значний OTP-код через тріал SMS API (sms-worker/sms-trial-worker.js з SMS_API_KEY)
      або dev-fallback (якщо smsWebhookUrl не заданий чи квота SMS вичерпана).
   2. Вхід через Google (Firebase Auth).
   Внизу екрана — клікабельні посилання на Правила й умови, Політику конфіденційності і Політику cookie. */
(function () {
  'use strict';
  var st = {
    step: 'start', // 'start' | 'otp'
    name: '',
    digits: '',
    devCode: '',
    realSms: false,
    until: 0,
    busy: false,
    busyMode: ''
  };
  var tick = null, hideT = null, fbLoading = null, redirectChecked = false, pendingDone = null;
  var H = window.Hello = { onDone: null };

  var ICO_GOOGLE = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-3l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z"/><path fill="#FBBC05" d="M5.3 14.2a7.2 7.2 0 0 1 0-4.4V6.7H1.3a12 12 0 0 0 0 10.6l4-3.1Z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.3 6.7l4 3.1c.9-2.9 3.6-5 6.7-5Z"/></svg>';

  function $(q) { return document.querySelector(q); }
  function esc(v) { return window.Eco ? window.Eco.esc(v) : String(v || '').replace(/[&<>"']/g, ''); }
  function fmt(d) { return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(' '); }
  function local(v) {
    var d = String(v || '').replace(/\D/g, '');
    if (d.length > 9 && d.indexOf('380') === 0) d = d.slice(3);
    if (d.charAt(0) === '0') d = d.slice(1);
    return d.slice(0, 9);
  }
  function cfg() { return window.CHILLGO_FIREBASE_WEB_CONFIG || {}; }
  function hasFirebaseApp() { var c = cfg(); return !!(c.apiKey && c.authDomain); }
  function smsUrl() { var u = String(cfg().smsWebhookUrl || '').trim(); return /^https:\/\//.test(u) ? u : ''; }

  function legalFooter() {
    return '<p class="hello-legal">Продовжуючи, ви автоматично приймаєте такі документи: ' +
      '<button type="button" class="hello-legal-lnk" data-legal="terms">Правила й умови</button>, ' +
      '<button type="button" class="hello-legal-lnk" data-legal="privacy">Політику конфіденційності</button> і ' +
      '<button type="button" class="hello-legal-lnk" data-legal="cookies">Політика використання файлів cookie</button>.</p>';
  }

  function againHtml() {
    var s = Math.max(0, Math.ceil((st.until - Date.now()) / 1000));
    return s
      ? 'Надіслати код повторно через 0:' + String(s).padStart(2, '0')
      : '<button type="button" class="lnk" data-hi="resend">Надіслати код повторно</button>';
  }

  function card() {
    if (st.step === 'otp') {
      var cells = [];
      for (var i = 0; i < 4; i++) {
        cells.push('<input id="otp' + i + '" data-i="' + i + '" inputmode="numeric" maxlength="4" aria-label="Цифра ' + (i + 1) + '"' + (i ? '' : ' autocomplete="one-time-code"') + '>');
      }
      return '<h2>Підтвердження номера</h2>' +
        '<p>Введіть 4-значний код для +380 ' + fmt(st.digits) + ' <button type="button" class="lnk" data-hi="change">Змінити</button></p>' +
        '<div class="otp">' + cells.join('') + '</div>' +
        '<div class="err" role="alert"></div>' +
        '<div class="again">' + againHtml() + '</div>' +
        (st.realSms ? '' : '<p class="hello-hint">Тестовий режим: код показано у верхньому банері та в консолі розробника.</p>') +
        legalFooter();
    }

    return '<h2>Вхід та реєстрація</h2>' +
      '<p>Підтвердіть номер +380 через SMS-код або увійдіть через Google</p>' +
      '<form data-form="phone" novalidate>' +
        '<label for="hi-name">Ваше ім’я *</label>' +
        '<input id="hi-name" autocomplete="given-name" maxlength="40" placeholder="Наприклад, Андрій" value="' + esc(st.name) + '">' +
        '<label for="hi-phone">Номер телефону *</label>' +
        '<div class="tel"><span>+380</span><input id="hi-phone" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="12" placeholder="97 123 45 67" value="' + fmt(st.digits) + '"></div>' +
        '<div class="err" role="alert"></div>' +
        '<button class="main"' + (st.busy ? ' disabled' : '') + '>' + (st.busy && st.busyMode === 'phone' ? 'Надсилаємо код…' : 'Отримати SMS-код →') + '</button>' +
      '</form>' +
      '<div class="hello-or">або</div>' +
      '<div class="hello-social">' +
        '<button type="button" class="hello-btn-google" data-hi="google"' + (st.busy ? ' disabled' : '') + '>' +
          ICO_GOOGLE +
          (st.busy && st.busyMode === 'google' ? 'Відкриваємо Google…' : 'Увійти через Google') +
        '</button>' +
      '</div>' +
      legalFooter();
  }

  function paint() {
    var c = $('.hello-card');
    if (!c) return;
    c.innerHTML = card();
    var focus = st.step === 'otp' ? c.querySelector('#otp0') : null;
    if (focus) focus.focus();
  }

  function error(t) {
    var e = $('.hello-card .err');
    if (e) e.textContent = t;
  }

  function closeSms() {
    clearTimeout(hideT);
    var n = $('.sms');
    if (n) n.remove();
  }

  function showDevOtp(phone, code, reason) {
    st.realSms = false;
    st.devCode = String(code);
    try { console.info('[ChillGo SMS Dev] Код для +' + phone + ': ' + st.devCode + (reason ? ' (' + reason + ')' : '')); } catch (e) {}
    closeSms();
    var n = document.createElement('div');
    n.className = 'sms';
    n.setAttribute('role', 'status');
    n.innerHTML = '<i>💬</i><div><small>SMS (тестовий режим) · зараз</small><b>ChillGo: ваш код — ' + esc(st.devCode) + '</b></div>';
    var host = $('.phone') || document.body;
    host.appendChild(n);
    hideT = setTimeout(closeSms, 12000);
  }

  function startTimer() {
    st.until = Date.now() + 30000;
    clearInterval(tick);
    tick = setInterval(function () {
      var a = $('.hello-card .again');
      if (!a) return;
      var h = againHtml();
      if (a.innerHTML !== h) a.innerHTML = h;
      if (Date.now() >= st.until) clearInterval(tick);
    }, 300);
  }

  function markAccepted() {
    try { if (window.ChillPolicy && window.ChillPolicy.accept) window.ChillPolicy.accept(); } catch (e) {}
  }

  function finish(session, cloudRes) {
    clearInterval(tick);
    closeSms();
    st.busy = false;
    st.busyMode = '';
    st.step = 'start';
    markAccepted();
    if (typeof H.onDone === 'function') {
      pendingDone = null;
      H.onDone(session, cloudRes);
    } else {
      pendingDone = { session: session, cloudRes: cloudRes };
    }
  }

  /* ---------- SMS OTP (+380): воркер із SMS_API_KEY або dev fallback ---------- */
  async function sendOtp() {
    var fullPhone = '380' + st.digits;
    st.busy = true;
    st.busyMode = 'phone';
    paint();

    var endpoint = smsUrl();
    if (endpoint) {
      try {
        var r = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'send', phone: '+' + fullPhone })
        });
        var data = await r.json().catch(function () { return {}; });
        if (r.ok && data.ok) {
          st.busy = false;
          st.busyMode = '';
          st.step = 'otp';
          startTimer();
          if (data.devFallback && data.devCode) {
            showDevOtp(fullPhone, data.devCode, data.notice || 'devFallback');
          } else {
            st.realSms = true;
            st.devCode = '';
          }
          paint();
          return;
        }
      } catch (err) {
        console.warn('SMS worker error, using dev fallback:', err);
      }
    }

    /* Dev fallback: якщо SMS_API_KEY/smsWebhookUrl не задані або квота вичерпана */
    var fallbackCode = String(1000 + Math.floor(Math.random() * 9000));
    st.busy = false;
    st.busyMode = '';
    st.step = 'otp';
    startTimer();
    paint();
    showDevOtp(fullPhone, fallbackCode, endpoint ? 'квота або мережа' : 'smsWebhookUrl не налаштовано');
  }

  async function verifyOtp() {
    var v = '';
    for (var i = 0; i < 4; i++) v += ($('#otp' + i) ? $('#otp' + i).value : '');
    if (v.length < 4) return;
    var fullPhone = '380' + st.digits;
    var ok = false;

    if (st.realSms && smsUrl()) {
      try {
        var r = await fetch(smsUrl(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'verify', phone: '+' + fullPhone, code: v })
        });
        var j = await r.json().catch(function () { return {}; });
        ok = r.ok && !!j.ok;
      } catch (e) { ok = false; }
    } else {
      ok = v === st.devCode;
    }

    if (!ok) {
      for (var k = 0; k < 4; k++) if ($('#otp' + k)) $('#otp' + k).value = '';
      if ($('#otp0')) $('#otp0').focus();
      return error('Невірний код підтвердження. Спробуйте ще раз.');
    }

    var cloudRes = null;
    try {
      if (window.Cloud && window.Cloud.userRegisterOrLogin) {
        cloudRes = await window.Cloud.userRegisterOrLogin(fullPhone, st.name || 'Клієнт', '', {
          phoneVerified: true,
          authProvider: st.realSms ? 'sms_otp' : 'sms_dev'
        });
      }
    } catch (e) {
      console.warn('Phone user DB save error:', e);
    }
    var u = cloudRes && cloudRes.user;
    finish({
      uid: (u && u.uid) || '',
      userKey: fullPhone,
      name: (u && u.name) || st.name || 'Клієнт',
      email: (u && u.email) || '',
      phone: fullPhone,
      authProvider: st.realSms ? 'sms_otp' : 'sms_dev'
    }, cloudRes);
  }

  /* ---------- Google Sign-In (Firebase Auth) ---------- */
  function loadFirebaseAuth() {
    if (window.firebase && window.firebase.auth) {
      if (!window.firebase.apps.length) window.firebase.initializeApp(cfg());
      var existing = window.firebase.auth();
      existing.languageCode = 'uk';
      return Promise.resolve(existing);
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

  function authErrorText(err) {
    var code = (err && err.code) || '';
    if (code === 'auth/popup-closed-by-user') return 'Вікно входу Google було закрито. Спробуйте ще раз.';
    if (code === 'auth/cancelled-popup-request') return 'Запит входу скасовано. Натисніть кнопку ще раз.';
    if (code === 'auth/unauthorized-domain') return 'Цей домен ще не авторизовано у Firebase Auth.';
    if (code === 'auth/network-request-failed') return 'Немає з’єднання з інтернетом. Перевірте мережу.';
    return 'Не вдалося увійти через Google (' + (code || 'перевірте інтернет') + ').';
  }

  async function handleGoogleUser(user) {
    if (!user || !user.uid) { st.busy = false; st.busyMode = ''; paint(); return; }
    var uid = String(user.uid);
    var name = String(user.displayName || '').trim() || 'Клієнт';
    var email = String(user.email || '').trim();
    var photoURL = String(user.photoURL || '').trim();
    var cloudRes = null;
    try {
      if (window.Cloud && window.Cloud.userRegisterOrLoginGoogle) {
        cloudRes = await window.Cloud.userRegisterOrLoginGoogle(uid, name, email, {
          emailVerified: !!user.emailVerified,
          photoURL: photoURL
        });
      }
    } catch (e) {
      console.warn('Google user DB save error:', e);
    }
    var u = cloudRes && cloudRes.user;
    finish({
      uid: uid,
      userKey: (cloudRes && cloudRes.userKey) || ('g_' + uid),
      name: (u && u.name) || name,
      email: (u && u.email) || email,
      phone: (u && u.phone) || '',
      photoURL: (u && u.photoURL) || (/^https:\/\//.test(photoURL) ? photoURL : ''),
      authProvider: 'google'
    }, cloudRes);
  }

  async function loginGoogle() {
    if (st.busy) return;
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
      error(authErrorText(err));
    }
  }

  H.resumeRedirect = function () {
    if (pendingDone && typeof H.onDone === 'function') {
      var p = pendingDone;
      pendingDone = null;
      H.onDone(p.session, p.cloudRes);
      return;
    }
    if (redirectChecked || !hasFirebaseApp()) return;
    redirectChecked = true;
    loadFirebaseAuth()
      .then(function (auth) { return auth.getRedirectResult(); })
      .then(function (res) {
        if (res && res.user) return handleGoogleUser(res.user);
      })
      .catch(function (err) {
        if (err && err.code) error(authErrorText(err));
      });
  };

  H.view = function () {
    return '<div class="hello"><div class="hello-top"><img src="./img/hello1.jpg" alt="Піца"><img src="./img/hello2.jpg" alt="Бургер"><img src="./img/hello3.jpg" alt="Суші">' +
      '<div><section><b>Chill<span>Go</span></b><h1>Твоя улюблена їжа у Рівному — швидко та на чилі</h1></section></div></div><div class="hello-card">' + card() + '</div></div>';
  };

  document.addEventListener('submit', function (e) {
    if (!e.target.closest('.hello-card') || e.target.dataset.form !== 'phone') return;
    e.preventDefault();
    if (st.busy) return;
    st.name = ($('#hi-name') ? $('#hi-name').value : '').trim();
    st.digits = local($('#hi-phone') ? $('#hi-phone').value : '');
    if (!st.name) return error('Вкажіть ваше ім’я');
    if (st.digits.length !== 9) return error('Введіть 9 цифр номера після +380');
    sendOtp();
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'hi-phone') { t.value = fmt(local(t.value)); return; }
    if (!t.closest || !t.closest('.otp')) return;
    var d = t.value.replace(/\D/g, ''), i = +t.dataset.i;
    t.value = '';
    for (var k = 0; k < d.length && i < 4; k++, i++) {
      var cell = $('#otp' + i);
      if (cell) cell.value = d[k];
    }
    if (d) {
      error('');
      var next = $('#otp' + Math.min(i, 3));
      if (next) next.focus();
      verifyOtp();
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
    var leg = e.target.closest('[data-legal]');
    if (leg) {
      if (window.ChillPolicy && window.ChillPolicy.openDoc) window.ChillPolicy.openDoc(leg.dataset.legal);
      return;
    }
    var b = e.target.closest('[data-hi]');
    if (!b) return;
    var act = b.dataset.hi;
    if (act === 'google') return loginGoogle();
    if (act === 'resend') return sendOtp();
    if (act === 'change') {
      clearInterval(tick);
      closeSms();
      st.step = 'start';
      st.devCode = '';
      st.busy = false;
      paint();
    }
  });
})();
