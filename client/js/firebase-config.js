/* ============================================================================
   Конфігурація Firebase та SMS OTP для ChillGo (проєкт: spring-discipline-2tpdm)
   Створено автоматично в Google Cloud / Firebase Starter Tier (europe-west2).

   - Web App, Firestore Enterprise (chillgo-db) та Firebase Auth (Google Sign-In)
     уже створені та прив’язані до домену c93372038-lab.github.io.
   - SMS-верифікація (+380 OTP):
     1. Розгорніть `sms-worker/sms-trial-worker.js` (Cloudflare Workers, безкоштовно).
     2. У змінних середовища воркера додайте `SMS_API_KEY` (Textbelt або Twilio Trial Auth Token;
        див. `.env.example`). НІКОЛИ не вставляйте приватний `SMS_API_KEY` прямо в цей файл!
     3. Вставте URL воркера у поле `smsWebhookUrl` нижче.
     4. Якщо `smsWebhookUrl` порожній або квота SMS вичерпана — автоматично працює
        dev-режим із показом тестового OTP-коду у верхньому банері та консолі браузера.
   ============================================================================ */
window.CHILLGO_FIREBASE_WEB_CONFIG = {
  apiKey: 'AIzaSyCBABLxnU4cdA7noKx54Ok4P28qyJpSHKQ',
  authDomain: 'spring-discipline-2tpdm.firebaseapp.com',
  databaseURL: 'https://chill-go-4efcf-default-rtdb.firebaseio.com',
  projectId: 'spring-discipline-2tpdm',
  storageBucket: 'spring-discipline-2tpdm.firebasestorage.app',
  messagingSenderId: '593802089150',
  appId: '1:593802089150:web:fddce1571896a7462f84ef',
  firestoreDatabaseId: 'chillgo-db',
  authMode: 'phone_and_google',
  phoneAuthEnabled: false,
  telegramBotUsername: '',
  requireVerifiedPhone: false,
  smsWebhookUrl: '' // <-- Вставте https://<your-worker>.workers.dev (де налаштовано SMS_API_KEY)
};
