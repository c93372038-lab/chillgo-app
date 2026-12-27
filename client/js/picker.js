(function () {
  'use strict';
  var E = window.Eco, NM = 'https://nominatim.openstreetmap.org/', KEY = 'sh_geo_v1';
  var cache;
  try { cache = new Map(JSON.parse(localStorage.getItem(KEY)) || []); } catch (e) { cache = new Map(); }
  function remember(k, v) {
    cache.set(k, v);
    if (cache.size > 200) cache.delete(cache.keys().next().value);
    try { localStorage.setItem(KEY, JSON.stringify([...cache])); } catch (e) {}
  }
  var nextNm = 0;

  /* кеш + скасування + не більше 1 запиту/с до Nominatim */
  async function get(k, url, signal) {
    if (cache.has(k)) return cache.get(k);
    if (url.indexOf(NM) === 0) {
      var at = Math.max(Date.now(), nextNm);
      nextNm = at + 1000;
      await new Promise(function (r) { setTimeout(r, at - Date.now()); });
    }
    if (signal.aborted) throw new DOMException('', 'AbortError');
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 6000), stop = function () { c.abort(); };
    signal.addEventListener('abort', stop);
    try {
      var r = await fetch(url, { signal: c.signal });
      if (!r.ok) throw new Error(r.status);
      var j = await r.json();
      remember(k, j);
      return j;
    } finally {
      clearTimeout(t);
      signal.removeEventListener('abort', stop);
    }
  }

  function norm(t) {
    return String(t).toLowerCase()
      .replace(/(^|\s)(вулиця|вул\.?|проспект|просп\.?|майдан|провулок|пров\.?)(?=\s|$|,)/g, ' ')
      .replace(/(^|\s)вул\./g, ' ')
      .replace(/[’'ʼ,]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function short(n) {
    if (/^(вул\.|просп\.|пров\.|майдан)/.test(n)) return n;
    if (/проспект/i.test(n)) return 'просп. ' + n.replace(/\s*проспект\s*/i, '');
    if (/провулок/i.test(n)) return 'пров. ' + n.replace(/\s*провулок\s*/i, '');
    if (/майдан/i.test(n)) return n;
    return 'вул. ' + n.replace(/\s*вулиця\s*/i, '');
  }
  function parse(v) {
    var m = v.match(/[\s,]+(?:буд\.?\s*|б\.\s*)?(\d{1,4}(?:\s?[а-яіїєґa-z])?(?:\s?[\/-]\s?\d{1,4}[а-яіїєґ]?)?)\s*(?:,\s*Рівне)?\s*$/i);
    return m ? { street: v.slice(0, m.index), house: m[1].replace(/\s/g, '') } : { street: v, house: '' };
  }
  function label(st, house, town) { return short(st) + (house ? ', ' + house : '') + ', ' + (town || 'Рівне'); }
  function geoStreets() {
    var o = {};
    (window.__RIVNE_GEO__?.streetLabels || []).forEach(function (x) {
      (o[x[0]] = o[x[0]] || []).push([x[2], x[3], x[4], x[5]]);
    });
    return o;
  }
  var POPULAR = ['Соборна', 'Київська', 'Степана Бандери', 'Вʼячеслава Чорновола', 'Князя Романа', 'Романа Шухевича', 'Грушевського', 'Гагаріна', 'Макарова', 'Відінська'];
  function localStreets() {
    var S = geoStreets(), out = [], seen = {};
    function add(n) {
      var k = norm(n);
      if (seen[k]) return;
      var g = Object.keys(S).find(function (x) { return norm(x) === k; }), a = g && S[g][0];
      seen[k] = 1;
      out.push({ street: n, lat: a ? (a[0] + a[2]) / 2 : null, lng: a ? (a[1] + a[3]) / 2 : null });
    }
    POPULAR.forEach(add);
    Object.keys(S).forEach(add);
    return out;
  }
  function nearest(p) {
    var S = geoStreets(), best, d = 1e9, k = 0.635;
    Object.keys(S).forEach(function (n) {
      S[n].forEach(function (g) {
        var ax = g[1] * k, ay = g[0], vx = g[3] * k - ax, vy = g[2] - ay;
        var px = p.lng * k - ax, py = p.lat - ay;
        var t = Math.max(0, Math.min(1, (px * vx + py * vy) / (vx * vx + vy * vy || 1)));
        var q = Math.hypot(px - t * vx, py - t * vy);
        if (q < d) { d = q; best = n; }
      });
    });
    return d < 0.004 ? best : '';
  }
  function fromNm(r) {
    return (r || []).map(function (x) {
      var a = x.address || {};
      return { street: a.road, house: a.house_number || '', town: a.city || a.town || a.village, lat: +x.lat, lng: +x.lon };
    }).filter(function (x) { return x.street; });
  }
  function fromPhoton(r) {
    return (r?.features || []).map(function (f) {
      var p = f.properties, c = f.geometry.coordinates;
      return p.countrycode === 'UA' && { street: p.street || (p.osm_key === 'highway' ? p.name : ''), house: p.housenumber || '', town: p.city, lat: c[1], lng: c[0] };
    }).filter(function (x) { return x && x.street; });
  }

  var SVG_BACK = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>';
  var SVG_SEARCH = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>';
  var SVG_GPS = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/></svg>';

  window.pickAddress = function (cur, done) {
    var old = document.getElementById('picker');
    if (old) old.remove();
    var el = document.createElement('div');
    el.id = 'picker';
    el.innerHTML =
      '<div class="pk-top">' +
        '<button type="button" class="pk-x" aria-label="Назад">' + SVG_BACK + '</button>' +
        '<div class="pk-row">' +
          '<span class="pk-ico">' + SVG_SEARCH + '</span>' +
          '<input placeholder="Вулиця та номер будинку у Рівному" autocomplete="off">' +
          '<button type="button" class="pk-clear" aria-label="Очистити">×</button>' +
        '</div>' +
      '</div>' +
      '<div class="pk-list"></div>' +
      '<div class="pk-map">' +
        '<div class="pk-slot"></div>' +
        '<div class="pk-pin" aria-hidden="true"><span></span><b></b></div>' +
        '<button type="button" class="pk-gps" aria-label="Моя геопозиція" title="Моя геопозиція">' + SVG_GPS + '</button>' +
      '</div>' +
      '<div class="pk-sheet">' +
        '<div class="pk-handle" aria-hidden="true"></div>' +
        '<div class="pk-addr-preview"><b>Оберіть точку доставки</b><span class="pk-zone-pill">Рівне</span></div>' +
        '<p class="pk-msg" aria-live="polite"></p>' +
        '<button type="button" class="pk-ok" disabled>Підтвердити адресу</button>' +
      '</div>';

    document.querySelector('.phone').appendChild(el);
    var $ = function (q) { return el.querySelector(q); };
    var inp = $('input'), ok = $('.pk-ok'), msg = $('.pk-msg'), list = $('.pk-list'), mp = $('.pk-slot');
    var previewTitle = $('.pk-addr-preview b'), zonePill = $('.pk-zone-pill');
    var m = E.MapCache.attach('pick', mp);
    el._map = m;

    var picked = '', pin = null, busy = false, items = [], typing, raf, seen, pending = false, movedAt = 0;
    var sc = new AbortController(), rc = new AbortController();
    m.set({ polygon: E.Store.get().zone.poly, badge: null, routes: [], markers: [], onClick: null });

    function inZone(p) { return E.Dispatch.inZone(E.Store.get(), p); }
    function pos() { return m.lat.toFixed(5) + m.lng.toFixed(5); }

    function check(note) {
      var zone = inZone({ lat: m.lat, lng: m.lng });
      el.classList.toggle('out', !zone && !busy);
      el.classList.toggle('moving', pending || busy);
      ok.disabled = busy || !zone || !picked || inp.value !== picked;
      ok.classList.toggle('busy', busy);
      ok.textContent = busy ? 'Визначаємо адресу…' : 'Підтвердити адресу';
      previewTitle.textContent = busy ? 'Визначаємо вулицю…' : (picked || 'Пересуньте карту на ваш будинок');
      zonePill.textContent = busy ? 'Пошук' : (zone ? 'В зоні доставки ✓' : 'Поза зоною');
      zonePill.className = 'pk-zone-pill ' + (busy ? '' : (zone ? 'ok' : 'bad'));
      msg.textContent = note || (busy ? '' : !zone ? 'Ця адреса поза межами зони доставки ChillGo (Рівне)' : picked ? 'Перевірте номер будинку — мітка має стояти біля входу' : 'Оберіть вулицю зі списку або вкажіть точку на карті');
      msg.classList.toggle('bad', !busy && !zone);
    }

    function ready(text, note) { busy = false; picked = text; inp.value = text; check(note); }
    function lock() { rc.abort(); rc = new AbortController(); busy = true; check(); }
    function move(lat, lng) { m.lat = lat; m.lng = lng; m.zoom = 16; m.redraw(); seen = pos(); pending = false; }

    async function reverse() {
      var lat = m.lat, lng = m.lng, signal = rc.signal, la = lat.toFixed(4), lo = lng.toFixed(4);
      try {
        var r = await get('r:' + la + ',' + lo, NM + 'reverse?format=jsonv2&addressdetails=1&accept-language=uk&zoom=18&lat=' + la + '&lon=' + lo, signal);
        if (signal.aborted) return;
        var a = r.address || {};
        if (!a.road) throw 0;
        var house = a.house_number || '';
        if (!house && pin && pin.house && norm(pin.street) === norm(a.road) && (pin.lat == null || Math.hypot(pin.lat - lat, (pin.lng - lng) * 0.635) < 0.002)) {
          house = pin.house;
        }
        ready(label(a.road, house, a.city || a.town || a.village), house ? '' : 'Номер будинку не визначено. Допишіть його в полі адреси');
      } catch (e) {
        if (signal.aborted) return;
        var n = pin && pin.lat == null ? pin.street : nearest({ lat: lat, lng: lng });
        if (n) ready(label(n, pin && norm(pin.street) === norm(n) ? pin.house : ''), 'Не вдалося отримати точну адресу. Перевірте її перед підтвердженням');
        else { busy = false; picked = ''; inp.value = ''; check('Не вдалося визначити адресу. Введіть її в полі пошуку'); }
      }
    }

    function watch() {
      if (!el.isConnected) return;
      var p = pos();
      if (!el.classList.contains('search')) {
        if (p !== seen) {
          seen = p; movedAt = Date.now();
          if (!pending) { pending = true; lock(); }
        } else if (pending && Date.now() - movedAt > 260) {
          pending = false;
          reverse();
        }
      }
      raf = requestAnimationFrame(watch);
    }

    function show() {
      var row = '<button type="button" class="pk-item pk-item-gps" data-i="gps"><i>➤</i><span><b>Моя поточна локація</b><small>Визначити автоматично за GPS</small></span></button>';
      if (!inp.value.trim()) {
        var saved = [];
        try { saved = JSON.parse(localStorage.getItem('sh_addrs')) || []; } catch (e) {}
        items = saved.map(function (a) { return { text: a.street, sub: 'Збережена адреса', lat: a.lat, lng: a.lng }; });
      }
      list.innerHTML = row + items.map(function (x, i) {
        var far = x.lat != null && !inZone(x);
        return '<button type="button" class="pk-item' + (far ? ' far' : '') + '" data-i="' + i + '"><i>' + (far ? '!' : '📍') + '</i><span><b>' + E.esc(x.text) + '</b><small>' + E.esc(x.sub) + (far ? ' · Поза зоною доставки' : '') + '</small></span></button>';
      }).join('');
    }

    function build(q, remote) {
      var n = norm(q.street);
      var all = localStreets()
        .filter(function (x) { return n.length > 1 && norm(x.street).indexOf(n) >= 0; })
        .sort(function (a, b) { return (norm(b.street).indexOf(n) === 0) - (norm(a.street).indexOf(n) === 0); });
      var out = [], seenT = {};
      function push(st, house, x, town) {
        var text = label(st, house, town);
        if (seenT[text]) return;
        var exact = remote.find(function (r) { return norm(r.street) === norm(st) && house && r.house.toLowerCase() === house.toLowerCase() && (!town || r.town === town); });
        var near = exact || (x && x.lat != null ? x : remote.find(function (r) { return norm(r.street) === norm(st); }));
        seenT[text] = 1;
        out.push({ text: text, street: st, house: house, sub: exact ? 'Точна адреса' : house ? 'Уточніть мітку на карті' : 'Рівне', lat: near ? near.lat : null, lng: near ? near.lng : null });
      }
      all.slice(0, 5).forEach(function (x) { push(x.street, q.house, x); });
      remote.forEach(function (r) { if (out.length < 7) push(r.street, q.house || r.house, r, r.town); });
      return out;
    }

    function suggest() {
      var v = inp.value.trim(), q = parse(v), remote = [];
      clearTimeout(typing); sc.abort(); sc = new AbortController();
      var signal = sc.signal;
      rc.abort(); rc = new AbortController();
      busy = false; pending = false;
      el.classList.add('search');
      items = build(q, remote); show(); check();
      if (norm(q.street).length < 3) return;
      var k = v.toLowerCase(), full = encodeURIComponent('Рівне, ' + v);
      function add(listRes) { if (signal.aborted) return; remote = remote.concat(listRes); items = build(q, remote); show(); }
      function run() {
        get('p:' + k, 'https://photon.komoot.io/api/?limit=6&lat=50.62&lon=26.25&bbox=26.15,50.56,26.36,50.68&q=' + full, signal).then(function (r) { add(fromPhoton(r)); }).catch(function () {});
        if (q.house) get('n:' + k, NM + 'search?format=jsonv2&addressdetails=1&countrycodes=ua&accept-language=uk&limit=5&viewbox=26.15,50.68,26.36,50.56&bounded=1&q=' + full, signal).then(function (r) { add(fromNm(r)); }).catch(function () {});
      }
      if (cache.has('p:' + k) && (!q.house || cache.has('n:' + k))) run();
      else typing = setTimeout(run, 250);
    }

    async function choose(x) {
      clearTimeout(typing); sc.abort(); sc = new AbortController();
      el.classList.remove('search'); inp.blur();
      pin = { street: x.street || x.text, house: x.house || '', lat: x.lat, lng: x.lng };
      if (x.lat != null) {
        move(x.lat, x.lng);
        return ready(x.text, x.sub === 'Уточніть мітку на карті' ? 'Пересуньте мітку на ваш будинок' : '');
      }
      inp.value = x.text; lock();
      var signal = rc.signal, hit;
      try {
        hit = fromNm(await get('n:' + x.text.toLowerCase(), NM + 'search?format=jsonv2&addressdetails=1&countrycodes=ua&accept-language=uk&limit=1&viewbox=26.15,50.68,26.36,50.56&bounded=1&q=' + encodeURIComponent('Рівне, ' + x.street + ' ' + x.house), signal))[0];
      } catch (e) {}
      if (signal.aborted) return;
      if (hit) {
        pin.lat = hit.lat; pin.lng = hit.lng;
        move(hit.lat, hit.lng);
        ready(x.text, 'Перевірте, що мітка стоїть біля входу');
      } else {
        busy = false; picked = '';
        check('Не знайшли цю вулицю. Поставте мітку на будинку');
      }
    }

    function gps() {
      el.classList.remove('search');
      if (!navigator.geolocation) return check('Геолокація недоступна. Вкажіть адресу вручну');
      lock();
      var signal = rc.signal;
      navigator.geolocation.getCurrentPosition(function (p) {
        if (!el.isConnected || signal.aborted) return;
        pin = null;
        move(p.coords.latitude, p.coords.longitude);
        reverse();
      }, function () {
        if (!el.isConnected || signal.aborted) return;
        busy = false;
        check('Не вдалося отримати локацію. Вкажіть адресу вручну');
      }, { enableHighAccuracy: true, timeout: 10000 });
    }

    inp.oninput = suggest;
    inp.onfocus = function () { el.classList.add('search'); if (inp.value === picked) items = []; show(); };
    $('.pk-clear').onclick = function () { inp.value = ''; suggest(); inp.focus(); };
    list.onclick = function (e) {
      var b = e.target.closest('[data-i]');
      if (!b) return;
      if (b.dataset.i === 'gps') return gps();
      choose(items[+b.dataset.i]);
    };
    $('.pk-gps').onclick = gps;
    mp.addEventListener('pointerdown', function () {
      if (el.classList.contains('search')) {
        el.classList.remove('search'); clearTimeout(typing); sc.abort(); seen = pos();
      }
    }, true);

    var pts = {}, d0 = 0;
    function dist() { var a = Object.values(pts); return Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); }
    ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'].forEach(function (t) {
      mp.addEventListener(t, function (e) {
        if (t === 'pointerup' || t === 'pointercancel') { delete pts[e.pointerId]; d0 = 0; return; }
        if (t === 'pointerdown' || pts[e.pointerId]) pts[e.pointerId] = [e.clientX, e.clientY];
        if (Object.keys(pts).length === 2) {
          var d = dist();
          if (d0 && t === 'pointermove') m.zoomBy(Math.log2(d / d0));
          d0 = d; e.stopPropagation();
        }
      }, true);
    });

    function close() { cancelAnimationFrame(raf); sc.abort(); rc.abort(); clearTimeout(typing); el.remove(); }
    $('.pk-x').onclick = function () {
      if (el.classList.contains('search')) { el.classList.remove('search'); inp.blur(); return; }
      close();
    };
    ok.onclick = function () { if (ok.disabled) return; var a = { street: picked, lat: m.lat, lng: m.lng }; close(); done(a); };

    requestAnimationFrame(function () {
      m.resize();
      if (cur.none) { move(E.CENTER.lat, E.CENTER.lng); check(); gps(); }
      else { move(cur.lat, cur.lng); pin = Object.assign(parse(cur.street.replace(/,\s*Рівне\s*$/, '')), { lat: cur.lat, lng: cur.lng }); ready(cur.street); }
      watch();
    });
  };
})();

document.addEventListener('pointerdown', function (e) {
  var k = e.target.closest('.co-slide:not(.off) button');
  if (!k) return;
  var bar = k.parentNode, max = bar.clientWidth - k.offsetWidth - 10, x0 = e.clientX, x = 0;
  k.setPointerCapture(e.pointerId);
  k.onpointermove = function (v) { x = Math.max(0, Math.min(max, v.clientX - x0)); k.style.translate = x + 'px'; };
  k.onpointerup = k.onpointercancel = function () {
    k.onpointermove = k.onpointerup = null;
    if (x > max * 0.8) { k.setAttribute('data-act', 'placeOrder'); k.click(); }
    k.removeAttribute('data-act'); k.style.translate = '';
  };
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Enter' && e.target.closest('.co-slide:not(.off) button')) {
    e.preventDefault();
    e.target.setAttribute('data-act', 'placeOrder');
    e.target.click();
    e.target.removeAttribute('data-act');
  }
});