/* ============================================================================
   Конфігурація Firebase для ChillGo (проєкт: spring-discipline-2tpdm)
   Створено автоматично в Google Cloud / Firebase Starter Tier (europe-west2).

   - Web App, Firestore Enterprise (chillgo-db) та Firebase Auth (Google Sign-In)
     уже створені та прив’язані до домену c93372038-lab.github.io.
   - Для реальних SMS через Firebase Phone Auth:
     оновіть проєкт до Blaze (потрібно Google для Phone/SMS), увімкніть «Phone»
     у Firebase Console → Authentication → Sign-in method та встановіть
     phoneAuthEnabled: true (або увімкніть в Адмінці → Налаштування).
   - Або підключіть український SMS-шлюз (TurboSMS / SMSClub) через smsWebhookUrl
     (див. sms-worker/turbosms-worker.js).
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
  phoneAuthEnabled: false,
  telegramBotUsername: 'ChillGoAuthBot',
  requireVerifiedPhone: true,
  smsWebhookUrl: ''
};
