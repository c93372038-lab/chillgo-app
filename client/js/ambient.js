/* Зимовий фон: сніг і їжа, що кружляє в повітрі. Лише декорація. */
(function () {
  'use strict';
  var FLAKE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 3v18M4.200 7.500l15.600 9M4.200 16.500l15.600-9M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500"/></svg>';
  var KINDS = ['fries', 'burger', 'shawarma'];
  function style(o) { return Object.keys(o).map(function (k) { return '--' + k + ':' + o[k]; }).join(';'); }
  // Фіксований псевдовипадковий розкид: картина однакова при кожному завантаженні
  function rnd(i, salt) { var x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453; return x - Math.floor(x); }
  function item(cls, vars, inner) { return '<i class="' + cls + '" style="' + style(vars) + '"><b>' + inner + '</b></i>'; }
  function layer(outer) {
    var html = '', i, t, snow = outer ? 54 : 20, food = outer ? 15 : 6;
    for (i = 0; i < food; i++) {
      t = 22 + rnd(i, 1) * 18;
      // по черзі ліворуч і праворуч, щоб на широкому екрані їжа не ховалась за застосунком
      var x = outer ? (i % 2 ? 66 : 2) + rnd(i, 2) * 30 : 4 + (i * 41) % 88;
      html += item('amb-fall amb-food', {
        x: x.toFixed(1) + '%', s: Math.round((outer ? 42 : 30) + rnd(i, 3) * (outer ? 34 : 14)) + 'px',
        o: outer ? (0.6 + rnd(i, 4) * 0.35).toFixed(2) : 0.1, t: t.toFixed(1) + 's', w: (5 + rnd(i, 5) * 5).toFixed(1) + 's',
        d: -(((i + rnd(i, 6)) / food) * t).toFixed(1) + 's'
      }, window.FoodArt[KINDS[i % 3]]);
    }
    for (i = 0; i < snow; i++) {
      var flake = i % 3 === 0, depth = rnd(i, 7);
      t = 24 - depth * 14;
      html += item('amb-fall ' + (flake ? 'amb-flake' : 'amb-dot'), {
        x: (rnd(i, 8) * 99).toFixed(1) + '%', s: Math.round(flake ? 8 + depth * (outer ? 14 : 6) : 4 + depth * (outer ? 8 : 4)) + 'px',
        o: ((outer ? 0.35 : 0.18) + depth * (outer ? 0.6 : 0.3)).toFixed(2), t: t.toFixed(1) + 's', w: (2.5 + rnd(i, 9) * 4).toFixed(1) + 's',
        d: -(rnd(i, 10) * t).toFixed(1) + 's'
      }, flake ? FLAKE : '');
    }
    var el = document.createElement('div');
    el.className = 'amb ' + (outer ? 'amb-outer' : 'amb-inner');
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = html;
    return el;
  }
  var phone = document.querySelector('.phone'), shell = document.querySelector('.shell'), app = document.getElementById('app');
  if (!phone || !app) return;
  phone.insertBefore(layer(false), app);
  // зовнішній шар лише там, де навколо застосунку є місце
  var wide = window.matchMedia('(min-width: 431px)'), outer = null;
  function sync() {
    if (wide.matches && !outer) { outer = layer(true); shell.insertBefore(outer, shell.firstChild); }
    else if (!wide.matches && outer) { outer.remove(); outer = null; }
  }
  if (shell) { sync(); wide.addEventListener('change', sync); }
})();
