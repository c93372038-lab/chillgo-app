/**
 * ChillGo — Serverless SMS OTP Worker (безкоштовний тріал Textbelt або Twilio Trial)
 * Хостинг: Cloudflare Workers (100 000 запитів/день безкоштовно) або будь-який Fetch-сумісний бекенд.
 *
 * ДЕ ВСТАВИТИ SMS_API_KEY (НІКОЛИ не додавайте реальний ключ у фронтенд/GitHub!):
 * 1. У Cloudflare Dashboard → Workers & Pages → ваш Worker → Settings → Variables and Secrets:
 *    - SMS_API_KEY        = ваш API-ключ Textbelt (або Auth Token від Twilio Trial)
 *                           Примітка: для швидкого тесту Textbelt надає безкоштовний тріал-ключ 'textbelt' (1 SMS/добу).
 *    - SMS_PROVIDER       = 'textbelt' (за замовчуванням) або 'twilio'
 *    - TWILIO_ACCOUNT_SID = AC... (лише якщо обрано SMS_PROVIDER = 'twilio')
 *    - TWILIO_FROM        = +1... (номер Twilio Trial, лише якщо SMS_PROVIDER = 'twilio')
 *    - OTP_SECRET         = довгий випадковий рядок для HMAC-підпису кодів (мін. 16 символів)
 * 2. Або локально через wrangler / Node.js: скопіюйте `.env.example` у `.env` та заповніть `SMS_API_KEY`.
 * 3. URL розгорнутого воркера вставте в `client/js/firebase-config.js` → `smsWebhookUrl`.
 *
 * DEV FALLBACK:
 * Якщо `SMS_API_KEY` не задано або ліміт/квота провайдера вичерпані, воркер НЕ падає з 500,
 * а повертає `{ ok: true, devFallback: true, devCode }` і логує код у консоль сервера для зручного тестування.
 */

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

function safeEqual(a, b) {
  const x = String(a || ''), y = String(b || '');
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

async function signCode(phone, code, bucket, secret) {
  const data = new TextEncoder().encode(`${phone}:${code}:${bucket}:${secret}`);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function generateOtp(phone, bucket, secret) {
  const sig = await signCode(phone, 'chillgo-otp', bucket, secret);
  return String((parseInt(sig.slice(0, 8), 16) % 9000) + 1000);
}

function getSecret(env) {
  if (env && env.OTP_SECRET && String(env.OTP_SECRET).length >= 16) return String(env.OTP_SECRET);
  /* Лише для локального / dev-fallback режиму без налаштованого SMS_API_KEY */
  return 'chillgo-dev-fallback-secret-only';
}

async function sendViaTextbelt(phonePlus, otp, apiKey) {
  const r = await fetch('https://textbelt.com/text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      phone: phonePlus,
      message: `ChillGo: ваш код підтвердження — ${otp}`,
      key: apiKey
    })
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.success) {
    return { ok: false, reason: data.error || ('Textbelt HTTP ' + r.status) };
  }
  return { ok: true, quotaRemaining: data.quotaRemaining };
}

async function sendViaTwilio(phonePlus, otp, env) {
  if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_FROM) {
    return { ok: false, reason: 'TWILIO_ACCOUNT_SID / TWILIO_FROM не задані' };
  }
  const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(env.TWILIO_ACCOUNT_SID)}/Messages.json`;
  const auth = btoa(`${env.TWILIO_ACCOUNT_SID}:${env.SMS_API_KEY}`);
  const body = new URLSearchParams({
    To: phonePlus,
    From: env.TWILIO_FROM,
    Body: `ChillGo: ваш код підтвердження — ${otp}`
  });
  const r = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': 'Basic ' + auth,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: body.toString()
  });
  if (!r.ok) {
    return { ok: false, reason: 'Twilio HTTP ' + r.status };
  }
  return { ok: true };
}

export default {
  async fetch(request, env = {}) {
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (request.method !== 'POST') return new Response('Method Not Allowed', { status: 405, headers: CORS });

    try {
      const payload = await request.json().catch(() => ({}));
      const { action, phone, code } = payload;
      const digits = String(phone || '').replace(/\D/g, '');
      if (!/^380\d{9}$/.test(digits)) {
        return Response.json({ ok: false, error: 'Невірний український номер (+380...)' }, { status: 400, headers: CORS });
      }

      const phonePlus = '+' + digits;
      const bucket = Math.floor(Date.now() / 300000); // 5 хвилин дії коду
      const secret = getSecret(env);

      if (action === 'send') {
        const otp = await generateOtp(digits, bucket, secret);
        const apiKey = env.SMS_API_KEY ? String(env.SMS_API_KEY).trim() : '';

        if (!apiKey) {
          console.info(`[ChillGo SMS Dev Fallback] SMS_API_KEY не задано. Код для ${phonePlus}: ${otp}`);
          return Response.json({
            ok: true,
            devFallback: true,
            devCode: otp,
            notice: 'Тестовий режим (SMS_API_KEY не задано)'
          }, { headers: CORS });
        }

        const provider = String(env.SMS_PROVIDER || 'textbelt').toLowerCase();
        const sendRes = provider === 'twilio'
          ? await sendViaTwilio(phonePlus, otp, env)
          : await sendViaTextbelt(phonePlus, otp, apiKey);

        if (!sendRes.ok) {
          console.warn(`[ChillGo SMS Dev Fallback] Провайдер (${provider}) недоступний (${sendRes.reason}). Код для ${phonePlus}: ${otp}`);
          return Response.json({
            ok: true,
            devFallback: true,
            devCode: otp,
            notice: 'Тестовий режим (квота SMS вичерпана або помилка провайдера)'
          }, { headers: CORS });
        }

        return Response.json({ ok: true, devFallback: false, provider }, { headers: CORS });
      }

      if (action === 'verify') {
        const cleanCode = String(code || '').trim();
        if (!/^\d{4}$/.test(cleanCode)) {
          return Response.json({ ok: false, error: 'Введіть 4-значний код' }, { status: 401, headers: CORS });
        }
        const cur = await generateOtp(digits, bucket, secret);
        const prev = await generateOtp(digits, bucket - 1, secret);
        const ok = safeEqual(cleanCode, cur) || safeEqual(cleanCode, prev);
        return Response.json({ ok }, { status: ok ? 200 : 401, headers: CORS });
      }

      return Response.json({ ok: false, error: 'Unknown action' }, { status: 400, headers: CORS });
    } catch {
      return Response.json({ ok: false, error: 'Request failed' }, { status: 400, headers: CORS });
    }
  }
};
