/* ChillGo Runner: міні-гра та бонуси за неї.
   Фізику, паралакс і звуки перенесено з ChillGo/src/components/games/ChillRunnerGame.tsx. */
(function () {
  'use strict';

  /* ---------- Чіл-бали (старт 0 балів, 1 бал = 1 ₴, ліміт 2 бали/день, кешбек 2% із замовлень + Магазин акцій) ---------- */
  var BASE = 0, PER_PT = 15, CAP = 2, MAX_BALANCE = 10000, CASHBACK_RATE = 0.02, memory = {};
  var SHOP = [
    { id: 'disc5',   type: 'pct',     value: 5,  cost: 28,  minOrder: 250, maxDisc: 30,  icon: '🏷️', title: 'Знижка −5%',          sub: 'Від 250 ₴ · до 30 ₴ · 28 балів' },
    { id: 'flat35',  type: 'flat',    value: 35, cost: 35,  minOrder: 300, maxDisc: 35,  icon: '💸', title: 'Знижка −35 ₴',        sub: 'На замовлення від 300 ₴' },
    { id: 'freedel', type: 'freedel', value: 0,  cost: 45,  minOrder: 250, maxDisc: 45,  icon: '🛵', title: 'Безкоштовна доставка', sub: 'Стандартна (до 45 ₴) · від 250 ₴' },
    { id: 'disc10',  type: 'pct',     value: 10, cost: 55,  minOrder: 350, maxDisc: 60,  icon: '🔥', title: 'Знижка −10%',         sub: 'Від 350 ₴ · макс. економія 60 ₴' },
    { id: 'disc15',  type: 'pct',     value: 15, cost: 85,  minOrder: 450, maxDisc: 100, icon: '⭐', title: 'Знижка −15%',         sub: 'Від 450 ₴ · макс. економія 100 ₴' },
    { id: 'disc20',  type: 'pct',     value: 20, cost: 120, minOrder: 550, maxDisc: 140, icon: '👑', title: 'Знижка −20% (макс.)', sub: 'Від 550 ₴ · макс. економія 140 ₴' }
  ];
  try {
    Object.keys(localStorage).forEach(function (k) {
      if (k.indexOf('chillgo_bonus_v1:') === 0 || k.indexOf('chillgo_bonus_v2:') === 0) localStorage.removeItem(k);
    });
  } catch (e) {}
  function today() {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    } catch (e) {
      return new Date(Date.now() + 2 * 3600000).toISOString().slice(0, 10);
    }
  }
  function num(v) { v = Math.floor(Number(v)); return v > 0 ? v : 0; }
  function cleanOrderIds(arr) {
    if (!Array.isArray(arr)) return [];
    var seen = {}, out = [];
    for (var i = 0; i < arr.length; i++) {
      var id = typeof arr[i] === 'string' || typeof arr[i] === 'number' ? String(arr[i]).trim() : '';
      if (!id || seen[id]) continue;
      seen[id] = 1;
      out.push(id);
      if (out.length >= 100) break;
    }
    return out;
  }
  function mergeOrderIds(a, b) {
    return cleanOrderIds((Array.isArray(a) ? a : []).concat(Array.isArray(b) ? b : []));
  }
  function cleanRewards(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.filter(function (r) { return r && typeof r.id === 'string' && typeof r.offerId === 'string' && SHOP.some(function (x) { return x.id === r.offerId; }); })
      .slice(0, 20)
      .map(function (r) {
        var tpl = SHOP.find(function (x) { return x.id === r.offerId; });
        return { id: r.id, offerId: tpl.id, type: tpl.type, value: tpl.value, minOrder: tpl.minOrder, maxDisc: tpl.maxDisc, title: tpl.title, icon: tpl.icon, boughtAt: num(r.boughtAt) || Date.now() };
      });
  }
  function load(user) {
    var key = 'chillgo_pts_v3:' + (user || 'guest'), s = memory[key];
    try { s = JSON.parse(localStorage.getItem(key)) || s; } catch (e) { /* сховище недоступне */ }
    s = s || {};
    var dayNow = today(), same = s.day === dayNow;
    return {
      key: key,
      earned: Math.min(MAX_BALANCE, num(s.earned)),
      best: num(s.best),
      day: dayNow,
      points: same ? num(s.points) : 0,
      today: same ? Math.min(CAP, num(s.today)) : 0,
      rewards: cleanRewards(s.rewards),
      creditedOrders: cleanOrderIds(s.creditedOrders)
    };
  }
  function persist(user, s, pushCloud) {
    memory[s.key] = s;
    try { localStorage.setItem(s.key, JSON.stringify(s)); } catch (e) {}
    if (pushCloud && user && window.Cloud && window.Cloud.userSave) {
      window.Cloud.userSave(user, {
        bonusBalance: s.earned,
        bonusDay: s.day,
        bonusToday: s.today,
        ptsDay: s.day,
        ptsToday: s.today,
        bonusPoints: s.points,
        bonusBest: s.best,
        bonusUnit: 'pts',
        rewards: s.rewards,
        creditedOrders: s.creditedOrders
      }).catch(function () {});
    }
  }
  function calcReward(reward, sum, stdFee) {
    if (!reward || sum <= 0) return { ok: false, disc: 0, freeDel: false, need: 0 };
    var min = num(reward.minOrder);
    if (sum < min) return { ok: false, disc: 0, freeDel: false, need: min - sum };
    if (reward.type === 'freedel') {
      var capDel = Math.min(num(stdFee), num(reward.maxDisc) || 45);
      return { ok: true, disc: 0, freeDel: true, saved: capDel, need: 0 };
    }
    if (reward.type === 'flat') {
      var f = Math.min(sum, num(reward.value));
      return { ok: true, disc: f, freeDel: false, saved: f, need: 0 };
    }
    var pct = Math.min(20, num(reward.value));
    var d = Math.round(sum * pct / 100);
    if (reward.maxDisc) d = Math.min(d, num(reward.maxDisc));
    return { ok: true, disc: Math.min(sum, d), freeDel: false, saved: Math.min(sum, d), need: 0 };
  }
  var Bonus = window.Bonus = {
    CAP: CAP, PER_PT: PER_PT, PER_UAH: PER_PT, CASHBACK_RATE: CASHBACK_RATE, SHOP: SHOP, today: today, calcReward: calcReward,
    get: function (user) {
      var s = load(user);
      return { balance: BASE + s.earned, today: s.today, best: s.best, points: s.points, day: s.day, rewards: s.rewards, creditedOrders: s.creditedOrders };
    },
    syncFromCloud: function (user, u) {
      if (!user || !u) return;
      var s = load(user), dayNow = today();
      var samePts = (u.ptsDay || u.bonusDay) === dayNow;
      var cloudPts = u.ptsToday !== undefined ? num(u.ptsToday) : 0;
      var next = {
        key: s.key,
        earned: Math.min(MAX_BALANCE, u.bonusUnit === 'pts' && u.bonusBalance !== undefined ? num(u.bonusBalance) : Math.max(num(u.bonusBalance), s.earned)),
        best: Math.max(num(u.bonusBest), s.best),
        day: dayNow,
        points: samePts ? Math.max(num(u.bonusPoints), s.points) : s.points,
        today: samePts ? Math.min(CAP, Math.max(cloudPts, s.today)) : s.today,
        rewards: Array.isArray(u.rewards) ? cleanRewards(u.rewards) : s.rewards,
        creditedOrders: mergeOrderIds(s.creditedOrders, u.creditedOrders)
      };
      persist(user, next, false);
    },
    add: function (user, n) {
      var s = load(user);
      s.earned = Math.min(MAX_BALANCE, s.earned + num(n));
      persist(user, s, true);
    },
    creditOrder: function (user, orderId, orderTotal) {
      var oid = orderId !== undefined && orderId !== null ? String(orderId).trim() : '';
      var total = Number(orderTotal) || 0;
      if (!user || !oid || total <= 0) return 0;
      var s = load(user);
      if (s.creditedOrders.indexOf(oid) !== -1) return 0;
      var pts = Math.max(1, Math.min(200, Math.round(total * CASHBACK_RATE)));
      s.earned = Math.min(MAX_BALANCE, s.earned + pts);
      s.creditedOrders = cleanOrderIds([oid].concat(s.creditedOrders));
      persist(user, s, true);
      return pts;
    },
    buyReward: function (user, offerId) {
      var tpl = SHOP.find(function (x) { return x.id === offerId; });
      if (!tpl) return { ok: false, error: 'Акцію не знайдено' };
      var s = load(user);
      if (s.earned < tpl.cost) return { ok: false, error: 'Потрібно ще ' + (tpl.cost - s.earned) + ' балів' };
      if (s.rewards.length >= 10) return { ok: false, error: 'Максимум 10 невикористаних акцій одночасно' };
      s.earned -= tpl.cost;
      var item = {
        id: 'rw_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
        offerId: tpl.id,
        type: tpl.type,
        value: tpl.value,
        minOrder: tpl.minOrder,
        maxDisc: tpl.maxDisc,
        title: tpl.title,
        icon: tpl.icon,
        boughtAt: Date.now()
      };
      s.rewards.unshift(item);
      persist(user, s, true);
      return { ok: true, reward: item, balance: s.earned, rewards: s.rewards };
    },
    consumeReward: function (user, rewardId) {
      if (!rewardId) return false;
      var s = load(user);
      var before = s.rewards.length;
      s.rewards = s.rewards.filter(function (r) { return r.id !== rewardId; });
      if (s.rewards.length === before) return false;
      persist(user, s, true);
      return true;
    },
    // Ігрові очки сумуються за день (Europe/Kyiv), до 2 Чіл-балів/день; скидання о 00:00 за Києвом
    addRun: function (user, points) {
      var s = load(user), isBest = points > s.best;
      s.points += num(points);
      var add = Math.max(0, Math.min(CAP, Math.floor(s.points / PER_PT)) - s.today);
      s.today += add;
      s.earned = Math.min(MAX_BALANCE, s.earned + add);
      s.best = Math.max(s.best, num(points));
      persist(user, s, true);
      return { added: add, balance: BASE + s.earned, today: s.today, isBest: isBest, best: s.best };
    }
  };

  /* ---------- Звук ---------- */
  var actx = null, muted = false;
  try { muted = localStorage.getItem('chillgo_runner_mute') === '1'; } catch (e) {}
  function tone(f, to, at, dur, gain, type) {
    if (muted) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      var t = actx.currentTime + at, o = actx.createOscillator(), g = actx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* без звуку */ }
  }
  var sfx = {
    jump: function (dbl) { var b = dbl ? 340 : 260; tone(b, b * 2.1, 0, 0.12, 0.06, 'triangle'); },
    pick: function () { tone(783.99, 0, 0, 0.1, 0.055, 'sine'); tone(1046.5, 0, 0.055, 0.18, 0.06, 'sine'); },
    over: function () { tone(392, 0, 0, 0.16, 0.065, 'triangle'); tone(293.66, 0, 0.12, 0.28, 0.07, 'triangle'); }
  };

  /* ---------- Константи світу ---------- */
  var GRAVITY = 1800, JUMP = -640, DOUBLE = -560, BASE_SPEED = 245, MAX_SPEED = 470, STEP = 1 / 120;
  var PX = 84;
  var POINTS = { fries: 2, burger: 3, shawarma: 5 };

  function canvas(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
  function rrect(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function oval(c, x, y, rx, ry, color) { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill(); }
  function line(c, pts, width, color) {
    c.strokeStyle = color; c.lineWidth = width; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.stroke();
  }

  /* ---------- Спрайти їжі (готуються один раз) ---------- */
  var sprites = {};
  Object.keys(POINTS).forEach(function (k) {
    var img = new Image();
    img.onload = function () {
      var c = canvas(132, 132), x = c.getContext('2d');
      x.shadowColor = 'rgba(255,221,130,.9)'; x.shadowBlur = 18;
      x.drawImage(img, 18, 18, 96, 96);
      sprites[k] = c;
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(window.FoodArt[k]);
  });

  /* ---------- Паралакс: кожен шар малюється один раз у плитку ---------- */
  var SPAN = 960;
  function skyline(scale, H, color, windows, landmarks) {
    var c = canvas(SPAN * scale, H * scale), x = c.getContext('2d'), cur = 0, i = 0;
    x.scale(scale, scale);
    while (cur < SPAN - 30) {
      var w = Math.min(SPAN - cur - 6, 38 + (i * 29) % 46), h = Math.round(H * (0.34 + ((i * 47) % 60) / 150)), top = H - h;
      x.fillStyle = color; x.fillRect(cur, top, w, h);
      if (landmarks && i % 7 === 3) { // церква з банею
        oval(x, cur + w / 2, top, w * 0.3, w * 0.34, color);
        line(x, [cur + w / 2, top - w * 0.3, cur + w / 2, top - w * 0.34 - 14], 2, color);
        line(x, [cur + w / 2 - 5, top - w * 0.34 - 9, cur + w / 2 + 5, top - w * 0.34 - 9], 2, color);
      }
      x.fillStyle = color;
      x.beginPath(); x.moveTo(cur - 2, top); x.lineTo(cur + w / 2, top - (i % 3 ? 4 : 14)); x.lineTo(cur + w + 2, top); x.fill();
      oval(x, cur + w * 0.3, top - 1, w * 0.22, 3, 'rgba(235,248,255,.35)');
      if (windows) for (var wy = top + 10; wy < H - 14; wy += 17) for (var wx = cur + 7; wx < cur + w - 9; wx += 14) {
        x.fillStyle = (wx * 7 + wy * 3 + i) % 5 < 2 ? 'rgba(255,214,120,.85)' : 'rgba(160,200,220,.13)';
        x.fillRect(wx, wy, 6, 8);
      }
      cur += w + 6 + (i * 13) % 16; i++;
    }
    return c;
  }
  function lamps(scale) {
    var c = canvas(SPAN * scale, 190 * scale), x = c.getContext('2d');
    x.scale(scale, scale);
    for (var lx = 120; lx < SPAN; lx += 320) {
      var g = x.createRadialGradient(lx + 26, 34, 2, lx + 26, 34, 58);
      g.addColorStop(0, 'rgba(255,220,140,.55)'); g.addColorStop(1, 'rgba(255,220,140,0)');
      x.fillStyle = g; x.fillRect(lx - 32, 0, 116, 96);
      var cone = x.createLinearGradient(0, 34, 0, 190);
      cone.addColorStop(0, 'rgba(255,220,140,.16)'); cone.addColorStop(1, 'rgba(255,220,140,0)');
      x.fillStyle = cone; x.beginPath(); x.moveTo(lx + 20, 36); x.lineTo(lx + 32, 36); x.lineTo(lx + 70, 190); x.lineTo(lx - 18, 190); x.fill();
      line(x, [lx, 190, lx, 36, lx + 8, 26, lx + 26, 28], 4, '#0a1519');
      oval(x, lx + 26, 33, 8, 5, '#ffe3a3');
      oval(x, lx + 13, 26, 11, 3, '#e8f6ff');
    }
    return c;
  }

  /* ---------- Кіт-кур'єр ---------- */
  function drawCat(c, S) {
    var air = S.y < S.ground, run = S.dist / 17, bob = air ? 0 : Math.abs(Math.sin(run)) * 3;
    oval(c, PX, S.ground + 4, 24 * Math.max(0.45, 1 - (S.ground - S.y) / 190), 5, 'rgba(0,0,0,.35)');
    c.save();
    c.translate(PX, S.y);
    c.scale(1 + S.squash, 1 - S.squash);
    function leg(phase, color) {
      var s = Math.sin(run + phase), up = Math.max(0, Math.cos(run + phase));
      var fx = air ? (phase ? -13 : 9) : s * 15, fy = air ? (phase ? -7 : -11) : -up * 11;
      var kx = fx * 0.45 + 5, ky = (-22 + fy) / 2 - 1;
      line(c, [0, -22 - bob, kx, ky, fx, fy - 3], 8, color);
      line(c, [fx - 2, fy - 3, fx + 6, fy - 3], 7, '#15181C');
      line(c, [fx - 1, fy - 1, fx + 6, fy - 1], 2, '#10B981');
    }
    // хвіст
    c.strokeStyle = '#F2EDE4'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath();
    c.moveTo(-9, -26 - bob); c.quadraticCurveTo(-34, -22 - bob, -31, -46 - bob + Math.sin(S.time * 7) * 5); c.stroke();
    leg(Math.PI, '#0b5f58');
    c.translate(0, -bob);
    // термосумка
    c.fillStyle = '#10B981'; c.strokeStyle = '#0F172A'; c.lineWidth = 2.5;
    rrect(c, -28, -52, 20, 27, 5); c.fill(); c.stroke();
    line(c, [-23, -39, -19, -35, -13, -43], 2.5, '#fff');
    // худі
    c.fillStyle = '#0D9488'; c.strokeStyle = '#0F172A'; c.lineWidth = 2.5;
    rrect(c, -13, -48, 27, 29, 10); c.fill(); c.stroke();
    // голова: вуха, морда, шолом
    [[-13, -68, -15, -86, 0, -76], [17, -68, 19, -86, 4, -76]].forEach(function (e) {
      c.fillStyle = '#F7F3EC'; c.beginPath(); c.moveTo(e[0], e[1]); c.lineTo(e[2], e[3]); c.lineTo(e[4], e[5]); c.closePath(); c.fill(); c.stroke();
    });
    oval(c, 2, -62, 18, 16, '#F7F3EC'); c.stroke();
    c.fillStyle = '#15181C'; c.beginPath(); c.moveTo(-17, -65); c.bezierCurveTo(-17, -86, 21, -86, 21, -65); c.quadraticCurveTo(2, -71, -17, -65); c.fill();
    line(c, [2, -80, 2, -70], 5, '#10B981');
    line(c, [-12, -68, 16, -68], 4, 'rgba(20,184,166,.85)');
    oval(c, 5, -61, 2, 2.600, '#0F172A'); oval(c, 15, -61, 2, 2.600, '#0F172A');
    oval(c, 11, -55, 2.200, 1.600, '#FB7185');
    line(c, [17, -56, 26, -58], 1.200, '#0F172A'); line(c, [17, -53, 26, -52], 1.200, '#0F172A');
    // шарф, що майорить
    var w = Math.sin(S.time * 14) * 4, lift = air ? Math.max(-9, Math.min(9, -S.vy / 60)) : 0;
    line(c, [-8, -46, -22, -45 + w * 0.5 - lift * 0.4, -36, -46 + w - lift], 7, '#FF6B35');
    line(c, [-10, -46, 14, -46], 8, '#FF7A45');
    c.translate(0, bob);
    leg(0, '#0F766E');
    line(c, [5, -38 - bob, 14 + (air ? 3 : -Math.sin(run) * 8), -30 - bob - (air ? 12 : 0)], 7, '#0D9488');
    oval(c, 14 + (air ? 3 : -Math.sin(run) * 8), -30 - bob - (air ? 12 : 0), 4.500, 4.500, '#F7F3EC');
    c.restore();
  }

  function drawObstacle(c, o, g) {
    if (o.kind === 'drift') {
      c.fillStyle = '#eef9ff'; c.beginPath(); c.moveTo(o.x - 6, g + 2);
      c.quadraticCurveTo(o.x + 4, g - o.h, o.x + o.w * 0.4, g - o.h * 0.75);
      c.quadraticCurveTo(o.x + o.w * 0.65, g - o.h * 1.3, o.x + o.w * 0.82, g - o.h * 0.6);
      c.quadraticCurveTo(o.x + o.w + 4, g - o.h * 0.4, o.x + o.w + 8, g + 2); c.fill();
      line(c, [o.x + 6, g - 4, o.x + o.w - 6, g - 4], 3, '#bfdbeb');
    } else if (o.kind === 'puddle') {
      oval(c, o.x + o.w / 2, g + 5, o.w / 2, 7, '#38bdf8');
      oval(c, o.x + o.w * 0.38, g + 3, o.w * 0.16, 2, 'rgba(255,255,255,.7)');
    } else {
      var cx = o.x + o.w / 2;
      c.fillStyle = '#ff6b35'; c.beginPath(); c.moveTo(cx - 12, g); c.lineTo(cx - 4, g - o.h); c.lineTo(cx + 4, g - o.h); c.lineTo(cx + 12, g); c.fill();
      c.fillStyle = '#f8fafc'; c.beginPath(); c.moveTo(cx - 8.500, g - o.h * 0.34); c.lineTo(cx + 8.500, g - o.h * 0.34); c.lineTo(cx + 6.500, g - o.h * 0.56); c.lineTo(cx - 6.500, g - o.h * 0.56); c.fill();
      c.fillStyle = '#111827'; rrect(c, cx - 15, g - 3, 30, 6, 2); c.fill();
    }
  }

  /* ---------- Вікно гри ---------- */
  var open = null;
  function Game(user, onClose) {
    var from = document.activeElement;
    var el = document.createElement('div');
    el.className = 'run';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'ChillGo Runner');
    el.innerHTML = '<canvas tabindex="0" aria-label="Ігрове поле. Тап або пробіл: стрибок"></canvas>' +
      '<div class="run-hud"><button type="button" data-r="close" aria-label="Закрити гру">×</button><div class="run-score" aria-live="off"><b>0</b><small></small></div>' +
      '<button type="button" data-r="pause" aria-label="Пауза">❚❚</button><button type="button" data-r="mute"></button></div>' +
      '<div class="run-panel" aria-live="polite"></div>';
    document.querySelector('.phone').appendChild(el);
    document.body.classList.add('game-on');

    var cv = el.querySelector('canvas'), ctx = cv.getContext('2d'), panel = el.querySelector('.run-panel');
    var scoreEl = el.querySelector('.run-score b'), subEl = el.querySelector('.run-score small');
    var W = 480, H = 800, zoom = 1, dpr = 1, raf = 0, last = 0, acc = 0, phase = 'intro', S, layers = null, snow = [], i;

    function reset() {
      S = { ground: Math.round(H * 0.74), y: 0, vy: 0, jumps: 0, squash: 0, time: 0, dist: 0, speed: BASE_SPEED, points: 0, shown: -1,
        got: { fries: 0, burger: 0, shawarma: 0 }, obs: [], food: [], bits: [], nextObs: W * 0.9, nextFood: W * 0.55 };
      S.y = S.ground;
    }
    function size() {
      var cw = el.clientWidth || 390, ch = el.clientHeight || 700;
      zoom = cw < 480 ? cw / 480 : Math.min(1.300, ch / 620);
      zoom = Math.min(zoom, ch / 420); // альбомна орієнтація
      W = cw / zoom; H = ch / zoom;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
      var k = dpr * zoom;
      layers = { k: k, far: skyline(k, 210, '#17343b', false, true), near: skyline(k, 150, '#10272d', true, false), lamps: lamps(k), sky: canvas(cv.width, cv.height) };
      var x = layers.sky.getContext('2d'); x.scale(k, k);
      var g = x.createLinearGradient(0, 0, 0, H * 0.74);
      g.addColorStop(0, '#081419'); g.addColorStop(1, '#1d444a');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      for (var n = 0; n < 60; n++) oval(x, (n * 137.500) % W, (n * 71.300) % (H * 0.45), n % 7 ? 1 : 1.700, n % 7 ? 1 : 1.700, 'rgba(255,255,255,.6)');
      var my = Math.max(H * 0.17, 140); oval(x, W - 70, my, 46, 46, 'rgba(220,245,255,.1)'); oval(x, W - 70, my, 27, 27, '#e6f6ff');
      snow = [];
      for (n = 0; n < 75; n++) snow.push({ x: Math.random() * W, y: Math.random() * H, r: 0.8 + Math.random() * 2.400, v: 25 + Math.random() * 60, p: Math.random() * 6 });
      var ground = Math.round(H * 0.74);
      if (S) { // поворот екрана посеред забігу
        var dy = ground - S.ground; S.ground = ground; S.y += dy; S.food.forEach(function (f) { f.y += dy; });
      }
    }

    function tile(img, offset, y, h) {
      var x = -(offset % SPAN);
      for (; x < W; x += SPAN) ctx.drawImage(img, x, y, SPAN, h);
    }
    function render() {
      var k = layers.k, g = S.ground;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layers.sky, 0, 0);
      ctx.setTransform(k, 0, 0, k, 0, 0);
      tile(layers.far, S.dist * 0.14, g - 216, 210);
      tile(layers.near, S.dist * 0.32, g - 156, 150);
      tile(layers.lamps, S.dist * 0.7, g - 196, 190);
      ctx.fillStyle = '#dcefF7'; ctx.fillRect(0, g - 6, W, 12);
      ctx.fillStyle = '#1b2a31'; ctx.fillRect(0, g + 6, W, H - g);
      ctx.fillStyle = 'rgba(255,255,255,.38)';
      for (var x = -(S.dist % 70); x < W; x += 70) ctx.fillRect(x, g + 46, 36, 5);
      S.obs.forEach(function (o) { drawObstacle(ctx, o, g); });
      S.food.forEach(function (f) {
        var sp = sprites[f.kind];
        if (sp) ctx.drawImage(sp, f.x - 30, f.y - 30 + Math.sin(S.time * 4 + f.p) * 4, 60, 60);
      });
      drawCat(ctx, S);
      S.bits.forEach(function (b) {
        ctx.globalAlpha = Math.max(0, 1 - b.t / b.life);
        if (b.text) { ctx.fillStyle = '#fff'; ctx.font = '800 18px system-ui,sans-serif'; ctx.fillText(b.text, b.x, b.y); }
        else oval(ctx, b.x, b.y, b.r, b.r, b.color);
      });
      ctx.globalAlpha = 0.75; ctx.fillStyle = '#fff'; ctx.beginPath();
      snow.forEach(function (s) { ctx.moveTo(s.x + s.r, s.y); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); });
      ctx.fill(); ctx.globalAlpha = 1;
      if (S.points !== S.shown) { S.shown = S.points; scoreEl.textContent = S.points; subEl.textContent = 'очок'; }
    }

    function burst(x, y, n, colors) {
      for (var j = 0; j < n; j++) {
        var a = Math.PI * 2 * j / n + Math.random() * 0.4, v = 60 + Math.random() * 130;
        S.bits.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, t: 0, life: 0.4 + Math.random() * 0.25, r: 2 + Math.random() * 3, color: colors[j % colors.length] });
      }
      if (S.bits.length > 90) S.bits.splice(0, S.bits.length - 90);
    }
    function spawnObstacle() {
      var r = Math.random(), kind = r < 0.36 ? 'drift' : r < 0.7 ? 'cone' : 'puddle';
      S.obs.push({ x: W + 30, kind: kind, w: kind === 'drift' ? 54 : kind === 'cone' ? 28 : 62, h: kind === 'drift' ? 28 : kind === 'cone' ? 36 : 0 });
      S.nextObs = S.speed * 0.82 + 70 + Math.random() * 230;
    }
    function spawnFood() {
      var kinds = Object.keys(POINTS), kind = kinds[Math.floor(Math.random() * 3)], level = [40, 112, 172][Math.floor(Math.random() * 3)];
      var x = W + 40;
      // низька їжа не повинна стояти над перешкодою
      if (level === 40 && S.obs.some(function (o) { return Math.abs(o.x + o.w / 2 - x) < 90; })) level = 130;
      S.food.push({ x: x, y: S.ground - level, kind: kind, p: Math.random() * 6 });
      S.nextFood = 150 + Math.random() * 170;
    }

    function step(dt) {
      var move;
      S.time += dt;
      S.speed = Math.min(MAX_SPEED, BASE_SPEED + S.time * 4.500);
      move = S.speed * dt; S.dist += move;
      if (S.y < S.ground || S.vy < 0) {
        S.vy += GRAVITY * dt; S.y += S.vy * dt;
        if (S.y >= S.ground) { S.y = S.ground; S.vy = 0; S.jumps = 0; S.squash = 0.24; burst(PX, S.ground, 6, ['#fff', '#cfe9f5']); }
      }
      S.squash *= Math.pow(0.0006, dt);
      if ((S.nextObs -= move) <= 0) spawnObstacle();
      if ((S.nextFood -= move) <= 0) spawnFood();
      var crashed = false;
      S.obs.forEach(function (o) {
        o.x -= move;
        var pad = o.kind === 'puddle' ? 12 : 8, top = S.ground - (o.kind === 'puddle' ? 4 : o.h - 8);
        if (PX + 13 > o.x + pad && PX - 13 < o.x + o.w - pad && S.y > top) crashed = true;
      });
      S.food = S.food.filter(function (f) {
        f.x -= move;
        if (Math.abs(f.x - PX) < 34 && f.y > S.y - 100 && f.y < S.y + 8) {
          var p = POINTS[f.kind];
          S.points += p; S.got[f.kind]++; sfx.pick();
          burst(f.x, f.y, 10, ['#FFD24A', '#6ee7b7', '#FF7A45']);
          S.bits.push({ x: f.x, y: f.y - 20, vx: 0, vy: -90, t: 0, life: 0.7, text: '+' + p });
          return false;
        }
        return f.x > -40;
      });
      S.obs = S.obs.filter(function (o) { return o.x + o.w > -40; });
      if (crashed) { burst(PX, S.y - 30, 18, ['#fff', '#FF7A45', '#cfe9f5']); finish(); }
    }

    function effects(dt) {
      S.bits = S.bits.filter(function (b) {
        b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; if (!b.text) b.vy += 260 * dt;
        return b.t < b.life;
      });
      snow.forEach(function (s) {
        s.y += s.v * dt; s.x += (Math.sin(s.p += dt) * 12 - (phase === 'play' ? S.speed * 0.12 : 0)) * dt;
        if (s.y > H) { s.y = -5; s.x = Math.random() * W; }
        if (s.x < -5) s.x = W + 5;
      });
    }
    function frame(ts) {
      var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
      last = ts;
      if (phase === 'play') for (acc += dt; acc >= STEP && phase === 'play'; acc -= STEP) step(STEP);
      if (phase !== 'pause') effects(dt);
      render();
      raf = requestAnimationFrame(frame);
    }

    function show(html) { panel.hidden = !html; panel.innerHTML = html ? '<div>' + html + '</div>' : ''; var b = panel.querySelector('button'); if (b && !b.disabled) b.focus({ preventScroll: true }); }
    function btn(r, label, soft, disabled) { return '<button type="button" data-r="' + r + '"' + (soft ? ' class="soft"' : '') + (disabled ? ' disabled' : '') + '>' + label + '</button>'; }
    function legend() { return '<ul class="run-food">' + Object.keys(POINTS).map(function (k) { return '<li>' + window.FoodArt[k] + '<span>+' + POINTS[k] + '</span></li>'; }).join('') + '</ul>'; }
    function intro() {
      var b = Bonus.get(user);
      show('<h2>ChillGo Runner</h2><p>Тапни або натисни Пробіл, щоб стрибнути. Ще раз у повітрі: подвійний стрибок.</p>' + legend() +
        '<p class="run-rule"><b>' + PER_PT + ' очок = +1 Чіл-бал (1 ₴)</b>, до ' + CAP + ' балів на день (оновлення о 00:00 за Києвом).<br>Кешбек 2% за доставлені замовлення · обмін у Профілі!<br>Сьогодні: ' + b.today + ' з ' + CAP + ' балів · Рекорд: ' + b.best + '</p>' + btn('start', 'Побігли!'));
    }
    function start() { reset(); acc = 0; phase = 'play'; show(''); el.classList.add('playing'); cv.focus({ preventScroll: true }); }
    function pause() {
      if (phase !== 'play') return;
      phase = 'pause'; el.classList.remove('playing');
      show('<h2>Пауза</h2><p>Очок у забігу: ' + S.points + '</p>' + btn('resume', 'Продовжити') + btn('close', 'Завершити забіг', true));
    }
    function resume() { phase = 'play'; show(''); el.classList.add('playing'); cv.focus({ preventScroll: true }); }
    // Нараховує бали рівно один раз за забіг
    function settle() { return phase === 'play' || phase === 'pause' ? Bonus.addRun(user, S.points) : null; }
    function finish() {
      var r = settle(); if (!r) return;
      phase = 'over'; el.classList.remove('playing'); sfx.over();
      show('<h2>' + (r.isBest && S.points ? 'Новий рекорд!' : 'Забіг завершено') + '</h2><div class="run-big">' + S.points + '<small>очок</small></div>' +
        '<ul class="run-food">' + Object.keys(POINTS).map(function (k) { return '<li>' + window.FoodArt[k] + '<span>× ' + S.got[k] + '</span></li>'; }).join('') + '</ul>' +
        '<p class="run-rule"><b>' + (r.added ? '+' + r.added + ' Чіл-балів (+' + r.added + ' ₴)!' : r.today >= CAP ? 'Денний ліміт ' + CAP + ' бали вичерпано' : 'Ще трохи очок до наступного бала') + '</b><br>Баланс: ' + r.balance + ' балів · сьогодні ' + r.today + ' з ' + CAP + '</p>' +
        btn('start', 'Ще раз', false, true) + btn('close', 'Закрити', true));
      // щоб випадковий тап одразу не почав новий забіг
      setTimeout(function () { var b = panel.querySelector('[data-r=start]'); if (b) { b.disabled = false; b.focus({ preventScroll: true }); } }, 500);
    }
    function jump() {
      if (phase !== 'play' || S.jumps >= 2) return;
      var dbl = S.jumps === 1 || S.y < S.ground;
      S.vy = dbl ? DOUBLE : JUMP; S.jumps = dbl ? 2 : 1; S.squash = -0.2; sfx.jump(dbl);
      if (dbl) burst(PX, S.y - 6, 8, ['#6ee7b7', '#fff']);
    }
    function muteLabel() { var b = el.querySelector('[data-r=mute]'); b.textContent = muted ? '🔇' : '🔊'; b.setAttribute('aria-label', muted ? 'Увімкнути звук' : 'Вимкнути звук'); }

    function close() {
      settle(); phase = 'closed';
      cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect();
      document.removeEventListener('keydown', key, true); document.removeEventListener('visibilitychange', hidden); window.removeEventListener('pagehide', leave);
      el.remove(); document.body.classList.remove('game-on'); open = null;
      if (onClose) onClose();
      if (from && from.isConnected) from.focus({ preventScroll: true });
    }
    function key(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.code !== 'Space' && e.code !== 'ArrowUp') return;
      if (phase === 'play') { e.preventDefault(); if (!e.repeat) jump(); }
    }
    function hidden() { if (document.hidden) pause(); }
    function leave() { if (settle()) { phase = 'over'; el.classList.remove('playing'); intro(); } }

    el.addEventListener('pointerdown', function (e) { if (e.target === cv && phase === 'play') { e.preventDefault(); jump(); } });
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var r = b.dataset.r;
      if (r === 'close') close(); else if (r === 'start') start(); else if (r === 'pause') pause(); else if (r === 'resume') resume();
      else if (r === 'mute') { muted = !muted; try { localStorage.setItem('chillgo_runner_mute', muted ? '1' : '0'); } catch (x) {} muteLabel(); if (phase === 'play') cv.focus(); }
    });
    document.addEventListener('keydown', key, true);
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', leave);
    // якщо поверх з’явилась оцінка замовлення чи чат, гра чекає
    var mo = new MutationObserver(function () { if (el.parentNode && el.parentNode.querySelector(':scope>.rt, :scope>.sp')) pause(); });
    mo.observe(el.parentNode, { childList: true });
    var ro = new ResizeObserver(function () { size(); });
    size(); reset(); muteLabel(); intro(); ro.observe(el);
    raf = requestAnimationFrame(frame);
    this.close = close;
    this.state = function () { return { phase: phase, S: S, W: W }; };
    this.jump = jump;
  }

  window.Runner = {
    open: function (user, onClose) { if (!open) open = new Game(user, onClose); return open; }
  };
})();
