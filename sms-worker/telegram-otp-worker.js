/* ============================================================================
   ChillGo — 100% БЕЗКОШТОВНА ВЕРИФІКАЦІЯ НОМЕРА +380 ЧЕРЕЗ TELEGRAM-БОТА
   Хостинг: Cloudflare Workers (100 000 запитів/день безкоштовно, без картки)

   ЯК ЗАПУСТИТИ ЗА 3 ХВИЛИНИ:
   1. У Telegram відкрийте @BotFather → /newbot → придумайте назву (напр. ChillGo Auth)
      та username (напр. ChillGoAuthBot) → скопіюйте BOT_TOKEN.
   2. Створіть безкоштовний Worker на https://dash.cloudflare.com (Workers & Pages → Create)
      та вставте цей файл.
   3. У Settings → Variables and Secrets додайте змінні:
      - BOT_TOKEN = <ваш токен від @BotFather>
      - FIREBASE_DB_URL = https://chill-go-4efcf-default-rtdb.firebaseio.com
      - WEBHOOK_SECRET = <будь-який випадковий рядок, напр. chillgo2026secret>
   4. Відкрийте у браузері один раз:
      https://<ваш-worker>.workers.dev/setup?secret=chillgo2026secret
      (це автоматично прив'яже Telegram Webhook до воркера).
   5. В Адмінці ChillGo → ⚙️ Налаштування впишіть @username вашого бота
      (напр. ChillGoAuthBot) і натисніть «Зберегти» — усе готово!
   ============================================================================ */

function normUaPhone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.length === 10 && d.startsWith('0')) d = '38' + d;
  if (d.length === 9) d = '380' + d;
  return /^380\d{9}$/.test(d) ? d : '';
}

function fmtUa(p) {
  return '+380 ' + p.slice(3, 5) + ' ' + p.slice(5, 8) + ' ' + p.slice(8, 10) + ' ' + p.slice(10, 12);
}

async function tgCall(env, method, payload) {
  const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return r.json();
}

