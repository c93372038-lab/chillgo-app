/* Розумний бот підтримки ЧілБот (як Alfred/Bolt) + живий чат з модератором у Firebase (/support_tickets) */
(function () {
  'use strict';
  if (window.__CHILL_SUPPORT_INIT__) return;
  window.__CHILL_SUPPORT_INIT__ = true;

  const DB = 'https://' + 'chill-go-4efcf-default-rtdb' + '.firebaseio.com';
  const NOW = { '.sv': 'timestamp' };

  const api = async (path, method = 'GET', body) => {
    const r = await fetch(DB + path + '.json', {
      method,
      cache: 'no-store',
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(10000)
    });
    if (!r.ok) throw new Error('Firebase ' + r.status);
    return r.json();
  };

  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const validKey = (k) => /^[\w-]+$/.test(k || '');
  const tail = (p) => String(p || '').replace(/\D/g, '').slice(-9);
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };

  /* Автоматично дістаємо ім'я та телефон клієнта */
  function detectUser() {
    const saved = read('cg_support_me');
    if (saved && saved.userPhone) return saved;
    for (let i = 0; i < localStorage.length; i++) {
      const val = read(localStorage.key(i));
      if (val && typeof val === 'object') {
        const rawPhone = val.phone || val.userPhone || val.tel;
        const rawName = val.name || val.userName || val.firstName;
        if (rawPhone && String(rawPhone).replace(/\D/g, '').length >= 9) {
          let digits = String(rawPhone).replace(/\D/g, '');
          if (digits.length === 10) digits = '38' + digits;
          if (digits.length === 9) digits = '380' + digits;
          return { userName: rawName || 'Клієнт', userPhone: digits };
        }
      }
    }
    return null;
  }

  /* ---------- NLU / Fuzzy-движок ЧілБота ---------- */
  function normalizeText(raw) {
    return String(raw || '')
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/ґ/g, 'г')
      .replace(/[’'`ʼ]/g, '')
      .replace(/[^a-zа-яіїє0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    if (Math.abs(m - n) > 2) return 99;
    let prev = new Array(n + 1), cur = new Array(n + 1);
    for (let j = 0; j <= n; j++) prev[j] = j;
    for (let i = 1; i <= m; i++) {
      cur[0] = i;
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      }
      const tmp = prev; prev = cur; cur = tmp;
    }
    return prev[n];
  }

  function hasWordOrFuzzy(text, words, stems) {
    for (const s of stems) {
      if (s.includes(' ')) {
        if (text.includes(s)) return true;
        continue;
      }
      for (const w of words) {
        if (w === s) return true;
        if (s.length >= 4 && w.startsWith(s)) return true;
        if (s.length >= 4 && w.length >= 4) {
          const maxDist = s.length >= 7 ? 2 : 1;
          if (levenshtein(w, s) <= maxDist) return true;
          if (w.length > s.length && levenshtein(w.slice(0, s.length), s) <= 1) return true;
        }
      }
    }
    return false;
  }

  let hooks = null;
  let botLog = [];
  let missCount = 0;

  function liveContext() {
    const o = hooks?.order?.() || null;
    const v = o && hooks?.venue ? hooks.venue(o) : null;
    const st = o && hooks?.status ? hooks.status(o) : '';
    const name = (hooks?.name?.() || me?.userName || '').trim();
    const bonus = typeof hooks?.bonus === 'function' ? hooks.bonus() : null;
    const addr = typeof hooks?.addr === 'function' ? hooks.addr() : '';
    return { o, v, st, name, bonus, addr };
  }

  function defaultChips(ctx) {
    const chips = [];
    if (ctx.o) {
      chips.push('Де моє замовлення?', 'Проблеми з оплатою', 'Скасувати замовлення');
    } else {
      chips.push('Як зробити замовлення?', 'Скільки коштує доставка?', 'Промокод і бонуси');
    }
    chips.push('Змінити адресу', 'Покликати оператора');
    return chips;
  }

  function replyFromBot(raw) {
    const text = normalizeText(raw);
    const words = text ? text.split(' ') : [];
    const ctx = liveContext();
    const hiName = ctx.name ? ', ' + ctx.name : '';

    // 1. Прямий запит на людину / модератора
    if (hasWordOrFuzzy(text, words, [
      'оператор', 'людина', 'живий', 'живого', 'менеджер', 'адмін', 'админ', 'модератор',
      'покликати', 'зв язатися', 'звязатися', 'зв язок', 'human', 'agent', 'support', 'manager'
    ])) {
      missCount = 0;
      return {
        text: 'Зрозумів! Перемикаю вас на живого модератора ChillGo — він бачить усі замовлення та відповість прямо в цьому чаті.',
        actions: [{ label: '👨‍💻 Відкрити чат з модератором', act: 'escalate', primary: true }]
      };
    }

    // 2. Скарги / якість / повернення / проблема з кур'єром
    if (hasWordOrFuzzy(text, words, [
      'скарга', 'жалоба', 'холодн', 'не довезли', 'забули', 'переплут', 'не те', 'зіпсован',
      'розли', 'поверн', 'верніть', 'верните', 'компенсац', 'не бере', 'не відповідає',
      'хам', 'погано', 'жах', 'проблем', 'поломк', 'зламав', 'refund', 'complaint'
    ])) {
      missCount = 0;
      return {
        text: 'Мені дуже шкода, що так сталося 😔 Давайте швидко вирішимо це з живим модератором ChillGo — передам деталі вашого замовлення прямо зараз.',
        actions: [
          { label: '👨‍💻 Передати модератору зараз', act: 'escalate', payload: raw, primary: true },
          ...(ctx.v?.phone ? [{ label: '📞 Подзвонити в заклад', act: 'call', payload: ctx.v.phone }] : [])
        ]
      };
    }

    // 3. Оплата / QR / переказ / "я оплатив" / готівка / зняло двічі
    if (hasWordOrFuzzy(text, words, [
      'оплат', 'платіж', 'платеж', 'qr', 'кюар', 'переказ', 'перевод', 'карт', 'моно',
      'приват', 'банк', 'грош', 'деньг', 'зняло', 'списал', 'двічі', 'оплатив', 'оплатила',
      'готівк', 'налич', 'чек', 'посилання', 'реквізит', 'iban', 'payment', 'pay'
    ])) {
      missCount = 0;
      const o = ctx.o;
      const acts = [
        { label: '💳 Помилка / зняло двічі (модератор)', act: 'escalate', payload: 'Проблема з оплатою: ' + raw, primary: true }
      ];
      if (o && ['await_pay', 'pay_check'].includes(o.status) && hooks?.cash) {
        acts.push({ label: '💵 Змінити оплату на готівку', act: 'cash', payload: o.id });
      }
      acts.push({ label: '👨‍💻 Покликати модератора', act: 'escalate', payload: raw });

      if (o && o.status === 'pay_check') {
        return {
          text: `Бачу ваше замовлення №${o.id} (${o.total} ₴). Ви вже натиснули «Я оплатив» — модератор саме перевіряє надходження на картку та одразу передасть замовлення закладу (${ctx.v?.name || 'заклад'}). Що саме потрібно зробити?`,
          actions: acts
        };
      }
      if (o && o.status === 'await_pay') {
        return {
          text: `Замовлення №${o.id} на суму ${o.total} ₴ очікує оплати. Відкрийте QR або кнопку банку на екрані замовлення, оплатіть і натисніть «Я оплатив замовлення ✓» — модератор перевірить і підтвердить його. Або можна перейти на готівку:`,
          actions: acts
        };
      }
      return {
        text: 'У ChillGo можна оплатити переказом через офіційне посилання/QR НБУ (Monobank, Приват24 та інші банки) або готівкою кур’єру. Після переказу натисніть «Я оплатив» — модератор підтверджує оплату за 1–2 хвилини. Якщо щось пішло не так — оберіть варіант нижче:',
        actions: acts
      };
    }

    // 4. Статус замовлення / де кур'єр / скільки чекати
    if (hasWordOrFuzzy(text, words, [
      'замовлен', 'заказ', 'статус', 'коли буде', 'коли приїде', 'скільки чекат',
      'де кур', 'курєр', 'курьер', 'запізн', 'затримк', 'довго', 'трек', 'їжа', 'order', 'where'
    ])) {
      missCount = 0;
      const o = ctx.o;
      if (o) {
        const itemsText = (o.items || []).map((i) => `${i.qty}× ${i.name}`).join(', ');
        const acts = [];
        if (hooks?.track) acts.push({ label: '📍 Відстежити на карті', act: 'track', payload: o.id, primary: true });
        if (o.courierPhone) acts.push({ label: '📞 Подзвонити кур’єру', act: 'call', payload: o.courierPhone });
        if (ctx.v?.phone) acts.push({ label: '📞 Подзвонити в заклад', act: 'call', payload: ctx.v.phone });
        acts.push({ label: '👨‍💻 Написати модератору', act: 'escalate', payload: 'Питання по замовленню №' + o.id });
        return {
          text: `Замовлення №${o.id} із «${ctx.v?.name || 'закладу'}» (${o.total} ₴).\nСтатус зараз: ${ctx.st || o.status}.${itemsText ? '\nСклад: ' + itemsText + '.' : ''}${o.courierName ? '\nКур’єр: ' + o.courierName + '.' : ''}`,
          actions: acts
        };
      }
      return {
        text: 'Зараз у вас немає активного замовлення. Оберіть заклад на головному екрані, додайте страви в кошик і підтвердіть доставку — після цього тут з’явиться живий трекінг!',
        chips: ['Скільки коштує доставка?', 'Промокод і бонуси', 'Змінити адресу']
      };
    }

    // 5. Скасування замовлення
    if (hasWordOrFuzzy(text, words, ['скасув', 'відмін', 'отмен', 'передумав', 'не хочу', 'удалити', 'cancel'])) {
      missCount = 0;
      const o = ctx.o;
      if (!o) {
        return { text: 'Активного замовлення для скасування зараз немає 🙂', chips: defaultChips(ctx) };
      }
      const canSelf = ['await_pay', 'pay_check', 'confirm'].includes(o.status) || (o.status === 'new' && !o.paid);
      if (canSelf && hooks?.cancel) {
        return {
          text: `Замовлення №${o.id} ще не передано на кухню, тому його можна скасувати прямо зараз в один клік:`,
          actions: [
            { label: '❌ Скасувати замовлення №' + o.id, act: 'cancel', payload: o.id, primary: true },
            { label: 'Ні, залишити', act: 'noop' }
          ]
        };
      }
      return {
        text: `Замовлення №${o.id} уже в роботі (${ctx.st || o.status}), тому самостійно скасувати його не можна. Під’єднаю модератора, щоб узгодити скасування із закладом:`,
        actions: [{ label: '👨‍💻 Покликати модератора для скасування', act: 'escalate', payload: 'Прошу скасувати замовлення №' + o.id, primary: true }]
      };
    }

    // 6. Адреса / зона доставки / карта
    if (hasWordOrFuzzy(text, words, ['адрес', 'вулиц', 'улиц', 'не туди', 'помилився', 'карт', 'зона', 'рівне', 'ровно', 'район', 'куди'])) {
      missCount = 0;
      const acts = [];
      if (hooks?.pickAddress) acts.push({ label: '📍 Обрати адресу на карті', act: 'pickAddress', primary: true });
      if (ctx.o) acts.push({ label: '👨‍💻 Змінити адресу активного замовлення', act: 'escalate', payload: 'Хочу змінити адресу доставки по замовленню №' + ctx.o.id });
      return {
        text: `Ми доставляємо по всьому місту Рівне (у межах зеленої зони на карті). Ваша поточна адреса: ${ctx.addr || 'ще не обрана'}. Якщо замовлення вже оформлене — напишіть модератору, і ми передамо нову адресу кур’єру.`,
        actions: acts
      };
    }

    // 7. Вартість доставки / час роботи / як замовити
    if (hasWordOrFuzzy(text, words, ['вартість', 'скільки коштує', 'ціна', 'цена', 'доставк', 'безкоштовн', 'бесплатн', 'графік', 'працюєте', 'годин', 'мінімальн', 'як зробити'])) {
      missCount = 0;
      return {
        text: 'Умови доставки ChillGo (Рівне):\n• Стандартна доставка: 29–45 ₴ залежно від закладу (середній час 20–35 хв).\n• Можна вводити промокоди у кошику або Профілі для отримання знижок.\n• Працюємо щодня 10:00–22:00.\nОбираєте страви → вказуєте адресу на карті → оплачуєте по QR або готівкою.',
        chips: ['Промокод і бонуси', 'Змінити адресу', 'Покликати оператора']
      };
    }

    // 8. Бонуси / промокоди / гра / кіт
    if (hasWordOrFuzzy(text, words, ['бонус', 'промо', 'знижк', 'скидк', 'перший', 'код', 'гра', 'игр', 'runner', 'кіт', 'котик', 'кешбек'])) {
      missCount = 0;
      const bal = ctx.bonus != null ? `Ваш поточний баланс Чіл-балів: ${ctx.bonus}. ` : '';
      return {
        text: `${bal}При реєстрації баланс стартує з 0 Чіл-балів. У грі ChillGo Runner можна зібрати до 20 балів/день (скидання о 00:00 за Києвом). У Профілі в «Магазині акцій» бали обмінюються на одноразові знижки від −5% (60 балів) до −20% (300 балів) або безкоштовну доставку (150 балів) ✨`,
        chips: defaultChips(ctx)
      };
    }

    // 9. Як справи / small talk
    if (hasWordOrFuzzy(text, words, [
      'як справи', 'як діла', 'як дела', 'как дела', 'як ти', 'як сам', 'шо ти', 'що ти',
      'що нового', 'як життя', 'how are you', 'whats up', 'шо там', 'как ты', 'як настрій'
    ])) {
      missCount = 0;
      return {
        text: `Чудово${hiName}! 🐱🛵 Ганяю на чилі по Рівному й стежу, щоб їжа приїжджала гарячою. Як ваші справи? Підказати щось по замовленню чи доставці?`,
        chips: defaultChips(ctx)
      };
    }

    // 10. Хто ти / що ти вмієш
    if (hasWordOrFuzzy(text, words, ['хто ти', 'кто ты', 'що ти вмієш', 'що можеш', 'что умеешь', 'бот', 'альфред', 'допомож', 'помоги', 'help'])) {
      missCount = 0;
      return {
        text: 'Я ЧілБот — розумний помічник ChillGo 🐱 Можу миттєво:\n• перевірити статус замовлення та де зараз кур’єр;\n• допомогти з оплатою по QR або переключити на готівку;\n• скасувати замовлення або змінити адресу;\n• підказати промокоди та умови доставки;\n• за 1 клік під’єднати живого модератора.',
        chips: defaultChips(ctx)
      };
    }

    // 11. Привітання (укр / рос / англ + опечатки)
    if (hasWordOrFuzzy(text, words, [
      'привіт', 'привет', 'прив', 'вітаю', 'добрий', 'доброго', 'здоров', 'драстуй',
      'здравств', 'хай', 'салют', 'ку', 'йо', 'алло', 'hello', 'hi', 'hey', 'good morning', 'good evening'
    ])) {
      missCount = 0;
      const orderNote = ctx.o ? ` Бачу ваше активне замовлення №${ctx.o.id} (${ctx.st || ctx.o.status}).` : '';
      return {
        text: `Привіт${hiName}! 👋 Радий бачити в ChillGo.${orderNote} Чим можу допомогти сьогодні?`,
        chips: defaultChips(ctx)
      };
    }

    // 12. Подяка / ок / прощання
    if (hasWordOrFuzzy(text, words, ['дякую', 'спасибі', 'спасибо', 'сенкс', 'благодар', 'thanks', 'thank'])) {
      missCount = 0;
      return { text: `Завжди будь ласка${hiName}! 💚 Якщо виникнуть питання — я тут 24/7. Смачного!`, chips: defaultChips(ctx) };
    }
    if (hasWordOrFuzzy(text, words, ['бувай', 'папа', 'пока', 'до побачення', 'bye', 'надобраніч'])) {
      missCount = 0;
      return { text: `До зустрічі${hiName}! 🐱 Гарного дня на чилі!` };
    }
    if (hasWordOrFuzzy(text, words, ['ок', 'окей', 'добре', 'зрозумів', 'зрозуміла', 'поняв', 'супер', 'клас', 'круто', 'чудово', 'nice', 'ok', 'okay', 'yes', 'так'])) {
      missCount = 0;
      return { text: 'Супер! 👍 Якщо знадобиться допомога чи живий оператор — просто напишіть мені.', chips: defaultChips(ctx) };
    }

    // 13. Fallback — розумна підказка або автоескалація після 2 спроб
    missCount++;
    if (missCount >= 2) {
      missCount = 0;
      return {
        text: 'Схоже, це нестандартне питання, де краще допоможе жива людина 🤝 Давайте під’єднаю модератора ChillGo — він розбереться за хвилину!',
        actions: [{ label: '👨‍💻 Написати живому модератору', act: 'escalate', payload: raw, primary: true }],
        chips: defaultChips(ctx)
      };
    }
    return {
      text: 'Я ще вчуся розуміти всі фрази 😅 Підкажіть трохи точніше або оберіть тему нижче — я одразу допоможу (або покличу живого оператора):',
      chips: defaultChips(ctx),
      actions: [{ label: '👨‍💻 Покликати живого модератора', act: 'escalate', payload: raw }]
    };
  }

  /* ---------- Стан та UI живого чату (/support_tickets) ---------- */
  let me = detectUser(), state, box, ui, audio;
  let view = 'bot', current = null, ticket, wanted = null, nav = 0, seq = 0, sending = false, failed = null;
  const latest = {}, rang = {}, applied = {}, drafts = {};

  const loadState = () => {
    state = read('cg_support_state');
    if (!state || state.phone !== me?.userPhone) {
      state = { phone: me?.userPhone, active: null, seen: {}, known: {} };
    }
  };
  const save = () => write('cg_support_state', state);

  const generalMeta = () => ({ id: 'general_' + me.userPhone, type: 'general', orderId: '', orderNo: '' });
  const orderMeta = (key, o) => ({ id: 'order_' + key, type: 'order', orderId: key, orderNo: String(o?.id || key) });
  const ticketTitle = (m) => (m.type === 'order' ? 'Модератор · Замовлення №' + m.orderNo : 'Модератор · Загальне звернення');
  const messagesOf = (t) => Object.values(t?.messages || {}).filter(Boolean).sort((a, b) => a.timestamp - b.timestamp);
  const chatVisible = (id) => box && box.open && view === 'chat' && current?.id === id && !document.hidden;

  async function myOrders() {
    const raw = (await api('/orders')) || {};
    return Object.entries(raw)
      .filter(([k, o]) => validKey(k) && o && tail(o.customer?.phone || o.phone) === tail(me.userPhone))
      .sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0))
      .slice(0, 20);
  }

  function chime() {
    if (audio?.state !== 'running') return;
    [523.25, 659.25].forEach((f, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.18;
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.15, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      o.connect(g); g.connect(audio.destination);
      o.start(t); o.stop(t + 0.75);
    });
  }

  async function notify(meta, text) {
    if ((!document.hidden && box?.open) || window.Notification?.permission !== 'granted' || !navigator.serviceWorker) return;
    try {
      const reg = await navigator.serviceWorker.ready;
      reg.showNotification('ChillGo: відповідь модератора', {
        body: text, tag: meta.id, renotify: true, icon: './icons/icon-192.png'
      });
    } catch {}
  }

  function badge() {
    if (!ui?.dot) return;
    const hasUnread = Object.keys(state?.known || {}).some((id) => (latest[id] || 0) > (state.seen[id] || 0));
    ui.dot.hidden = !hasUnread;
    if (ui.tabLiveDot) ui.tabLiveDot.hidden = !hasUnread;
  }

  async function refresh(meta) {
    if (!me) return null;
    const n = ++seq, phone = me.userPhone, t = await api('/support_tickets/' + meta.id);
    if (phone !== me.userPhone || n < (applied[meta.id] || 0)) return t;
    applied[meta.id] = n;
    const replies = messagesOf(t).filter((m) => m.sender === 'admin'), last = replies[replies.length - 1];
    latest[meta.id] = last?.timestamp || 0;
    if (t) state.known[meta.id] = meta;
    if (last && last.timestamp > Math.max(rang[meta.id] || 0, state.seen[meta.id] || 0)) {
      rang[meta.id] = last.timestamp;
      chime();
      notify(meta, last.text);
    }
    if (current?.id === meta.id) { ticket = t; drawLive(); }
    if (chatVisible(meta.id)) state.seen[meta.id] = latest[meta.id];
    save(); badge();
    return t;
  }

  /* ---------- Перемикання екранів ---------- */
  function show(next) {
    view = next;
    ui.botWrap.hidden = next !== 'bot';
    ui.who.hidden = next !== 'who';
    ui.home.hidden = next !== 'list';
    ui.chat.hidden = next !== 'chat';
    ui.back.hidden = next !== 'chat';
    ui.tabBot.classList.toggle('on', next === 'bot');
    ui.tabLive.classList.toggle('on', next !== 'bot');
    if (next === 'bot') {
      ui.title.textContent = 'ЧілБот · Підтримка';
      current = null;
    } else if (next === 'list') {
      ui.title.textContent = 'Живий модератор';
      current = null;
    } else if (next === 'who') {
      ui.title.textContent = 'Зв’язок з модератором';
      current = null;
    }
  }

  /* ---------- Екран ЧілБота ---------- */
  function ensureBotWelcome() {
    if (botLog.length) return;
    const ctx = liveContext();
    const hiName = ctx.name ? ', ' + ctx.name : '';
    const orderInfo = ctx.o ? `\nБачу ваше активне замовлення №${ctx.o.id} (${ctx.st || ctx.o.status}).` : '';
    botLog.push({
      from: 'bot',
      text: `Привіт${hiName}! Я ЧілБот 🐱 Допоможу з замовленням, оплатою, адресою або одразу покличу живого модератора.${orderInfo}`,
      chips: defaultChips(ctx),
      at: Date.now()
    });
  }

  function drawBot() {
    ensureBotWelcome();
    const nodes = [];
    botLog.forEach((m) => {
      const p = el('p', m.from === 'user' ? 's-user' : 's-bot');
      if (m.from !== 'user') p.append(el('b', '', '🤖 ЧілБот'));
      p.append(m.text);
      if (m.actions && m.actions.length) {
        const bar = el('div', 'sup-acts');
        m.actions.forEach((a) => {
          const b = el('button', 'sup-act' + (a.primary ? ' pri' : ''), a.label);
          b.type = 'button';
          b.onclick = () => runBotAction(a);
          bar.append(b);
        });
        p.append(bar);
      }
      if (m.chips && m.chips.length) {
        const bar = el('div', 'sup-chips');
        m.chips.forEach((c) => {
          const b = el('button', 'sup-chip', c);
          b.type = 'button';
          b.onclick = () => sendBot(c);
          bar.append(b);
        });
        p.append(bar);
      }
      p.append(el('small', '', new Date(m.at).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })));
      nodes.push(p);
    });
    ui.botList.replaceChildren(...nodes);
    ui.botList.scrollTop = ui.botList.scrollHeight;
  }

  function sendBot(text) {
    const cleanText = String(text || '').trim();
    if (!cleanText) return;
    botLog.push({ from: 'user', text: cleanText, at: Date.now() });
    const res = replyFromBot(cleanText);
    botLog.push({ from: 'bot', text: res.text, actions: res.actions, chips: res.chips, at: Date.now() });
    drawBot();
  }

  function runBotAction(a) {
    if (a.act === 'noop') return;
    if (a.act === 'track' && hooks?.track) { box.close(); hooks.track(a.payload); return; }
    if (a.act === 'pickAddress' && hooks?.pickAddress) { box.close(); hooks.pickAddress(); return; }
    if (a.act === 'call' && a.payload) { location.href = 'tel:' + String(a.payload).replace(/[^+\d]/g, ''); return; }
    if (a.act === 'cancel' && hooks?.cancel) {
      hooks.cancel(a.payload);
      botLog.push({ from: 'bot', text: `Замовлення №${a.payload} скасовано ✓ Якщо потрібна допомога — я поруч.`, at: Date.now() });
      drawBot();
      return;
    }
    if (a.act === 'cash' && hooks?.cash) {
      hooks.cash(a.payload);
      botLog.push({ from: 'bot', text: `Готово! Спосіб оплати для замовлення №${a.payload} змінено на готівку кур’єру ✓ Модератор підтвердить замовлення найближчим часом.`, at: Date.now() });
      drawBot();
      return;
    }
    if (a.act === 'escalate') {
      escalateToModerator(a.payload || '');
    }
  }

  function escalateToModerator(prefillText) {
    me = detectUser() || me;
    loadState();
    const o = hooks?.order?.();
    const targetOrderKey = (o && o.cloudKey) || wanted || '';
    if (!me) {
      wanted = targetOrderKey;
      drafts._pendingEscalate = prefillText;
      if (ui.who?.elements?.n && !ui.who.elements.n.value && hooks?.name) ui.who.elements.n.value = hooks.name() || '';
      return show('who');
    }
    const openTarget = async () => {
      let meta = generalMeta();
      if (validKey(targetOrderKey)) {
        meta = orderMeta(targetOrderKey, o || { id: targetOrderKey });
      }
      openChat(meta);
      if (prefillText) {
        ui.input.value = prefillText;
        drafts[meta.id] = prefillText;
      }
    };
    openTarget();
  }

  /* ---------- Екрани живого чату з модератором ---------- */
  function openChat(meta) {
    nav++;
    if (current) drafts[current.id] = ui.input.value;
    show('chat');
    current = meta; ticket = undefined;
    state.active = meta; save();
    ui.title.textContent = ticketTitle(meta);
    ui.input.value = drafts[meta.id] || '';
    ui.send.disabled = sending;
    ui.error.hidden = true;
    ui.list.dataset.sig = '';
    drawLive();
    refresh(meta).catch(() => { if (current?.id === meta.id) showError('Немає зв’язку. Пробуємо ще раз…'); });
  }

  function showError(text) { ui.error.textContent = text; ui.error.hidden = false; }

  function drawLive() {
    if (view !== 'chat') return;
    ui.closed.hidden = ticket?.status !== 'closed';
    const messages = messagesOf(ticket), sig = current.id + (ticket === undefined) + JSON.stringify(messages);
    if (ticket !== undefined) ui.error.hidden = !failed || failed.id !== current.id;
    if (ui.list.dataset.sig === sig) return;
    const atEnd = !ui.list.dataset.sig || ui.list.scrollHeight - ui.list.scrollTop - ui.list.clientHeight < 80;
    ui.list.dataset.sig = sig;
    const nodes = messages.map((m) => {
      const p = el('p', 's-' + (m.sender === 'user' ? 'user' : 'admin'));
      if (m.sender !== 'user') p.append(el('b', '', 'Оператор ChillGo'));
      p.append(m.text, el('small', '', m.timestamp ? new Date(m.timestamp).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' }) : ''));
      return p;
    });
    if (!nodes.length) nodes.push(el('p', 'sup-hint', ticket === undefined ? 'Завантаження…' : 'Напишіть ваше запитання — живий модератор ChillGo відповість прямо тут.'));
    ui.list.replaceChildren(...nodes);
    if (atEnd) ui.list.scrollTop = ui.list.scrollHeight;
  }

  async function openHome(auto) {
    me = detectUser() || me;
    loadState();
    if (!me) {
      if (ui.who?.elements?.n && !ui.who.elements.n.value && hooks?.name) ui.who.elements.n.value = hooks.name() || '';
      return show('who');
    }
    const n = ++nav;
    if (current) drafts[current.id] = ui.input.value;
    show('list');
    ui.home.replaceChildren(el('p', 'sup-hint', 'Завантаження звернень…'));
    try {
      const orders = await myOrders();
      const metas = [generalMeta(), ...orders.map(([k, o]) => orderMeta(k, o))];
      const tickets = await Promise.all(metas.map(refresh));
      if (n !== nav) return;
      if (auto && !orders.length) return openChat(metas[0]);
      if (auto && orders.length === 1 && !tickets[0] && !['delivered', 'cancelled'].includes(orders[0][1].status)) return openChat(metas[1]);
      drawHome(metas, tickets, orders);
    } catch (e) {
      if (n !== nav) return;
      const retry = el('button', '', 'Спробувати ще раз'), general = el('button', '', 'Загальне звернення');
      retry.onclick = () => openHome(auto);
      general.onclick = () => openChat(generalMeta());
      ui.home.replaceChildren(el('p', 'sup-hint', 'Не вдалося завантажити звернення.'), retry, general);
    }
  }

  function drawHome(metas, tickets, orders) {
    const describe = (m) => {
      if (m.type === 'general') return 'Питання не по замовленню';
      const o = orders.find(([k]) => k === m.orderId)?.[1];
      return Object.values(o?.items || {}).map((i) => i.qty + ' × ' + i.name).join(', ');
    };
    const row = (meta, sub, unread) => {
      const b = el('button', 'sup-row'), head = el('b', '', meta.type === 'order' ? 'Замовлення №' + meta.orderNo : 'Загальне звернення');
      if (unread) head.append(el('i', 'sup-dot'));
      b.type = 'button'; b.append(head, el('span', '', sub)); b.onclick = () => openChat(meta);
      return b;
    };
    const mine = metas.map((m, i) => ({ m, t: tickets[i] })).filter((x) => x.t).sort((a, b) => (b.t.updatedAt || 0) - (a.t.updatedAt || 0));
    const fresh = metas.filter((m, i) => !tickets[i]);
    const options = el('div', 'sup-options');
    options.append(...fresh.map((m) => row(m, describe(m))));
    if (!fresh.length) options.append(el('p', 'sup-hint', 'Для кожного замовлення вже є чат. Оберіть його вище.'));
    const add = el('button', 'sup-new', '+ Нове звернення модератору');
    add.type = 'button'; add.onclick = () => { options.hidden = !options.hidden; };
    options.hidden = mine.length > 0;
    ui.home.replaceChildren(...mine.map(({ m, t }) => row(m, (t.status === 'closed' ? '✓ Закрито · ' : '') + (t.lastMessage || ''), (latest[m.id] || 0) > (state.seen[m.id] || 0))), add, options);
  }

  async function sendLive(text) {
    const meta = current;
    const mid = failed && failed.id === meta.id && failed.text === text ? failed.mid : 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const body = {
      ['messages/' + mid]: { sender: 'user', text, timestamp: NOW },
      ticketId: meta.id, type: meta.type, orderId: meta.orderId || null, orderNo: meta.orderNo || null,
      userName: me.userName, userPhone: me.userPhone, status: 'open', lastMessage: text.slice(0, 200), lastSender: 'user', lastUserAt: NOW, updatedAt: NOW
    };
    if (ticket === null) body.createdAt = NOW;
    sending = true; ui.send.disabled = true; ui.send.textContent = '…';
    ui.input.value = ''; drafts[meta.id] = ''; ui.error.hidden = true;
    try {
      await api('/support_tickets/' + meta.id, 'PATCH', body);
      failed = null;
      state.known[meta.id] = meta; save();
      await refresh(meta).catch(() => {});
    } catch (e) {
      failed = { id: meta.id, text, mid };
      drafts[meta.id] = text;
      if (current?.id === meta.id) { ui.input.value = text; showError('Не надіслано. Перевірте інтернет і повторіть.'); }
    }
    sending = false; ui.send.disabled = false; ui.send.textContent = 'Надіслати';
  }

  function open(orderIdOrHooks) {
    if (orderIdOrHooks && typeof orderIdOrHooks === 'object') {
      hooks = orderIdOrHooks;
      const o = hooks.order?.();
      wanted = (o && o.cloudKey) || null;
    } else {
      wanted = orderIdOrHooks || new URLSearchParams(location.search).get('order');
    }
    me = me || detectUser();
    loadState();
    if (!box.open) box.showModal();
    /* Якщо є непрочитана відповідь від живого модератора — одразу відкриваємо вкладку живих звернень */
    const hasUnread = Object.keys(state?.known || {}).some((id) => (latest[id] || 0) > (state.seen[id] || 0));
    if (hasUnread) { openHome(false); return; }
    show('bot');
    drawBot();
  }

  let tick = 0, timer;
  async function poll() {
    clearTimeout(timer);
    if (me) {
      const active = current || state.active, jobs = [];
      if (active) jobs.push(refresh(active));
      if (tick++ % 6 === 0) Object.values(state.known).filter((m) => m.id !== active?.id).forEach((m) => jobs.push(refresh(m)));
      await Promise.allSettled(jobs);
    }
    clearTimeout(timer);
    timer = setTimeout(poll, 2800);
  }

  function init() {
    document.querySelectorAll('.sp, .sup-open, dialog.sup').forEach((old) => old.remove());

    document.head.insertAdjacentHTML('beforeend', `<style>
.sup-open{display:none!important}
.sup-open:active{transform:scale(.95)}
.sup-dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#ff3b30}
.sup{width:min(460px,95vw);height:84dvh;border:0;border-radius:24px;padding:14px;color:#10231c;background:#fff;font:15px system-ui,sans-serif;z-index:9999;box-shadow:0 24px 60px rgba(0,0,0,.32)}
.sup[open]{display:flex;flex-direction:column;gap:10px}
.sup::backdrop{background:rgba(0,0,0,.6);backdrop-filter:blur(3px)}
.sup button,.sup input{font:inherit;border:1px solid #dce5e1;border-radius:12px;padding:10px 12px;background:#fff;color:inherit;width:auto;margin:0}
.sup-head{display:flex;gap:8px;align-items:center;padding-bottom:6px;border-bottom:1px solid #eef2f0}
.sup-head b{flex:1;min-width:0;font-size:16px}
.sup-tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;background:#f2f5f3;padding:4px;border-radius:14px;flex:none}
.sup-tabs button{border:0;background:transparent;padding:8px 10px;border-radius:10px;font-weight:700;font-size:13px;color:#50645c;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px}
.sup-tabs button.on{background:#fff;color:#00875A;box-shadow:0 2px 8px rgba(0,0,0,.08)}
.sup form.sup-who,.sup form.sup-send,.sup form.sup-bot-send{display:flex;gap:8px;flex-wrap:wrap;margin:0}
.sup form input{flex:1;min-width:0}
.sup-bot-wrap,.sup-chat{flex:1;min-height:0;display:flex;flex-direction:column;gap:8px}
.sup-home,.sup-list,.sup-bot-list{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:8px;padding-right:2px}
.sup-options{display:flex;flex-direction:column;gap:8px}
.sup .sup-row{display:grid;gap:3px;text-align:left;width:100%;flex:none;background:#f7faf8;cursor:pointer}
.sup-row span{color:#5d6f68;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sup .sup-new,.sup .sup-go,.sup .sup-who button{background:#00A86B;border-color:#00A86B;color:#fff;font-weight:700;flex:none;cursor:pointer}
.sup-list p,.sup-bot-list p{align-self:flex-start;margin:0;padding:10px 13px;border-radius:16px;background:#f1f5f3;max-width:88%;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.42}
.sup-list p b,.sup-bot-list p b{display:block;font-size:11px;color:#00A86B;margin-bottom:3px}
.sup-list p small,.sup-bot-list p small{display:block;font-size:11px;opacity:.6;text-align:right;margin-top:4px}
.sup-list .s-user,.sup-bot-list .s-user{align-self:flex-end;background:#00A86B;color:#fff}
.sup .sup-hint{align-self:center;background:none;color:#5d6f68;text-align:center;margin:12px 0;font-size:14px}
.sup-note{background:#fff4d8;border-radius:12px;padding:10px;font-size:13px}
.sup-acts{display:flex;flex-direction:column;gap:6px;margin-top:8px}
.sup .sup-act{width:100%;text-align:left;padding:9px 12px;border-radius:12px;background:#fff;border:1px solid #d5e2dc;font-weight:600;font-size:13.5px;cursor:pointer;color:#10231c}
.sup .sup-act.pri{background:#00A86B;border-color:#00A86B;color:#fff}
.sup-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.sup .sup-chip{padding:6px 11px;border-radius:99px;font-size:12.5px;font-weight:600;background:#fff;border:1px solid #cfe0d8;color:#007A4E;cursor:pointer}
.sup [hidden],.sup-open [hidden]{display:none!important}
</style>`);

    document.body.insertAdjacentHTML('beforeend',
      `<button type="button" class="sup-open">💬 Підтримка<i class="sup-dot" hidden></i></button>
      <dialog class="sup">
        <div class="sup-head">
          <button type="button" class="sup-back" aria-label="Мої звернення">←</button>
          <b class="sup-title">ЧілБот · Підтримка</b>
          <button type="button" class="sup-x" aria-label="Закрити">✕</button>
        </div>
        <div class="sup-tabs">
          <button type="button" class="sup-tab-bot on">🤖 ЧілБот</button>
          <button type="button" class="sup-tab-live">👨‍💻 Модератор <i class="sup-dot sup-tab-dot" hidden></i></button>
        </div>
        <div class="sup-bot-wrap">
          <div class="sup-bot-list" aria-live="polite"></div>
          <form class="sup-bot-send">
            <input name="bt" maxlength="600" placeholder="Запитайте будь-що: привіт, де замовлення..." autocomplete="off" required>
            <button class="sup-go">Надіслати</button>
          </form>
        </div>
        <form class="sup-who">
          <input name="n" placeholder="Ваше ім’я" maxlength="60" required>
          <input name="p" type="tel" placeholder="+380…" pattern="\\+?[0-9 ]{10,16}" required>
          <button>Почати чат</button>
        </form>
        <div class="sup-home"></div>
        <div class="sup-chat">
          <div class="sup-list" aria-live="polite"></div>
          <div class="sup-note sup-closed" hidden>Звернення закрито. Напишіть повідомлення, щоб відкрити його знову.</div>
          <div class="sup-note sup-error" role="alert" hidden></div>
          <form class="sup-send">
            <input name="t" maxlength="1000" placeholder="Повідомлення модератору..." autocomplete="off" required>
            <button class="sup-go">Надіслати</button>
          </form>
        </div>
      </dialog>`);

    box = document.querySelector('.sup');
    const q = (s) => box.querySelector(s), button = document.querySelector('.sup-open');
    ui = {
      title: q('.sup-title'), back: q('.sup-back'),
      tabBot: q('.sup-tab-bot'), tabLive: q('.sup-tab-live'), tabLiveDot: q('.sup-tab-dot'),
      botWrap: q('.sup-bot-wrap'), botList: q('.sup-bot-list'), botInput: q('.sup-bot-send input'),
      who: q('.sup-who'), home: q('.sup-home'), chat: q('.sup-chat'),
      list: q('.sup-list'), closed: q('.sup-closed'), error: q('.sup-error'),
      input: q('.sup-send input'), send: q('.sup-send .sup-go'), dot: button.querySelector('.sup-dot')
    };

    loadState();
    button.onclick = () => open();

    ui.tabBot.onclick = () => { show('bot'); drawBot(); };
    ui.tabLive.onclick = () => openHome(false);

    document.addEventListener('click', (e) => {
      const orderBtn = e.target.closest('[data-support-order]');
      if (orderBtn) {
        e.preventDefault(); e.stopImmediatePropagation();
        return open(orderBtn.dataset.supportOrder);
      }
    }, true);

    document.addEventListener('pointerdown', () => {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      audio = audio || new A();
      audio.resume();
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });

    q('.sup-x').onclick = () => box.close();
    box.addEventListener('close', () => { if (current) drafts[current.id] = ui.input.value; nav++; });
    ui.back.onclick = () => openHome(false);

    ui.who.onsubmit = (e) => {
      e.preventDefault();
      let phone = ui.who.elements.p.value.replace(/\D/g, '');
      if (phone.length === 10) phone = '38' + phone;
      if (phone.length === 9) phone = '380' + phone;
      me = { userName: ui.who.elements.n.value.trim(), userPhone: phone };
      write('cg_support_me', me);
      loadState();
      const pendingMsg = drafts._pendingEscalate || '';
      delete drafts._pendingEscalate;
      if (pendingMsg) escalateToModerator(pendingMsg);
      else openHome(true);
    };

    q('.sup-bot-send').onsubmit = (e) => {
      e.preventDefault();
      const text = ui.botInput.value.trim();
      if (!text) return;
      ui.botInput.value = '';
      sendBot(text);
    };

    q('.sup-send').onsubmit = (e) => {
      e.preventDefault();
      const text = ui.input.value.trim();
      if (text && current && !sending) sendLive(text);
    };

    window.ChillSupport = { open };
    window.Support = { open };

    show('bot'); badge(); poll();
  }

  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', init);
  else init();
})();
