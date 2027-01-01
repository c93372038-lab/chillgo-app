/* Вхід клієнта ChillGo — чисто через Google (Firebase Auth).
   Номер телефону (+380) запитується обов’язково під час оформлення замовлення
   у блоці адреси доставки, щоб не витрачати SMS/верифікацію на користувачів без замовлень. */
(function () {
  'use strict';
  var st = { busy: false };
  var fbLoading = null;
  var redirectChecked = false;
  var pendingDone = null;
  var H = window.Hello = { onDone: null };

  var ICO_GOOGLE = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-3l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z"/><path fill="#FBBC05" d="M5.3 14.2a7.2 7.2 0 0 1 0-4.4V6.7H1.3a12 12 0 0 0 0 10.6l4-3.1Z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.3 6.7l4 3.1c.9-2.9 3.6-5 6.7-5Z"/></svg>';

  function $(q) { return document.querySelector(q); }
  function cfg() { return window.CHILLGO_FIREBASE_WEB_CONFIG || {}; }
  function hasFirebaseApp() { var c = cfg(); return !!(c.apiKey && c.authDomain); }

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
        s.src = src;
        s.onload = ok;
        s.onerror = no;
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

  function card() {
    return '<h2>Вхід через Google</h2>' +
      '<p>Увійдіть в один дотик — без SMS і зайвих кодів. Номер телефону вкажете під час оформлення замовлення.</p>' +
      '<div class="hello-social">' +
        '<button type="button" class="hello-btn-google" data-hi="google"' + (st.busy ? ' disabled' : '') + '>' +
          ICO_GOOGLE +
          (st.busy ? 'Відкриваємо Google…' : 'Увійти через Google') +
        '</button>' +
      '</div>' +
      '<div class="err" role="alert"></div>' +
      '<p class="hello-hint">Google-акаунт зберігає ваші Чіл-бали, акції, обрані заклади та історію замовлень.</p>';
  }

  function paint() {
    var c = $('.hello-card');
    if (c) c.innerHTML = card();
  }

  function error(t) {
    var e = $('.hello-card .err');
    if (e) e.textContent = t;
  }

  function authErrorText(err) {
    var code = (err && err.code) || '';
    if (code === 'auth/popup-closed-by-user') return 'Вікно входу Google було закрито. Спробуйте ще раз.';
    if (code === 'auth/cancelled-popup-request') return 'Запит входу скасовано. Натисніть кнопку ще раз.';
    if (code === 'auth/unauthorized-domain') return 'Цей домен ще не авторизовано у Firebase Auth.';
    if (code === 'auth/network-request-failed') return 'Немає з’єднання з інтернетом. Перевірте мережу.';
    return 'Не вдалося увійти через Google (' + (code || 'перевірте інтернет') + ').';
  }

  function finish(session, cloudRes) {
    st.busy = false;
    paint();
    if (typeof H.onDone === 'function') {
      pendingDone = null;
      H.onDone(session, cloudRes);
    } else {
      pendingDone = { session: session, cloudRes: cloudRes };
    }
  }

  async function handleGoogleUser(user) {
    if (!user || !user.uid) {
      st.busy = false;
      paint();
      return;
    }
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
    var session = {
      uid: uid,
      userKey: (cloudRes && cloudRes.userKey) || ('g_' + uid),
      name: (u && u.name) || name,
      email: (u && u.email) || email,
      phone: (u && u.phone) || '',
      photoURL: (u && u.photoURL) || (/^https:\/\//.test(photoURL) ? photoURL : ''),
      authProvider: 'google'
    };
    finish(session, cloudRes);
  }

  async function loginGoogle() {
    if (st.busy) return;
    st.busy = true;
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

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-hi="google"]');
    if (!b) return;
    loginGoogle();
  });
})();
