/* Правовий центр ChillGo (Рівне, Україна):
   1. Правила й умови (terms)
   2. Політика конфіденційності (privacy)
   3. Політика використання файлів cookie (cookies)
   Змодельовано за стандартами Glovo / Bolt Food відповідно до законодавства України. */
(function () {
  'use strict';
  var KEY = 'cg_policy_v1';
  var VER = '2.0';
  var modalEl = null;

  var DOCS = {
    terms: {
      title: 'Правила й умови',
      badge: 'Публічна оферта · Редакція 2.0',
      html:
        '<h3>1. Загальні положення та роль платформи</h3>' +
        '<p>Ці Правила й умови регулюють порядок користування веб-додатком і сервісом доставки їжі <b>ChillGo</b> (м. Рівне, Україна) відповідно до Цивільного кодексу України, Законів України «Про електронну комерцію» та «Про захист прав споживачів». Продовжуючи користування сервісом або оформлюючи замовлення, ви підтверджуєте повну згоду з цими умовами.</p>' +
        '<p>ChillGo виступає технологічною платформою-посередником, яка з’єднує клієнтів, заклади-партнери (ресторани, кафе, пекарні) та незалежних кур’єрів. За якість, склад, свіжість, алергени та відповідність страв відповідає безпосередньо обраний заклад-партнер; за збереження пакування та своєчасну доставку — призначений кур’єр.</p>' +
        '<h3>2. Реєстрація, вік та безпека облікового запису</h3>' +
        '<ul>' +
          '<li>Користуватися платформою можуть особи віком від 16 років (або за згодою батьків/опікунів).</li>' +
          '<li>Вхід можливий через підтверджений номер телефону (+380 з одноразовим SMS-кодом) або через особистий обліковий запис Google.</li>' +
          '<li>Користувач зобов’язаний надавати достовірні контактні дані (ім’я, телефон, адресу доставки) і не передавати доступ до свого акаунту третім особам. Заборонено створювати фіктивні замовлення або зловживати бонусною програмою.</li>' +
        '</ul>' +
        '<h3>3. Оформлення замовлення, ціни та доставка</h3>' +
        '<ul>' +
          '<li>Актуальні ціни на страви, сервісний збір, вартість доставки й орієнтовний час прибуття відображаються у кошику до моменту підтвердження замовлення.</li>' +
          '<li><b>Безкоштовна доставка за програмою лояльності:</b> перше успішно оформлене замовлення для нового користувача (0 доставлених замовлень) виконується з безкоштовною стандартною доставкою. Надалі безкоштовною стає кожна <b>10-та успішно доставлена</b> доставка (скасовані, відхилені та незавершені замовлення не враховуються).</li>' +
          '<li>Орієнтовний час доставки може змінюватися через погодні умови, завантаженість кухні закладу чи дорожню ситуацію у м. Рівне.</li>' +
        '</ul>' +
        '<h3>4. Оплата замовлень</h3>' +
        '<ul>' +
          '<li>Оплата здійснюється банківським переказом за QR-кодом / реквізитами НБУ або готівкою при отриманні (за погодженням із модератором).</li>' +
          '<li>Відкриття посилання або QR-коду банківського додатку саме по собі не означає підтвердження оплати: замовлення передається на кухню після перевірки надходження коштів модератором.</li>' +
        '</ul>' +
        '<h3>5. Програма лояльності «Чіл-бали» та промокоди</h3>' +
        '<ul>' +
          '<li><b>1 Чіл-бал = 1 ₴</b> при обміні на акції/знижки у розділі «Магазин».</li>' +
          '<li>За кожне <b>доставлене</b> замовлення клієнту нараховується <b>2% кешбеку</b> у вигляді Чіл-балів (сума заокруглюється до цілого числа).</li>' +
          '<li>У міні-грі ChillGo Runner можна отримати максимум <b>2 Чіл-бали на добу</b> (ліміт оновлюється щодня о 00:00 за київським часом).</li>' +
          '<li>Бали, акції з Магазину та промокоди не підлягають обміну на готівку й не сумуються між собою (одна знижка на одне замовлення). Адміністрація має право анулювати бали, отримані шляхом накрутки, автоматизації чи порушення цих Правил.</li>' +
        '</ul>' +
        '<h3>6. Скасування, повернення та скарги</h3>' +
        '<ul>' +
          '<li>Безкоштовне скасування можливе до моменту підтвердження оплати й передачі замовлення на кухню закладу.</li>' +
          '<li>Якщо замовлення не доставлене, доставлене пошкодженим, неповним або із суттєвою затримкою — зверніться у внутрішній чат підтримки ChillGo протягом 24 годин із номером замовлення для розгляду звернення та можливої компенсації.</li>' +
        '</ul>' +
        '<h3>7. Зміни умов та контакти</h3>' +
        '<p>ChillGo залишає за собою право оновлювати ці Правила. Актуальна версія завжди доступна у додатку та за окремим посиланням. З усіх питань звертайтеся до цілодобової підтримки прямо в додатку («Профіль → Підтримка»).</p>'
    },
    privacy: {
      title: 'Політика конфіденційності',
      badge: 'Закон України «Про захист персональних даних»',
      html:
        '<h3>1. Загальна інформація</h3>' +
        '<p>Ця Політика конфіденційності описує, як платформа доставки їжі <b>ChillGo</b> (м. Рівне, Україна) збирає, використовує, зберігає та захищає персональні дані користувачів відповідно до Закону України «Про захист персональних даних» № 2297-VI та сучасних міжнародних стандартів сервісів доставки (Bolt Food, Glovo).</p>' +
        '<h3>2. Які дані ми збираємо</h3>' +
        '<ul>' +
          '<li><b>Контактні та облікові дані:</b> ім’я, номер мобільного телефону (+380), адреса електронної пошти (під час входу через Google або за бажанням у профілі).</li>' +
          '<li><b>Адреса доставки та геолокація:</b> вулиця, будинок, під’їзд, поверх, квартира, орієнтир, примітка для кур’єра, а також координати вашого пристрою (лише за вашим явним дозволом у браузері або при ручному виборі точки на карті).</li>' +
          '<li><b>Історія замовлень і лояльність:</b> обрані заклади, перелік страв, суми, спосіб оплати (переказ QR НБУ або готівка), статуси виконання, оцінки, відгуки, баланс і нарахування «Чіл-балів».</li>' +
          '<li><b>Комунікація та звернення:</b> повідомлення в чаті підтримки (з ЧілБотом або модератором), чат із кур’єром під час доставки, деталі звернень щодо повернень.</li>' +
          '<li><b>Технічні дані та cookies:</b> тип пристрою, браузер, часовий пояс, файли cookie, <code>localStorage</code> і <code>sessionStorage</code> для підтримки входу, кошика, теми оформлення й продуктивності.</li>' +
        '</ul>' +
        '<h3>3. Мета обробки персональних даних</h3>' +
        '<ul>' +
          '<li>Реєстрація, верифікація телефону (OTP SMS або Google Sign-In) та безпечна авторизація в акаунті.</li>' +
          '<li>Прийом замовлень, перевірка оплат, передача інформації на кухню закладу та координація доставки кур’єром.</li>' +
          '<li>Відображення руху кур’єра на карті в реальному часі, зворотний зв’язок і цілодобова підтримка клієнтів.</li>' +
          '<li>Облік безкоштовних доставок (1-ша та кожна 10-та), кешбеку 2% і захист від шахрайства чи дублювання бонусів.</li>' +
          '<li>Покращення швидкості, зручності та стабільності роботи додатку.</li>' +
        '</ul>' +
        '<h3>4. Передача даних третім особам</h3>' +
        '<p>Ми <b>не продаємо</b> ваші персональні дані третім особам. Передача здійснюється виключно в обсязі, необхідному для виконання вашого замовлення або вимог закону:</p>' +
        '<ul>' +
          '<li><b>Закладам-партнерам (ресторанам):</b> перелік страв, коментарі до приготування, ім’я та номер телефону для оперативного уточнення деталей.</li>' +
          '<li><b>Кур’єрам:</b> адреса доставки, ім’я, примітка та контактний номер телефону клієнта (лише для виконання активної доставки).</li>' +
          '<li><b>Технічним і платіжним провайдерам:</b> хмарній інфраструктурі Google/Firebase, сервісам карт та SMS-шлюзам (для доставки одноразових кодів підтвердження).</li>' +
          '<li><b>Державним органам:</b> виключно у випадках та порядку, передбачених чинним законодавством України.</li>' +
        '</ul>' +
        '<h3>5. Зберігання, захист і строки</h3>' +
        '<p>З’єднання з додатком захищено протоколом HTTPS/TLS. Ми застосовуємо заходи мінімізації даних, екранування введення та розділення ролей, щоб обмежувати несанкціонований доступ. Персональні дані зберігаються протягом строку дії вашого облікового запису або строку, необхідного для вирішення спорів і виконання вимог законодавства.</p>' +
        '<h3>6. Ваші права</h3>' +
        '<p>Ви маєте право знати про джерела збирання й місцезнаходження своїх даних, отримувати доступ до них, оновлювати їх у розділі «Профіль», відкликати дозвіл на геолокацію або сповіщення в налаштуваннях браузера, а також вимагати видалення облікового запису й персональних даних через службу підтримки ChillGo.</p>'
    },
    cookies: {
      title: 'Політика використання файлів cookie',
      badge: 'Cookies та локальне сховище браузера',
      html:
        '<h3>1. Що таке файли cookie та схожі технології</h3>' +
        '<p>Файли <b>cookie</b> — це невеликі текстові файли, які веб-додаток зберігає на вашому телефоні чи комп’ютері. Разом із сучасними аналогами (<code>localStorage</code> і <code>sessionStorage</code>) вони допомагають ChillGo запам’ятовувати ваш вхід, кошик, обрану адресу в Рівному та налаштування інтерфейсу.</p>' +
        '<h3>2. Які категорії cookie і сховищ ми використовуємо</h3>' +
        '<ul>' +
          '<li><b>Строго необхідні:</b> забезпечують базову роботу додатку — активну сесію користувача, збереження страв у кошику, одноразові стани оформлення замовлення, підтвердження прийняття правових документів та коректну роботу заставки (<code>sessionStorage</code>). Вимкнення цих елементів може порушити роботу сервісу.</li>' +
          '<li><b>Функціональні:</b> запам’ятовують вашу останню адресу доставки в межах Рівного, список обраних закладів, обрану тему оформлення (світла/темна), налаштування звуку міні-гри ChillGo Runner та стан кешбеку/«Чіл-балів» для миттєвого запуску.</li>' +
          '<li><b>Технічні та продуктивності:</b> допомагають Service Worker кешувати базову оболонку додатку (для швидкого повторного відкриття й базової роботи при слабкому інтернеті), а також виявляти збої в завантаженні сторінок.</li>' +
        '</ul>' +
        '<h3>3. Сторонні сервіси</h3>' +
        '<p>Для авторизації, збереження замовлень і відображення карт ChillGo може взаємодіяти зі сторонніми технологічними сервісами (зокрема Google/Firebase Auth, картографічними сервісами тайлів і шрифтами Google Fonts), які можуть встановлювати власні технічні cookie відповідно до своїх політик конфіденційності.</p>' +
        '<h3>4. Як керувати файлами cookie</h3>' +
        '<p>Ви можете будь-коли переглянути, заблокувати або видалити файли cookie та локальні дані сайту в налаштуваннях вашого браузера (Chrome, Safari, Firefox, Edge → розділ «Конфіденційність і безпека» → «Дані сайтів / Cookies»). Зверніть увагу: після очищення сховища потрібно буде повторно увійти в акаунт, а незбережені товари у кошику можуть зникнути.</p>' +
        '<h3>5. Оновлення політики</h3>' +
        '<p>У разі додавання нових функцій чи інструментів аналітики ми оновлюватимемо цю Політику та дату її редакції на сторінці правових документів ChillGo.</p>'
    }
  };

  function readState() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && parsed.acceptedAt ? parsed : { version: VER, acceptedAt: Date.now() };
    } catch (e) {
      return localStorage.getItem(KEY) ? { version: VER, acceptedAt: Date.now() } : null;
    }
  }

  function isAccepted() {
    return !!readState();
  }

  function syncUserAccepted(ts) {
    try {
      var raw = localStorage.getItem('cg_session') || localStorage.getItem('sh_session');
      var sess = raw ? JSON.parse(raw) : null;
      var uKey = sess && (sess.userKey || (sess.uid ? 'g_' + sess.uid : '') || sess.phone);
      if (uKey && window.Cloud && window.Cloud.userSave) {
        window.Cloud.userSave(uKey, { policyAcceptedAt: ts, policyVersion: VER }).catch(function () {});
      }
    } catch (e) {}
  }

  function accept() {
    var ts = Date.now();
    try {
      localStorage.setItem(KEY, JSON.stringify({ version: VER, acceptedAt: ts }));
    } catch (e) {}
    syncUserAccepted(ts);
  }

  function injectStyles() {
    if (document.getElementById('cg-policy-css')) return;
    var s = document.createElement('style');
    s.id = 'cg-policy-css';
    s.textContent = [
      '.cg-pol-bg{position:fixed;inset:0;z-index:10002;background:rgba(10,20,18,.62);display:flex;align-items:flex-end;justify-content:center;padding:12px;opacity:0;transition:opacity .2s ease}',
      '.cg-pol-bg.on{opacity:1}',
      '.cg-pol-sheet{width:min(520px,100%);max-height:90dvh;display:flex;flex-direction:column;background:#fff;color:#142228;border-radius:24px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,.3);transform:translateY(24px);transition:transform .26s cubic-bezier(.22,1,.36,1);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}',
      '.cg-pol-bg.on .cg-pol-sheet{transform:translateY(0)}',
      '@media(min-width:560px){.cg-pol-bg{align-items:center}}',
      '.cg-pol-head{display:flex;align-items:center;gap:12px;padding:16px 18px 10px;border-bottom:1px solid #EEF2F0}',
      '.cg-pol-ico{width:40px;height:40px;border-radius:12px;background:#E7F6F0;color:#047857;display:grid;place-items:center;flex:none}',
      '.cg-pol-head h2{margin:0;font-size:17px;line-height:1.25;font-weight:800;color:#142228}',
      '.cg-pol-head p{margin:2px 0 0;font-size:12px;color:#5B6B65}',
      '.cg-pol-x{margin-left:auto;width:36px;height:36px;border-radius:50%;border:0;background:#F1F4F3;color:#142228;font-size:22px;line-height:1;cursor:pointer;flex:none}',
      '.cg-pol-tabs{display:flex;gap:6px;padding:10px 18px 0;overflow-x:auto;scrollbar-width:none;flex:none}',
      '.cg-pol-tabs::-webkit-scrollbar{display:none}',
      '.cg-pol-tab{flex:none;border:1px solid #DCE5E1;background:#F6F9F8;color:#2E433C;border-radius:999px;padding:8px 13px;font:700 12.5px/1 inherit;cursor:pointer}',
      '.cg-pol-tab.on{background:#047857;color:#fff;border-color:#047857}',
      '.cg-pol-body{padding:14px 18px 18px;overflow-y:auto;-webkit-overflow-scrolling:touch;font-size:13.5px;line-height:1.55;color:#243530}',
      '.cg-pol-body h3{margin:14px 0 6px;font-size:14.5px;color:#0F2E24}',
      '.cg-pol-body h3:first-of-type{margin-top:8px}',
      '.cg-pol-body p{margin:6px 0}',
      '.cg-pol-body ul{margin:6px 0;padding-left:18px;display:grid;gap:5px}',
      '.cg-pol-badge{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;background:#E7F6F0;color:#047857;font-size:11.5px;font-weight:700;margin-bottom:4px}',
      '.cg-pol-ext{display:inline-block;margin-top:12px;color:#047857;font-weight:700;font-size:13px;text-decoration:underline;text-underline-offset:3px}',
      '.cg-pol-foot{padding:12px 18px calc(14px + env(safe-area-inset-bottom,0px));border-top:1px solid #EDF2F0;background:#fff}',
      '.cg-pol-btn{width:100%;padding:14px 18px;border:0;border-radius:14px;background:#047857;color:#fff;font:700 15px/1.2 inherit;cursor:pointer}'
    ].join('');
    document.head.appendChild(s);
  }

  function close() {
    if (!modalEl) return;
    var el = modalEl;
    modalEl = null;
    el.classList.remove('on');
    setTimeout(function () { if (el.parentNode) el.remove(); }, 220);
  }

  function openDoc(docKey) {
    injectStyles();
    if (modalEl) modalEl.remove();
    var active = DOCS[docKey] ? docKey : 'terms';

    var bg = document.createElement('div');
    bg.className = 'cg-pol-bg';
    bg.setAttribute('role', 'dialog');
    bg.setAttribute('aria-modal', 'true');
    bg.setAttribute('aria-label', 'Правові документи ChillGo');

    function renderSheet() {
      var d = DOCS[active];
      var tab = function (k, label) {
        return '<button type="button" class="cg-pol-tab' + (active === k ? ' on' : '') + '" data-pol-tab="' + k + '">' + label + '</button>';
      };
      bg.innerHTML =
        '<div class="cg-pol-sheet">' +
          '<div class="cg-pol-head">' +
            '<div class="cg-pol-ico" aria-hidden="true">' +
              '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
                '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>' +
              '</svg>' +
            '</div>' +
            '<div><h2>' + d.title + '</h2><p>ChillGo · Рівне, Україна</p></div>' +
            '<button type="button" class="cg-pol-x" data-pol="close" aria-label="Закрити">×</button>' +
          '</div>' +
          '<div class="cg-pol-tabs" role="tablist">' +
            tab('terms', 'Правила й умови') +
            tab('privacy', 'Конфіденційність') +
            tab('cookies', 'Cookies') +
          '</div>' +
          '<div class="cg-pol-body">' +
            '<div class="cg-pol-badge">' + d.badge + '</div>' +
            d.html +
            '<a class="cg-pol-ext" href="../privacy.html#' + active + '" target="_blank" rel="noopener">Відкрити на окремій сторінці ↗</a>' +
          '</div>' +
          '<div class="cg-pol-foot">' +
            '<button type="button" class="cg-pol-btn" data-pol="close">Закрити</button>' +
          '</div>' +
        '</div>';
    }

    renderSheet();
    bg.addEventListener('click', function (e) {
      if (e.target === bg) return close();
      var tb = e.target.closest('[data-pol-tab]');
      if (tb) {
        active = tb.dataset.polTab;
        renderSheet();
        var body = bg.querySelector('.cg-pol-body');
        if (body) body.scrollTop = 0;
        return;
      }
      var b = e.target.closest('[data-pol]');
      if (b && b.dataset.pol === 'close') close();
    });

    document.body.appendChild(bg);
    modalEl = bg;
    requestAnimationFrame(function () { bg.classList.add('on'); });
  }

  function open() {
    openDoc('privacy');
  }

  window.ChillPolicy = {
    DOCS: DOCS,
    open: open,
    openDoc: openDoc,
    isAccepted: isAccepted,
    accept: accept,
    readState: readState
  };
})();
