/* Реєстрація клієнта: ім'я й телефон.
   Якщо у firebase-config.js задано apiKey та увімкнено Phone Auth у Firebase Console —
   надсилає справжню SMS (6 цифр, Firebase Phone Auth + невидима reCAPTCHA).
   Інакше працює швидкий резервний вхід із 4-значним кодом на екрані. */
(function () {
  'use strict';
  var st = { step: 1, name: '', digits: '', code: '', until: 0, realSms: false, busy: false };
  var tick = null, hideT = null, confirmation = null, recaptcha = null, fbLoading = null;
  var H = window.Hello = { onDone: null };

  function $(q) { return document.querySelector(q); }
  function esc(v) { return window.Eco.esc(v); }
  function fmt(d) { return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(' '); }
  function local(v) { var d = v.replace(/\D/g, ''); if (d.length > 9 && d.indexOf('380') === 0) d = d.slice(3); if (d.charAt(0) === '0') d = d.slice(1); return d.slice(0, 9); }
  function hasRealAuth() {
    var cfg = window.CHILLGO_FIREBASE_WEB_CONFIG;
    return !!(cfg && cfg.apiKey && cfg.authDomain);
  }

  function loadFirebaseAuth() {
    if (window.firebase && window.firebase.auth) {
      if (!window.firebase.apps.length) window.firebase.initializeApp(window.CHILLGO_FIREBASE_WEB_CONFIG);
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
        if (!window.firebase.apps.length) window.firebase.initializeApp(window.CHILLGO_FIREBASE_WEB_CONFIG);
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
      return '<form novalidate><h2>Вхід у ChillGo</h2><p>Вкажіть ім’я та номер телефону для входу</p>' +
        '<label for="hi-name">Ваше ім’я *</label><input id="hi-name" autocomplete="given-name" maxlength="40" placeholder="Наприклад, Андрій" value="' + esc(st.name) + '">' +
        '<label for="hi-phone">Номер телефону *</label><div class="tel"><span>+380</span><input id="hi-phone" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="97 123 45 67" value="' + fmt(st.digits) + '"></div>' +
        '<div id="cg-recaptcha"></div>' +
        '<div class="err" role="alert"></div><button class="main"' + (st.busy ? ' disabled' : '') + '>' + (st.busy ? 'Надсилаємо SMS…' : 'Отримати код →') + '</button></form>';
    }
    var n = codeLen();
    var cells = [];
    for (var i = 0; i < n; i++) {
      cells.push('<input id="otp' + i + '" data-i="' + i + '" inputmode="numeric" style="' + (n === 6 ? 'width:44px;height:52px;font-size:21px' : '') + '" aria-label="Цифра ' + (i + 1) + '"' + (i ? '' : ' autocomplete="one-time-code"') + '>');
    }
    return '<h2>Підтвердження номера</h2><p>Ми надіслали ' + n + '-значний код на +380 ' + fmt(st.digits) + ' <button type="button" class="lnk" data-hi="change">Змінити номер</button></p>' +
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

  function sendDemoSms() {
    st.realSms = false;
    confirmation = null;
    st.code = String(1000 + Math.floor(Math.random() * 9000));
    closeSms();
    var n = document.createElement('div');
    n.className = 'sms'; n.setAttribute('role', 'status');
    n.innerHTML = '<i>💬</i><div><small>Повідомлення · зараз</small><b>SMS від ChillGo: Ваш код підтвердження — ' + st.code + '</b></div>';
    ($('.phone') || document.body).appendChild(n);
    hideT = setTimeout(closeSms, 8000);
    startTimer();
    st.step = 2;
    paint();
  }

  async function send() {
    if (!hasRealAuth()) return sendDemoSms();
    st.busy = true;
    paint();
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
      confirmation = await auth.signInWithPhoneNumber('+380' + st.digits, recaptcha);
      st.realSms = true;
      st.busy = false;
      st.step = 2;
      startTimer();
      paint();
    } catch (err) {
      console.warn('Firebase Phone Auth fallback:', err);
      st.busy = false;
      sendDemoSms();
      error('SMS-провайдер недоступний — використано резервний код на екрані');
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
    if (st.realSms && confirmation) {
      try {
        await confirmation.confirm(v);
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
    var name = st.name, phone = '380' + st.digits;
    clearInterval(tick); closeSms();
    st = { step: 1, name: '', digits: '', code: '', until: 0, realSms: false, busy: false };
    confirmation = null;
    H.onDone(name, phone);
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
    if (b.dataset.hi === 'change') { st.step = 1; clearInterval(tick); closeSms(); paint(); }
    else send();
  });
})();
