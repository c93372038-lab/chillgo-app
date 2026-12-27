(function () {
  'use strict';
  var app = document.getElementById('app');

  // Top progress bar; counts overlapping tasks
  var bar = document.createElement('div'), tasks = 0;
  bar.id = 'ld-bar';
  document.body.appendChild(bar);
  function start() { if (tasks++) return; bar.className = ''; void bar.offsetWidth; bar.className = 'run'; }
  function done() { if (tasks && !--tasks) bar.className = 'done'; }

  // Screen and tab changes (client.js calls window.fx after each draw)
  var fx = window.fx, key;
  window.fx = function (k, n) {
    if (fx) fx(k, n);
    if (k !== key) { if (key !== undefined) { start(); setTimeout(done, 250); } key = k; }
  };

  // Address search and reverse geocoding
  var nativeFetch = window.fetch;
  window.fetch = function (input) {
    var p = nativeFetch.apply(this, arguments);
    if (String((input && input.url) || input).indexOf('nominatim') > -1) { start(); p.then(done, done); }
    return p;
  };

  // Image skeletons; each URL is shown only until its first load
  var seen = {};
  function watch() {
    app.querySelectorAll('img').forEach(function (img) {
      var src = img.getAttribute('src');
      if (img.ldSeen || seen[src]) return;
      img.ldSeen = true;
      if (img.complete) return;
      var card = img.closest('.vfeed>*, .dish, .hdish');
      var target = card || img, cls = card ? 'sk-card' : 'sk';
      target.classList.add(cls);
      function end() {
        seen[src] = true;
        var pending = card && Array.prototype.some.call(card.querySelectorAll('img'), function (i) { return !i.complete; });
        if (!pending) target.classList.remove(cls);
      }
      img.addEventListener('load', end);
      img.addEventListener('error', end);
    });
  }
  new MutationObserver(watch).observe(app, { childList: true, subtree: true });
  watch();

  // "Get code" button: the code is generated locally, so show a short busy state
  var replay = false;
  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (replay || !form.closest('.hello-card') || !form.requestSubmit) return;
    var name = form.querySelector('#hi-name'), phone = form.querySelector('#hi-phone'), btn = form.querySelector('button.main');
    if (!btn || !name || !name.value.trim() || !phone || phone.value.replace(/\D/g, '').length < 9) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (btn.disabled) return;
    var label = btn.textContent;
    btn.disabled = true; btn.classList.add('ld-btn'); btn.textContent = 'Отримуємо код...'; start();
    setTimeout(function () {
      btn.disabled = false; btn.classList.remove('ld-btn'); btn.textContent = label; done();
      replay = true; form.requestSubmit(); replay = false;
    }, 180);
  }, true);

  window.Loader = {
    start: start,
    done: done,
    // Blocking busy state around an action; ignores repeat calls
    busy: function (text, action) {
      if (document.getElementById('ld-busy')) return;
      var el = document.createElement('div');
      el.id = 'ld-busy'; el.setAttribute('role', 'status');
      el.innerHTML = '<div><span class="ld-spin"></span></div>';
      el.firstChild.appendChild(document.createTextNode(text));
      document.body.appendChild(el); start();
      setTimeout(function () { try { action(); } finally { el.remove(); done(); } }, 220);
    }
  };
})();
