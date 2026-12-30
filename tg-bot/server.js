/* Zero-dependency Node.js 22 webhook server for ChillGo Telegram +380 verification.
   Deploy to Google Cloud Run (--set-secrets=TELEGRAM_BOT_TOKEN=...) or any Node 22 host.
   NEVER commit BOT_TOKEN or WEBHOOK_SECRET to git. */
import crypto from 'node:crypto';
import http from 'node:http';

const PORT = Number(process.env.PORT || 8080);
const BOT_TOKEN = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
const DB_URL = (process.env.FIREBASE_DB_URL || 'https://chill-go-4efcf-default-rtdb.firebaseio.com').replace(/\/+$/, '');
const DB_AUTH = (process.env.FIREBASE_AUTH || '').trim();
const WEBHOOK_SECRET = (process.env.WEBHOOK_SECRET || '').trim();

function normUaPhone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.length === 10 && d.startsWith('0')) d = '38' + d;
  if (d.length === 9) d = '380' + d;
  return /^380\d{9}$/.test(d) ? d : '';
}

function fmtUa(p) {
  return '+380 ' + p.slice(3, 5) + ' ' + p.slice(5, 8) + ' ' + p.slice(8, 10) + ' ' + p.slice(10, 12);
}

async function tgCall(method, payload) {
  const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return r.json();
}

async function fbReq(path, method = 'GET', body) {
  const auth = DB_AUTH ? `?auth=${encodeURIComponent(DB_AUTH)}` : '';
  const r = await fetch(`${DB_URL}${path}.json${auth}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (!r.ok) throw new Error('Firebase ' + r.status);
  return r.json();
}

function readJson(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1024 * 1024) req.destroy();
    });
    req.on('end', () => {
      try { resolve(JSON.parse(data || '{}')); } catch { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}

async function handleUpdate(update) {
  const msg = update?.message;
  if (!msg || !msg.chat) return;
  const chatId = String(msg.chat.id);
  const fromId = String(msg.from?.id || '');
  const tgName = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(' ').trim().slice(0, 60) || 'Клієнт';

  if (typeof msg.text === 'string' && msg.text.startsWith('/start')) {
    const token = (msg.text.split(/\s+/)[1] || '').trim();
    if (!/^v_[a-z0-9]{8,24}$/.test(token)) {
      await tgCall('sendMessage', {
        chat_id: chatId,
        text: '👋 Привіт! Щоб підтвердити номер телефону, натисни кнопку «Підтвердити +380 у Telegram» у додатку ChillGo:\nhttps://c93372038-lab.github.io/chillgo-app/client/'
      });
      return;
    }

    const session = await fbReq(`/tg_auth/${token}`).catch(() => null);
    if (!session || session.status !== 'pending' || Date.now() - (session.createdAt || 0) > 360000) {
      await tgCall('sendMessage', {
        chat_id: chatId,
        text: '⏳ Посилання застаріло. Повернись у ChillGo та натисни «Підтвердити +380 у Telegram» ще раз.'
      });
      return;
    }

    await fbReq(`/tg_chats/${chatId}`, 'PUT', { token, createdAt: Date.now() });
    await tgCall('sendMessage', {
      chat_id: chatId,
      text: '👋 Вітаємо у ChillGo!\n\nНатисни кнопку нижче, щоб підтвердити свій справжній номер телефону (+380) — це безкоштовно:',
      reply_markup: {
        keyboard: [[{ text: '📱 Підтвердити мій номер (+380)', request_contact: true }]],
        resize_keyboard: true,
        one_time_keyboard: true
      }
    });
    return;
  }

  if (msg.contact) {
    if (String(msg.contact.user_id || '') !== fromId) {
      await tgCall('sendMessage', {
        chat_id: chatId,
        text: '⚠️ Можна підтвердити лише власний номер телефону (натисни кнопку нижче).'
      });
      return;
    }

    const phone = normUaPhone(msg.contact.phone_number);
    if (!phone) {
      await tgCall('sendMessage', {
        chat_id: chatId,
        text: '⚠️ Наразі ChillGo працює лише з українськими номерами (+380).',
        reply_markup: { remove_keyboard: true }
      });
      return;
    }

    const pending = await fbReq(`/tg_chats/${chatId}`).catch(() => null);
    const token = pending?.token;
    if (!token || !/^v_[a-z0-9]{8,24}$/.test(token)) {
      await tgCall('sendMessage', {
        chat_id: chatId,
        text: '⏳ Сесія не знайдена. Відкрий ChillGo та натисни «Підтвердити +380 у Telegram» ще раз.',
        reply_markup: { remove_keyboard: true }
      });
      return;
    }

    await fbReq(`/tg_auth/${token}`, 'PATCH', {
      status: 'verified',
      phone,
      tgId: fromId,
      tgName,
      verifiedAt: Date.now()
    });
    await fbReq(`/tg_chats/${chatId}`, 'DELETE').catch(() => {});

    await tgCall('sendMessage', {
      chat_id: chatId,
      text: `✅ Номер ${fmtUa(phone)} підтверджено!\n\nПовернись у додаток ChillGo — вхід виконається автоматично.`,
      reply_markup: { remove_keyboard: true }
    });
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, service: 'chillgo-telegram-auth-bot', configured: Boolean(BOT_TOKEN) }));
    return;
  }

  if (req.method === 'POST' && url.pathname === '/webhook') {
    const provided = Buffer.from(String(req.headers['x-telegram-bot-api-secret-token'] || ''));
    const expected = Buffer.from(WEBHOOK_SECRET);
    if (!WEBHOOK_SECRET || provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
      res.writeHead(401, { 'Content-Type': 'text/plain' });
      res.end('Unauthorized');
      return;
    }
    if (!BOT_TOKEN) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Missing TELEGRAM_BOT_TOKEN');
      return;
    }
    const update = await readJson(req);
    try {
      await handleUpdate(update);
    } catch (err) {
      console.error('handleUpdate error:', err?.message || err);
    }
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ok');
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`chillgo-telegram-auth-bot listening on 0.0.0.0:${PORT}`);
});