async function fbReq(env, path, method = 'GET', body) {
  const base = (env.FIREBASE_DB_URL || 'https://chill-go-4efcf-default-rtdb.firebaseio.com').replace(/\/+$/, '');
  const auth = env.FIREBASE_AUTH ? `?auth=${encodeURIComponent(env.FIREBASE_AUTH)}` : '';
  const r = await fetch(`${base}${path}.json${auth}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (!r.ok) throw new Error('Firebase ' + r.status);
  return r.json();
}

function safeEqual(a, b) {
  const x = String(a || ''), y = String(b || '');
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    /* Одноразове встановлення webhook: GET /setup?secret=... */
    if (request.method === 'GET' && url.pathname === '/setup') {
      if (!env.WEBHOOK_SECRET || !safeEqual(url.searchParams.get('secret'), env.WEBHOOK_SECRET)) {
        return new Response('Forbidden', { status: 403 });
      }
      const webhookUrl = `${url.origin}/webhook`;
      const res = await tgCall(env, 'setWebhook', {
        url: webhookUrl,
        secret_token: env.WEBHOOK_SECRET,
        allowed_updates: ['message']
      });
      return new Response(JSON.stringify({ webhookUrl, ok: Boolean(res?.ok) }, null, 2), {
        headers: { 'Content-Type': 'application/json' }
      });
    }

    /* Обробка вхідних подій від Telegram */
    if (request.method === 'POST' && url.pathname === '/webhook') {
      if (!env.WEBHOOK_SECRET || !safeEqual(request.headers.get('X-Telegram-Bot-Api-Secret-Token'), env.WEBHOOK_SECRET)) {
        return new Response('Unauthorized', { status: 401 });
      }
      const update = await request.json().catch(() => ({}));
      const msg = update.message;
      if (!msg || !msg.chat) return new Response('ok');

      const chatId = String(msg.chat.id);
      const fromId = String(msg.from?.id || '');
      const tgName = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(' ').trim().slice(0, 60) || 'Клієнт';

      /* 1. Користувач перейшов за посиланням https://t.me/Bot?start=v_XXXX */
      if (typeof msg.text === 'string' && msg.text.startsWith('/start')) {
        const token = (msg.text.split(/\s+/)[1] || '').trim();
        if (!/^v_[a-z0-9]{8,24}$/.test(token)) {
          await tgCall(env, 'sendMessage', {
            chat_id: chatId,
            text: 'Привіт! Щоб підтвердити номер телефону, натисніть кнопку «Підтвердити +380 у Telegram» у додатку ChillGo.'
          });
          return new Response('ok');
        }

        const session = await fbReq(env, `/tg_auth/${token}`).catch(() => null);
        if (!session || session.status !== 'pending' || Date.now() - (session.createdAt || 0) > 360000) {
          await tgCall(env, 'sendMessage', {
            chat_id: chatId,
            text: '⏳ Посилання для підтвердження застаріло. Поверніться в ChillGo та натисніть «Підтвердити +380 у Telegram» ще раз.'
          });
          return new Response('ok');
        }

        await fbReq(env, `/tg_chats/${chatId}`, 'PUT', { token, createdAt: Date.now() });
        await tgCall(env, 'sendMessage', {
          chat_id: chatId,
          text: '👋 Вітаємо у ChillGo!\n\nНатисніть кнопку нижче, щоб підтвердити ваш справжній номер телефону (+380) — це абсолютно безкоштовно:',
          reply_markup: {
            keyboard: [[{ text: '📱 Підтвердити мій номер (+380)', request_contact: true }]],
            resize_keyboard: true,
            one_time_keyboard: true
          }
        });
        return new Response('ok');
      }

      /* 2. Користувач натиснув «Поділитися номером» (Telegram гарантує справжній номер SIM) */
      if (msg.contact) {
        if (String(msg.contact.user_id || '') !== fromId) {
          await tgCall(env, 'sendMessage', {
            chat_id: chatId,
            text: '⚠️ Можна підтвердити лише власний номер телефону (натисніть кнопку «📱 Підтвердити мій номер»).'
          });
          return new Response('ok');
        }

        const phone = normUaPhone(msg.contact.phone_number);
        if (!phone) {
          await tgCall(env, 'sendMessage', {
            chat_id: chatId,
            text: '⚠️ Наразі доставка ChillGo працює лише з українськими номерами (+380).',
            reply_markup: { remove_keyboard: true }
          });
          return new Response('ok');
        }

        const pending = await fbReq(env, `/tg_chats/${chatId}`).catch(() => null);
        const token = pending && pending.token;
        if (!token || !/^v_[a-z0-9]{8,24}$/.test(token)) {
          await tgCall(env, 'sendMessage', {
            chat_id: chatId,
            text: '⏳ Сесія не знайдена. Відкрийте додаток ChillGo та натисніть «Підтвердити +380 у Telegram» знову.',
            reply_markup: { remove_keyboard: true }
          });
          return new Response('ok');
        }

        const code = String(1000 + Math.floor(Math.random() * 9000));
        await fbReq(env, `/tg_auth/${token}`, 'PATCH', {
          status: 'verified',
          phone,
          code,
          tgId: fromId,
          tgName,
          verifiedAt: Date.now()
        });
        await fbReq(env, `/tg_chats/${chatId}`, 'DELETE').catch(() => {});

        await tgCall(env, 'sendMessage', {
          chat_id: chatId,
          text: `✅ Номер ${fmtUa(phone)} підтверджено!\n\nПоверніться в додаток ChillGo — вхід виконається автоматично.`,
          reply_markup: { remove_keyboard: true }
        });
        return new Response('ok');
      }

      return new Response('ok');
    }

    return new Response('ChillGo Telegram OTP Worker OK', { status: 200 });
  }
};
