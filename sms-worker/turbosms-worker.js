/**
 * Cloudflare Worker для реальних SMS в Україні через TurboSMS.ua
 * Безкоштовний тариф Cloudflare Workers: до 100 000 запитів/день.
 *
 * Як запустити за 3 хвилини:
 * 1. Зареєструйтесь на https://turbosms.ua та отримайте HTTP API токен + альфа-ім'я (напр. ChillGo).
 * 2. Створіть Worker у https://dash.cloudflare.com → Workers & Pages → Create Worker.
 * 3. Вставте цей код і додайте змінні середовища (Settings → Variables → Secret):
 *    - TURBOSMS_TOKEN = ваш токен TurboSMS
 *    - SMS_SENDER     = ChillGo (або погоджене альфа-ім'я)
 *    - OTP_SECRET     = будь-який довгий випадковий рядок (для підпису кодів)
 * 4. Скопіюйте URL воркера (https://chillgo-sms.<name>.workers.dev) і вставте його
 *    в Адмін-панелі ChillGo → «⚙️ Налаштування» → «SMS Webhook URL».
 */

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

async function signCode(phone, code, bucket, secret) {
  const data = new TextEncoder().encode(`${phone}:${code}:${bucket}:${secret}`);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function generateCode(phone, bucket, secret) {
  const sig = await signCode(phone, 'gen', bucket, secret);
  const num = parseInt(sig.slice(0, 8), 16) % 9000 + 1000;
  return String(num);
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
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (request.method !== 'POST') return new Response('Method Not Allowed', { status: 405, headers: CORS });

    try {
      if (!env.OTP_SECRET || env.OTP_SECRET.length < 16 || !env.TURBOSMS_TOKEN) {
        return Response.json({ ok: false, error: 'SMS gateway is not configured' }, { status: 503, headers: CORS });
      }
      const { action, phone, code } = await request.json();
      const digits = String(phone || '').replace(/\D/g, '');
      if (!/^380\d{9}$/.test(digits)) {
        return Response.json({ ok: false, error: 'Невірний номер (+380...)' }, { status: 400, headers: CORS });
      }

      const secret = env.OTP_SECRET;
      /* 5-хвилинне вікно дії коду без потреби у зовнішній БД */
      const bucket = Math.floor(Date.now() / 300000);

      if (action === 'send') {
        const otp = await generateCode(digits, bucket, secret);
        const res = await fetch('https://api.turbosms.ua/message/send.json', {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + env.TURBOSMS_TOKEN,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            recipients: [digits],
            sms: {
              sender: env.SMS_SENDER || 'ChillGo',
              text: `ChillGo: Ваш код підтвердження — ${otp}`
            }
          })
        });
        if (!res.ok) return Response.json({ ok: false, error: 'SMS provider error' }, { status: 502, headers: CORS });
        return Response.json({ ok: true }, { headers: CORS });
      }

      if (action === 'verify') {
        const cleanCode = String(code || '').trim();
        if (!/^\d{4}$/.test(cleanCode)) return Response.json({ ok: false }, { status: 401, headers: CORS });
        const cur = await generateCode(digits, bucket, secret);
        const prev = await generateCode(digits, bucket - 1, secret);
        const ok = safeEqual(cleanCode, cur) || safeEqual(cleanCode, prev);
        return Response.json({ ok }, { status: ok ? 200 : 401, headers: CORS });
      }

      return Response.json({ ok: false, error: 'Unknown action' }, { status: 400, headers: CORS });
    } catch {
      return Response.json({ ok: false, error: 'Request failed' }, { status: 400, headers: CORS });
    }
  }
};
