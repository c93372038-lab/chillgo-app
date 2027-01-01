/* ============================================================================
   Конфігурація Firebase для ChillGo (проєкт: spring-discipline-2tpdm)
   Створено автоматично в Google Cloud / Firebase Starter Tier (europe-west2).

   - Web App, Firestore Enterprise (chillgo-db) та Firebase Auth (Google Sign-In)
     уже створені та прив’язані до домену c93372038-lab.github.io.
   - Авторизація клієнта працює чисто через Google (без SMS і Telegram при вході).
   - Номер телефону (+380) запитується обов’язково під час оформлення замовлення
     у блоці адреси доставки.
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
  authMode: 'google_only',
  phoneAuthEnabled: false,
  telegramBotUsername: '',
  requireVerifiedPhone: false,
  smsWebhookUrl: ''
};
